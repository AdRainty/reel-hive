package handler

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/service"
)

// ExploreHandler 探索发现 Handler
type ExploreHandler struct {
	exploreService *service.ExploreService
	mikanService   *service.MikanService
	jackettService *service.JackettService
}

// NewExploreHandler 创建探索 Handler
func NewExploreHandler(exploreService *service.ExploreService, mikanService *service.MikanService, jackettService *service.JackettService) *ExploreHandler {
	return &ExploreHandler{
		exploreService: exploreService,
		mikanService:   mikanService,
		jackettService: jackettService,
	}
}

// TmdbHotShows 获取 TMDB 热门剧集
func (h *ExploreHandler) TmdbHotShows(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))

	result, err := h.exploreService.GetTmdbHotShows(page, pageSize)
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "获取 TMDB 数据失败"})
		return
	}

	c.JSON(http.StatusOK, result)
}

// TmdbShowDetail 获取 TMDB 剧集详情
func (h *ExploreHandler) TmdbShowDetail(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的剧集 ID"})
		return
	}

	detail, err := h.exploreService.GetTmdbShowDetail(id)
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "获取剧集详情失败"})
		return
	}

	c.JSON(http.StatusOK, detail)
}

// TmdbGenres 获取 TMDB 电视剧分类列表
func (h *ExploreHandler) TmdbGenres(c *gin.Context) {
	genres, err := h.exploreService.GetTmdbTVGenres()
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "获取分类列表失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"items": genres})
}

// TmdbDiscover 搜索/发现 TMDB 剧集
func (h *ExploreHandler) TmdbDiscover(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))
	genreID, _ := strconv.Atoi(c.DefaultQuery("genre_id", "0"))
	year, _ := strconv.Atoi(c.DefaultQuery("year", "0"))

	query := c.Query("query")
	language := c.Query("language")

	result, err := h.exploreService.DiscoverTmdbShows(query, language, genreID, year, page, pageSize)
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "获取 TMDB 数据失败"})
		return
	}

	c.JSON(http.StatusOK, result)
}

// BatchMatchMedia 批量匹配待处理媒体与 TMDB 数据
func (h *ExploreHandler) BatchMatchMedia(c *gin.Context) {
	limit := 0 // 默认不限制
	if l := c.Query("limit"); l != "" {
		limit, _ = strconv.Atoi(l)
	}

	results, err := h.exploreService.BatchMatchPendingMedia(limit)
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "批量匹配失败: " + err.Error()})
		return
	}

	matched := 0
	failed := 0
	for _, r := range results {
		if r.Status == "matched" {
			matched++
		} else {
			failed++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"results": results,
		"total":   len(results),
		"matched": matched,
		"failed":  failed,
	})
}

// MikanRSS 获取蜜柑计划 RSS 订阅内容
func (h *ExploreHandler) MikanRSS(c *gin.Context) {
	result, err := h.mikanService.FetchRSS()
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, result)
}

// TmdbHotMovies 获取 TMDB 热门电影
func (h *ExploreHandler) TmdbHotMovies(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))

	result, err := h.exploreService.GetTmdbHotMovies(page, pageSize)
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "获取 TMDB 数据失败"})
		return
	}

	c.JSON(http.StatusOK, result)
}

// TmdbMovieGenres 获取 TMDB 电影分类列表
func (h *ExploreHandler) TmdbMovieGenres(c *gin.Context) {
	genres, err := h.exploreService.GetTmdbMovieGenres()
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "获取分类列表失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"items": genres})
}

// TmdbDiscoverMovies 搜索/发现 TMDB 电影
func (h *ExploreHandler) TmdbDiscoverMovies(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))
	genreID, _ := strconv.Atoi(c.DefaultQuery("genre_id", "0"))
	year, _ := strconv.Atoi(c.DefaultQuery("year", "0"))

	query := c.Query("query")
	language := c.Query("language")

	result, err := h.exploreService.DiscoverTmdbMovies(query, language, genreID, year, page, pageSize)
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "获取 TMDB 数据失败"})
		return
	}

	c.JSON(http.StatusOK, result)
}

// TmdbMovieDetail 获取 TMDB 电影详情
func (h *ExploreHandler) TmdbMovieDetail(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的电影 ID"})
		return
	}

	detail, err := h.exploreService.GetTmdbMovieDetail(id)
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "获取电影详情失败"})
		return
	}

	c.JSON(http.StatusOK, detail)
}

// TmdbSearchTV 搜索 TMDB 剧集（返回多条结果）
func (h *ExploreHandler) TmdbSearchTV(c *gin.Context) {
	q := c.Query("q")
	if q == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入搜索关键词"})
		return
	}

	results, err := h.exploreService.SearchTmdbTV(q)
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "搜索失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"items": results, "query": q, "total": len(results)})
}

// TmdbSearchMovie 搜索 TMDB 电影（返回多条结果）
func (h *ExploreHandler) TmdbSearchMovie(c *gin.Context) {
	q := c.Query("q")
	if q == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入搜索关键词"})
		return
	}

	results, err := h.exploreService.SearchTmdbMovie(q)
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "搜索失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"items": results, "query": q, "total": len(results)})
}

// JackettSearch 通过 Jackett 搜索全网磁力资源
func (h *ExploreHandler) JackettSearch(c *gin.Context) {
	q := c.Query("q")
	if q == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入搜索关键词"})
		return
	}

	result, err := h.jackettService.Search(q)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, result)
}
