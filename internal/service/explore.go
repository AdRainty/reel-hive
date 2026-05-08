package service

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/reelhive/reelhive/internal/config"
)

// ErrTmdbNotConfigured TMDB API 未配置
var ErrTmdbNotConfigured = fmt.Errorf("tmdb api key not configured")

// TmdbHotShow TMDB 热门剧集条目
type TmdbHotShow struct {
	TmdbID       int     `json:"tmdb_id"`
	Title        string  `json:"title"`
	Overview     string  `json:"overview"`
	PosterURL    string  `json:"poster_url"`
	BackdropURL  string  `json:"backdrop_url"`
	FirstAirDate string  `json:"first_air_date"`
	VoteAverage  float64 `json:"vote_average"`
	VoteCount    int     `json:"vote_count"`
}

// TmdbHotShowsResponse TMDB 热门剧集分页响应
type TmdbHotShowsResponse struct {
	Items      []TmdbHotShow `json:"items"`
	Total      int           `json:"total"`
	Page       int           `json:"page"`
	PageSize   int           `json:"page_size"`
	TotalPages int           `json:"total_pages"`
}

// ExploreService 探索发现服务
type ExploreService struct {
	apiKey     string
	httpClient *http.Client
}

// NewExploreService 创建探索服务
func NewExploreService(cfg *config.Config) *ExploreService {
	return &ExploreService{
		apiKey: cfg.TMDB.APIKey,
		httpClient: &http.Client{
			Timeout: 10 * time.Second,
		},
	}
}

// GetTmdbHotShows 获取 TMDB 热门剧集
func (s *ExploreService) GetTmdbHotShows(page, pageSize int) (*TmdbHotShowsResponse, error) {
	if s.apiKey == "" {
		return nil, ErrTmdbNotConfigured
	}

	// 参数校验与默认值
	if page <= 0 {
		page = 1
	}
	if pageSize <= 0 {
		pageSize = 20
	}
	if pageSize > 100 {
		pageSize = 100
	}

	// 构造 TMDB API 请求
	url := fmt.Sprintf(
		"https://api.themoviedb.org/3/tv/popular?api_key=%s&language=zh-CN&page=%d",
		s.apiKey, page,
	)

	resp, err := s.httpClient.Get(url)
	if err != nil {
		return nil, fmt.Errorf("tmdb request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb api returned status %d", resp.StatusCode)
	}

	// 解析 TMDB 原始响应
	var tmdbResp struct {
		Page       int `json:"page"`
		TotalPages int `json:"total_pages"`
		TotalItems int `json:"total_results"`
		Results    []struct {
			ID           int     `json:"id"`
			Name         string  `json:"name"`
			Overview     string  `json:"overview"`
			PosterPath   string  `json:"poster_path"`
			BackdropPath string  `json:"backdrop_path"`
			FirstAirDate string  `json:"first_air_date"`
			VoteAverage  float64 `json:"vote_average"`
			VoteCount    int     `json:"vote_count"`
		} `json:"results"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&tmdbResp); err != nil {
		return nil, fmt.Errorf("failed to decode tmdb response: %w", err)
	}

	// 转换为内部响应结构
	items := make([]TmdbHotShow, 0, len(tmdbResp.Results))
	for _, r := range tmdbResp.Results {
		item := TmdbHotShow{
			TmdbID:       r.ID,
			Title:        r.Name,
			Overview:     r.Overview,
			FirstAirDate: r.FirstAirDate,
			VoteAverage:  r.VoteAverage,
			VoteCount:    r.VoteCount,
		}

		// 构造完整图片 URL
		if r.PosterPath != "" {
			item.PosterURL = "https://image.tmdb.org/t/p/w500" + r.PosterPath
		}
		if r.BackdropPath != "" {
			item.BackdropURL = "https://image.tmdb.org/t/p/w1280" + r.BackdropPath
		}

		items = append(items, item)
	}

	return &TmdbHotShowsResponse{
		Items:      items,
		Total:      tmdbResp.TotalItems,
		Page:       tmdbResp.Page,
		PageSize:   pageSize,
		TotalPages: tmdbResp.TotalPages,
	}, nil
}
