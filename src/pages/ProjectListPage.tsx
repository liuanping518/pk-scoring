import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/stores/AuthContext'
import { mockDb } from '@/services/mockDb'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/layout/EmptyState'
import { Plus, Search, Users, FolderOpen, Clock } from 'lucide-react'
import { formatDate } from '@/lib/formatters'
import type { Project } from '@/types/app'

export function ProjectListPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', user?.id, search],
    queryFn: async () => {
      if (!user) return []
      const list = await mockDb.projects.list(user.id)
      const filtered = list.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))
      const enriched = await Promise.all(
        filtered.map(async p => {
          const members = await mockDb.members.list(p.id)
          const groups = await mockDb.groups.list(p.id)
          return { ...p, memberCount: members.length, groupCount: groups.length }
        })
      )
      return enriched
    },
    enabled: !!user,
  })

  const handleProjectClick = (projectId: string) => {
    navigate(`/projects/${projectId}/score`)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">PK 记分系统</h1>
            <p className="text-sm text-gray-500">欢迎，{user?.nickname}</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate('/profile')}>个人中心</Button>
            <Button variant="outline" size="sm" onClick={() => { signOut(); navigate('/login') }}>退出</Button>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Search + Create */}
        <div className="flex items-center gap-3 mb-6">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input
              className="pl-9"
              placeholder="搜索项目..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button onClick={() => navigate('/projects/new')}>
            <Plus size={16} />
            创建项目
          </Button>
        </div>

        {/* Project list */}
        {projects.length === 0 ? (
          <EmptyState
            icon={<FolderOpen size={32} className="text-gray-400" />}
            title={search ? '没有找到匹配的项目' : '还没有项目'}
            description={search ? '尝试其他关键词' : '点击创建第一个项目，开始记分'}
            action={
              !search ? (
                <Button onClick={() => navigate('/projects/new')}>
                  <Plus size={16} /> 创建项目
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-3">
            {projects.map((project: Project & { memberCount: number; groupCount: number }) => (
              <Card
                key={project.id}
                className="cursor-pointer hover:shadow-md hover:border-primary-300 transition-all active:scale-[0.99]"
                onClick={() => handleProjectClick(project.id)}
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-gray-900 truncate">{project.name}</h3>
                      {project.description && (
                        <p className="text-sm text-gray-500 mt-1 line-clamp-1">{project.description}</p>
                      )}
                      <div className="flex items-center gap-4 mt-3">
                        <span className="flex items-center gap-1.5 text-xs text-gray-500">
                          <Users size={14} />
                          {project.memberCount} 位成员
                        </span>
                        <span className="flex items-center gap-1.5 text-xs text-gray-500">
                          <FolderOpen size={14} />
                          {project.groupCount} 个小组
                        </span>
                        <span className="flex items-center gap-1.5 text-xs text-gray-500">
                          <Clock size={14} />
                          创建于 {formatDate(project.created_at)}
                        </span>
                      </div>
                    </div>
                    <Badge variant="success" className="ml-3 shrink-0">进行中</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
