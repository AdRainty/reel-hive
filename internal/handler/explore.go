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
}

// NewExploreHandler 创建探索 Handler
func NewExploreHandler(exploreService *service.ExploreService) *ExploreHandler {
	return &ExploreHandler{exploreService: exploreService}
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
