import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, verifyBearerUser } from '@/lib/apiSecurity';
import { fetchAvailableTextGeminiModels } from '@/lib/geminiModels';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`ai-models:${ip}`, 30, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: `Thao tác quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const personalKey = (req.headers.get('x-gemini-api-key') || '').replace(/[^\x20-\x7E]/g, '').trim();
    const serverKey = (process.env.GEMINI_API_KEY || '').replace(/[^\x20-\x7E]/g, '').trim();

    let apiKey = personalKey;
    if (!apiKey) {
      const verified = await verifyBearerUser(req);
      if (verified?.isOwner && serverKey) {
        apiKey = serverKey;
      }
    }

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'Vui lòng nhập và lưu GEMINI_API_KEY cá nhân trước khi tải danh sách model khả dụng từ Google Gemini API.',
        },
        { status: 400 }
      );
    }

    const refresh = req.nextUrl.searchParams.get('refresh') === '1';
    const result = await fetchAvailableTextGeminiModels(apiKey, { bypassCache: refresh });

    if (!result.ok) {
      const isAuthErr =
        result.status === 400 ||
        result.status === 401 ||
        result.status === 403 ||
        /api key not valid|invalid/i.test(result.error || '');
      return NextResponse.json(
        {
          error: isAuthErr
            ? 'GEMINI_API_KEY không hợp lệ hoặc đã bị thu hồi. Vui lòng kiểm tra lại API Key.'
            : result.error || 'Không thể tải danh sách model từ Google Gemini API.',
        },
        { status: result.status || 502 }
      );
    }

    return NextResponse.json({
      models: result.models,
      count: result.models.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi máy chủ khi tải danh sách model.' },
      { status: 500 }
    );
  }
}
