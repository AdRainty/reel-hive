package service

import (
	"encoding/xml"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/reelhive/reelhive/internal/config"
)

// MikanItem 蜜柑计划 RSS 条目
type MikanItem struct {
	Title         string `json:"title"`          // 原始标题
	AnimeName     string `json:"anime_name"`     // 番剧名
	Episode       string `json:"episode"`        // 集数
	Subgroup      string `json:"subgroup"`       // 字幕组
	Resolution    string `json:"resolution"`     // 分辨率
	MagnetLink    string `json:"magnet_link"`    // 磁力链接
	TorrentURL    string `json:"torrent_url"`    // BT 种子下载地址
	FileSize      string `json:"file_size"`      // 文件大小
	FileSizeBytes int64  `json:"file_size_bytes"` // 文件大小（字节）
	PubDate       string `json:"pub_date"`       // 发布时间
	PubTimestamp  int64  `json:"pub_timestamp"`  // 发布时间戳
	Guid          string `json:"guid"`           // 唯一标识
}

// MikanRSSResponse 蜜柑 RSS 响应
type MikanRSSResponse struct {
	Title       string      `json:"title"`
	Description string      `json:"description"`
	Items       []MikanItem `json:"items"`
}

// MikanService 蜜柑计划 RSS 服务
type MikanService struct {
	rssToken   string
	httpClient *http.Client
}

// NewMikanService 创建蜜柑服务
func NewMikanService(cfg *config.Config) *MikanService {
	return &MikanService{
		rssToken: cfg.Mikan.RSSToken,
		httpClient: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

// titlePattern 匹配番剧标题的正则 [字幕组] 番剧名 第XX话/集 [分辨率]
var titlePattern = regexp.MustCompile(`^【?(.+?)】?\s*(.+?)\s*第(\d+(?:\.\d+)?)[话集期]\s*(?:\[(.+?)\])?(?:\((.+?)\))?$`)

// parseAnimeTitle 从 Mikan RSS 标题中解析番剧名、集数、字幕组
func parseAnimeTitle(title string) (animeName, episode, subgroup, resolution string) {
	title = strings.TrimSpace(title)

	matches := titlePattern.FindStringSubmatch(title)
	if len(matches) >= 4 {
		subgroup = strings.TrimSpace(matches[1])
		animeName = strings.TrimSpace(matches[2])
		episode = matches[3]

		// 分辨率可能在多种位置
		if len(matches) >= 5 && matches[4] != "" {
			resolution = matches[4]
		}
		if len(matches) >= 6 && matches[5] != "" {
			if resolution == "" {
				resolution = matches[5]
			}
		}

		return
	}

	// 回退方案：简化解析
	// 尝试 [字幕组] 番剧名 - 第N话 的格式
	re2 := regexp.MustCompile(`\[(.+?)\]\s*(.+?)\s*-\s*第(\d+)\s*[话集]`)
	matches2 := re2.FindStringSubmatch(title)
	if len(matches2) >= 4 {
		return strings.TrimSpace(matches2[2]), matches2[3], strings.TrimSpace(matches2[1]), ""
	}

	// 最后回退：直接使用原始标题
	return title, "", "", ""
}

// parseFileSize 从描述文本中提取文件大小
func parseFileSize(desc string) string {
	re := regexp.MustCompile(`(\d+(?:\.\d+)?)\s*(GB|MB|KB|B)`)
	m := re.FindStringSubmatch(desc)
	if len(m) >= 3 {
		return m[1] + " " + m[2]
	}
	return ""
}

// parseFileSizeBytes 从 enclosure length 或描述中获取字节数
func parseFileSizeBytes(desc string, encLength string) int64 {
	if encLength != "" {
		if n, err := strconv.ParseInt(encLength, 10, 64); err == nil && n > 0 {
			return n
		}
	}
	// 尝试从描述中解析
	re := regexp.MustCompile(`(\d+(?:\.\d+)?)\s*(GB|MB|KB|B)`)
	m := re.FindStringSubmatch(desc)
	if len(m) >= 3 {
		val, _ := strconv.ParseFloat(m[1], 64)
		switch m[2] {
		case "GB":
			return int64(val * 1024 * 1024 * 1024)
		case "MB":
			return int64(val * 1024 * 1024)
		case "KB":
			return int64(val * 1024)
		default:
			return int64(val)
		}
	}
	return 0
}

// FetchRSS 获取并解析蜜柑计划 RSS
func (s *MikanService) FetchRSS() (*MikanRSSResponse, error) {
	if s.rssToken == "" {
		return nil, fmt.Errorf("mikan rss token not configured")
	}

	rssURL := fmt.Sprintf("https://mikanani.me/RSS/MyBangumi?token=%s", s.rssToken)

	resp, err := s.httpClient.Get(rssURL)
	if err != nil {
		return nil, fmt.Errorf("fetch mikan rss failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("mikan rss returned status %d", resp.StatusCode)
	}

	// 解析 RSS XML
	var rss struct {
		Channel struct {
			Title       string `xml:"title"`
			Description string `xml:"description"`
			Items       []struct {
				Title       string `xml:"title"`
				Link        string `xml:"link"`
				Description string `xml:"description"`
				PubDate     string `xml:"pubDate"`
				Guid        string `xml:"guid"`
				Enclosure   struct {
					URL    string `xml:"url,attr"`
					Type   string `xml:"type,attr"`
					Length string `xml:"length,attr"`
				} `xml:"enclosure"`
				Torrent struct {
					Link          string `xml:"link"`
					ContentLength string `xml:"contentLength"`
					PubDate       string `xml:"pubDate"`
				} `xml:"https://mikanani.me/0.1/ torrent"`
			} `xml:"item"`
		} `xml:"channel"`
	}

	if err := xml.NewDecoder(resp.Body).Decode(&rss); err != nil {
		return nil, fmt.Errorf("parse mikan rss failed: %w", err)
	}

	// 转换为结构化数据
	items := make([]MikanItem, 0, len(rss.Channel.Items))
	for _, raw := range rss.Channel.Items {
		animeName, episode, subgroup, resolution := parseAnimeTitle(raw.Title)
		fileSize := parseFileSize(raw.Description)
		fileSizeBytes := parseFileSizeBytes(raw.Description, raw.Enclosure.Length)

		// 解析发布时间
		var pubTimestamp int64
		pubDate := raw.PubDate
		if pubDate == "" {
			pubDate = raw.Torrent.PubDate
		}
		if t, err := time.Parse(time.RFC1123Z, pubDate); err == nil {
			pubTimestamp = t.Unix()
		} else if t, err := time.Parse("2006-01-02T15:04:05", strings.TrimSuffix(pubDate, "+08:00")); err == nil {
			pubTimestamp = t.Unix()
		}

		// 如果没有磁力链接，用 enclosure URL 作为下载地址
		magnetLink := raw.Torrent.Link
		torrentURL := raw.Enclosure.URL

		items = append(items, MikanItem{
			Title:         raw.Title,
			AnimeName:     animeName,
			Episode:       episode,
			Subgroup:      subgroup,
			Resolution:    resolution,
			MagnetLink:    magnetLink,
			TorrentURL:    torrentURL,
			FileSize:      fileSize,
			FileSizeBytes: fileSizeBytes,
			PubDate:       pubDate,
			PubTimestamp:  pubTimestamp,
			Guid:          raw.Guid,
		})
	}

	return &MikanRSSResponse{
		Title:       rss.Channel.Title,
		Description: rss.Channel.Description,
		Items:       items,
	}, nil
}
