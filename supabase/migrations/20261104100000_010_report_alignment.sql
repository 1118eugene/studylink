-- 010: align schema with the final report (ERD, FR13, FR14, NFR3, NFR11)
alter table public.audit_logs
  add column if not exists module text,
  add column if not exists description text,
  add column if not exists ip_address text;

alter table public.users
  add column if not exists failed_login_count integer not null default 0,
  add column if not exists locked_until timestamptz;

create table if not exists public.ai_interactions (
  id bigint generated always as identity primary key,
  user_id bigint references public.users(id) on delete set null,
  course_code text,
  prompt_summary text,
  status text not null default 'ok',
  created_at timestamptz not null default now()
);
create index if not exists ai_interactions_user_idx on public.ai_interactions (user_id);
alter table public.ai_interactions enable row level security;