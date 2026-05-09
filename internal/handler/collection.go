package handler

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/model"
	"github.com/reelhive/reelhive/internal/service"
	"gorm.io/gorm"
)

// CollectionHandler 合集 Handler
type CollectionHandler struct {
	collectionService *service.CollectionService
	mediaService      *service.MediaService
	exploreService    *service.ExploreService
}

// NewCollectionHandler 创建合集 Handler
func NewCollectionHandler(collectionService *service.CollectionService, mediaService *service.MediaService, exploreService *service.ExploreService) *CollectionHandler {
	return &CollectionHandler{collectionService: collectionService, mediaService: mediaService, exploreService: exploreService}
}

// List 获取合集列表
func (h *CollectionHandler) List(c *gin.Context) {
	colType := c.Query("type")
	items, err := h.collectionService.List(colType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取合集列表失败"})
		return
	}
	if items == nil {
		items = []*model.Collection{}
	}
	c.JSON(http.StatusOK, gin.H{"items": items, "total": len(items)})
}

// GetDetail 获取合集详情
func (h *CollectionHandler) GetDetail(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集 ID"})
		return
	}

	detail, err := h.collectionService.GetDetail(uint(id))
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "合集不存在"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取合集详情失败"})
		return
	}

	c.JSON(http.StatusOK, detail)
}

// Create 创建合集
func (h *CollectionHandler) Create(c *gin.Context) {
	var req struct {
		Title        string `json:"title" binding:"required"`
		Type         string `json:"type" binding:"required"`
		Overview     string `json:"overview"`
		PosterPath   string `json:"poster_path"`
		BackdropPath string `json:"backdrop_path"`
		TMDBID       int    `json:"tmdb_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "参数格式错误"})
		return
	}

	collection := &model.Collection{
		Title:        req.Title,
		Type:         req.Type,
		Overview:     req.Overview,
		PosterPath:   req.PosterPath,
		BackdropPath: req.BackdropPath,
		TMDBID:       req.TMDBID,
	}

	if err := h.collectionService.Create(collection); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, collection)
}

// Update 更新合集
func (h *CollectionHandler) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集 ID"})
		return
	}

	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的请求数据"})
		return
	}

	if err := h.collectionService.Update(uint(id), updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	detail, _ := h.collectionService.GetDetail(uint(id))
	if detail == nil {
		c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
		return
	}
	c.JSON(http.StatusOK, detail)
}

// Delete 删除合集
func (h *CollectionHandler) Delete(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集 ID"})
		return
	}

	if err := h.collectionService.Delete(uint(id)); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "删除成功"})
}

// AddItem 向合集添加媒体
func (h *CollectionHandler) AddItem(c *gin.Context) {
	collectionID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集 ID"})
		return
	}

	var req struct {
		MediaID       uint `json:"media_id" binding:"required"`
		SortOrder     int  `json:"sort_order"`
		SeasonNumber  int  `json:"season_number"`
		EpisodeNumber int  `json:"episode_number"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "参数格式错误"})
		return
	}

	item := &model.CollectionItem{
		CollectionID:  uint(collectionID),
		MediaID:       req.MediaID,
		SortOrder:     req.SortOrder,
		SeasonNumber:  req.SeasonNumber,
		EpisodeNumber: req.EpisodeNumber,
	}

	if err := h.collectionService.AddItem(item); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, item)
}

// RemoveItem 从合集移除媒体
func (h *CollectionHandler) RemoveItem(c *gin.Context) {
	itemID, err := strconv.ParseUint(c.Param("itemId"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的项目 ID"})
		return
	}

	if err := h.collectionService.RemoveItem(uint(itemID)); err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "项目不存在"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "移除成功"})
}

// ReorderItems 批量更新排序
func (h *CollectionHandler) ReorderItems(c *gin.Context) {
	collectionID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集 ID"})
		return
	}

	var orders []struct {
		ID        uint `json:"id"`
		SortOrder int  `json:"sort_order"`
	}
	if err := c.ShouldBindJSON(&orders); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "参数格式错误"})
		return
	}

	if err := h.collectionService.ReorderItems(uint(collectionID), orders); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "排序更新失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "排序更新成功"})
}

// ListUnified 返回合辑 + 独立媒体（用于类型页面展示）
func (h *CollectionHandler) ListUnified(c *gin.Context) {
	var q service.ListQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		q.Page = 1
		q.PageSize = 20
	}

	// 将媒体类型映射为合集类型
	colType := mapMediaTypeToColType(q.Type)
	if colType == "" {
		// 如果无法映射或无类型参数，只返回媒体列表
		result, err := h.mediaService.List(q)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "获取媒体列表失败"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"collections": []service.CollectionCard{}, "media": result})
		return
	}

	// 获取该类型的合集卡片
	cards, err := h.collectionService.GetCollectionCards(colType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取合集列表失败"})
		return
	}

	// 获取已归入合集的媒体 ID，从独立媒体列表中排除
	excludeIDs, err := h.collectionService.GetCollectionMediaIDs(colType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取媒体列表失败"})
		return
	}

	mediaResult, err := h.mediaService.ListExcludingIDs(q, excludeIDs)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取媒体列表失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"collections": cards,
		"media":       mediaResult,
	})
}

// Disband 解散合集：删除合集及所有关联项，释放媒体回媒体库
func (h *CollectionHandler) Disband(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集 ID"})
		return
	}

	if err := h.collectionService.Disband(uint(id)); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "解散合集失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "合集已解散，所有媒体已释放回媒体库"})
}

// UploadImage 上传合集海报/背景图
func (h *CollectionHandler) UploadImage(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集 ID"})
		return
	}

	file, header, err := c.Request.FormFile("image")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请选择图片文件"})
		return
	}
	defer file.Close()

	if header.Size > 5*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "图片文件不能超过 5MB"})
		return
	}

	path, err := h.mediaService.SaveMediaImage(uint(id), file, header.Filename)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	imageType := c.PostForm("type") // "poster" or "backdrop"
	field := "poster_path"
	if imageType == "backdrop" {
		field = "backdrop_path"
	}

	updates := map[string]interface{}{field: path}
	if err := h.collectionService.Update(uint(id), updates); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"url": path, "message": "上传成功"})
}

// RefreshTMDB 从 TMDB 拉取元数据并推送到合集下所有媒体项
func (h *CollectionHandler) RefreshTMDB(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集 ID"})
		return
	}

	detail, err := h.collectionService.GetDetail(uint(id))
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "合集不存在"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取合集详情失败"})
		return
	}

	if h.exploreService == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB 服务不可用"})
		return
	}

	// 根据合集类型搜索 TMDB
	var tmdbItem *service.TmdbHotShow
	if detail.Type == "series" {
		tmdbItem, err = h.exploreService.SearchTmdbTVByTitle(detail.Title)
	} else {
		tmdbItem, err = h.exploreService.SearchTmdbMovieByTitle(detail.Title)
	}
	if err != nil {
		if errors.Is(err, service.ErrTmdbNotConfigured) {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "TMDB API 未配置"})
			return
		}
		c.JSON(http.StatusNotFound, gin.H{"error": "TMDB 匹配失败: " + err.Error()})
		return
	}

	// 构建更新数据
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

	enrich := h.exploreService.GetTmdbEnrichment(tmdbItem.TmdbID, detail.Type)
	if enrich.Genres != "" {
		updates["genres"] = enrich.Genres
	}
	if enrich.Cast != "" {
		updates["cast"] = enrich.Cast
	}
	if enrich.Runtime > 0 {
		updates["duration"] = enrich.Runtime
	}

	// 推送元数据到合集下所有媒体项
	if err := h.collectionService.PushTMDBToItems(uint(id), updates); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "推送元数据失败"})
		return
	}

	// 更新合集自身
	collectionUpdates := map[string]interface{}{
		"tmdb_id":       tmdbItem.TmdbID,
		"poster_path":   tmdbItem.PosterURL,
		"backdrop_path": tmdbItem.BackdropURL,
		"overview":      tmdbItem.Overview,
	}
	_ = h.collectionService.Update(uint(id), collectionUpdates)

	c.JSON(http.StatusOK, gin.H{
		"message": "TMDB 元数据已推送到所有媒体项",
		"tmdb_id": tmdbItem.TmdbID,
	})
}

// mapMediaTypeToColType 将媒体类型映射为合集类型
func mapMediaTypeToColType(mediaType string) string {
	switch mediaType {
	case "movie":
		return "movie_collection"
	case "show":
		return "series"
	case "music":
		return "music_collection"
	case "photo":
		return "photo_collection"
	default:
		return ""
	}
}

// SearchMedia 搜索媒体（用于添加到合集时查找）
func (h *CollectionHandler) SearchMedia(c *gin.Context) {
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
	if items == nil {
		items = []*model.Media{}
	}

	c.JSON(http.StatusOK, gin.H{"items": items, "total": len(items)})
}
