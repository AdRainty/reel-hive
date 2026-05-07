import { useState, useEffect } from 'react'

interface User {
  id: number
  username: string
  email: string
  role: string
  created_at: string
}

const roleLabels: Record<string, string> = {
  admin: '管理员',
  member: '普通用户',
  guest: '访客',
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/users?page=1&page_size=50', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data = await res.json()
      setUsers(data.items || [])
    } catch {
      // 静默失败
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  const handleRoleChange = async (userId: number, newRole: string) => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/users/${userId}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: newRole }),
      })
      if (res.ok) fetchUsers()
    } catch {
      // 静默失败
    }
  }

  const handleDelete = async (userId: number) => {
    if (!confirm('确定要删除此用户吗？')) return
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/v1/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) fetchUsers()
    } catch {
      // 静默失败
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-text-primary mb-6">用户管理</h1>

      {loading ? (
        <div className="animate-pulse space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 bg-bg-hover rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="bg-bg-surface rounded-2xl border border-border-color overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border-color text-text-secondary">
                <th className="text-left px-6 py-3 font-medium">用户名</th>
                <th className="text-left px-6 py-3 font-medium">邮箱</th>
                <th className="text-left px-6 py-3 font-medium">角色</th>
                <th className="text-left px-6 py-3 font-medium">注册时间</th>
                <th className="text-right px-6 py-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-border-color last:border-0">
                  <td className="px-6 py-4 font-medium text-text-primary">{user.username}</td>
                  <td className="px-6 py-4 text-text-secondary">{user.email || '-'}</td>
                  <td className="px-6 py-4">
                    <select
                      value={user.role}
                      onChange={(e) => handleRoleChange(user.id, e.target.value)}
                      className="px-2 py-1 rounded-lg border border-border-color bg-bg-base text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                    >
                      {Object.entries(roleLabels).map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-6 py-4 text-text-secondary">
                    {new Date(user.created_at).toLocaleDateString('zh-CN')}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleDelete(user.id)}
                      className="text-red-500 hover:text-red-600 text-sm"
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.length === 0 && (
            <div className="py-12 text-center text-text-secondary">暂无用户</div>
          )}
        </div>
      )}
    </div>
  )
}
