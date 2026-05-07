import { useState, useEffect, type FormEvent } from 'react'
import { useTheme } from '../../context/ThemeContext'

// 页面模式
type Mode = 'init' | 'login' | 'register'

export default function LoginPage() {
  const { theme, toggleTheme } = useTheme()
  const [mode, setMode] = useState<Mode>('login')
  const [checking, setChecking] = useState(true) // 检查初始化状态
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // 页面加载时检查系统是否已初始化
  useEffect(() => {
    checkInitStatus()
  }, [])

  const checkInitStatus = async () => {
    try {
      const res = await fetch('/api/v1/auth/init-status')
      const data = await res.json()
      // 如果未初始化，进入初始化模式
      setMode(data.is_initialized ? 'login' : 'init')
    } catch {
      // 查询失败时默认显示登录页
      setMode('login')
    } finally {
      setChecking(false)
    }
  }

  // 处理表单提交
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')

    // 初始化模式需要确认密码
    if (mode === 'init' && password !== confirmPassword) {
      setError('两次输入的密码不一致')
      return
    }

    setLoading(true)

    try {
      // 根据模式选择不同接口
      const endpoints: Record<Mode, string> = {
        init: '/api/v1/auth/init',
        register: '/api/v1/auth/register',
        login: '/api/v1/auth/login',
      }

      const body = mode === 'init'
        ? { username, password }
        : mode === 'register'
          ? { username, email, password }
          : { username, password }

      const res = await fetch(endpoints[mode], {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || '请求失败')
        setLoading(false)
        return
      }

      // 保存 Token 到 localStorage
      localStorage.setItem('token', data.token)
      window.location.href = '/'
    } catch {
      setError('网络错误，请稍后重试')
      setLoading(false)
    }
  }

  // 加载中状态
  if (checking) {
    return (
      <div className="min-h-screen bg-bg-base flex items-center justify-center">
        <div className="text-text-secondary">加载中...</div>
      </div>
    )
  }

  // 标题和按钮文案映射
  const titles: Record<Mode, { title: string; subtitle: string; submit: string }> = {
    init: {
      title: '初始化管理员',
      subtitle: '首次使用，请设置管理员账户',
      submit: '创建管理员',
    },
    login: {
      title: '欢迎回来',
      subtitle: 'ReelHive 自托管媒体服务器',
      submit: '登录',
    },
    register: {
      title: '创建账户',
      subtitle: 'ReelHive 自托管媒体服务器',
      submit: '注册',
    },
  }

  const info = titles[mode]

  return (
    <div className="min-h-screen bg-bg-base flex items-center justify-center p-4">
      {/* 右上角主题切换按钮 */}
      <button
        onClick={toggleTheme}
        className="fixed top-4 right-4 w-10 h-10 rounded-lg flex items-center justify-center hover:bg-bg-hover transition-colors"
        aria-label="切换主题"
      >
        {theme === 'dark' ? (
          <svg className="w-5 h-5 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <circle cx="12" cy="12" r="5" />
            <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
          </svg>
        ) : (
          <svg className="w-5 h-5 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        )}
      </button>

      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex w-14 h-14 rounded-2xl bg-primary-500 items-center justify-center mb-4">
            <span className="text-white font-bold text-xl">R</span>
          </div>
          <h1 className="text-2xl font-bold text-text-primary">{info.title}</h1>
          <p className="text-text-secondary mt-1">{info.subtitle}</p>
        </div>

        {/* 表单卡片 */}
        <div className="bg-bg-surface rounded-2xl border border-border-color p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* 用户名 */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">
                用户名
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
                placeholder="输入用户名"
                required
                minLength={3}
                maxLength={32}
              />
            </div>

            {/* 邮箱（仅注册时显示） */}
            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1.5">
                  邮箱（可选）
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
                  placeholder="输入邮箱"
                />
              </div>
            )}

            {/* 密码 */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">
                密码
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
                placeholder="输入密码"
                required
                minLength={6}
                maxLength={64}
              />
            </div>

            {/* 确认密码（仅初始化时显示） */}
            {mode === 'init' && (
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1.5">
                  确认密码
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
                  placeholder="再次输入密码"
                  required
                  minLength={6}
                  maxLength={64}
                />
              </div>
            )}

            {/* 错误提示 */}
            {error && (
              <div className="px-4 py-3 rounded-xl bg-red-500/10 text-red-500 text-sm">
                {error}
              </div>
            )}

            {/* 提交按钮 */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? '处理中...' : info.submit}
            </button>
          </form>
        </div>

        {/* 切换链接（初始化模式不显示切换） */}
        {mode !== 'init' && (
          <p className="text-center text-text-secondary mt-6 text-sm">
            {mode === 'register' ? '已有账户？' : '还没有账户？'}{' '}
            <button
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login')
                setError('')
              }}
              className="text-primary-500 hover:underline"
            >
              {mode === 'register' ? '立即登录' : '注册账户'}
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
