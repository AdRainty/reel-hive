import { Outlet } from 'react-router-dom'
import Header from './Header'
import Sidebar from './Sidebar'

// 布局组件：Header + Sidebar + 内容区
export default function Layout() {
  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      {/* 顶部导航栏 */}
      <Header />
      <div className="flex">
        {/* 侧边栏 */}
        <Sidebar />
        {/* 主内容区 */}
        <main className="flex-1 p-6 ml-64 pt-20">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
