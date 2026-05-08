import { Navigate, Outlet } from 'react-router-dom'
import { AuthProvider, useAuth } from '../context/AuthContext'
import Header from './Header'
import Sidebar from './Sidebar'

// 内部组件：使用 useAuth（必须在 AuthProvider 内）
function AuthGate() {
  const { loading, user } = useAuth()

  // 正在验证 token...
  if (loading) {
    return (
      <div className="min-h-screen bg-bg-base flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-text-secondary">验证登录状态...</p>
        </div>
      </div>
    )
  }

  // Token 无效或不存在，跳转登录页
  if (!user) {
    return <Navigate to="/login" replace />
  }

  // 已登录，显示正常布局
  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 ml-64 pt-20">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

// 布局组件：AuthProvider > AuthGate（验证 JWT + 角色）> 内容
export default function Layout() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  )
}
