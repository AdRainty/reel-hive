package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/service"
)

// AuthHandler 认证相关 Handler
type AuthHandler struct {
	authService *service.AuthService
}

// NewAuthHandler 创建认证 Handler
func NewAuthHandler(authService *service.AuthService) *AuthHandler {
	return &AuthHandler{authService: authService}
}

// Register 处理用户注册请求
func (h *AuthHandler) Register(c *gin.Context) {
	var req service.RegisterInput
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := h.authService.Register(req)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, result)
}

// Login 处理用户登录请求
func (h *AuthHandler) Login(c *gin.Context) {
	var req service.LoginInput
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := h.authService.Login(req)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, result)
}

// InitStatus 返回系统初始化状态
func (h *AuthHandler) InitStatus(c *gin.Context) {
	result, err := h.authService.GetInitStatus()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "查询初始化状态失败"})
		return
	}
	c.JSON(http.StatusOK, result)
}

// InitAdmin 初始化管理员账户
func (h *AuthHandler) InitAdmin(c *gin.Context) {
	var req service.InitAdminInput
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := h.authService.InitAdmin(req)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, result)
}
