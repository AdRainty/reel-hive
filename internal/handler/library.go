package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/service"
)

// LibraryHandler 媒体库管理 Handler
type LibraryHandler struct {
	libService *service.LibraryService
}

// NewLibraryHandler 创建媒体库 Handler
func NewLibraryHandler(libService *service.LibraryService) *LibraryHandler {
	return &LibraryHandler{libService: libService}
}

// GetPaths 获取所有媒体库目录
func (h *LibraryHandler) GetPaths(c *gin.Context) {
	paths, err := h.libService.GetLibraryPaths()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取配置失败"})
		return
	}
	c.JSON(http.StatusOK, paths)
}

// SetPaths 设置媒体库目录
func (h *LibraryHandler) SetPaths(c *gin.Context) {
	var paths map[string][]string
	if err := c.ShouldBindJSON(&paths); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "参数格式错误"})
		return
	}

	if err := h.libService.SetLibraryPaths(paths); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "保存失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "保存成功"})
}

// AddPath 添加单个目录
func (h *LibraryHandler) AddPath(c *gin.Context) {
	var req struct {
		Type string `json:"type" binding:"required"`
		Path string `json:"path" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "参数格式错误"})
		return
	}

	if err := h.libService.AddLibraryPath(req.Type, req.Path); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "添加失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "添加成功"})
}

// RemovePath 删除单个目录
func (h *LibraryHandler) RemovePath(c *gin.Context) {
	var req struct {
		Type string `json:"type" binding:"required"`
		Path string `json:"path" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "参数格式错误"})
		return
	}

	if err := h.libService.RemoveLibraryPath(req.Type, req.Path); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "删除成功"})
}
