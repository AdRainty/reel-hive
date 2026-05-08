package service

import (
	"encoding/xml"
	"fmt"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"github.com/reelhive/reelhive/internal/config"
)

// MikanItem 蜜柑计划 RSS 条目
type MikanItem struct {
	Title         string `json:"title"`
	AnimeName     string `json:"anime_name"`
	Episode       string `json:"episode"`
	Subgroup      string `json:"subgroup"`
	Resolution    string `json:"resolution"`
	MagnetLink    string `json:"magnet_link"`
	TorrentURL    string `json:"torrent_url"`
	FileSize      string `json:"file_size"`
	FileSizeBytes int64  `json:"file_size_bytes"`
	PubDate       string `json:"pub_date"`
	PubTimestamp  int64  `json:"pub_timestamp"`
	Guid          string `json:"guid"`
}

// MikanRSSResponse 蜜柑 RSS 响应
type MikanRSSResponse struct {
	Title       string      `json:"title"`
	Description string      `json:"description"`
	Items       []MikanItem `json:"items"`
}

// MikanService 蜜柑计划 RSS 服务
type MikanService struct {
	rssToken   string     // config.toml 兜底值
	proxyURL   string     // config.toml 兜底值
	db         *gorm.DB
	httpClient *http.Client
}

// NewMikanService 创建蜜柑服务
// 优先使用 settings 表中的配置，不存在则回退到 config.toml
func NewMikanService(cfg *config.Config, db *gorm.DB) *MikanService {
	transport := &http.Transport{
		ResponseHeaderTimeout: 30 * time.Second,
		TLSHandshakeTimeout:   10 * time.Second,
	}

	s := &MikanService{
		rssToken: cfg.Mikan.RSSToken,
		proxyURL: cfg.Mikan.Proxy,
		db:       db,
	}

	// 优先从 settings 表读取代理配置，回退到 config.toml
	proxy := s.getProxy()
	if proxy != "" {
		proxyURL, err := url.Parse(proxy)
		if err == nil {
			transport.Proxy = http.ProxyURL(proxyURL)
		}
	}

	s.httpClient = &http.Client{
		Timeout:   45 * time.Second,
		Transport: transport,
	}

	return s
}

// getRSSToken 获取蜜柑 RSS Token（优先从 settings 表读取，回退到 config）
func (s *MikanService) getRSSToken() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "mikan_rss_token").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.rssToken
}

// getProxy 获取蜜柑代理地址（优先从 settings 表读取，回退到 config）
func (s *MikanService) getProxy() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "mikan_proxy").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.proxyURL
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

	// 回退方案：简化解析 [字幕组] 番剧名 - 第N话
	re2 := regexp.MustCompile(`\[(.+?)\]\s*(.+?)\s*-\s*第(\d+)\s*[话集]`)
	matches2 := re2.FindStringSubmatch(title)
	if len(matches2) >= 4 {
		return strings.TrimSpace(matches2[2]), matches2[3], strings.TrimSpace(matches2[1]), ""
	}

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

// doRequestWithRetry 执行 HTTP 请求，失败时自动重试
func (s *MikanService) doRequestWithRetry(rssURL string) (*http.Response, error) {
	var lastErr error
	retries := 3
	backoff := 2 * time.Second

	for i := 0; i < retries; i++ {
		if i > 0 {
			time.Sleep(backoff)
			backoff *= 2 // 指数退避
		}

		req, err := http.NewRequest("GET", rssURL, nil)
		if err != nil {
			return nil, fmt.Errorf("创建请求失败: %w", err)
		}

		// 设置 User-Agent，避免被反爬
		req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
		req.Header.Set("Accept", "application/rss+xml, application/xml, text/xml, */*")

		resp, err := s.httpClient.Do(req)
		if err != nil {
			lastErr = err
			continue
		}

		// 非 5xx 状态码不重试
		if resp.StatusCode >= 500 {
			resp.Body.Close()
			lastErr = fmt.Errorf("蜜柑服务器返回错误状态 %d", resp.StatusCode)
			continue
		}

		return resp, nil
	}

	if lastErr != nil {
		return nil, lastErr
	}
	return nil, fmt.Errorf("请求失败，已重试 %d 次", retries)
}

// FetchRSS 获取并解析蜜柑计划 RSS
func (s *MikanService) FetchRSS() (*MikanRSSResponse, error) {
	token := s.getRSSToken()
	if token == "" {
		return nil, fmt.Errorf("mikan rss token not configured")
	}

	rssURL := fmt.Sprintf("https://mikanani.me/RSS/MyBangumi?token=%s", token)

	resp, err := s.doRequestWithRetry(rssURL)
	if err != nil {
		// 将英文错误转换为中文提示
		errStr := err.Error()
		if strings.Contains(errStr, "timeout") || strings.Contains(errStr, "deadline exceeded") {
			return nil, fmt.Errorf("连接蜜柑服务器超时，请检查网络或尝试配置代理")
		}
		if strings.Contains(errStr, "no such host") || strings.Contains(errStr, "DNS") {
			return nil, fmt.Errorf("无法解析蜜柑服务器域名，请检查 DNS 设置")
		}
		if strings.Contains(errStr, "connection refused") {
			return nil, fmt.Errorf("蜜柑服务器拒绝连接")
		}
		return nil, fmt.Errorf("获取蜜柑 RSS 失败: %s", errStr)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		if resp.StatusCode == 403 || resp.StatusCode == 401 {
			return nil, fmt.Errorf("蜜柑 RSS Token 无效或已过期")
		}
		return nil, fmt.Errorf("蜜柑服务器返回状态 %d", resp.StatusCode)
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
		return nil, fmt.Errorf("解析蜜柑 RSS 数据失败: %w", err)
	}

	// 转换为结构化数据
	items := make([]MikanItem, 0, len(rss.Channel.Items))
	for _, raw := range rss.Channel.Items {
		animeName, episode, subgroup, resolution := parseAnimeTitle(raw.Title)
		fileSize := parseFileSize(raw.Description)
		fileSizeBytes := parseFileSizeBytes(raw.Description, raw.Enclosure.Length)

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
