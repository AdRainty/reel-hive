package handler

import (
	"net/http"
	"os"
	"path/filepath"
	"sort"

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

// Browse 浏览文件系统目录
func (h *LibraryHandler) Browse(c *gin.Context) {
	root := c.DefaultQuery("path", "")

	// 如果未提供路径，列出根目录（Windows 驱动器或 Unix 根）
	if root == "" {
		drives := listRoots()
		c.JSON(http.StatusOK, gin.H{"items": drives, "path": ""})
		return
	}

	// 安全检查：确保路径存在
	info, err := os.Stat(root)
	if err != nil || !info.IsDir() {
		c.JSON(http.StatusBadRequest, gin.H{"error": "目录不存在或无法访问"})
		return
	}

	entries, err := os.ReadDir(root)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无法读取目录: " + err.Error()})
		return
	}

	type dirItem struct {
		Name string `json:"name"`
		Path string `json:"path"`
	}

	items := make([]dirItem, 0)
	for _, entry := range entries {
		if entry.IsDir() && !isHidden(entry.Name()) {
			items = append(items, dirItem{
				Name: entry.Name(),
				Path: filepath.Join(root, entry.Name()),
			})
		}
	}

	// 按名称排序
	sort.Slice(items, func(i, j int) bool {
		return items[i].Name < items[j].Name
	})

	parent := filepath.Dir(root)
	if parent == root {
		parent = ""
	}

	c.JSON(http.StatusOK, gin.H{
		"items":  items,
		"path":   root,
		"parent": parent,
	})
}

func listRoots() []map[string]string {
	var roots []map[string]string
	// Windows 驱动器列表
	for _, drive := range "ABCDEFGHIJKLMNOPQRSTUVWXYZ" {
		p := string(drive) + ":\\"
		if _, err := os.Stat(p); err == nil {
			roots = append(roots, map[string]string{
				"name": string(drive) + "盘",
				"path": p,
			})
		}
	}
	// 如果没有任何驱动器，回退到 Unix 根目录
	if len(roots) == 0 {
		roots = append(roots, map[string]string{
			"name": "根目录",
			"path": "/",
		})
	}
	return roots
}

func isHidden(name string) bool {
	return len(name) > 0 && name[0] == '.' || name[0] == '$'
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
