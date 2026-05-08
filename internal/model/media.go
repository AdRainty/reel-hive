package model

import (
	"time"

	"gorm.io/gorm"
)

// Media 媒体模型，统一存储电影、剧集、音乐、照片等
type Media struct {
	ID           uint           `gorm:"primaryKey" json:"id"`
	Title        string         `gorm:"size:256;not null;index" json:"title"`            // 标题
	Overview     string         `gorm:"type:text" json:"overview"`                       // 简介
	Type         string         `gorm:"size:32;not null;index" json:"type"`              // movie, show, music, photo
	PosterPath   string         `gorm:"size:512" json:"poster_path"`                     // 海报路径
	BackdropPath string         `gorm:"size:512" json:"backdrop_path"`                   // 背景图路径
	FilePath     string         `gorm:"size:1024;uniqueIndex;not null" json:"file_path"` // 原始文件路径
	FileSize     int64          `json:"file_size"`                                       // 文件大小（字节）
	Duration     int            `json:"duration"`                                        // 时长（秒），仅视频/音频有效
	ReleaseDate  *time.Time     `json:"release_date"`                                    // 发行日期
	Rating       float64        `gorm:"default:0" json:"rating"`                         // 评分
	VoteCount    int            `gorm:"default:0" json:"vote_count"`                     // 评分数
	TMDBID       int            `gorm:"index" json:"tmdb_id"`                            // TMDB ID
	Genres       string         `gorm:"size:512" json:"genres"`                          // 分类标签，逗号分隔
	Cast         string         `gorm:"type:text" json:"cast"`                           // 主要演员，逗号分隔
	WatchStatus  string         `gorm:"size:32;default:unwatched" json:"watch_status"`   // unwatched, watching, watched
	Status       string         `gorm:"size:32;default:pending" json:"status"`           // pending, matched, failed
	CreatedAt    time.Time      `json:"created_at"`
	UpdatedAt    time.Time      `json:"updated_at"`
	DeletedAt    gorm.DeletedAt `gorm:"index" json:"-"`
}

// TableName 指定表名
func (Media) TableName() string {
	return "media"
}

// MediaListResponse 媒体列表分页响应
type MediaListResponse struct {
	Items      []*Media `json:"items"`
	Total      int64    `json:"total"`
	Page       int      `json:"page"`
	PageSize   int      `json:"page_size"`
	TotalPages int      `json:"total_pages"`
}

// ScanTask 媒体扫描任务
type ScanTask struct {
	ID         uint       `gorm:"primaryKey" json:"id"`
	Path       string     `gorm:"size:1024;not null" json:"path"`
	Status     string     `gorm:"size:32;default:running" json:"status"` // running, completed, failed
	Total      int        `json:"total"`                                 // 扫描文件总数
	Processed  int        `json:"processed"`                             // 已处理数
	Error      string     `gorm:"type:text" json:"error"`
	StartedAt  time.Time  `json:"started_at"`
	FinishedAt *time.Time `json:"finished_at"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`
}

// TableName 指定表名
func (ScanTask) TableName() string {
	return "scan_tasks"
}
