import { useState, useEffect } from 'react'
import { Navigate, Outlet, useParams } from 'react-router-dom'
import { useAuth } from '@/stores/AuthContext'
import { mockDb } from '@/services/mockDb'

export function ProjectGuard() {
  const { user } = useAuth()
  const { projectId } = useParams<{ projectId: string }>()
  const [role, setRole] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    if (!user || !projectId) {
      setRole(null)
      return
    }
    mockDb.projects.getUserRole(projectId, user.id).then(setRole)
  }, [user, projectId])

  if (!user || !projectId) {
    return <Navigate to="/projects" replace />
  }

  if (role === undefined) {
    return null // Loading
  }

  if (!role) {
    return <Navigate to="/projects" replace />
  }

  return <Outlet />
}

export function OwnerGuard() {
  const { user } = useAuth()
  const { projectId } = useParams<{ projectId: string }>()
  const [role, setRole] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    if (!user || !projectId) {
      setRole(null)
      return
    }
    mockDb.projects.getUserRole(projectId, user.id).then(setRole)
  }, [user, projectId])

  if (!user || !projectId) {
    return <Navigate to="/projects" replace />
  }

  if (role === undefined) {
    return null // Loading
  }

  if (role !== 'owner') {
    return <Navigate to={`/projects/${projectId}/score`} replace />
  }

  return <Outlet />
}
