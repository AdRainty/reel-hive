package service

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"github.com/reelhive/reelhive/internal/model"
)

// UserService 用户管理服务
type UserService struct {
	db *gorm.DB
}

// NewUserService 创建用户服务
func NewUserService(db *gorm.DB) *UserService {
	return &UserService{db: db}
}

// ListUsers 分页查询用户列表
func (s *UserService) ListUsers(page, pageSize int) ([]*model.User, int64, error) {
	if page <= 0 {
		page = 1
	}
	if pageSize <= 0 {
		pageSize = 20
	}
	if pageSize > 100 {
		pageSize = 100
	}

	var total int64
	if err := s.db.Model(&model.User{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var users []*model.User
	offset := (page - 1) * pageSize
	if err := s.db.Order("created_at DESC").Offset(offset).Limit(pageSize).Find(&users).Error; err != nil {
		return nil, 0, err
	}

	return users, total, nil
}

// UpdateUserRole 更新用户角色
func (s *UserService) UpdateUserRole(id uint, role string) error {
	return s.db.Model(&model.User{}).Where("id = ?", id).Update("role", role).Error
}

// DeleteUser 删除用户
func (s *UserService) DeleteUser(id uint) error {
	return s.db.Delete(&model.User{}, id).Error
}

// GetUserByID 根据 ID 查询用户
func (s *UserService) GetUserByID(id uint) (*model.User, error) {
	var user model.User
	if err := s.db.First(&user, id).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

// UpdateProfile 更新用户资料（用户名、邮箱）
func (s *UserService) UpdateProfile(id uint, username, email string) (*model.User, error) {
	user, err := s.GetUserByID(id)
	if err != nil {
		return nil, errors.New("用户不存在")
	}

	// 检查用户名唯一性
	if username != "" && username != user.Username {
		var count int64
		s.db.Model(&model.User{}).Where("username = ? AND id != ?", username, id).Count(&count)
		if count > 0 {
			return nil, errors.New("用户名已被占用")
		}
		user.Username = username
	}

	if email != "" {
		user.Email = email
	}

	if err := s.db.Save(user).Error; err != nil {
		return nil, errors.New("更新用户资料失败")
	}

	return user, nil
}

// UpdateAvatar 更新用户头像路径
func (s *UserService) UpdateAvatar(id uint, avatarPath string) error {
	return s.db.Model(&model.User{}).Where("id = ?", id).Update("avatar", avatarPath).Error
}

// ChangePassword 修改用户密码（需验证旧密码）
func (s *UserService) ChangePassword(id uint, oldPassword, newPassword string) error {
	// 获取用户信息（包含密码字段）
	var user model.User
	if err := s.db.Select("password").First(&user, id).Error; err != nil {
		return errors.New("用户不存在")
	}

	// 验证旧密码
	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(oldPassword)); err != nil {
		return errors.New("原密码错误")
	}

	// 加密新密码
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return errors.New("密码加密失败")
	}

	return s.db.Model(&model.User{}).Where("id = ?", id).Update("password", string(hashedPassword)).Error
}

// SaveAvatarFile 保存头像文件并返回访问路径
func (s *UserService) SaveAvatarFile(userID uint, file io.Reader, originalName string) (string, error) {
	// 确定存储目录
	uploadDir := filepath.Join("data", "avatars")
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		return "", errors.New("创建头像目录失败")
	}

	// 生成唯一文件名：userID_timestamp.ext
	ext := strings.ToLower(filepath.Ext(originalName))
	if ext == "" {
		ext = ".png"
	}
	filename := time.Now().Format("20060102150405") + "_" + strings.TrimSuffix(originalName, ext) + ext
	// 清理文件名中的路径分隔符，防止路径穿越
	filename = filepath.Base(filename)
	savePath := filepath.Join(uploadDir, filename)

	// 创建目标文件
	dst, err := os.Create(savePath)
	if err != nil {
		return "", errors.New("创建头像文件失败")
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		return "", errors.New("保存头像文件失败")
	}

	// 返回相对路径
	return "/" + filepath.ToSlash(savePath), nil
}
