import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/AuthContext'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card'
import { ArrowLeft, Save, LogOut, User } from 'lucide-react'

export function ProfilePage() {
  const { user, updateProfile, changePassword, signOut } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [nickname, setNickname] = useState(user?.nickname || '')
  const [email, setEmail] = useState(user?.email || '')
  const [saving, setSaving] = useState(false)

  // Password change
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')

  const handleSaveProfile = async () => {
    if (!nickname.trim()) return
    setSaving(true)
    try {
      await updateProfile({ nickname: nickname.trim(), email: email.trim() })
      toast({ title: '个人信息已更新', variant: 'success' })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '更新失败'
      toast({ title: message, variant: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async () => {
    setPasswordError('')
    if (!oldPassword) { setPasswordError('请输入原密码'); return }
    if (newPassword.length < 8) { setPasswordError('新密码至少8位'); return }
    if (newPassword !== confirmPassword) { setPasswordError('两次密码输入不一致'); return }

    try {
      await changePassword(oldPassword, newPassword)
      toast({ title: '密码已修改', variant: 'success' })
      setOldPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '修改失败'
      setPasswordError(message)
    }
  }

  const handleSignOut = () => {
    signOut()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-lg mx-auto">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ArrowLeft size={16} /> 返回
        </button>

        <div className="space-y-6">
          {/* Profile */}
          <Card>
            <CardHeader>
              <CardTitle>个人信息</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-center mb-4">
                <div className="w-20 h-20 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 text-2xl font-bold">
                  {user?.nickname?.charAt(0) || '?'}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">昵称</label>
                <Input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">邮箱</label>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} disabled />
              </div>
            </CardContent>
            <CardFooter>
              <Button onClick={handleSaveProfile} disabled={saving}>
                <Save size={16} /> {saving ? '保存中...' : '保存'}
              </Button>
            </CardFooter>
          </Card>

          {/* Change Password */}
          <Card>
            <CardHeader>
              <CardTitle>修改密码</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">原密码</label>
                <Input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} placeholder="输入原密码" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">新密码</label>
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="至少8位，含字母和数字" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">确认新密码</label>
                <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="再次输入新密码" />
              </div>
              {passwordError && <p className="text-sm text-red-500">{passwordError}</p>}
            </CardContent>
            <CardFooter>
              <Button onClick={handleChangePassword} variant="outline">修改密码</Button>
            </CardFooter>
          </Card>

          {/* Logout */}
          <Button variant="destructive" className="w-full" onClick={handleSignOut}>
            <LogOut size={16} /> 退出登录
          </Button>
        </div>
      </div>
    </div>
  )
}
