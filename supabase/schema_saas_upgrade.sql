-- ============================================================================
-- HMU Residency Prep — Nâng cấp Kiến trúc Thương mại Hóa (SaaS Upgrade)
-- Chạy bổ sung file này trong Supabase SQL Editor khi mở bán cho nhiều học viên
-- ============================================================================

-- 1. Hồ sơ phân quyền Admin / Học viên & Gói Free / Pro + Chuỗi ngày học (Streak)
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'student' check (role in ('admin', 'student')),
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_expires_at timestamptz,
  ai_credits_used int not null default 0,
  ai_credits_limit int not null default 30,
  study_activity jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Kho bài học DÙNG CHUNG (Admin biên soạn 1 lần -> toàn bộ học viên nhận tức thì)
create table if not exists public.shared_lessons (
  stt text primary key,
  lesson_code text not null,
  block_code text not null,
  title text not null,
  theory_markdown text not null default '',
  is_free_preview boolean not null default false,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- 3. Ngân hàng câu hỏi DÙNG CHUNG (Admin kiểm duyệt -> học viên chỉ đọc)
create table if not exists public.shared_questions (
  id text primary key,
  lesson_stt text not null references public.shared_lessons(stt) on delete cascade,
  type text not null check (type in ('MCQ_SINGLE', 'TRUE_FALSE_GROUP', 'CLINICAL_CASE')),
  stem text not null,
  payload jsonb not null,
  reference text default '',
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_shared_questions_lesson on public.shared_questions(lesson_stt);

-- 4. Hệ thống Báo lỗi câu hỏi từ học viên (Report Question -> Admin duyệt)
create table if not exists public.question_reports (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  reporter_email text,
  question_id text not null,
  lesson_stt text not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- 5. Đơn thanh toán tự động VietQR (SePay / PayOS Webhook)
create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('pro_6m', 'vip_12m')),
  amount_vnd int not null,
  transfer_memo text not null unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) CHO KIẾN TRÚC SAAS
-- ============================================================================
alter table public.user_profiles enable row level security;
alter table public.shared_lessons enable row level security;
alter table public.shared_questions enable row level security;
alter table public.question_reports enable row level security;
alter table public.payment_orders enable row level security;

-- Helper check Admin
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.user_profiles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "Users read own profile" on public.user_profiles;
create policy "Users read own profile" on public.user_profiles
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users update own activity" on public.user_profiles;
create policy "Users update own activity" on public.user_profiles
  for update using (auth.uid() = user_id);

drop policy if exists "Authenticated read shared lessons" on public.shared_lessons;
create policy "Authenticated read shared lessons" on public.shared_lessons
  for select using (auth.role() = 'authenticated');

drop policy if exists "Admins write shared lessons" on public.shared_lessons;
create policy "Admins write shared lessons" on public.shared_lessons
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated read shared questions" on public.shared_questions;
create policy "Authenticated read shared questions" on public.shared_questions
  for select using (auth.role() = 'authenticated');

drop policy if exists "Admins write shared questions" on public.shared_questions;
create policy "Admins write shared questions" on public.shared_questions
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users create question reports" on public.question_reports;
create policy "Users create question reports" on public.question_reports
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users read own or admin reads all reports" on public.question_reports;
create policy "Users read own or admin reads all reports" on public.question_reports
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admins resolve reports" on public.question_reports;
create policy "Admins resolve reports" on public.question_reports
  for update using (public.is_admin());

drop policy if exists "Users view own payment orders" on public.payment_orders;
create policy "Users view own payment orders" on public.payment_orders
  for select using (auth.uid() = user_id or public.is_admin());

-- Ghi chú: Sau khi chạy file này, hãy gán quyền Admin cho tài khoản chủ app bằng câu lệnh:
-- insert into public.user_profiles (user_id, email, role, plan)
-- select id, email, 'admin', 'pro' from auth.users where email = 'dung260503@gmail.com'
-- on conflict (user_id) do update set role = 'admin', plan = 'pro';
