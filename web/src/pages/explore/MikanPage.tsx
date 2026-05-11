import { useState, useEffect } from 'react'

interface MikanItem {
  title: string
  anime_name: string
  episode: string
  subgroup: string
  resolution: string
  magnet_link: string
  torrent_url: string
  file_size: string
  pub_date: string
  pub_timestamp: number
  guid: string
}

interface MikanRSSResponse {
  title: string
  description: string
  items: MikanItem[]
}

// 格式化时间
function formatTime(ts: number): string {
  if (!ts) return ''
  const d = new Date(ts * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// 将蜜柑计划剧集页面链接转为标准磁力链接
// 蜜柑链接格式: https://<domain>/Home/Episode/<40位hex hash>
// 转换为: magnet:?xt=urn:btih:<hash>
function normalizeMagnet(rawURL: string): string {
  if (rawURL.startsWith('magnet:')) return rawURL
  const idx = rawURL.indexOf('/Home/Episode/')
  if (idx !== -1) {
    let hash = rawURL.slice(idx + '/Home/Episode/'.length)
    // 去尾部斜杠和查询参数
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

export default function MikanPage() {
  const [items, setItems] = useState<MikanItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState<string>('') // 当前复制的磁力链接 guid
  const [sendingTo, setSendingTo] = useState<string>('') // 正在发送到下载器的 guid
  const [sentTo, setSentTo] = useState<string>('') // 已发送成功的 guid
  const [sendError, setSendError] = useState<string>('') // 发送错误消息

  const fetchRSS = async () => {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/explore/mikan-rss', {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '获取 RSS 失败')
        return
      }

      const data: MikanRSSResponse = await res.json()
      setItems(data.items || [])
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  // 发送到下载器
  const sendToDownloader = async (guid: string, url: string) => {
    setSendingTo(guid)
    setSendError('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/download/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: normalizeMagnet(url) }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || '发送失败')
      }
      setSentTo(guid)
      setTimeout(() => setSentTo(''), 3000)
    } catch (err: any) {
      setSendError(err.message || '网络错误')
      setTimeout(() => setSendError(''), 4000)
    } finally {
      setSendingTo('')
    }
  }

  useEffect(() => {
    fetchRSS()
  }, [])

  // 复制磁力链接
  const copyMagnet = async (guid: string, link: string) => {
    try {
      await navigator.clipboard.writeText(normalizeMagnet(link))
      setCopied(guid)
      setTimeout(() => setCopied(''), 2000)
    } catch {
      // 降级方案：选中文本
      const input = document.createElement('input')
      input.value = link
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      setCopied(guid)
      setTimeout(() => setCopied(''), 2000)
    }
  }

  return (
    <div>
      {/* 页头 */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-text-primary">蜜柑计划</h1>
        <p className="text-text-secondary mt-1 text-sm">
          来自蜜柑计划的番剧 RSS 订阅更新
        </p>
      </div>

      {/* 配置提示 */}
      {!loading && error && error.includes('not configured') && (
        <div className="mb-6 px-4 py-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 text-sm">
          <p className="font-medium mb-1">尚未配置蜜柑 RSS Token</p>
          <p>
            请在 <code className="px-1.5 py-0.5 rounded bg-bg-base text-xs">config.toml</code> 的{' '}
            <code className="px-1.5 py-0.5 rounded bg-bg-base text-xs">[mikan]</code> 段配置{' '}
            <code className="px-1.5 py-0.5 rounded bg-bg-base text-xs">rss_token</code>，
            或设置环境变量 <code className="px-1.5 py-0.5 rounded bg-bg-base text-xs">MIKAN_RSS_TOKEN</code>
          </p>
          <p className="mt-1 text-text-secondary">
            在蜜柑计划网站登录后，从「我的订阅」页面可获取 RSS Token
          </p>
        </div>
      )}

      {/* 下载器未配置提示 */}
      {sendError && sendError.includes('未配置') && (
        <div className="mb-6 px-4 py-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 text-sm">
          <p className="font-medium mb-1">下载器未配置</p>
          <p>
            请在 <a href="/admin/settings" className="underline">系统设置</a> 中配置下载器类型和地址
          </p>
        </div>
      )}

      {/* 其他错误提示 */}
      {error && !error.includes('not configured') && (
        <div className="mb-6 px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">
          {error}
        </div>
      )}

      {/* 刷新按钮 */}
      {!loading && !error && (
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-text-secondary">共 {items.length} 个更新</span>
          <button
            onClick={fetchRSS}
            className="px-4 py-1.5 rounded-lg text-sm bg-bg-surface border border-border-color text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
            </svg>
            刷新
          </button>
        </div>
      )}

      {/* 加载中 */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="animate-pulse h-16 bg-bg-hover rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 && !error ? (
        /* 空状态 */
        <div className="flex flex-col items-center justify-center py-20 text-text-secondary">
          <svg className="w-16 h-16 mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <circle cx="6" cy="18" r="2" />
            <path d="M4 4a16 16 0 0116 16M4 11a9 9 0 019 9" />
          </svg>
          <p className="text-lg font-medium">暂无更新</p>
          <p className="text-sm mt-1">RSS 订阅中暂无新的番剧更新</p>
        </div>
      ) : (
        /* 剧集列表 */
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.guid}
              className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-xl bg-bg-surface border border-border-color hover:border-primary-500/30 transition-colors"
            >
              {/* 番剧信息 */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-medium text-text-primary truncate">
                    {item.anime_name || item.title}
                  </h3>
                  {item.episode && (
                    <span className="flex-shrink-0 px-1.5 py-0.5 rounded bg-primary-500/10 text-primary-500 text-xs font-medium">
                      第{item.episode}话
                    </span>
                  )}
                  {item.resolution && (
                    <span className="flex-shrink-0 px-1.5 py-0.5 rounded bg-bg-hover text-text-secondary text-xs">
                      {item.resolution}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1 text-xs text-text-secondary">
                  {item.subgroup && <span>字幕：{item.subgroup}</span>}
                  {item.file_size && <span>{item.file_size}</span>}
                  {item.pub_timestamp > 0 && <span>{formatTime(item.pub_timestamp)}</span>}
                </div>
              </div>

              {/* 操作按钮 */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {item.magnet_link && (
                  <button
                    onClick={() => copyMagnet(item.guid, item.magnet_link)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-primary-500 text-white hover:bg-primary-600 transition-colors flex items-center gap-1"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M16 3h5v5M21 3L10 14" />
                    </svg>
                    {copied === item.guid ? '已复制' : '复制磁力'}
                  </button>
                )}
                {item.magnet_link && (
                  <button
                    onClick={() => sendToDownloader(item.guid, item.magnet_link)}
                    disabled={sendingTo === item.guid}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-teal-500 text-white hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                  >
                    {sendingTo === item.guid ? (
                      <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="8" />
                      </svg>
                    ) : sentTo === item.guid ? (
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                    )}
                    {sendingTo === item.guid ? '发送中' : sentTo === item.guid ? '已发送' : '下载器'}
                  </button>
                )}
                {item.torrent_url && (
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
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 发送到下载器错误提示（非配置类错误） */}
      {sendError && !sendError.includes('未配置') && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-red-500/90 text-white text-sm shadow-lg max-w-sm">
          {sendError}
        </div>
      )}
    </div>
  )
}
