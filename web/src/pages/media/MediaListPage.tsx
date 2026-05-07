import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'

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
}

// 列表响应
interface MediaListResponse {
  items: Media[]
  total: number
  page: number
  page_size: number
  total_pages: number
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

export default function MediaListPage() {
  const location = useLocation()
  const [mediaList, setMediaList] = useState<Media[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [error, setError] = useState('')

  // 根据当前路由路径自动确定类型
  const pathToType: Record<string, string> = {
    '/media': 'unknown',
    '/movies': 'movie',
    '/shows': 'show',
    '/music': 'music',
    '/photos': 'photo',
  }
  const [filterType, setFilterType] = useState(pathToType[location.pathname] || '')

  // 判断是否为未分类视图
  const isUnclassified = filterType === 'unknown'

  // 路由变化时自动更新筛选类型
  useEffect(() => {
    const type = pathToType[location.pathname] || ''
    setFilterType(type)
    setPage(1)
  }, [location.pathname])

  // 获取媒体列表
  const fetchMedia = async (p: number, type: string) => {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      const params = new URLSearchParams({
        page: String(p),
        page_size: '20',
      })
      // 未分类使用 unclassified 参数
      if (type === 'unknown') {
        params.set('unclassified', 'true')
      } else if (type) {
        params.set('type', type)
      }

      const res = await fetch(`/api/v1/media?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        setError('获取媒体列表失败')
        return
      }

      const data: MediaListResponse = await res.json()
      setMediaList(data.items)
      setTotalPages(data.total_pages)
      setPage(data.page)
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMedia(1, filterType)
  }, [filterType])

  return (
    <div>
      {/* 页头 */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">
          {isUnclassified ? '未分类媒体' : (typeLabels[filterType] ? `${typeLabels[filterType]}库` : '媒体库')}
        </h1>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="mb-6 px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">
          {error}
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
      ) : mediaList.length === 0 ? (
        /* 空状态 */
        <div className="flex flex-col items-center justify-center py-20 text-text-secondary">
          <svg className="w-16 h-16 mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
          </svg>
          <p className="text-lg font-medium">
            {isUnclassified ? '没有未分类的媒体文件' : '暂无媒体内容'}
          </p>
          <p className="text-sm mt-1">
            {isUnclassified ? '扫描时无法识别类型的文件会显示在这里' : '请先添加媒体库路径并执行扫描'}
          </p>
        </div>
      ) : (
        <>
          {/* 媒体网格 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {mediaList.map((item) => (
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
                  {/* 类型标签 */}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-xs">
                    {typeLabels[item.type]}
                  </span>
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
                {item.release_date && (
                  <p className="text-xs text-text-secondary mt-0.5">
                    {new Date(item.release_date).getFullYear()}
                  </p>
                )}
              </Link>
            ))}
          </div>

          {/* 分页 */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <button
                onClick={() => fetchMedia(page - 1, filterType)}
                disabled={page <= 1}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-bg-surface border border-border-color text-text-secondary disabled:opacity-50 disabled:cursor-not-allowed hover:text-text-primary transition-colors"
              >
                上一页
              </button>
              <span className="text-sm text-text-secondary">
                {page} / {totalPages}
              </span>
              <button
                onClick={() => fetchMedia(page + 1, filterType)}
                disabled={page >= totalPages}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-bg-surface border border-border-color text-text-secondary disabled:opacity-50 disabled:cursor-not-allowed hover:text-text-primary transition-colors"
              >
                下一页
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
