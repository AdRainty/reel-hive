import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import VideoPlayer from '../../components/VideoPlayer'

interface Media {
  id: number
  title: string
  type: string
  poster_path: string
  file_path: string
  file_size: number
  duration: number
  overview: string
  release_date: string | null
  genres: string
  watch_status: string
}

const typeLabels: Record<string, string> = {
  movie: '电影',
  show: '剧集',
  music: '音乐',
}

/**
 * PlayPage - 媒体播放页面
 * 获取媒体详情后使用 VideoPlayer 组件进行流式播放
 */
export default function PlayPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [media, setMedia] = useState<Media | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchMedia = async () => {
      setLoading(true)
      setError('')
      try {
        const token = localStorage.getItem('token')
        const res = await fetch(`/api/v1/media/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) {
          setError('获取媒体信息失败')
          return
        }
        const data: Media = await res.json()
        setMedia(data)
      } catch {
        setError('网络连接失败')
      } finally {
        setLoading(false)
      }
    }
    fetchMedia()
  }, [id])

  // 构建流地址：通过后端 streaming 端点提供视频
  // <video> 标签不能设置 Authorization 请求头，因此通过 token 查询参数传递 JWT
  const streamUrl = (mediaId: number) => {
    const token = localStorage.getItem('token')
    return `/api/v1/media/${mediaId}/stream?token=${encodeURIComponent(token || '')}`
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-text-secondary">加载中...</p>
      </div>
    )
  }

  if (error || !media) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-lg text-text-secondary">{error || '媒体不存在'}</p>
        <button
          onClick={() => navigate(-1)}
          className="mt-4 px-4 py-2 rounded-lg bg-primary-500 text-white text-sm hover:bg-primary-600 transition-colors"
        >
          返回
        </button>
      </div>
    )
  }

  const genreList = media.genres ? media.genres.split(',') : []

  return (
    <div className="-mx-6 -mt-6">
      {/* 返回按钮和媒体信息栏 */}
      <div className="px-6 py-3 flex items-center gap-4 bg-bg-surface border-b border-border-color">
        <button
          onClick={() => navigate(`/media/${id}`)}
          className="p-2 rounded-lg hover:bg-bg-hover text-text-secondary hover:text-text-primary transition-colors"
          title="返回详情"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-semibold text-text-primary truncate">{media.title}</h1>
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span>{typeLabels[media.type] || media.type}</span>
            {genreList.length > 0 && (
              <>
                <span className="text-border-color">|</span>
                <span className="truncate">{genreList.slice(0, 3).join(' / ')}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 视频播放区域 */}
      <div className="w-full bg-black">
        <VideoPlayer
          src={streamUrl(media.id)}
          title={media.title}
        />
      </div>

      {/* 媒体信息（播放器下方） */}
      <div className="p-6">
        {media.overview && (
          <div className="mb-6">
            <h2 className="text-base font-semibold text-text-primary mb-2">简介</h2>
            <p className="text-sm text-text-secondary leading-relaxed">{media.overview}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-4 text-sm text-text-secondary">
          {media.release_date && (
            <span>发行日期：{new Date(media.release_date).toLocaleDateString('zh-CN')}</span>
          )}
          {media.duration > 0 && (
            <span>时长：{Math.floor(media.duration / 60)} 分钟</span>
          )}
        </div>
      </div>
    </div>
  )
}
