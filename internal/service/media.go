package service

import (
	"math"

	"github.com/reelhive/reelhive/internal/model"
	"gorm.io/gorm"
)

// MediaService 媒体服务
type MediaService struct {
	db *gorm.DB
}

// NewMediaService 创建媒体服务
func NewMediaService(db *gorm.DB) *MediaService {
	return &MediaService{db: db}
}

// ListQuery 媒体列表查询参数
type ListQuery struct {
	Type     string `form:"type"`     // 按类型过滤
	Page     int    `form:"page"`     // 页码，从 1 开始
	PageSize int    `form:"page_size"` // 每页数量
}

// List 分页获取媒体列表
func (s *MediaService) List(q ListQuery) (*model.MediaListResponse, error) {
	// 默认分页参数
	if q.Page <= 0 {
		q.Page = 1
	}
	if q.PageSize <= 0 {
		q.PageSize = 20
	}
	if q.PageSize > 100 {
		q.PageSize = 100 // 限制最大页大小
	}

	// 构建查询
	query := s.db.Model(&model.Media{}).Where("status = ?", "matched")

	// 按类型过滤
	if q.Type != "" {
		query = query.Where("type = ?", q.Type)
	}

	// 获取总数
	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, err
	}

	// 分页查询
	var items []*model.Media
	offset := (q.Page - 1) * q.PageSize
	if err := query.Order("created_at DESC").Offset(offset).Limit(q.PageSize).Find(&items).Error; err != nil {
		return nil, err
	}

	totalPages := int(math.Ceil(float64(total) / float64(q.PageSize)))
	if totalPages == 0 && total > 0 {
		totalPages = 1
	}

	return &model.MediaListResponse{
		Items:      items,
		Total:      total,
		Page:       q.Page,
		PageSize:   q.PageSize,
		TotalPages: totalPages,
	}, nil
}

// GetByID 根据 ID 获取媒体详情
func (s *MediaService) GetByID(id uint) (*model.Media, error) {
	var media model.Media
	if err := s.db.First(&media, id).Error; err != nil {
		return nil, err
	}
	return &media, nil
}

// Create 创建媒体记录
func (s *MediaService) Create(media *model.Media) error {
	return s.db.Create(media).Error
}

// Update 更新媒体记录
func (s *MediaService) Update(media *model.Media) error {
	return s.db.Save(media).Error
}

// Delete 删除媒体记录
func (s *MediaService) Delete(id uint) error {
	return s.db.Delete(&model.Media{}, id).Error
}

// CountByType 按类型统计数量
func (s *MediaService) CountByType() (map[string]int64, error) {
	type Result struct {
		Type  string
		Count int64
	}

	var results []Result
	if err := s.db.Model(&model.Media{}).
		Select("type, count(*) as count").
		Where("status = ?", "matched").
		Group("type").
		Find(&results).Error; err != nil {
		return nil, err
	}

	counts := make(map[string]int64)
	for _, r := range results {
		counts[r.Type] = r.Count
	}
	return counts, nil
}
