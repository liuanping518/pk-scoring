import { useState, useEffect, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '@/stores/AuthContext'
import { mockDb } from '@/services/mockDb'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Clock } from 'lucide-react'

export function LoginPage() {
  const [identifier, setIdentifier] = useState('wang@example.com')
  const [password, setPassword] = useState('12345678')
  const [loading, setLoading] = useState(false)
  const [locked, setLocked] = useState(false)
  const [lockSeconds, setLockSeconds] = useState(0)
  const { signIn } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  // Check lockout status on mount and when identifier changes
  useEffect(() => {
    if (!identifier) return
    const status = mockDb.auth.checkLockout(identifier)
    if (status?.locked) {
      setLocked(true)
      setLockSeconds(status.remainingSeconds || 0)
    } else {
      setLocked(false)
      setLockSeconds(0)
    }
  }, [identifier])

  // Countdown timer
  useEffect(() => {
    if (!locked || lockSeconds <= 0) return
    const timer = setInterval(() => {
      setLockSeconds(prev => {
        if (prev <= 1) {
          setLocked(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [locked, lockSeconds])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (locked) return
    setLoading(true)
    try {
      await signIn(identifier, password)
      toast({ title: '登录成功', variant: 'success' })
      navigate('/projects')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '登录失败'
      toast({ title: message, variant: 'error' })
      // Re-check lockout after failed attempt
      const status = mockDb.auth.checkLockout(identifier)
      if (status?.locked) {
        setLocked(true)
        setLockSeconds(status.remainingSeconds || 0)
      }
    } finally {
      setLoading(false)
    }
  }

  const formatCountdown = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-indigo-50">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-primary-600 flex items-center justify-center text-white font-bold text-lg mb-3">
            PK
          </div>
          <CardTitle>登录</CardTitle>
          <CardDescription>课程现场 PK 评分记分统计系统</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">邮箱 / 手机号</label>
              <Input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="请输入邮箱或手机号"
                required
                disabled={locked}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">密码</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                required
                disabled={locked}
              />
            </div>
            {locked && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 animate-fade-in">
                <Clock size={16} />
                <span>账号已锁定，请等待 <strong>{formatCountdown(lockSeconds)}</strong> 后重试</span>
              </div>
            )}
            <Button type="submit" className="w-full" disabled={loading || locked}>
              {locked ? `锁定中 ${formatCountdown(lockSeconds)}` : loading ? '登录中...' : '登录'}
            </Button>
          </CardContent>
        </form>
        <CardFooter className="justify-center">
          <p className="text-sm text-gray-500">
            还没有账号？{' '}
            <Link to="/register" className="text-primary-600 hover:underline font-medium">
              注册账号
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}
