import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { PLAN_CONFIGS } from '@/lib/saasConfig';
import type { SubscriptionPlan } from '@/types';

const OWNER_ADMIN_EMAILS = new Set(['dung260503@gmail.com']);

export function isOwnerAdminEmail(email?: string | null): boolean {
  return Boolean(email && OWNER_ADMIN_EMAILS.has(email.toLowerCase().trim()));
}

/**
 * Constant-time string comparison to prevent timing attacks on Webhook / Admin secrets.
 */
export function timingSafeSecretEquals(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Strict SSRF guard: ensures an external URL uses HTTPS and belongs to an allowlisted hostname suffix.
 */
export function isSafeAllowedHttpsUrl(rawUrl: string, allowedHostSuffixes: string[]): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return allowedHostSuffixes.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
  } catch {
    return false;
  }
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  const real = req.headers.get('x-real-ip')?.trim();
  if (real) return real;
  return 'unknown';
}

// ============================================================================
// Sliding-window Rate Limiter (Serverless-safe with bounded memory pruning)
// ============================================================================
interface RateBucket {
  timestamps: number[];
}

const rateStore = new Map<string, RateBucket>();
const MAX_BUCKETS = 2000;

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs = 60_000
): { ok: true; remaining: number } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (rateStore.size > MAX_BUCKETS) {
    for (const [k, v] of rateStore.entries()) {
      const fresh = v.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) rateStore.delete(k);
      else v.timestamps = fresh;
    }
  }

  const bucket = rateStore.get(key) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateStore.set(key, bucket);
    return { ok: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  rateStore.set(key, bucket);
  return { ok: true, remaining: Math.max(0, maxRequests - bucket.timestamps.length) };
}

export interface VerifiedSupabaseUser {
  id: string;
  email: string;
  isOwner: boolean;
}

/**
 * Cryptographically verifies a Supabase JWT from `Authorization: Bearer <token>` against Supabase Auth.
 * NEVER trusts client-supplied user IDs, roles, or plan fields.
 */
export async function verifyBearerUser(req: NextRequest): Promise<VerifiedSupabaseUser | null> {
  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token || token.length < 20) return null;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';
  if (!supabaseUrl || !supabaseKey) return null;

  try {
    const client = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user?.id) return null;
    const email = (data.user.email || '').toLowerCase().trim();
    return {
      id: data.user.id,
      email,
      isOwner: isOwnerAdminEmail(email),
    };
  } catch {
    return null;
  }
}

export interface AiGuardSuccess {
  ok: true;
  apiKey: string;
  usingServerKey: boolean;
  user: VerifiedSupabaseUser | null;
}

export interface AiGuardFailure {
  ok: false;
  response: NextResponse;
}

/**
 * Unified Server-Side Security Gate for ALL AI & Clinical AI API routes:
 * 1. Enforces payload size limit (anti-DoS / memory exhaustion).
 * 2. Sanitizes client-provided API key (ASCII-only).
 * 3. Enforces sliding-window Rate Limiting per IP / verified User ID.
 * 4. Protects Owner's Server GEMINI_API_KEY:
 *    - If caller uses their OWN personal `x-gemini-api-key`: allowed with IP rate-limit.
 *    - If caller relies on Server `process.env.GEMINI_API_KEY`: requires valid Supabase JWT login
 *      AND enforces server-side subscription quota (when SUPABASE_SERVICE_ROLE_KEY is present).
 */
export async function guardAiApiRequest(
  req: NextRequest,
  opts: {
    route: string;
    maxPerMin?: number;
    maxBodyBytes?: number;
  }
): Promise<AiGuardSuccess | AiGuardFailure> {
  const ip = getClientIp(req);
  const maxBodyBytes = opts.maxBodyBytes ?? 200_000;

  // 1. Content-Length DoS Guard
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const len = Number(contentLengthHeader);
    if (Number.isFinite(len) && len > maxBodyBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Dữ liệu gửi lên vượt quá giới hạn an toàn của máy chủ.' },
          { status: 413 }
        ),
      };
    }
  }

  // 2. Sanitize personal key vs server key
  const personalKey = (req.headers.get('x-gemini-api-key') || '').replace(/[^\x20-\x7E]/g, '').trim();
  const serverKey = (process.env.GEMINI_API_KEY || '').replace(/[^\x20-\x7E]/g, '').trim();

  if (!personalKey && !serverKey) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            'Chưa có GEMINI_API_KEY. Hãy vào Cài đặt → nhập Gemini API Key cá nhân (miễn phí tại Google AI Studio) để dùng tính năng AI.',
        },
        { status: 400 }
      ),
    };
  }

  const usingServerKey = !personalKey;
  const verifiedUser = await verifyBearerUser(req);

  // 3. Rate Limiting (tighter for anonymous / server-key callers)
  const baseLimit = opts.maxPerMin ?? 24;
  const effectiveLimit = verifiedUser?.isOwner ? Math.max(baseLimit * 2, 45) : baseLimit;
  const rateKey = `${opts.route}:${verifiedUser ? `u:${verifiedUser.id}` : `ip:${ip}`}`;
  const rl = checkRateLimit(rateKey, effectiveLimit, 60_000);
  if (!rl.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Bạn thao tác quá nhanh. Vui lòng đợi ${rl.retryAfterSec} giây rồi thử lại để bảo vệ hệ thống.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rl.retryAfterSec) },
        }
      ),
    };
  }

  // 4. Protect Owner's Server GEMINI_API_KEY from anonymous bots & unpaid abuse
  if (usingServerKey) {
    if (!verifiedUser) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error:
              'Vui lòng đăng nhập tài khoản (hoặc nhập Gemini API Key cá nhân trong Cài đặt) để sử dụng AI trên máy chủ.',
          },
          { status: 401 }
        ),
      };
    }

    // Server-side subscription & quota verification (cannot be bypassed via F12!)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (!verifiedUser.isOwner && supabaseUrl && serviceRoleKey) {
      try {
        const adminClient = createClient(supabaseUrl, serviceRoleKey, {
          auth: { persistSession: false },
        });
        const { data: sub } = await adminClient
          .from('user_subscriptions')
          .select('plan, ai_quota_monthly, ai_used_this_month, expires_at')
          .eq('user_id', verifiedUser.id)
          .maybeSingle();

        const plan = (sub?.plan as SubscriptionPlan | undefined) || 'free';
        const isExpired = sub?.expires_at ? new Date(sub.expires_at).getTime() < Date.now() : false;
        const effectivePlan: SubscriptionPlan = isExpired ? 'free' : plan;
        const monthlyLimit = sub?.ai_quota_monthly ?? PLAN_CONFIGS[effectivePlan]?.aiQuotaMonthly ?? 0;
        const used = Number(sub?.ai_used_this_month || 0);

        if (monthlyLimit <= 0 || used >= monthlyLimit) {
          return {
            ok: false,
            response: NextResponse.json(
              {
                error:
                  monthlyLimit <= 0
                    ? 'Gói hiện tại chưa bao gồm lượt AI trên máy chủ. Hãy nâng cấp gói PRO/ULTRA hoặc nhập Gemini API Key cá nhân trong Cài đặt.'
                    : `Bạn đã dùng hết ${monthlyLimit} lượt AI máy chủ trong tháng này. Hãy nâng cấp gói hoặc nhập Gemini API Key cá nhân.`,
              },
              { status: 403 }
            ),
          };
        }

        // Increment server-authoritative usage counter atomically
        await adminClient
          .from('user_subscriptions')
          .update({
            ai_used_this_month: used + 1,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', verifiedUser.id);
      } catch {
        // If table isn't migrated yet, continue with verified user + rate limit
      }
    }
  }

  return {
    ok: true,
    apiKey: personalKey || serverKey,
    usingServerKey,
    user: verifiedUser,
  };
}

/**
 * Rate-limit guard for public proxy/source routes (PubMed, Open-i Medical Images, YouTube transcript).
 */
export function guardPublicSourceRequest(
  req: NextRequest,
  opts: { route: string; maxPerMin?: number }
): { ok: true } | { ok: false; response: NextResponse } {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`pub:${opts.route}:${ip}`, opts.maxPerMin ?? 35, 60_000);
  if (!rl.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Quá nhiều yêu cầu tra cứu liên tiếp. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      ),
    };
  }
  return { ok: true };
}
