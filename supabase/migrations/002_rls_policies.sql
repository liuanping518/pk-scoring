-- ============================================================
-- 002_rls_policies.sql
-- Row Level Security 策略
-- ============================================================

-- 启用所有表的 RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.score_records ENABLE ROW LEVEL SECURITY;

-- ===== profiles =====
-- 用户可查看所有用户的公开信息
CREATE POLICY "profiles_read_all" ON public.profiles
  FOR SELECT USING (true);
-- 用户只能修改自己的信息
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- ===== projects =====
-- 成员可查看所属项目
CREATE POLICY "projects_read_member" ON public.projects
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = id AND user_id = auth.uid()
    )
  );
-- 任何人登录后都可创建项目
CREATE POLICY "projects_insert_auth" ON public.projects
  FOR INSERT WITH CHECK (auth.uid() = owner_id);
-- 仅 owner 可更新
CREATE POLICY "projects_update_owner" ON public.projects
  FOR UPDATE USING (auth.uid() = owner_id);
-- 仅 owner 可软删除
CREATE POLICY "projects_delete_owner" ON public.projects
  FOR DELETE USING (auth.uid() = owner_id);

-- ===== project_members =====
-- 成员可查看同项目的所有成员
CREATE POLICY "members_read_same_project" ON public.project_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.project_members pm
      WHERE pm.project_id = project_id AND pm.user_id = auth.uid()
    )
  );
-- 仅 owner 可增删改成员
CREATE POLICY "members_insert_owner" ON public.project_members
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = project_id AND user_id = auth.uid() AND role = 'owner'
    )
  );
CREATE POLICY "members_update_owner" ON public.project_members
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = project_id AND user_id = auth.uid() AND role = 'owner'
    )
  );
CREATE POLICY "members_delete_owner" ON public.project_members
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = project_id AND user_id = auth.uid() AND role = 'owner'
    )
  );

-- ===== groups =====
-- 项目成员可查看小组
CREATE POLICY "groups_read_member" ON public.groups
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = groups.project_id AND user_id = auth.uid()
    )
  );
-- 仅 owner 可增删改
CREATE POLICY "groups_insert_owner" ON public.groups
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = groups.project_id AND user_id = auth.uid() AND role = 'owner'
    )
  );
CREATE POLICY "groups_update_owner" ON public.groups
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = groups.project_id AND user_id = auth.uid() AND role = 'owner'
    )
  );
CREATE POLICY "groups_delete_owner" ON public.groups
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = groups.project_id AND user_id = auth.uid() AND role = 'owner'
    )
  );

-- ===== group_members =====
-- 项目成员可查看
CREATE POLICY "group_members_read_project_member" ON public.group_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.groups g
      JOIN public.project_members pm ON pm.project_id = g.project_id
      WHERE g.id = group_members.group_id AND pm.user_id = auth.uid()
    )
  );
-- 仅 owner 可增删改
CREATE POLICY "group_members_modify_owner" ON public.group_members
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.groups g
      JOIN public.project_members pm ON pm.project_id = g.project_id
      WHERE g.id = group_members.group_id AND pm.user_id = auth.uid() AND pm.role = 'owner'
    )
  );

-- ===== score_records =====
-- 项目成员可查看记分记录
CREATE POLICY "scores_read_member" ON public.score_records
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = score_records.project_id AND user_id = auth.uid()
    )
  );
-- owner 和 editor 可插入
CREATE POLICY "scores_insert_editor" ON public.score_records
  FOR INSERT WITH CHECK (
    auth.uid() = operator_id
    AND EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = score_records.project_id
        AND user_id = auth.uid()
        AND role IN ('owner', 'editor')
    )
  );
-- 仅自己的记录可撤销（5 分钟内）
CREATE POLICY "scores_update_own" ON public.score_records
  FOR UPDATE USING (
    auth.uid() = operator_id
    AND is_revoked = false
    AND created_at > (now() - INTERVAL '5 minutes')
  );
