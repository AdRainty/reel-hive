import { useState, useEffect } from 'react'

interface SettingField {
  key: string
  label: string
  description: string
  type: 'text' | 'password' | 'url'
  placeholder: string
}

const settingFields: SettingField[] = [
  {
    key: 'tmdb_api_key',
    label: 'TMDB API Key',
    description: '用于获取 TMDB 热门剧集、搜索和详情数据。在 tmdb.org 注册后可免费获取。',
    type: 'password',
    placeholder: '输入你的 TMDB API Key',
  },
  {
    key: 'mikan_rss_token',
    label: '蜜柑 RSS Token',
    description: '用于订阅蜜柑计划的番剧 RSS。登录蜜柑计划网站后从「我的订阅」获取。',
    type: 'password',
    placeholder: '输入蜜柑计划 RSS Token',
  },
  {
    key: 'mikan_domain',
    label: '蜜柑计划域名',
    description: '蜜柑计划的访问域名，默认 mikanani.me。如遇不可用可更换为镜像站（如 mikanani.kas.pub），无需 http:// 前缀。',
    type: 'text',
    placeholder: 'mikanani.me',
  },
  {
    key: 'mikan_proxy',
    label: '蜜柑代理地址',
    description: '可选。如果直连蜜柑服务器超时，可配置 HTTP 代理（如 http://127.0.0.1:7890）。',
    type: 'url',
    placeholder: 'http://127.0.0.1:7890',
  },
  {
    key: 'jackett_url',
    label: 'Jackett 服务地址',
    description: 'Jackett 服务的访问地址，用于 TMDB 页面的全网磁力搜索（如 http://127.0.0.1:9117）。',
    type: 'url',
    placeholder: 'http://127.0.0.1:9117',
  },
  {
    key: 'jackett_api_key',
    label: 'Jackett API Key',
    description: 'Jackett 的 API Key，在 Jackett Web UI 右上角可查看。',
    type: 'password',
    placeholder: '输入 Jackett API Key',
  },
  {
    key: 'download_type',
    label: '下载器类型',
    description: '选择下载客户端类型：qbittorrent 或 aria2。留空则禁用下载器功能。',
    type: 'text',
    placeholder: 'qbittorrent 或 aria2',
  },
  {
    key: 'download_url',
    label: '下载器地址',
    description: '下载客户端的访问地址。qBittorrent 默认 http://127.0.0.1:8080，Aria2 默认 http://127.0.0.1:6800。',
    type: 'url',
    placeholder: 'http://127.0.0.1:8080',
  },
  {
    key: 'download_username',
    label: 'qBittorrent 用户名',
    description: 'qBittorrent Web UI 的登录用户名（使用 qBittorrent 时填写）。',
    type: 'text',
    placeholder: 'admin',
  },
  {
    key: 'download_password',
    label: 'qBittorrent 密码',
    description: 'qBittorrent Web UI 的登录密码（使用 qBittorrent 时填写）。',
    type: 'password',
    placeholder: '输入 qBittorrent 密码',
  },
  {
    key: 'download_token',
    label: 'Aria2 RPC Token',
    description: 'Aria2 的 RPC Secret Token，在 aria2.conf 中配置的 rpc-secret 值（使用 Aria2 时填写）。',
    type: 'password',
    placeholder: '输入 Aria2 RPC Token',
  },
  {
    key: 'download_save_path',
    label: '下载保存路径',
    description: '下载文件的保存目录路径，如 /data/downloads/movies。留空则使用下载器默认路径。',
    type: 'text',
    placeholder: '/data/downloads/movies',
  },
  {
    key: 'download_rename_format',
    label: '重命名格式',
    description: '下载文件的重命名模板，支持 {title} 占位符。例如 S{title}.mkv。留空则使用原始种子名称。',
    type: 'text',
    placeholder: '{title}',
  },
]

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // 加载当前设置
  const fetchSettings = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/admin/settings', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '加载设置失败')
        return
      }
      const data = await res.json()
      setSettings(data)
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSettings()
  }, [])

  // 更新单个字段
  const handleChange = (key: string, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
    // 清除状态提示
    setError('')
    setSuccess('')
  }

  // 保存设置
  const handleSave = async () => {
    setError('')
    setSuccess('')
    setSaving(true)

    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      })
      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '保存失败')
        return
      }
      setSuccess('设置已保存')
    } catch {
      setError('网络错误')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-text-primary mb-6">系统设置</h1>

      {/* 状态提示 */}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">{error}</div>
      )}
      {success && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-green-500/10 text-green-500 text-sm">{success}</div>
      )}

      {loading ? (
        <div className="animate-pulse space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 bg-bg-hover rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* 各配置项 */}
          {settingFields.map((field) => (
            <div key={field.key} className="bg-bg-surface rounded-2xl border border-border-color p-6">
              <div className="mb-3">
                <label
                  htmlFor={`setting-${field.key}`}
                  className="text-base font-semibold text-text-primary"
                >
                  {field.label}
                </label>
                <p className="text-sm text-text-secondary mt-1">{field.description}</p>
              </div>
              <input
                id={`setting-${field.key}`}
                type={field.type}
                value={settings[field.key] || ''}
                onChange={(e) => handleChange(field.key, e.target.value)}
                placeholder={field.placeholder}
                className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary-500/50 font-mono text-sm"
              />
            </div>
          ))}

          {/* 保存按钮 */}
          <div className="flex justify-end">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? '保存中...' : '保存设置'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
