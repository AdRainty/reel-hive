import { Link } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'

// 顶部导航栏：简洁风格，支持主题切换
export default function Header() {
  const { theme, toggleTheme } = useTheme()

  return (
    <header className="fixed top-0 left-0 right-0 h-16 bg-bg-surface border-b border-border-color z-50 flex items-center px-4">
      {/* Logo */}
      <Link to="/" className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-primary-500 flex items-center justify-center">
          <span className="text-white font-bold text-sm">R</span>
        </div>
        <span className="text-lg font-semibold text-text-primary">ReelHive</span>
      </Link>

      <div className="flex-1" />

      {/* 右侧操作区 */}
      <div className="flex items-center gap-3">
        {/* 主题切换按钮 */}
        <button
          onClick={toggleTheme}
          className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-bg-hover transition-colors"
          aria-label="切换主题"
        >
          {theme === 'dark' ? (
            // 太阳图标（暗色模式时显示，点击切换到亮色）
            <svg className="w-5 h-5 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="5" />
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
            </svg>
          ) : (
            // 月亮图标（亮色模式时显示，点击切换到暗色）
            <svg className="w-5 h-5 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        {/* 用户头像 - 链接到个人设置 */}
        <Link to="/settings" className="w-9 h-9 rounded-full bg-bg-hover flex items-center justify-center hover:bg-border-color transition-colors">
          <svg className="w-5 h-5 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </Link>
      </div>
    </header>
  )
}
