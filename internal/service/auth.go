package service

import (
	"errors"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/reelhive/reelhive/internal/config"
	"github.com/reelhive/reelhive/internal/model"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// AuthService 认证服务
type AuthService struct {
	db     *gorm.DB
	secret string
}

// NewAuthService 创建认证服务实例
func NewAuthService(db *gorm.DB, cfg *config.Config) *AuthService {
	return &AuthService{
		db:     db,
		secret: cfg.Server.Mode + "-reelhive-secret-key", // 生产环境应使用独立配置
	}
}

// RegisterInput 注册输入参数
type RegisterInput struct {
	Username string `json:"username" binding:"required,min=3,max=32"`
	Email    string `json:"email" binding:"omitempty,email"`
	Password string `json:"password" binding:"required,min=6,max=64"`
}

// LoginInput 登录输入参数
type LoginInput struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

// TokenOutput 登录/注册返回的 Token
type TokenOutput struct {
	Token     string    `json:"token"`
	ExpiresAt time.Time `json:"expires_at"`
	User      *model.User `json:"user"`
}

// Register 用户注册
func (s *AuthService) Register(in RegisterInput) (*TokenOutput, error) {
	// 检查用户名是否已存在
	var count int64
	s.db.Model(&model.User{}).Where("username = ?", in.Username).Count(&count)
	if count > 0 {
		return nil, errors.New("用户名已存在")
	}

	// 密码加密
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, errors.New("密码加密失败")
	}

	user := &model.User{
		Username: in.Username,
		Email:    in.Email,
		Password: string(hashedPassword),
		Role:     "member",
	}

	if err := s.db.Create(user).Error; err != nil {
		return nil, errors.New("创建用户失败")
	}

	// 生成 JWT
	return s.generateToken(user)
}

// Login 用户登录
func (s *AuthService) Login(in LoginInput) (*TokenOutput, error) {
	var user model.User
	if err := s.db.Where("username = ?", in.Username).First(&user).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("用户名或密码错误")
		}
		return nil, errors.New("查询用户失败")
	}

	// 验证密码
	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(in.Password)); err != nil {
		return nil, errors.New("用户名或密码错误")
	}

	return s.generateToken(&user)
}

// generateToken 生成 JWT Token
func (s *AuthService) generateToken(user *model.User) (*TokenOutput, error) {
	expiresAt := time.Now().Add(24 * time.Hour)

	claims := jwt.MapClaims{
		"user_id":  user.ID,
		"username": user.Username,
		"role":     user.Role,
		"exp":      expiresAt.Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(s.secret))
	if err != nil {
		return nil, errors.New("生成 Token 失败")
	}

	return &TokenOutput{
		Token:     tokenString,
		ExpiresAt: expiresAt,
		User:      user,
	}, nil
}

// InitStatusOutput 系统初始化状态
type InitStatusOutput struct {
	IsInitialized bool `json:"is_initialized"`
}

// GetInitStatus 检查系统是否已初始化（是否存在管理员账户）
func (s *AuthService) GetInitStatus() (*InitStatusOutput, error) {
	var count int64
	s.db.Model(&model.User{}).Where("role = ?", "admin").Count(&count)
	return &InitStatusOutput{IsInitialized: count > 0}, nil
}

// InitAdminInput 初始化管理员输入
type InitAdminInput struct {
	Username string `json:"username" binding:"required,min=3,max=32"`
	Password string `json:"password" binding:"required,min=6,max=64"`
}

// InitAdmin 初始化管理员账户（仅在系统未初始化时可用）
func (s *AuthService) InitAdmin(in InitAdminInput) (*TokenOutput, error) {
	// 检查是否已经初始化
	var count int64
	s.db.Model(&model.User{}).Where("role = ?", "admin").Count(&count)
	if count > 0 {
		return nil, errors.New("系统已初始化，无法重复创建管理员")
	}

	// 密码加密
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, errors.New("密码加密失败")
	}

	user := &model.User{
		Username: in.Username,
		Password: string(hashedPassword),
		Role:     "admin",
	}

	if err := s.db.Create(user).Error; err != nil {
		return nil, errors.New("创建管理员失败")
	}

	return s.generateToken(user)
}
