import { getSupabaseClient } from '@/lib/supabase';

/**
 * Returns clean ASCII headers including optional `x-gemini-api-key` and
 * the user's cryptographically signed Supabase `Authorization: Bearer <jwt>` token.
 */
export async function buildSafeApiHeaders(rawApiKey?: string): Promise<Record<string, string>> {
  const cleanKey = (rawApiKey || '').replace(/[^\x20-\x7E]/g, '').trim();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (cleanKey) {
    headers['x-gemini-api-key'] = cleanKey;
  }
  try {
    const client = getSupabaseClient();
    if (client) {
      const { data } = await client.auth.getSession();
      const token = data?.session?.access_token?.replace(/[^\x20-\x7E]/g, '').trim();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
  } catch {
    // Non-fatal: continue without Bearer token when offline or signed out
  }
  return headers;
}

/**
 * Safari-safe & Vercel-timeout-safe fetch wrapper for Clinical & AI routes.
 * Prevents iOS Safari's cryptic "The string did not match the expected pattern." error
 * caused by non-ASCII chars in pasted API keys or non-JSON 502/504 gateway responses.
 */
export async function safeClinicalPost<T = Record<string, unknown>>(
  url: string,
  payload: Record<string, unknown>,
  rawApiKey?: string
): Promise<T> {
  const headers = await buildSafeApiHeaders(rawApiKey);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  } catch (netErr) {
    const rawMsg = netErr instanceof Error ? netErr.message : '';
    if (/did not match|pattern/i.test(rawMsg)) {
      throw new Error('API Key chứa ký tự ẩn hoặc lỗi định dạng trình duyệt. Hãy vào Cài đặt dán lại GEMINI_API_KEY sạch.');
    }
    throw new Error('Mất kết nối mạng hoặc đường truyền chập chờn — vui lòng bấm thử lại.');
  }

  const rawText = await res.text().catch(() => '');
  let parsed: Record<string, unknown> | null = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const serverErr = parsed && typeof parsed.error === 'string' ? parsed.error : '';
    if (serverErr) throw new Error(serverErr);
    if (res.status === 504 || res.status === 502 || res.status === 503) {
      throw new Error('Máy chủ AI đang phản hồi chậm (Timeout). Bấm thử lại 1 lần nữa sẽ chạy ngay!');
    }
    throw new Error(`Máy chủ báo lỗi HTTP ${res.status}. Vui lòng thử lại.`);
  }

  if (!parsed) {
    throw new Error('Phản hồi từ máy chủ không đầy đủ (có thể do đứt mạng giữa chừng). Hãy bấm thử lại.');
  }

  return parsed as T;
}

export async function safeClinicalGet<T = Record<string, unknown>>(url: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new Error('Mất kết nối mạng hoặc đường truyền chập chờn — vui lòng bấm thử lại.');
  }
  const rawText = await res.text().catch(() => '');
  let parsed: Record<string, unknown> | null = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }
  if (!res.ok) {
    const serverErr = parsed && typeof parsed.error === 'string' ? parsed.error : '';
    throw new Error(serverErr || `Máy chủ báo lỗi HTTP ${res.status}. Vui lòng thử lại.`);
  }
  if (!parsed) {
    throw new Error('Phản hồi từ máy chủ không đầy đủ. Vui lòng thử lại.');
  }
  return parsed as T;
}
