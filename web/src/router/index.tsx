import { createBrowserRouter } from 'react-router-dom'
import { RouterProvider as _RouterProvider } from 'react-router-dom'
import Layout from '../components/Layout'
import HomePage from '../pages/Home'

// 路由配置
const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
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
