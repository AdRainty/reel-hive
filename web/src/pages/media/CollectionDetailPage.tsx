import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

interface Collection {
  id: number
  title: string
  type: string
  overview: string
  poster_path: string
  backdrop_path: string
  tmdb_id: number
  created_at: string
}

interface CollectionMediaItem {
  id: number
  collection_id: number
  media_id: number
  sort_order: number
  season_number: number
  episode_number: number
  media_title: string
  media_type: string
  media_poster: string
  media_overview: string
  media_duration: number
  media_rating: number
  file_path: string
  created_at: string
}

interface MediaResult {
  id: number
  title: string
  type: string
  poster_path: string
  overview: string
  rating: number
}

const typeLabels: Record<string, string> = {
  movie_collection: '电影合集',
  series: '剧集系列',
  music_collection: '音乐合集',
  photo_collection: '照片合集',
}

const typeBadgeColors: Record<string, string> = {
  movie_collection: 'bg-blue-500/10 text-blue-500',
  series: 'bg-purple-500/10 text-purple-500',
  music_collection: 'bg-green-500/10 text-green-500',
  photo_collection: 'bg-orange-500/10 text-orange-500',
}

export default function CollectionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const [collection, setCollection] = useState<Collection | null>(null)
  const [items, setItems] = useState<CollectionMediaItem[]>([])
  const [loading, setLoading] = useState(true)

  // 消息
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<'success' | 'error'>('success')

  // 编辑对话框
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editOverview, setEditOverview] = useState('')
  const [saving, setSaving] = useState(false)

  // 上传
  const [uploadingImage, setUploadingImage] = useState(false)

  // 搜索添加媒体
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<MediaResult[]>([])
  const [searching, setSearching] = useState(false)
  const [showAddSection, setShowAddSection] = useState(false)

  // TMDB
  const [tmdbRefreshing, setTmdbRefreshing] = useState(false)

  // 解散
  const [showDisbandConfirm, setShowDisbandConfirm] = useState(false)
  const [disbanding, setDisbanding] = useState(false)

  // 从成员媒体中选择海报/背景图
  const [selectedMediaPoster, setSelectedMediaPoster] = useState<string | null>(null)
  const [selectedMediaBackdrop, setSelectedMediaBackdrop] = useState<string | null>(null)

  const token = () => localStorage.getItem('token') || ''

  const fetchDetail = async () => {
    if (!id) return
    setLoading(true)
    try {
      const res = await fetch(`/api/v1/collections/${id}`, {
        headers: { Authorization: `Bearer ${token()}` },
      })
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      setCollection(data)
      setItems(data.items || [])
    } catch {
      setCollection(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDetail()
  }, [id])

  const showMessage = (msg: string, type: 'success' | 'error') => {
    setMessage(msg)
    setMessageType(type)
    setTimeout(() => setMessage(''), 4000)
  }

  // 保存编辑
  const handleEditSave = async () => {
    if (!editTitle.trim() || !id) return
    setSaving(true)
    try {
      const body: Record<string, string> = { title: editTitle.trim(), overview: editOverview.trim() }
      if (selectedMediaPoster) body.poster_path = selectedMediaPoster
      if (selectedMediaBackdrop) body.backdrop_path = selectedMediaBackdrop
      const res = await fetch(`/api/v1/collections/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify(body),
      })
      if (res.ok) {
        const updated = await res.json()
        setCollection(updated)
        setShowEditDialog(false)
        setSelectedMediaPoster(null)
        setSelectedMediaBackdrop(null)
        showMessage('合集已更新', 'success')
      } else {
        const data = await res.json()
        showMessage(data.error || '更新失败', 'error')
      }
    } catch {
      showMessage('网络错误', 'error')
    } finally {
      setSaving(false)
    }
  }

  // 上传图片
  const handleImageUpload = async (file: File | undefined, imageType: 'poster' | 'backdrop') => {
    if (!file || !id) return
    setUploadingImage(true)
    try {
      const formData = new FormData()
      formData.append('image', file)
      formData.append('type', imageType)
      const res = await fetch(`/api/v1/collections/${id}/upload-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}` },
        body: formData,
      })
      if (res.ok) {
        const data = await res.json()
        if (imageType === 'poster') {
          setCollection((prev) => prev ? { ...prev, poster_path: data.url } : null)
        }
        showMessage('图片上传成功', 'success')
      }
    } catch {
      showMessage('上传失败', 'error')
    } finally {
      setUploadingImage(false)
    }
  }

  // 搜索媒体
  const handleSearch = async () => {
    if (!searchQuery.trim()) return
    setSearching(true)
    try {
      const res = await fetch(`/api/v1/collections/search-media?q=${encodeURIComponent(searchQuery)}`, {
        headers: { Authorization: `Bearer ${token()}` },
      })
      if (!res.ok) return
      const data = await res.json()
      setSearchResults(data.items || [])
    } catch { /* silent */ }
    finally { setSearching(false) }
  }

  // 添加媒体到合集
  const handleAddItem = async (media: MediaResult) => {
    if (!id) return
    try {
      const res = await fetch(`/api/v1/collections/${id}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ media_id: media.id }),
      })
      if (res.ok) {
        showMessage('添加成功', 'success')
        fetchDetail()
        setSearchResults((prev) => prev.filter((m) => m.id !== media.id))
      } else {
        const data = await res.json()
        showMessage(data.error || '添加失败', 'error')
      }
    } catch {
      showMessage('网络错误', 'error')
    }
  }

  // 从合集移除媒体
  const handleRemoveItem = async (itemId: number) => {
    if (!id) return
    try {
      const res = await fetch(`/api/v1/collections/${id}/items/${itemId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token()}` },
      })
      if (res.ok) {
        showMessage('已移除', 'success')
        fetchDetail()
      }
    } catch {
      showMessage('移除失败', 'error')
    }
  }

  // TMDB 匹配
  const handleRefreshTMDB = async () => {
    if (!id) return
    setTmdbRefreshing(true)
    setMessage('')
    try {
      const res = await fetch(`/api/v1/collections/${id}/refresh-tmdb`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}` },
      })
      if (res.ok) {
        showMessage('TMDB 元数据已推送到所有媒体项', 'success')
        fetchDetail()
      } else {
        const data = await res.json()
        showMessage(data.error || 'TMDB 匹配失败', 'error')
      }
    } catch {
      showMessage('网络错误', 'error')
    } finally {
      setTmdbRefreshing(false)
    }
  }

  // 解散合集
  const handleDisband = async () => {
    if (!id) return
    setDisbanding(true)
    try {
      const res = await fetch(`/api/v1/collections/${id}/disband`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}` },
      })
      if (res.ok) {
        navigate(isSeries ? '/shows' : '/movies')
      }
    } catch {
      showMessage('解散失败', 'error')
    } finally {
      setDisbanding(false)
    }
  }

  // 获取合集媒体类型对应的路由前缀
  const getTypeRoute = (): string => {
    if (!collection) return '/'
    switch (collection.type) {
      case 'movie_collection': return '/movies'
      case 'series': return '/shows'
      case 'music_collection': return '/music'
      case 'photo_collection': return '/photos'
      default: return '/'
    }
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-64 bg-bg-hover rounded-xl" />
        <div className="h-4 w-96 bg-bg-hover rounded-xl" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 mt-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] bg-bg-hover rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  if (!collection) {
    return (
      <div className="py-12 text-center">
        <p className="text-text-secondary text-lg mb-4">合集不存在或已被删除</p>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 rounded-xl bg-primary-500 text-white text-sm hover:bg-primary-600 transition-colors"
        >
          返回首页
        </button>
      </div>
    )
  }

  const isSeries = collection.type === 'series'
  const badgeColor = typeBadgeColors[collection.type] || 'bg-gray-500/10 text-gray-500'
  const canTMDB = isSeries || collection.type === 'movie_collection'

  // 对于剧集系列，按季分组
  const seasonGroups = isSeries
    ? items.reduce<Record<number, CollectionMediaItem[]>>((acc, item) => {
        const s = item.season_number || 0
        if (!acc[s]) acc[s] = []
        acc[s].push(item)
        return acc
      }, {})
    : null

  // 渲染页头 + 合集信息
  const renderHeader = () => (
    <div className="flex gap-6 mb-8">
      {collection.poster_path ? (
        <img
          src={collection.poster_path}
          alt={collection.title}
          className="w-40 h-60 rounded-2xl object-cover flex-shrink-0 shadow-lg"
        />
      ) : (
        <div className="w-40 h-60 rounded-2xl bg-bg-hover flex items-center justify-center text-4xl flex-shrink-0">
          📁
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3 mb-2 flex-wrap">
          <h1 className="text-2xl font-bold text-text-primary">{collection.title}</h1>
          <span className={`px-2 py-1 rounded-lg text-xs font-medium ${badgeColor}`}>
            {typeLabels[collection.type] || collection.type}
          </span>
          {collection.tmdb_id > 0 && (
            <span className="px-2 py-1 rounded-lg text-xs font-medium bg-primary-500/10 text-primary-500">
              TMDB
            </span>
          )}
        </div>
        {collection.overview && (
          <p className="text-text-secondary text-sm leading-relaxed">{collection.overview}</p>
        )}
      </div>
    </div>
  )

  // 渲染管理栏
  const renderAdminToolbar = () => {
    if (!isAdmin) return null
    return (
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => {
            setEditTitle(collection.title)
            setEditOverview(collection.overview || '')
            setSelectedMediaPoster(null)
            setSelectedMediaBackdrop(null)
            setShowEditDialog(true)
          }}
          className="px-4 py-2 rounded-xl border border-border-color bg-bg-base text-text-secondary text-sm hover:text-primary-500 hover:border-primary-500 transition-colors"
        >
          编辑合集
        </button>
        {canTMDB && (
          <button
            onClick={handleRefreshTMDB}
            disabled={tmdbRefreshing}
            className="px-4 py-2 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-500 text-sm hover:bg-blue-500/20 disabled:opacity-50 transition-colors"
          >
            {tmdbRefreshing ? 'TMDB匹配中...' : 'TMDB匹配'}
          </button>
        )}
        <button
          onClick={() => setShowDisbandConfirm(true)}
          className="px-4 py-2 rounded-xl border border-red-500/30 bg-red-500/10 text-red-500 text-sm hover:bg-red-500/20 transition-colors"
        >
          解散合集
        </button>
      </div>
    )
  }

  // 渲染添加媒体区域
  const renderAddMedia = () => (
    <div className="mt-8 border-t border-border-color pt-6">
      <button
        onClick={() => setShowAddSection(!showAddSection)}
        className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors text-sm font-medium"
      >
        <svg className={`w-4 h-4 transition-transform ${showAddSection ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M9 5l7 7-7 7" />
        </svg>
        {showAddSection ? '收起添加面板' : '向合集添加媒体'}
      </button>

      {showAddSection && (
        <div className="mt-4">
          <div className="flex gap-3 mb-4">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="搜索媒体名称..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 text-sm"
            />
            <button
              onClick={handleSearch}
              disabled={searching}
              className="px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-medium hover:bg-primary-600 disabled:opacity-50 transition-colors"
            >
              {searching ? '搜索中...' : '搜索'}
            </button>
          </div>

          {searchResults.length > 0 && (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {searchResults.map((media) => (
                <div
                  key={media.id}
                  className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-bg-base border border-border-color"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {media.poster_path && (
                      <img src={media.poster_path} alt="" className="w-8 h-12 rounded object-cover flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <span className="text-sm text-text-primary truncate block">{media.title}</span>
                      <span className="text-xs text-text-secondary">{media.type} · {media.rating.toFixed(1)}分</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleAddItem(media)}
                    className="ml-3 text-sm text-primary-500 hover:text-primary-600 flex-shrink-0"
                  >
                    添加
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )

  // 渲染剧集系列视图
  const renderSeriesView = () => {
    if (!seasonGroups) return null
    const seasons = Object.keys(seasonGroups).map(Number).sort((a, b) => a - b)

    return (
      <div className="space-y-6">
        {seasons.map((season) => (
          <div key={season}>
            <h2 className="text-lg font-semibold text-text-primary mb-3">
              第 {season} 季
              <span className="ml-2 text-sm text-text-secondary font-normal">
                ({seasonGroups[season].length} 集)
              </span>
            </h2>
            <div className="space-y-2">
              {seasonGroups[season]
                .sort((a, b) => a.episode_number - b.episode_number)
                .map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-4 px-4 py-3 rounded-xl bg-bg-surface border border-border-color hover:border-primary-500/30 transition-colors group"
                  >
                    <div
                      onClick={() => navigate(`/media/${item.media_id}/play`)}
                      className="flex items-center gap-4 flex-1 min-w-0 cursor-pointer"
                    >
                      <span className="text-sm font-mono text-text-secondary w-16 flex-shrink-0">
                        E{item.episode_number || '?'}
                      </span>
                      {item.media_poster && (
                        <img src={item.media_poster} alt="" className="w-10 h-14 rounded-lg object-cover flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <span className="text-sm text-text-primary group-hover:text-primary-500 transition-colors">
                          {item.media_title}
                        </span>
                        {(item.media_rating > 0 || item.media_duration > 0) && (
                          <div className="flex items-center gap-3 mt-0.5">
                            {item.media_rating > 0 && (
                              <span className="text-xs text-yellow-500">★ {item.media_rating.toFixed(1)}</span>
                            )}
                            {item.media_duration > 0 && (
                              <span className="text-xs text-text-secondary">{Math.floor(item.media_duration / 60)}分钟</span>
                            )}
                          </div>
                        )}
                      </div>
                      <svg className="w-5 h-5 text-text-secondary group-hover:text-primary-500 transition-colors flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                        <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    {isAdmin && (
                      <button
                        onClick={() => handleRemoveItem(item.id)}
                        className="text-red-500 hover:text-red-600 text-sm flex-shrink-0"
                        title="移除"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
            </div>
          </div>
        ))}
        {seasons.length === 0 && (
          <div className="py-12 text-center text-text-secondary">暂无剧集</div>
        )}
      </div>
    )
  }

  // 渲染电影/音乐/照片合集网格视图
  const renderMovieCollectionView = () => (
    <>
      {items.length === 0 ? (
        <div className="py-12 text-center text-text-secondary">暂无内容</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {items.map((item, idx) => (
            <div key={item.id} className="group relative">
              <div
                onClick={() => navigate(`/media/${item.media_id}`)}
                className="bg-bg-surface rounded-2xl border border-border-color overflow-hidden hover:border-primary-500/30 cursor-pointer transition-all"
              >
                <div className="aspect-[2/3] bg-bg-hover relative overflow-hidden">
                  {item.media_poster ? (
                    <img
                      src={item.media_poster}
                      alt={item.media_title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-text-secondary">
                      <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                        <path d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
                      </svg>
                    </div>
                  )}
                  <div className="absolute top-2 left-2 w-6 h-6 rounded-lg bg-black/60 text-white text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </div>
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                    <svg className="w-12 h-12 text-white opacity-0 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <div className="p-3">
                  <p className="text-sm font-medium text-text-primary truncate group-hover:text-primary-500 transition-colors">
                    {item.media_title}
                  </p>
                  {item.media_rating > 0 && (
                    <p className="text-xs text-yellow-500 mt-1">★ {item.media_rating.toFixed(1)}</p>
                  )}
                </div>
              </div>
              {isAdmin && (
                <button
                  onClick={() => handleRemoveItem(item.id)}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-red-500/80 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 z-10"
                  title="移除"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )

  return (
    <div>
      {/* 消息 */}
      {message && (
        <div className={`mb-4 px-4 py-3 rounded-xl text-sm ${messageType === 'success' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
          {message}
        </div>
      )}

      {renderHeader()}
      {renderAdminToolbar()}

      {isSeries ? renderSeriesView() : renderMovieCollectionView()}

      {/* 添加媒体面板（管理员可见） */}
      {isAdmin && renderAddMedia()}

      {/* 编辑合集对话框 */}
      {showEditDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowEditDialog(false)}>
          <div className="bg-bg-surface rounded-2xl border border-border-color p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-text-primary mb-4">编辑合集</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-text-secondary mb-1">名称</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">描述</label>
                <textarea
                  value={editOverview}
                  onChange={(e) => setEditOverview(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
                />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">海报</label>
                <div className="flex items-center gap-3">
                  {collection.poster_path && (
                    <img src={collection.poster_path} alt="" className="w-16 h-24 rounded-lg object-cover" />
                  )}
                  <label className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-secondary text-sm cursor-pointer hover:text-primary-500 hover:border-primary-500 transition-colors">
                    {uploadingImage ? '上传中...' : '选择文件'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e.target.files?.[0], 'poster')}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">背景图</label>
                <div className="flex items-center gap-3">
                  {collection.backdrop_path && (
                    <img src={collection.backdrop_path} alt="" className="w-24 h-14 rounded-lg object-cover" />
                  )}
                  <label className="px-3 py-2 rounded-xl border border-border-color bg-bg-base text-text-secondary text-sm cursor-pointer hover:text-primary-500 hover:border-primary-500 transition-colors">
                    {uploadingImage ? '上传中...' : '选择文件'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e.target.files?.[0], 'backdrop')}
                    />
                  </label>
                </div>
              </div>

              {/* 从成员媒体选择海报 */}
              {items.filter(i => i.media_poster).length > 0 && (
                <div>
                  <label className="block text-sm text-text-secondary mb-1">从媒体选择海报</label>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {items.filter(i => i.media_poster).slice(0, 12).map((item) => (
                      <img
                        key={item.id}
                        src={item.media_poster}
                        alt={item.media_title}
                        onClick={() => setSelectedMediaPoster(item.media_poster)}
                        className={`w-16 h-24 rounded-lg object-cover cursor-pointer flex-shrink-0 border-2 transition-colors ${
                          selectedMediaPoster === item.media_poster ? 'border-primary-500' : 'border-transparent hover:border-primary-500/30'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* 从成员媒体选择背景图 */}
              {items.filter(i => i.media_poster).length > 0 && (
                <div>
                  <label className="block text-sm text-text-secondary mb-1">从媒体选择背景图</label>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {items.filter(i => i.media_poster).slice(0, 12).map((item) => (
                      <img
                        key={item.id}
                        src={item.media_poster}
                        alt={item.media_title}
                        onClick={() => setSelectedMediaBackdrop(item.media_poster)}
                        className={`w-24 h-14 rounded-lg object-cover cursor-pointer flex-shrink-0 border-2 transition-colors ${
                          selectedMediaBackdrop === item.media_poster ? 'border-primary-500' : 'border-transparent hover:border-primary-500/30'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setShowEditDialog(false)} className="px-4 py-2 rounded-xl border border-border-color text-text-secondary hover:text-text-primary transition-colors">
                取消
              </button>
              <button
                onClick={handleEditSave}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 transition-colors"
              >
                {saving ? '保存中...' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 解散确认对话框 */}
      {showDisbandConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowDisbandConfirm(false)}>
          <div className="bg-bg-surface rounded-2xl border border-border-color p-6 w-full max-w-sm mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-text-primary mb-2">解散合集</h2>
            <p className="text-text-secondary text-sm mb-4">
              确定要解散「{collection.title}」吗？所有 {items.length} 个媒体项将释放回媒体库，此操作不可撤销。
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowDisbandConfirm(false)} className="px-4 py-2 rounded-xl border border-border-color text-text-secondary hover:text-text-primary transition-colors">
                取消
              </button>
              <button
                onClick={handleDisband}
                disabled={disbanding}
                className="px-4 py-2 rounded-xl bg-red-500 text-white font-medium hover:bg-red-600 disabled:opacity-50 transition-colors"
              >
                {disbanding ? '解散中...' : '确认解散'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
