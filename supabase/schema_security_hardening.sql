-- ============================================================================
-- HMU Residency Prep — BẢN KHÓA KÉT SẮT BẢO MẬT DATABASE (RLS HARDENING)
-- An toàn 100% — KHÔNG xóa hay làm mất bất kỳ dữ liệu bài học/tiến độ nào!
-- Dán toàn bộ file này vào Supabase SQL Editor -> bấm Run (chạy 1 lần duy nhất).
-- ============================================================================

-- 1. Đảm bảo tài khoản Chủ App (dung260503@gmail.com) luôn có trong bảng admin_users
insert into public.admin_users (user_id, email)
select id, email from auth.users
where lower(email) = 'dung260503@gmail.com'
on conflict (user_id) do update set email = excluded.email;

-- Helper kiểm tra quyền Admin chuẩn xác ở tầng Database (không tin Client)
create or replace function public.is_hmu_owner_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid()
  );
$$;

-- 2. KHÓA CHẶT BẢNG user_subscriptions (Chống học viên bấm F12 tự sửa lên gói PRO/ULTRA)
drop policy if exists "Users manage own subscription" on public.user_subscriptions;
drop policy if exists "Users read own subscription" on public.user_subscriptions;
drop policy if exists "Users insert free subscription only" on public.user_subscriptions;
drop policy if exists "Users update own session only" on public.user_subscriptions;
drop policy if exists "Admins manage all subscriptions" on public.user_subscriptions;

create policy "Users read own subscription" on public.user_subscriptions
  for select using (auth.uid() = user_id or public.is_hmu_owner_admin());

create policy "Users insert free subscription only" on public.user_subscriptions
  for insert with check (
    (auth.uid() = user_id and plan = 'free' and ai_quota_monthly = 0)
    or public.is_hmu_owner_admin()
  );

create policy "Users update own session only" on public.user_subscriptions
  for update using (auth.uid() = user_id or public.is_hmu_owner_admin())
  with check (auth.uid() = user_id or public.is_hmu_owner_admin());

-- Trigger tầng Postgres chặn TUYỆT ĐỐI mọi hành vi tự sửa plan / quota / expires_at từ phía Client
create or replace function public.guard_subscription_mutation()
returns trigger
language plpgsql
security definer
as $$
begin
  -- Cho phép Service Role (Webhook thanh toán) hoặc Admin chủ app chỉnh mọi cột
  if current_setting('role', true) = 'service_role' or public.is_hmu_owner_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.plan := 'free';
    new.ai_quota_monthly := 0;
    new.ai_used_this_month := 0;
    new.expires_at := null;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- Học viên chỉ được cập nhật active_session_id & updated_at; giữ nguyên plan/quota/expires_at cũ!
    new.plan := old.plan;
    new.ai_quota_monthly := old.ai_quota_monthly;
    new.ai_used_this_month := old.ai_used_this_month;
    new.expires_at := old.expires_at;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_subscription_mutation on public.user_subscriptions;
create trigger trg_guard_subscription_mutation
  before insert or update on public.user_subscriptions
  for each row execute function public.guard_subscription_mutation();

-- 3. KHÓA CHẶT BẢNG payment_orders (Học viên chỉ tạo đơn PENDING, CẤM tự sửa thành PAID!)
drop policy if exists "Users manage own payment orders" on public.payment_orders;
drop policy if exists "Users read own payment orders" on public.payment_orders;
drop policy if exists "Users create pending payment orders only" on public.payment_orders;
drop policy if exists "Admins update payment orders" on public.payment_orders;

create policy "Users read own payment orders" on public.payment_orders
  for select using (auth.uid() = user_id or public.is_hmu_owner_admin());

create policy "Users create pending payment orders only" on public.payment_orders
  for insert with check (
    (auth.uid() = user_id and status = 'PENDING' and amount_vnd > 0)
    or public.is_hmu_owner_admin()
  );

create policy "Admins update payment orders" on public.payment_orders
  for update using (public.is_hmu_owner_admin())
  with check (public.is_hmu_owner_admin());

-- 4. KHÓA CHẶT BẢNG security_logs (Chỉ cho ghi mới, CẤM học viên tự xóa nhật ký vi phạm)
drop policy if exists "Users insert own security logs" on public.security_logs;
drop policy if exists "Users read own or admin reads all security logs" on public.security_logs;
drop policy if exists "Users append own security logs" on public.security_logs;

create policy "Users read own or admin reads all security logs" on public.security_logs
  for select using (auth.uid() = user_id or public.is_hmu_owner_admin());

create policy "Users append own security logs" on public.security_logs
  for insert with check (auth.uid() = user_id);

-- 5. KHÓA CHẶT BẢNG admin_users (Tuyệt đối không cho bất kỳ user nào tự thêm mình làm Admin)
drop policy if exists "Users read own admin flag" on public.admin_users;
create policy "Users read own admin flag" on public.admin_users
  for select using (auth.uid() = user_id);

-- 6. CHỐNG GIAN LẬN ĐIỂM BẢNG XẾP HẠNG (0 <= score <= 100)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_leaderboard_score_valid'
  ) then
    alter table public.mock_exam_leaderboard
      add constraint chk_leaderboard_score_valid
      check (score_percent >= 0 and score_percent <= 100 and total_questions > 0 and total_questions <= 500 and duration_seconds >= 0);
  end if;
end $$;
