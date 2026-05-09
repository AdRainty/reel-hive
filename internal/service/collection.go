package service

import (
	"errors"

	"github.com/reelhive/reelhive/internal/model"
	"gorm.io/gorm"
)

// CollectionCard 合集卡片（用于媒体网格展示）
type CollectionCard struct {
	ID           uint   `json:"id"`
	Title        string `json:"title"`
	Type         string `json:"type"`
	PosterPath   string `json:"poster_path"`
	Overview     string `json:"overview"`
	IsCollection bool   `json:"is_collection"`
}

// CollectionService 合集服务
type CollectionService struct {
	db *gorm.DB
}

// NewCollectionService 创建合集服务
func NewCollectionService(db *gorm.DB) *CollectionService {
	return &CollectionService{db: db}
}

// List 获取合集列表
func (s *CollectionService) List(colType string) ([]*model.Collection, error) {
	query := s.db.Model(&model.Collection{})
	if colType != "" {
		query = query.Where("type = ?", colType)
	}

	var items []*model.Collection
	if err := query.Order("created_at DESC").Find(&items).Error; err != nil {
		return nil, err
	}
	return items, nil
}

// GetDetail 获取合集详情（含媒体列表）
func (s *CollectionService) GetDetail(id uint) (*model.CollectionDetail, error) {
	var collection model.Collection
	if err := s.db.First(&collection, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, err
		}
		return nil, err
	}

	// 查询关联的媒体项
	var items []model.CollectionMediaItem
	err := s.db.Model(&model.CollectionItem{}).
		Select("collection_items.*, media.title as media_title, media.type as media_type, "+
			"media.poster_path as media_poster, media.overview as media_overview, "+
			"media.duration as media_duration, media.rating as media_rating, media.file_path").
		Joins("LEFT JOIN media ON media.id = collection_items.media_id").
		Where("collection_items.collection_id = ?", id).
		Order("collection_items.sort_order ASC, collection_items.season_number ASC, collection_items.episode_number ASC").
		Find(&items).Error
	if err != nil {
		return nil, err
	}

	return &model.CollectionDetail{
		Collection: collection,
		Items:      items,
	}, nil
}

// Create 创建合集
func (s *CollectionService) Create(collection *model.Collection) error {
	allowed := map[string]bool{
		"movie_collection": true, "series": true,
		"music_collection": true, "photo_collection": true,
	}
	if !allowed[collection.Type] {
		return errors.New("合集类型无效，必须是 movie_collection、series、music_collection 或 photo_collection")
	}
	return s.db.Create(collection).Error
}

// Update 更新合集
func (s *CollectionService) Update(id uint, updates map[string]interface{}) error {
	allowed := map[string]bool{
		"title": true, "overview": true, "poster_path": true,
		"backdrop_path": true, "tmdb_id": true,
	}
	for key := range updates {
		if !allowed[key] {
			return errors.New("不允许修改字段: " + key)
		}
	}
	return s.db.Model(&model.Collection{}).Where("id = ?", id).Updates(updates).Error
}

// Delete 删除合集（软删除）
func (s *CollectionService) Delete(id uint) error {
	return s.db.Delete(&model.Collection{}, id).Error
}

// AddItem 向合集添加媒体
func (s *CollectionService) AddItem(item *model.CollectionItem) error {
	// 检查合集是否存在
	var collection model.Collection
	if err := s.db.First(&collection, item.CollectionID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return errors.New("合集不存在")
		}
		return err
	}

	// 检查媒体是否存在
	var media model.Media
	if err := s.db.First(&media, item.MediaID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return errors.New("媒体不存在")
		}
		return err
	}

	// 检查是否已存在
	var existing model.CollectionItem
	err := s.db.Where("collection_id = ? AND media_id = ?", item.CollectionID, item.MediaID).First(&existing).Error
	if err == nil {
		return errors.New("该媒体已在此合集中")
	}

	return s.db.Create(item).Error
}

// RemoveItem 从合集移除媒体
func (s *CollectionService) RemoveItem(itemID uint) error {
	result := s.db.Delete(&model.CollectionItem{}, itemID)
	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return result.Error
}

// ReorderItems 批量更新排序
func (s *CollectionService) ReorderItems(collectionID uint, orders []struct {
	ID        uint `json:"id"`
	SortOrder int  `json:"sort_order"`
}) error {
	for _, o := range orders {
		if err := s.db.Model(&model.CollectionItem{}).
			Where("id = ? AND collection_id = ?", o.ID, collectionID).
			Update("sort_order", o.SortOrder).Error; err != nil {
			return err
		}
	}
	return nil
}

// GetCollectionsForMedia 获取某媒体所属的所有合集（用于在详情页展示）
func (s *CollectionService) GetCollectionsForMedia(mediaID uint) ([]model.CollectionInfo, error) {
	var infos []model.CollectionInfo
	err := s.db.Model(&model.Collection{}).
		Select("collections.id, collections.title, collections.type, collection_items.id as item_id").
		Joins("JOIN collection_items ON collection_items.collection_id = collections.id").
		Where("collection_items.media_id = ?", mediaID).
		Find(&infos).Error
	if err != nil {
		return nil, err
	}
	return infos, nil
}

// GetCollectionCards 返回合集卡片（用于媒体网格展示）
func (s *CollectionService) GetCollectionCards(colType string) ([]CollectionCard, error) {
	var cards []CollectionCard
	err := s.db.Model(&model.Collection{}).
		Select("id, title, type, poster_path, overview").
		Where("type = ?", colType).
		Order("created_at DESC").
		Find(&cards).Error
	if err != nil {
		return nil, err
	}
	for i := range cards {
		cards[i].IsCollection = true
	}
	if cards == nil {
		cards = []CollectionCard{}
	}
	return cards, nil
}

// GetCollectionMediaIDs 获取指定类型合集下的所有媒体 ID（用于排除已归入合集的媒体）
func (s *CollectionService) GetCollectionMediaIDs(colType string) ([]uint, error) {
	var ids []uint
	err := s.db.Model(&model.CollectionItem{}).
		Select("collection_items.media_id").
		Joins("JOIN collections ON collections.id = collection_items.collection_id").
		Where("collections.type = ? AND collections.deleted_at IS NULL", colType).
		Pluck("media_id", &ids).Error
	return ids, err
}

// Disband 解散合集：硬删除所有关联项和合集本身（释放所有媒体回媒体库）
func (s *CollectionService) Disband(id uint) error {
	return s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Unscoped().Where("collection_id = ?", id).Delete(&model.CollectionItem{}).Error; err != nil {
			return err
		}
		if err := tx.Unscoped().Delete(&model.Collection{}, id).Error; err != nil {
			return err
		}
		return nil
	})
}

// PushTMDBToItems 将 TMDB 元数据推送到合集下所有媒体项
func (s *CollectionService) PushTMDBToItems(collectionID uint, updates map[string]interface{}) error {
	var mediaIDs []uint
	if err := s.db.Model(&model.CollectionItem{}).
		Where("collection_id = ?", collectionID).
		Pluck("media_id", &mediaIDs).Error; err != nil {
		return err
	}
	if len(mediaIDs) == 0 {
		return nil
	}
	return s.db.Model(&model.Media{}).Where("id IN ?", mediaIDs).Updates(updates).Error
}
