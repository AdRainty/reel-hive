package config

import (
	"fmt"
	"os"

	"github.com/BurntSushi/toml"
)

// Config 应用全局配置
type Config struct {
	Server   ServerConfig   `toml:"server"`
	Database DatabaseConfig `toml:"database"`
	Media    MediaConfig    `toml:"media"`
}

// ServerConfig 服务器配置
type ServerConfig struct {
	Port int    `toml:"port"`
	Mode string `toml:"mode"` // debug, release
}

// DatabaseConfig 数据库配置
type DatabaseConfig struct {
	Host     string `toml:"host"`
	Port     int    `toml:"port"`
	User     string `toml:"user"`
	Password string `toml:"password"`
	DBName   string `toml:"dbname"`
	SSLMode  string `toml:"sslmode"`
}

// MediaConfig 媒体存储配置
type MediaConfig struct {
	StoragePath string `toml:"storage_path"`
	CachePath   string `toml:"cache_path"`
}

// DSN 返回 PostgreSQL 连接字符串
func (d *DatabaseConfig) DSN() string {
	return fmt.Sprintf(
		"host=%s port=%d user=%s password=%s dbname=%s sslmode=%s",
		d.Host, d.Port, d.User, d.Password, d.DBName, d.SSLMode,
	)
}

// Load 加载配置，优先从配置文件读取，支持环境变量覆盖
func Load() (*Config, error) {
	cfg := &Config{
		Server: ServerConfig{
			Port: 8080,
			Mode: "debug",
		},
		Database: DatabaseConfig{
			Host:     "localhost",
			Port:     5432,
			User:     "reelhive",
			Password: "reelhive",
			DBName:   "reelhive",
			SSLMode:  "disable",
		},
		Media: MediaConfig{
			StoragePath: "./data/media",
			CachePath:   "./data/cache",
		},
	}

	// 尝试读取配置文件
	configPath := getConfigPath()
	if _, err := os.Stat(configPath); err == nil {
		if _, err := toml.DecodeFile(configPath, cfg); err != nil {
			return nil, fmt.Errorf("decode config file %s: %w", configPath, err)
		}
	}

	// 环境变量覆盖（优先级最高）
	if port := os.Getenv("REELHIVE_PORT"); port != "" {
		fmt.Sscanf(port, "%d", &cfg.Server.Port)
	}
	if mode := os.Getenv("REELHIVE_MODE"); mode != "" {
		cfg.Server.Mode = mode
	}
	if host := os.Getenv("REELHIVE_DB_HOST"); host != "" {
		cfg.Database.Host = host
	}
	if port := os.Getenv("REELHIVE_DB_PORT"); port != "" {
		fmt.Sscanf(port, "%d", &cfg.Database.Port)
	}
	if user := os.Getenv("REELHIVE_DB_USER"); user != "" {
		cfg.Database.User = user
	}
	if pass := os.Getenv("REELHIVE_DB_PASSWORD"); pass != "" {
		cfg.Database.Password = pass
	}
	if name := os.Getenv("REELHIVE_DB_NAME"); name != "" {
		cfg.Database.DBName = name
	}
	if path := os.Getenv("REELHIVE_MEDIA_PATH"); path != "" {
		cfg.Media.StoragePath = path
	}
	if path := os.Getenv("REELHIVE_CACHE_PATH"); path != "" {
		cfg.Media.CachePath = path
	}

	return cfg, nil
}

// getConfigPath 返回配置文件路径
func getConfigPath() string {
	if p := os.Getenv("REELHIVE_CONFIG"); p != "" {
		return p
	}
	return "config.toml"
}
