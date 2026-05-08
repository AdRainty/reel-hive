import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'

// 当前用户信息
export interface CurrentUser {
  user_id: number
  username: string
  role: string
}

interface AuthState {
  user: CurrentUser | null
  loading: boolean
  isAdmin: boolean
  token: string | null
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  isAdmin: false,
  token: null,
  refresh: async () => {},
})

// 在组件外提供 token 读取，保留向后兼容（fetch 调用仍需要）
export function getToken(): string | null {
  return localStorage.getItem('token')
}

// AuthProvider 挂载时调用 /api/v1/user/me 验证 JWT 有效性
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const token = localStorage.getItem('token')
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }

    try {
      const res = await fetch('/api/v1/user/me', {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        // Token 过期或无效，清除本地状态
        localStorage.removeItem('token')
        localStorage.removeItem('role')
        localStorage.removeItem('username')
        setUser(null)
        setLoading(false)
        return
      }

      const data: CurrentUser = await res.json()
      // 同步写入 localStorage
      localStorage.setItem('role', data.role)
      localStorage.setItem('username', data.username)
      setUser(data)
    } catch {
      // 网络错误时保留现有状态
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const value: AuthState = {
    user,
    loading,
    isAdmin: user?.role === 'admin',
    token: localStorage.getItem('token'),
    refresh,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
