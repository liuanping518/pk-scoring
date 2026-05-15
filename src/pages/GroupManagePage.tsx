import { useState, useMemo, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { mockDb } from '@/services/mockDb'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { EmptyState } from '@/components/layout/EmptyState'
import { cn } from '@/lib/utils'
import { Plus, Edit3, Trash2, Users, Upload, UserPlus, X, GripVertical, FileUp } from 'lucide-react'
import type { Group, GroupMember } from '@/types/app'

export function GroupManagePage() {
  const { projectId = '' } = useParams<{ projectId: string }>()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [groups, setGroups] = useState(() => mockDb.groups.list(projectId))
  const [showCreate, setShowCreate] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [editGroupId, setEditGroupId] = useState('')
  const [editGroupName, setEditGroupName] = useState('')
  const [deleteGroupId, setDeleteGroupId] = useState('')
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [expandedGroup, setExpandedGroup] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const [importGroupId, setImportGroupId] = useState('')
  const [importText, setImportText] = useState('')
  const [addMemberGroupId, setAddMemberGroupId] = useState('')
  const [newMemberName, setNewMemberName] = useState('')
  const [editMemberId, setEditMemberId] = useState('')
  const [editMemberName, setEditMemberName] = useState('')
  const [importTab, setImportTab] = useState<'text' | 'csv'>('text')
  const [csvPreviewNames, setCsvPreviewNames] = useState<string[]>([])

  const refresh = () => setGroups(mockDb.groups.list(projectId))

  const handleCreate = () => {
    if (!newGroupName.trim()) return
    mockDb.groups.create(projectId, newGroupName.trim())
    toast({ title: '小组已创建', variant: 'success' })
    setNewGroupName('')
    setShowCreate(false)
    refresh()
  }

  const handleEdit = (groupId: string) => {
    if (!editGroupName.trim()) return
    mockDb.groups.update(groupId, { name: editGroupName.trim() })
    toast({ title: '组名已更新', variant: 'success' })
    setEditGroupId('')
    refresh()
  }

  const handleDelete = (groupId: string) => {
    mockDb.groups.delete(groupId)
    toast({ title: '小组已删除', variant: 'success' })
    setDeleteConfirmOpen(false)
    setDeleteGroupId('')
    refresh()
  }

  const handleImport = () => {
    if (importTab === 'text') {
      if (!importText.trim()) return
      const result = mockDb.groupMembers.importFromText(importGroupId, importText.trim())
      toast({ title: `导入了 ${result.length} 名成员`, variant: 'success' })
      setImportOpen(false)
      setImportText('')
    } else {
      if (csvPreviewNames.length === 0) return
      let imported = 0
      for (const name of csvPreviewNames) {
        try { mockDb.groupMembers.add(importGroupId, name); imported++ } catch { /* duplicate */ }
      }
      toast({ title: `导入了 ${imported} 名成员`, variant: 'success' })
      setImportOpen(false)
      setCsvPreviewNames([])
      setImportTab('text')
    }
    refresh()
  }

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      if (!text) return
      // Parse CSV: first column per line is the name
      const names = text
        .split(/\r?\n/)
        .map(line => {
          // Handle quoted values: "Name,With,Commas", value2
          const firstCol = line.match(/^"([^"]*)"|^([^,]*)/)?.[1] || line.match(/^"([^"]*)"|^([^,]*)/)?.[2] || ''
          return firstCol.trim()
        })
        .filter(n => n.length > 0 && !/^[\s,]+$/.test(n))
      setCsvPreviewNames(names)
    }
    reader.readAsText(file)
    // Reset file input
    e.target.value = ''
  }

  const handleAddMember = (groupId: string) => {
    if (!newMemberName.trim()) return
    try {
      mockDb.groupMembers.add(groupId, newMemberName.trim())
      toast({ title: '成员已添加', variant: 'success' })
      setNewMemberName('')
      setAddMemberGroupId('')
      refresh()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '添加失败'
      toast({ title: message, variant: 'error' })
    }
  }

  const handleRenameMember = (memberId: string) => {
    if (!editMemberName.trim()) return
    mockDb.groupMembers.update(memberId, editMemberName.trim())
    toast({ title: '已重命名', variant: 'success' })
    setEditMemberId('')
    refresh()
  }

  const handleRemoveMember = (memberId: string) => {
    mockDb.groupMembers.remove(memberId)
    toast({ title: '成员已移除', variant: 'success' })
    refresh()
  }

  const getMembers = (groupId: string): GroupMember[] => {
    return mockDb.groupMembers.list(groupId)
  }

  const moveGroup = (index: number, direction: -1 | 1) => {
    const newGroups = [...groups]
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= newGroups.length) return
    const ids = newGroups.map(g => g.id)
    const temp = ids[index]
    ids[index] = ids[targetIndex]
    ids[targetIndex] = temp
    mockDb.groups.reorder(ids)
    refresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-gray-900">小组管理</h2>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> 添加小组
        </Button>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={<Users size={32} className="text-gray-400" />}
          title="暂无小组"
          description="添加小组并导入成员，开始记分"
          action={
            <Button onClick={() => setShowCreate(true)}>
              <Plus size={16} /> 添加小组
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {groups.map((group, i) => (
            <Card key={group.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <button onClick={() => moveGroup(i, -1)} className="text-gray-300 hover:text-gray-600" title="上移">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m18 15-6-6-6 6"/></svg>
                    </button>
                    <button onClick={() => moveGroup(i, 1)} className="text-gray-300 hover:text-gray-600" title="下移">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6"/></svg>
                    </button>
                    {editGroupId === group.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <Input
                          value={editGroupName}
                          onChange={(e) => setEditGroupName(e.target.value)}
                          className="h-8 text-sm flex-1"
                          autoFocus
                          onKeyDown={(e) => e.key === 'Enter' && handleEdit(group.id)}
                        />
                        <Button size="sm" onClick={() => handleEdit(group.id)}>保存</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditGroupId('')}><X size={16} /></Button>
                      </div>
                    ) : (
                      <span className="text-sm font-semibold text-gray-900">{group.name}</span>
                    )}
                    <button
                      onClick={() => setExpandedGroup(expandedGroup === group.id ? '' : group.id)}
                      className="text-xs text-primary-600"
                    >
                      {expandedGroup === group.id ? '收起' : '展开'} ({getMembers(group.id).length}人)
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => { setEditGroupId(group.id); setEditGroupName(group.name) }}
                      className="p-1.5 text-gray-400 hover:text-primary-600 rounded"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      onClick={() => { setDeleteGroupId(group.id); setDeleteConfirmOpen(true) }}
                      className="p-1.5 text-gray-400 hover:text-red-500 rounded"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Expanded members */}
                {expandedGroup === group.id && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <div className="flex items-center gap-2 mb-3">
                      <Input
                        placeholder="成员姓名"
                        value={addMemberGroupId === group.id ? newMemberName : ''}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        className="h-8 text-sm flex-1"
                        onFocus={() => setAddMemberGroupId(group.id)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddMember(group.id)}
                      />
                      <Button size="sm" onClick={() => handleAddMember(group.id)}>
                        <UserPlus size={14} /> 添加
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => { setImportGroupId(group.id); setImportText(''); setCsvPreviewNames([]); setImportTab('text'); setImportOpen(true) }}
                      >
                        <Upload size={14} /> 批量导入
                      </Button>
                    </div>

                    <div className="space-y-1">
                      {getMembers(group.id).map(member => (
                        <div key={member.id} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                          {editMemberId === member.id ? (
                            <div className="flex items-center gap-2 flex-1">
                              <Input
                                value={editMemberName}
                                onChange={(e) => setEditMemberName(e.target.value)}
                                className="h-7 text-sm flex-1"
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && handleRenameMember(member.id)}
                              />
                              <Button size="sm" onClick={() => handleRenameMember(member.id)}>保存</Button>
                              <Button size="sm" variant="ghost" onClick={() => setEditMemberId('')}><X size={14} /></Button>
                            </div>
                          ) : (
                            <>
                              <span className="text-sm text-gray-700">{member.name}</span>
                              <div className="flex gap-1">
                                <button
                                  onClick={() => { setEditMemberId(member.id); setEditMemberName(member.name) }}
                                  className="p-1 text-gray-400 hover:text-primary-600"
                                >
                                  <Edit3 size={12} />
                                </button>
                                <button
                                  onClick={() => handleRemoveMember(member.id)}
                                  className="p-1 text-gray-400 hover:text-red-500"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                      {getMembers(group.id).length === 0 && (
                        <p className="text-xs text-gray-400 text-center py-4">暂无成员</p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Group */}
      {showCreate && (
        <Card className="border-primary-300">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Input
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="输入组名"
                className="h-9 text-sm flex-1"
                autoFocus
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
              <Button size="sm" onClick={handleCreate}>创建</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowCreate(false)}><X size={16} /></Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirm */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogHeader>
          <DialogTitle>确认删除</DialogTitle>
          <DialogDescription>删除后该小组的积分数据将保留但不可见，是否继续？</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>取消</Button>
          <Button variant="destructive" onClick={() => handleDelete(deleteGroupId)}>确认删除</Button>
        </DialogFooter>
      </Dialog>

      {/* Import Dialog - with tabs */}
      <Dialog open={importOpen} onOpenChange={(open) => { setImportOpen(open); if (!open) { setImportTab('text'); setCsvPreviewNames([]) } }}>
        <DialogHeader>
          <DialogTitle>批量导入成员</DialogTitle>
          <DialogDescription>
            {importTab === 'text' ? '每行一个姓名，支持逗号、换行分隔' : '上传 CSV 文件，第一列为姓名'}
          </DialogDescription>
        </DialogHeader>
        <CardContent className="space-y-3">
          {/* Tab switcher */}
          <div className="flex gap-1 p-1 bg-gray-100 rounded-lg">
            <button
              type="button"
              onClick={() => setImportTab('text')}
              className={cn(
                'flex-1 py-1.5 rounded-md text-xs font-medium transition-colors',
                importTab === 'text' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
              )}
            >
              文本粘贴
            </button>
            <button
              type="button"
              onClick={() => setImportTab('csv')}
              className={cn(
                'flex-1 py-1.5 rounded-md text-xs font-medium transition-colors',
                importTab === 'csv' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
              )}
            >
              上传 CSV
            </button>
          </div>

          {importTab === 'text' ? (
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="张三&#10;李四&#10;王五"
              rows={8}
              className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          ) : (
            <div>
              <label className="flex flex-col items-center justify-center gap-2 p-8 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-primary-400 hover:bg-primary-50/50 transition-colors">
                <FileUp size={24} className="text-gray-400" />
                <span className="text-sm text-gray-500">点击选择 CSV 文件</span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleCsvFile}
                  className="hidden"
                />
              </label>

              {/* Preview */}
              {csvPreviewNames.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-gray-500 mb-2">
                    解析到 <strong>{csvPreviewNames.length}</strong> 个姓名：
                  </p>
                  <div className="max-h-40 overflow-y-auto bg-gray-50 rounded-lg p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {csvPreviewNames.map((name, i) => (
                        <span key={i} className="px-2 py-0.5 bg-white border border-gray-200 rounded text-xs text-gray-700">
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setImportOpen(false); setCsvPreviewNames([]); setImportTab('text') }}>取消</Button>
          <Button
            onClick={handleImport}
            disabled={importTab === 'text' ? !importText.trim() : csvPreviewNames.length === 0}
          >
            导入
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  )
}
