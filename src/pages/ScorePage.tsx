import { useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/stores/AuthContext'
import { mockDb } from '@/services/mockDb'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { EmptyState } from '@/components/layout/EmptyState'
import { cn } from '@/lib/utils'
import { PRESET_SCORES, SCORE_COLORS, REVOKE_WINDOW_MINUTES, SCORE_REASON_PRESETS } from '@/lib/constants'
import { formatScoreWithSign } from '@/lib/formatters'
import { Swords, Minus, Plus, RotateCcw, User, Hash, Calendar } from 'lucide-react'
import type { ScoreRecord } from '@/types/app'

export function ScorePage() {
  const { projectId = '' } = useParams<{ projectId: string }>()
  const { user } = useAuth()
  const { toast } = useToast()

  const today = new Date().toISOString().split('T')[0]

  const [selectedDate, setSelectedDate] = useState(today)
  const [selectedGroupId, setSelectedGroupId] = useState('')
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [customScore, setCustomScore] = useState('')
  const [memo, setMemo] = useState('')
  const [reasonPreset, setReasonPreset] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingScore, setPendingScore] = useState<{ value: number; type: 'add' | 'subtract' }>({ value: 0, type: 'add' })
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false)
  const [revokeTargetId, setRevokeTargetId] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { data: groups = [] } = useQuery({
    queryKey: ['groups', projectId],
    queryFn: () => mockDb.groups.list(projectId),
  })

  const { data: members = [] } = useQuery({
    queryKey: ['groupMembers', selectedGroupId],
    queryFn: () => selectedGroupId ? mockDb.groupMembers.list(selectedGroupId) : Promise.resolve([]),
  })

  const { data: recentRecords = [], refetch: refetchRecent } = useQuery({
    queryKey: ['recentRecords', projectId],
    queryFn: async () => {
      const records = await mockDb.scores.getRecent(projectId, 10)
      return Promise.all(records.map(async r => {
        const group = groups.find(g => g.id === r.group_id)
        const memberList = await mockDb.groupMembers.list(r.group_id)
        const member = r.group_member_id ? memberList.find(m => m.id === r.group_member_id) : null
        const memberRecords = await mockDb.members.list(projectId)
        const operator = memberRecords.find(m => m.user_id === r.operator_id)
        return {
          ...r,
          group_name: group?.name || '未知小组',
          member_name: member?.name,
          operator_name: operator?.user?.nickname || '未知',
        }
      }))
    },
    refetchInterval: 5000,
  })

  const { data: allDates = [] } = useQuery({
    queryKey: ['dates', projectId],
    queryFn: async () => {
      const dates = await mockDb.scores.getAllDates(projectId)
      return dates.length === 0 ? [today] : dates.includes(today) ? dates : [today, ...dates]
    },
  })

  const selectedGroup = groups.find(g => g.id === selectedGroupId)

  const executeScore = useCallback((value: number, type: 'add' | 'subtract') => {
    if (!user || !selectedGroupId) {
      toast({ title: '请先选择小组', variant: 'error' })
      return
    }
    setPendingScore({ value: Math.abs(value), type })
    setConfirmOpen(true)
  }, [user, selectedGroupId, toast])

  const confirmScore = useCallback(async () => {
    if (!user || !selectedGroupId) return
    const scoreValue = pendingScore.type === 'subtract' ? -pendingScore.value : pendingScore.value

    const combinedMemo = reasonPreset && memo
      ? `${reasonPreset}（${memo}）`
      : reasonPreset || memo || undefined

    setSubmitting(true)
    try {
      await mockDb.scores.insert({
        project_id: projectId,
        group_id: selectedGroupId,
        group_member_id: selectedMemberId || null,
        score_date: selectedDate,
        score_value: scoreValue,
        operator_id: user.id,
        memo: combinedMemo,
      })

      const groupName = selectedGroup?.name || ''
      const sign = scoreValue > 0 ? '+' : ''
      toast({ title: `${groupName} ${sign}${scoreValue} 分`, variant: 'success' })
      setConfirmOpen(false)
      setMemo('')
      setReasonPreset('')
      setCustomScore('')
      refetchRecent()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '记分失败'
      toast({ title: message, variant: 'error' })
    } finally {
      setSubmitting(false)
    }
  }, [user, selectedGroupId, selectedMemberId, selectedDate, pendingScore, projectId, memo, reasonPreset, selectedGroup, toast, refetchRecent])

  const revokeRecord = useCallback((recordId: string) => {
    setRevokeTargetId(recordId)
    setRevokeConfirmOpen(true)
  }, [])

  const confirmRevoke = useCallback(async () => {
    try {
      await mockDb.scores.revoke(revokeTargetId)
      toast({ title: '已撤销', variant: 'success' })
      setRevokeConfirmOpen(false)
      refetchRecent()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '撤销失败'
      toast({ title: message, variant: 'error' })
      setRevokeConfirmOpen(false)
    }
  }, [revokeTargetId, toast, refetchRecent])

  const canRevoke = (record: ScoreRecord) => {
    if (record.is_revoked) return false
    const elapsed = Date.now() - new Date(record.created_at).getTime()
    return elapsed < REVOKE_WINDOW_MINUTES * 60 * 1000
  }

  const formatRelativeTime = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime()
    if (diff < 60000) return '刚刚'
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`
    return dateStr.slice(0, 10)
  }

  return (
    <div>
      {/* Date Selector */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2">
        <Calendar size={18} className="text-gray-400 shrink-0" />
        {allDates.map(d => (
          <button
            key={d}
            onClick={() => setSelectedDate(d)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
              selectedDate === d
                ? 'bg-primary-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:border-primary-300'
            )}
          >
            {d === today ? '今天' : d.slice(5)}
          </button>
        ))}
      </div>

      {/* Group Selector */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-gray-500 mb-2">选择小组</h3>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
          {groups.map(group => (
            <button
              key={group.id}
              onClick={() => { setSelectedGroupId(group.id); setSelectedMemberId('') }}
              className={cn(
                'py-3 px-2 rounded-xl text-center font-medium text-sm transition-all border-2',
                selectedGroupId === group.id
                  ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm'
                  : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 active:scale-95'
              )}
            >
              <Hash size={16} className="mx-auto mb-1 opacity-50" />
              {group.name}
            </button>
          ))}
        </div>
      </div>

      {/* Member Selector (optional) */}
      {selectedGroupId && members.length > 0 && (
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <User size={16} className="text-gray-400" />
            <span className="text-sm text-gray-500">记分到个人（选填）</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedMemberId('')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                !selectedMemberId ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              )}
            >
              仅小组
            </button>
            {members.map(m => (
              <button
                key={m.id}
                onClick={() => setSelectedMemberId(m.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                  selectedMemberId === m.id ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                )}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reason / Memo (optional) */}
      {selectedGroupId && (
        <div className="mb-4">
          <h3 className="text-sm font-medium text-gray-500 mb-2">加减分理由（选填）</h3>
          <div className="flex flex-wrap gap-2 mb-2">
            {SCORE_REASON_PRESETS.map(reason => (
              <button
                key={reason}
                onClick={() => setReasonPreset(reasonPreset === reason ? '' : reason)}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-medium transition-colors',
                  reasonPreset === reason
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                )}
              >
                {reason}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder={reasonPreset ? '补充说明（可选）' : '自定义理由…'}
            maxLength={50}
            className="w-full h-9 rounded-lg border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-300"
          />
        </div>
      )}

      {/* Preset Score Buttons */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-gray-500 mb-2">快捷加分</h3>
        <div className="grid grid-cols-2 gap-3">
          {PRESET_SCORES.map(score => (
            <Button
              key={score}
              variant="success"
              size="xl"
              className={cn('text-lg font-bold shadow-md active:scale-95 transition-transform', SCORE_COLORS[score])}
              onClick={() => executeScore(score, 'add')}
              disabled={!selectedGroupId}
            >
              +{score}
            </Button>
          ))}
        </div>
      </div>

      {/* Custom Score */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex gap-3">
            <input
              type="number"
              value={customScore}
              onChange={(e) => setCustomScore(e.target.value)}
              placeholder="自定义分值"
              className="flex-1 h-12 rounded-lg border border-gray-300 px-4 text-lg font-bold text-center focus:outline-none focus:ring-2 focus:ring-primary-500"
              min={1}
            />
            <Button
              variant="success"
              size="lg"
              className="w-20"
              onClick={() => { const v = parseInt(customScore); if (v > 0) executeScore(v, 'add') }}
              disabled={!selectedGroupId || !customScore || parseInt(customScore) <= 0}
            >
              <Plus size={20} />
            </Button>
            <Button
              variant="destructive"
              size="lg"
              className="w-20"
              onClick={() => { const v = parseInt(customScore); if (v > 0) executeScore(v, 'subtract') }}
              disabled={!selectedGroupId || !customScore || parseInt(customScore) <= 0}
            >
              <Minus size={20} />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Records */}
      <div>
        <h3 className="text-sm font-medium text-gray-500 mb-3">最近记录</h3>
        {recentRecords.length === 0 ? (
          <EmptyState title="暂无记分记录" description="选择小组后开始记分" className="py-8" />
        ) : (
          <div className="space-y-2">
            {recentRecords.map(record => (
              <div
                key={record.id}
                className={cn(
                  'flex items-center justify-between p-3 rounded-lg bg-white border',
                  record.is_revoked ? 'opacity-50 border-gray-200' : 'border-gray-100'
                )}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{record.group_name}</span>
                    {record.member_name && (
                      <span className="text-xs text-gray-500">{record.member_name}</span>
                    )}
                    <span className={cn(
                      'text-sm font-bold ml-auto',
                      record.score_value > 0 ? 'text-green-600' : 'text-red-600'
                    )}>
                      {formatScoreWithSign(record.score_value)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-gray-400">{record.operator_name}</span>
                    <span className="text-xs text-gray-300">·</span>
                    <span className="text-xs text-gray-400">{formatRelativeTime(record.created_at)}</span>
                    {record.memo && (
                      <>
                        <span className="text-xs text-gray-300">·</span>
                        <span className="text-xs text-gray-500 truncate max-w-[120px]">{record.memo}</span>
                      </>
                    )}
                    {record.is_revoked && (
                      <span className="text-xs text-red-500 ml-2">已撤销</span>
                    )}
                  </div>
                </div>
                {canRevoke(record) && (
                  <button
                    onClick={() => revokeRecord(record.id)}
                    className="ml-3 p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                    title="撤销"
                  >
                    <RotateCcw size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirm Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogHeader>
          <DialogTitle>确认{pendingScore.type === 'subtract' ? '减分' : '加分'}</DialogTitle>
          <DialogDescription>
            确定给 <strong>{selectedGroup?.name}</strong>
            {members.find(m => m.id === selectedMemberId) && (
              <> 的 <strong>{members.find(m => m.id === selectedMemberId)!.name}</strong></>
            )}
            {pendingScore.type === 'subtract' ? ' 减 ' : ' 加 '}
            <strong>{pendingScore.value}</strong> 分？
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setConfirmOpen(false)}>取消</Button>
          <Button onClick={confirmScore} disabled={submitting}>
            <Swords size={16} /> {submitting ? '处理中...' : '确认'}
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Revoke Confirm Dialog */}
      <Dialog open={revokeConfirmOpen} onOpenChange={setRevokeConfirmOpen}>
        <DialogHeader>
          <DialogTitle>确认撤销</DialogTitle>
          <DialogDescription>确定要撤销这条记分记录吗？</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setRevokeConfirmOpen(false)}>取消</Button>
          <Button variant="destructive" onClick={confirmRevoke}>确认撤销</Button>
        </DialogFooter>
      </Dialog>
    </div>
  )
}
