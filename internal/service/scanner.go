package service

import (
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/reelhive/reelhive/internal/model"
	"gorm.io/gorm"
)

// 支持的媒体文件扩展名
var (
	videoExts = map[string]string{
		".mp4":  "movie",
		".mkv":  "movie",
		".avi":  "movie",
		".mov":  "movie",
		".wmv":  "movie",
		".flv":  "movie",
		".webm": "movie",
		".m4v":  "movie",
	}
	audioExts = map[string]string{
		".mp3":  "music",
		".flac": "music",
		".wav":  "music",
		".aac":  "music",
		".ogg":  "music",
		".m4a":  "music",
		".wma":  "music",
	}
	imageExts = map[string]string{
		".jpg":  "photo",
		".jpeg": "photo",
		".png":  "photo",
		".gif":  "photo",
		".webp": "photo",
		".bmp":  "photo",
	}
)

// ScannerService 媒体扫描服务
type ScannerService struct {
	db *gorm.DB
}

// NewScannerService 创建扫描服务
func NewScannerService(db *gorm.DB) *ScannerService {
	return &ScannerService{db: db}
}

// ScanOptions 扫描选项
type ScanOptions struct {
	Path string `json:"path" binding:"required"`
}

// ScanResult 扫描结果
type ScanResult struct {
	TaskID    uint   `json:"task_id"`
	Path      string `json:"path"`
	Status    string `json:"status"`
	Total     int    `json:"total"`
	Processed int    `json:"processed"`
	Error     string `json:"error"`
}

// Scan 启动媒体扫描任务（异步执行）
func (s *ScannerService) Scan(path string) (*ScanResult, error) {
	// 规范化路径
	path = filepath.Clean(path)
	absPath, err := filepath.Abs(path)
	if err != nil {
		return nil, err
	}

	// 检查路径是否存在
	info, err := os.Stat(absPath)
	if err != nil || !info.IsDir() {
		return nil, err
	}

	// 创建扫描任务记录
	task := &model.ScanTask{
		Path:      absPath,
		Status:    "running",
		StartedAt: time.Now(),
	}
	if err := s.db.Create(task).Error; err != nil {
		return nil, err
	}

	// 异步执行扫描
	go s.scanDirectory(task.ID, absPath)

	return &ScanResult{
		TaskID: task.ID,
		Path:   absPath,
		Status: "running",
	}, nil
}

// scanDirectory 递归扫描目录
func (s *ScannerService) scanDirectory(taskID uint, path string) {
	var mu sync.Mutex
	var total, processed int

	// 收集所有媒体文件
	var files []fileEntry
	err := filepath.Walk(path, func(filePath string, info os.FileInfo, err error) error {
		if err != nil {
			return nil // 跳过无法访问的文件
		}
		if info.IsDir() {
			// 跳过隐藏目录
			if strings.HasPrefix(info.Name(), ".") {
				return filepath.SkipDir
			}
			return nil
		}

		ext := strings.ToLower(filepath.Ext(filePath))
		mediaType, ok := detectMediaType(ext)
		if !ok {
			// 未知类型也入库，标记为 unclassified
			mediaType = "unknown"
		}

		mu.Lock()
		total++
		mu.Unlock()

		files = append(files, fileEntry{Path: filePath, Type: mediaType, Size: info.Size()})
		return nil
	})

	if err != nil {
		s.updateTask(taskID, "failed", total, processed, err.Error())
		return
	}

	// 批量入库
	for _, f := range files {
		// 检查文件是否已存在（去重）
		var count int64
		s.db.Model(&model.Media{}).Where("file_path = ?", f.Path).Count(&count)
		if count > 0 {
			mu.Lock()
			processed++
			mu.Unlock()
			continue
		}

		// 从文件名提取标题
		title := strings.TrimSuffix(filepath.Base(f.Path), filepath.Ext(f.Path))

		media := &model.Media{
			Title:    title,
			Type:     f.Type,
			FilePath: f.Path,
			FileSize: f.Size,
			Status:   "pending", // 待匹配元数据
		}

		if err := s.db.Create(media).Error; err != nil {
			// 单条失败不影响整体扫描
		}

		mu.Lock()
		processed++
		mu.Unlock()
	}

	s.updateTask(taskID, "completed", total, processed, "")
}

// fileEntry 扫描到的文件信息
type fileEntry struct {
	Path string
	Type string
	Size int64
}

// detectMediaType 根据扩展名识别媒体类型
func detectMediaType(ext string) (string, bool) {
	if t, ok := videoExts[ext]; ok {
		return t, true
	}
	if t, ok := audioExts[ext]; ok {
		return t, true
	}
	if t, ok := imageExts[ext]; ok {
		return t, true
	}
	return "", false
}

// IsKnownMediaType 判断是否为已知媒体类型
func IsKnownMediaType(mediaType string) bool {
	return mediaType != ""
}

// updateTask 更新任务状态
func (s *ScannerService) updateTask(taskID uint, status string, total, processed int, errMsg string) {
	now := time.Now()
	updates := map[string]interface{}{
		"status":      status,
		"total":       total,
		"processed":   processed,
		"error":       errMsg,
		"finished_at": &now,
	}
	s.db.Model(&model.ScanTask{}).Where("id = ?", taskID).Updates(updates)
}

// GetScanTask 查询扫描任务
func (s *ScannerService) GetScanTask(id uint) (*model.ScanTask, error) {
	var task model.ScanTask
	err := s.db.First(&task, id).Error
	return &task, err
}

// ListScanTasks 查询最近的扫描任务
func (s *ScannerService) ListScanTasks() ([]*model.ScanTask, error) {
	var tasks []*model.ScanTask
	err := s.db.Order("created_at DESC").Limit(10).Find(&tasks).Error
	return tasks, err
}

// ClearCompletedTasks 清除所有已完成和失败的扫描历史记录
func (s *ScannerService) ClearCompletedTasks() (int64, error) {
	result := s.db.Where("status IN ?", []string{"completed", "failed"}).Delete(&model.ScanTask{})
	return result.RowsAffected, result.Error
}
