import { useState, useEffect } from 'react'

interface DirItem {
  name: string
  path: string
}

interface Props {
  visible: boolean
  initialPath?: string
  onSelect: (path: string) => void
  onClose: () => void
}

export default function FolderBrowserDialog({ visible, initialPath, onSelect, onClose }: Props) {
  const [currentPath, setCurrentPath] = useState(initialPath || '')
  const [items, setItems] = useState<DirItem[]>([])
  const [parentPath, setParentPath] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchDir = async (path: string) => {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      const params = path ? `?path=${encodeURIComponent(path)}` : ''
      const res = await fetch(`/api/v1/library/browse${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '无法读取目录')
        return
      }
      const data = await res.json()
      setItems(data.items || [])
      setCurrentPath(data.path || path)
      setParentPath(data.parent || '')
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (visible) {
      fetchDir(initialPath || '')
    }
  }, [visible])

  const navigateTo = (path: string) => {
    fetchDir(path)
  }

  if (!visible) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-bg-surface rounded-2xl border border-border-color w-full max-w-md mx-4 max-h-[80vh] flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border-color flex-shrink-0">
          <h3 className="text-base font-semibold text-text-primary">选择文件夹</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-bg-hover flex items-center justify-center text-text-secondary transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 当前路径显示 */}
        <div className="px-5 py-2 border-b border-border-color bg-bg-base flex-shrink-0">
          <p className="text-xs text-text-secondary font-mono truncate">
            {currentPath || '选择驱动器'}
          </p>
        </div>

        {/* 目录列表 */}
        <div className="flex-1 overflow-y-auto p-2 min-h-[200px]">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-red-500/10 text-red-500 text-sm mb-2">{error}</div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-text-secondary text-sm">
              此目录为空
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.path}
                onClick={() => navigateTo(item.path)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-bg-hover transition-colors text-left"
              >
                <svg className="w-5 h-5 text-yellow-500 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M2 6a2 2 0 012-2h5l2 2h9a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                </svg>
                <span className="text-sm text-text-primary truncate">{item.name}</span>
              </button>
            ))
          )}
        </div>

        {/* 底部操作栏 */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-border-color flex-shrink-0">
          <div className="flex gap-2">
            {parentPath && (
              <button
                onClick={() => navigateTo(parentPath)}
                className="px-3 py-2 rounded-lg border border-border-color text-text-secondary text-sm hover:text-text-primary hover:bg-bg-hover transition-colors flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M15 18l-6-6 6-6" />
                </svg>
                上级
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-text-secondary hover:text-text-primary transition-colors"
            >
              取消
            </button>
            <button
              onClick={() => onSelect(currentPath)}
              className="px-4 py-2 rounded-lg bg-primary-500 text-white text-sm font-medium hover:bg-primary-600 transition-colors"
            >
              选择此目录
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
