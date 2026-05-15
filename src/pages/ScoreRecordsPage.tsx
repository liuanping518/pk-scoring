import { useState, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { mockDb } from '@/services/mockDb'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState } from '@/components/layout/EmptyState'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatDateTime, formatScoreWithSign } from '@/lib/formatters'
import { FileText, Search, Filter } from 'lucide-react'

export function ScoreRecordsPage() {
  const { projectId = '' } = useParams<{ projectId: string }>()

  const [filterGroupId, setFilterGroupId] = useState('')
  const [filterDate, setFilterDate] = useState('')

  const groups = useMemo(() => mockDb.groups.list(projectId), [projectId])

  const records = useMemo(() => {
    const list = mockDb.scores.list(projectId, {
      groupId: filterGroupId || undefined,
      dateFrom: filterDate || undefined,
      dateTo: filterDate || undefined,
    })

    return list.map(r => {
      const group = groups.find(g => g.id === r.group_id)
      const member = r.group_member_id
        ? mockDb.groupMembers.list(r.group_id).find(m => m.id === r.group_member_id)
        : null
      const operator = mockDb.members.list(projectId).find(m => m.user_id === r.operator_id)

      return {
        ...r,
        group_name: group?.name || '未知',
        member_name: member?.name || null,
        operator_name: operator?.user?.nickname || '未知',
      }
    })
  }, [projectId, filterGroupId, filterDate, groups])

  return (
    <div>
      <h2 className="text-lg font-bold text-gray-900 mb-4">积分记录</h2>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <select
          value={filterGroupId}
          onChange={(e) => setFilterGroupId(e.target.value)}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm"
        >
          <option value="">全部小组</option>
          {groups.map(g => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm"
        />
        {(filterGroupId || filterDate) && (
          <Button variant="ghost" size="sm" onClick={() => { setFilterGroupId(''); setFilterDate('') }}>
            清除筛选
          </Button>
        )}
      </div>

      {/* Records */}
      {records.length === 0 ? (
        <EmptyState
          icon={<FileText size={32} className="text-gray-400" />}
          title="暂无积分记录"
          description="开始记分后，记录将在此展示"
        />
      ) : (
        <div className="space-y-2">
          <div className="hidden md:grid grid-cols-6 gap-4 px-4 py-2 text-xs font-medium text-gray-500 bg-gray-50 rounded-lg">
            <span>时间</span>
            <span>操作人</span>
            <span>小组</span>
            <span>个人</span>
            <span>分值</span>
            <span>状态</span>
          </div>
          {records.map(record => (
            <Card key={record.id} className={cn(record.is_revoked && 'opacity-50')}>
              <CardContent className="p-4">
                <div className="md:grid md:grid-cols-6 md:gap-4 md:items-center">
                  {/* Mobile layout */}
                  <div className="md:hidden space-y-1">
                    <div className="flex items-center justify-between">
                      <span className={cn(
                        'text-lg font-bold',
                        record.score_value > 0 ? 'text-green-600' : 'text-red-600'
                      )}>
                        {formatScoreWithSign(record.score_value)}
                      </span>
                      {record.is_revoked && (
                        <span className="text-xs text-red-500 font-medium">已撤销</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium text-gray-900">{record.group_name}</span>
                      {record.member_name && (
                        <span className="text-gray-500">{record.member_name}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <span>{record.operator_name}</span>
                      <span>{formatDateTime(record.created_at)}</span>
                    </div>
                  </div>

                  {/* Desktop layout */}
                  <span className="hidden md:block text-sm text-gray-600">{formatDateTime(record.created_at)}</span>
                  <span className="hidden md:block text-sm text-gray-900">{record.operator_name}</span>
                  <span className="hidden md:block text-sm text-gray-900">{record.group_name}</span>
                  <span className="hidden md:block text-sm text-gray-500">{record.member_name || '-'}</span>
                  <span className={cn(
                    'hidden md:block text-sm font-bold',
                    record.score_value > 0 ? 'text-green-600' : 'text-red-600'
                  )}>
                    {formatScoreWithSign(record.score_value)}
                  </span>
                  <span className="hidden md:block text-xs">
                    {record.is_revoked ? (
                      <span className="text-red-500">已撤销</span>
                    ) : (
                      <span className="text-green-600">有效</span>
                    )}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
