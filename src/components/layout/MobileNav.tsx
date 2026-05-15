import { useNavigate, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { Swords, Trophy, BarChart3, FileText, Settings, User } from 'lucide-react'
import { useMediaQuery } from '@/hooks/useMediaQuery'

interface NavItem {
  key: string
  label: string
  icon: React.ReactNode
  path: (projectId: string) => string
}

const mobileItems: NavItem[] = [
  { key: 'score', label: '记分', icon: <Swords size={20} />, path: (id) => `/projects/${id}/score` },
  { key: 'rank', label: '排名', icon: <Trophy size={20} />, path: (id) => `/projects/${id}/rank` },
  { key: 'stats', label: '统计', icon: <BarChart3 size={20} />, path: (id) => `/projects/${id}/stats` },
  { key: 'settings', label: '我的', icon: <User size={20} />, path: (id) => `/projects/${id}/settings` },
]

export function MobileNav({ projectId }: { projectId: string }) {
  const navigate = useNavigate()
  const location = useLocation()

  const currentKey = mobileItems.find(item => location.pathname.includes(item.key))?.key || 'score'

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white">
      <div className="flex h-16">
        {mobileItems.map(item => (
          <button
            key={item.key}
            onClick={() => navigate(item.path(projectId))}
            className={cn(
              'flex-1 flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
              currentKey === item.key
                ? 'text-primary-600'
                : 'text-gray-500 hover:text-gray-700'
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>
    </nav>
  )
}
