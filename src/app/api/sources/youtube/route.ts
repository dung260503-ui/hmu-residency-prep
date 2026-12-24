import { NextRequest, NextResponse } from 'next/server';
import { guardPublicSourceRequest, isSafeAllowedHttpsUrl } from '@/lib/apiSecurity';

function extractYoutubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /^([A-Za-z0-9_-]{11})$/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/\s+/g, ' ')
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const pubGuard = guardPublicSourceRequest(req, { route: 'youtube-transcript', maxPerMin: 20 });
    if (!pubGuard.ok) return pubGuard.response;
    const body = await req.json();
    const url = String(body?.url || '').trim();
    const videoId = extractYoutubeVideoId(url);

    if (!videoId) {
      return NextResponse.json(
        { error: 'Link YouTube không hợp lệ. Vui lòng dán link dạng youtube.com/watch?v=... hoặc youtu.be/...' },
        { status: 400 }
      );
    }

    const watchUrl = `https://www.youtube.com/watch?v=${videoId}&hl=vi`;
    const pageRes = await fetch(watchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
      },
      cache: 'no-store',
    });

    if (!pageRes.ok) {
      return NextResponse.json(
        {
          videoId,
          title: `Video YouTube (${videoId})`,
          transcript: '',
          warning: 'Không thể tải trang YouTube từ máy chủ. Bạn có thể dán nhanh phụ đề/tóm tắt video vào mục Nguồn văn bản.',
        },
        { status: 200 }
      );
    }

    const html = await pageRes.text();
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    const title = decodeHtmlEntities((titleMatch?.[1] || `YouTube ${videoId}`).replace(/\s*-\s*YouTube$/i, ''));

    // Extract captionTracks JSON from ytInitialPlayerResponse
    const captionMatch = html.match(/"captionTracks":(\[[\s\S]*?\])/);
    let transcript = '';
    let language = '';

    if (captionMatch?.[1]) {
      try {
        const tracks = JSON.parse(captionMatch[1]) as Array<{
          baseUrl?: string;
          languageCode?: string;
        }>;
        const preferred =
          tracks.find((t) => t.languageCode === 'vi') ||
          tracks.find((t) => t.languageCode?.startsWith('vi')) ||
          tracks.find((t) => t.languageCode === 'en') ||
          tracks[0];

        // Strict SSRF check: only allow HTTPS caption URLs on youtube.com / googlevideo.com
        if (
          preferred?.baseUrl &&
          isSafeAllowedHttpsUrl(preferred.baseUrl, ['youtube.com', 'googlevideo.com'])
        ) {
          language = preferred.languageCode || 'auto';
          const capRes = await fetch(preferred.baseUrl, { cache: 'no-store' });
          if (capRes.ok) {
            const xml = await capRes.text();
            const textMatches = Array.from(xml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g));
            transcript = textMatches
              .map((m) => decodeHtmlEntities(m[1]))
              .filter(Boolean)
              .join(' ');
          }
        }
      } catch {
        // Fallback below
      }
    }

    // Fallback: extract meta description if video has no captions
    if (!transcript) {
      const descMatch = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
      const shortDesc = descMatch?.[1]
        ? JSON.parse(`"${descMatch[1]}"`).slice(0, 4000)
        : '';
      return NextResponse.json({
        videoId,
        title,
        language: 'none',
        transcript: shortDesc
          ? `[Mô tả video YouTube - Video không bật phụ đề tự động]\n${shortDesc}`
          : `[Video YouTube: ${title} (${watchUrl}) — Không tìm thấy phụ đề công khai]`,
        wordCount: shortDesc ? shortDesc.split(/\s+/).length : 0,
        warning: 'Video không có phụ đề công khai, đã trích xuất tiêu đề & mô tả video.',
      });
    }

    const capped = transcript.slice(0, 28000);
    return NextResponse.json({
      videoId,
      title,
      language,
      transcript: capped,
      wordCount: capped.split(/\s+/).filter(Boolean).length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi trích xuất phụ đề YouTube.' },
      { status: 500 }
    );
  }
}
