-- Fluixide Phase 1 schema
-- Run this in the Supabase SQL editor (or `supabase db push`) before using
-- synced projects. Guest mode works without Supabase and stores data locally.
--
-- Authentication: Supabase Auth (email/password and GitHub OAuth).
-- Every row is scoped to the authenticated user through RLS.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.projects (
  -- Client-generated text ids keep the local-first store and Supabase in sync.
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default 'Untitled project',
  template text not null default 'blank'
    check (template in ('html', 'python', 'node', 'blank')),
  github_repo text,
  github_branch text,
  -- Last committed content per path, used to compute source-control changes.
  snapshot jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.files (
  id text primary key,
  project_id text not null references public.projects (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path text not null,
  content text not null default '',
  is_folder boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint files_project_path_key unique (project_id, path)
);

create table if not exists public.ai_messages (
  id text primary key,
  project_id text not null references public.projects (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  thread_id text not null default 'main',
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  meta jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index if not exists projects_owner_updated_idx
  on public.projects (owner_id, updated_at desc);

create index if not exists files_project_path_idx
  on public.files (project_id, path);

create index if not exists files_owner_idx
  on public.files (owner_id);

create index if not exists ai_messages_project_created_idx
  on public.ai_messages (project_id, created_at asc);

create index if not exists ai_messages_owner_idx
  on public.ai_messages (owner_id);

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------

create or replace function public.fluixide_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_touch_updated_at on public.projects;
create trigger projects_touch_updated_at
  before update on public.projects
  for each row execute function public.fluixide_touch_updated_at();

drop trigger if exists files_touch_updated_at on public.files;
create trigger files_touch_updated_at
  before update on public.files
  for each row execute function public.fluixide_touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.projects enable row level security;
alter table public.files enable row level security;
alter table public.ai_messages enable row level security;

-- Projects: owners can do everything with their own projects only.
drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own"
  on public.projects for select
  to authenticated
  using (owner_id = auth.uid());

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own"
  on public.projects for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own"
  on public.projects for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own"
  on public.projects for delete
  to authenticated
  using (owner_id = auth.uid());

-- Files: access is derived from the parent project's ownership, and the
-- redundant owner_id column must match the caller (defence in depth).
drop policy if exists "files_select_own" on public.files;
create policy "files_select_own"
  on public.files for select
  to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = files.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "files_insert_own" on public.files;
create policy "files_insert_own"
  on public.files for insert
  to authenticated
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = files.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "files_update_own" on public.files;
create policy "files_update_own"
  on public.files for update
  to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = files.project_id and p.owner_id = auth.uid()
    )
  )
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = files.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "files_delete_own" on public.files;
create policy "files_delete_own"
  on public.files for delete
  to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = files.project_id and p.owner_id = auth.uid()
    )
  );

-- AI messages: same ownership rules as files.
drop policy if exists "ai_messages_select_own" on public.ai_messages;
create policy "ai_messages_select_own"
  on public.ai_messages for select
  to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = ai_messages.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "ai_messages_insert_own" on public.ai_messages;
create policy "ai_messages_insert_own"
  on public.ai_messages for insert
  to authenticated
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = ai_messages.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "ai_messages_update_own" on public.ai_messages;
create policy "ai_messages_update_own"
  on public.ai_messages for update
  to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = ai_messages.project_id and p.owner_id = auth.uid()
    )
  )
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = ai_messages.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "ai_messages_delete_own" on public.ai_messages;
create policy "ai_messages_delete_own"
  on public.ai_messages for delete
  to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = ai_messages.project_id and p.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------
-- The anon role intentionally gets no table access; guest mode is local-only.

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.files to authenticated;
grant select, insert, update, delete on public.ai_messages to authenticated;
grant execute on function public.fluixide_touch_updated_at() to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
-- Files changes stream across a user's devices. DELETE payloads need the full
-- old row so the client can identify which file disappeared.

alter table public.files replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'files'
    ) then
      alter publication supabase_realtime add table public.files;
    end if;
  end if;
end;
$$;
