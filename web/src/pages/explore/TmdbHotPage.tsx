import { useState, useEffect } from 'react'

interface TmdbHotShow {
  tmdb_id: number
  title: string
  overview: string
  poster_url: string
  backdrop_url: string
  first_air_date: string
  vote_average: number
  vote_count: number
}

interface TmdbHotShowsResponse {
  items: TmdbHotShow[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

export default function TmdbHotPage() {
  const [shows, setShows] = useState<TmdbHotShow[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [error, setError] = useState('')

  const fetchShows = async (p: number) => {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      const params = new URLSearchParams({
        page: String(p),
        page_size: '20',
      })

      const res = await fetch(`/api/v1/explore/tmdb-hot?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '获取热门剧集失败')
        return
      }

      const data: TmdbHotShowsResponse = await res.json()
      setShows(data.items)
      setTotalPages(data.total_pages)
      setPage(data.page)
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchShows(1)
  }, [])

  // 跳转到 TMDB 详情页
  const openTmdbLink = (tmdbId: number) => {
    window.open(`https://www.themoviedb.org/tv/${tmdbId}`, '_blank')
  }

  return (
    <div>
      {/* 页头 */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">TMDB 热门剧集</h1>
        <p className="text-text-secondary mt-1 text-sm">
          来自 TMDB 的全球热门电视剧推荐
        </p>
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
      ) : shows.length === 0 ? (
        /* 空状态 */
        <div className="flex flex-col items-center justify-center py-20 text-text-secondary">
          <svg className="w-16 h-16 mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
          <p className="text-lg font-medium">暂无热门剧集</p>
          <p className="text-sm mt-1">请检查 TMDB API 配置或稍后再试</p>
        </div>
      ) : (
        <>
          {/* 剧集网格 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {shows.map((item) => (
              <div
                key={item.tmdb_id}
                onClick={() => openTmdbLink(item.tmdb_id)}
                className="group cursor-pointer"
              >
                {/* 海报 */}
                <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-bg-hover">
                  {item.poster_url ? (
                    <img
                      src={item.poster_url}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl">
                      📺
                    </div>
                  )}
                  {/* TMDB 标签 */}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-primary-500/80 text-white text-xs">
                    TMDB
                  </span>
                  {/* 评分 */}
                  {item.vote_average > 0 && (
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-xs flex items-center gap-0.5">
                      ⭐ {item.vote_average.toFixed(1)}
                    </span>
                  )}
                </div>
                {/* 标题 */}
                <h3 className="mt-2 text-sm font-medium text-text-primary truncate group-hover:text-primary-500 transition-colors">
                  {item.title}
                </h3>
                {item.first_air_date && (
                  <p className="text-xs text-text-secondary mt-0.5">
                    {new Date(item.first_air_date).getFullYear()}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* 分页 */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <button
                onClick={() => fetchShows(page - 1)}
                disabled={page <= 1}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-bg-surface border border-border-color text-text-secondary disabled:opacity-50 disabled:cursor-not-allowed hover:text-text-primary transition-colors"
              >
                上一页
              </button>
              <span className="text-sm text-text-secondary">
                {page} / {totalPages}
              </span>
              <button
                onClick={() => fetchShows(page + 1)}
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
