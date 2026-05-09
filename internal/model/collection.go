package model

import (
	"time"

	"gorm.io/gorm"
)

// Collection 合集/系列
type Collection struct {
	ID           uint           `gorm:"primaryKey" json:"id"`
	Title        string         `gorm:"size:256;not null;index" json:"title"`
	Type         string         `gorm:"size:32;not null" json:"type"` // movie_collection, series
	Overview     string         `gorm:"type:text" json:"overview"`
	PosterPath   string         `gorm:"size:512" json:"poster_path"`
	BackdropPath string         `gorm:"size:512" json:"backdrop_path"`
	TMDBID       int            `gorm:"index" json:"tmdb_id"`
	CreatedAt    time.Time      `json:"created_at"`
	UpdatedAt    time.Time      `json:"updated_at"`
	DeletedAt    gorm.DeletedAt `gorm:"index" json:"-"`
}

func (Collection) TableName() string { return "collections" }

// CollectionItem 合集/系列与媒体的关联
type CollectionItem struct {
	ID            uint      `gorm:"primaryKey" json:"id"`
	CollectionID  uint      `gorm:"index;uniqueIndex:idx_collection_media" json:"collection_id"`
	MediaID       uint      `gorm:"index;uniqueIndex:idx_collection_media" json:"media_id"`
	SortOrder     int       `gorm:"default:0" json:"sort_order"`
	SeasonNumber  int       `gorm:"default:0" json:"season_number"`
	EpisodeNumber int       `gorm:"default:0" json:"episode_number"`
	CreatedAt     time.Time `json:"created_at"`
}

func (CollectionItem) TableName() string { return "collection_items" }

// CollectionDetail 合集详情（包含媒体列表）
type CollectionDetail struct {
	Collection
	Items []CollectionMediaItem `json:"items"`
}

// CollectionInfo 轻量合集引用（嵌入媒体详情响应）
type CollectionInfo struct {
	ID     uint   `json:"id"`      // collection id
	Title  string `json:"title"`   // collection title
	Type   string `json:"type"`    // collection type
	ItemID uint   `json:"item_id"` // collection_items.id
}

// CollectionMediaItem 合集详情中的媒体项（join media 表的基础信息）
type CollectionMediaItem struct {
	CollectionItem
	MediaTitle    string  `json:"media_title"`
	MediaType     string  `json:"media_type"`
	MediaPoster   string  `json:"media_poster"`
	MediaOverview string  `json:"media_overview"`
	MediaDuration int     `json:"media_duration"`
	MediaRating   float64 `json:"media_rating"`
	FilePath      string  `json:"file_path"`
}
