import { useState, useEffect } from 'react'

const mediaTypes = [
  { key: 'movies', label: '电影', icon: '🎬' },
  { key: 'tvshows', label: '剧集', icon: '📺' },
  { key: 'music', label: '音乐', icon: '🎵' },
  { key: 'photos', label: '照片', icon: '📷' },
]

export default function AdminLibraryPage() {
  const [paths, setPaths] = useState<Record<string, string[]>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [newPath, setNewPath] = useState('')
  const [selectedType, setSelectedType] = useState('movies')

  const fetchPaths = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/library/paths', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data = await res.json()
      setPaths(data)
    } catch {
      // 静默失败
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPaths()
  }, [])

  const handleAdd = async () => {
    if (!newPath.trim()) {
      setError('请输入路径')
      return
    }
    setError('')
    setSuccess('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/library/paths/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ type: selectedType, path: newPath }),
      })
      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '添加失败')
        return
      }
      setSuccess('添加成功')
      setNewPath('')
      fetchPaths()
    } catch {
      setError('网络错误')
    }
  }

  const handleRemove = async (type: string, path: string) => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/library/paths/remove', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ type, path }),
      })
      if (res.ok) fetchPaths()
    } catch {
      // 静默失败
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-text-primary mb-6">媒体库管理</h1>

      {/* 添加目录 */}
      <div className="bg-bg-surface rounded-2xl border border-border-color p-6 mb-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">添加媒体目录</h2>
        <div className="flex gap-3 flex-wrap">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          >
            {mediaTypes.map((t) => (
              <option key={t.key} value={t.key}>{t.icon} {t.label}</option>
            ))}
          </select>
          <input
            type="text"
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="输入文件夹路径"
            className="flex-1 px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 min-w-[200px]"
          />
          <button
            onClick={handleAdd}
            className="px-6 py-2.5 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 transition-colors"
          >
            添加
          </button>
        </div>
      </div>

      {/* 状态提示 */}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">{error}</div>
      )}
      {success && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-green-500/10 text-green-500 text-sm">{success}</div>
      )}

      {/* 已配置的目录 */}
      {loading ? (
        <div className="animate-pulse space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-14 bg-bg-hover rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {mediaTypes.map((type) => {
            const typePaths = paths[type.key] || []
            return (
              <div key={type.key} className="bg-bg-surface rounded-2xl border border-border-color p-6">
                <h3 className="text-base font-semibold text-text-primary mb-3">
                  {type.icon} {type.label}
                </h3>
                {typePaths.length === 0 ? (
                  <p className="text-sm text-text-secondary py-2">未配置目录</p>
                ) : (
                  <div className="space-y-2">
                    {typePaths.map((p) => (
                      <div
                        key={p}
                        className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-bg-base border border-border-color"
                      >
                        <span className="text-sm font-mono text-text-primary truncate flex-1">{p}</span>
                        <button
                          onClick={() => handleRemove(type.key, p)}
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
          })}
        </div>
      )}
    </div>
  )
}
