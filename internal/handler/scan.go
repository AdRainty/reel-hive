package handler

import (
	"net/http"
	"os"
	"path/filepath"
	"sort"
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

// ClearCompletedTasks 清除已完成/失败的扫描历史记录
func (h *ScanHandler) ClearCompletedTasks(c *gin.Context) {
	deleted, err := h.scannerService.ClearCompletedTasks()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "清除失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "已清除", "deleted": deleted})
}

// DirEntry 目录条目
type DirEntry struct {
	Name  string `json:"name"`
	Path  string `json:"path"`
	IsDir bool   `json:"is_dir"`
	Size  int64  `json:"size"`
}

// ListDirectories 列出指定路径下的目录（用于前端文件夹选择）
func (h *ScanHandler) ListDirectories(c *gin.Context) {
	basePath := c.Query("path")

	// 未提供路径时，列出可用驱动器（Windows）或根目录（Unix）
	if basePath == "" {
		roots := listRoots()
		dirs := make([]DirEntry, len(roots))
		for i, r := range roots {
			dirs[i] = DirEntry{
				Name:  r["name"],
				Path:  r["path"],
				IsDir: true,
			}
		}
		c.JSON(http.StatusOK, gin.H{"dirs": dirs, "current": "", "parent": ""})
		return
	}

	// 安全检查：防止路径遍历
	cleanPath := filepath.Clean(basePath)

	entries, err := os.ReadDir(cleanPath)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无法访问该路径"})
		return
	}

	var dirs []DirEntry
	for _, entry := range entries {
		// 只返回目录，跳过隐藏目录
		if entry.IsDir() && len(entry.Name()) > 0 && entry.Name()[0] != '.' && entry.Name()[0] != '$' {
			info, _ := entry.Info()
			size := int64(0)
			if info != nil {
				size = info.Size()
			}
			dirs = append(dirs, DirEntry{
				Name:  entry.Name(),
				Path:  filepath.Join(cleanPath, entry.Name()),
				IsDir: true,
				Size:  size,
			})
		}
	}

	// 按名称排序
	sort.Slice(dirs, func(i, j int) bool {
		return dirs[i].Name < dirs[j].Name
	})

	// 计算上级路径
	parent := filepath.Dir(cleanPath)
	if parent == cleanPath {
		parent = ""
	}

	c.JSON(http.StatusOK, gin.H{"dirs": dirs, "current": cleanPath, "parent": parent})
}

func listRoots() []map[string]string {
	var roots []map[string]string
	for _, drive := range "ABCDEFGHIJKLMNOPQRSTUVWXYZ" {
		p := string(drive) + ":\\"
		if _, err := os.Stat(p); err == nil {
			roots = append(roots, map[string]string{
				"name": string(drive) + "盘",
				"path": p,
			})
		}
	}
	if len(roots) == 0 {
		roots = append(roots, map[string]string{
			"name": "根目录",
			"path": "/",
		})
	}
	return roots
}
