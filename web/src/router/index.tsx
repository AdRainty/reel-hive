import { createBrowserRouter, Navigate } from 'react-router-dom'
import { RouterProvider as _RouterProvider } from 'react-router-dom'
import Layout from '../components/Layout'
import HomePage from '../pages/Home'
import LoginPage from '../pages/auth/LoginPage'
import MediaListPage from '../pages/media/MediaListPage'
import MediaDetailPage from '../pages/media/MediaDetailPage'
import AdminUsersPage from '../pages/admin/AdminUsersPage'
import AdminLibraryPage from '../pages/admin/AdminLibraryPage'
import AdminSettingsPage from '../pages/admin/AdminSettingsPage'
import SettingsPage from '../pages/SettingsPage'
import TmdbHotPage from '../pages/explore/TmdbHotPage'
import TmdbShowDetailPage from '../pages/explore/TmdbShowDetailPage'
import TmdbMoviesPage from '../pages/explore/TmdbMoviesPage'
import MikanPage from '../pages/explore/MikanPage'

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
      {
        path: 'movies',
        element: <MediaListPage />,
      },
      {
        path: 'shows',
        element: <MediaListPage />,
      },
      {
        path: 'music',
        element: <MediaListPage />,
      },
      {
        path: 'photos',
        element: <MediaListPage />,
      },
      {
        path: 'media/:id',
        element: <MediaDetailPage />,
      },
      // 探索发现
      {
        path: 'explore/tmdb-hot',
        element: <TmdbHotPage />,
      },
      {
        path: 'explore/tmdb-hot/:id',
        element: <TmdbShowDetailPage />,
      },
      {
        path: 'explore/tmdb-movies',
        element: <TmdbMoviesPage />,
      },
      {
        path: 'explore/mikan',
        element: <MikanPage />,
      },
      {
        path: 'settings',
        element: <SettingsPage />,
      },
      // 系统管理
      {
        path: 'admin/users',
        element: <AdminUsersPage />,
      },
      {
        path: 'admin/library',
        element: <AdminLibraryPage />,
      },
      {
        path: 'admin/settings',
        element: <AdminSettingsPage />,
      },
    ],
  },
])

// RouterProvider 组件
export function RouterProvider() {
  return <_RouterProvider router={router} />
}
