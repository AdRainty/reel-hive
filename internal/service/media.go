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
	Type         string `form:"type"`          // 按类型过滤
	Unclassified bool   `form:"unclassified"`  // 只显示未分类（type=unknown）
	Page         int    `form:"page"`
	PageSize     int    `form:"page_size"`
}

// List 分页获取媒体列表
func (s *MediaService) List(q ListQuery) (*model.MediaListResponse, error) {
	if q.Page <= 0 {
		q.Page = 1
	}
	if q.PageSize <= 0 {
		q.PageSize = 20
	}
	if q.PageSize > 100 {
		q.PageSize = 100
	}

	query := s.db.Model(&model.Media{})

	// 未分类过滤
	if q.Unclassified {
		query = query.Where("type = ?", "unknown")
	} else if q.Type != "" {
		// 按类型过滤
		query = query.Where("type = ?", q.Type)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, err
	}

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

// UpdateFields 按 map 更新媒体字段（白名单已由 handler 校验）
func (s *MediaService) UpdateFields(id uint, updates map[string]interface{}) error {
	return s.db.Model(&model.Media{}).Where("id = ?", id).Updates(updates).Error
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

// Search 根据关键词搜索媒体库
func (s *MediaService) Search(q string) ([]*model.Media, error) {
	if q == "" {
		return nil, nil
	}

	var items []*model.Media
	like := "%" + q + "%"
	if err := s.db.Where("title LIKE ?", like).
		Or("overview LIKE ?", like).
		Order("created_at DESC").
		Limit(20).
		Find(&items).Error; err != nil {
		return nil, err
	}
	return items, nil
}
