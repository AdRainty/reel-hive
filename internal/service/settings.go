package service

import (
	"errors"

	"github.com/reelhive/reelhive/internal/model"
	"gorm.io/gorm"
)

// SettingsService 系统设置服务（settings 表）
type SettingsService struct {
	db *gorm.DB
}

// NewSettingsService 创建设置服务
func NewSettingsService(db *gorm.DB) *SettingsService {
	return &SettingsService{db: db}
}

// Get 获取指定 key 的配置值，不存在返回空字符串
func (s *SettingsService) Get(key string) (string, error) {
	var setting model.Settings
	if err := s.db.Where("key = ?", key).First(&setting).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return "", nil
		}
		return "", err
	}
	return setting.Value, nil
}

// Set 设置指定 key 的值（存在则更新，不存在则创建）
func (s *SettingsService) Set(key, value string) error {
	var setting model.Settings
	err := s.db.Where("key = ?", key).First(&setting).Error
	if err == nil {
		setting.Value = value
		return s.db.Save(&setting).Error
	}
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return s.db.Create(&model.Settings{Key: key, Value: value}).Error
	}
	return err
}

// GetAll 获取所有设置项
func (s *SettingsService) GetAll() (map[string]string, error) {
	var settings []model.Settings
	if err := s.db.Find(&settings).Error; err != nil {
		return nil, err
	}

	result := make(map[string]string, len(settings))
	for _, setting := range settings {
		result[setting.Key] = setting.Value
	}
	return result, nil
}

// BatchSet 批量设置
func (s *SettingsService) BatchSet(items map[string]string) error {
	for key, value := range items {
		if err := s.Set(key, value); err != nil {
			return err
		}
	}
	return nil
}
