import { useState, useEffect } from 'react'

interface Collection {
  id: number
  title: string
  type: string
  overview: string
  poster_path: string
  tmdb_id: number
  created_at: string
}

interface CollectionItem {
  id: number
  collection_id: number
  media_id: number
  sort_order: number
  season_number: number
  episode_number: number
  media_title: string
  media_type: string
  media_poster: string
  media_rating: number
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
}

const typeBadgeColors: Record<string, string> = {
  movie_collection: 'bg-blue-500/10 text-blue-500',
  series: 'bg-purple-500/10 text-purple-500',
}

export default function AdminCollectionsPage() {
  const [collections, setCollections] = useState<Collection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // 创建/编辑对话框
  const [showDialog, setShowDialog] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formType, setFormType] = useState('movie_collection')
  const [formOverview, setFormOverview] = useState('')

  // 管理项目（添加/移除媒体）
  const [managingId, setManagingId] = useState<number | null>(null)
  const [items, setItems] = useState<CollectionItem[]>([])
  const [itemsLoading, setItemsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<MediaResult[]>([])
  const [searching, setSearching] = useState(false)

  const token = () => localStorage.getItem('token') || ''
  const headers = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token()}`,
  })

  const fetchCollections = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/v1/collections', { headers: headers() })
      if (!res.ok) return
      const data = await res.json()
      setCollections(data.items || [])
    } catch {
      // 静默失败
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchCollections() }, [])

  // 当选中管理合集时，加载其项目列表
  useEffect(() => {
    if (managingId === null) return
    fetchItems(managingId)
  }, [managingId])

  const fetchItems = async (collectionId: number) => {
    setItemsLoading(true)
    try {
      const res = await fetch(`/api/v1/collections/${collectionId}`, { headers: headers() })
      if (!res.ok) return
      const data = await res.json()
      setItems(data.items || [])
    } catch {
      // 静默失败
    } finally {
      setItemsLoading(false)
    }
  }

  const openCreateDialog = () => {
    setEditingId(null)
    setFormTitle('')
    setFormType('movie_collection')
    setFormOverview('')
    setShowDialog(true)
  }

  const openEditDialog = (col: Collection) => {
    setEditingId(col.id)
    setFormTitle(col.title)
    setFormType(col.type)
    setFormOverview(col.overview || '')
    setShowDialog(true)
  }

  const handleSave = async () => {
    if (!formTitle.trim()) {
      setError('请输入合集名称')
      return
    }
    setError('')
    setSuccess('')

    try {
      if (editingId) {
        // 更新
        const res = await fetch(`/api/v1/collections/${editingId}`, {
          method: 'PUT',
          headers: headers(),
          body: JSON.stringify({ title: formTitle, overview: formOverview }),
        })
        if (!res.ok) {
          const data = await res.json()
          setError(data.error || '更新失败')
          return
        }
        setSuccess('更新成功')
      } else {
        // 创建
        const res = await fetch('/api/v1/collections', {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({ title: formTitle, type: formType, overview: formOverview }),
        })
        if (!res.ok) {
          const data = await res.json()
          setError(data.error || '创建失败')
          return
        }
        setSuccess('创建成功')
      }
      setShowDialog(false)
      fetchCollections()
    } catch {
      setError('网络错误')
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除此合集吗？')) return
    try {
      const res = await fetch(`/api/v1/collections/${id}`, {
        method: 'DELETE',
        headers: headers(),
      })
      if (res.ok) {
        setSuccess('删除成功')
        fetchCollections()
      } else {
        const data = await res.json()
        setError(data.error || '删除失败')
      }
    } catch {
      setError('网络错误')
    }
  }

  // 搜索媒体
  const handleSearch = async () => {
    if (!searchQuery.trim()) return
    setSearching(true)
    try {
      const res = await fetch(`/api/v1/collections/search-media?q=${encodeURIComponent(searchQuery)}`, {
        headers: headers(),
      })
      if (!res.ok) return
      const data = await res.json()
      setSearchResults(data.items || [])
    } catch {
      // 静默失败
    } finally {
      setSearching(false)
    }
  }

  // 添加媒体到合集
  const handleAddItem = async (media: MediaResult) => {
    if (managingId === null) return
    try {
      const body: Record<string, unknown> = { media_id: media.id }
      const col = collections.find((c) => c.id === managingId)
      if (col?.type === 'series') {
        body.season_number = 1
        body.episode_number = 1
      }
      const res = await fetch(`/api/v1/collections/${managingId}/items`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(body),
      })
      if (res.ok) {
        setSuccess('添加成功')
        fetchItems(managingId)
      } else {
        const data = await res.json()
        setError(data.error || '添加失败')
      }
    } catch {
      setError('网络错误')
    }
  }

  // 从合集移除媒体
  const handleRemoveItem = async (itemId: number) => {
    if (managingId === null) return
    if (!confirm('确定要移除此媒体吗？')) return
    try {
      const res = await fetch(`/api/v1/collections/${managingId}/items/${itemId}`, {
        method: 'DELETE',
        headers: headers(),
      })
      if (res.ok) {
        setSuccess('移除成功')
        fetchItems(managingId)
      }
    } catch {
      setError('网络错误')
    }
  }

  // 更新项目季节/集数
  const handleUpdateItemSeason = async (itemId: number, season: number, episode: number) => {
    if (managingId === null) return
    try {
      const updatedItems = items.map((item) => {
        if (item.id === itemId) {
          return { ...item, season_number: season, episode_number: episode }
        }
        return item
      })
      setItems(updatedItems)
    } catch {
      // 静默失败
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-text-primary">合集管理</h1>
        <button
          onClick={openCreateDialog}
          className="px-4 py-2 rounded-xl bg-primary-500 text-white text-sm font-medium hover:bg-primary-600 transition-colors"
        >
          创建合集
        </button>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">{error}</div>
      )}
      {success && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-green-500/10 text-green-500 text-sm">{success}</div>
      )}

      {loading ? (
        <div className="animate-pulse space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 bg-bg-hover rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="bg-bg-surface rounded-2xl border border-border-color overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border-color text-text-secondary">
                <th className="text-left px-6 py-3 font-medium">名称</th>
                <th className="text-left px-6 py-3 font-medium">类型</th>
                <th className="text-left px-6 py-3 font-medium">描述</th>
                <th className="text-left px-6 py-3 font-medium">创建时间</th>
                <th className="text-right px-6 py-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {collections.map((col) => (
                <tr key={col.id} className="border-b border-border-color last:border-0">
                  <td className="px-6 py-4 font-medium text-text-primary">{col.title}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-lg text-xs font-medium ${typeBadgeColors[col.type] || 'bg-gray-500/10 text-gray-500'}`}>
                      {typeLabels[col.type] || col.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-text-secondary max-w-[300px] truncate">
                    {col.overview || '-'}
                  </td>
                  <td className="px-6 py-4 text-text-secondary">
                    {new Date(col.created_at).toLocaleDateString('zh-CN')}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setManagingId(managingId === col.id ? null : col.id)}
                        className="text-primary-500 hover:text-primary-600 text-sm"
                      >
                        {managingId === col.id ? '收起' : '管理媒体'}
                      </button>
                      <button
                        onClick={() => openEditDialog(col)}
                        className="text-text-secondary hover:text-text-primary text-sm"
                      >
                        编辑
                      </button>
                      <button
                        onClick={() => handleDelete(col.id)}
                        className="text-red-500 hover:text-red-600 text-sm"
                      >
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {collections.length === 0 && (
            <div className="py-12 text-center text-text-secondary">暂无合集，点击右上角创建</div>
          )}
        </div>
      )}

      {/* 项目管理面板（展开在当前列表下方） */}
      {managingId !== null && (() => {
        const col = collections.find((c) => c.id === managingId)
        if (!col) return null
        return (
          <div className="mt-6 bg-bg-surface rounded-2xl border border-border-color p-6">
            <h2 className="text-lg font-semibold text-text-primary mb-4">
              管理媒体 - {col.title}
            </h2>

            {/* 搜索并添加媒体 */}
            <div className="flex gap-3 mb-4">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="搜索媒体名称..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50"
              />
              <button
                onClick={handleSearch}
                disabled={searching}
                className="px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-medium hover:bg-primary-600 disabled:opacity-50 transition-colors"
              >
                {searching ? '搜索中...' : '搜索'}
              </button>
            </div>

            {/* 搜索结果 */}
            {searchResults.length > 0 && (
              <div className="mb-4 space-y-2 max-h-60 overflow-y-auto">
                {searchResults.map((media) => (
                  <div
                    key={media.id}
                    className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-bg-base border border-border-color"
                  >
                    <div className="flex items-center gap-3">
                      {media.poster_path && (
                        <img src={media.poster_path} alt="" className="w-8 h-12 rounded object-cover" />
                      )}
                      <div>
                        <span className="text-sm text-text-primary">{media.title}</span>
                        <span className="ml-2 px-1.5 py-0.5 rounded text-xs bg-bg-hover text-text-secondary">
                          {media.type}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleAddItem(media)}
                      className="text-sm text-primary-500 hover:text-primary-600"
                    >
                      添加
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* 已添加的媒体列表 */}
            <h3 className="text-sm font-medium text-text-secondary mb-2">已添加的媒体</h3>
            {itemsLoading ? (
              <div className="animate-pulse space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 bg-bg-hover rounded-xl" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <p className="text-sm text-text-secondary py-4">暂无媒体，使用上方搜索添加</p>
            ) : (
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-bg-base border border-border-color"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span className="text-xs text-text-secondary w-6">{idx + 1}</span>
                      {item.media_poster && (
                        <img src={item.media_poster} alt="" className="w-8 h-12 rounded object-cover flex-shrink-0" />
                      )}
                      <div className="min-w-0">
                        <span className="text-sm text-text-primary truncate block">{item.media_title}</span>
                        <span className="text-xs text-text-secondary">{item.media_type} · {item.media_rating.toFixed(1)}分</span>
                      </div>
                    </div>
                    {col.type === 'series' && (
                      <div className="flex items-center gap-2 mx-3">
                        <span className="text-xs text-text-secondary">S</span>
                        <input
                          type="number"
                          min={0}
                          value={item.season_number}
                          onChange={(e) => handleUpdateItemSeason(item.id, parseInt(e.target.value) || 0, item.episode_number)}
                          className="w-14 px-2 py-1 rounded-lg border border-border-color bg-bg-hover text-text-primary text-xs text-center"
                        />
                        <span className="text-xs text-text-secondary">E</span>
                        <input
                          type="number"
                          min={0}
                          value={item.episode_number}
                          onChange={(e) => handleUpdateItemSeason(item.id, item.season_number, parseInt(e.target.value) || 0)}
                          className="w-14 px-2 py-1 rounded-lg border border-border-color bg-bg-hover text-text-primary text-xs text-center"
                        />
                      </div>
                    )}
                    <button
                      onClick={() => handleRemoveItem(item.id)}
                      className="ml-3 text-sm text-red-500 hover:text-red-600 flex-shrink-0"
                    >
                      移除
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })()}

      {/* 创建/编辑对话框 */}
      {showDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowDialog(false)}>
          <div
            className="bg-bg-surface rounded-2xl border border-border-color p-6 w-full max-w-md mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold text-text-primary mb-4">
              {editingId ? '编辑合集' : '创建合集'}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-text-secondary mb-1">名称</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  placeholder="输入合集名称"
                />
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">类型</label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value)}
                  disabled={editingId !== null}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 disabled:opacity-50"
                >
                  <option value="movie_collection">电影合集 (movie_collection)</option>
                  <option value="series">剧集系列 (series)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-text-secondary mb-1">描述</label>
                <textarea
                  value={formOverview}
                  onChange={(e) => setFormOverview(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
                  placeholder="输入合集描述（可选）"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowDialog(false)}
                className="px-4 py-2 rounded-xl border border-border-color text-text-secondary hover:text-text-primary transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 transition-colors"
              >
                {editingId ? '保存' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
