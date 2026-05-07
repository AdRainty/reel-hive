package database

import (
	"fmt"
	"log"

	"github.com/reelhive/reelhive/internal/config"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// DB 全局数据库实例
var DB *gorm.DB

// Init 初始化数据库连接池并执行自动迁移
func Init(cfg *config.DatabaseConfig) error {
	dsn := cfg.DSN()

	// 创建 GORM 数据库连接
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Info),
	})
	if err != nil {
		return fmt.Errorf("connect database: %w", err)
	}

	// 获取底层 sql.DB 以配置连接池
	sqlDB, err := db.DB()
	if err != nil {
		return fmt.Errorf("get underlying sql.DB: %w", err)
	}

	// 配置连接池参数
	sqlDB.SetMaxOpenConns(25)   // 最大打开连接数
	sqlDB.SetMaxIdleConns(10)   // 最大空闲连接数
	sqlDB.SetConnMaxLifetime(0) // 连接最大生命周期（0表示无限制）

	DB = db
	log.Println("database connection pool initialized")
	return nil
}
