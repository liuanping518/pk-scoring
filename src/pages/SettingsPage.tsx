import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/stores/AuthContext'
import { mockDb } from '@/services/mockDb'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { EmptyState } from '@/components/layout/EmptyState'
import { Settings, Users, UserPlus, Trash2, Edit3, Save, X, LogOut, Eraser } from 'lucide-react'
import { CLEAR_PASSWORD } from '@/lib/constants'
import type { ProjectMemberRole } from '@/types/app'

export function SettingsPage() {
  const { projectId = '' } = useParams<{ projectId: string }>()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => mockDb.projects.get(projectId),
  })

  const { data: members = [] } = useQuery({
    queryKey: ['members', projectId],
    queryFn: () => mockDb.members.list(projectId),
  })

  const { data: userRole } = useQuery({
    queryKey: ['userRole', projectId, user?.id],
    queryFn: () => user ? mockDb.projects.getUserRole(projectId, user.id) : null,
    enabled: !!user,
  })

  // Edit project
  const [editName, setEditName] = useState(project?.name || '')
  const [editDesc, setEditDesc] = useState(project?.description || '')
  const [saving, setSaving] = useState(false)

  // Add member
  const [addEmail, setAddEmail] = useState('')
  const [addRole, setAddRole] = useState<ProjectMemberRole>('editor')
  const [addOpen, setAddOpen] = useState(false)
  const [addError, setAddError] = useState('')

  // Delete confirm
  const [deleteOpen, setDeleteOpen] = useState(false)

  // Clear scores
  const [clearOpen, setClearOpen] = useState(false)
  const [clearPassword, setClearPassword] = useState('')
  const [clearError, setClearError] = useState('')

  const handleSaveProject = async () => {
    if (!editName.trim()) return
    setSaving(true)
    try {
      await mockDb.projects.update(projectId, { name: editName.trim(), description: editDesc.trim() })
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      toast({ title: '项目信息已更新', variant: 'success' })
    } catch (err: unknown) {
      toast({ title: '更新失败', variant: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const handleAddMember = async () => {
    const foundUsers = await mockDb.members.searchUsers(addEmail)
    const foundUser = foundUsers.find(u => u.email === addEmail)
    if (!foundUser) {
      setAddError('未找到该用户')
      return
    }
    try {
      await mockDb.members.addUser(projectId, foundUser.id, addRole)
      queryClient.invalidateQueries({ queryKey: ['members', projectId] })
      toast({ title: '成员已添加', variant: 'success' })
      setAddOpen(false)
      setAddEmail('')
      setAddError('')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '添加失败'
      setAddError(message)
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    try {
      await mockDb.members.remove(memberId)
      queryClient.invalidateQueries({ queryKey: ['members', projectId] })
      toast({ title: '成员已移除', variant: 'success' })
    } catch (err: unknown) {
      toast({ title: '移除失败', variant: 'error' })
    }
  }

  const handleUpdateRole = async (memberId: string, role: string) => {
    try {
      await mockDb.members.updateRole(memberId, role)
      queryClient.invalidateQueries({ queryKey: ['members', projectId] })
      toast({ title: '角色已更新', variant: 'success' })
    } catch (err: unknown) {
      toast({ title: '更新失败', variant: 'error' })
    }
  }

  const handleDeleteProject = async () => {
    try {
      await mockDb.projects.delete(projectId)
      toast({ title: '项目已删除', variant: 'success' })
      navigate('/projects')
    } catch (err: unknown) {
      toast({ title: '删除失败', variant: 'error' })
    }
  }

  const handleClearScores = async () => {
    if (clearPassword !== CLEAR_PASSWORD) {
      setClearError('密码错误')
      return
    }
    try {
      const count = await mockDb.scores.clearAll(projectId)
      toast({ title: `已清空 ${count} 条记分记录`, variant: 'success' })
      setClearOpen(false)
      setClearPassword('')
      setClearError('')
    } catch (err: unknown) {
      toast({ title: '清空失败', variant: 'error' })
    }
  }

  const roleLabel: Record<string, string> = { owner: '所有者', editor: '编辑者', viewer: '查看者' }

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-gray-900">项目设置</h2>

      {/* Project Info */}
      <Card>
        <CardHeader>
          <CardTitle>项目信息</CardTitle>
          <CardDescription>编辑项目名称和描述</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">项目名称</label>
            <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={30} disabled={userRole !== 'owner'} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">项目描述</label>
            <Textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} maxLength={200} rows={3} disabled={userRole !== 'owner'} />
          </div>
        </CardContent>
        {userRole === 'owner' && (
          <CardFooter>
            <Button onClick={handleSaveProject} disabled={saving}>
              <Save size={16} /> {saving ? '保存中...' : '保存'}
            </Button>
          </CardFooter>
        )}
      </Card>

      {/* Members */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>项目成员</CardTitle>
            <CardDescription>管理项目协作成员</CardDescription>
          </div>
          {userRole === 'owner' && (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <UserPlus size={16} /> 添加成员
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <EmptyState title="暂无成员" className="py-8" />
          ) : (
            <div className="space-y-3">
              {members.map(member => (
                <div key={member.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 text-sm font-medium">
                      {member.user?.nickname?.charAt(0) || '?'}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{member.user?.nickname || '未知'}</p>
                      <p className="text-xs text-gray-400">{member.user?.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {userRole === 'owner' && member.role !== 'owner' ? (
                      <select
                        value={member.role}
                        onChange={(e) => handleUpdateRole(member.id, e.target.value)}
                        className="h-7 rounded border border-gray-300 px-2 text-xs"
                      >
                        <option value="editor">编辑者</option>
                        <option value="viewer">查看者</option>
                      </select>
                    ) : (
                      <Badge variant={member.role === 'owner' ? 'default' : member.role === 'editor' ? 'success' : 'secondary'}>
                        {roleLabel[member.role]}
                      </Badge>
                    )}
                    {userRole === 'owner' && member.role !== 'owner' && (
                      <button onClick={() => handleRemoveMember(member.id)} className="p-1 text-gray-400 hover:text-red-500">
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle>快捷操作</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {userRole === 'owner' && (
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => navigate(`/projects/${projectId}/groups`)}
            >
              <Users size={16} /> 管理小组
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => navigate(`/projects/${projectId}/records`)}
          >
            <Settings size={16} /> 积分记录
          </Button>
          <Button variant="outline" className="w-full justify-start" onClick={() => navigate('/profile')}>
            <UserPlus size={16} /> 个人中心
          </Button>
          {userRole === 'owner' && (
            <>
              <Button
                variant="outline"
                className="w-full justify-start text-orange-600 border-orange-200 hover:bg-orange-50"
                onClick={() => { setClearOpen(true); setClearPassword(''); setClearError('') }}
              >
                <Eraser size={16} /> 一键清零分数
              </Button>
              <Button
                variant="destructive"
                className="w-full justify-start"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={16} /> 删除项目
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* Add Member Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogHeader>
          <DialogTitle>添加成员</DialogTitle>
          <DialogDescription>输入用户邮箱搜索并添加</DialogDescription>
        </DialogHeader>
        <CardContent className="space-y-3">
          <Input value={addEmail} onChange={(e) => { setAddEmail(e.target.value); setAddError('') }} placeholder="输入邮箱" />
          <select
            value={addRole}
            onChange={(e) => setAddRole(e.target.value as ProjectMemberRole)}
            className="w-full h-10 rounded-lg border border-gray-300 px-3 text-sm"
          >
            <option value="editor">编辑者</option>
            <option value="viewer">查看者</option>
          </select>
          {addError && <p className="text-sm text-red-500">{addError}</p>}
        </CardContent>
        <DialogFooter>
          <Button variant="outline" onClick={() => setAddOpen(false)}>取消</Button>
          <Button onClick={handleAddMember}>添加</Button>
        </DialogFooter>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogHeader>
          <DialogTitle>确认删除</DialogTitle>
          <DialogDescription>
            确定要删除项目「{project?.name}」吗？删除后所有记分数据将无法恢复。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setDeleteOpen(false)}>取消</Button>
          <Button variant="destructive" onClick={handleDeleteProject}>确认删除</Button>
        </DialogFooter>
      </Dialog>

      {/* Clear Scores */}
      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogHeader>
          <DialogTitle>一键清零分数</DialogTitle>
          <DialogDescription>
            此操作将清空项目「{project?.name}」的 <strong>全部记分记录</strong>，不可恢复。请输入密码确认。
          </DialogDescription>
        </DialogHeader>
        <CardContent>
          <input
            type="password"
            value={clearPassword}
            onChange={(e) => { setClearPassword(e.target.value); setClearError('') }}
            placeholder="请输入清零密码"
            className="w-full h-10 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            onKeyDown={(e) => { if (e.key === 'Enter') handleClearScores() }}
          />
          {clearError && <p className="text-sm text-red-500 mt-2">{clearError}</p>}
        </CardContent>
        <DialogFooter>
          <Button variant="outline" onClick={() => setClearOpen(false)}>取消</Button>
          <Button variant="destructive" onClick={handleClearScores} disabled={!clearPassword}>
            确认清空
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  )
}
