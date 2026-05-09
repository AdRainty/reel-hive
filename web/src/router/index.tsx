import { createBrowserRouter } from 'react-router-dom'
import { RouterProvider as _RouterProvider } from 'react-router-dom'
import Layout from '../components/Layout'
import HomePage from '../pages/Home'
import LoginPage from '../pages/auth/LoginPage'
import MediaListPage from '../pages/media/MediaListPage'
import MediaDetailPage from '../pages/media/MediaDetailPage'
import PlayPage from '../pages/media/PlayPage'
import AdminUsersPage from '../pages/admin/AdminUsersPage'
import AdminLibraryPage from '../pages/admin/AdminLibraryPage'
import AdminSettingsPage from '../pages/admin/AdminSettingsPage'
import SettingsPage from '../pages/SettingsPage'
import TmdbHotPage from '../pages/explore/TmdbHotPage'
import TmdbShowDetailPage from '../pages/explore/TmdbShowDetailPage'
import TmdbMoviesPage from '../pages/explore/TmdbMoviesPage'
import TmdbMovieDetailPage from '../pages/explore/TmdbMovieDetailPage'
import MikanPage from '../pages/explore/MikanPage'
import AdminCollectionsPage from '../pages/admin/AdminCollectionsPage'
import CollectionDetailPage from '../pages/media/CollectionDetailPage'

// 路由配置
const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: <Layout />,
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
      {
        path: 'media/:id/play',
        element: <PlayPage />,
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
        path: 'explore/tmdb-movies/:id',
        element: <TmdbMovieDetailPage />,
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
      {
        path: 'admin/collections',
        element: <AdminCollectionsPage />,
      },
      {
        path: 'collections/:id',
        element: <CollectionDetailPage />,
      },
    ],
  },
])

// RouterProvider 组件
export function RouterProvider() {
  return <_RouterProvider router={router} />
}
