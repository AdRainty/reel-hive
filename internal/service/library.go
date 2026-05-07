package service

import (
	"encoding/json"
	"errors"

	"github.com/reelhive/reelhive/internal/model"
	"gorm.io/gorm"
)

// LibraryService 媒体库目录管理服务
type LibraryService struct {
	db *gorm.DB
}

// NewLibraryService 创建媒体库服务
func NewLibraryService(db *gorm.DB) *LibraryService {
	return &LibraryService{db: db}
}

// LibraryPath 媒体库目录配置
type LibraryPath struct {
	Type string `json:"type"` // movies, tvshows, music, photos
	Path string `json:"path"`
}

// GetLibraryPaths 获取所有媒体库目录配置
func (s *LibraryService) GetLibraryPaths() (map[string][]string, error) {
	var setting model.Settings
	err := s.db.Where("key = ?", "library_paths").First(&setting).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return make(map[string][]string), nil
	}
	if err != nil {
		return nil, err
	}

	var paths map[string][]string
	if err := json.Unmarshal([]byte(setting.Value), &paths); err != nil {
		return make(map[string][]string), nil
	}
	return paths, nil
}

// SetLibraryPaths 设置媒体库目录
func (s *LibraryService) SetLibraryPaths(paths map[string][]string) error {
	data, err := json.Marshal(paths)
	if err != nil {
		return err
	}

	var setting model.Settings
	err = s.db.Where("key = ?", "library_paths").First(&setting).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		setting = model.Settings{Key: "library_paths", Value: string(data)}
		return s.db.Create(&setting).Error
	}
	if err != nil {
		return err
	}

	setting.Value = string(data)
	return s.db.Save(&setting).Error
}

// AddLibraryPath 添加单个目录
func (s *LibraryService) AddLibraryPath(mediaType, path string) error {
	paths, err := s.GetLibraryPaths()
	if err != nil {
		return err
	}
	paths[mediaType] = append(paths[mediaType], path)
	return s.SetLibraryPaths(paths)
}

// RemoveLibraryPath 删除单个目录
func (s *LibraryService) RemoveLibraryPath(mediaType, path string) error {
	paths, err := s.GetLibraryPaths()
	if err != nil {
		return err
	}

	var filtered []string
	for _, p := range paths[mediaType] {
		if p != path {
			filtered = append(filtered, p)
		}
	}
	paths[mediaType] = filtered
	return s.SetLibraryPaths(paths)
}
