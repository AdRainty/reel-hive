package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/service"
)

// MediaHandler 媒体相关 Handler
type MediaHandler struct {
	mediaService *service.MediaService
}

// NewMediaHandler 创建媒体 Handler
func NewMediaHandler(mediaService *service.MediaService) *MediaHandler {
	return &MediaHandler{mediaService: mediaService}
}

// List 获取媒体列表（分页、过滤）
func (h *MediaHandler) List(c *gin.Context) {
	var q service.ListQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		// 绑定失败时使用默认值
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

	c.JSON(http.StatusOK, media)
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
