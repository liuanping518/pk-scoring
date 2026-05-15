export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          nickname: string
          email: string | null
          phone: string | null
          avatar_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          nickname: string
          email?: string | null
          phone?: string | null
          avatar_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          nickname?: string
          email?: string | null
          phone?: string | null
          avatar_url?: string | null
          updated_at?: string
        }
      }
      projects: {
        Row: {
          id: string
          name: string
          description: string
          owner_id: string
          is_deleted: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string
          owner_id: string
          is_deleted?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          name?: string
          description?: string
          is_deleted?: boolean
          updated_at?: string
        }
      }
      project_members: {
        Row: {
          id: string
          project_id: string
          user_id: string
          role: string
          joined_at: string
        }
        Insert: {
          id?: string
          project_id: string
          user_id: string
          role?: string
          joined_at?: string
        }
        Update: {
          role?: string
        }
      }
      groups: {
        Row: {
          id: string
          project_id: string
          name: string
          sort_order: number
          is_deleted: boolean
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          name: string
          sort_order?: number
          is_deleted?: boolean
          created_at?: string
        }
        Update: {
          name?: string
          sort_order?: number
          is_deleted?: boolean
        }
      }
      group_members: {
        Row: {
          id: string
          group_id: string
          name: string
          is_removed: boolean
          created_at: string
        }
        Insert: {
          id?: string
          group_id: string
          name: string
          is_removed?: boolean
          created_at?: string
        }
        Update: {
          name?: string
          is_removed?: boolean
        }
      }
      score_records: {
        Row: {
          id: string
          project_id: string
          group_id: string
          group_member_id: string | null
          score_date: string
          score_value: number
          operator_id: string
          memo: string | null
          is_revoked: boolean
          revoked_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          group_id: string
          group_member_id?: string | null
          score_date: string
          score_value: number
          operator_id: string
          memo?: string | null
          is_revoked?: boolean
          revoked_at?: string | null
          created_at?: string
        }
        Update: {
          is_revoked?: boolean
          revoked_at?: string | null
        }
      }
    }
  }
}
