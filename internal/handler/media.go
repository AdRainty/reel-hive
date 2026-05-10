package handler

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/service"
)

// MediaHandler 媒体相关 Handler
type MediaHandler struct {
	mediaService      *service.MediaService
	exploreService    *service.ExploreService
	collectionService *service.CollectionService
}

// NewMediaHandler 创建媒体 Handler
func NewMediaHandler(mediaService *service.MediaService, exploreService *service.ExploreService, collectionService *service.CollectionService) *MediaHandler {
	return &MediaHandler{mediaService: mediaService, exploreService: exploreService, collectionService: collectionService}
}

// List 获取媒体列表（分页、过滤）
func (h *MediaHandler) List(c *gin.Context) {
	var q service.ListQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		q.Page = 1
		q.PageSize = 20
	}

	result, err := h.mediaService.List(q)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取媒体列表失败"})
		return
	}

	c.JSON(http.StatusOK, result)
}

// GetDetail 获取媒体详情
func (h *MediaHandler) GetDetail(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的媒体 ID"})
		return
	}

	media, err := h.mediaService.GetByID(uint(id))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "媒体不存在"})
		return
	}

	// 查询该媒体所属的合集
	collections, _ := h.collectionService.GetCollectionsForMedia(uint(id))

	c.JSON(http.StatusOK, gin.H{
		"media":       media,
		"collections": collections,
	})
}

// Update 更新媒体信息（用于 TMDB 数据修正等维护操作）
func (h *MediaHandler) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的媒体 ID"})
		return
	}

	// 先获取现有媒体记录
	_, err = h.mediaService.GetByID(uint(id))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "媒体不存在"})
		return
	}

	// 解析请求体中的字段（只更新允许修改的字段）
	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的请求数据"})
		return
	}

	// 白名单：只允许更新以下字段
	allowedFields := map[string]bool{
		"title": true, "overview": true, "poster_path": true,
		"backdrop_path": true, "release_date": true, "rating": true,
		"vote_count": true, "tmdb_id": true, "status": true,
		"genres": true, "cast": true, "watch_status": true,
		"duration": true,
	}

	for key := range updates {
		if !allowedFields[key] {
			c.JSON(http.StatusBadRequest, gin.H{"error": "不允许修改字段: " + key})
			return
		}
	}

	// 使用 GORM Updates 只更新传入的字段
	if err := h.mediaService.UpdateFields(uint(id), updates); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}

	// 如果设置了 tmdb_id，自动从 TMDB 获取分类/演员/时长等扩展信息
	if tmdbID, ok := updates["tmdb_id"]; ok && h.exploreService != nil {
		var tid int
		switch v := tmdbID.(type) {
		case float64:
			tid = int(v)
		case int:
			tid = v
		}
		if tid > 0 {
			media, _ := h.mediaService.GetByID(uint(id))
			if media != nil && (media.Type == "movie" || media.Type == "show") {
				enrich := h.exploreService.GetTmdbEnrichment(tid, media.Type)
				enrichUpdates := map[string]interface{}{}
				if enrich.Genres != "" {
					enrichUpdates["genres"] = enrich.Genres
				}
				if enrich.Cast != "" {
					enrichUpdates["cast"] = enrich.Cast
				}
				if enrich.Runtime > 0 {
					enrichUpdates["duration"] = enrich.Runtime
				}
				if len(enrichUpdates) > 0 {
					_ = h.mediaService.UpdateFields(uint(id), enrichUpdates)
				}
			}
		}
	}

	updated, _ := h.mediaService.GetByID(uint(id))
	c.JSON(http.StatusOK, updated)
}

// RefreshTMDBMeta 从 TMDB 刷新媒体元数据
func (h *MediaHandler) RefreshTMDBMeta(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的媒体 ID"})
		return
	}

	media, err := h.mediaService.GetByID(uint(id))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "媒体不存在"})
		return
	}

	if h.exploreService == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB 服务不可用"})
		return
	}

	// 根据媒体类型搜索 TMDB
	var tmdbItem *service.TmdbHotShow
	switch media.Type {
	case "movie":
		tmdbItem, err = h.exploreService.SearchTmdbMovieByTitle(media.Title)
	case "show":
		tmdbItem, err = h.exploreService.SearchTmdbTVByTitle(media.Title)
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "不支持的媒体类型，仅电影和剧集支持 TMDB 匹配"})
		return
	}

	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusNotFound, gin.H{"error": "TMDB 匹配失败: " + err.Error()})
		return
	}

	// 更新媒体记录中的 TMDB 元数据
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

	// 获取额外 TMDB 元数据：分类、演员、时长
	enrich := h.exploreService.GetTmdbEnrichment(tmdbItem.TmdbID, media.Type)
	if enrich.Genres != "" {
		updates["genres"] = enrich.Genres
	}
	if enrich.Cast != "" {
		updates["cast"] = enrich.Cast
	}
	if enrich.Runtime > 0 {
		updates["duration"] = enrich.Runtime
	}

	if err := h.mediaService.UpdateFields(uint(id), updates); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新媒体元数据失败"})
		return
	}

	updated, _ := h.mediaService.GetByID(uint(id))
	c.JSON(http.StatusOK, updated)
}

// Delete 删除媒体
func (h *MediaHandler) Delete(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的媒体 ID"})
		return
	}

	if err := h.mediaService.Delete(uint(id)); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "删除成功"})
}

// Stats 获取媒体统计信息
func (h *MediaHandler) Stats(c *gin.Context) {
	counts, err := h.mediaService.CountByType()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取统计信息失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"counts": counts})
}

// Search 搜索媒体库
func (h *MediaHandler) Search(c *gin.Context) {
	q := c.Query("q")
	if q == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入搜索关键词"})
		return
	}

	items, err := h.mediaService.Search(q)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "搜索失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"items": items, "query": q, "total": len(items)})
}

// UploadImage 上传媒体海报/背景图
func (h *MediaHandler) UploadImage(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的媒体 ID"})
		return
	}

	// 确认媒体存在
	_, err = h.mediaService.GetByID(uint(id))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "媒体不存在"})
		return
	}

	// 获取上传文件
	file, header, err := c.Request.FormFile("image")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请选择图片文件"})
		return
	}
	defer file.Close()

	// 限制文件大小（5MB）
	if header.Size > 5*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "图片文件不能超过 5MB"})
		return
	}

	// 保存文件到 media 目录
	path, err := h.mediaService.SaveMediaImage(uint(id), file, header.Filename)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	// 根据表单字段决定更新 poster 还是 backdrop
	imageType := c.PostForm("type") // "poster" or "backdrop"
	field := "poster_path"
	if imageType == "backdrop" {
		field = "backdrop_path"
	}

	updates := map[string]interface{}{field: path}
	if err := h.mediaService.UpdateFields(uint(id), updates); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"url": path, "message": "上传成功"})
}
