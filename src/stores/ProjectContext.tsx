import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import type { ProjectWithMeta, ProjectMemberRole } from '@/types/app'
import { mockDb } from '@/services/mockDb'
import { useAuth } from './AuthContext'

interface ProjectState {
  currentProject: ProjectWithMeta | null
  currentRole: ProjectMemberRole | null
  setProject: (projectId: string) => Promise<void>
  clearProject: () => void
  refreshProject: () => void
}

const ProjectContext = createContext<ProjectState | undefined>(undefined)

export function ProjectProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [currentProject, setCurrentProject] = useState<ProjectWithMeta | null>(null)
  const [currentRole, setCurrentRole] = useState<ProjectMemberRole | null>(null)

  const setProject = useCallback(async (projectId: string) => {
    if (!user) return
    const project = await mockDb.projects.get(projectId)
    if (!project) return
    const role = await mockDb.projects.getUserRole(projectId, user.id)
    const members = await mockDb.members.list(projectId)
    const groups = await mockDb.groups.list(projectId)
    const memberCount = members.length
    const groupCount = groups.length
    setCurrentProject({ ...project, member_count: memberCount, group_count: groupCount, user_role: role as ProjectMemberRole })
    setCurrentRole(role as ProjectMemberRole)
  }, [user])

  const clearProject = useCallback(() => {
    setCurrentProject(null)
    setCurrentRole(null)
  }, [])

  const refreshProject = useCallback(() => {
    if (currentProject) {
      setProject(currentProject.id)
    }
  }, [currentProject, setProject])

  return (
    <ProjectContext.Provider value={{ currentProject, currentRole, setProject, clearProject, refreshProject }}>
      {children}
    </ProjectContext.Provider>
  )
}

export function useProject(): ProjectState {
  const ctx = useContext(ProjectContext)
  if (!ctx) throw new Error('useProject must be used within ProjectProvider')
  return ctx
}
