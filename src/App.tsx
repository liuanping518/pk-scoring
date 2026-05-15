import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/stores/AuthContext'
import { ProjectProvider } from '@/stores/ProjectContext'
import { ToastProvider } from '@/components/ui/toast'
import { AuthGuard } from '@/components/layout/AuthGuard'
import { ProjectGuard, OwnerGuard } from '@/components/layout/ProjectGuard'
import { AppShell } from '@/components/layout/AppShell'
import { seedMockData } from '@/services/mockDb'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { ProjectListPage } from '@/pages/ProjectListPage'
import { ProjectCreatePage } from '@/pages/ProjectCreatePage'
import { ScorePage } from '@/pages/ScorePage'
import { RankPage } from '@/pages/RankPage'
import { StatsPage } from '@/pages/StatsPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { GroupManagePage } from '@/pages/GroupManagePage'
import { ScoreRecordsPage } from '@/pages/ScoreRecordsPage'
import { ProfilePage } from '@/pages/ProfilePage'

// Seed mock data on import
seedMockData()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: 1,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ProjectProvider>
          <ToastProvider>
            <BrowserRouter>
              <Routes>
                {/* Public routes */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Protected routes */}
                <Route element={<AuthGuard />}>
                  <Route path="/projects" element={<ProjectListPage />} />
                  <Route path="/projects/new" element={<ProjectCreatePage />} />
                  <Route path="/profile" element={<ProfilePage />} />

                  {/* Project routes */}
                  <Route element={<ProjectGuard />}>
                    <Route element={<AppShell />}>
                      <Route path="/projects/:projectId/score" element={<ScorePage />} />
                      <Route path="/projects/:projectId/rank" element={<RankPage />} />
                      <Route path="/projects/:projectId/stats" element={<StatsPage />} />
                      <Route path="/projects/:projectId/records" element={<ScoreRecordsPage />} />

                      {/* Owner-only routes */}
                      <Route element={<OwnerGuard />}>
                        <Route path="/projects/:projectId/settings" element={<SettingsPage />} />
                        <Route path="/projects/:projectId/groups" element={<GroupManagePage />} />
                      </Route>
                    </Route>
                  </Route>
                </Route>

                {/* Root redirect */}
                <Route path="/" element={<Navigate to="/projects" replace />} />
                <Route path="*" element={<Navigate to="/projects" replace />} />
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </ProjectProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
