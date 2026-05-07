package service

import (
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

// ChangePassword 修改用户密码
func (s *UserService) ChangePassword(id uint, newPassword string) error {
	return s.db.Model(&model.User{}).Where("id = ?", id).Update("password", newPassword).Error
}
