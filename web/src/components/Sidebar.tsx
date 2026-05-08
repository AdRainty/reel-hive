import { useState } from 'react'
import { NavLink } from 'react-router-dom'

// 内容导航菜单
const contentNav = [
  { label: '首页', icon: 'home', path: '/' },
  { label: '电影', icon: 'movie', path: '/movies' },
  { label: '剧集', icon: 'tv', path: '/shows' },
  { label: '音乐', icon: 'music', path: '/music' },
  { label: '照片', icon: 'photo', path: '/photos' },
]

// 探索频道子菜单
const exploreChannels = [
  { label: 'TMDB热剧', icon: 'trending', path: '/explore/tmdb-hot' },
  { label: 'TMDB电影', icon: 'trending', path: '/explore/tmdb-movies' },
  { label: '蜜柑计划', icon: 'rss', path: '/explore/mikan' },
]

// 个人设置
const settingsNav = [
  { label: '个人设置', icon: 'settings', path: '/settings' },
]

// 系统管理菜单
const adminNav = [
  { label: '用户管理', icon: 'users', path: '/admin/users' },
  { label: '媒体库', icon: 'library', path: '/admin/library' },
  { label: '系统设置', icon: 'settings', path: '/admin/settings' },
]

// 图标映射
const iconMap: Record<string, React.ReactNode> = {
  home: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  ),
  movie: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
    </svg>
  ),
  tv: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  ),
  music: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM21 16c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
    </svg>
  ),
  photo: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  ),
  users: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  ),
  library: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
    </svg>
  ),
  settings: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  explore: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10M12 2a15.3 15.3 0 00-4 10 15.3 15.3 0 004 10" />
    </svg>
  ),
  trending: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
    </svg>
  ),
  rss: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <circle cx="6" cy="18" r="2" />
      <path d="M4 4a16 16 0 0116 16M4 11a9 9 0 019 9" />
    </svg>
  ),
}

// 侧边栏导航
export default function Sidebar() {
  // 探索菜单展开/折叠状态，默认折叠
  const [exploreOpen, setExploreOpen] = useState(false)

  const renderItems = (items: typeof contentNav) =>
    items.map((item) => (
      <li key={item.path}>
        <NavLink
          to={item.path}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
              isActive
                ? 'bg-primary-500/10 text-primary-500'
                : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
            }`
          }
        >
          {iconMap[item.icon]}
          <span className="text-sm font-medium">{item.label}</span>
        </NavLink>
      </li>
    ))

  return (
    <aside className="fixed left-0 top-16 bottom-0 w-64 bg-bg-surface border-r border-border-color overflow-y-auto">
      <nav className="p-3">
        {/* 内容导航 */}
        <ul className="space-y-1">
          {renderItems(contentNav)}
        </ul>

        {/* 探索频道 - 可折叠父菜单 */}
        <div className="my-3 border-t border-border-color" />
        <ul className="space-y-1">
          <li>
            <button
              onClick={() => setExploreOpen(!exploreOpen)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors"
            >
              {iconMap['explore']}
              <span className="text-sm font-medium flex-1 text-left">探索</span>
              {/* 折叠箭头 */}
              <svg
                className={`w-4 h-4 transition-transform duration-200 ${exploreOpen ? 'rotate-90' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </li>
          {/* 子菜单 - 展开时显示 */}
          {exploreOpen && (
            <ul className="ml-4 space-y-1 border-l border-border-color pl-3">
              {exploreChannels.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                        isActive
                          ? 'bg-primary-500/10 text-primary-500'
                          : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                      }`
                    }
                  >
                    {iconMap[item.icon]}
                    <span className="text-sm">{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          )}
        </ul>

        {/* 分隔线 */}
        <div className="my-3 border-t border-border-color" />
        {/* 个人设置 */}
        <ul className="space-y-1">
          {renderItems(settingsNav)}
        </ul>
        {/* 分隔线 */}
        <div className="my-3 border-t border-border-color" />
        {/* 系统管理 */}
        <ul className="space-y-1">
          {renderItems(adminNav)}
        </ul>
      </nav>
    </aside>
  )
}
