import { supabase } from '@/config/supabase'
import type { User, Project, ProjectMember, Group, GroupMember, ScoreRecord } from '@/types/app'

function isPhone(value: string): boolean {
  return /^1\d{10}$/.test(value)
}

const LOCKOUT_STORE = 'pk_lockout'

function getLockout(): Record<string, { count: number; lastAttempt: string; lockedUntil?: string }> {
  try {
    return JSON.parse(localStorage.getItem(LOCKOUT_STORE) || '{}')
  } catch { return {} }
}
function setLockout(data: Record<string, { count: number; lastAttempt: string; lockedUntil?: string }>) {
  localStorage.setItem(LOCKOUT_STORE, JSON.stringify(data))
}

function now(): string {
  return new Date().toISOString()
}

// =========================
// Supabase-backed Database API (replaces localStorage mock)
// =========================

export const mockDb = {
  // Auth (uses Supabase Auth + profiles table)
  auth: {
    signUp: async (identifier: string, password: string, nickname: string, phone?: string): Promise<{ user: User; session: { access_token: string } }> => {
      const isEmail = !isPhone(identifier)
      const email = isEmail ? identifier : undefined
      const userPhone = isEmail ? (phone || undefined) : identifier

      // Check if Supabase is configured
      if (!import.meta.env.VITE_SUPABASE_URL) {
        throw new Error('请先配置 Supabase 环境变量')
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        phone: userPhone,
        password,
        options: {
          data: { nickname },
        },
      })

      if (error) throw new Error(error.message)
      if (!data.user) throw new Error('注册失败')

      return {
        user: {
          id: data.user.id,
          nickname,
          email: email || '',
          phone: userPhone || '',
          created_at: data.user.created_at || now(),
          updated_at: data.user.created_at || now(),
        },
        session: { access_token: data.session?.access_token || '' },
      }
    },

    signIn: async (identifier: string, password: string): Promise<{ user: User; session: { access_token: string } }> => {
      if (!import.meta.env.VITE_SUPABASE_URL) {
        throw new Error('请先配置 Supabase 环境变量')
      }

      // Lockout check (client-side)
      const lockout = getLockout()
      const attempt = lockout[identifier]
      if (attempt?.lockedUntil) {
        if (new Date(attempt.lockedUntil) > new Date()) {
          const remainingMin = Math.ceil((new Date(attempt.lockedUntil).getTime() - Date.now()) / 60000)
          throw new Error(`账号已锁定，请 ${remainingMin} 分钟后重试`)
        }
        delete lockout[identifier]
        setLockout(lockout)
      }

      const isEmail = !isPhone(identifier)
      const { data, error } = await supabase.auth.signInWithPassword({
        email: isEmail ? identifier : undefined,
        phone: isEmail ? undefined : identifier,
        password,
      })

      // Track failed attempts
      const cur = lockout[identifier] || { count: 0, lastAttempt: '' }
      cur.count += 1
      cur.lastAttempt = now()

      if (error || !data.user) {
        if (cur.count >= 5) {
          cur.lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString()
          lockout[identifier] = cur
          setLockout(lockout)
          throw new Error('密码错误次数过多，账号已锁定 15 分钟')
        }
        lockout[identifier] = cur
        setLockout(lockout)
        throw new Error(error?.message || '登录失败')
      }

      // Success: clear lockout
      delete lockout[identifier]
      setLockout(lockout)

      const profile = data.user.user_metadata?.nickname || data.user.email || '用户'
      return {
        user: {
          id: data.user.id,
          nickname: profile,
          email: data.user.email || '',
          phone: data.user.phone || '',
          created_at: data.user.created_at || now(),
          updated_at: data.user.updated_at || now(),
        },
        session: { access_token: data.session?.access_token || '' },
      }
    },

    signOut: async (): Promise<void> => {
      await supabase.auth.signOut()
    },

    getSession: async (): Promise<{ user: User; session: { access_token: string } } | null> => {
      const { data } = await supabase.auth.getSession()
      if (!data.session) return null

      const u = data.session.user
      return {
        user: {
          id: u.id,
          nickname: u.user_metadata?.nickname || u.email || '用户',
          email: u.email || '',
          phone: u.phone || '',
          created_at: u.created_at || now(),
          updated_at: u.updated_at || now(),
        },
        session: { access_token: data.session.access_token },
      }
    },

    updateProfile: async (userId: string, updates: Partial<Pick<User, 'nickname' | 'email' | 'avatar_url'>>): Promise<User> => {
      const { data, error } = await supabase
        .from('profiles')
        .update({ nickname: updates.nickname, email: updates.email, avatar_url: updates.avatar_url, updated_at: now() })
        .eq('id', userId)
        .select()
        .single()

      if (error) throw new Error(error.message)

      // Also update auth metadata
      if (updates.nickname) {
        await supabase.auth.updateUser({ data: { nickname: updates.nickname } })
      }

      return {
        id: data.id,
        nickname: data.nickname,
        email: data.email || '',
        phone: data.phone || '',
        created_at: data.created_at,
        updated_at: data.updated_at,
      }
    },

    changePassword: async (_userId: string, _oldPassword: string, newPassword: string): Promise<void> => {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw new Error(error.message)
    },

    checkLockout: (identifier: string): { locked: boolean; remainingMinutes?: number; remainingSeconds?: number } | null => {
      const lockout = getLockout()
      const attempt = lockout[identifier]
      if (attempt?.lockedUntil) {
        const lockEnd = new Date(attempt.lockedUntil)
        const diffMs = lockEnd.getTime() - Date.now()
        if (diffMs > 0) {
          return {
            locked: true,
            remainingMinutes: Math.ceil(diffMs / 60000),
            remainingSeconds: Math.ceil(diffMs / 1000),
          }
        }
        delete lockout[identifier]
        setLockout(lockout)
      }
      return null
    },

    getFailedAttempts: (identifier: string): number => {
      const lockout = getLockout()
      return lockout[identifier]?.count || 0
    },
  },

  // Projects
  projects: {
    list: async (userId: string): Promise<Project[]> => {
      const { data, error } = await supabase
        .from('project_members')
        .select('project_id')
        .eq('user_id', userId)

      if (error) throw new Error(error.message)
      const projectIds = data.map(m => m.project_id)
      if (projectIds.length === 0) return []

      const { data: projects, error: err2 } = await supabase
        .from('projects')
        .select('*')
        .in('id', projectIds)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })

      if (err2) throw new Error(err2.message)
      return projects as Project[]
    },

    get: async (projectId: string): Promise<Project | null> => {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .eq('is_deleted', false)
        .single()

      if (error) return null
      return data as Project
    },

    create: async (name: string, description: string, ownerId: string): Promise<Project> => {
      const { data, error } = await supabase
        .from('projects')
        .insert({ name, description: description || '', owner_id: ownerId })
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as Project
    },

    update: async (projectId: string, updates: Partial<Pick<Project, 'name' | 'description'>>): Promise<Project> => {
      const { data, error } = await supabase
        .from('projects')
        .update({ ...updates, updated_at: now() })
        .eq('id', projectId)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as Project
    },

    delete: async (projectId: string): Promise<void> => {
      const { error } = await supabase
        .from('projects')
        .update({ is_deleted: true, updated_at: now() })
        .eq('id', projectId)

      if (error) throw new Error(error.message)
    },

    getUserRole: async (projectId: string, userId: string): Promise<string | null> => {
      const { data, error } = await supabase
        .from('project_members')
        .select('role')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .single()

      if (error) return null
      return data.role
    },
  },

  // Members
  members: {
    list: async (projectId: string): Promise<(ProjectMember & { user?: User })[]> => {
      const { data, error } = await supabase
        .from('project_members')
        .select('*, profiles:user_id(id, nickname, email, phone, avatar_url)')
        .eq('project_id', projectId)

      if (error) throw new Error(error.message)

      return (data as any[]).map(m => ({
        id: m.id,
        project_id: m.project_id,
        user_id: m.user_id,
        role: m.role,
        joined_at: m.joined_at,
        user: m.profiles ? {
          id: m.profiles.id,
          nickname: m.profiles.nickname,
          email: m.profiles.email || '',
          phone: m.profiles.phone || '',
          created_at: '',
          updated_at: '',
        } : undefined,
      }))
    },

    addUser: async (projectId: string, userId: string, role: string): Promise<ProjectMember> => {
      const { data, error } = await supabase
        .from('project_members')
        .insert({ project_id: projectId, user_id: userId, role })
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as ProjectMember
    },

    updateRole: async (memberId: string, role: string): Promise<ProjectMember> => {
      const { data, error } = await supabase
        .from('project_members')
        .update({ role })
        .eq('id', memberId)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as ProjectMember
    },

    remove: async (memberId: string): Promise<void> => {
      const { error } = await supabase
        .from('project_members')
        .delete()
        .eq('id', memberId)

      if (error) throw new Error(error.message)
    },

    searchUsers: async (query: string): Promise<User[]> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .or(`email.ilike.%${query}%,nickname.ilike.%${query}%,phone.ilike.%${query}%`)
        .limit(10)

      if (error) throw new Error(error.message)
      return (data as any[]).map(u => ({
        id: u.id,
        nickname: u.nickname,
        email: u.email || '',
        phone: u.phone || '',
        created_at: u.created_at,
        updated_at: u.updated_at,
      }))
    },
  },

  // Groups
  groups: {
    list: async (projectId: string): Promise<Group[]> => {
      const { data, error } = await supabase
        .from('groups')
        .select('*')
        .eq('project_id', projectId)
        .eq('is_deleted', false)
        .order('sort_order')

      if (error) throw new Error(error.message)
      return data as Group[]
    },

    get: async (groupId: string): Promise<Group | null> => {
      const { data, error } = await supabase
        .from('groups')
        .select('*')
        .eq('id', groupId)
        .eq('is_deleted', false)
        .single()

      if (error) return null
      return data as Group
    },

    create: async (projectId: string, name: string): Promise<Group> => {
      // Get max sort_order
      const { data: existing } = await supabase
        .from('groups')
        .select('sort_order')
        .eq('project_id', projectId)
        .order('sort_order', { ascending: false })
        .limit(1)

      const maxOrder = existing && existing.length > 0 ? existing[0].sort_order : 0

      const { data, error } = await supabase
        .from('groups')
        .insert({ project_id: projectId, name, sort_order: maxOrder + 1 })
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as Group
    },

    update: async (groupId: string, updates: Partial<Pick<Group, 'name' | 'sort_order'>>): Promise<Group> => {
      const { data, error } = await supabase
        .from('groups')
        .update(updates)
        .eq('id', groupId)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as Group
    },

    delete: async (groupId: string): Promise<void> => {
      const { error } = await supabase
        .from('groups')
        .update({ is_deleted: true })
        .eq('id', groupId)

      if (error) throw new Error(error.message)
    },

    reorder: async (orderedIds: string[]): Promise<void> => {
      for (let i = 0; i < orderedIds.length; i++) {
        await supabase
          .from('groups')
          .update({ sort_order: i })
          .eq('id', orderedIds[i])
      }
    },
  },

  // Group Members
  groupMembers: {
    list: async (groupId: string): Promise<GroupMember[]> => {
      const { data, error } = await supabase
        .from('group_members')
        .select('*')
        .eq('group_id', groupId)
        .eq('is_removed', false)
        .order('created_at')

      if (error) throw new Error(error.message)
      return data as GroupMember[]
    },

    add: async (groupId: string, name: string): Promise<GroupMember> => {
      const { data, error } = await supabase
        .from('group_members')
        .insert({ group_id: groupId, name })
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as GroupMember
    },

    update: async (memberId: string, name: string): Promise<GroupMember> => {
      const { data, error } = await supabase
        .from('group_members')
        .update({ name })
        .eq('id', memberId)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as GroupMember
    },

    remove: async (memberId: string): Promise<void> => {
      const { error } = await supabase
        .from('group_members')
        .update({ is_removed: true })
        .eq('id', memberId)

      if (error) throw new Error(error.message)
    },

    importFromText: async (groupId: string, text: string): Promise<GroupMember[]> => {
      const names = text
        .split(/[\n,，；;]+/)
        .map(n => n.trim())
        .filter(n => n.length > 0)
      const imported: GroupMember[] = []
      for (const name of names) {
        try {
          const member = await mockDb.groupMembers.add(groupId, name)
          imported.push(member)
        } catch {
          // Skip duplicates
        }
      }
      return imported
    },
  },

  // Score Records
  scores: {
    insert: async (record: Omit<ScoreRecord, 'id' | 'created_at' | 'is_revoked' | 'revoked_at'>): Promise<ScoreRecord> => {
      const { data, error } = await supabase
        .from('score_records')
        .insert({
          project_id: record.project_id,
          group_id: record.group_id,
          group_member_id: record.group_member_id || null,
          score_date: record.score_date,
          score_value: record.score_value,
          operator_id: record.operator_id,
          memo: record.memo || null,
        })
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as ScoreRecord
    },

    revoke: async (recordId: string): Promise<ScoreRecord> => {
      const { data, error } = await supabase
        .from('score_records')
        .update({ is_revoked: true, revoked_at: now() })
        .eq('id', recordId)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as ScoreRecord
    },

    list: async (projectId: string, filters?: {
      groupId?: string
      dateFrom?: string
      dateTo?: string
    }): Promise<ScoreRecord[]> => {
      let query = supabase
        .from('score_records')
        .select('*')
        .eq('project_id', projectId)

      if (filters?.groupId) query = query.eq('group_id', filters.groupId)
      if (filters?.dateFrom) query = query.gte('score_date', filters.dateFrom)
      if (filters?.dateTo) query = query.lte('score_date', filters.dateTo)

      const { data, error } = await query.order('created_at', { ascending: false })

      if (error) throw new Error(error.message)
      return data as ScoreRecord[]
    },

    getRecent: async (projectId: string, limit = 5): Promise<ScoreRecord[]> => {
      const { data, error } = await supabase
        .from('score_records')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(limit)

      if (error) throw new Error(error.message)
      return data as ScoreRecord[]
    },

    getGroupRanking: async (projectId: string, dateFrom?: string, dateTo?: string): Promise<{
      group_id: string; group_name: string; total_score: number; gap_to_first: number
    }[]> => {
      const { data: groups, error: err1 } = await supabase
        .from('groups')
        .select('id, name')
        .eq('project_id', projectId)
        .eq('is_deleted', false)

      if (err1) throw new Error(err1.message)

      const rankings = await Promise.all(groups.map(async g => {
        let query = supabase
          .from('score_records')
          .select('score_value')
          .eq('project_id', projectId)
          .eq('group_id', g.id)
          .eq('is_revoked', false)

        if (dateFrom) query = query.gte('score_date', dateFrom)
        if (dateTo) query = query.lte('score_date', dateTo)

        const { data: records, error } = await query

        if (error) return { group_id: g.id, group_name: g.name, total_score: 0, gap_to_first: 0 }
        const total = records.reduce((sum, r) => sum + r.score_value, 0)
        return { group_id: g.id, group_name: g.name, total_score: total, gap_to_first: 0 }
      }))

      rankings.sort((a, b) => b.total_score - a.total_score)
      if (rankings.length > 0) {
        const firstScore = rankings[0].total_score
        rankings.forEach(r => { r.gap_to_first = firstScore - r.total_score })
      }
      return rankings
    },

    getMemberRanking: async (projectId: string, dateFrom?: string, dateTo?: string, groupId?: string): Promise<{
      member_id: string; member_name: string; group_id: string; group_name: string; total_score: number
    }[]> => {
      const { data: members, error: err1 } = await supabase
        .from('group_members')
        .select('id, name, group_id, groups!inner(name, project_id, is_deleted)')
        .eq('is_removed', false)

      if (err1) throw new Error(err1.message)

      const filtered = (members as any[]).filter(m => {
        const g = m.groups
        if (g.is_deleted || g.project_id !== projectId) return false
        if (groupId && m.group_id !== groupId) return false
        return true
      })

      const result = await Promise.all(filtered.map(async m => {
        let query = supabase
          .from('score_records')
          .select('score_value')
          .eq('project_id', projectId)
          .eq('group_member_id', m.id)
          .eq('is_revoked', false)

        if (dateFrom) query = query.gte('score_date', dateFrom)
        if (dateTo) query = query.lte('score_date', dateTo)

        const { data: records, error } = await query
        if (error) return { member_id: m.id, member_name: m.name, group_id: m.group_id, group_name: m.groups?.name || '', total_score: 0 }
        const total = records.reduce((sum, r) => sum + r.score_value, 0)
        return { member_id: m.id, member_name: m.name, group_id: m.group_id, group_name: m.groups?.name || '', total_score: total }
      }))

      return result.sort((a, b) => b.total_score - a.total_score)
    },

    getDailySummary: async (projectId: string, dateFrom?: string, dateTo?: string): Promise<{
      date: string; total_score: number; record_count: number
    }[]> => {
      let query = supabase
        .from('score_records')
        .select('score_date, score_value')
        .eq('project_id', projectId)
        .eq('is_revoked', false)

      if (dateFrom) query = query.gte('score_date', dateFrom)
      if (dateTo) query = query.lte('score_date', dateTo)

      const { data: records, error } = await query.order('score_date')

      if (error) throw new Error(error.message)

      const dailyMap = new Map<string, { total: number; count: number }>()
      records.forEach(r => {
        const cur = dailyMap.get(r.score_date) || { total: 0, count: 0 }
        cur.total += r.score_value
        cur.count += 1
        dailyMap.set(r.score_date, cur)
      })

      return Array.from(dailyMap.entries())
        .map(([date, d]) => ({ date, total_score: d.total, record_count: d.count }))
        .sort((a, b) => a.date.localeCompare(b.date))
    },

    clearAll: async (projectId: string): Promise<number> => {
      const { count, error } = await supabase
        .from('score_records')
        .delete({ count: 'exact' })
        .eq('project_id', projectId)

      if (error) throw new Error(error.message)
      return count || 0
    },

    getAllDates: async (projectId: string): Promise<string[]> => {
      const { data, error } = await supabase
        .from('score_records')
        .select('score_date')
        .eq('project_id', projectId)
        .order('score_date')

      if (error) throw new Error(error.message)
      const dates = new Set(data.map(r => r.score_date))
      return Array.from(dates)
    },
  },
}
