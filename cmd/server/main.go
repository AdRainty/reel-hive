package main

import (
	"log"
	"os"
	"os/signal"
	"syscall"

	"github.com/reelhive/reelhive/internal/config"
)

func main() {
	// 加载配置
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("failed to load config: %v", err)
	}

	log.Printf("ReelHive server starting on :%d", cfg.Server.Port)

	// 监听系统信号，优雅关闭
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("ReelHive server shutting down...")
}
