import { NextRequest, NextResponse } from 'next/server';
import { buildModelFallbackChain } from '@/lib/geminiModels';
import { guardAiApiRequest } from '@/lib/apiSecurity';

export const maxDuration = 120;

const IMAGE_GEN_MODELS = [
  'gemini-3.1-flash-lite-image',
  'gemini-2.5-flash-image',
  'gemini-3-pro-image',
];

function sanitizeSvg(rawSvg: string): string | null {
  const match = rawSvg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0];
  // Strip any unsafe script or inline event handlers
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*["'][^"']*["']/gi, '')
    .replace(/javascript:/gi, '');

  if (!/xmlns=/.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg viewBox="0 0 860 520"');
  }
  return svg;
}

export async function POST(req: NextRequest) {
  try {
    const guard = await guardAiApiRequest(req, { route: 'ai-visual', maxPerMin: 15, maxBodyBytes: 200_000 });
    if (!guard.ok) return guard.response;
    const apiKey = guard.apiKey;
    const body = await req.json();

    const mode: 'svg_diagram' | 'ai_illustration' =
      body.mode === 'ai_illustration' ? 'ai_illustration' : 'svg_diagram';
    const lessonTitle = String(body.lesson_title || '').trim();
    const lessonCode = String(body.lesson_code || '').trim();
    const focus = String(body.focus || '').trim();
    const theorySnippet = String(body.theory_snippet || '').trim().slice(0, 3500);

    if (!lessonTitle) {
      return NextResponse.json({ error: 'Thiếu tên bài học.' }, { status: 400 });
    }

    // =========================================================================
    // MODE 1: HIGH-PRECISION VIETNAMESE MEDICAL SVG SCHEMATIC (100% sharp Vietnamese!)
    // =========================================================================
    if (mode === 'svg_diagram') {
      const prompt = `Bạn là họa sĩ đồ họa y khoa chuyên thiết kế hình minh họa chuẩn sách AMBOSS / Netter cho sinh viên Y Hà Nội.
Hãy thiết kế 1 hình vẽ sơ đồ y khoa dạng SVG (tỷ lệ viewBox="0 0 860 520") THẬT ĐẸP, DỄ NHÌN, DỄ NHỚ cho bài:
- Bài học: ${lessonCode ? `${lessonCode} — ` : ''}${lessonTitle}
${focus ? `- Trọng tâm hình vẽ người học yêu cầu: ${focus}` : '- Trọng tâm: Cơ chế bệnh sinh, giải phẫu ứng dụng, phân độ hoặc sơ đồ nhận diện lâm sàng cốt lõi dễ nhớ nhất của bài này.'}
${theorySnippet ? `\nTrích lược bài học:\n${theorySnippet}` : ''}

YÊU CẦU KỸ THUẬT SVG BẮT BUỘC:
1. Dùng \`viewBox="0 0 860 520"\`, nền sáng sạch \`#FAFBFD\`, khung bo góc hiện đại, bảng màu chuẩn y khoa HMU: Xanh Navy \`#0F3D82\`, Đỏ lâm sàng/cảnh báo \`#B91C1C\`, Xanh ngọc sinh lý \`#0F766E\`, Vàng nhấn \`#D97706\`, Xám chữ \`#1E293B\`.
2. Font chữ dùng \`font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"\` để hiển thị DẤU TIẾNG VIỆT 100% SẮC NÉT.
3. Bố cục rộng rãi, cân đối: tiêu đề lớn ở trên cùng, 3–5 khối trực quan có hình vẽ giải phẫu/biểu đồ/mũi tên màu phân tách rõ ràng, chữ KHÔNG BAO GIỜ bị tràn ra ngoài khung hoặc đè lên nhau (chia dòng bằng \`<tspan>\`, mỗi dòng ≤38 ký tự).
4. Không dùng \`<script>\`, không dùng ảnh ngoài \`<image href>\`.
5. Trả về DUY NHẤT 1 JSON object hợp lệ với 3 trường:
{
  "title": "Tên ngắn gọn của hình minh họa (tiếng Việt)",
  "caption": "Giải thích lâm sàng 2–3 câu giúp sinh viên nhớ ngay điểm cốt lõi trong hình",
  "svg": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 860 520\\">...</svg>"
}`;

      const tryModels = buildModelFallbackChain(String(body.model || ''), 'quiz');
      let lastError = 'Không thể tạo sơ đồ SVG lúc này.';

      for (const candidate of tryModels) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${candidate}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey,
              },
              body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: {
                  responseMimeType: 'application/json',
                  maxOutputTokens: 16384,
                  temperature: 0.35,
                },
              }),
            }
          );
          const json = await res.json().catch(() => ({}));
          if (!res.ok) {
            lastError = String(json?.error?.message || `HTTP ${res.status}`);
            if (res.status === 401 || res.status === 403) break;
            continue;
          }

          const rawText =
            json?.candidates?.[0]?.content?.parts
              ?.map((p: { text?: string }) => p.text || '')
              .join('\n')
              .trim() || '';
          const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
          const parsed = JSON.parse(cleaned) as { title?: string; caption?: string; svg?: string };
          const safeSvg = sanitizeSvg(String(parsed.svg || ''));
          if (!safeSvg) {
            lastError = 'SVG sinh ra chưa hợp lệ.';
            continue;
          }
          const base64Svg = Buffer.from(safeSvg, 'utf-8').toString('base64');
          return NextResponse.json({
            title: String(parsed.title || `Sơ đồ: ${lessonTitle}`),
            caption: String(parsed.caption || ''),
            data_url: `data:image/svg+xml;base64,${base64Svg}`,
            mime_type: 'image/svg+xml',
            model: candidate,
          });
        } catch (err) {
          lastError = err instanceof Error ? err.message : 'Lỗi kết nối Gemini';
        }
      }

      return NextResponse.json({ error: lastError }, { status: 502 });
    }

    // =========================================================================
    // MODE 2: TEXTBOOK MEDICAL ILLUSTRATION (Gemini Native Image Generation)
    // =========================================================================
    const imgPrompt = `Create a clean, publication-grade medical textbook illustration in the style of Netter's Atlas of Human Anatomy and AMBOSS clinical illustrations for the medical topic: "${lessonTitle}"${focus ? ` — specifically focusing on: "${focus}"` : ''}.
Requirements:
- Pure white clinical background, crisp anatomical accuracy, clear color coding (arteries red, veins blue, nerves yellow, pathology highlighted clearly).
- NO long paragraphs of text and NO misspelled Vietnamese text inside the image; use clean visual anatomy/pathology with minimal simple numbered callouts (1, 2, 3, 4) or standard short Latin/English anatomical labels only.
- High clarity, suitable for medical residency exam preparation.`;

    let lastImgError = 'Không thể vẽ ảnh minh họa bằng Gemini Image model (có thể key Free Tier chưa hỗ trợ model tạo ảnh — hãy dùng chế độ "Sơ đồ Vector tiếng Việt" hoặc "Kho Atlas Y khoa 0 token").';

    for (const imgModel of IMAGE_GEN_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${imgModel}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: imgPrompt }] }],
              generationConfig: {
                responseModalities: ['TEXT', 'IMAGE'],
              },
            }),
          }
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          lastImgError = String(json?.error?.message || `HTTP ${res.status}`);
          if (res.status === 401 || res.status === 403) break;
          continue;
        }

        const parts = json?.candidates?.[0]?.content?.parts || [];
        let imageDataUrl = '';
        let imageMime = 'image/png';
        let captionText = '';

        for (const p of parts as Array<Record<string, any>>) {
          const inline = p.inlineData || p.inline_data;
          if (inline?.data) {
            imageMime = String(inline.mimeType || inline.mime_type || 'image/png');
            imageDataUrl = `data:${imageMime};base64,${inline.data}`;
          } else if (typeof p.text === 'string' && p.text.trim()) {
            captionText += (captionText ? '\n' : '') + p.text.trim();
          }
        }

        if (imageDataUrl) {
          return NextResponse.json({
            title: focus ? `${lessonTitle}: ${focus}` : `Minh họa: ${lessonTitle}`,
            caption: captionText || `Hình minh họa y khoa cho bài ${lessonTitle}.`,
            data_url: imageDataUrl,
            mime_type: imageMime,
            model: imgModel,
          });
        }
      } catch (err) {
        lastImgError = err instanceof Error ? err.message : 'Lỗi kết nối model vẽ ảnh';
      }
    }

    return NextResponse.json({ error: lastImgError }, { status: 502 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi máy chủ khi tạo hình minh họa.' },
      { status: 500 }
    );
  }
}
