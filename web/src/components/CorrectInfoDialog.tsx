import { useState, type FormEvent } from 'react'

interface TmdbSearchItem {
  tmdb_id: number
  title: string
  overview: string
  poster_url: string
  backdrop_url: string
  first_air_date: string
  vote_average: number
  vote_count: number
}

interface MediaFormData {
  title: string
  type: string
  overview: string
  rating: number
  release_date: string
  poster_path: string
  backdrop_path: string
  genres: string
  cast: string
}

interface Props {
  media: MediaFormData
  mediaId: number
  onClose: () => void
  onSaved: (updated: MediaFormData) => void
}

export default function CorrectInfoDialog({ media, mediaId, onClose, onSaved }: Props) {
  // 模式切换：tmdb / manual
  const [mode, setMode] = useState<'tmdb' | 'manual'>('tmdb')

  // TMDB 模式
  const [tmdbQuery, setTmdbQuery] = useState('')
  const [tmdbResults, setTmdbResults] = useState<TmdbSearchItem[]>([])
  const [tmdbSearching, setTmdbSearching] = useState(false)
  const [tmdbError, setTmdbError] = useState('')

  // 手工修正模式
  const [form, setForm] = useState<MediaFormData>({ ...media })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // TMDB 搜索
  const handleTMDBSearch = async (e: FormEvent) => {
    e.preventDefault()
    if (!tmdbQuery.trim()) return
    setTmdbSearching(true)
    setTmdbError('')
    setTmdbResults([])
    try {
      const token = localStorage.getItem('token')
      const apiPath = media.type === 'movie'
        ? '/api/v1/explore/tmdb-search-movie'
        : '/api/v1/explore/tmdb-search-tv'
      const res = await fetch(`${apiPath}?q=${encodeURIComponent(tmdbQuery)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setTmdbResults(data.items || [])
      } else {
        const data = await res.json()
        setTmdbError(data.error || '搜索失败')
      }
    } catch {
      setTmdbError('网络错误')
    } finally {
      setTmdbSearching(false)
    }
  }

  // 应用 TMDB 匹配结果
  const applyTMDB = async (item: TmdbSearchItem) => {
    setSaving(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/media/${mediaId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: item.title,
          overview: item.overview,
          poster_path: item.poster_url,
          backdrop_path: item.backdrop_url,
          tmdb_id: item.tmdb_id,
          rating: item.vote_average,
          vote_count: item.vote_count,
          release_date: item.first_air_date || null,
          status: 'matched',
        }),
      })
      if (res.ok) {
        const updated = await res.json()
        onSaved(updated)
      } else {
        const data = await res.json()
        setError(data.error || '更新失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setSaving(false)
    }
  }

  // 手工保存
  const handleManualSave = async () => {
    setSaving(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/media/${mediaId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: form.title,
          overview: form.overview,
          rating: form.rating,
          release_date: form.release_date || null,
          genres: form.genres,
          cast: form.cast,
          status: 'matched',
        }),
      })
      if (res.ok) {
        const updated = await res.json()
        onSaved(updated)
      } else {
        const data = await res.json()
        setError(data.error || '保存失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setSaving(false)
    }
  }

  // 上传封面/背景
  const handleImageUpload = async (file: File, imageType: 'poster' | 'backdrop') => {
    const formData = new FormData()
    formData.append('image', file)
    formData.append('type', imageType)

    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/media/${mediaId}/upload-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      })
      if (res.ok) {
        const data = await res.json()
        setForm((prev) => ({
          ...prev,
          [imageType === 'poster' ? 'poster_path' : 'backdrop_path']: data.url,
        }))
      }
    } catch {
      // 静默失败，用户可重试
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-bg-surface rounded-2xl border border-border-color w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-color">
          <h2 className="text-lg font-semibold text-text-primary">修正信息</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-bg-hover flex items-center justify-center text-text-secondary transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 模式切换 */}
        <div className="flex border-b border-border-color">
          <button
            onClick={() => setMode('tmdb')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${
              mode === 'tmdb'
                ? 'text-primary-500 border-b-2 border-primary-500'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            TMDB 匹配
          </button>
          <button
            onClick={() => setMode('manual')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${
              mode === 'manual'
                ? 'text-primary-500 border-b-2 border-primary-500'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            手工修正
          </button>
        </div>

        <div className="p-6">
          {/* 错误提示 */}
          {error && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-red-500/10 text-red-500 text-sm">{error}</div>
          )}

          {mode === 'tmdb' ? (
            <div>
              {/* TMDB 搜索框 */}
              <form onSubmit={handleTMDBSearch} className="relative mb-4">
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary"
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="M21 21l-4.35-4.35" />
                </svg>
                <input
                  type="text"
                  value={tmdbQuery}
                  onChange={(e) => setTmdbQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  placeholder={media.type === 'movie' ? '搜索 TMDB 电影...' : '搜索 TMDB 剧集...'}
                />
              </form>

              {tmdbError && (
                <p className="text-sm text-red-500 mb-4">{tmdbError}</p>
              )}

              {/* 搜索结果 */}
              {tmdbSearching ? (
                <p className="text-sm text-text-secondary text-center py-8">搜索中...</p>
              ) : tmdbResults.length > 0 ? (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {tmdbResults.map((item) => (
                    <button
                      key={item.tmdb_id}
                      onClick={() => applyTMDB(item)}
                      disabled={saving}
                      className="w-full flex items-start gap-3 p-3 rounded-xl border border-border-color hover:border-primary-500 hover:bg-primary-500/5 transition-colors text-left disabled:opacity-50"
                    >
                      <div className="w-12 h-16 rounded-lg bg-bg-hover flex-shrink-0 overflow-hidden">
                        {item.poster_url ? (
                          <img src={item.poster_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-lg">📄</div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-text-primary truncate">{item.title}</div>
                        <div className="text-xs text-text-secondary mt-0.5">
                          {item.first_air_date && `${new Date(item.first_air_date).getFullYear()} · `}
                          {item.vote_average > 0 && `⭐ ${item.vote_average.toFixed(1)}`}
                        </div>
                        {item.overview && (
                          <p className="text-xs text-text-secondary mt-1 line-clamp-2">{item.overview}</p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              ) : tmdbQuery ? (
                <p className="text-sm text-text-secondary text-center py-8">未找到结果</p>
              ) : (
                <p className="text-sm text-text-secondary text-center py-8">
                  输入关键词搜索 TMDB，选择匹配结果应用
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* 类型选择 */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">类型</label>
                <select
                  value={form.type}
                  disabled
                  className="w-full px-3 py-2.5 rounded-xl border border-border-color bg-bg-hover text-text-secondary text-sm cursor-not-allowed"
                >
                  <option value="movie">电影</option>
                  <option value="show">剧集</option>
                </select>
                <p className="text-xs text-text-secondary mt-1">类型不可修改</p>
              </div>

              {/* 标题 */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">标题</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                />
              </div>

              {/* 简介 */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">简介</label>
                <textarea
                  value={form.overview}
                  onChange={(e) => setForm({ ...form, overview: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
                />
              </div>

              {/* 分类 */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">分类</label>
                <input
                  type="text"
                  value={form.genres}
                  onChange={(e) => setForm({ ...form, genres: e.target.value })}
                  placeholder="多个分类用逗号分隔，如：动作,科幻,冒险"
                  className="w-full px-3 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                />
              </div>

              {/* 演员 */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">主要演员</label>
                <input
                  type="text"
                  value={form.cast}
                  onChange={(e) => setForm({ ...form, cast: e.target.value })}
                  placeholder="多个演员用逗号分隔"
                  className="w-full px-3 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                />
              </div>

              {/* 评分 + 发行日期 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1.5">评分</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    value={form.rating}
                    onChange={(e) => setForm({ ...form, rating: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1.5">发行日期</label>
                  <input
                    type="date"
                    value={form.release_date ? form.release_date.substring(0, 10) : ''}
                    onChange={(e) => setForm({ ...form, release_date: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  />
                </div>
              </div>

              {/* 海报上传 */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">海报封面</label>
                <div className="flex items-center gap-3">
                  {form.poster_path && (
                    <img src={form.poster_path} alt="" className="w-16 h-24 rounded-lg object-cover bg-bg-hover" />
                  )}
                  <label className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-secondary text-sm cursor-pointer hover:text-primary-500 hover:border-primary-500 transition-colors">
                    选择文件
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleImageUpload(file, 'poster')
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* 背景图上传 */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">背景图</label>
                <div className="flex items-center gap-3">
                  {form.backdrop_path && (
                    <img src={form.backdrop_path} alt="" className="w-24 h-14 rounded-lg object-cover bg-bg-hover" />
                  )}
                  <label className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-secondary text-sm cursor-pointer hover:text-primary-500 hover:border-primary-500 transition-colors">
                    选择文件
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleImageUpload(file, 'backdrop')
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* 保存按钮 */}
              <button
                onClick={handleManualSave}
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-primary-500 text-white text-sm font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? '保存中...' : '保存修正'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
