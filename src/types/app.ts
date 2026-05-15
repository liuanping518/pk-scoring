export interface User {
  id: string
  nickname: string
  email: string
  phone?: string
  avatar_url?: string
  created_at: string
  updated_at: string
}

export interface Project {
  id: string
  name: string
  description: string
  owner_id: string
  is_deleted: boolean
  created_at: string
  updated_at: string
}

export type ProjectMemberRole = 'owner' | 'editor' | 'viewer'

export interface ProjectMember {
  id: string
  project_id: string
  user_id: string
  role: ProjectMemberRole
  joined_at: string
}

export interface Group {
  id: string
  project_id: string
  name: string
  sort_order: number
  is_deleted: boolean
  created_at: string
}

export interface GroupMember {
  id: string
  group_id: string
  name: string
  is_removed: boolean
  created_at: string
}

export interface ScoreRecord {
  id: string
  project_id: string
  group_id: string
  group_member_id?: string | null
  score_date: string
  score_value: number
  operator_id: string
  memo?: string
  is_revoked: boolean
  revoked_at?: string | null
  created_at: string
}

export interface ProjectWithMeta extends Project {
  member_count: number
  group_count: number
  user_role: ProjectMemberRole
}

export interface GroupWithMembers extends Group {
  members: GroupMember[]
  total_score: number
}

export interface ScoreRecordWithDetails extends ScoreRecord {
  group_name: string
  member_name?: string
  operator_name: string
}

export interface GroupRank {
  group_id: string
  group_name: string
  total_score: number
  gap_to_first?: number
}

export interface MemberRank {
  member_id: string
  member_name: string
  group_id: string
  group_name: string
  total_score: number
}

export interface DailySummary {
  date: string
  total_score: number
  record_count: number
}

export interface StatsSummary {
  group_ranks: GroupRank[]
  member_ranks: MemberRank[]
  daily_summaries: DailySummary[]
  total_score: number
  total_records: number
}

export interface OperationLog {
  id: string
  operator_name: string
  operator_id: string
  project_id: string
  project_name: string
  group_name: string
  member_name?: string
  action: string
  score_value: number
  created_at: string
}
