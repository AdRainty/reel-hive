package handler

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/reelhive/reelhive/internal/service"
)

// StreamHandler 媒体流播放 Handler
type StreamHandler struct {
	mediaService *service.MediaService
}

// NewStreamHandler 创建流播放 Handler
func NewStreamHandler(mediaService *service.MediaService) *StreamHandler {
	return &StreamHandler{mediaService: mediaService}
}

// ServeVideo 提供视频文件的流式传输，支持 HTTP Range 请求（实现拖动进度条）
func (h *StreamHandler) ServeVideo(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的媒体 ID"})
		return
	}

	// 获取媒体记录以校验存在性并获取文件路径
	media, err := h.mediaService.GetByID(uint(id))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "媒体不存在"})
		return
	}

	// 只允许视频和音频类型进行流式播放
	if media.Type != "movie" && media.Type != "show" && media.Type != "music" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "不支持的媒体类型，仅视频和音频支持流式播放"})
		return
	}

	// 检查文件是否存在
	filePath := media.FilePath
	fileInfo, err := os.Stat(filePath)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "媒体文件不存在或已被移动"})
		return
	}

	fileSize := fileInfo.Size()

	// 根据文件扩展名确定 MIME 类型，优先使用 video/mp4 作为默认值
	mimeType := getMimeType(filePath)

	// 打开文件
	file, err := os.Open(filePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "无法打开媒体文件"})
		return
	}
	defer file.Close()

	// 设置通用响应头以支持缓存
	c.Header("Accept-Ranges", "bytes")
	c.Header("Content-Type", mimeType)
	c.Header("Cache-Control", "public, max-age=86400")

	// 处理 Range 请求（浏览器播放视频时会发送，用于支持拖动进度条）
	rangeHeader := c.GetHeader("Range")
	if rangeHeader != "" {
		h.serveRange(c, file, fileSize, rangeHeader, mimeType)
		return
	}

	// 无 Range 头部时返回完整文件
	c.Header("Content-Length", strconv.FormatInt(fileSize, 10))
	c.Status(http.StatusOK)

	// 使用 io.Copy 高效传输文件内容
	writeBufSize := 32 * 1024 // 32KB 缓冲区
	buf := make([]byte, writeBufSize)
	_, _ = io.CopyBuffer(c.Writer, file, buf)
}

// serveRange 处理 HTTP Range 请求，返回 206 Partial Content
func (h *StreamHandler) serveRange(c *gin.Context, file *os.File, fileSize int64, rangeHeader, mimeType string) {
	// 解析 Range 头部：格式为 "bytes=start-end" 或 "bytes=start-"
	rangeStr := strings.TrimPrefix(rangeHeader, "bytes=")
	parts := strings.SplitN(rangeStr, "-", 2)
	if len(parts) != 2 {
		c.JSON(http.StatusRequestedRangeNotSatisfiable, gin.H{"error": "无效的 Range 请求"})
		return
	}

	start, err := strconv.ParseInt(parts[0], 10, 64)
	if err != nil {
		// 如果 start 无法解析，从 0 开始
		start = 0
	}
	if start < 0 || start >= fileSize {
		c.JSON(http.StatusRequestedRangeNotSatisfiable, gin.H{"error": "Range 起始位置无效"})
		return
	}

	var end int64
	if parts[1] == "" {
		// 没有指定 end，默认到文件末尾
		end = fileSize - 1
	} else {
		end, err = strconv.ParseInt(parts[1], 10, 64)
		if err != nil || end >= fileSize {
			end = fileSize - 1
		}
	}

	if start > end {
		c.JSON(http.StatusRequestedRangeNotSatisfiable, gin.H{"error": "Range 起始位置不能大于结束位置"})
		return
	}

	contentLength := end - start + 1

	// 设置 206 Partial Content 响应头
	c.Header("Content-Range", fmt.Sprintf("bytes %d-%d/%d", start, end, fileSize))
	c.Header("Content-Length", strconv.FormatInt(contentLength, 10))
	c.Status(http.StatusPartialContent)

	// 将文件指针移动到请求的起始位置
	_, _ = file.Seek(start, io.SeekStart)

	// 只发送指定范围的数据
	_, _ = io.CopyN(c.Writer, file, contentLength)
}

// getMimeType 根据文件扩展名返回对应的 MIME 类型
func getMimeType(filePath string) string {
	ext := strings.ToLower(filepath.Ext(filePath))
	switch ext {
	case ".mp4":
		return "video/mp4"
	case ".webm":
		return "video/webm"
	case ".mkv":
		return "video/x-matroska"
	case ".avi":
		return "video/x-msvideo"
	case ".mov":
		return "video/quicktime"
	case ".flv":
		return "video/x-flv"
	case ".m4v":
		return "video/x-m4v"
	case ".mp3":
		return "audio/mpeg"
	case ".wav":
		return "audio/wav"
	case ".flac":
		return "audio/flac"
	case ".aac":
		return "audio/aac"
	case ".ogg":
		return "audio/ogg"
	case ".m4a":
		return "audio/mp4"
	case ".wma":
		return "audio/x-ms-wma"
	default:
		// 对于未知格式，使用通用二进制流类型
		return "application/octet-stream"
	}
}
