import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { PLAN_CONFIGS } from '@/lib/saasConfig';
import { checkRateLimit, getClientIp, timingSafeSecretEquals } from '@/lib/apiSecurity';
import type { SubscriptionPlan } from '@/types';

/**
 * Webhook Thanh toán Chuyển khoản VietQR Tự động (Tương thích SePay / PayOS / Casso)
 *
 * Bảo mật Fail-Closed chuẩn Thương mại:
 * - BẮT BUỘC cấu hình PAYMENT_WEBHOOK_SECRET & SUPABASE_SERVICE_ROLE_KEY trên Vercel.
 * - So sánh chữ ký bằng crypto.timingSafeEqual (chống timing attack).
 * - Bắt buộc transferAmount > 0 và >= order.amount_vnd.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`webhook:${ip}`, 30, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ error: 'Too many webhook requests' }, { status: 429 });
    }

    const expectedSecret = (process.env.PAYMENT_WEBHOOK_SECRET || '').trim();
    if (!expectedSecret || expectedSecret.length < 16) {
      return NextResponse.json(
        { error: 'Webhook chưa được cấu hình PAYMENT_WEBHOOK_SECRET hợp lệ trên máy chủ (Fail-Closed).' },
        { status: 503 }
      );
    }

    const authHeader = req.headers.get('authorization') || '';
    const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
    const providedSecret =
      bearer ||
      (req.headers.get('x-api-secret') || '').trim() ||
      (req.headers.get('secure-token') || '').trim();

    if (!timingSafeSecretEquals(providedSecret, expectedSecret)) {
      return NextResponse.json({ error: 'Unauthorized webhook signature' }, { status: 401 });
    }

    const payload = await req.json();

    // Normalize SePay / PayOS / Casso webhook payload shapes
    const rawContent = String(
      payload?.content ||
        payload?.description ||
        payload?.transferContent ||
        payload?.data?.description ||
        payload?.data?.[0]?.description ||
        ''
    );
    const transferAmount = Number(
      payload?.transferAmount ??
        payload?.amount ??
        payload?.data?.amount ??
        payload?.data?.[0]?.amount ??
        0
    );
    const providerRef = String(
      payload?.referenceCode || payload?.id || payload?.data?.reference || `wh-${Date.now()}`
    );

    const codeMatch = rawContent.match(/HMU\d{6}/i);
    if (!codeMatch) {
      return NextResponse.json(
        { ok: false, ignored: true, reason: 'Không tìm thấy mã đơn hàng HMUxxxxxx trong nội dung chuyển khoản.' },
        { status: 200 }
      );
    }

    const orderCode = codeMatch[0].toUpperCase();

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY trên máy chủ để xử lý giao dịch.' },
        { status: 503 }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const { data: order, error: orderErr } = await adminClient
      .from('payment_orders')
      .select('*')
      .eq('order_code', orderCode)
      .maybeSingle();

    if (orderErr || !order) {
      return NextResponse.json({ ok: false, error: `Không tìm thấy đơn hàng ${orderCode}` }, { status: 404 });
    }

    if (order.status === 'PAID') {
      return NextResponse.json({ ok: true, already_paid: true, order_code: orderCode });
    }

    if (!Number.isFinite(transferAmount) || transferAmount <= 0 || transferAmount < Number(order.amount_vnd)) {
      return NextResponse.json(
        {
          ok: false,
          error: `Số tiền chuyển (${transferAmount}) không hợp lệ hoặc nhỏ hơn số tiền đơn hàng (${order.amount_vnd}).`,
        },
        { status: 400 }
      );
    }

    const now = new Date();
    const expires = new Date(now);
    expires.setMonth(expires.getMonth() + Number(order.duration_months || 3));
    const plan = order.plan as SubscriptionPlan;
    const quota = PLAN_CONFIGS[plan]?.aiQuotaMonthly ?? 0;

    await adminClient
      .from('payment_orders')
      .update({
        status: 'PAID',
        provider_ref: providerRef,
        paid_at: now.toISOString(),
      })
      .eq('order_code', orderCode);

    await adminClient.from('user_subscriptions').upsert(
      {
        user_id: order.user_id,
        email: order.user_email || '',
        plan,
        ai_quota_monthly: quota,
        expires_at: expires.toISOString(),
        updated_at: now.toISOString(),
      },
      { onConflict: 'user_id' }
    );

    return NextResponse.json({
      ok: true,
      order_code: orderCode,
      plan_activated: plan,
      expires_at: expires.toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi xử lý webhook thanh toán.' },
      { status: 500 }
    );
  }
}
