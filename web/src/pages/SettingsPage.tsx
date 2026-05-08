import { useState, useEffect, type FormEvent } from 'react'

interface UserProfile {
  id: number
  username: string
  email: string
  avatar: string
  role: string
  created_at: string
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  // 资料编辑状态
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMsg, setProfileMsg] = useState('')

  // 头像状态
  const [uploading, setUploading] = useState(false)
  const [avatarMsg, setAvatarMsg] = useState('')

  // 密码修改状态
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordMsg, setPasswordMsg] = useState('')

  useEffect(() => {
    fetchProfile()
  }, [])

  const fetchProfile = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/user/profile', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data = await res.json()
      setProfile(data)
      setUsername(data.username || '')
      setEmail(data.email || '')
    } catch {
      // 静默失败
    } finally {
      setLoading(false)
    }
  }

  // 更新资料
  const handleUpdateProfile = async (e: FormEvent) => {
    e.preventDefault()
    setProfileMsg('')
    setProfileSaving(true)

    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username, email }),
      })
      const data = await res.json()
      if (!res.ok) {
        setProfileMsg(data.error || '更新失败')
      } else {
        setProfileMsg('资料更新成功')
        setProfile(data)
      }
    } catch {
      setProfileMsg('网络错误')
    } finally {
      setProfileSaving(false)
    }
  }

  // 上传头像
  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setAvatarMsg('')
    setUploading(true)

    try {
      const token = localStorage.getItem('token')
      const formData = new FormData()
      formData.append('avatar', file)

      const res = await fetch('/api/v1/user/avatar', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) {
        setAvatarMsg(data.error || '上传失败')
      } else {
        setAvatarMsg('头像上传成功')
        // 刷新 profile
        fetchProfile()
      }
    } catch {
      setAvatarMsg('网络错误')
    } finally {
      setUploading(false)
    }
  }

  // 修改密码
  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPasswordMsg('')

    if (newPassword !== confirmPassword) {
      setPasswordMsg('两次输入的新密码不一致')
      return
    }
    if (newPassword.length < 6) {
      setPasswordMsg('新密码长度不能少于 6 位')
      return
    }

    setPasswordSaving(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/v1/user/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          old_password: oldPassword,
          new_password: newPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setPasswordMsg(data.error || '修改失败')
      } else {
        setPasswordMsg('密码修改成功')
        setOldPassword('')
        setNewPassword('')
        setConfirmPassword('')
      }
    } catch {
      setPasswordMsg('网络错误')
    } finally {
      setPasswordSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-bg-hover rounded-lg" />
        <div className="h-40 bg-bg-hover rounded-2xl" />
        <div className="h-40 bg-bg-hover rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-text-primary">个人设置</h1>

      {/* 资料编辑 */}
      <section className="bg-bg-surface rounded-2xl border border-border-color p-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">编辑资料</h2>
        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              用户名
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
              minLength={3}
              maxLength={32}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              邮箱
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
              placeholder="输入邮箱（可选）"
            />
          </div>

          {profileMsg && (
            <div
              className={`px-4 py-3 rounded-xl text-sm ${
                profileMsg.includes('成功')
                  ? 'bg-green-500/10 text-green-500'
                  : 'bg-red-500/10 text-red-500'
              }`}
            >
              {profileMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={profileSaving}
            className="px-6 py-2.5 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {profileSaving ? '保存中...' : '保存修改'}
          </button>
        </form>
      </section>

      {/* 头像上传 */}
      <section className="bg-bg-surface rounded-2xl border border-border-color p-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">头像设置</h2>
        <div className="flex items-center gap-5">
          {/* 当前头像 */}
          <div className="w-16 h-16 rounded-full bg-bg-hover flex items-center justify-center overflow-hidden flex-shrink-0">
            {profile?.avatar ? (
              <img
                src={profile.avatar}
                alt="avatar"
                className="w-full h-full object-cover"
              />
            ) : (
              <svg
                className="w-8 h-8 text-text-secondary"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            )}
          </div>

          <div className="flex-1">
            <label className="inline-block px-4 py-2 rounded-xl bg-bg-base border border-border-color text-sm text-text-primary cursor-pointer hover:bg-bg-hover transition-colors">
              {uploading ? '上传中...' : '选择图片'}
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadAvatar}
                className="hidden"
                disabled={uploading}
              />
            </label>
            <p className="text-xs text-text-secondary mt-1">支持 JPG、PNG 格式，最大 2MB</p>
          </div>
        </div>
        {avatarMsg && (
          <div
            className={`mt-4 px-4 py-3 rounded-xl text-sm ${
              avatarMsg.includes('成功')
                ? 'bg-green-500/10 text-green-500'
                : 'bg-red-500/10 text-red-500'
            }`}
          >
            {avatarMsg}
          </div>
        )}
      </section>

      {/* 修改密码 */}
      <section className="bg-bg-surface rounded-2xl border border-border-color p-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">修改密码</h2>
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              当前密码
            </label>
            <input
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
              placeholder="输入当前密码"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              新密码
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
              placeholder="输入新密码（至少 6 位）"
              required
              minLength={6}
              maxLength={64}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              确认新密码
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-border-color bg-bg-base text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-colors"
              placeholder="再次输入新密码"
              required
              minLength={6}
              maxLength={64}
            />
          </div>

          {passwordMsg && (
            <div
              className={`px-4 py-3 rounded-xl text-sm ${
                passwordMsg.includes('成功')
                  ? 'bg-green-500/10 text-green-500'
                  : 'bg-red-500/10 text-red-500'
              }`}
            >
              {passwordMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={passwordSaving}
            className="px-6 py-2.5 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {passwordSaving ? '保存中...' : '修改密码'}
          </button>
        </form>
      </section>
    </div>
  )
}
