import { useState, useEffect, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import JackettSearchDialog from '../../components/JackettSearchDialog'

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

interface TmdbGenre {
  id: number
  name: string
}

// 地区/语言选项
const languageOptions = [
  { label: '不限', value: '' },
  { label: '中国大陆', value: 'zh' },
  { label: '韩国', value: 'ko' },
  { label: '日本', value: 'ja' },
  { label: '美国', value: 'en' },
  { label: '泰国', value: 'th' },
  { label: '印度', value: 'hi' },
  { label: '法国', value: 'fr' },
  { label: '德国', value: 'de' },
  { label: '西班牙', value: 'es' },
]

// 年份选项
const currentYear = new Date().getFullYear()
const yearOptions = Array.from({ length: 30 }, (_, i) => ({
  label: String(currentYear - i),
  value: String(currentYear - i),
}))

export default function TmdbHotPage() {
  const [shows, setShows] = useState<TmdbHotShow[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalResults, setTotalResults] = useState(0)
  const [error, setError] = useState('')

  // 搜索和筛选状态
  const [searchQuery, setSearchQuery] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [genres, setGenres] = useState<TmdbGenre[]>([])
  const [genreID, setGenreID] = useState('')
  const [year, setYear] = useState('')
  const [language, setLanguage] = useState('')

  // Jackett 搜索对话框状态
  const [jackettOpen, setJackettOpen] = useState(false)
  const [jackettQuery, setJackettQuery] = useState('')

  // 是否有筛选条件（搜索或筛选项）
  const hasFilters = searchQuery !== '' || genreID !== '' || year !== '' || language !== ''

  // 加载分类列表
  useEffect(() => {
    const fetchGenres = async () => {
      try {
        const token = localStorage.getItem('token')
        const res = await fetch('/api/v1/explore/tmdb-genres', {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok) {
          const data = await res.json()
          setGenres(data.items || [])
        }
      } catch {
        // 静默失败，分类列表为可选
      }
    }
    fetchGenres()
  }, [])

  const fetchShows = async (p: number) => {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      const params = new URLSearchParams({
        page: String(p),
        page_size: '20',
      })

      // 有筛选条件时使用 discover 接口，否则用热门接口
      const endpoint = hasFilters
        ? '/api/v1/explore/tmdb-discover'
        : '/api/v1/explore/tmdb-hot'

      if (hasFilters) {
        if (searchQuery) params.set('query', searchQuery)
        if (genreID) params.set('genre_id', genreID)
        if (year) params.set('year', year)
        if (language) params.set('language', language)
      }

      const res = await fetch(`${endpoint}?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '获取剧集失败')
        return
      }

      const data: TmdbHotShowsResponse = await res.json()
      setShows(data.items)
      setTotalPages(data.total_pages)
      setTotalResults(data.total)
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

  // 搜索提交
  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    setSearchQuery(searchInput)
    setTimeout(() => fetchShows(1), 0)
  }

  // 筛选条件变化时重新加载
  useEffect(() => {
    if (searchQuery !== '' || genreID !== '' || year !== '' || language !== '') {
      fetchShows(1)
    }
  }, [searchQuery, genreID, year, language])

  // 清除所有筛选
  const clearFilters = () => {
    setSearchQuery('')
    setSearchInput('')
    setGenreID('')
    setYear('')
    setLanguage('')
    setTimeout(() => fetchShows(1), 0)
  }

  return (
    <div>
      {/* 页头：标题 + 搜索栏 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {hasFilters ? '搜索剧集' : 'TMDB 热门剧集'}
          </h1>
          <p className="text-text-secondary mt-1 text-sm">
            {hasFilters
              ? `找到 ${totalResults} 个结果`
              : '来自 TMDB 的全球热门电视剧推荐'}
          </p>
        </div>
        {/* 搜索框 */}
        <form onSubmit={handleSearch} className="flex-shrink-0">
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-64 pl-9 pr-4 py-2 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
              placeholder="搜索剧集名称..."
            />
          </div>
        </form>
      </div>

      {/* 筛选栏 */}
      <div className="flex flex-wrap items-center gap-3 mb-6 pb-4 border-b border-border-color">
        {/* 类型筛选 */}
        <select
          value={genreID}
          onChange={(e) => setGenreID(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500"
        >
          <option value="">全部类型</option>
          {genres.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>

        {/* 年份筛选 */}
        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500"
        >
          <option value="">全部年份</option>
          {yearOptions.map((y) => (
            <option key={y.value} value={y.value}>
              {y.label}
            </option>
          ))}
        </select>

        {/* 地区筛选 */}
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500"
        >
          {languageOptions.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>

        {/* 清除筛选 */}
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
            <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <p className="text-lg font-medium">
            {hasFilters ? '没有找到匹配的剧集' : '暂无热门剧集'}
          </p>
          <p className="text-sm mt-1">
            {hasFilters ? '请尝试其他筛选条件' : '请检查 TMDB API 配置或稍后再试'}
          </p>
        </div>
      ) : (
        <>
          {/* 剧集网格 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {shows.map((item) => (
              <Link
                key={item.tmdb_id}
                to={`/explore/tmdb-hot/${item.tmdb_id}`}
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
                  {/* 磁力搜索按钮 */}
                  <button
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setJackettQuery(item.title)
                      setJackettOpen(true)
                    }}
                    className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-md bg-primary-500/80 text-white text-xs flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-primary-600"
                    title="搜索磁力链接"
                  >
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                    </svg>
                    磁力
                  </button>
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
              </Link>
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

      {/* Jackett 磁力搜索对话框 */}
      <JackettSearchDialog
        open={jackettOpen}
        query={jackettQuery}
        onClose={() => setJackettOpen(false)}
      />
    </div>
  )
}
