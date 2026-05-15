import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import type { User } from '@/types/app'
import { mockDb } from '@/services/mockDb'
import { supabase } from '@/config/supabase'

interface AuthState {
  user: User | null
  session: { access_token: string } | null
  loading: boolean
  signIn: (identifier: string, password: string) => Promise<User>
  signUp: (identifier: string, password: string, nickname: string, phone?: string) => Promise<User>
  signOut: () => Promise<void>
  updateProfile: (updates: { nickname?: string; email?: string }) => Promise<User>
  changePassword: (oldPassword: string, newPassword: string) => Promise<void>
}

const AuthContext = createContext<AuthState | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<{ access_token: string } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Listen for auth state changes from Supabase
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, _session) => {
      if (_session) {
        // Build user from session
        const u = _session.user
        setUser({
          id: u.id,
          nickname: u.user_metadata?.nickname || u.email || '用户',
          email: u.email || '',
          phone: u.phone || '',
          created_at: u.created_at || '',
          updated_at: u.updated_at || '',
        })
        setSession({ access_token: _session.access_token })
      } else {
        setUser(null)
        setSession(null)
      }
    })

    // Check initial session
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        const u = data.session.user
        setUser({
          id: u.id,
          nickname: u.user_metadata?.nickname || u.email || '用户',
          email: u.email || '',
          phone: u.phone || '',
          created_at: u.created_at || '',
          updated_at: u.updated_at || '',
        })
        setSession({ access_token: data.session.access_token })
      }
      setLoading(false)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (identifier: string, password: string) => {
    const result = await mockDb.auth.signIn(identifier, password)
    return result.user
  }, [])

  const signUp = useCallback(async (identifier: string, password: string, nickname: string, phone?: string) => {
    const result = await mockDb.auth.signUp(identifier, password, nickname, phone)
    return result.user
  }, [])

  const signOut = useCallback(async () => {
    await mockDb.auth.signOut()
    setUser(null)
    setSession(null)
  }, [])

  const updateProfile = useCallback(async (updates: { nickname?: string; email?: string }) => {
    if (!user) throw new Error('未登录')
    const updated = await mockDb.auth.updateProfile(user.id, updates)
    setUser(updated)
    return updated
  }, [user])

  const changePassword = useCallback(async (oldPassword: string, newPassword: string) => {
    if (!user) throw new Error('未登录')
    await mockDb.auth.changePassword(user.id, oldPassword, newPassword)
  }, [user])

  return (
    <AuthContext.Provider value={{ user, session, loading, signIn, signUp, signOut, updateProfile, changePassword }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
