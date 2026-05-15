import { useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { mockDb } from '@/services/mockDb'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/layout/EmptyState'
import { cn } from '@/lib/utils'
import { RANK_MEDALS } from '@/lib/constants'
import { formatScoreWithSign } from '@/lib/formatters'
import { Trophy, Monitor, User, TrendingUp, Search, X } from 'lucide-react'

export function RankPage() {
  const { projectId = '' } = useParams<{ projectId: string }>()
  const [viewMode, setViewMode] = useState<'group' | 'member'>('group')
  const [dateRange, setDateRange] = useState<'all' | 'today'>('all')
  const [presentationMode, setPresentationMode] = useState(false)
  const [selectedGroupFilter, setSelectedGroupFilter] = useState('')

  const today = new Date().toISOString().split('T')[0]
  const dateFrom = dateRange === 'today' ? today : undefined

  const { data: groups = [] } = useQuery({
    queryKey: ['groups', projectId],
    queryFn: () => mockDb.groups.list(projectId),
  })

  const { data: groupRanks = [] } = useQuery({
    queryKey: ['groupRanks', projectId, dateFrom],
    queryFn: () => mockDb.scores.getGroupRanking(projectId, dateFrom),
  })

  const { data: memberRanks = [] } = useQuery({
    queryKey: ['memberRanks', projectId, dateFrom, selectedGroupFilter],
    queryFn: () => mockDb.scores.getMemberRanking(projectId, dateFrom, selectedGroupFilter || undefined),
  })

  const firstScore = groupRanks.length > 0 ? groupRanks[0].total_score : 0

  const getRankStyle = useCallback((index: number) => {
    if (index === 0) return RANK_MEDALS[1]
    if (index === 1) return RANK_MEDALS[2]
    if (index === 2) return RANK_MEDALS[3]
    return null
  }, [])

  const maxScore = groupRanks.length > 0 ? Math.max(...groupRanks.map(r => r.total_score), 1) : 1

  if (presentationMode) {
    return (
      <div className="fixed inset-0 bg-gray-900 z-50 flex flex-col items-center justify-center p-8">
        <button
          onClick={() => setPresentationMode(false)}
          className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
        >
          退出投屏 (Esc)
        </button>
        <h2 className="text-3xl font-bold text-white mb-12">实时排名</h2>
        <div className="flex items-end gap-6">
          {groupRanks.slice(0, Math.min(6, groupRanks.length)).map((rank, i) => {
            const isFirst = i === 0
            const height = rank.total_score > 0 ? 150 + (rank.total_score / maxScore) * 250 : 150
            return (
              <div key={rank.group_id} className="flex flex-col items-center">
                <span className={cn(
                  'text-4xl font-bold mb-2',
                  isFirst ? 'text-yellow-400' : i === 1 ? 'text-gray-300' : i === 2 ? 'text-amber-400' : 'text-gray-500'
                )}>
                  {rank.total_score}
                </span>
                <div
                  className={cn(
                    'w-32 rounded-t-2xl flex items-center justify-center text-lg font-bold text-white transition-all',
                    isFirst ? 'bg-yellow-500' : i === 1 ? 'bg-gray-400' : i === 2 ? 'bg-amber-500' : 'bg-blue-500'
                  )}
                  style={{ height: `${height}px` }}
                >
                  {rank.group_name}
                </div>
              </div>
            )
          })}
        </div>
        <p className="text-gray-500 mt-8 text-lg">
          {dateRange === 'today' ? '今日排名' : '全部排名'}
        </p>
      </div>
    )
  }

  return (
    <div>
      {/* Top controls */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={viewMode === 'group' ? 'default' : 'outline'}
            onClick={() => setViewMode('group')}
          >
            <Trophy size={16} /> 小组排名
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'member' ? 'default' : 'outline'}
            onClick={() => setViewMode('member')}
          >
            <User size={16} /> 个人排名
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as 'all' | 'today')}
            className="h-8 rounded-lg border border-gray-300 px-2 text-xs"
          >
            <option value="all">全部日期</option>
            <option value="today">仅今天</option>
          </select>
          <Button size="sm" variant="outline" onClick={() => setPresentationMode(true)}>
            <Monitor size={16} /> 投屏模式
          </Button>
        </div>
      </div>

      {/* Content */}
      {viewMode === 'group' ? (
        groupRanks.length === 0 ? (
          <EmptyState
            icon={<Trophy size={32} className="text-gray-400" />}
            title="暂无排名数据"
            description="开始记分后，排名将在此展示"
          />
        ) : (
          <div className="space-y-3">
            {groupRanks.map((rank, i) => {
              const medal = getRankStyle(i)
              const barPct = (rank.total_score / maxScore) * 100

              return (
                <Card
                  key={rank.group_id}
                  className={cn(
                    'overflow-hidden transition-all',
                    i === 0 && 'animate-rank-flash'
                  )}
                >
                  <CardContent className="p-4">
                    <div className={cn('flex items-center gap-4')}>
                      {/* Rank Number */}
                      <div className={cn(
                        'w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0',
                        medal ? `${medal.bg} ${medal.text}` : 'bg-gray-100 text-gray-600'
                      )}>
                        {i + 1}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-900">{rank.group_name}</span>
                          {medal && <span>{medal.icon}</span>}
                        </div>
                        <div className="mt-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-500',
                              i === 0 ? 'bg-yellow-500' :
                              i === 1 ? 'bg-gray-400' :
                              i === 2 ? 'bg-amber-500' : 'bg-primary-500'
                            )}
                            style={{ width: `${Math.max(barPct, 5)}%` }}
                          />
                        </div>
                      </div>

                      {/* Score */}
                      <div className="text-right shrink-0">
                        <p className="text-xl font-bold text-gray-900">{rank.total_score}</p>
                        {rank.gap_to_first !== undefined && rank.gap_to_first > 0 && (
                          <p className="text-xs text-gray-400">
                            差 {rank.gap_to_first} 分
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )
      ) : (
        /* Member Ranking */
        <>
          {groups.length > 0 && (
            <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
              <button
                onClick={() => setSelectedGroupFilter('')}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap',
                  !selectedGroupFilter ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600'
                )}
              >
                全部
              </button>
              {groups.map(g => (
                <button
                  key={g.id}
                  onClick={() => setSelectedGroupFilter(g.id)}
                  className={cn(
                    'px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap',
                    selectedGroupFilter === g.id ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600'
                  )}
                >
                  {g.name}
                </button>
              ))}
            </div>
          )}
          {memberRanks.length === 0 ? (
            <EmptyState title="暂无个人排名" description="记分到个人后，排名将在此展示" />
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
                  <span className="text-lg font-bold text-gray-900">{rank.total_score}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
