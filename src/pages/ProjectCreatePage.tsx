import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/AuthContext'
import { mockDb } from '@/services/mockDb'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card'
import { ArrowLeft } from 'lucide-react'

export function ProjectCreatePage() {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('请输入项目名称')
      return
    }
    if (!user) return

    setLoading(true)
    try {
      const project = await mockDb.projects.create(name.trim(), description.trim(), user.id)
      toast({ title: '项目创建成功', variant: 'success' })
      navigate(`/projects/${project.id}/groups`)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '创建失败'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-lg mx-auto">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ArrowLeft size={16} /> 返回
        </button>
        <Card>
          <CardHeader>
            <CardTitle>创建项目</CardTitle>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">项目名称 *</label>
                <Input
                  value={name}
                  onChange={(e) => { setName(e.target.value); setError('') }}
                  placeholder="例如：第3期训练营"
                  maxLength={30}
                  required
                />
                <p className="text-xs text-gray-400 mt-1">{name.length}/30</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">项目描述</label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="选填，简要描述项目内容"
                  maxLength={200}
                  rows={3}
                />
                <p className="text-xs text-gray-400 mt-1">{description.length}/200</p>
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
            </CardContent>
            <CardFooter className="gap-3">
              <Button type="button" variant="outline" onClick={() => navigate(-1)}>取消</Button>
              <Button type="submit" className="flex-1" disabled={loading}>
                {loading ? '创建中...' : '创建项目'}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  )
}
