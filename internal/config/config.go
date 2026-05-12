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
	TMDB     TMDBConfig     `toml:"tmdb"`
	Mikan    MikanConfig    `toml:"mikan"`
	Jackett  JackettConfig  `toml:"jackett"`
	Download DownloadConfig `toml:"download"`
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
	StoragePath string           `toml:"storage_path"` // 根存储路径
	CachePath   string           `toml:"cache_path"`
	Paths       MediaPathsConfig `toml:"paths"` // 各类型媒体子路径
}

// MediaPathsConfig 各类型媒体存储子目录
type MediaPathsConfig struct {
	Movies  string `toml:"movies"`  // 电影目录
	TVShows string `toml:"tvshows"` // 剧集目录
	Music   string `toml:"music"`   // 音乐目录
	Photos  string `toml:"photos"`  // 照片目录
}

// MikanConfig 蜜柑计划 RSS 配置
type MikanConfig struct {
	Domain   string `toml:"domain"`    // 蜜柑计划域名，默认 mikanani.me，也支持如 mikanani.kas.pub
	RSSToken string `toml:"rss_token"` // 个人订阅 RSS Token
	Proxy    string `toml:"proxy"`     // HTTP 代理地址，如 http://127.0.0.1:7890
}

// JackettConfig Jackett 搜索配置
type JackettConfig struct {
	URL    string `toml:"url"`     // Jackett 服务地址，如 http://127.0.0.1:9117
	APIKey string `toml:"api_key"` // Jackett API Key
}

// DownloadConfig 下载器配置（qBittorrent / Aria2）
type DownloadConfig struct {
	Type         string `toml:"type"`          // 下载器类型："qbittorrent"、"aria2"、或留空禁用
	URL          string `toml:"url"`           // 下载器地址，如 http://127.0.0.1:8080
	Username     string `toml:"username"`      // qBittorrent 登录用户名
	Password     string `toml:"password"`      // qBittorrent 登录密码
	Token        string `toml:"token"`         // Aria2 RPC Secret Token
	SavePath     string `toml:"save_path"`     // 下载保存路径
	RenameFormat string `toml:"rename_format"` // 重命名格式模板，如 {title}
}

// TMDBConfig TMDB API 配置
type TMDBConfig struct {
	APIKey string `toml:"api_key"`
}

// GetTypedPath 根据媒体类型返回完整存储路径
func (m *MediaConfig) GetTypedPath(mediaType string) string {
	base := m.StoragePath
	switch mediaType {
	case "movie":
		if m.Paths.Movies != "" {
			return m.Paths.Movies
		}
		return base + "/movies"
	case "show":
		if m.Paths.TVShows != "" {
			return m.Paths.TVShows
		}
		return base + "/tvshows"
	case "music":
		if m.Paths.Music != "" {
			return m.Paths.Music
		}
		return base + "/musics"
	case "photo":
		if m.Paths.Photos != "" {
			return m.Paths.Photos
		}
		return base + "/photos"
	default:
		return base + "/uncategorized"
	}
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
	if key := os.Getenv("TMDB_API_KEY"); key != "" {
		cfg.TMDB.APIKey = key
	}
	if token := os.Getenv("MIKAN_RSS_TOKEN"); token != "" {
		cfg.Mikan.RSSToken = token
	}
	if proxy := os.Getenv("MIKAN_PROXY"); proxy != "" {
		cfg.Mikan.Proxy = proxy
	}
	if domain := os.Getenv("MIKAN_DOMAIN"); domain != "" {
		cfg.Mikan.Domain = domain
	}
	if url := os.Getenv("JACKETT_URL"); url != "" {
		cfg.Jackett.URL = url
	}
	if apiKey := os.Getenv("JACKETT_API_KEY"); apiKey != "" {
		cfg.Jackett.APIKey = apiKey
	}
	if dlType := os.Getenv("DOWNLOAD_TYPE"); dlType != "" {
		cfg.Download.Type = dlType
	}
	if dlURL := os.Getenv("DOWNLOAD_URL"); dlURL != "" {
		cfg.Download.URL = dlURL
	}
	if dlUser := os.Getenv("DOWNLOAD_USERNAME"); dlUser != "" {
		cfg.Download.Username = dlUser
	}
	if dlPass := os.Getenv("DOWNLOAD_PASSWORD"); dlPass != "" {
		cfg.Download.Password = dlPass
	}
	if dlToken := os.Getenv("DOWNLOAD_TOKEN"); dlToken != "" {
		cfg.Download.Token = dlToken
	}
	if dlSavePath := os.Getenv("DOWNLOAD_SAVE_PATH"); dlSavePath != "" {
		cfg.Download.SavePath = dlSavePath
	}
	if dlRenameFormat := os.Getenv("DOWNLOAD_RENAME_FORMAT"); dlRenameFormat != "" {
		cfg.Download.RenameFormat = dlRenameFormat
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
