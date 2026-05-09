package database

import (
	"log"

	"github.com/reelhive/reelhive/internal/model"
)

// AutoMigrate 执行数据库自动迁移
func AutoMigrate() error {
	log.Println("running auto migrate...")

	err := DB.AutoMigrate(
		&model.User{},
		&model.Settings{},
		&model.Media{},
		&model.ScanTask{},
		&model.Collection{},
		&model.CollectionItem{},
	)
	if err != nil {
		return err
	}

	// 修复 tmdb_id 唯一索引问题：允许未匹配的媒体（tmdb_id=0）有多条记录
	DB.Exec("DROP INDEX IF EXISTS idx_media_tmdb_id")

	log.Println("database migration completed")
	return nil
}
