package main

import (
	"fmt"
	"log"
	"os"
	"os/signal"
	"syscall"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/config"
	"github.com/reelhive/reelhive/internal/database"
	"github.com/reelhive/reelhive/internal/handler"
	"github.com/reelhive/reelhive/internal/middleware"
	"github.com/reelhive/reelhive/internal/service"
)

func main() {
	// 加载配置
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("failed to load config: %v", err)
	}

	// 初始化数据库连接
	if err := database.Init(&cfg.Database); err != nil {
		log.Fatalf("failed to init database: %v", err)
	}

	// 执行数据库迁移
	if err := database.AutoMigrate(); err != nil {
		log.Fatalf("failed to migrate database: %v", err)
	}

	// 初始化服务
	exploreService := service.NewExploreService(cfg, database.DB)
	mikanService := service.NewMikanService(cfg, database.DB)
	jackettService := service.NewJackettService(cfg, database.DB)
	downloadService := service.NewDownloadService(cfg, database.DB)
	authService := service.NewAuthService(database.DB, cfg)
	authHandler := handler.NewAuthHandler(authService)
	mediaService := service.NewMediaService(database.DB)
	collectionService := service.NewCollectionService(database.DB)
	mediaHandler := handler.NewMediaHandler(mediaService, exploreService, collectionService)
	streamHandler := handler.NewStreamHandler(mediaService)
	scannerService := service.NewScannerService(database.DB)
	scanHandler := handler.NewScanHandler(scannerService)
	userService := service.NewUserService(database.DB)
	userHandler := handler.NewUserHandler(userService)
	libraryService := service.NewLibraryService(database.DB)
	libraryHandler := handler.NewLibraryHandler(libraryService)
	exploreHandler := handler.NewExploreHandler(exploreService, mikanService, jackettService)
	settingsService := service.NewSettingsService(database.DB)
	settingsHandler := handler.NewSettingsHandler(settingsService)
	collectionHandler := handler.NewCollectionHandler(collectionService, mediaService, exploreService)
	downloadHandler := handler.NewDownloadHandler(downloadService)

	// 设置 Gin 模式
	gin.SetMode(cfg.Server.Mode)
	r := gin.Default()

	// 静态文件服务 - 头像和媒体图片目录
	r.Static("/data/avatars", "./data/avatars")
	r.Static("/data/media", "./data/media")

	// 公开路由（无需认证）
	public := r.Group("/api/v1")
	{
		public.POST("/auth/register", authHandler.Register)
		public.POST("/auth/login", authHandler.Login)
		public.GET("/auth/init-status", authHandler.InitStatus)
		public.POST("/auth/init", authHandler.InitAdmin)
	}

	// 需要认证的路由
	protected := r.Group("/api/v1")
	protected.Use(middleware.JWTAuth(cfg))
	{
		// 当前用户信息
		protected.GET("/user/me", func(c *gin.Context) {
			c.JSON(200, gin.H{
				"user_id":  c.GetString("user_id"),
				"username": c.GetString("username"),
				"role":     c.GetString("role"),
			})
		})

		// 探索发现路由
		protected.GET("/explore/tmdb-hot", exploreHandler.TmdbHotShows)
		protected.GET("/explore/tmdb-hot/:id", exploreHandler.TmdbShowDetail)
		protected.GET("/explore/tmdb-discover", exploreHandler.TmdbDiscover)
		protected.GET("/explore/tmdb-genres", exploreHandler.TmdbGenres)
		protected.GET("/explore/tmdb-movies", exploreHandler.TmdbHotMovies)
		protected.GET("/explore/tmdb-movies/:id", exploreHandler.TmdbMovieDetail)
		protected.GET("/explore/tmdb-movies-discover", exploreHandler.TmdbDiscoverMovies)
		protected.GET("/explore/tmdb-movie-genres", exploreHandler.TmdbMovieGenres)
		protected.GET("/explore/mikan-rss", exploreHandler.MikanRSS)
		// TMDB 多结果搜索（用于手动修正时选取匹配项）
		protected.GET("/explore/tmdb-search-tv", exploreHandler.TmdbSearchTV)
		protected.GET("/explore/tmdb-search-movie", exploreHandler.TmdbSearchMovie)
		// Jackett 全网磁力搜索
		protected.GET("/explore/jackett-search", exploreHandler.JackettSearch)
		// 下载器集成
		protected.POST("/download/send", downloadHandler.SendDownload)

		// 用户资料管理（当前登录用户）
		protected.GET("/user/profile", userHandler.GetProfile)
		protected.PUT("/user/profile", userHandler.UpdateProfile)
		protected.PUT("/user/password", userHandler.ChangePassword)
		protected.POST("/user/avatar", userHandler.UploadAvatar)

		// 媒体相关路由（静态路由需在参数化路由之前）
		protected.GET("/media", mediaHandler.List)
		protected.GET("/media/stats", mediaHandler.Stats)
		protected.GET("/media/search", mediaHandler.Search)
		// 媒体流播放路由
		protected.GET("/media/:id/stream", streamHandler.ServeVideo)
		protected.GET("/media/:id", mediaHandler.GetDetail)
		protected.DELETE("/media/:id", middleware.RoleAuth("admin"), mediaHandler.Delete)

		// 媒体维护路由（仅管理员可访问：TMDB 数据修正、元数据刷新等）
		protected.PUT("/media/:id", middleware.RoleAuth("admin"), mediaHandler.Update)
		protected.POST("/media/:id/refresh-tmdb", middleware.RoleAuth("admin"), mediaHandler.RefreshTMDBMeta)
		protected.POST("/media/:id/upload-image", middleware.RoleAuth("admin"), mediaHandler.UploadImage)
		protected.POST("/media/batch-match", middleware.RoleAuth("admin"), exploreHandler.BatchMatchMedia)

		// 扫描任务相关路由（仅管理员可访问）
		protected.POST("/scan", middleware.RoleAuth("admin"), scanHandler.StartScan)
		protected.GET("/scan/tasks", middleware.RoleAuth("admin"), scanHandler.ListScanTasks)
		protected.GET("/scan/tasks/:id", middleware.RoleAuth("admin"), scanHandler.GetScanTask)
		protected.DELETE("/scan/tasks/completed", middleware.RoleAuth("admin"), scanHandler.ClearCompletedTasks)
		protected.GET("/scan/dirs", middleware.RoleAuth("admin"), scanHandler.ListDirectories)

		// 用户管理路由（仅管理员可访问）
		protected.GET("/users", middleware.RoleAuth("admin"), userHandler.ListUsers)
		protected.PUT("/users/:id/role", middleware.RoleAuth("admin"), userHandler.UpdateRole)
		protected.DELETE("/users/:id", middleware.RoleAuth("admin"), userHandler.DeleteUser)

		// 媒体库管理路由（仅管理员可访问）
		protected.GET("/library/paths", middleware.RoleAuth("admin"), libraryHandler.GetPaths)
		protected.POST("/library/paths", middleware.RoleAuth("admin"), libraryHandler.SetPaths)
		protected.POST("/library/paths/add", middleware.RoleAuth("admin"), libraryHandler.AddPath)
		protected.POST("/library/paths/remove", middleware.RoleAuth("admin"), libraryHandler.RemovePath)

		// 系统设置路由（仅管理员可访问）
		protected.GET("/admin/settings", middleware.RoleAuth("admin"), settingsHandler.GetAll)
		protected.PUT("/admin/settings", middleware.RoleAuth("admin"), settingsHandler.Update)

		// 合集管理路由
		protected.GET("/collections/unified", collectionHandler.ListUnified)
		protected.GET("/collections/search-media", collectionHandler.SearchMedia)
		protected.GET("/collections", collectionHandler.List)
		protected.POST("/collections", middleware.RoleAuth("admin"), collectionHandler.Create)
		// admin 操作（在 :id 路由之前注册）
		protected.POST("/collections/:id/disband", middleware.RoleAuth("admin"), collectionHandler.Disband)
		protected.POST("/collections/:id/upload-image", middleware.RoleAuth("admin"), collectionHandler.UploadImage)
		protected.POST("/collections/:id/refresh-tmdb", middleware.RoleAuth("admin"), collectionHandler.RefreshTMDB)
		// 参数化 :id / :itemId 路由
		protected.GET("/collections/:id", collectionHandler.GetDetail)
		protected.PUT("/collections/:id", middleware.RoleAuth("admin"), collectionHandler.Update)
		protected.DELETE("/collections/:id", middleware.RoleAuth("admin"), collectionHandler.Delete)
		protected.POST("/collections/:id/items", middleware.RoleAuth("admin"), collectionHandler.AddItem)
		// reorder 必须在 :itemId 之前注册，否则 "reorder" 会被 :itemId 捕获
		protected.PUT("/collections/:id/items/reorder", middleware.RoleAuth("admin"), collectionHandler.ReorderItems)
		protected.DELETE("/collections/:id/items/:itemId", middleware.RoleAuth("admin"), collectionHandler.RemoveItem)
	}

	// 健康检查
	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok"})
	})

	log.Printf("ReelHive server starting on :%d", cfg.Server.Port)

	// 启动服务器
	go func() {
		if err := r.Run(fmt.Sprintf(":%d", cfg.Server.Port)); err != nil {
			log.Fatalf("server failed to start: %v", err)
		}
	}()

	// 监听系统信号，优雅关闭
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("ReelHive server shutting down...")
}
