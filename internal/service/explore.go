package service

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"

	"gorm.io/gorm"

	"github.com/reelhive/reelhive/internal/config"
	"github.com/reelhive/reelhive/internal/model"
)

// ErrTmdbNotConfigured TMDB API 未配置
var ErrTmdbNotConfigured = fmt.Errorf("tmdb api key not configured")

// TmdbShowDetail TMDB 剧集详情
type TmdbShowDetail struct {
	TmdbID       int      `json:"tmdb_id"`
	Title        string   `json:"title"`
	OriginalName string   `json:"original_name"`
	Overview     string   `json:"overview"`
	Tagline      string   `json:"tagline"`
	PosterURL    string   `json:"poster_url"`
	BackdropURL  string   `json:"backdrop_url"`
	FirstAirDate string   `json:"first_air_date"`
	LastAirDate  string   `json:"last_air_date"`
	Status       string   `json:"status"`
	VoteAverage  float64  `json:"vote_average"`
	VoteCount    int      `json:"vote_count"`
	Seasons      int      `json:"seasons"`
	Episodes     int      `json:"episodes"`
	Genres       []string `json:"genres"`
	Cast         []string `json:"cast"`
	Networks     []string `json:"networks"`
	Homepage     string   `json:"homepage"`
}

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
	db         *gorm.DB
	httpClient *http.Client
}

// NewExploreService 创建探索服务
// 优先使用 settings 表中的配置，不存在则回退到 config.toml
func NewExploreService(cfg *config.Config, db *gorm.DB) *ExploreService {
	return &ExploreService{
		apiKey: cfg.TMDB.APIKey, // config 兜底值
		db:     db,
		httpClient: &http.Client{
			Timeout: 10 * time.Second,
		},
	}
}

// getAPIKey 获取 TMDB API Key（优先从 settings 表读取，回退到 config）
func (s *ExploreService) getAPIKey() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "tmdb_api_key").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.apiKey // 回退到 config.toml 中的值
}

// GetTmdbHotShows 获取 TMDB 热门剧集
func (s *ExploreService) GetTmdbHotShows(page, pageSize int) (*TmdbHotShowsResponse, error) {
	if s.getAPIKey() == "" {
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
		s.getAPIKey(), page,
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

// GetTmdbShowDetail 获取 TMDB 剧集详情（含演员和分类）
func (s *ExploreService) GetTmdbShowDetail(tmdbID int) (*TmdbShowDetail, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	url := fmt.Sprintf(
		"https://api.themoviedb.org/3/tv/%d?api_key=%s&language=zh-CN&append_to_response=credits",
		tmdbID, s.getAPIKey(),
	)

	resp, err := s.httpClient.Get(url)
	if err != nil {
		return nil, fmt.Errorf("tmdb request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb api returned status %d", resp.StatusCode)
	}

	var raw struct {
		ID           int     `json:"id"`
		Name         string  `json:"name"`
		OriginalName string  `json:"original_name"`
		Overview     string  `json:"overview"`
		Tagline      string  `json:"tagline"`
		PosterPath   string  `json:"poster_path"`
		BackdropPath string  `json:"backdrop_path"`
		FirstAirDate string  `json:"first_air_date"`
		LastAirDate  string  `json:"last_air_date"`
		Status       string  `json:"status"`
		VoteAverage  float64 `json:"vote_average"`
		VoteCount    int     `json:"vote_count"`
		Seasons      []struct {
			Name string `json:"name"`
		} `json:"seasons"`
		NumberOfEpisodes int `json:"number_of_episodes"`
		Genres           []struct {
			Name string `json:"name"`
		} `json:"genres"`
		Networks []struct {
			Name string `json:"name"`
		} `json:"networks"`
		Credits struct {
			Cast []struct {
				Name string `json:"name"`
			} `json:"cast"`
		} `json:"credits"`
		Homepage string `json:"homepage"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode tmdb response: %w", err)
	}

	// 季节数（排除第0季"特别篇"等）
	seasonCount := 0
	for _, s := range raw.Seasons {
		if s.Name != "特别篇" && s.Name != "Specials" {
			seasonCount++
		}
	}

	// 提取类型名称
	genres := make([]string, 0, len(raw.Genres))
	for _, g := range raw.Genres {
		genres = append(genres, g.Name)
	}

	// 提取演员（最多12位）
	cast := make([]string, 0, len(raw.Credits.Cast))
	for i, c := range raw.Credits.Cast {
		if i >= 12 {
			break
		}
		cast = append(cast, c.Name)
	}

	// 提取播映网络
	networks := make([]string, 0, len(raw.Networks))
	for _, n := range raw.Networks {
		networks = append(networks, n.Name)
	}

	detail := &TmdbShowDetail{
		TmdbID:       raw.ID,
		Title:        raw.Name,
		OriginalName: raw.OriginalName,
		Overview:     raw.Overview,
		Tagline:      raw.Tagline,
		FirstAirDate: raw.FirstAirDate,
		LastAirDate:  raw.LastAirDate,
		Status:       raw.Status,
		VoteAverage:  raw.VoteAverage,
		VoteCount:    raw.VoteCount,
		Seasons:      seasonCount,
		Episodes:     raw.NumberOfEpisodes,
		Genres:       genres,
		Cast:         cast,
		Networks:     networks,
		Homepage:     raw.Homepage,
	}

	if raw.PosterPath != "" {
		detail.PosterURL = "https://image.tmdb.org/t/p/w500" + raw.PosterPath
	}
	if raw.BackdropPath != "" {
		detail.BackdropURL = "https://image.tmdb.org/t/p/w1280" + raw.BackdropPath
	}

	return detail, nil
}

// TmdbGenre TMDB 分类
type TmdbGenre struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

// GetTmdbTVGenres 获取 TMDB 电视剧分类列表
func (s *ExploreService) GetTmdbTVGenres() ([]TmdbGenre, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	uri := fmt.Sprintf(
		"https://api.themoviedb.org/3/genre/tv/list?api_key=%s&language=zh-CN",
		s.getAPIKey(),
	)

	resp, err := s.httpClient.Get(uri)
	if err != nil {
		return nil, fmt.Errorf("tmdb genre request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb genre api returned status %d", resp.StatusCode)
	}

	var raw struct {
		Genres []TmdbGenre `json:"genres"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode genre response: %w", err)
	}

	return raw.Genres, nil
}

// SearchTmdbTVByTitle 根据标题搜索 TMDB 剧集，返回最佳匹配
func (s *ExploreService) SearchTmdbTVByTitle(title string) (*TmdbHotShow, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	params := url.Values{}
	params.Set("api_key", s.getAPIKey())
	params.Set("language", "zh-CN")
	params.Set("query", title)
	params.Set("page", "1")

	resp, err := s.httpClient.Get("https://api.themoviedb.org/3/search/tv?" + params.Encode())
	if err != nil {
		return nil, fmt.Errorf("tmdb search request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb search api returned status %d", resp.StatusCode)
	}

	var raw struct {
		Results []struct {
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

	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode search response: %w", err)
	}

	if len(raw.Results) == 0 {
		return nil, fmt.Errorf("未找到匹配的 TMDB 剧集")
	}

	r := raw.Results[0]
	item := &TmdbHotShow{
		TmdbID:       r.ID,
		Title:        r.Name,
		Overview:     r.Overview,
		FirstAirDate: r.FirstAirDate,
		VoteAverage:  r.VoteAverage,
		VoteCount:    r.VoteCount,
	}
	if r.PosterPath != "" {
		item.PosterURL = "https://image.tmdb.org/t/p/w500" + r.PosterPath
	}
	if r.BackdropPath != "" {
		item.BackdropURL = "https://image.tmdb.org/t/p/w1280" + r.BackdropPath
	}

	return item, nil
}

// SearchTmdbMovieByTitle 根据标题搜索 TMDB 电影，返回最佳匹配
func (s *ExploreService) SearchTmdbMovieByTitle(title string) (*TmdbHotShow, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	params := url.Values{}
	params.Set("api_key", s.getAPIKey())
	params.Set("language", "zh-CN")
	params.Set("query", title)
	params.Set("page", "1")

	resp, err := s.httpClient.Get("https://api.themoviedb.org/3/search/movie?" + params.Encode())
	if err != nil {
		return nil, fmt.Errorf("tmdb search request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb search api returned status %d", resp.StatusCode)
	}

	var raw struct {
		Results []struct {
			ID           int     `json:"id"`
			Title        string  `json:"title"`
			Overview     string  `json:"overview"`
			PosterPath   string  `json:"poster_path"`
			BackdropPath string  `json:"backdrop_path"`
			ReleaseDate  string  `json:"release_date"`
			VoteAverage  float64 `json:"vote_average"`
			VoteCount    int     `json:"vote_count"`
		} `json:"results"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode search response: %w", err)
	}

	if len(raw.Results) == 0 {
		return nil, fmt.Errorf("未找到匹配的 TMDB 电影")
	}

	r := raw.Results[0]
	item := &TmdbHotShow{
		TmdbID:       r.ID,
		Title:        r.Title,
		Overview:     r.Overview,
		FirstAirDate: r.ReleaseDate,
		VoteAverage:  r.VoteAverage,
		VoteCount:    r.VoteCount,
	}
	if r.PosterPath != "" {
		item.PosterURL = "https://image.tmdb.org/t/p/w500" + r.PosterPath
	}
	if r.BackdropPath != "" {
		item.BackdropURL = "https://image.tmdb.org/t/p/w1280" + r.BackdropPath
	}

	return item, nil
}

// DiscoverTmdbShows 搜索/发现 TMDB 剧集
func (s *ExploreService) DiscoverTmdbShows(query, language string, genreID, year, page, pageSize int) (*TmdbHotShowsResponse, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	if page <= 0 {
		page = 1
	}
	if pageSize <= 0 {
		pageSize = 20
	}
	if pageSize > 100 {
		pageSize = 100
	}

	baseURL := "https://api.themoviedb.org/3/discover/tv"
	if query != "" {
		baseURL = "https://api.themoviedb.org/3/search/tv"
	}

	params := url.Values{}
	params.Set("api_key", s.getAPIKey())
	params.Set("language", "zh-CN")
	params.Set("page", fmt.Sprintf("%d", page))

	if query != "" {
		params.Set("query", query)
		if year > 0 {
			params.Set("first_air_date_year", fmt.Sprintf("%d", year))
		}
	} else {
		params.Set("sort_by", "popularity.desc")
		if genreID > 0 {
			params.Set("with_genres", fmt.Sprintf("%d", genreID))
		}
		if year > 0 {
			params.Set("first_air_date_year", fmt.Sprintf("%d", year))
		}
		if language != "" {
			params.Set("with_original_language", language)
		}
	}

	resp, err := s.httpClient.Get(baseURL + "?" + params.Encode())
	if err != nil {
		return nil, fmt.Errorf("tmdb discover request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb discover api returned status %d", resp.StatusCode)
	}

	var raw struct {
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

	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode discover response: %w", err)
	}

	items := make([]TmdbHotShow, 0, len(raw.Results))
	for _, r := range raw.Results {
		item := TmdbHotShow{
			TmdbID:       r.ID,
			Title:        r.Name,
			Overview:     r.Overview,
			FirstAirDate: r.FirstAirDate,
			VoteAverage:  r.VoteAverage,
			VoteCount:    r.VoteCount,
		}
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
		Total:      raw.TotalItems,
		Page:       raw.Page,
		PageSize:   pageSize,
		TotalPages: raw.TotalPages,
	}, nil
}

// MatchResult 单条匹配结果
type MatchResult struct {
	MediaID  uint   `json:"media_id"`
	Title    string `json:"title"`
	TmdbID   int    `json:"tmdb_id,omitempty"`
	NewTitle string `json:"new_title,omitempty"`
	Status   string `json:"status"` // matched, failed
	Error    string `json:"error,omitempty"`
}

// BatchMatchPendingMedia 批量匹配 pending 状态的媒体与 TMDB 数据
func (s *ExploreService) BatchMatchPendingMedia(limit int) ([]MatchResult, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	if s.db == nil {
		return nil, fmt.Errorf("数据库不可用")
	}

	var pending []struct {
		ID    uint   `gorm:"column:id"`
		Title string `gorm:"column:title"`
		Type  string `gorm:"column:type"`
	}
	query := s.db.Table("media").
		Select("id, title, type").
		Where("status = ? AND (type = ? OR type = ?)", "pending", "movie", "show").
		Where("deleted_at IS NULL").
		Order("created_at ASC")
	if limit > 0 {
		query = query.Limit(limit)
	}
	if err := query.Find(&pending).Error; err != nil {
		return nil, fmt.Errorf("查询待匹配媒体失败: %w", err)
	}

	results := make([]MatchResult, 0, len(pending))
	for _, m := range pending {
		mr := MatchResult{MediaID: m.ID, Title: m.Title}

		var tmdbItem *TmdbHotShow
		var err error
		switch m.Type {
		case "movie":
			tmdbItem, err = s.SearchTmdbMovieByTitle(m.Title)
		case "show":
			tmdbItem, err = s.SearchTmdbTVByTitle(m.Title)
		default:
			mr.Status = "failed"
			mr.Error = "不支持的媒体类型"
			results = append(results, mr)
			continue
		}

		if err != nil {
			mr.Status = "failed"
			mr.Error = err.Error()
			results = append(results, mr)
			continue
		}

		releaseDate, _ := time.Parse("2006-01-02", tmdbItem.FirstAirDate)
		updates := map[string]interface{}{
			"title":       tmdbItem.Title,
			"overview":    tmdbItem.Overview,
			"poster_path": tmdbItem.PosterURL,
			"tmdb_id":     tmdbItem.TmdbID,
			"rating":      tmdbItem.VoteAverage,
			"vote_count":  tmdbItem.VoteCount,
			"status":      "matched",
		}
		if tmdbItem.BackdropURL != "" {
			updates["backdrop_path"] = tmdbItem.BackdropURL
		}
		if !releaseDate.IsZero() {
			updates["release_date"] = releaseDate
		}

		// 获取额外元数据：分类、演员、时长
		enrich := s.GetTmdbEnrichment(tmdbItem.TmdbID, m.Type)
		if enrich.Genres != "" {
			updates["genres"] = enrich.Genres
		}
		if enrich.Cast != "" {
			updates["cast"] = enrich.Cast
		}
		if enrich.Runtime > 0 {
			updates["duration"] = enrich.Runtime
		}

		if err := s.db.Model(&model.Media{}).Where("id = ?", m.ID).Updates(updates).Error; err != nil {
			mr.Status = "failed"
			mr.Error = "数据库更新失败: " + err.Error()
		} else {
			mr.Status = "matched"
			mr.TmdbID = tmdbItem.TmdbID
			mr.NewTitle = tmdbItem.Title
		}

		results = append(results, mr)
	}
	return results, nil
}

// GetTmdbHotMovies 获取 TMDB 热门电影
func (s *ExploreService) GetTmdbHotMovies(page, pageSize int) (*TmdbHotShowsResponse, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	if page <= 0 {
		page = 1
	}
	if pageSize <= 0 {
		pageSize = 20
	}
	if pageSize > 100 {
		pageSize = 100
	}

	uri := fmt.Sprintf(
		"https://api.themoviedb.org/3/movie/popular?api_key=%s&language=zh-CN&page=%d",
		s.getAPIKey(), page,
	)

	resp, err := s.httpClient.Get(uri)
	if err != nil {
		return nil, fmt.Errorf("tmdb request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb api returned status %d", resp.StatusCode)
	}

	var tmdbResp struct {
		Page       int `json:"page"`
		TotalPages int `json:"total_pages"`
		TotalItems int `json:"total_results"`
		Results    []struct {
			ID           int     `json:"id"`
			Title        string  `json:"title"`
			Overview     string  `json:"overview"`
			PosterPath   string  `json:"poster_path"`
			BackdropPath string  `json:"backdrop_path"`
			ReleaseDate  string  `json:"release_date"`
			VoteAverage  float64 `json:"vote_average"`
			VoteCount    int     `json:"vote_count"`
		} `json:"results"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&tmdbResp); err != nil {
		return nil, fmt.Errorf("failed to decode tmdb response: %w", err)
	}

	items := make([]TmdbHotShow, 0, len(tmdbResp.Results))
	for _, r := range tmdbResp.Results {
		item := TmdbHotShow{
			TmdbID:       r.ID,
			Title:        r.Title,
			Overview:     r.Overview,
			FirstAirDate: r.ReleaseDate,
			VoteAverage:  r.VoteAverage,
			VoteCount:    r.VoteCount,
		}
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

// DiscoverTmdbMovies 搜索/发现 TMDB 电影
func (s *ExploreService) DiscoverTmdbMovies(query, language string, genreID, year, page, pageSize int) (*TmdbHotShowsResponse, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	if page <= 0 {
		page = 1
	}
	if pageSize <= 0 {
		pageSize = 20
	}
	if pageSize > 100 {
		pageSize = 100
	}

	baseURL := "https://api.themoviedb.org/3/discover/movie"
	if query != "" {
		baseURL = "https://api.themoviedb.org/3/search/movie"
	}

	params := url.Values{}
	params.Set("api_key", s.getAPIKey())
	params.Set("language", "zh-CN")
	params.Set("page", fmt.Sprintf("%d", page))

	if query != "" {
		params.Set("query", query)
		if year > 0 {
			params.Set("year", fmt.Sprintf("%d", year))
		}
	} else {
		params.Set("sort_by", "popularity.desc")
		if genreID > 0 {
			params.Set("with_genres", fmt.Sprintf("%d", genreID))
		}
		if year > 0 {
			params.Set("primary_release_year", fmt.Sprintf("%d", year))
		}
		if language != "" {
			params.Set("with_original_language", language)
		}
	}

	resp, err := s.httpClient.Get(baseURL + "?" + params.Encode())
	if err != nil {
		return nil, fmt.Errorf("tmdb discover request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb discover api returned status %d", resp.StatusCode)
	}

	var raw struct {
		Page       int `json:"page"`
		TotalPages int `json:"total_pages"`
		TotalItems int `json:"total_results"`
		Results    []struct {
			ID           int     `json:"id"`
			Title        string  `json:"title"`
			Overview     string  `json:"overview"`
			PosterPath   string  `json:"poster_path"`
			BackdropPath string  `json:"backdrop_path"`
			ReleaseDate  string  `json:"release_date"`
			VoteAverage  float64 `json:"vote_average"`
			VoteCount    int     `json:"vote_count"`
		} `json:"results"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode discover response: %w", err)
	}

	items := make([]TmdbHotShow, 0, len(raw.Results))
	for _, r := range raw.Results {
		item := TmdbHotShow{
			TmdbID:       r.ID,
			Title:        r.Title,
			Overview:     r.Overview,
			FirstAirDate: r.ReleaseDate,
			VoteAverage:  r.VoteAverage,
			VoteCount:    r.VoteCount,
		}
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
		Total:      raw.TotalItems,
		Page:       raw.Page,
		PageSize:   pageSize,
		TotalPages: raw.TotalPages,
	}, nil
}

// GetTmdbMovieGenres 获取 TMDB 电影分类列表
func (s *ExploreService) GetTmdbMovieGenres() ([]TmdbGenre, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	uri := fmt.Sprintf(
		"https://api.themoviedb.org/3/genre/movie/list?api_key=%s&language=zh-CN",
		s.getAPIKey(),
	)

	resp, err := s.httpClient.Get(uri)
	if err != nil {
		return nil, fmt.Errorf("tmdb genre request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb genre api returned status %d", resp.StatusCode)
	}

	var raw struct {
		Genres []TmdbGenre `json:"genres"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode genre response: %w", err)
	}

	return raw.Genres, nil
}

// SearchTmdbTV 搜索 TMDB 剧集，返回多条结果供用户选择
func (s *ExploreService) SearchTmdbTV(title string) ([]TmdbHotShow, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	params := url.Values{}
	params.Set("api_key", s.getAPIKey())
	params.Set("language", "zh-CN")
	params.Set("query", title)
	params.Set("page", "1")

	resp, err := s.httpClient.Get("https://api.themoviedb.org/3/search/tv?" + params.Encode())
	if err != nil {
		return nil, fmt.Errorf("tmdb search request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb search api returned status %d", resp.StatusCode)
	}

	var raw struct {
		Results []struct {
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

	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode search response: %w", err)
	}

	items := make([]TmdbHotShow, 0, len(raw.Results))
	for _, r := range raw.Results {
		item := TmdbHotShow{
			TmdbID:       r.ID,
			Title:        r.Name,
			Overview:     r.Overview,
			FirstAirDate: r.FirstAirDate,
			VoteAverage:  r.VoteAverage,
			VoteCount:    r.VoteCount,
		}
		if r.PosterPath != "" {
			item.PosterURL = "https://image.tmdb.org/t/p/w500" + r.PosterPath
		}
		if r.BackdropPath != "" {
			item.BackdropURL = "https://image.tmdb.org/t/p/w1280" + r.BackdropPath
		}
		items = append(items, item)
	}
	return items, nil
}

// SearchTmdbMovie 搜索 TMDB 电影，返回多条结果供用户选择
func (s *ExploreService) SearchTmdbMovie(title string) ([]TmdbHotShow, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	params := url.Values{}
	params.Set("api_key", s.getAPIKey())
	params.Set("language", "zh-CN")
	params.Set("query", title)
	params.Set("page", "1")

	resp, err := s.httpClient.Get("https://api.themoviedb.org/3/search/movie?" + params.Encode())
	if err != nil {
		return nil, fmt.Errorf("tmdb search request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb search api returned status %d", resp.StatusCode)
	}

	var raw struct {
		Results []struct {
			ID           int     `json:"id"`
			Title        string  `json:"title"`
			Overview     string  `json:"overview"`
			PosterPath   string  `json:"poster_path"`
			BackdropPath string  `json:"backdrop_path"`
			ReleaseDate  string  `json:"release_date"`
			VoteAverage  float64 `json:"vote_average"`
			VoteCount    int     `json:"vote_count"`
		} `json:"results"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode search response: %w", err)
	}

	items := make([]TmdbHotShow, 0, len(raw.Results))
	for _, r := range raw.Results {
		item := TmdbHotShow{
			TmdbID:       r.ID,
			Title:        r.Title,
			Overview:     r.Overview,
			FirstAirDate: r.ReleaseDate,
			VoteAverage:  r.VoteAverage,
			VoteCount:    r.VoteCount,
		}
		if r.PosterPath != "" {
			item.PosterURL = "https://image.tmdb.org/t/p/w500" + r.PosterPath
		}
		if r.BackdropPath != "" {
			item.BackdropURL = "https://image.tmdb.org/t/p/w1280" + r.BackdropPath
		}
		items = append(items, item)
	}
	return items, nil
}

// TmdbMovieDetail TMDB 电影详情
type TmdbMovieDetail struct {
	TmdbID       int      `json:"tmdb_id"`
	Title        string   `json:"title"`
	OriginalName string   `json:"original_name"`
	Overview     string   `json:"overview"`
	Tagline      string   `json:"tagline"`
	PosterURL    string   `json:"poster_url"`
	BackdropURL  string   `json:"backdrop_url"`
	ReleaseDate  string   `json:"release_date"`
	Status       string   `json:"status"`
	VoteAverage  float64  `json:"vote_average"`
	VoteCount    int      `json:"vote_count"`
	Runtime      int      `json:"runtime"`
	Budget       int64    `json:"budget"`
	Revenue      int64    `json:"revenue"`
	Genres       []string `json:"genres"`
	Cast         []string `json:"cast"`
	Homepage     string   `json:"homepage"`
}

// GetTmdbMovieDetail 获取 TMDB 电影详情（含演职员和分类）
func (s *ExploreService) GetTmdbMovieDetail(tmdbID int) (*TmdbMovieDetail, error) {
	if s.getAPIKey() == "" {
		return nil, ErrTmdbNotConfigured
	}

	uri := fmt.Sprintf(
		"https://api.themoviedb.org/3/movie/%d?api_key=%s&language=zh-CN&append_to_response=credits",
		tmdbID, s.getAPIKey(),
	)

	resp, err := s.httpClient.Get(uri)
	if err != nil {
		return nil, fmt.Errorf("tmdb request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("tmdb api returned status %d", resp.StatusCode)
	}

	var raw struct {
		ID            int     `json:"id"`
		Title         string  `json:"title"`
		OriginalTitle string  `json:"original_title"`
		Overview      string  `json:"overview"`
		Tagline       string  `json:"tagline"`
		PosterPath    string  `json:"poster_path"`
		BackdropPath  string  `json:"backdrop_path"`
		ReleaseDate   string  `json:"release_date"`
		Status        string  `json:"status"`
		VoteAverage   float64 `json:"vote_average"`
		VoteCount     int     `json:"vote_count"`
		Runtime       int     `json:"runtime"`
		Budget        int64   `json:"budget"`
		Revenue       int64   `json:"revenue"`
		Genres        []struct {
			Name string `json:"name"`
		} `json:"genres"`
		Credits struct {
			Cast []struct {
				Name string `json:"name"`
			} `json:"cast"`
		} `json:"credits"`
		Homepage string `json:"homepage"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("failed to decode tmdb response: %w", err)
	}

	genres := make([]string, 0, len(raw.Genres))
	for _, g := range raw.Genres {
		genres = append(genres, g.Name)
	}

	cast := make([]string, 0, len(raw.Credits.Cast))
	for i, c := range raw.Credits.Cast {
		if i >= 12 {
			break
		}
		cast = append(cast, c.Name)
	}

	detail := &TmdbMovieDetail{
		TmdbID:       raw.ID,
		Title:        raw.Title,
		OriginalName: raw.OriginalTitle,
		Overview:     raw.Overview,
		Tagline:      raw.Tagline,
		ReleaseDate:  raw.ReleaseDate,
		Status:       raw.Status,
		VoteAverage:  raw.VoteAverage,
		VoteCount:    raw.VoteCount,
		Runtime:      raw.Runtime,
		Budget:       raw.Budget,
		Revenue:      raw.Revenue,
		Genres:       genres,
		Cast:         cast,
		Homepage:     raw.Homepage,
	}

	if raw.PosterPath != "" {
		detail.PosterURL = "https://image.tmdb.org/t/p/w500" + raw.PosterPath
	}
	if raw.BackdropPath != "" {
		detail.BackdropURL = "https://image.tmdb.org/t/p/w1280" + raw.BackdropPath
	}

	return detail, nil
}

// tmdbEnrichment holds extra fields from TMDB detail API
type tmdbEnrichment struct {
	Genres  string
	Cast    string
	Runtime int
}

// GetTmdbEnrichment fetches cast, genres, and runtime from TMDB detail
func (s *ExploreService) GetTmdbEnrichment(tmdbID int, mediaType string) *tmdbEnrichment {
	result := &tmdbEnrichment{}

	switch mediaType {
	case "movie":
		detail, err := s.GetTmdbMovieDetail(tmdbID)
		if err != nil {
			log.Printf("[GetTmdbEnrichment] movie detail fetch failed for tmdb_id=%d: %v", tmdbID, err)
			return result
		}
		result.Genres = strings.Join(detail.Genres, ",")
		result.Cast = strings.Join(detail.Cast, ",")
		result.Runtime = detail.Runtime * 60 // convert minutes to seconds
	case "show":
		detail, err := s.GetTmdbShowDetail(tmdbID)
		if err != nil {
			log.Printf("[GetTmdbEnrichment] show detail fetch failed for tmdb_id=%d: %v", tmdbID, err)
			return result
		}
		result.Genres = strings.Join(detail.Genres, ",")
		result.Cast = strings.Join(detail.Cast, ",")
		result.Runtime = 0 // TV shows don't have a single runtime
	}

	return result
}
