import type { User, Project, ProjectMember, Group, GroupMember, ScoreRecord } from '@/types/app'

const STORAGE_PREFIX = 'pk_scoring_'

function generateId(): string {
  return crypto.randomUUID()
}
function now(): string {
  return new Date().toISOString()
}
function today(): string {
  return new Date().toISOString().split('T')[0]
}

function readStore<T>(key: string, defaultValue: T): T {
  try { return JSON.parse(localStorage.getItem(STORAGE_PREFIX + key) || 'null') ?? defaultValue }
  catch { return defaultValue }
}
function writeStore<T>(key: string, value: T): void {
  localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value))
}

type AuthStore = { users: User[]; sessions: Record<string, { userId: string; expiresAt: string }> }
type LockoutStore = { attempts: Record<string, { count: number; lastAttempt: string; lockedUntil?: string }> }
type DataStore = { projects: Project[]; project_members: ProjectMember[]; groups: Group[]; group_members: GroupMember[]; score_records: ScoreRecord[] }

const authS = () => readStore<AuthStore>('auth', { users: [], sessions: {} })
const saveAuth = (s: AuthStore) => writeStore('auth', s)
const lockoutS = () => readStore<LockoutStore>('lockout', { attempts: {} })
const saveLockout = (s: LockoutStore) => writeStore('lockout', s)
const dataS = () => readStore<DataStore>('data', { projects: [], project_members: [], groups: [], group_members: [], score_records: [] })
const saveData = (s: DataStore) => writeStore('data', s)

function isPhone(v: string) { return /^1\d{10}$/.test(v) }

export function getCurrentToken() { return localStorage.getItem(STORAGE_PREFIX + 'current_token') }
export function setCurrentToken(t: string) { localStorage.setItem(STORAGE_PREFIX + 'current_token', t) }
export function removeCurrentToken() { localStorage.removeItem(STORAGE_PREFIX + 'current_token') }

export const mockDb = {
  auth: {
    signUp: async (identifier: string, _pw: string, nickname: string, phone?: string) => {
      const s = authS()
      const isE = !isPhone(identifier)
      if (isE) { if (s.users.find(u => u.email === identifier)) throw new Error('该邮箱已注册') }
      else { if (s.users.find(u => u.phone === identifier)) throw new Error('该手机号已注册') }
      const user: User = { id: generateId(), nickname, email: isE ? identifier : '', phone: isE ? (phone||'') : identifier, created_at: now(), updated_at: now() }
      s.users.push(user)
      const token = generateId()
      s.sessions[token] = { userId: user.id, expiresAt: new Date(Date.now() + 7*86400000).toISOString() }
      saveAuth(s)
      return { user, session: { access_token: token } }
    },
    signIn: async (identifier: string, _pw: string) => {
      const s = authS(); const lo = lockoutS()
      const att = lo.attempts[identifier]
      if (att?.lockedUntil && new Date(att.lockedUntil) > new Date()) {
        const m = Math.ceil((new Date(att.lockedUntil).getTime() - Date.now())/60000)
        throw new Error(`账号已锁定，请 ${m} 分钟后重试`)
      }
      const isE = !isPhone(identifier)
      const user = isE ? s.users.find(u => u.email === identifier) : s.users.find(u => u.phone === identifier)
      if (!user) throw new Error('账号未注册')
      const cur = lo.attempts[identifier] || { count: 0, lastAttempt: '' }
      cur.count++; cur.lastAttempt = now()
      if (cur.count >= 5) { cur.lockedUntil = new Date(Date.now() + 15*60000).toISOString(); lo.attempts[identifier] = cur; saveLockout(lo); throw new Error('密码错误次数过多，账号已锁定 15 分钟') }
      lo.attempts[identifier] = cur; saveLockout(lo)
      delete lo.attempts[identifier]; saveLockout(lo)
      const token = generateId()
      s.sessions[token] = { userId: user.id, expiresAt: new Date(Date.now() + 7*86400000).toISOString() }
      saveAuth(s)
      return { user, session: { access_token: token } }
    },
    signOut: async (_token?: string) => {},
    getSession: async (_token?: string) => {
      const token = getCurrentToken()
      if (!token) return null
      const s = authS(); const sess = s.sessions[token]
      if (!sess) return null
      if (new Date(sess.expiresAt) < new Date()) { delete s.sessions[token]; saveAuth(s); return null }
      const user = s.users.find(u => u.id === sess.userId)
      return user ? { user, session: { access_token: token } } : null
    },
    updateProfile: async (userId: string, updates: Partial<Pick<User, 'nickname' | 'email' | 'avatar_url'>>) => {
      const s = authS(); const i = s.users.findIndex(u => u.id === userId)
      if (i === -1) throw new Error('用户不存在')
      s.users[i] = { ...s.users[i], ...updates, updated_at: now() }; saveAuth(s); return s.users[i]
    },
    changePassword: async () => {},
    checkLockout: (identifier: string) => {
      const lo = lockoutS(); const a = lo.attempts[identifier]
      if (a?.lockedUntil && new Date(a.lockedUntil) > new Date()) {
        const ms = new Date(a.lockedUntil).getTime() - Date.now()
        return { locked: true, remainingMinutes: Math.ceil(ms/60000), remainingSeconds: Math.ceil(ms/1000) }
      }
      return null
    },
    getFailedAttempts: (identifier: string) => { return lockoutS().attempts[identifier]?.count || 0 },
  },

  projects: {
    list: async (userId: string) => {
      const s = dataS(); const ids = new Set(s.project_members.filter(m => m.user_id === userId).map(m => m.project_id))
      return s.projects.filter(p => ids.has(p.id) && !p.is_deleted).sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    },
    get: async (projectId: string) => dataS().projects.find(p => p.id === projectId && !p.is_deleted) ?? null,
    create: async (name: string, description: string, ownerId: string) => {
      const s = dataS(); const p: Project = { id: generateId(), name, description: description||'', owner_id: ownerId, is_deleted: false, created_at: now(), updated_at: now() }
      s.projects.push(p); s.project_members.push({ id: generateId(), project_id: p.id, user_id: ownerId, role: 'owner', joined_at: now() }); saveData(s); return p
    },
    update: async (projectId: string, updates: Partial<Pick<Project, 'name'|'description'>>) => {
      const s = dataS(); const i = s.projects.findIndex(p => p.id === projectId)
      if (i === -1) throw new Error('项目不存在')
      s.projects[i] = { ...s.projects[i], ...updates, updated_at: now() }; saveData(s); return s.projects[i]
    },
    delete: async (projectId: string) => {
      const s = dataS(); const i = s.projects.findIndex(p => p.id === projectId)
      if (i === -1) throw new Error('项目不存在')
      s.projects[i].is_deleted = true; s.projects[i].updated_at = now(); saveData(s)
    },
    getUserRole: async (projectId: string, userId: string) => {
      const m = dataS().project_members.find(m => m.project_id === projectId && m.user_id === userId)
      return m?.role ?? null
    },
  },

  members: {
    list: async (projectId: string) => {
      const s = dataS(); const au = authS()
      return s.project_members.filter(m => m.project_id === projectId).map(m => ({ ...m, user: au.users.find(u => u.id === m.user_id) }))
    },
    addUser: async (projectId: string, userId: string, role: string) => {
      const s = dataS()
      if (s.project_members.find(m => m.project_id === projectId && m.user_id === userId)) throw new Error('该用户已是项目成员')
      const m: ProjectMember = { id: generateId(), project_id: projectId, user_id: userId, role: role as ProjectMember['role'], joined_at: now() }
      s.project_members.push(m); saveData(s); return m
    },
    updateRole: async (memberId: string, role: string) => {
      const s = dataS(); const i = s.project_members.findIndex(m => m.id === memberId)
      if (i === -1) throw new Error('成员不存在')
      s.project_members[i].role = role as ProjectMember['role']; saveData(s); return s.project_members[i]
    },
    remove: async (memberId: string) => {
      const s = dataS(); const i = s.project_members.findIndex(m => m.id === memberId)
      if (i === -1) throw new Error('成员不存在')
      s.project_members.splice(i, 1); saveData(s)
    },
    searchUsers: async (query: string) => {
      return authS().users.filter(u => u.email.includes(query) || u.nickname.includes(query) || (u.phone||'').includes(query))
    },
  },

  groups: {
    list: async (projectId: string) => {
      return dataS().groups.filter(g => g.project_id === projectId && !g.is_deleted).sort((a,b) => a.sort_order - b.sort_order)
    },
    get: async (groupId: string) => dataS().groups.find(g => g.id === groupId && !g.is_deleted) ?? null,
    create: async (projectId: string, name: string) => {
      const s = dataS(); const max = s.groups.filter(g => g.project_id === projectId).reduce((mx,g) => Math.max(mx,g.sort_order), 0)
      const g: Group = { id: generateId(), project_id: projectId, name, sort_order: max+1, is_deleted: false, created_at: now() }
      s.groups.push(g); saveData(s); return g
    },
    update: async (groupId: string, updates: Partial<Pick<Group, 'name'|'sort_order'>>) => {
      const s = dataS(); const i = s.groups.findIndex(g => g.id === groupId)
      if (i === -1) throw new Error('小组不存在')
      s.groups[i] = { ...s.groups[i], ...updates }; saveData(s); return s.groups[i]
    },
    delete: async (groupId: string) => {
      const s = dataS(); const i = s.groups.findIndex(g => g.id === groupId)
      if (i === -1) throw new Error('小组不存在')
      s.groups[i].is_deleted = true; saveData(s)
    },
    reorder: async (orderedIds: string[]) => {
      const s = dataS(); orderedIds.forEach((id,i) => { const g = s.groups.find(g2 => g2.id === id); if (g) g.sort_order = i }); saveData(s)
    },
  },

  groupMembers: {
    list: async (groupId: string) => {
      return dataS().group_members.filter(m => m.group_id === groupId && !m.is_removed).sort((a,b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    },
    add: async (groupId: string, name: string) => {
      const s = dataS()
      if (s.group_members.find(m => m.group_id === groupId && m.name === name && !m.is_removed)) throw new Error('该成员已存在')
      const m: GroupMember = { id: generateId(), group_id: groupId, name, is_removed: false, created_at: now() }
      s.group_members.push(m); saveData(s); return m
    },
    update: async (memberId: string, name: string) => {
      const s = dataS(); const i = s.group_members.findIndex(m => m.id === memberId)
      if (i === -1) throw new Error('成员不存在')
      s.group_members[i].name = name; saveData(s); return s.group_members[i]
    },
    remove: async (memberId: string) => {
      const s = dataS(); const i = s.group_members.findIndex(m => m.id === memberId)
      if (i === -1) throw new Error('成员不存在')
      s.group_members[i].is_removed = true; saveData(s)
    },
    importFromText: async (groupId: string, text: string) => {
      const names = text.split(/[\n,，；;]+/).map(n => n.trim()).filter(n => n.length > 0)
      const imported: GroupMember[] = []
      for (const name of names) { try { imported.push(await mockDb.groupMembers.add(groupId, name)) } catch {} }
      return imported
    },
  },

  scores: {
    insert: async (record: Omit<ScoreRecord, 'id'|'created_at'|'is_revoked'|'revoked_at'>) => {
      const s = dataS(); const r: ScoreRecord = { ...record, id: generateId(), is_revoked: false, revoked_at: null, created_at: now() }
      s.score_records.push(r); saveData(s); return r
    },
    revoke: async (recordId: string) => {
      const s = dataS(); const i = s.score_records.findIndex(r => r.id === recordId)
      if (i === -1) throw new Error('记录不存在')
      if (s.score_records[i].is_revoked) throw new Error('记录已被撤销')
      if (Date.now() - new Date(s.score_records[i].created_at).getTime() > 5*60*1000) throw new Error('超过5分钟，无法撤销')
      s.score_records[i].is_revoked = true; s.score_records[i].revoked_at = now(); saveData(s); return s.score_records[i]
    },
    list: async (projectId: string, filters?: { groupId?: string; dateFrom?: string; dateTo?: string }) => {
      let r = dataS().score_records.filter(r2 => r2.project_id === projectId)
      if (filters?.groupId) r = r.filter(r2 => r2.group_id === filters.groupId)
      if (filters?.dateFrom) r = r.filter(r2 => r2.score_date >= filters.dateFrom!)
      if (filters?.dateTo) r = r.filter(r2 => r2.score_date <= filters.dateTo!)
      return r.sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    },
    getRecent: async (projectId: string, limit = 5) => {
      return dataS().score_records.filter(r => r.project_id === projectId).sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, limit)
    },
    getGroupRanking: async (projectId: string, dateFrom?: string, dateTo?: string) => {
      const s = dataS(); const groups = s.groups.filter(g => g.project_id === projectId && !g.is_deleted)
      const ranks = groups.map(g => {
        let recs = s.score_records.filter(r => r.project_id === projectId && r.group_id === g.id && !r.is_revoked)
        if (dateFrom) recs = recs.filter(r => r.score_date >= dateFrom)
        if (dateTo) recs = recs.filter(r => r.score_date <= dateTo)
        return { group_id: g.id, group_name: g.name, total_score: recs.reduce((sm,r) => sm+r.score_value,0), gap_to_first: 0 }
      })
      ranks.sort((a,b) => b.total_score - a.total_score)
      if (ranks.length > 0) { const first = ranks[0].total_score; ranks.forEach(r => { r.gap_to_first = first - r.total_score }) }
      return ranks
    },
    getMemberRanking: async (projectId: string, dateFrom?: string, dateTo?: string, groupId?: string) => {
      const s = dataS(); const groups = s.groups.filter(g => g.project_id === projectId && !g.is_deleted)
      const gMap = new Map(groups.map(g => [g.id, g.name]))
      const members = s.group_members.filter(m => {
        if (m.is_removed) return false; const g = groups.find(g2 => g2.id === m.group_id)
        return !!(g && !g.is_deleted && (!groupId || m.group_id === groupId))
      })
      return members.map(m => {
        let recs = s.score_records.filter(r => r.project_id === projectId && r.group_member_id === m.id && !r.is_revoked)
        if (dateFrom) recs = recs.filter(r => r.score_date >= dateFrom)
        if (dateTo) recs = recs.filter(r => r.score_date <= dateTo)
        return { member_id: m.id, member_name: m.name, group_id: m.group_id, group_name: gMap.get(m.group_id)||'', total_score: recs.reduce((sm,r) => sm+r.score_value,0) }
      }).sort((a,b) => b.total_score - a.total_score)
    },
    getDailySummary: async (projectId: string, dateFrom?: string, dateTo?: string) => {
      const s = dataS(); let recs = s.score_records.filter(r => r.project_id === projectId && !r.is_revoked)
      if (dateFrom) recs = recs.filter(r => r.score_date >= dateFrom)
      if (dateTo) recs = recs.filter(r => r.score_date <= dateTo)
      const map = new Map<string, { total: number; count: number }>()
      recs.forEach(r => { const c = map.get(r.score_date)||{total:0,count:0}; c.total += r.score_value; c.count++; map.set(r.score_date, c) })
      return Array.from(map.entries()).map(([d,v]) => ({ date: d, total_score: v.total, record_count: v.count })).sort((a,b) => a.date.localeCompare(b.date))
    },
    clearAll: async (projectId: string) => {
      const s = dataS(); const before = s.score_records.filter(r => r.project_id === projectId).length
      s.score_records = s.score_records.filter(r => r.project_id !== projectId); saveData(s); return before
    },
    getAllDates: async (projectId: string) => {
      const dates = new Set(dataS().score_records.filter(r => r.project_id === projectId).map(r => r.score_date))
      return Array.from(dates).sort()
    },
  },
}

// Seed data
export function seedMockData(): void {
  if (localStorage.getItem(STORAGE_PREFIX + 'seeded')) return

  const auth: AuthStore = { users: [], sessions: {} }
  const uA: User = { id: 'user-admin-01', nickname: '王老师', email: 'wang@example.com', created_at: '2026-05-01T08:00:00.000Z', updated_at: '2026-05-01T08:00:00.000Z' }
  const uB: User = { id: 'user-editor-01', nickname: '小李', email: 'li@example.com', created_at: '2026-05-01T08:00:00.000Z', updated_at: '2026-05-01T08:00:00.000Z' }
  const uC: User = { id: 'user-editor-02', nickname: '小张', email: 'zhang@example.com', created_at: '2026-05-01T08:00:00.000Z', updated_at: '2026-05-01T08:00:00.000Z' }
  auth.users = [uA, uB, uC]
  const token = 'mock-token-admin'
  auth.sessions[token] = { userId: uA.id, expiresAt: new Date(Date.now() + 7*86400000).toISOString() }
  writeStore('auth', auth)

  const data: DataStore = { projects: [], project_members: [], groups: [], group_members: [], score_records: [] }
  const p1: Project = { id: 'proj-001', name: '第3期训练营', description: '团队协作与领导力培训', owner_id: uA.id, is_deleted: false, created_at: '2026-05-10T09:00:00.000Z', updated_at: '2026-05-10T09:00:00.000Z' }
  const p2: Project = { id: 'proj-002', name: '产品创新工作坊', description: '为期2天的创新思维与产品设计培训', owner_id: uA.id, is_deleted: false, created_at: '2026-05-08T14:00:00.000Z', updated_at: '2026-05-08T14:00:00.000Z' }
  data.projects = [p1, p2]
  data.project_members = [
    { id: 'pm-001', project_id: p1.id, user_id: uA.id, role: 'owner', joined_at: '2026-05-10T09:00:00.000Z' },
    { id: 'pm-002', project_id: p1.id, user_id: uB.id, role: 'editor', joined_at: '2026-05-10T09:00:00.000Z' },
    { id: 'pm-003', project_id: p1.id, user_id: uC.id, role: 'editor', joined_at: '2026-05-10T09:00:00.000Z' },
    { id: 'pm-004', project_id: p2.id, user_id: uA.id, role: 'owner', joined_at: '2026-05-08T14:00:00.000Z' },
    { id: 'pm-005', project_id: p2.id, user_id: uB.id, role: 'viewer', joined_at: '2026-05-08T14:00:00.000Z' },
  ]
  const gn = ['龙腾队','虎跃队','凤翔队','鲲鹏队','麒麟队','猎豹队']
  const g1 = gn.map((n,i) => ({ id: `group-p1-${i+1}`, project_id: p1.id, name: n, sort_order: i, is_deleted: false, created_at: '2026-05-10T09:00:00.000Z' }))
  const g2 = ['创意组','执行组','技术组','市场组'].map((n,i) => ({ id: `group-p2-${i+1}`, project_id: p2.id, name: n, sort_order: i, is_deleted: false, created_at: '2026-05-08T14:00:00.000Z' }))
  data.groups = [...g1, ...g2]
  const mn = [['张三','李四','王五','赵六'],['钱七','孙八','周九','吴十'],['郑一','陈二','林三','黄四'],['杨五','刘六','沈七','韩八'],['马九','朱十','胡一','高二'],['林一','何二','郭三','罗四']]
  data.group_members = g1.flatMap((g,i) => mn[i].map(n => ({ id: `gm-${g.id}-${n}`, group_id: g.id, name: n, is_removed: false, created_at: '2026-05-10T09:00:00.000Z' })))
  const days = ['2026-05-10','2026-05-11','2026-05-12']
  const ops = [uA.id, uB.id, uC.id]
  const seed = [
    [0,200,0],[1,200,1],[2,500,0],[0,100,1],[3,200,0],[4,300,1],[5,100,0],[1,500,0],[2,100,1],[0,1000,0],
    [4,200,0],[3,100,1],[5,200,1],[1,100,0],[2,200,0],[0,200,0],[3,500,1],[4,100,0],[5,300,0],[1,200,1],
    [2,100,0],[0,200,1],[3,200,0],[4,500,0],[5,100,1],[1,1000,0],[2,200,1],[0,500,0],
  ]
  data.score_records = seed.map((s,i) => ({
    id: `sr-p1-${i+1}`, project_id: p1.id, group_id: g1[s[0]].id, group_member_id: null,
    score_date: days[Math.floor(i/(seed.length/days.length))], score_value: s[1], operator_id: ops[s[2]],
    is_revoked: false, revoked_at: null, memo: '',
    created_at: new Date(`2026-05-${10+Math.floor(i/(seed.length/days.length))}T${String(9+(i%8)).padStart(2,'0')}:${String((i*7)%60).padStart(2,'0')}:00.000Z`).toISOString(),
  }))
  writeStore('data', data)
  setCurrentToken(token)
  localStorage.setItem(STORAGE_PREFIX + 'seeded', '1')
}

// Remove Supabase import — use localStorage only
// Keep seedData import from App.tsx working
