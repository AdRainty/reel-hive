import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

// 媒体类型
interface Media {
  id: number
  title: string
  overview: string
  type: string
  poster_path: string
  backdrop_path: string
  rating: number
  release_date: string | null
  genres: string
  watch_status: string
}

// 合集卡片
interface CollectionCard {
  id: number
  title: string
  type: string
  poster_path: string
  overview: string
  is_collection: boolean
}

// 列表响应
interface MediaListResponse {
  items: Media[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

// 统一响应（合集 + 独立媒体）
interface UnifiedResponse {
  collections: CollectionCard[]
  media: MediaListResponse
}

// 类型图标映射
const typeIcons: Record<string, string> = {
  movie: '🎬',
  show: '📺',
  music: '🎵',
  photo: '📷',
}

const typeLabels: Record<string, string> = {
  movie: '电影',
  show: '剧集',
  music: '音乐',
  photo: '照片',
}

const genreOptions = [
  '动作', '冒险', '动画', '喜剧', '犯罪',
  '纪录', '剧情', '家庭', '奇幻', '历史',
  '恐怖', '音乐', '悬疑', '爱情', '科幻',
  '电视电影', '惊悚', '战争', '西部',
]

const watchStatusOptions = [
  { label: '全部', value: '' },
  { label: '未看', value: 'unwatched' },
  { label: '在看', value: 'watching' },
  { label: '已看', value: 'watched' },
]

const watchStatusBadge: Record<string, { text: string; color: string }> = {
  unwatched: { text: '未看', color: 'bg-gray-500/80' },
  watching: { text: '在看', color: 'bg-blue-500/80' },
  watched: { text: '已看', color: 'bg-green-500/80' },
}

const currentYear = new Date().getFullYear()
const yearOptions = Array.from({ length: 30 }, (_, i) => ({
  label: String(currentYear - i),
  value: String(currentYear - i),
}))

// 媒体类型 -> 合集类型映射
function mapToColType(mediaType: string): string {
  switch (mediaType) {
    case 'movie': return 'movie_collection'
    case 'show': return 'series'
    case 'music': return 'music_collection'
    case 'photo': return 'photo_collection'
    default: return ''
  }
}

export default function MediaListPage() {
  const location = useLocation()
  const { isAdmin } = useAuth()
  const [mediaList, setMediaList] = useState<Media[]>([])
  const [collections, setCollections] = useState<CollectionCard[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalResults, setTotalResults] = useState(0)
  const [error, setError] = useState('')

  // 筛选
  const [genre, setGenre] = useState('')
  const [year, setYear] = useState('')
  const [watchStatus, setWatchStatus] = useState('')
  const hasFilters = genre !== '' || year !== '' || watchStatus !== ''

  // 创建合集
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [createTitle, setCreateTitle] = useState('')
  const [createOverview, setCreateOverview] = useState('')
  const [creating, setCreating] = useState(false)
  const [success, setSuccess] = useState('')

  // 根据当前路由路径自动确定类型
  const pathToType: Record<string, string> = {
    '/media': 'unknown',
    '/movies': 'movie',
    '/shows': 'show',
    '/music': 'music',
    '/photos': 'photo',
  }
  const [filterType, setFilterType] = useState(pathToType[location.pathname] || '')

  const isUnclassified = filterType === 'unknown'

  // 路由变化时自动更新筛选类型
  useEffect(() => {
    const type = pathToType[location.pathname] || ''
    setFilterType(type)
    setPage(1)
    setCollections([])
  }, [location.pathname])

  // 获取数据（合集 + 独立媒体）
  const fetchUnified = async (p: number, type: string) => {
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const token = localStorage.getItem('token')
      const params = new URLSearchParams({ page: String(p), page_size: '20' })

      if (type === 'unknown') {
        // 未分类页面使用独立媒体 API
        params.set('unclassified', 'true')
        const res = await fetch(`/api/v1/media?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) { setError('获取媒体列表失败'); return }
        const data: MediaListResponse = await res.json()
        setCollections([])
        setMediaList(data.items)
        setTotalPages(data.total_pages)
        setTotalResults(data.total)
        setPage(data.page)
      } else if (type) {
        // 类型页面使用统一 API
        params.set('type', type)
        if (genre) params.set('genre', genre)
        if (year) params.set('year', year)
        if (watchStatus) params.set('watch_status', watchStatus)

        const res = await fetch(`/api/v1/collections/unified?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) { setError('获取数据失败'); return }
        const data: UnifiedResponse = await res.json()
        setCollections(data.collections || [])
        setMediaList(data.media?.items || [])
        setTotalPages(data.media?.total_pages || 1)
        setTotalResults((data.collections?.length || 0) + (data.media?.total || 0))
        setPage(data.media?.page || 1)
      }
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUnified(1, filterType)
  }, [filterType])

  // 筛选条件变化时重新查询
  useEffect(() => {
    fetchUnified(1, filterType)
  }, [genre, year, watchStatus])

  const clearFilters = () => {
    setGenre('')
    setYear('')
    setWatchStatus('')
  }

  const handleCreateCollection = async () => {
    if (!createTitle.trim()) { setError('请输入合集名称'); return }
    setCreating(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      const colType = mapToColType(filterType)
      const res = await fetch('/api/v1/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: createTitle.trim(), type: colType, overview: createOverview.trim() }),
      })
      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '创建失败')
        return
      }
      setShowCreateDialog(false)
      setCreateTitle('')
      setCreateOverview('')
      setSuccess('合集创建成功')
      fetchUnified(page, filterType)
    } catch {
      setError('网络错误')
    } finally {
      setCreating(false)
    }
  }

  const isActiveFilterPage = !isUnclassified && !hasFilters

  return (
    <div>
      {/* 页头 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {isUnclassified
              ? '未分类媒体'
              : hasFilters
                ? '筛选结果'
                : typeLabels[filterType] ? `${typeLabels[filterType]}库` : '媒体库'}
          </h1>
          <p className="text-text-secondary mt-1 text-sm">
            {hasFilters
              ? `找到 ${totalResults} 个结果`
              : '已扫描入库的本地媒体文件'}
          </p>
        </div>
        {/* 创建合集按钮（仅管理员在类型页面上可见） */}
        {isAdmin && isActiveFilterPage && (
          <button
            onClick={() => {
              setCreateTitle('')
              setCreateOverview('')
              setShowCreateDialog(true)
            }}
            className="px-4 py-2 rounded-xl bg-primary-500 text-white text-sm font-medium hover:bg-primary-600 transition-colors flex-shrink-0"
          >
            创建合集
          </button>
        )}
      </div>

      {/* 筛选栏 */}
      <div className="flex flex-wrap items-center gap-3 mb-6 pb-4 border-b border-border-color">
        <select
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
        >
          <option value="">全部类型</option>
          {genreOptions.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>

        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
        >
          <option value="">全部年份</option>
          {yearOptions.map((y) => (
            <option key={y.value} value={y.value}>{y.label}</option>
          ))}
        </select>

        <select
          value={watchStatus}
          onChange={(e) => setWatchStatus(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
        >
          {watchStatusOptions.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>

        {hasFilters && (
          <button
            onClick={clearFilters}
            className="px-3 py-2 rounded-xl text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          >
            清除筛选
          </button>
        )}
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="mb-6 px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-6 px-4 py-3 rounded-xl bg-green-500/10 text-green-500 text-sm">
          {success}
        </div>
      )}

      {/* 加载中 */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="aspect-[2/3] rounded-xl bg-bg-hover" />
              <div className="mt-2 h-4 bg-bg-hover rounded w-3/4" />
            </div>
          ))}
        </div>
      ) : collections.length === 0 && mediaList.length === 0 ? (
        /* 空状态 */
        <div className="flex flex-col items-center justify-center py-20 text-text-secondary">
          <svg className="w-16 h-16 mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
          </svg>
          <p className="text-lg font-medium">
            {hasFilters ? '没有匹配的媒体' : isUnclassified ? '没有未分类的媒体文件' : '暂无媒体内容'}
          </p>
          <p className="text-sm mt-1">
            {hasFilters ? '请尝试其他筛选条件' : isUnclassified ? '扫描时无法识别类型的文件会显示在这里' : '请先添加媒体库路径并执行扫描'}
          </p>
        </div>
      ) : (
        <>
          {/* 合集 + 媒体网格 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {/* 合集卡片 */}
            {collections.map((col) => (
              <Link
                key={`col-${col.id}`}
                to={`/collections/${col.id}`}
                className="group cursor-pointer"
              >
                <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-bg-hover">
                  {col.poster_path ? (
                    <img
                      src={col.poster_path}
                      alt={col.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl">
                      {typeIcons[filterType] || '📁'}
                    </div>
                  )}
                  {/* 合集标签 */}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-purple-500/80 text-white text-xs font-medium">
                    合集
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-medium text-text-primary truncate group-hover:text-primary-500 transition-colors">
                  {col.title}
                </h3>
                <span className="text-xs text-text-secondary">合集</span>
              </Link>
            ))}

            {/* 独立媒体卡片 */}
            {mediaList.map((item) => {
              const badge = watchStatusBadge[item.watch_status]
              return (
                <Link
                  key={item.id}
                  to={`/media/${item.id}`}
                  className="group cursor-pointer"
                >
                  {/* 海报 */}
                  <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-bg-hover">
                    {item.poster_path ? (
                      <img
                        src={item.poster_path}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl">
                        {typeIcons[item.type] || '📄'}
                      </div>
                    )}
                    {/* TMDB 已匹配标签 */}
                    {item.genres && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-primary-500/80 text-white text-xs">
                        TMDB
                      </span>
                    )}
                    {/* 观看状态 */}
                    {badge && (
                      <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-md ${badge.color} text-white text-xs`}>
                        {badge.text}
                      </span>
                    )}
                    {/* 评分 */}
                    {item.rating > 0 && (
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-xs flex items-center gap-0.5">
                        ⭐ {item.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  {/* 标题 */}
                  <h3 className="mt-2 text-sm font-medium text-text-primary truncate group-hover:text-primary-500 transition-colors">
                    {item.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-text-secondary mt-0.5">
                    {item.release_date && (
                      <span>{new Date(item.release_date).getFullYear()}</span>
                    )}
                    {item.release_date && item.genres && <span>·</span>}
                    {item.genres && (
                      <span className="truncate">{item.genres.split(',')[0]}</span>
                    )}
                  </div>
                </Link>
              )
            })}
          </div>

          {/* 分页 */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <button
                onClick={() => fetchUnified(page - 1, filterType)}
                disabled={page <= 1}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-bg-surface border border-border-color text-text-secondary disabled:opacity-50 disabled:cursor-not-allowed hover:text-text-primary transition-colors"
              >
                上一页
              </button>
              <span className="text-sm text-text-secondary">
                {page} / {totalPages}
              </span>
              <button
                onClick={() => fetchUnified(page + 1, filterType)}
                disabled={page >= totalPages}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-bg-surface border border-border-color text-text-secondary disabled:opacity-50 disabled:cursor-not-allowed hover:text-text-primary transition-colors"
              >
                下一页
              </button>
            </div>
          )}
        </>
      )}

      {/* 创建合集对话框 */}
      {showCreateDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowCreateDialog(false)}>
          <div
            className="bg-bg-surface rounded-2xl border border-border-color p-6 w-full max-w-md mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold text-text-primary mb-4">创建{typeLabels[filterType] || ''}合集</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-text-secondary mb-1">名称</label>
                <input
                  type="text"
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  placeholder="输入合集名称"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateCollection()}
                />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">类型</label>
                <input
                  type="text"
                  value={mapToColType(filterType)}
                  disabled
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-hover text-text-secondary cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">描述（可选）</label>
                <textarea
                  value={createOverview}
                  onChange={(e) => setCreateOverview(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
                  placeholder="输入合集描述"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowCreateDialog(false)}
                className="px-4 py-2 rounded-xl border border-border-color text-text-secondary hover:text-text-primary transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleCreateCollection}
                disabled={creating}
                className="px-4 py-2 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 transition-colors"
              >
                {creating ? '创建中...' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
