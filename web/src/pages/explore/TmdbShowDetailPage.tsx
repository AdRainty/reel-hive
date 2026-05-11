import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import JackettSearchDialog from '../../components/JackettSearchDialog'

interface TmdbShowDetail {
  tmdb_id: number
  title: string
  original_name: string
  overview: string
  tagline: string
  poster_url: string
  backdrop_url: string
  first_air_date: string
  last_air_date: string
  status: string
  vote_average: number
  vote_count: number
  seasons: number
  episodes: number
  genres: string[]
  cast: string[]
  networks: string[]
  homepage: string
}

const statusLabels: Record<string, string> = {
  'Returning Series': '连载中',
  'Ended': '已完结',
  'Canceled': '已取消',
  'In Production': '制作中',
}

export default function TmdbShowDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [show, setShow] = useState<TmdbShowDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [jackettOpen, setJackettOpen] = useState(false)

  useEffect(() => {
    const fetchDetail = async () => {
      setLoading(true)
      setError('')
      try {
        const token = localStorage.getItem('token')
        const res = await fetch(`/api/v1/explore/tmdb-hot/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (!res.ok) {
          const data = await res.json()
          setError(data.error || '获取剧集详情失败')
          return
        }

        const data: TmdbShowDetail = await res.json()
        setShow(data)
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

  if (error || !show) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-lg text-text-secondary">{error || '剧集不存在'}</p>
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
      {show.backdrop_url && (
        <div className="relative -mx-6 -mt-6 mb-8 h-72 overflow-hidden rounded-b-2xl">
          <img
            src={show.backdrop_url}
            alt=""
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-bg-base via-bg-base/60 to-transparent" />
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-8">
        {/* 海报 */}
        <div className="flex-shrink-0 w-48 md:w-56 -mt-24 relative z-10">
          <div className="aspect-[2/3] rounded-xl overflow-hidden bg-bg-hover shadow-xl ring-2 ring-border-color">
            {show.poster_url ? (
              <img
                src={show.poster_url}
                alt={show.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-6xl">
                📺
              </div>
            )}
          </div>
        </div>

        {/* 信息区 */}
        <div className="flex-1 min-w-0">
          {/* 标题 */}
          <h1 className="text-3xl font-bold text-text-primary">{show.title}</h1>
          {show.original_name !== show.title && (
            <p className="text-text-secondary mt-1">{show.original_name}</p>
          )}

          {/* Tagline */}
          {show.tagline && (
            <p className="text-text-secondary italic mt-2 text-sm">"{show.tagline}"</p>
          )}

          {/* 状态 + 评分 */}
          <div className="flex flex-wrap items-center gap-3 mt-4 text-sm">
            <span className="px-2.5 py-1 rounded-lg bg-primary-500/10 text-primary-500 font-medium">
              {statusLabels[show.status] || show.status}
            </span>
            {show.vote_average > 0 && (
              <span className="flex items-center gap-1 text-text-secondary">
                ⭐ {show.vote_average.toFixed(1)}
                <span className="text-text-secondary/60">({show.vote_count} 票)</span>
              </span>
            )}
          </div>

          {/* 剧集信息 */}
          <div className="flex flex-wrap gap-4 mt-4 text-sm text-text-secondary">
            {show.first_air_date && (
              <span>📅 首播：{show.first_air_date}</span>
            )}
            {show.last_air_date && show.status === 'Ended' && (
              <span>🏁 收官：{show.last_air_date}</span>
            )}
            {show.seasons > 0 && <span>📂 {show.seasons} 季</span>}
            {show.episodes > 0 && <span>🎬 {show.episodes} 集</span>}
          </div>

          {/* 分类标签 */}
          {show.genres.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {show.genres.map((genre) => (
                <span
                  key={genre}
                  className="px-2.5 py-1 rounded-lg bg-bg-hover text-text-secondary text-xs"
                >
                  {genre}
                </span>
              ))}
            </div>
          )}

          {/* 外部链接 */}
          <div className="flex gap-3 mt-6">
            <a
              href={`https://www.themoviedb.org/tv/${show.tmdb_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-medium hover:bg-primary-600 transition-colors inline-flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              在 TMDB 查看
            </a>
            <button
              onClick={() => setJackettOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-teal-500 text-white text-sm font-medium hover:bg-teal-600 transition-colors inline-flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
              </svg>
              磁力搜索
            </button>
            {show.homepage && (
              <a
                href={show.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-bg-surface border border-border-color text-text-primary text-sm font-medium hover:bg-bg-hover transition-colors inline-flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10M12 2a15.3 15.3 0 00-4 10 15.3 15.3 0 004 10" />
                </svg>
                官方网站
              </a>
            )}
          </div>
        </div>
      </div>

      {/* 简介 */}
      {show.overview && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-text-primary mb-3">剧情简介</h2>
          <p className="text-text-secondary leading-relaxed max-w-3xl">{show.overview}</p>
        </section>
      )}

      {/* 演员列表 */}
      {show.cast.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-text-primary mb-3">主要演员</h2>
          <div className="flex flex-wrap gap-2">
            {show.cast.map((actor) => (
              <span
                key={actor}
                className="px-3 py-1.5 rounded-lg bg-bg-hover text-text-secondary text-sm"
              >
                {actor}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* 播映网络 */}
      {show.networks.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-text-primary mb-3">播映平台</h2>
          <div className="flex flex-wrap gap-2">
            {show.networks.map((net) => (
              <span
                key={net}
                className="px-3 py-1.5 rounded-lg border border-border-color text-text-secondary text-sm"
              >
                {net}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Jackett 磁力搜索对话框 */}
      <JackettSearchDialog
        open={jackettOpen}
        query={show?.title || ''}
        onClose={() => setJackettOpen(false)}
      />
    </div>
  )
}
