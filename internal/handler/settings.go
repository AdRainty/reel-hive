package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/service"
)

// SettingsHandler 系统设置 Handler
type SettingsHandler struct {
	settingsService *service.SettingsService
}

// NewSettingsHandler 创建设置 Handler
func NewSettingsHandler(settingsService *service.SettingsService) *SettingsHandler {
	return &SettingsHandler{settingsService: settingsService}
}

// GetAll 获取所有设置项
func (h *SettingsHandler) GetAll(c *gin.Context) {
	settings, err := h.settingsService.GetAll()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取设置失败"})
		return
	}

	if settings == nil {
		settings = make(map[string]string)
	}

	c.JSON(http.StatusOK, settings)
}

// Update 更新设置项（批量）
func (h *SettingsHandler) Update(c *gin.Context) {
	var req map[string]string
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "参数格式错误"})
		return
	}

	// 只允许写入已知的 key，未知 key 静默跳过
	// 这样前端可以直接将从 GetAll 获取的全部数据回传，无需过滤
	allowed := map[string]bool{
		"tmdb_api_key":           true,
		"mikan_rss_token":        true,
		"mikan_proxy":            true,
		"mikan_domain":           true,
		"jackett_url":            true,
		"jackett_api_key":        true,
		"download_type":          true,
		"download_url":           true,
		"download_username":      true,
		"download_password":      true,
		"download_token":         true,
		"download_save_path":     true,
		"download_rename_format": true,
	}

	filtered := make(map[string]string, len(req))
	for key, value := range req {
		if allowed[key] {
			filtered[key] = value
		}
	}

	if err := h.settingsService.BatchSet(filtered); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "保存设置失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "设置已保存"})
}
