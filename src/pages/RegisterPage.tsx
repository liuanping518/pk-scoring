import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '@/stores/AuthContext'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function RegisterPage() {
  const [nickname, setNickname] = useState('')
  const [registerType, setRegisterType] = useState<'email' | 'phone'>('email')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { signUp } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!nickname.trim()) { setError('请输入昵称'); return }
    if (password.length < 8) { setError('密码至少8位'); return }
    if (!/[a-zA-Z]/.test(password)) { setError('密码需包含字母'); return }
    if (!/[0-9]/.test(password)) { setError('密码需包含数字'); return }
    if (password !== confirmPassword) { setError('两次密码输入不一致'); return }

    if (registerType === 'email') {
      if (!email.trim()) { setError('请输入邮箱'); return }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('请输入有效的邮箱地址'); return }
    } else {
      if (!phone.trim()) { setError('请输入手机号'); return }
      if (!/^1\d{10}$/.test(phone)) { setError('请输入有效的中国手机号（1开头的11位数字）'); return }
    }

    setLoading(true)
    try {
      const identifier = registerType === 'email' ? email : phone
      await signUp(identifier, password, nickname, registerType === 'email' ? phone : undefined)
      toast({ title: '注册成功', variant: 'success' })
      navigate('/projects')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '注册失败'
      setError(message)
      toast({ title: message, variant: 'error' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-indigo-50">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-primary-600 flex items-center justify-center text-white font-bold text-lg mb-3">
            PK
          </div>
          <CardTitle>注册账号</CardTitle>
          <CardDescription>创建您的记分系统账号</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">昵称</label>
              <Input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="请输入昵称（1-20字）" required />
            </div>

            {/* Register type toggle */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">注册方式</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRegisterType('email')}
                  className={cn(
                    'flex-1 py-2 rounded-lg text-sm font-medium border transition-colors',
                    registerType === 'email'
                      ? 'border-primary-500 bg-primary-50 text-primary-700'
                      : 'border-gray-300 text-gray-600 hover:border-gray-400'
                  )}
                >
                  邮箱注册
                </button>
                <button
                  type="button"
                  onClick={() => setRegisterType('phone')}
                  className={cn(
                    'flex-1 py-2 rounded-lg text-sm font-medium border transition-colors',
                    registerType === 'phone'
                      ? 'border-primary-500 bg-primary-50 text-primary-700'
                      : 'border-gray-300 text-gray-600 hover:border-gray-400'
                  )}
                >
                  手机号注册
                </button>
              </div>
            </div>

            {registerType === 'email' ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">邮箱</label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="请输入邮箱" required />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">手机号</label>
                <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="请输入11位手机号" maxLength={11} required />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">密码</label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少8位，包含字母和数字" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">确认密码</label>
              <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="请再次输入密码" required />
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? '注册中...' : '注册'}
            </Button>
          </CardContent>
        </form>
        <CardFooter className="justify-center">
          <p className="text-sm text-gray-500">
            已有账号？{' '}
            <Link to="/login" className="text-primary-600 hover:underline font-medium">
              直接登录
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}
