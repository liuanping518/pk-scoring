-- ============================================================
-- 001_create_tables.sql
-- 课程现场 PK 评分记分统计系统 - 数据库表创建
-- ============================================================

-- 1. 用户扩展信息表 (profiles)
-- 关联 Supabase auth.users，使用触发器自动创建
CREATE TABLE public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname    VARCHAR(20)  NOT NULL,
  email       VARCHAR(100),
  phone       VARCHAR(20),
  avatar_url  VARCHAR(500),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 2. 项目表
CREATE TABLE public.projects (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(30)  NOT NULL,
  description VARCHAR(200),
  owner_id    UUID         NOT NULL REFERENCES auth.users(id),
  is_deleted  BOOLEAN      NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 3. 项目成员表
CREATE TABLE public.project_members (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL DEFAULT 'editor'
             CHECK (role IN ('owner', 'editor', 'viewer')),
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);

-- 4. 小组表
CREATE TABLE public.groups (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID         NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name        VARCHAR(20)  NOT NULL,
  sort_order  INT          NOT NULL DEFAULT 0,
  is_deleted  BOOLEAN      NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 5. 小组成员表
CREATE TABLE public.group_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    UUID         NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  name        VARCHAR(30)  NOT NULL,
  is_removed  BOOLEAN      NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_group_member_unique
  ON public.group_members (group_id, name)
  WHERE is_removed = false;

-- 6. 记分记录表
CREATE TABLE public.score_records (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id       UUID        NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  group_id         UUID        NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  group_member_id  UUID        REFERENCES public.group_members(id) ON DELETE SET NULL,
  score_date       DATE        NOT NULL,
  score_value      INT         NOT NULL,
  operator_id      UUID        NOT NULL REFERENCES auth.users(id),
  memo             VARCHAR(100),
  is_revoked       BOOLEAN     NOT NULL DEFAULT false,
  revoked_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 索引
CREATE INDEX idx_score_records_project_date ON public.score_records(project_id, score_date);
CREATE INDEX idx_score_records_project_group ON public.score_records(project_id, group_id);
CREATE INDEX idx_score_records_project_member ON public.score_records(project_id, group_member_id);
CREATE INDEX idx_score_records_created_at ON public.score_records(created_at);
CREATE INDEX idx_groups_project_sort ON public.groups(project_id, sort_order);
CREATE INDEX idx_project_members_project ON public.project_members(project_id);
