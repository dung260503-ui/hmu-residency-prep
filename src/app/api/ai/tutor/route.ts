import { NextRequest, NextResponse } from 'next/server';
import { buildModelFallbackChain, discoverLiveGeminiModels } from '@/lib/geminiModels';
import { guardAiApiRequest } from '@/lib/apiSecurity';

export async function POST(req: NextRequest) {
  try {
    const guard = await guardAiApiRequest(req, { route: 'ai-tutor', maxPerMin: 25, maxBodyBytes: 250_000 });
    if (!guard.ok) return guard.response;
    const apiKey = guard.apiKey;
    const body = await req.json();

    const messages = Array.isArray(body.messages) ? body.messages : [];
    const contextText = String(body.contextText || '');

    const systemInstruction = `Bạn là AI Tutor Y khoa chuyên luyện thi Bác sĩ Nội trú Đại học Y Hà Nội (HMU).
Phong cách trả lời:
- Giải thích cơ chế bệnh sinh mạch lạc theo chuỗi nhân quả (tại sao -> dẫn tới triệu chứng/cận lâm sàng gì).
- Chỉ rõ bẫy đáp án nhiễu khi phân tích câu hỏi trắc nghiệm.
- TƯ DUY PHẢN BIỆN KHÁCH QUAN: Nếu người học chỉ ra sai sót hoặc mâu thuẫn có thật trong câu hỏi/đáp án/giải thích hiện tại, hãy ĐỐI CHIẾU Y VĂN THẬT KỸ; nếu họ đúng thì THẲNG THẮN THỪA NHẬN LỖI, giải thích lại kiến thức chuẩn và gợi ý họ bấm nút **"Phản biện / Sửa câu"** ngay trong khung chat để tự động cập nhật đề chuẩn! Ngược lại nếu đề gốc đúng thì giải thích thuyết phục bằng cơ chế và tài liệu chuẩn.
- Đưa ra mẹo nhớ ngắn gọn (mnemonic/bảng so sánh) nếu phù hợp.
- BẮT BUỘC trích dẫn rõ nguồn tài liệu y khoa uy tín ở cuối hoặc ngay sau các tiêu chuẩn/phác đồ theo hệ thống 3 tầng:
  1. Giáo trình Đại học Y Hà Nội (bản cập nhật mới nhất).
  2. Hướng dẫn chẩn đoán & điều trị của Bộ Y tế (BYT) và phác đồ các bệnh viện tuyến cuối (Bạch Mai, Hữu nghị Việt Đức, Phụ sản TW, Nhi TW, Viện Tim mạch Quốc gia, BV K...).
  3. Tổ chức Y tế Thế giới (WHO) và Guideline quốc tế đầu ngành (ESC/AHA/ACC, GOLD/GINA, ADA/KDIGO, ACG/AASLD/EASL, Surviving Sepsis Campaign, FIGO/ACOG, Nelson/AAP, Harrison's, Sabiston).
- QUY TẮC CHỐNG BỊA NGUỒN (ANTI-HALLUCINATION): Chỉ nêu đúng tên sách/phác đồ/guideline có thật khớp chuyên ngành; TUYỆT ĐỐI KHÔNG tự bịa số quyết định hành chính giả hay số trang sách.
- Luôn ưu tiên ngữ cảnh bài học/câu hỏi người dùng đang xem dưới đây:

${contextText || 'Người dùng đang ôn tập tổng quát chương trình Nội trú Y Hà Nội.'}`;

    const contents = messages.map((m: { role: string; content: string }) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content || '') }],
    }));

    const callGemini = async (targetModel: string) => {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents,
        }),
      });
      const json = await res.json().catch(() => ({}));
      return { res, json };
    };

    const tryModels = buildModelFallbackChain(String(body.model || ''), 'tutor');
    const triedSet = new Set<string>();

    let response: Response | null = null;
    let data: Record<string, any> = {};
    let quotaMsg = '';

    const runList = async (list: string[]) => {
      for (const candidate of list) {
        if (triedSet.has(candidate)) continue;
        triedSet.add(candidate);
        try {
          const attempt = await callGemini(candidate);
          response = attempt.res;
          data = attempt.json;
          if (response.ok) return true;
          const msg = String(data?.error?.message || '');
          if (response.status === 429 || /quota|rate.?limit|resource_exhausted/i.test(msg)) {
            if (!quotaMsg) quotaMsg = msg;
          }
          if (response.status === 401 || response.status === 403) return false;
        } catch {}
      }
      return false;
    };

    const ok = await runList(tryModels);
    if (!ok && response && (response as Response).status !== 401 && (response as Response).status !== 403) {
      const discovered = await discoverLiveGeminiModels(apiKey);
      if (discovered.length > 0) {
        await runList(discovered.slice(0, 3));
      }
    }

    if (!response || !(response as Response).ok) {
      const finalRes = response as Response | null;
      const rawMsg = quotaMsg || String(data?.error?.message || `Gemini API trả về mã lỗi ${finalRes?.status || 502}`);
      const status = quotaMsg ? 429 : (finalRes?.status || 502);
      let friendly = rawMsg;
      if (status === 429 || /quota|rate.?limit|resource_exhausted/i.test(rawMsg)) {
        const retryMatch = rawMsg.match(/retry in\s+([0-9hms.]+)/i);
        const waitHint = retryMatch ? ` (mở lại sau ${retryMatch[1].replace(/\.\d+s$/, 's')})` : '';
        friendly = `GEMINI_API_KEY của bạn đã hết hạn mức miễn phí hôm nay${waitHint}. Hãy đổi key Gmail khác hoặc bật Billing trên Google AI Studio trong Cài đặt.`;
      } else if (status === 401 || status === 403 || /api key not valid/i.test(rawMsg)) {
        friendly = 'GEMINI_API_KEY không hợp lệ hoặc đã bị thu hồi. Vui lòng kiểm tra lại trong Cài đặt.';
      }
      return NextResponse.json({ error: friendly }, { status });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || '')
        .join('\n')
        .trim() || 'Không nhận được phản hồi từ Gemini.';

    return NextResponse.json({ reply });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Lỗi kết nối AI Tutor.' },
      { status: 500 }
    );
  }
}
