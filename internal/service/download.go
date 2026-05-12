package service

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"strings"
	"time"

	"gorm.io/gorm"

	"github.com/reelhive/reelhive/internal/config"
)

// DownloadService 下载器服务（qBittorrent / Aria2）
type DownloadService struct {
	dlType         string // config.toml 兜底值
	dlURL          string // config.toml 兜底值
	dlUsername     string // config.toml 兜底值
	dlPassword     string // config.toml 兜底值
	dlToken        string // config.toml 兜底值
	dlSavePath     string // config.toml 兜底值
	dlRenameFormat string // config.toml 兜底值
	db             *gorm.DB
}

// NewDownloadService 创建下载器服务
// 优先使用 settings 表中的配置，不存在则回退到 config.toml
func NewDownloadService(cfg *config.Config, db *gorm.DB) *DownloadService {
	return &DownloadService{
		dlType:         cfg.Download.Type,
		dlURL:          cfg.Download.URL,
		dlUsername:     cfg.Download.Username,
		dlPassword:     cfg.Download.Password,
		dlToken:        cfg.Download.Token,
		dlSavePath:     cfg.Download.SavePath,
		dlRenameFormat: cfg.Download.RenameFormat,
		db:             db,
	}
}

// getDownloadType 获取下载器类型（优先 settings 表，回退 config）
func (s *DownloadService) getDownloadType() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "download_type").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.dlType
}

// getDownloadURL 获取下载器地址
func (s *DownloadService) getDownloadURL() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "download_url").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.dlURL
}

// getDownloadUsername 获取下载器用户名
func (s *DownloadService) getDownloadUsername() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "download_username").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.dlUsername
}

// getDownloadPassword 获取下载器密码
func (s *DownloadService) getDownloadPassword() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "download_password").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.dlPassword
}

// getDownloadToken 获取下载器 Token（Aria2 RPC Secret）
func (s *DownloadService) getDownloadToken() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "download_token").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.dlToken
}

// getDownloadSavePath 获取下载保存路径
func (s *DownloadService) getDownloadSavePath() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "download_save_path").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.dlSavePath
}

// getDownloadRenameFormat 获取重命名格式模板
func (s *DownloadService) getDownloadRenameFormat() string {
	if s.db != nil {
		var setting struct {
			Value string `gorm:"column:value"`
		}
		if err := s.db.Table("settings").Where("key = ?", "download_rename_format").Select("value").Scan(&setting).Error; err == nil && setting.Value != "" {
			return setting.Value
		}
	}
	return s.dlRenameFormat
}

// SendURL 将磁力链接或种子 URL 发送到下载器
// title 为可选参数，用于重命名格式模板中的 {title} 替换
func (s *DownloadService) SendURL(magnetOrURL string, title string) error {
	dlType := s.getDownloadType()
	if dlType == "" {
		return fmt.Errorf("下载器未配置，请在系统设置中选择下载器类型（qbittorrent 或 aria2）")
	}

	baseURL := strings.TrimRight(s.getDownloadURL(), "/")
	if baseURL == "" {
		return fmt.Errorf("下载器地址未配置，请在系统设置中填写下载器访问地址")
	}

	savePath := s.getDownloadSavePath()
	renameFormat := s.getDownloadRenameFormat()

	// 应用重命名格式模板
	renamed := title
	if renameFormat != "" && title != "" {
		renamed = strings.ReplaceAll(renameFormat, "{title}", title)
	}

	magnetOrURL = normalizeMagnetURL(magnetOrURL)

	// HTTP 链接可能 302 重定向到磁力链接（如 Jackett 的 /dl/magnetz/ 接口）
	// 先跟随重定向获取真实的磁力链接，否则下载器无法识别
	magnetOrURL = s.resolveHTTPRedirect(magnetOrURL)

	switch strings.ToLower(dlType) {
	case "qbittorrent":
		return s.sendToQbittorrent(baseURL, magnetOrURL, savePath, renamed)
	case "aria2":
		return s.sendToAria2(baseURL, magnetOrURL, savePath, renamed)
	default:
		return fmt.Errorf("不支持的下载器类型: %s，支持的类型为 qbittorrent 或 aria2", dlType)
	}
}

// sendToQbittorrent 通过 qBittorrent Web API 添加下载任务
func (s *DownloadService) sendToQbittorrent(baseURL, magnetOrURL, savePath, renamed string) error {
	// 使用 Cookie Jar 自动管理 SID 会话
	jar, err := cookiejar.New(nil)
	if err != nil {
		return fmt.Errorf("qBittorrent 初始化会话失败: %w", err)
	}
	client := &http.Client{
		Timeout: 30 * time.Second,
		Jar:     jar,
	}

	username := s.getDownloadUsername()
	password := s.getDownloadPassword()

	// 登录获取 SID
	loginURL := baseURL + "/api/v2/auth/login"
	form := url.Values{}
	form.Set("username", username)
	form.Set("password", password)

	resp, err := client.PostForm(loginURL, form)
	if err != nil {
		if strings.Contains(err.Error(), "timeout") {
			return fmt.Errorf("连接 qBittorrent 超时，请检查下载器地址和网络")
		}
		return fmt.Errorf("无法连接到 qBittorrent: %w", err)
	}

	// qBittorrent 登录成功返回 "Ok."，失败返回其他内容
	bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 256))
	resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("qBittorrent 登录失败（状态 %d），请检查用户名和密码", resp.StatusCode)
	}

	bodyStr := strings.TrimSpace(string(bodyBytes))
	if bodyStr != "Ok." {
		return fmt.Errorf("qBittorrent 登录失败，请检查用户名和密码")
	}

	// 添加下载任务
	addURL := baseURL + "/api/v2/torrents/add"
	form = url.Values{}
	form.Set("urls", magnetOrURL)
	if savePath != "" {
		form.Set("savepath", savePath)
	}
	if renamed != "" {
		form.Set("rename", renamed)
	}

	resp, err = client.PostForm(addURL, form)
	if err != nil {
		if strings.Contains(err.Error(), "timeout") {
			return fmt.Errorf("qBittorrent 添加任务超时")
		}
		return fmt.Errorf("qBittorrent 添加任务失败: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return fmt.Errorf("qBittorrent 添加任务失败（状态 %d）: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}

	return nil
}

// sendToAria2 通过 Aria2 JSON-RPC 添加下载任务
func (s *DownloadService) sendToAria2(baseURL, magnetOrURL, savePath, renamed string) error {
	client := &http.Client{
		Timeout: 30 * time.Second,
	}

	token := s.getDownloadToken()

	// 构建 token 前缀：Aria2 支持 "token:secret" 格式的 params[0]
	tokenParam := ""
	if token != "" {
		tokenParam = "token:" + token
	}

	// JSON-RPC 请求
	type aria2Request struct {
		JSONRPC string   `json:"jsonrpc"`
		ID      string   `json:"id"`
		Method  string   `json:"method"`
		Params  []any    `json:"params"`
	}

	// 构建选项
	options := map[string]string{}
	if savePath != "" {
		options["dir"] = savePath
	}
	if renamed != "" {
		options["out"] = renamed
	}

	var params []any
	if len(options) > 0 {
		params = []any{tokenParam, []string{magnetOrURL}, options}
	} else {
		params = []any{tokenParam, []string{magnetOrURL}}
	}

	reqBody := aria2Request{
		JSONRPC: "2.0",
		ID:      "1",
		Method:  "aria2.addUri",
		Params:  params,
	}

	bodyJSON, err := json.Marshal(reqBody)
	if err != nil {
		return fmt.Errorf("Aria2 请求构造失败: %w", err)
	}

	req, err := http.NewRequest("POST", baseURL+"/jsonrpc", strings.NewReader(string(bodyJSON)))
	if err != nil {
		return fmt.Errorf("Aria2 创建请求失败: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		if strings.Contains(err.Error(), "timeout") {
			return fmt.Errorf("连接 Aria2 超时，请检查下载器地址和网络")
		}
		return fmt.Errorf("无法连接到 Aria2: %w", err)
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(io.LimitReader(resp.Body, 1024))

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("Aria2 返回状态 %d: %s", resp.StatusCode, strings.TrimSpace(string(respBody)))
	}

	// 解析 JSON-RPC 响应
	var ariaResp struct {
		JSONRPC string `json:"jsonrpc"`
		ID      string `json:"id"`
		Result  string `json:"result"`
		Error   *struct {
			Code    int    `json:"code"`
			Message string `json:"message"`
		} `json:"error"`
	}

	if err := json.Unmarshal(respBody, &ariaResp); err != nil {
		return fmt.Errorf("Aria2 响应解析失败: %w", err)
	}

	if ariaResp.Error != nil {
		if ariaResp.Error.Code == 1 && strings.Contains(ariaResp.Error.Message, "Unauthorized") {
			return fmt.Errorf("Aria2 认证失败，请检查 RPC Token 是否正确")
		}
		return fmt.Errorf("Aria2 添加任务失败: %s", ariaResp.Error.Message)
	}

	return nil
}

// resolveHTTPRedirect 跟随 HTTP 重定向获取最终链接
// Jackett 的 /dl/magnetz/ 接口会 302 跳转到磁力链接，下载器无法直接处理原 URL
func (s *DownloadService) resolveHTTPRedirect(rawURL string) string {
	if !strings.HasPrefix(rawURL, "http://") && !strings.HasPrefix(rawURL, "https://") {
		return rawURL
	}

	client := &http.Client{
		Timeout: 10 * time.Second,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}

	resp, err := client.Head(rawURL)
	if err != nil {
		resp, err = client.Get(rawURL)
		if err != nil {
			return rawURL
		}
	} else if resp.StatusCode < 200 || resp.StatusCode >= 400 {
		// HEAD 不被支持时（如 405 Method Not Allowed）回退到 GET
		resp.Body.Close()
		resp, err = client.Get(rawURL)
		if err != nil {
			return rawURL
		}
	}
	defer resp.Body.Close()

	if resp.StatusCode == 302 || resp.StatusCode == 301 || resp.StatusCode == 307 || resp.StatusCode == 308 {
		loc := resp.Header.Get("Location")
		if strings.HasPrefix(loc, "magnet:") {
			return loc
		}
	}

	return rawURL
}

// normalizeMagnetURL 将蜜柑计划剧集页面链接转为标准磁力链接
// 蜜柑的链接格式为 https://<domain>/Home/Episode/<40位hex hash>
// 需要提取 hash 后构造 magnet:?xt=urn:btih:<hash>
// 如果已经是标准 magnet 链接则原样返回
func normalizeMagnetURL(rawURL string) string {
	// 已经是标准 magnet 链接，不需要转换
	if strings.HasPrefix(rawURL, "magnet:") {
		return rawURL
	}

	// 匹配蜜柑计划剧集页面链接: /Home/Episode/<hash>
	if idx := strings.Index(rawURL, "/Home/Episode/"); idx != -1 {
		hash := rawURL[idx+len("/Home/Episode/"):]
		// 去除可能的尾部斜杠或查询参数
		if slash := strings.IndexByte(hash, '/'); slash != -1 {
			hash = hash[:slash]
		}
		if q := strings.IndexByte(hash, '?'); q != -1 {
			hash = hash[:q]
		}
		// 40 位十六进制字符串为有效 BT info hash
		if len(hash) == 40 {
			return "magnet:?xt=urn:btih:" + hash
		}
	}

	// 其他 URL（如直接种子链接）原样返回
	return rawURL
}
