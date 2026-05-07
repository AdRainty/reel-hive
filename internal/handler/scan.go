package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/service"
)

// ScanHandler 扫描任务相关 Handler
type ScanHandler struct {
	scannerService *service.ScannerService
}

// NewScanHandler 创建扫描 Handler
func NewScanHandler(scannerService *service.ScannerService) *ScanHandler {
	return &ScanHandler{scannerService: scannerService}
}

// StartScan 启动扫描任务
func (h *ScanHandler) StartScan(c *gin.Context) {
	var req service.ScanOptions
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请提供有效的扫描路径"})
		return
	}

	result, err := h.scannerService.Scan(req.Path)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "扫描路径无效: " + err.Error()})
		return
	}

	c.JSON(http.StatusAccepted, result)
}

// GetScanTask 查询扫描任务详情
func (h *ScanHandler) GetScanTask(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的任务 ID"})
		return
	}

	task, err := h.scannerService.GetScanTask(uint(id))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "任务不存在"})
		return
	}

	c.JSON(http.StatusOK, task)
}

// ListScanTasks 查询扫描任务列表
func (h *ScanHandler) ListScanTasks(c *gin.Context) {
	tasks, err := h.scannerService.ListScanTasks()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "查询任务失败"})
		return
	}

	c.JSON(http.StatusOK, tasks)
}
