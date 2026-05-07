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

export default function SettingsPage() {
  const [scanPath, setScanPath] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [tasks, setTasks] = useState<ScanTask[]>([])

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

  // 启动扫描
  const handleScan = async () => {
    if (!scanPath.trim()) {
      setError('请输入有效的扫描路径')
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
      setScanPath('')
      fetchTasks()
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-text-primary mb-8">媒体库设置</h1>

      {/* 添加扫描路径 */}
      <div className="bg-bg-surface rounded-2xl border border-border-color p-6 mb-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">扫描媒体文件夹</h2>
        <p className="text-sm text-text-secondary mb-4">
          输入本地文件夹路径，系统将递归扫描并导入媒体文件
        </p>
        <div className="flex gap-3">
          <input
            type="text"
            value={scanPath}
            onChange={(e) => setScanPath(e.target.value)}
            placeholder="例如: /path/to/media"
            className="flex-1 px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500"
          />
          <button
            onClick={handleScan}
            disabled={loading}
            className="px-6 py-2.5 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? '启动中...' : '开始扫描'}
          </button>
        </div>
      </div>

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
