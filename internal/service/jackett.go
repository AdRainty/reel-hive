package service

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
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
	jackettURL    string
	jackettAPIKey string
	db            *gorm.DB
	httpClient    *http.Client
}

// NewJackettService 创建 Jackett 搜索服务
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

// Search 通过 Jackett API 搜索磁力/种子资源
func (s *JackettService) Search(query string) (*JackettSearchResponse, error) {
	baseURL := s.getJackettURL()
	apiKey := s.getJackettAPIKey()

	if baseURL == "" {
		return nil, fmt.Errorf("Jackett 服务未配置，请在系统设置中配置 Jackett 地址和 API Key")
	}
	if apiKey == "" {
		return nil, fmt.Errorf("Jackett API Key 未配置")
	}

	baseURL = strings.TrimRight(baseURL, "/")

	params := url.Values{}
	params.Set("apikey", apiKey)
	params.Set("Query", query)

	apiURL := fmt.Sprintf("%s/api/v2.0/indexers/all/results?%s", baseURL, params.Encode())

	req, err := http.NewRequest("GET", apiURL, nil)
	if err != nil {
		return nil, fmt.Errorf("创建 Jackett 请求失败: %w", err)
	}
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

	return s.parseResponse(query, resp.Body)
}

// parseResponse 解析 Jackett JSON API 响应
func (s *JackettService) parseResponse(query string, body io.Reader) (*JackettSearchResponse, error) {
	var raw struct {
		Results []struct {
			Title        string  `json:"Title"`
			Link         string  `json:"Link"`
			MagnetUri    string  `json:"MagnetUri"`
			Size         int64   `json:"Size"`
			Seeders      int     `json:"Seeders"`
			Peers        int     `json:"Peers"`
			Tracker      string  `json:"Tracker"`
			PublishDate  string  `json:"PublishDate"`
			CategoryDesc string  `json:"CategoryDesc"`
		} `json:"Results"`
		TotalResults int `json:"TotalResults"`
	}

	if err := json.NewDecoder(body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("解析 Jackett 响应失败: %w", err)
	}

	results := make([]JackettResult, 0, len(raw.Results))
	for _, r := range raw.Results {
		magnetLink := ""
		torrentURL := ""
		if strings.HasPrefix(r.Link, "magnet:") {
			magnetLink = r.Link
		} else if strings.HasPrefix(r.MagnetUri, "magnet:") {
			magnetLink = r.MagnetUri
		} else {
			torrentURL = r.Link
		}

		// 去掉 file 参数，避免中文文件名导致浏览器卡死
		torrentURL = stripFileParam(torrentURL)

		jr := JackettResult{
			Title:       r.Title,
			MagnetLink:  magnetLink,
			TorrentURL:  torrentURL,
			FileSize:    formatSize(r.Size),
			SizeBytes:   r.Size,
			Seeders:     r.Seeders,
			Peers:       r.Peers,
			Tracker:     r.Tracker,
			PublishDate: r.PublishDate,
			Category:    r.CategoryDesc,
		}
		results = append(results, jr)
	}

	return &JackettSearchResponse{
		Query:   query,
		Total:   raw.TotalResults,
		Results: results,
	}, nil
}

// stripFileParam 去掉 URL 中的 file 查询参数
func stripFileParam(rawURL string) string {
	u, err := url.Parse(rawURL)
	if err != nil {
		return rawURL
	}
	q := u.Query()
	q.Del("file")
	u.RawQuery = q.Encode()
	return u.String()
}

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
