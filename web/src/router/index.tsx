import { createBrowserRouter, Navigate } from 'react-router-dom'
import { RouterProvider as _RouterProvider } from 'react-router-dom'
import Layout from '../components/Layout'
import HomePage from '../pages/Home'
import LoginPage from '../pages/auth/LoginPage'

// 检查是否已登录的路由守卫
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem('token')
  if (!token) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

// 路由配置
const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <Layout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <HomePage />,
      },
    ],
  },
])

// RouterProvider 组件
export function RouterProvider() {
  return <_RouterProvider router={router} />
}
