import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import CorrectInfoDialog from '../../components/CorrectInfoDialog'
import { useAuth } from '../../context/AuthContext'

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
  file_path: string
  tmdb_id: number
  genres: string
  cast: string
  watch_status: string
  status: string
}

interface CollectionInfo {
  id: number
  title: string
  type: string
  item_id: number
}

const typeLabels: Record<string, string> = {
  movie: '电影',
  show: '剧集',
  music: '音乐',
  photo: '照片',
}

const watchStatusOptions = [
  { label: '未看', value: 'unwatched' },
  { label: '在看', value: 'watching' },
  { label: '已看', value: 'watched' },
]

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h} 小时 ${m} 分钟`
  return `${m} 分钟`
}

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
  const { isAdmin } = useAuth()
  const [media, setMedia] = useState<Media | null>(null)
  const [collections, setCollections] = useState<CollectionInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [showCorrectDialog, setShowCorrectDialog] = useState(false)

  // 合集管理对话框
  const [showCollectionDialog, setShowCollectionDialog] = useState(false)
  const [availableCollections, setAvailableCollections] = useState<CollectionInfo[]>([])
  const [loadingCollections, setLoadingCollections] = useState(false)
  const [collectionError, setCollectionError] = useState('')

  const fetchDetail = useCallback(async () => {
    if (!id) return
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

      const data = await res.json()
      setMedia(data.media)
      setCollections(data.collections || [])
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchDetail()
  }, [fetchDetail])

  const handleDelete = async () => {
    if (!confirm(`确定要删除「${media?.title}」吗？此操作不可撤销。`)) return
    setDeleting(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/media/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        navigate(-1)
      } else {
        const data = await res.json()
        setError(data.error || '删除失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setDeleting(false)
    }
  }

  const handleWatchStatus = async (status: string) => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/media/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ watch_status: status }),
      })
      if (res.ok) {
        setMedia((prev) => prev ? { ...prev, watch_status: status } : prev)
      }
    } catch {
      // 静默失败
    }
  }

  // 获取媒体类型对应的合集类型
  const mapMediaTypeToColType = (mediaType: string): string => {
    switch (mediaType) {
      case 'movie': return 'movie_collection'
      case 'show': return 'series'
      case 'music': return 'music_collection'
      case 'photo': return 'photo_collection'
      default: return ''
    }
  }

  // 打开合集管理对话框并加载可用合集
  const openCollectionDialog = async () => {
    if (!media) return
    setShowCollectionDialog(true)
    setCollectionError('')
    setLoadingCollections(true)
    try {
      const colType = mapMediaTypeToColType(media.type)
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/collections?type=${colType}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        const allOfType: CollectionInfo[] = data.items || []
        // 过滤掉已经加入的合集
        const joinedIds = new Set(collections.map((c) => c.id))
        setAvailableCollections(allOfType.filter((c) => !joinedIds.has(c.id)))
      }
    } catch {
      setCollectionError('加载合集列表失败')
    } finally {
      setLoadingCollections(false)
    }
  }

  // 加入合集
  const handleAddToCollection = async (collectionId: number) => {
    if (!media || !id) return
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/collections/${collectionId}/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ media_id: media.id }),
      })
      if (res.ok) {
        fetchDetail()
        // 从可用列表中移除
        setAvailableCollections((prev) => prev.filter((c) => c.id !== collectionId))
        setCollectionError('')
      } else {
        const data = await res.json()
        setCollectionError(data.error || '添加失败')
      }
    } catch {
      setCollectionError('网络错误')
    }
  }

  // 移出合集
  const handleRemoveFromCollection = async (collectionId: number, itemId: number) => {
    if (!id) return
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/collections/${collectionId}/items/${itemId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        fetchDetail()
        setCollectionError('')
      } else {
        const data = await res.json()
        setCollectionError(data.error || '移除失败')
      }
    } catch {
      setCollectionError('网络错误')
    }
  }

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

  const castList = media.cast ? media.cast.split(',') : []
  const genreList = media.genres ? media.genres.split(',') : []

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
            {media.tmdb_id > 0 && (
              <span className="px-2 py-1 rounded-lg bg-blue-500/10 text-blue-500 text-xs flex-shrink-0">
                TMDB
              </span>
            )}
          </div>

          {/* 观看状态切换 */}
          <div className="flex items-center gap-2 mb-4">
            <span className="text-sm text-text-secondary">观看状态：</span>
            <div className="flex gap-1">
              {watchStatusOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => handleWatchStatus(opt.value)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    media.watch_status === opt.value
                      ? 'bg-primary-500 text-white'
                      : 'bg-bg-hover text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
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

          {/* 操作按钮 */}
          <div className="flex gap-3 mb-6">
            {(media.type === 'movie' || media.type === 'show') && (
              <button
                onClick={() => navigate(`/media/${media.id}/play`)}
                className="px-5 py-2.5 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 transition-colors flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
                播放
              </button>
            )}
            {isAdmin && (media.type === 'movie' || media.type === 'show') && (
              <>
                <button
                  onClick={() => setShowCorrectDialog(true)}
                  className="px-5 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-secondary font-medium hover:text-primary-500 hover:border-primary-500 transition-colors flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  手工修正
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-5 py-2.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-500 font-medium hover:bg-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  {deleting ? '删除中...' : '删除'}
                </button>
              </>
            )}
          </div>

          {/* 分类标签 */}
          {genreList.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {genreList.map((g) => (
                <span key={g} className="px-2.5 py-1 rounded-lg bg-bg-hover text-text-secondary text-xs">
                  {g}
                </span>
              ))}
            </div>
          )}

          {/* 简介 */}
          {media.overview && (
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-text-primary mb-2">简介</h2>
              <p className="text-text-secondary leading-relaxed">{media.overview}</p>
            </div>
          )}

          {/* 演员列表 */}
          {castList.length > 0 && (
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-text-primary mb-2">主要演员</h2>
              <div className="flex flex-wrap gap-2">
                {castList.map((actor) => (
                  <span key={actor} className="px-3 py-1.5 rounded-lg bg-bg-hover text-text-secondary text-sm">
                    {actor}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 所属合集 */}
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-lg font-semibold text-text-primary">所属合集</h2>
              {isAdmin && (
                <button
                  onClick={openCollectionDialog}
                  className="px-3 py-1 rounded-lg border border-primary-500/30 text-primary-500 text-xs hover:bg-primary-500/10 transition-colors"
                >
                  {collections.length > 0 ? '管理合集' : '加入合集'}
                </button>
              )}
            </div>
            {collections.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {collections.map((col) => (
                  <Link
                    key={col.id}
                    to={`/collections/${col.id}`}
                    className="px-3 py-1.5 rounded-lg bg-purple-500/10 text-purple-400 text-sm hover:bg-purple-500/20 transition-colors"
                  >
                    {col.title}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-text-secondary text-sm">暂未加入任何合集</p>
            )}
          </div>

          {/* 文件路径 */}
          {media.file_path && (
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-text-primary mb-2">文件路径</h2>
              <p className="text-text-secondary text-sm font-mono bg-bg-hover rounded-lg px-3 py-2 break-all">
                {media.file_path}
              </p>
            </div>
          )}

          {/* 错误提示 */}
          {error && (
            <div className="mt-4 px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">{error}</div>
          )}
        </div>
      </div>

      {/* 修正信息对话框 */}
      {showCorrectDialog && media && (
        <CorrectInfoDialog
          media={{
            title: media.title,
            type: media.type,
            overview: media.overview || '',
            rating: media.rating,
            release_date: media.release_date || '',
            poster_path: media.poster_path || '',
            backdrop_path: media.backdrop_path || '',
            genres: media.genres || '',
            cast: media.cast || '',
          }}
          mediaId={media.id}
          onClose={() => setShowCorrectDialog(false)}
          onSaved={(updated) => {
            setMedia((prev) => prev ? { ...prev, ...updated } : prev)
            setShowCorrectDialog(false)
          }}
        />
      )}

      {/* 合集管理对话框 */}
      {showCollectionDialog && media && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowCollectionDialog(false)}>
          <div className="bg-bg-surface rounded-2xl border border-border-color p-6 w-full max-w-md mx-4 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-text-primary mb-4">管理合集 - {media.title}</h2>

            {collectionError && (
              <div className="mb-4 px-3 py-2 rounded-lg bg-red-500/10 text-red-500 text-sm">{collectionError}</div>
            )}

            {/* 当前所属合集 */}
            {collections.length > 0 && (
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-text-primary mb-2">当前所属合集</h3>
                <div className="space-y-2">
                  {collections.map((col) => (
                    <div key={col.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-bg-hover">
                      <span className="text-sm text-text-primary">{col.title}</span>
                      <button
                        onClick={() => handleRemoveFromCollection(col.id, col.item_id)}
                        className="text-xs text-red-500 hover:text-red-600 transition-colors"
                      >
                        移出
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 可用合集 */}
            <div>
              <h3 className="text-sm font-semibold text-text-primary mb-2">可加入的合集</h3>
              {loadingCollections ? (
                <div className="py-4 text-center text-text-secondary text-sm">加载中...</div>
              ) : availableCollections.length > 0 ? (
                <div className="space-y-2">
                  {availableCollections.map((col) => (
                    <div key={col.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-bg-hover">
                      <span className="text-sm text-text-primary">{col.title}</span>
                      <button
                        onClick={() => handleAddToCollection(col.id)}
                        className="text-xs text-primary-500 hover:text-primary-600 transition-colors"
                      >
                        加入
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-text-secondary text-sm">没有可加入的合集</p>
              )}
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setShowCollectionDialog(false)}
                className="px-4 py-2 rounded-xl border border-border-color text-text-secondary hover:text-text-primary transition-colors"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
