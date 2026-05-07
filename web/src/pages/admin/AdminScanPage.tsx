import { useState, useEffect } from 'react'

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

// 目录条目
interface DirEntry {
  name: string
  path: string
  is_dir: boolean
  size: number
}

// 进度百分比
function getProgress(task: ScanTask): number {
  if (task.total === 0) return 0
  return Math.round((task.processed / task.total) * 100)
}

// 状态标签
const statusLabels: Record<string, { text: string; color: string }> = {
  running: { text: '扫描中', color: 'text-blue-500' },
  completed: { text: '已完成', color: 'text-green-500' },
  failed: { text: '失败', color: 'text-red-500' },
}

export default function AdminScanPage() {
  const [scanPath, setScanPath] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [tasks, setTasks] = useState<ScanTask[]>([])

  // 文件夹浏览器状态
  const [showBrowser, setShowBrowser] = useState(false)
  const [currentPath, setCurrentPath] = useState('/')
  const [dirs, setDirs] = useState<DirEntry[]>([])
  const [loadingDirs, setLoadingDirs] = useState(false)

  // 获取扫描任务列表
  const fetchTasks = async () => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/scan/tasks', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data: ScanTask[] = await res.json()
      setTasks(data)
    } catch {
      // 静默失败
    }
  }

  useEffect(() => {
    fetchTasks()
  }, [])

  // 加载目录列表
  const loadDirs = async (path: string) => {
    setLoadingDirs(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/scan/dirs?path=${encodeURIComponent(path)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        setError('无法访问该路径')
        return
      }
      const data = await res.json()
      setCurrentPath(data.current)
      setDirs(data.dirs || [])
    } catch {
      setError('网络错误')
    } finally {
      setLoadingDirs(false)
    }
  }

  // 打开文件夹浏览器
  const openBrowser = () => {
    setShowBrowser(true)
    loadDirs(currentPath)
  }

  // 进入子目录
  const enterDir = (dirPath: string) => {
    setCurrentPath(dirPath)
    setScanPath(dirPath)
    loadDirs(dirPath)
  }

  // 返回上级目录
  const goBack = () => {
    const parent = currentPath.split(/[\\/]/).slice(0, -1).join('/') || '/'
    setCurrentPath(parent)
    setScanPath(parent)
    loadDirs(parent)
  }

  // 确认选择
  const confirmSelection = () => {
    setShowBrowser(false)
  }

  // 启动扫描
  const handleScan = async () => {
    if (!scanPath.trim()) {
      setError('请输入或选择有效的扫描路径')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ path: scanPath }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.error || '启动扫描失败')
        return
      }

      setSuccess(`扫描任务已启动 (ID: ${data.task_id})`)
      fetchTasks()
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-text-primary mb-8">扫描任务</h1>

      {/* 添加扫描路径 */}
      <div className="bg-bg-surface rounded-2xl border border-border-color p-6 mb-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">扫描媒体文件夹</h2>
        <p className="text-sm text-text-secondary mb-4">
          选择服务器上的文件夹路径，系统将递归扫描并导入媒体文件
        </p>
        <div className="flex gap-3">
          <input
            type="text"
            value={scanPath}
            onChange={(e) => setScanPath(e.target.value)}
            placeholder="输入路径或点击右侧按钮选择"
            className="flex-1 px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500"
          />
          <button
            onClick={openBrowser}
            className="px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
            title="浏览文件夹"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          </button>
          <button
            onClick={handleScan}
            disabled={loading}
            className="px-6 py-2.5 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? '启动中...' : '开始扫描'}
          </button>
        </div>
      </div>

      {/* 文件夹浏览器弹窗 */}
      {showBrowser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-bg-surface rounded-2xl border border-border-color w-full max-w-lg max-h-[80vh] flex flex-col">
            {/* 弹窗标题 */}
            <div className="flex items-center justify-between p-4 border-b border-border-color">
              <h3 className="text-lg font-semibold text-text-primary">选择文件夹</h3>
              <button
                onClick={() => setShowBrowser(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-bg-hover transition-colors text-text-secondary"
              >
                ✕
              </button>
            </div>

            {/* 路径导航栏 */}
            <div className="flex items-center gap-2 p-3 border-b border-border-color">
              <button
                onClick={goBack}
                disabled={currentPath === '/' || currentPath === ''}
                className="px-3 py-1.5 rounded-lg text-sm bg-bg-hover text-text-secondary disabled:opacity-40 hover:text-text-primary transition-colors"
              >
                ↑ 上级
              </button>
              <span className="text-sm font-mono text-text-secondary truncate flex-1">
                {currentPath}
              </span>
              <button
                onClick={confirmSelection}
                className="px-4 py-1.5 rounded-lg text-sm bg-primary-500 text-white hover:bg-primary-600 transition-colors"
              >
                选择此目录
              </button>
            </div>

            {/* 目录列表 */}
            <div className="flex-1 overflow-y-auto p-2">
              {loadingDirs ? (
                <div className="flex items-center justify-center py-8 text-text-secondary">
                  加载中...
                </div>
              ) : dirs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-text-secondary">
                  <svg className="w-10 h-10 mb-2 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                  </svg>
                  <p className="text-sm">当前目录为空</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {dirs.map((dir) => (
                    <button
                      key={dir.path}
                      onClick={() => enterDir(dir.path)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-bg-hover text-left transition-colors group"
                    >
                      <svg className="w-5 h-5 text-yellow-500 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                      </svg>
                      <span className="text-sm text-text-primary group-hover:text-primary-500 transition-colors truncate">
                        {dir.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 状态提示 */}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-green-500/10 text-green-500 text-sm">
          {success}
        </div>
      )}

      {/* 扫描任务列表 */}
      <div className="bg-bg-surface rounded-2xl border border-border-color p-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">扫描任务记录</h2>
        {tasks.length === 0 ? (
          <p className="text-text-secondary text-sm py-4">暂无扫描任务</p>
        ) : (
          <div className="space-y-4">
            {tasks.map((task) => {
              const status = statusLabels[task.status] || { text: task.status, color: 'text-text-secondary' }
              const progress = getProgress(task)
              return (
                <div
                  key={task.id}
                  className="p-4 rounded-xl border border-border-color bg-bg-base"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-mono text-text-secondary truncate max-w-[60%]">
                      {task.path}
                    </span>
                    <span className={`text-sm font-medium ${status.color}`}>
                      {status.text}
                    </span>
                  </div>
                  {/* 进度条 */}
                  <div className="w-full h-2 bg-bg-hover rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-500 rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-2 text-xs text-text-secondary">
                    <span>{task.processed} / {task.total} 文件</span>
                    <span>{progress}%</span>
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
    </div>
  )
}
