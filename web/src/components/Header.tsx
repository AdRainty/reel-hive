import { useState, useRef, useEffect, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'

interface SearchResult {
  id: number
  title: string
  type: string
  poster_path: string
  rating: number
}

const typeLabels: Record<string, string> = {
  movie: '电影',
  show: '剧集',
  music: '音乐',
  photo: '照片',
}

// 顶部导航栏：简洁风格，支持主题切换 + 全局搜索
export default function Header() {
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  // 点击外部关闭搜索/菜单
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('role')
    localStorage.removeItem('username')
    // 清除所有非 HTTP-only 的 cookie
    document.cookie.split(';').forEach((c) => {
      const name = c.split('=')[0].trim()
      if (name) {
        document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/'
      }
    })
    navigate('/login')
  }

  // 搜索防抖
  useEffect(() => {
    if (!searchQuery.trim()) {
      setResults([])
      setSearchOpen(false)
      return
    }

    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const token = localStorage.getItem('token')
        const res = await fetch(`/api/v1/media/search?q=${encodeURIComponent(searchQuery)}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok) {
          const data = await res.json()
          setResults(data.items || [])
          setSearchOpen(true)
        }
      } catch {
        // 静默失败
      } finally {
        setSearching(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery])

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/movies?search=${encodeURIComponent(searchQuery)}`)
      setSearchOpen(false)
    }
  }

  return (
    <header className="fixed top-0 left-0 right-0 h-16 bg-bg-surface border-b border-border-color z-50 flex items-center px-4">
      {/* Logo */}
      <Link to="/" className="flex items-center gap-2 flex-shrink-0">
        <div className="w-8 h-8 rounded-lg bg-primary-500 flex items-center justify-center">
          <span className="text-white font-bold text-sm">R</span>
        </div>
        <span className="text-lg font-semibold text-text-primary hidden sm:inline">ReelHive</span>
      </Link>

      {/* 搜索栏 */}
      <div className="flex-1 flex justify-center px-4" ref={searchRef}>
        <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary"
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => results.length > 0 && setSearchOpen(true)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-border-color bg-bg-base text-text-primary text-sm placeholder:text-text-secondary/60 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
            placeholder="搜索媒体库..."
          />

          {/* 搜索结果下拉 */}
          {searchOpen && (
            <div className="absolute top-full mt-2 left-0 right-0 bg-bg-surface rounded-xl border border-border-color shadow-lg overflow-hidden z-50">
              {searching ? (
                <div className="p-4 text-center text-sm text-text-secondary">搜索中...</div>
              ) : results.length === 0 ? (
                <div className="p-4 text-center text-sm text-text-secondary">未找到结果</div>
              ) : (
                <>
                  <div className="max-h-80 overflow-y-auto">
                    {results.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          navigate(`/media/${item.id}`)
                          setSearchOpen(false)
                          setSearchQuery('')
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-bg-hover transition-colors text-left"
                      >
                        {/* 缩略图 / 占位符 */}
                        <div className="w-10 h-14 rounded-lg bg-bg-hover flex-shrink-0 overflow-hidden">
                          {item.poster_path ? (
                            <img src={item.poster_path} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-lg">📄</div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-text-primary truncate">{item.title}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-text-secondary">{typeLabels[item.type] || item.type}</span>
                            {item.rating > 0 && (
                              <span className="text-xs text-yellow-500">⭐ {item.rating.toFixed(1)}</span>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                  {/* 查看全部 */}
                  <button
                    onClick={(e) => {
                      e.preventDefault()
                      navigate(`/movies?search=${encodeURIComponent(searchQuery)}`)
                      setSearchOpen(false)
                    }}
                    className="w-full px-4 py-2.5 text-sm text-primary-500 hover:bg-bg-hover transition-colors border-t border-border-color text-center"
                  >
                    查看全部结果
                  </button>
                </>
              )}
            </div>
          )}
        </form>
      </div>

      {/* 右侧操作区 */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {/* 主题切换按钮 */}
        <button
          onClick={toggleTheme}
          className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-bg-hover transition-colors"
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

        {/* 用户头像 + 下拉菜单 */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="w-9 h-9 rounded-full bg-bg-hover flex items-center justify-center hover:bg-border-color transition-colors"
          >
            <svg className="w-5 h-5 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-44 bg-bg-surface border border-border-color rounded-xl shadow-lg overflow-hidden z-50">
              <button
                onClick={() => { navigate('/settings'); setMenuOpen(false) }}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm text-text-primary hover:bg-bg-hover transition-colors text-left"
              >
                <svg className="w-4 h-4 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                个人设置
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-500 hover:bg-red-500/10 transition-colors text-left border-t border-border-color"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16,17 21,12 16,7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                退出登录
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
