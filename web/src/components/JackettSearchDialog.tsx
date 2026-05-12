import { useState, useEffect } from 'react'

interface JackettResult {
  title: string
  magnet_link: string
  torrent_url: string
  file_size: string
  size_bytes: number
  seeders: number
  peers: number
  tracker: string
  publish_date: string
  category: string
}

interface JackettSearchResponse {
  query: string
  total: number
  results: JackettResult[]
}

interface Props {
  open: boolean
  query: string
  onClose: () => void
}

// 将蜜柑计划剧集页面链接转为标准磁力链接
function normalizeMagnet(rawURL: string): string {
  if (rawURL.startsWith('magnet:')) return rawURL
  const idx = rawURL.indexOf('/Home/Episode/')
  if (idx !== -1) {
    let hash = rawURL.slice(idx + '/Home/Episode/'.length)
    const slash = hash.indexOf('/')
    if (slash !== -1) hash = hash.slice(0, slash)
    const q = hash.indexOf('?')
    if (q !== -1) hash = hash.slice(0, q)
    if (hash.length === 40) {
      return 'magnet:?xt=urn:btih:' + hash
    }
  }
  return rawURL
}

export default function JackettSearchDialog({ open, query, onClose }: Props) {
  const [results, setResults] = useState<JackettResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState<string>('')
  const [sendingTo, setSendingTo] = useState<string>('')
  const [sentTo, setSentTo] = useState<string>('')
  const [sendError, setSendError] = useState<string>('')

  // 发送到下载器
  const sendToDownloader = async (title: string, url: string) => {
    setSendingTo(title)
    setSendError('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/download/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: normalizeMagnet(url), title: title }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || '发送失败')
      }
      setSentTo(title)
      setTimeout(() => setSentTo(''), 3000)
    } catch (err: any) {
      setSendError(err.message || '网络错误')
      setTimeout(() => setSendError(''), 4000)
    } finally {
      setSendingTo('')
    }
  }

  useEffect(() => {
    if (!open || !query) return
    setLoading(true)
    setError('')
    setResults([])

    const token = localStorage.getItem('token')
    fetch(`/api/v1/explore/jackett-search?q=${encodeURIComponent(query)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error || '搜索失败')
        }
        return res.json()
      })
      .then((data: JackettSearchResponse) => {
        // 按做种数降序排列
        const sorted = [...(data.results || [])].sort((a, b) => b.seeders - a.seeders)
        setResults(sorted)
      })
      .catch((err) => {
        setError(err.message || '网络错误')
      })
      .finally(() => {
        setLoading(false)
      })
  }, [open, query])

  const copyMagnet = async (link: string, title: string) => {
    try {
      await navigator.clipboard.writeText(normalizeMagnet(link))
      setCopied(title)
      setTimeout(() => setCopied(''), 2000)
    } catch {
      const input = document.createElement('input')
      input.value = link
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      setCopied(title)
      setTimeout(() => setCopied(''), 2000)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh]">
      {/* 背景遮罩 */}
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />

      {/* 对话框 */}
      <div className="relative z-10 w-[90vw] max-w-2xl max-h-[80vh] bg-bg-surface border border-border-color rounded-2xl shadow-xl flex flex-col">
        {/* 头部 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-color flex-shrink-0">
          <div>
            <h2 className="text-lg font-bold text-text-primary">磁力搜索</h2>
            <p className="text-sm text-text-secondary mt-0.5">
              搜索「{query}」的全网磁力资源
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 内容区 */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {/* Jackett 未配置提示 */}
          {error && (error.includes('未配置') || error.includes('Jackett')) && (
            <div className="px-4 py-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 text-sm">
              <p className="font-medium mb-1">Jackett 服务未配置</p>
              <p>
                请在系统设置中配置 <code className="px-1.5 py-0.5 rounded bg-bg-base text-xs">Jackett 服务地址</code> 和{' '}
                <code className="px-1.5 py-0.5 rounded bg-bg-base text-xs">Jackett API Key</code>
              </p>
            </div>
          )}

          {/* 下载器未配置提示 */}
          {sendError && sendError.includes('未配置') && (
            <div className="px-4 py-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 text-sm">
              <p className="font-medium mb-1">下载器未配置</p>
              <p>请在系统设置中配置下载器类型和地址</p>
            </div>
          )}

          {/* 其他错误 */}
          {error && !error.includes('未配置') && !error.includes('Jackett') && (
            <div className="px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">{error}</div>
          )}

          {/* 加载中 */}
          {loading && (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="animate-pulse h-20 bg-bg-hover rounded-xl" />
              ))}
            </div>
          )}

          {/* 空状态 */}
          {!loading && !error && results.length === 0 && (
            <div className="flex flex-col items-center py-12 text-text-secondary">
              <svg className="w-12 h-12 mb-3 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <p className="text-sm">未找到相关磁力资源</p>
            </div>
          )}

          {/* 结果列表 */}
          {!loading && results.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-text-secondary mb-2">共 {results.length} 个结果，按做种数排序</p>
              {results.map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-2 p-4 rounded-xl bg-bg-base border border-border-color hover:border-primary-500/30 transition-colors"
                >
                  {/* 标题 */}
                  <h3 className="text-sm font-medium text-text-primary leading-relaxed line-clamp-2">
                    {item.title}
                  </h3>

                  {/* 信息行 */}
                  <div className="flex items-center gap-3 text-xs text-text-secondary flex-wrap">
                    {item.file_size && <span>{item.file_size}</span>}
                    {item.seeders > 0 && (
                      <span className="text-green-500 font-medium">{item.seeders} 做种</span>
                    )}
                    {item.peers > 0 && (
                      <span>{item.peers} 下载中</span>
                    )}
                    {item.tracker && (
                      <span className="px-1.5 py-0.5 rounded bg-bg-hover">{item.tracker}</span>
                    )}
                  </div>

                  {/* 操作按钮 */}
                  <div className="flex items-center gap-2">
                    {item.magnet_link && (
                      <button
                        onClick={() => copyMagnet(item.magnet_link, item.title)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-primary-500 text-white hover:bg-primary-600 transition-colors flex items-center gap-1"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M16 3h5v5M21 3L10 14" />
                        </svg>
                        {copied === item.title ? '已复制' : '复制磁力'}
                      </button>
                    )}
                    {item.magnet_link && (
                      <button
                        onClick={() => sendToDownloader(item.title, item.magnet_link)}
                        disabled={sendingTo === item.title}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-teal-500 text-white hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                      >
                        {sendingTo === item.title ? (
                          <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="8" />
                          </svg>
                        ) : sentTo === item.title ? (
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M5 13l4 4L19 7" />
                          </svg>
                        ) : (
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                          </svg>
                        )}
                        {sendingTo === item.title ? '发送中' : sentTo === item.title ? '已发送' : '下载器'}
                      </button>
                    )}
                    {item.torrent_url && (
                      <>
                        <a
                          href={item.torrent_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-bg-hover text-text-secondary hover:text-text-primary border border-border-color hover:bg-border-color transition-colors flex items-center gap-1"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 11l5 5 5-5M12 4v12" />
                          </svg>
                          种子
                        </a>
                        <button
                          onClick={() => sendToDownloader(item.title, item.torrent_url)}
                          disabled={sendingTo === item.title}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-teal-500 text-white hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                        >
                          {sendingTo === item.title ? (
                            <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="8" />
                            </svg>
                          ) : sentTo === item.title ? (
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path d="M5 13l4 4L19 7" />
                            </svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                            </svg>
                          )}
                          {sendingTo === item.title ? '发送中' : sentTo === item.title ? '已发送' : '下载器'}
                        </button>
                      </>
                    )}
                  </div>
                  {/* 发送到下载器错误提示（非配置类） */}
                  {sendError && !sendError.includes('未配置') && sendingTo === '' && (
                    <div className="px-3 py-2 rounded-lg bg-red-500/10 text-red-500 text-xs">{sendError}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
