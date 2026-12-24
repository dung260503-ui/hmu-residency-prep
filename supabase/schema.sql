-- ============================================================================
-- HMU Residency Prep v2.0 - Hệ thống Ôn thi Nội trú Y Hà Nội (Commercial & NotebookLM Edition)
-- Supabase PostgreSQL Schema, Idempotent v2.0 Migration, RLS Policies, Storage & Realtime 24/7
-- Chạy toàn bộ file này trong Supabase SQL Editor (Dashboard -> SQL Editor)
-- ============================================================================

-- 1. Bảng lưu danh mục 321 bài học & nội dung cá nhân hóa theo từng user
create table if not exists public.lessons (
  user_id uuid not null references auth.users(id) on delete cascade,
  stt text not null,
  lesson_code text not null,
  block_code text not null,
  title text not null,
  theory_markdown text not null default '',
  user_notes text not null default '',
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed')),
  sources jsonb not null default '[]'::jsonb,
  custom_prompt text not null default '',
  use_custom_prompt boolean not null default false,
  theory_docs jsonb not null default '[]'::jsonb,
  clinical_pearls text not null default '',
  theory_read_count int not null default 0,
  mcq_completed_count int not null default 0,
  case_completed_count int not null default 0,
  is_uncertain boolean not null default false,
  checklist jsonb not null default '{"theory":false,"mcq":false,"tf":false,"cases":false}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, stt)
);

-- Idempotent v2.0 column upgrades for existing databases
alter table public.lessons add column if not exists sources jsonb not null default '[]'::jsonb;
alter table public.lessons add column if not exists custom_prompt text not null default '';
alter table public.lessons add column if not exists use_custom_prompt boolean not null default false;
alter table public.lessons add column if not exists theory_docs jsonb not null default '[]'::jsonb;
alter table public.lessons add column if not exists clinical_pearls text not null default '';
alter table public.lessons add column if not exists theory_read_count int not null default 0;
alter table public.lessons add column if not exists mcq_completed_count int not null default 0;
alter table public.lessons add column if not exists case_completed_count int not null default 0;
alter table public.lessons add column if not exists is_uncertain boolean not null default false;
alter table public.lessons add column if not exists checklist jsonb not null default '{"theory":false,"mcq":false,"tf":false,"cases":false}'::jsonb;

create index if not exists idx_lessons_user_status on public.lessons(user_id, status);
create index if not exists idx_lessons_code on public.lessons(user_id, lesson_code);
create index if not exists idx_lessons_uncertain on public.lessons(user_id, is_uncertain);

-- 2. Bảng ngân hàng câu hỏi (MCQ_SINGLE, TRUE_FALSE_GROUP, CLINICAL_CASE)
create table if not exists public.questions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  lesson_stt text not null,
  type text not null
    check (type in ('MCQ_SINGLE', 'TRUE_FALSE_GROUP', 'CLINICAL_CASE')),
  stem text not null,
  payload jsonb not null,
  source_citation text default '',
  difficulty text not null default 'medium'
    check (difficulty in ('easy', 'medium', 'hard')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, lesson_stt) references public.lessons(user_id, stt) on delete cascade
);

create index if not exists idx_questions_user_lesson on public.questions(user_id, lesson_stt);
create index if not exists idx_questions_user_type on public.questions(user_id, type);

-- 3. Bảng tiến độ câu hỏi, câu làm sai, bookmark & lặp lại ngắt quãng (SM-2 / Leitner)
create table if not exists public.user_question_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  lesson_stt text not null,
  attempts int not null default 0,
  correct_count int not null default 0,
  wrong_count int not null default 0,
  consecutive_correct int not null default 0,
  leitner_box int not null default 1,
  ease_factor real not null default 2.5,
  interval_days int not null default 1,
  next_review_at timestamptz,
  last_answered_at timestamptz,
  last_is_correct boolean,
  is_bookmarked boolean not null default false,
  needs_review boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

create index if not exists idx_uqp_review on public.user_question_progress(user_id, needs_review, next_review_at);
create index if not exists idx_uqp_bookmark on public.user_question_progress(user_id, is_bookmarked);
create index if not exists idx_uqp_lesson on public.user_question_progress(user_id, lesson_stt);

-- 4. Bảng lịch sử Phòng Thi Thử (Mock Exams)
create table if not exists public.exam_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  title text not null,
  lesson_stts text[] not null default '{}',
  total_questions int not null,
  correct_questions int not null,
  score_percent real not null,
  duration_seconds int not null default 0,
  details jsonb not null default '{}'::jsonb,
  completed_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_exam_sessions_user on public.exam_sessions(user_id, completed_at desc);

-- 5. Bảng nhật ký học tập hàng ngày (Study Logs / Heatmap Realtime)
create table if not exists public.study_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  study_date date not null,
  activity_count int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, study_date)
);

-- 6. Bảng cấu hình cá nhân (ngày thi, mục tiêu, Global Master Prompt, công tắc Realtime, Study Plan)
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  exam_date date not null default '2027-08-15',
  daily_goal int not null default 40,
  gemini_model text not null default 'gemini-3.5-flash-lite',
  global_master_prompt text not null default '',
  auto_sync_enabled boolean not null default true,
  study_plan jsonb not null default '{"track":"bsnt2026","daily_lessons":3,"auto_pace":true}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_settings add column if not exists global_master_prompt text not null default '';
alter table public.user_settings add column if not exists auto_sync_enabled boolean not null default true;
alter table public.user_settings add column if not exists study_plan jsonb not null default '{"track":"bsnt2026","daily_lessons":3,"auto_pace":true}'::jsonb;

-- 7. Bảng báo lỗi câu hỏi (Admin Moderation)
create table if not exists public.question_reports (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  reporter_email text not null default '',
  question_id text not null,
  lesson_stt text not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- 8. Bảng Quản trị viên (Admin Users)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

-- 9. Bảng Gói dịch vụ & Quota AI & Single-Session Enforcement (FREE / PLUS / PRO / ULTRA)
create table if not exists public.user_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  plan text not null default 'free' check (plan in ('free', 'plus', 'pro', 'ultra')),
  ai_quota_monthly int not null default 5,
  ai_used_this_month int not null default 0,
  ai_quota_month text not null default '',
  active_session_id text not null default '',
  device_swap_last_at timestamptz,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 10. Bảng Quản lý Thiết bị (Tối đa 2 thiết bị / tài khoản)
create table if not exists public.user_devices (
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null,
  device_name text not null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, device_id)
);

-- 11. Bảng Đơn hàng Thanh toán VietQR Tự động (SePay / PayOS / Casso Webhook)
create table if not exists public.payment_orders (
  order_code text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text not null default '',
  plan text not null check (plan in ('plus', 'pro', 'ultra')),
  duration_months int not null default 3,
  amount_vnd int not null,
  status text not null default 'PENDING' check (status in ('PENDING', 'PAID', 'EXPIRED', 'CANCELLED')),
  provider_ref text default '',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists idx_payment_orders_user on public.payment_orders(user_id, created_at desc);

-- 12. Bảng Nhật ký bảo mật chống chia sẻ / chụp màn hình bất thường
create table if not exists public.security_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text not null default '',
  event_type text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

-- 13. Bảng Xếp hạng Thi thử Ẩn danh (National Mock Exam Leaderboard)
create table if not exists public.mock_exam_leaderboard (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null,
  school_cohort text not null default 'ĐHYHN',
  exam_title text not null,
  score_percent real not null,
  total_questions int not null,
  duration_seconds int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_leaderboard_score on public.mock_exam_leaderboard(score_percent desc, duration_seconds asc);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.lessons enable row level security;
alter table public.questions enable row level security;
alter table public.user_question_progress enable row level security;
alter table public.exam_sessions enable row level security;
alter table public.study_logs enable row level security;
alter table public.user_settings enable row level security;
alter table public.question_reports enable row level security;
alter table public.admin_users enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.user_devices enable row level security;
alter table public.payment_orders enable row level security;
alter table public.security_logs enable row level security;
alter table public.mock_exam_leaderboard enable row level security;

drop policy if exists "Users manage own lessons" on public.lessons;
create policy "Users manage own lessons" on public.lessons
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own questions" on public.questions;
create policy "Users manage own questions" on public.questions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own question progress" on public.user_question_progress;
create policy "Users manage own question progress" on public.user_question_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own exam sessions" on public.exam_sessions;
create policy "Users manage own exam sessions" on public.exam_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own study logs" on public.study_logs;
create policy "Users manage own study logs" on public.study_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own settings" on public.user_settings;
create policy "Users manage own settings" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own question reports" on public.question_reports;
create policy "Users manage own question reports" on public.question_reports
  for all using (auth.uid() = user_id or exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (auth.uid() = user_id or exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "Users read own admin flag" on public.admin_users;
create policy "Users read own admin flag" on public.admin_users
  for select using (auth.uid() = user_id);

drop policy if exists "Users manage own subscription" on public.user_subscriptions;
drop policy if exists "Users read own subscription" on public.user_subscriptions;
drop policy if exists "Users insert free subscription only" on public.user_subscriptions;
drop policy if exists "Users update own session only" on public.user_subscriptions;
create policy "Users read own subscription" on public.user_subscriptions
  for select using (auth.uid() = user_id or exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
create policy "Users insert free subscription only" on public.user_subscriptions
  for insert with check (
    (auth.uid() = user_id and plan = 'free' and ai_quota_monthly = 0)
    or exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );
create policy "Users update own session only" on public.user_subscriptions
  for update using (auth.uid() = user_id or exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (auth.uid() = user_id or exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "Users manage own devices" on public.user_devices;
create policy "Users manage own devices" on public.user_devices
  for all using (auth.uid() = user_id or exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (auth.uid() = user_id or exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "Users manage own payment orders" on public.payment_orders;
drop policy if exists "Users read own payment orders" on public.payment_orders;
drop policy if exists "Users create pending payment orders only" on public.payment_orders;
drop policy if exists "Admins update payment orders" on public.payment_orders;
create policy "Users read own payment orders" on public.payment_orders
  for select using (auth.uid() = user_id or exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
create policy "Users create pending payment orders only" on public.payment_orders
  for insert with check (
    (auth.uid() = user_id and status = 'PENDING' and amount_vnd > 0)
    or exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );
create policy "Admins update payment orders" on public.payment_orders
  for update using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "Users insert own security logs" on public.security_logs;
drop policy if exists "Users read own or admin reads all security logs" on public.security_logs;
drop policy if exists "Users append own security logs" on public.security_logs;
create policy "Users read own or admin reads all security logs" on public.security_logs
  for select using (auth.uid() = user_id or exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
create policy "Users append own security logs" on public.security_logs
  for insert with check (auth.uid() = user_id);

drop policy if exists "Public read leaderboard" on public.mock_exam_leaderboard;
create policy "Public read leaderboard" on public.mock_exam_leaderboard
  for select using (true);

drop policy if exists "Authenticated insert leaderboard" on public.mock_exam_leaderboard;
create policy "Authenticated insert leaderboard" on public.mock_exam_leaderboard
  for insert with check (auth.uid() = user_id);

-- ============================================================================
-- SUPABASE STORAGE - Lưu hình ảnh & tài liệu y khoa
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('medical-images', 'medical-images', true)
on conflict (id) do nothing;

drop policy if exists "Public read medical images" on storage.objects;
create policy "Public read medical images" on storage.objects
  for select using (bucket_id = 'medical-images');

drop policy if exists "Authenticated users upload medical images" on storage.objects;
create policy "Authenticated users upload medical images" on storage.objects
  for insert with check (
    bucket_id = 'medical-images'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own medical images" on storage.objects;
create policy "Users delete own medical images" on storage.objects
  for delete using (
    bucket_id = 'medical-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- CẤP QUYỀN POSTGRESQL (GRANT) - Khắc phục lỗi 42501 permission denied trên Supabase mới
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.mock_exam_leaderboard to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- ============================================================================
-- SUPABASE REALTIME 24/7 - Đồng bộ tức thì giữa iPhone, iPad và máy tính
-- ============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'lessons',
    'questions',
    'user_question_progress',
    'exam_sessions',
    'study_logs',
    'user_settings',
    'question_reports',
    'user_subscriptions',
    'user_devices',
    'payment_orders'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
