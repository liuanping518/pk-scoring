import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { mockDb } from '@/services/mockDb'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { EmptyState } from '@/components/layout/EmptyState'
import { Button } from '@/components/ui/button'
import { formatDate, formatScoreWithSign } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { BarChart3, TrendingUp, Users, Calendar } from 'lucide-react'

export function StatsPage() {
  const { projectId = '' } = useParams<{ projectId: string }>()
  const [activeTab, setActiveTab] = useState<'daily' | 'group' | 'member'>('daily')

  const { data: allDates = [] } = useQuery({
    queryKey: ['allDates', projectId],
    queryFn: () => mockDb.scores.getAllDates(projectId),
  })
  const minDate = allDates[0] || new Date().toISOString().split('T')[0]
  const maxDate = allDates[allDates.length - 1] || new Date().toISOString().split('T')[0]

  const [dateFrom, setDateFrom] = useState(minDate)
  const [dateTo, setDateTo] = useState(maxDate)

  const { data: groups = [] } = useQuery({
    queryKey: ['groups', projectId],
    queryFn: () => mockDb.groups.list(projectId),
  })

  const { data: dailySummary = [] } = useQuery({
    queryKey: ['dailySummary', projectId, dateFrom, dateTo],
    queryFn: () => mockDb.scores.getDailySummary(projectId, dateFrom, dateTo),
  })

  const { data: groupRanks = [] } = useQuery({
    queryKey: ['groupRanks', projectId, dateFrom, dateTo],
    queryFn: () => mockDb.scores.getGroupRanking(projectId, dateFrom, dateTo),
  })

  const { data: memberRanks = [] } = useQuery({
    queryKey: ['memberRanks', projectId, dateFrom, dateTo],
    queryFn: () => mockDb.scores.getMemberRanking(projectId, dateFrom, dateTo),
  })

  const totalScore = groupRanks.reduce((s, r) => s + r.total_score, 0)

  const maxDailyScore = Math.max(...dailySummary.map(d => d.total_score), 1)
  const maxGroupScore = Math.max(...groupRanks.map(r => r.total_score), 1)
  const maxMemberScore = Math.max(...memberRanks.map(r => r.total_score), 1)

  const tabs = [
    { key: 'daily', label: '按天', icon: <Calendar size={16} /> },
    { key: 'group', label: '按小组', icon: <Users size={16} /> },
    { key: 'member', label: '按个人', icon: <TrendingUp size={16} /> },
  ]

  const dateRangeLabel = dateFrom === minDate && dateTo === maxDate
    ? '全部日期'
    : `${formatDate(dateFrom, 'M月d日')} - ${formatDate(dateTo, 'M月d日')}`

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <h2 className="text-lg font-bold text-gray-900">统计汇总</h2>
      </div>

      {/* Date Range Selector */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <Calendar size={16} className="text-gray-400 shrink-0" />
        <input
          type="date"
          value={dateFrom}
          min={minDate}
          max={dateTo}
          onChange={(e) => setDateFrom(e.target.value)}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <span className="text-gray-400 text-sm">至</span>
        <input
          type="date"
          value={dateTo}
          min={dateFrom}
          max={maxDate}
          onChange={(e) => setDateTo(e.target.value)}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        {(dateFrom !== minDate || dateTo !== maxDate) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setDateFrom(minDate); setDateTo(maxDate) }}
          >
            重置为全部
          </Button>
        )}
      </div>

      {/* Total Card */}
      <Card className="mb-6 bg-gradient-to-r from-primary-600 to-blue-600 text-white">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm opacity-80">总积分 · {dateRangeLabel}</p>
              <p className="text-3xl font-bold mt-1">{totalScore}</p>
              <p className="text-xs opacity-60 mt-2">
                {groupRanks.length} 个小组 · {memberRanks.length} 名成员
              </p>
            </div>
            <BarChart3 size={48} className="opacity-30" />
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs
        tabs={tabs}
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'daily' | 'group' | 'member')}
      />

      {/* Daily Summary */}
      <TabsContent>
        {activeTab === 'daily' && (
          dailySummary.length === 0 ? (
            <EmptyState title="暂无数据" description="所选日期范围内无记分记录" />
          ) : (
            <div className="space-y-3">
              {dailySummary.map(day => (
                <Card key={day.date}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-900">
                        {formatDate(day.date, 'M月d日 EEEE')}
                      </span>
                      <span className={cn(
                        'text-lg font-bold',
                        day.total_score >= 0 ? 'text-green-600' : 'text-red-600'
                      )}>
                        {formatScoreWithSign(day.total_score)}
                      </span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary-500 rounded-full transition-all"
                        style={{ width: `${(day.total_score / maxDailyScore) * 100}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">{day.record_count} 条记录</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        )}
      </TabsContent>

      {/* Group Summary */}
      <TabsContent>
        {groupRanks.length === 0 ? (
          <EmptyState title="暂无数据" description="所选日期范围内无记分记录" />
        ) : (
          <div className="space-y-3">
            {groupRanks.map((rank, i) => (
              <Card key={rank.group_id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={cn(
                        'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold',
                        i < 3 ? ['bg-yellow-100 text-yellow-700', 'bg-gray-100 text-gray-600', 'bg-amber-100 text-amber-700'][i] : 'bg-gray-50 text-gray-500'
                      )}>
                        {i + 1}
                      </span>
                      <span className="text-sm font-medium text-gray-900">{rank.group_name}</span>
                    </div>
                    <span className="text-lg font-bold text-gray-900">{rank.total_score}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        i === 0 ? 'bg-yellow-500' : i === 1 ? 'bg-gray-400' : i === 2 ? 'bg-amber-500' : 'bg-primary-500'
                      )}
                      style={{ width: `${(rank.total_score / maxGroupScore) * 100}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </TabsContent>

      {/* Member Summary */}
      <TabsContent>
        {memberRanks.length === 0 ? (
          <EmptyState title="暂无数据" description="所选日期范围内无记分记录" />
        ) : (
          <div className="space-y-2">
            {memberRanks.map((rank, i) => (
              <div key={rank.member_id} className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-100">
                <span className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0',
                  i < 3 ? ['bg-yellow-100 text-yellow-700', 'bg-gray-100 text-gray-600', 'bg-amber-100 text-amber-700'][i] : 'bg-gray-50 text-gray-500'
                )}>
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">{rank.member_name}</p>
                  <p className="text-xs text-gray-400">{rank.group_name}</p>
                </div>
                <div className="flex-1 mx-4">
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-500 rounded-full transition-all"
                      style={{ width: `${(rank.total_score / maxMemberScore) * 100}%` }}
                    />
                  </div>
                </div>
                <span className="text-sm font-bold text-gray-900 w-16 text-right">{rank.total_score}</span>
              </div>
            ))}
          </div>
        )}
      </TabsContent>
    </div>
  )
}
