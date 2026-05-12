package handler

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/service"
)

// DownloadHandler 下载器 Handler
type DownloadHandler struct {
	downloadService *service.DownloadService
}

// NewDownloadHandler 创建下载器 Handler
func NewDownloadHandler(downloadService *service.DownloadService) *DownloadHandler {
	return &DownloadHandler{downloadService: downloadService}
}

// SendDownload 将磁力链接或种子 URL 发送到下载器
func (h *DownloadHandler) SendDownload(c *gin.Context) {
	var req struct {
		URL   string `json:"url" binding:"required"`
		Title string `json:"title"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "参数格式错误"})
		return
	}

	// 校验链接格式：接受 magnet 链接和 http/https URL
	if !strings.HasPrefix(req.URL, "magnet:") &&
		!strings.HasPrefix(req.URL, "http://") &&
		!strings.HasPrefix(req.URL, "https://") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的链接格式，仅支持磁力链接和 HTTP 种子地址"})
		return
	}

	if err := h.downloadService.SendURL(req.URL, req.Title); err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "已发送到下载器"})
}
