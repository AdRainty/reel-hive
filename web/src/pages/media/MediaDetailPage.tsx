import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'

// 媒体详情接口
interface Media {
  id: number
  title: string
  overview: string
  type: string
  poster_path: string
  backdrop_path: string
  rating: number
  vote_count: number
  duration: number
  release_date: string | null
  file_size: number
}

const typeLabels: Record<string, string> = {
  movie: '电影',
  show: '剧集',
  music: '音乐',
  photo: '照片',
}

// 格式化时长
function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}小时${m}分钟`
  return `${m}分钟`
}

// 格式化文件大小
function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export default function MediaDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [media, setMedia] = useState<Media | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchDetail = async () => {
      setLoading(true)
      setError('')
      try {
        const token = localStorage.getItem('token')
        const res = await fetch(`/api/v1/media/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (!res.ok) {
          setError('媒体不存在')
          return
        }

        const data: Media = await res.json()
        setMedia(data)
      } catch {
        setError('网络错误')
      } finally {
        setLoading(false)
      }
    }
    fetchDetail()
  }, [id])

  if (loading) {
    return (
      <div className="animate-pulse">
        <div className="h-64 rounded-2xl bg-bg-hover mb-8" />
        <div className="h-8 bg-bg-hover rounded w-64 mb-4" />
        <div className="h-4 bg-bg-hover rounded w-full mb-2" />
        <div className="h-4 bg-bg-hover rounded w-3/4" />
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

  return (
    <div>
      {/* 背景图 */}
      {media.backdrop_path && (
        <div className="relative -mx-6 -mt-6 mb-8 h-64 overflow-hidden rounded-b-2xl">
          <img
            src={media.backdrop_path}
            alt=""
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-bg-base to-transparent" />
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-8">
        {/* 海报 */}
        <div className="flex-shrink-0 w-48 md:w-56">
          <div className="aspect-[2/3] rounded-xl overflow-hidden bg-bg-hover">
            {media.poster_path ? (
              <img
                src={media.poster_path}
                alt={media.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-6xl">
                📄
              </div>
            )}
          </div>
        </div>

        {/* 信息区 */}
        <div className="flex-1 min-w-0">
          {/* 标题和类型 */}
          <div className="flex items-start gap-3 mb-4">
            <h1 className="text-3xl font-bold text-text-primary">{media.title}</h1>
            <span className="px-2.5 py-1 rounded-lg bg-bg-hover text-text-secondary text-sm flex-shrink-0">
              {typeLabels[media.type]}
            </span>
          </div>

          {/* 评分和元数据 */}
          <div className="flex items-center gap-4 mb-6 text-sm text-text-secondary">
            {media.rating > 0 && (
              <span className="flex items-center gap-1">
                ⭐ {media.rating.toFixed(1)}
                <span className="text-text-secondary/60">({media.vote_count} 评分)</span>
              </span>
            )}
            {media.release_date && (
              <span>📅 {new Date(media.release_date).toLocaleDateString('zh-CN')}</span>
            )}
            {media.duration > 0 && <span>⏱ {formatDuration(media.duration)}</span>}
            {media.file_size > 0 && <span>💾 {formatFileSize(media.file_size)}</span>}
          </div>

          {/* 播放按钮 */}
          <div className="flex gap-3 mb-8">
            <button className="px-6 py-2.5 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 transition-colors flex items-center gap-2">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
              播放
            </button>
          </div>

          {/* 简介 */}
          {media.overview && (
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-text-primary mb-2">简介</h2>
              <p className="text-text-secondary leading-relaxed">{media.overview}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
