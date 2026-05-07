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
	)
	if err != nil {
		return err
	}

	log.Println("database migration completed")
	return nil
}
