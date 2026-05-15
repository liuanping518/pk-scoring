import { Outlet, useParams } from 'react-router-dom'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { MobileNav } from './MobileNav'
import { DesktopSidebar } from './DesktopSidebar'
import { useAuth } from '@/stores/AuthContext'

export function AppShell() {
  const { projectId = '' } = useParams<{ projectId: string }>()
  const isMobile = !useMediaQuery('(min-width: 1024px)')
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-gray-50">
      {!isMobile && <DesktopSidebar projectId={projectId} />}
      <main className={!isMobile ? 'ml-64' : 'pb-16'}>
        <div className="p-4 md:p-6 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
      {isMobile && projectId && <MobileNav projectId={projectId} />}
    </div>
  )
}
