import { useState, useEffect } from 'react'
import FolderBrowserDialog from '../../components/FolderBrowserDialog'

const mediaTypes = [
  { key: 'movies', label: '电影', icon: '🎬' },
  { key: 'tvshows', label: '剧集', icon: '📺' },
  { key: 'music', label: '音乐', icon: '🎵' },
  { key: 'photos', label: '照片', icon: '📷' },
]

// 扫描任务接口
interface ScanTask {
  id: number
  path: string
  status: string
  total: number
  processed: number
  error: string
  started_at: string
  finished_at: string | null
}

function getProgress(task: ScanTask): number {
  if (task.total === 0) return 0
  return Math.round((task.processed / task.total) * 100)
}

const statusLabels: Record<string, { text: string; color: string }> = {
  running: { text: '扫描中', color: 'text-blue-500' },
  completed: { text: '已完成', color: 'text-green-500' },
  failed: { text: '失败', color: 'text-red-500' },
}

export default function AdminLibraryPage() {
  const [paths, setPaths] = useState<Record<string, string[]>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [newPath, setNewPath] = useState('')
  const [selectedType, setSelectedType] = useState('movies')

  // 扫描相关状态
  const [scanningType, setScanningType] = useState<string | null>(null)
  const [activeScans, setActiveScans] = useState<Record<string, ScanTask>>({})
  const [scanHistory, setScanHistory] = useState<ScanTask[]>([])
  const [clearingHistory, setClearingHistory] = useState(false)
  const [matchingTMDB, setMatchingTMDB] = useState(false)
  const [matchResult, setMatchResult] = useState<string>('')
  const [showBrowser, setShowBrowser] = useState(false)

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

  const fetchScanTasks = async () => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/scan/tasks', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data: ScanTask[] = await res.json()
      setScanHistory(data)
      // 找出正在运行的任务
      const running: Record<string, ScanTask> = {}
      data.forEach((t) => {
        if (t.status === 'running') {
          // 匹配对应的媒体类型
          for (const mt of mediaTypes) {
            const typePaths = paths[mt.key] || []
            if (typePaths.some((p) => t.path.startsWith(p))) {
              running[mt.key] = t
            }
          }
        }
      })
      setActiveScans(running)
    } catch {
      // 静默失败
    }
  }

  useEffect(() => {
    fetchPaths()
    fetchScanTasks()
  }, [])

  // 定时刷新扫描状态
  useEffect(() => {
    const interval = setInterval(fetchScanTasks, 3000)
    return () => clearInterval(interval)
  }, [paths])

  // 启动扫描
  const handleScan = async (type: string) => {
    const typePaths = paths[type] || []
    if (typePaths.length === 0) {
      setError('请先为该类型添加媒体目录')
      return
    }

    setError('')
    setScanningType(type)

    try {
      const token = localStorage.getItem('token')
      // 扫描该类型所有已配置的目录
      for (const path of typePaths) {
        await fetch('/api/v1/scan', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ path }),
        })
      }
      setSuccess('扫描任务已启动')
      setTimeout(fetchScanTasks, 1000)
    } catch {
      setError('网络错误')
    } finally {
      setScanningType(null)
    }
  }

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

  // 批量匹配 TMDB 元数据
  const handleBatchMatch = async () => {
    if (!confirm('将对所有 pending 状态的媒体进行 TMDB 元数据匹配，确定继续？')) return
    setMatchingTMDB(true)
    setMatchResult('')
    setError('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/media/batch-match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await res.json()
      if (res.ok) {
        setMatchResult(`匹配完成：成功 ${data.matched} 条，失败 ${data.failed} 条`)
        setSuccess(`TMDB 元数据匹配完成，成功 ${data.matched} 条`)
      } else {
        setError(data.error || '匹配失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setMatchingTMDB(false)
    }
  }

  // 清除已完成的扫描历史记录
  const handleClearHistory = async () => {
    if (!confirm('确定要清除所有已完成和失败的扫描历史记录吗？')) return
    setClearingHistory(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/scan/tasks/completed', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      if (res.ok) {
        setSuccess('扫描历史已清除')
        fetchScanTasks()
      } else {
        setError('清除失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setClearingHistory(false)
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
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-text-primary">媒体库管理</h1>
        <button
          onClick={handleBatchMatch}
          disabled={matchingTMDB}
          className="px-4 py-2 rounded-xl bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          title="自动匹配 pending 状态的媒体与 TMDB 数据"
        >
          {matchingTMDB ? '匹配中...' : '📡 批量匹配 TMDB'}
        </button>
      </div>
      {matchResult && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-blue-500/10 text-blue-500 text-sm">{matchResult}</div>
      )}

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
            type="button"
            onClick={() => setShowBrowser(true)}
            className="px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-secondary text-sm hover:text-primary-500 hover:border-primary-500 transition-colors flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M2 6a2 2 0 012-2h5l2 2h9a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
            </svg>
            浏览
          </button>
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

      {/* 媒体类型目录 + 刷新按钮 */}
      {loading ? (
        <div className="animate-pulse space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-14 bg-bg-hover rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-4 mb-8">
          {mediaTypes.map((type) => {
            const typePaths = paths[type.key] || []
            const activeScan = activeScans[type.key]
            const isScanning = !!(scanningType === type.key || activeScan)
            const progress = activeScan ? getProgress(activeScan) : 0

            return (
              <div key={type.key} className="bg-bg-surface rounded-2xl border border-border-color p-6">
                {/* 标题行 + 刷新按钮 */}
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-base font-semibold text-text-primary">
                    {type.icon} {type.label}
                  </h3>
                  <button
                    onClick={() => handleScan(type.key)}
                    disabled={isScanning || typePaths.length === 0}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-bg-base border border-border-color text-text-secondary hover:text-text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    title="刷新目录"
                  >
                    <svg className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    {isScanning ? '扫描中...' : '刷新'}
                  </button>
                </div>

                {/* 扫描进度条 */}
                {isScanning && activeScan && (
                  <div className="mb-3">
                    <div className="w-full h-2 bg-bg-hover rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary-500 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="text-xs text-text-secondary mt-1">
                      {activeScan.processed} / {activeScan.total} 文件 ({progress}%)
                    </p>
                  </div>
                )}

                {/* 目录列表 */}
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

      {/* 扫描历史记录 */}
      <div className="bg-bg-surface rounded-2xl border border-border-color p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-text-primary">扫描历史记录</h2>
          {scanHistory.some((t) => t.status === 'completed' || t.status === 'failed') && (
            <button
              onClick={handleClearHistory}
              disabled={clearingHistory}
              className="px-3 py-1.5 rounded-lg text-sm text-red-500 hover:text-red-600 hover:bg-red-500/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {clearingHistory ? '清除中...' : '清除已完成'}
            </button>
          )}
        </div>
        {scanHistory.length === 0 ? (
          <p className="text-sm text-text-secondary py-4">暂无扫描记录</p>
        ) : (
          <div className="space-y-3">
            {scanHistory.map((task) => {
              const status = statusLabels[task.status] || { text: task.status, color: 'text-text-secondary' }
              const progress = getProgress(task)
              return (
                <div
                  key={task.id}
                  className="p-4 rounded-xl border border-border-color bg-bg-base"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-mono text-text-secondary truncate max-w-[50%]">
                      {task.path}
                    </span>
                    <span className={`text-sm font-medium ${status.color}`}>
                      {status.text}
                    </span>
                  </div>
                  {task.status === 'running' ? (
                    <div className="w-full h-2 bg-bg-hover rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary-500 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  ) : (
                    <div className="w-full h-2 bg-bg-hover rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${task.status === 'completed' ? 'bg-green-500' : 'bg-red-500'}`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-2 text-xs text-text-secondary">
                    <span>{task.processed} / {task.total} 文件</span>
                    <span>{new Date(task.started_at).toLocaleString('zh-CN')}</span>
                  </div>
                  {task.error && (
                    <p className="text-xs text-red-500 mt-2">{task.error}</p>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 文件夹浏览对话框 */}
      <FolderBrowserDialog
        visible={showBrowser}
        initialPath={newPath}
        onSelect={(path) => {
          setNewPath(path)
          setShowBrowser(false)
        }}
        onClose={() => setShowBrowser(false)}
      />
    </div>
  )
}
