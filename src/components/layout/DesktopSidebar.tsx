import { useNavigate, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { Swords, Trophy, BarChart3, FileText, Settings, ChevronLeft, LogOut } from 'lucide-react'
import { useAuth } from '@/stores/AuthContext'

interface SidebarItem {
  key: string
  label: string
  icon: React.ReactNode
  path: (projectId: string) => string
}

const sidebarItems: SidebarItem[] = [
  { key: 'score', label: '记分操作', icon: <Swords size={20} />, path: (id) => `/projects/${id}/score` },
  { key: 'rank', label: '实时排名', icon: <Trophy size={20} />, path: (id) => `/projects/${id}/rank` },
  { key: 'stats', label: '统计汇总', icon: <BarChart3 size={20} />, path: (id) => `/projects/${id}/stats` },
  { key: 'records', label: '积分记录', icon: <FileText size={20} />, path: (id) => `/projects/${id}/records` },
  { key: 'settings', label: '项目设置', icon: <Settings size={20} />, path: (id) => `/projects/${id}/settings` },
]

export function DesktopSidebar({ projectId }: { projectId: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, signOut } = useAuth()

  const currentKey = sidebarItems.find(item => location.pathname.includes(item.key))?.key || 'score'

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-64 border-r border-gray-200 bg-white flex flex-col z-40">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100">
        <div className="w-9 h-9 rounded-lg bg-primary-600 flex items-center justify-center text-white font-bold text-sm">
          PK
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">PK 记分系统</p>
        </div>
      </div>

      {/* User info */}
      <div className="px-5 py-3 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-medium text-sm">
            {user?.nickname?.charAt(0) || '?'}
          </div>
          <p className="text-sm font-medium text-gray-700 truncate">{user?.nickname}</p>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-3 px-3 space-y-1 overflow-y-auto">
        {sidebarItems.map(item => (
          <button
            key={item.key}
            onClick={() => navigate(item.path(projectId))}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
              currentKey === item.key
                ? 'bg-primary-50 text-primary-700'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      {/* Bottom actions */}
      <div className="border-t border-gray-100 px-3 py-3 space-y-1">
        <button
          onClick={() => navigate('/projects')}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-600 hover:bg-gray-50"
        >
          <ChevronLeft size={20} />
          返回项目列表
        </button>
        <button
          onClick={() => { signOut(); navigate('/login') }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-red-600 hover:bg-red-50"
        >
          <LogOut size={20} />
          退出登录
        </button>
      </div>
    </aside>
  )
}
