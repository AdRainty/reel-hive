package service

import (
	"encoding/xml"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"github.com/reelhive/reelhive/internal/config"
)

// JackettResult Jackett 搜索结果条目
type JackettResult struct {
	Title       string `json:"title"`
	MagnetLink  string `json:"magnet_link"`
	TorrentURL  string `json:"torrent_url"`
	FileSize    string `json:"file_size"`
	SizeBytes   int64  `json:"size_bytes"`
	Seeders     int    `json:"seeders"`
	Peers       int    `json:"peers"`
	Tracker     string `json:"tracker"`
	PublishDate string `json:"publish_date"`
	Category    string `json:"category"`
}

// JackettSearchResponse Jackett 搜索响应
type JackettSearchResponse struct {
	Query   string          `json:"query"`
	Total   int             `json:"total"`
	Results []JackettResult `json:"results"`
}

// JackettService Jackett 搜索服务
type JackettService struct {
	jackettURL    string // config.toml 兜底值
	jackettAPIKey string // config.toml 兜底值
	db            *gorm.DB
	httpClient    *http.Client
}

// NewJackettService 创建 Jackett 搜索服务
// 优先使用 settings 表中的配置，不存在则回退到 config.toml
func NewJackettService(cfg *config.Config, db *gorm.DB) *JackettService {
	return &JackettService{
		jackettURL:    cfg.Jackett.URL,
		jackettAPIKey: cfg.Jackett.APIKey,
		db:            db,
		httpClient: &http.Client{
			Timeout: 30 * time.Second,
		},
	}
}

// getJackettURL 获取 Jackett 服务地址（优先 settings 表，回退 config）
func (s *JackettService) getJackettURL() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "jackett_url").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.jackettURL
}

// getJackettAPIKey 获取 Jackett API Key（优先 settings 表，回退 config）
func (s *JackettService) getJackettAPIKey() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "jackett_api_key").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.jackettAPIKey
}

// Search 通过 Jackett Torznab API 搜索磁力/种子资源
func (s *JackettService) Search(query string) (*JackettSearchResponse, error) {
	baseURL := s.getJackettURL()
	apiKey := s.getJackettAPIKey()

	if baseURL == "" {
		return nil, fmt.Errorf("Jackett 服务未配置，请在系统设置中配置 Jackett 地址和 API Key")
	}
	if apiKey == "" {
		return nil, fmt.Errorf("Jackett API Key 未配置")
	}

	// 去除尾部斜杠
	baseURL = strings.TrimRight(baseURL, "/")

	// 构建 Torznab API 请求参数
	params := url.Values{}
	params.Set("t", "search")
	params.Set("q", query)
	params.Set("apikey", apiKey)

	apiURL := fmt.Sprintf("%s/api/v2.0/indexers/all/results/torznab/api?%s", baseURL, params.Encode())

	req, err := http.NewRequest("GET", apiURL, nil)
	if err != nil {
		return nil, fmt.Errorf("创建 Jackett 请求失败: %w", err)
	}
	req.Header.Set("X-Api-Key", apiKey)
	req.Header.Set("User-Agent", "ReelHive/1.0")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("连接 Jackett 服务失败: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 1024))
		return nil, fmt.Errorf("Jackett 返回状态 %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}

	// 解析 Torznab/RSS XML 响应
	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("读取 Jackett 响应失败: %w", err)
	}

	return s.parseTorznabResponse(query, bodyBytes)
}

// parseTorznabResponse 解析 Torznab/RSS XML 响应
func (s *JackettService) parseTorznabResponse(query string, body []byte) (*JackettSearchResponse, error) {
	type attr struct {
		Name  string `xml:"name,attr"`
		Value string `xml:"value,attr"`
	}
	type enclosure struct {
		URL    string `xml:"url,attr"`
		Length string `xml:"length,attr"`
	}
	type item struct {
		Title       string    `xml:"title"`
		Link        string    `xml:"link"`
		Description string    `xml:"description"`
		PubDate     string    `xml:"pubDate"`
		Enclosure   enclosure `xml:"enclosure"`
		// torznab:attr 元素使用 Torznab 命名空间
		Attrs []attr `xml:"http://torznab.com/schemas/2015/feed attr"`
	}
	type channel struct {
		Items []item `xml:"item"`
	}
	var rss struct {
		Channel channel `xml:"channel"`
	}

	// Go 的 xml 包会自动根据 xmlns 声明解析命名空间前缀
	// struct tag 中指定完整命名空间 URI 即可匹配 torznab:attr 元素
	if err := xml.Unmarshal(body, &rss); err != nil {
		return nil, fmt.Errorf("解析 Jackett 响应失败: %w", err)
	}

	results := make([]JackettResult, 0, len(rss.Channel.Items))
	for _, raw := range rss.Channel.Items {
		// 判断 link 是否为磁力链接
		magnetLink := ""
		torrentURL := raw.Enclosure.URL
		if strings.HasPrefix(raw.Link, "magnet:") {
			magnetLink = raw.Link
		} else {
			torrentURL = raw.Link
		}

		jr := JackettResult{
			Title:       raw.Title,
			MagnetLink:  magnetLink,
			TorrentURL:  torrentURL,
			PublishDate: raw.PubDate,
		}

		// 解析文件大小（从 enclosure length 属性）
		if raw.Enclosure.Length != "" {
			if n, err := strconv.ParseInt(raw.Enclosure.Length, 10, 64); err == nil {
				jr.SizeBytes = n
				jr.FileSize = formatSize(n)
			}
		}

		// 解析 torznab 属性：seeders, peers, size, magneturl
		for _, a := range raw.Attrs {
			switch a.Name {
			case "seeders":
				jr.Seeders, _ = strconv.Atoi(a.Value)
			case "peers":
				jr.Peers, _ = strconv.Atoi(a.Value)
			case "size":
				if jr.SizeBytes == 0 {
					jr.SizeBytes, _ = strconv.ParseInt(a.Value, 10, 64)
					jr.FileSize = formatSize(jr.SizeBytes)
				}
			case "magneturl":
				// 有些 tracker 把磁力链接放在 torznab attr 中
				if jr.MagnetLink == "" && strings.HasPrefix(a.Value, "magnet:") {
					jr.MagnetLink = a.Value
				}
			}
		}

		// 从 description 中提取 tracker 信息
		jr.Tracker = extractTracker(raw.Description)

		results = append(results, jr)
	}

	return &JackettSearchResponse{
		Query:   query,
		Total:   len(results),
		Results: results,
	}, nil
}

// formatSize 将字节数转换为可读的文件大小字符串
func formatSize(bytes int64) string {
	const unit = 1024
	if bytes < unit {
		return fmt.Sprintf("%d B", bytes)
	}
	div, exp := int64(unit), 0
	for n := bytes / unit; n >= unit; n /= unit {
		div *= unit
		exp++
	}
	return fmt.Sprintf("%.1f %cB", float64(bytes)/float64(div), "KMGTPE"[exp])
}

// extractTracker 从描述文本中提取 tracker 名称
func extractTracker(description string) string {
	// 常见格式: "Verified Torrent watched by SkyTG" 或 "tracker: xxx"
	if idx := strings.Index(description, "watched by "); idx != -1 {
		tracker := description[idx+len("watched by "):]
		// 去除尾部空格和杂项
		if space := strings.IndexAny(tracker, " \t\n\r"); space != -1 {
			tracker = tracker[:space]
		}
		return tracker
	}
	return ""
}
