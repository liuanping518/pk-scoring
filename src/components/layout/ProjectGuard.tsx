import { Navigate, Outlet, useParams } from 'react-router-dom'
import { useAuth } from '@/stores/AuthContext'
import { mockDb } from '@/services/mockDb'

export function ProjectGuard() {
  const { user } = useAuth()
  const { projectId } = useParams<{ projectId: string }>()

  if (!user || !projectId) {
    return <Navigate to="/projects" replace />
  }

  const role = mockDb.projects.getUserRole(projectId, user.id)
  if (!role) {
    return <Navigate to="/projects" replace />
  }

  return <Outlet />
}

export function OwnerGuard() {
  const { user } = useAuth()
  const { projectId } = useParams<{ projectId: string }>()

  if (!user || !projectId) {
    return <Navigate to="/projects" replace />
  }

  const role = mockDb.projects.getUserRole(projectId, user.id)
  if (role !== 'owner') {
    return <Navigate to={`/projects/${projectId}/score`} replace />
  }

  return <Outlet />
}
