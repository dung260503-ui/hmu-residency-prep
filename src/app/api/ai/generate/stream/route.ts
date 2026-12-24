import { NextRequest } from 'next/server';
import { DEFAULT_GLOBAL_MASTER_PROMPT } from '@/lib/saasConfig';
import { buildModelFallbackChain, discoverLiveGeminiModels } from '@/lib/geminiModels';
import { guardAiApiRequest } from '@/lib/apiSecurity';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const MAX_OUTPUT_TOKENS = 65536;

type StreamMode = 'deep_theory' | 'synthesize_sources' | 'merge_theory' | 'resume_theory' | 'improve_quality';

interface SourceInput {
  kind?: string;
  title?: string;
  content?: string;
  data_url?: string;
  mime_type?: string;
}

const ANTI_HALLUCINATION_AND_SCOPE_GUARD = `
QUY TẮC BẮT BUỘC VỀ PHẠM VI TAB 1 & CHỐNG BỊA ĐẶT:
1. Chỉ biên soạn NỘI DUNG BÀI GIẢNG LÝ THUYẾT CHUYÊN SÂU cho Tab 1. KHÔNG sinh ngân hàng MCQ trắc nghiệm A/B/C/D, KHÔNG sinh câu Đúng/Sai 4 ý, KHÔNG sinh bộ Case hỏi đáp chấm điểm của Tab 2/Tab 3.
2. CHỈ dùng đúng STT, Mã bài (Mxx.yy) và mã bài liên quan có trong KHỐI METADATA TỪ DATABASE bên dưới. TUYỆT ĐỐI KHÔNG tự chế mã bài không tồn tại và TUYỆT ĐỐI KHÔNG in mã Block (như 01.01, 18.02...).
3. KHÔNG tự bịa số quyết định hành chính giả, số trang, DOI hoặc năm ban hành guideline khi không chắc chắn 100%. Nếu có ngưỡng/liều thuốc thay đổi theo bản cập nhật, ghi rõ cần đối chiếu phác đồ hiện hành.
4. Sơ đồ Mermaid PHẢI đặt trong block \`\`\`mermaid ... \`\`\` hợp lệ: dùng \`flowchart TD\`, mỗi nhãn node PHẢI nằm trên 1 dòng duy nhất bọc trong dấu ngoặc kép (vd: \`A["Đánh giá ABCDE"] --> B{"Có sốc?"}\`), dùng \`<br/>\` nếu cần xuống dòng, KHÔNG xuống dòng trực tiếp trong ngoặc kép, KHÔNG viết \`1. \` ở đầu dòng nhãn (dùng \`1)\`), và đặt đoạn giải thích ngay bên dưới.
5. Bảng thuốc 9 cột CHỈ áp dụng cho bài có điều trị dùng thuốc (nếu là bài Giải phẫu/Sinh lý thuần túy không có thuốc, bỏ qua bảng thuốc 9 cột và thay bằng bảng ứng dụng lâm sàng phù hợp).
6. Viết trọn vẹn 1 mạch từ đầu đến hết mục Tài liệu tham khảo — KHÔNG dừng lưng chừng. Chỉ trả về Markdown thuần túy, KHÔNG bọc toàn bộ bài trong \`\`\`markdown ... \`\`\`.
`;

function buildPrompts(params: {
  mode: StreamMode;
  lesson: { stt: string; lesson_code: string; title: string; theory_markdown?: string };
  metadataBlock: string;
  activePrompt: string;
  sources: SourceInput[];
  mergeDraft: string;
  resumeFrom: string;
  issuesToFix?: string[];
}): { systemInstruction: string; userPrompt: string } {
  const { mode, lesson, metadataBlock, activePrompt, sources, mergeDraft, resumeFrom, issuesToFix } = params;
  const masterPrompt = activePrompt.trim() || DEFAULT_GLOBAL_MASTER_PROMPT;

  const textSourcesBlock = sources
    .filter((s) => s.content && s.content.trim().length > 0)
    .map(
      (s, idx) =>
        `[NGUỒN #${idx + 1} · ${(s.kind || 'TEXT').toUpperCase()} · ${s.title || 'Tài liệu'}]\n${s
          .content!.trim()
          .slice(0, 16000)}`
    )
    .join('\n\n---\n\n');

  const metaSection = metadataBlock.trim()
    ? `\n\n${metadataBlock.trim()}\n`
    : `\n- STT: ${lesson.stt}\n- Mã bài: ${lesson.lesson_code}\n- Tên bài: ${lesson.title}\n`;

  if (mode === 'improve_quality') {
    const systemInstruction = `${masterPrompt}\n\n${ANTI_HALLUCINATION_AND_SCOPE_GUARD}`;
    const existingHeadings = (lesson.theory_markdown || '')
      .split('\n')
      .filter((line) => /^#{1,4}\s+/.test(line.trim()))
      .slice(0, 80)
      .join('\n');
    const issuesList = (issuesToFix && issuesToFix.length > 0 ? issuesToFix : ['Hoàn thiện các mục còn thiếu để đạt chuẩn 100%'])
      .map((item, idx) => `${idx + 1}. ${item}`)
      .join('\n');

    const userPrompt = `BÀI GIẢNG HIỆN CÓ ĐÃ RẤT ĐẦY ĐỦ VÀ SẼ ĐƯỢC GIỮ NGUYÊN 100%.
Nhiệm vụ DUY NHẤT của bạn là biên soạn BỔ SUNG CHÍNH XÁC các hạng mục đang còn thiếu/lỗi để khi ghép vào bài gốc sẽ đạt 100% tiêu chuẩn kiểm định BSNT Đại học Y Hà Nội cho bài học:${metaSection}

=== DÀN Ý CÁC MỤC ĐÃ CÓ SẴN TRONG BÀI GỐC (KHÔNG VIẾT LẠI) ===
${existingHeadings || '(Chưa có tiêu đề rõ)'}
=== HẾT DÀN Ý CŨ ===

=== DANH SÁCH CÁC TIÊU CHÍ CẦN BỔ SUNG ĐỂ ĐẠT 100% ===
${issuesList}
=== HẾT DANH SÁCH CẦN BỔ SUNG ===

QUY TẮC BẮT BUỘC KHI BỔ SUNG:
1. TUYỆT ĐỐI KHÔNG viết lại các phần đã có đạt chuẩn ở bài gốc. CHỈ viết đúng các phần/mục đang bị thiếu hoặc chưa đạt trong danh sách trên.
2. Dùng ĐÚNG tên tiêu đề Markdown chuẩn tương ứng với từng hạng mục thiếu để hệ thống nhận diện 100%:
   - Nếu thiếu Phần 1..7 -> dùng đúng \`## Phần 1. Định vị bài học\`, \`## Phần 2. Mục tiêu học tập\`, \`## Phần 3. Bài giảng chuyên sâu\`, \`## Phần 4. Bảng thuốc trọng tâm (9 cột)\`, \`## Phần 5. Sơ đồ tư duy lâm sàng (Mermaid)\`, \`## Phần 6. Ca lâm sàng minh họa 9 bước\`, \`## Phần 7. Tài liệu tham khảo\`.
   - Nếu thiếu mục A–H -> dùng đúng \`### A. ...\`, \`### B. ...\`, ..., \`### H. ...\` cho đúng những chữ cái còn thiếu.
   - Nếu thiếu bảng thuốc 9 cột -> lập bảng Markdown đủ CHÍNH XÁC 9 cột: \`| Nhóm thuốc | Tên thuốc tiêu biểu | Cơ chế tác dụng | Chỉ định chính | Liều dùng tham khảo | Chống chỉ định | Tác dụng phụ trọng tâm | Theo dõi lâm sàng/CLS | Bẫy thi & Lưu ý HMU |\`.
   - Nếu thiếu chẩn đoán phân biệt -> viết mục \`### Chẩn đoán phân biệt\` kèm bảng Markdown so sánh trực quan.
   - Nếu thiếu sơ đồ Mermaid -> tạo block \`\`\`mermaid\` dùng \`flowchart TD\`, mỗi nhãn node trên 1 dòng bọc trong ngoặc kép \`A["..."]\`, kèm đoạn giải thích ngay dưới.
   - Nếu thiếu Ca lâm sàng 9 bước -> viết rõ từ **Bước 1** đến **Bước 9** có diễn biến cập nhật theo thời gian.
   - Nếu thiếu Tư duy lâm sàng / Take-Home -> bổ sung mục \`### Clinical Pearls & Điểm quyết định lâm sàng\` và \`### THE CLINICAL TAKE-HOME — Những điều bác sĩ nội trú phải mang theo\`.
   - Nếu thiếu Tài liệu tham khảo -> viết \`## Phần 7. Tài liệu tham khảo\` phân tầng uy tín (Giáo trình ĐHYHN, Phác đồ BYT/BV tuyến cuối, WHO/Guideline quốc tế), không bịa DOI/số quyết định.
3. CHỈ trả về phần Markdown bổ sung thuần túy, sẵn sàng ghép thẳng vào bài giảng hiện tại.`;
    return { systemInstruction, userPrompt };
  }

  if (mode === 'resume_theory') {
    const systemInstruction = `${masterPrompt}\n\n${ANTI_HALLUCINATION_AND_SCOPE_GUARD}`;
    const tailSnippet = resumeFrom.slice(-6000);
    const userPrompt = `BÀI GIẢNG ĐANG BIÊN SOẠN BỊ NGẮT QUÃNG GIỮA CHỪNG. Hãy viết TIẾP TỤC liền mạch từ đúng điểm đang dừng cho bài học sau:${metaSection}

=== PHẦN ĐÃ VIẾT (ĐOẠN CUỐI ĐỂ NỐI TIẾP) ===
${tailSnippet}
=== HẾT ĐOẠN CUỐI ===

YÊU CẦU BẮT BUỘC KHI VIẾT TIẾP:
- KHÔNG lặp lại các tiêu đề hay đoạn văn đã viết ở trên.
- Nối tiếp chính xác mạch chữ và cấu trúc Markdown từ chỗ bị ngắt, hoàn thiện đầy đủ tất cả các phần còn thiếu (bao gồm Phần 5. Bẫy thi, Phần 6. Ca lâm sàng 9 bước + THE CLINICAL TAKE-HOME, và Phần 7. Tài liệu tham khảo).
- Chỉ trả về phần Markdown nối tiếp thuần túy.`;
    return { systemInstruction, userPrompt };
  }

  if (mode === 'synthesize_sources') {
    const systemInstruction = `${masterPrompt}

NHIỆM VỤ ĐẶC BIỆT (NOTEBOOKLM MULTI-SOURCE GROUNDING):
- Tổng hợp và biên soạn bài giảng theo đúng phong cách Clinical Reasoning-Based Teaching nhưng BÁM SÁT 100% các nguồn tài liệu người dùng đã đính kèm (PDF, slide ảnh, phụ đề YouTube, bản nháp văn bản).
- Không tự ý bỏ sót tiêu chuẩn chẩn đoán, phân độ, liều thuốc, chống chỉ định hay chi tiết quan trọng có trong nguồn.
- Ghi rõ chú thích nguồn trong ngoặc đơn (vd: *(Theo Nguồn #1 — ...)*) kết hợp hệ thống tài liệu chuẩn y khoa.${ANTI_HALLUCINATION_AND_SCOPE_GUARD}`;

    const userPrompt = `Hãy biên soạn bài giảng Tab 1 hoàn chỉnh (theo cấu trúc 7 phần chuẩn Clinical Reasoning) dựa trên các nguồn tài liệu đã nạp cho bài học:${metaSection}
${
  textSourcesBlock
    ? `=== KHO NGUỒN TÀI LIỆU VĂN BẢN / PHỤ ĐỀ YOUTUBE ===\n${textSourcesBlock}\n=== HẾT NGUỒN VĂN BẢN ===`
    : 'Các nguồn tài liệu hình ảnh / PDF được đính kèm trực tiếp trong tệp đính kèm.'
}

Chỉ trả về bài giảng Markdown thuần túy, bắt đầu trực tiếp bằng tiêu đề \`# ${lesson.title}\`.`;
    return { systemInstruction, userPrompt };
  }

  if (mode === 'merge_theory') {
    const systemInstruction = `${masterPrompt}

NHIỆM VỤ ĐẶC BIỆT (CẬP NHẬT & GỘP KIẾN THỨC MỚI):
- Đối chiếu bài lý thuyết hiện có với bản nháp / nguồn tài liệu mới, sau đó GỘP THÔNG MINH thành 1 bài giảng Markdown thống nhất chuẩn Clinical Reasoning 7 phần.
- GIỮ NGUYÊN các bảng biểu, sơ đồ Mermaid tốt, hình ảnh và lập luận hay của bài cũ.
- BỔ SUNG mọi ý mới, phác đồ cập nhật, cơ chế giải thích sâu hơn, bẫy lâm sàng từ nguồn mới mà không gây lặp ý.
- Hợp nhất mục \`## Phần 7. Tài liệu tham khảo\` ở cuối bài.${ANTI_HALLUCINATION_AND_SCOPE_GUARD}`;

    const userPrompt = `Hãy cập nhật và gộp kiến thức mới cho bài học:${metaSection}

=== BÀI LÝ THUYẾT HIỆN TẠI ===
${(lesson.theory_markdown || '(Chưa có nội dung)').slice(0, 20000)}
=== HẾT BÀI HIỆN TẠI ===

=== KIẾN THỨC / NGUỒN MỚI CẦN GỘP ===
${mergeDraft ? mergeDraft.slice(0, 16000) : ''}
${textSourcesBlock ? `\n\n${textSourcesBlock}` : ''}
=== HẾT KIẾN THỨC MỚI ===

Chỉ trả về toàn bộ bài Markdown hoàn chỉnh sau khi gộp.`;
    return { systemInstruction, userPrompt };
  }

  // Default: deep_theory (full Clinical Reasoning 7-part lecture)
  const systemInstruction = `${masterPrompt}\n\n${ANTI_HALLUCINATION_AND_SCOPE_GUARD}`;
  const extraSources = textSourcesBlock
    ? `\n\n=== TÀI LIỆU THAM KHẢO NGƯỜI DÙNG ĐÍNH KÈM THÊM ===\n${textSourcesBlock}\n=== HẾT TÀI LIỆU ĐÍNH KÈM ===`
    : '';

  const userPrompt = `Hãy biên soạn bài giảng Tab 1 CHUYÊN SÂU, CHUẨN TƯ DUY LÂM SÀNG BÁC SĨ NỘI TRÚ ĐẠI HỌC Y HÀ NỘI (đầy đủ 7 phần, A–H, chuỗi nhân quả, câu hỏi dẫn dắt có trả lời ngay, 4 mức kiến thức, 6 yếu tố giảng dạy, sơ đồ Mermaid hợp lệ + giải thích, bảng thuốc 9 cột nếu bài có dùng thuốc, ca lâm sàng 9 bước diễn biến theo thời gian + THE CLINICAL TAKE-HOME, và Tài liệu tham khảo phân tầng) cho bài học sau:${metaSection}${extraSources}

Bắt đầu trực tiếp bằng \`# ${lesson.title}\` và hoàn thiện trọn vẹn đến hết \`## Phần 7. Tài liệu tham khảo\`. Chỉ trả về Markdown thuần túy.`;

  return { systemInstruction, userPrompt };
}

export async function POST(req: NextRequest) {
  try {
    const guard = await guardAiApiRequest(req, {
      route: 'ai-generate-stream',
      maxPerMin: 18,
      maxBodyBytes: 12_000_000,
    });
    if (!guard.ok) return guard.response;
    const apiKey = guard.apiKey;
    const body = await req.json();

    const mode: StreamMode = body.mode || 'deep_theory';
    const lesson = body.lesson as {
      stt: string;
      lesson_code: string;
      block_code?: string;
      title: string;
      theory_markdown?: string;
    };
    if (!lesson?.title) {
      return new Response(JSON.stringify({ error: 'Thiếu thông tin bài học.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const orderedModels = buildModelFallbackChain(String(body.model || ''), 'theory');

    const sources: SourceInput[] = Array.isArray(body.sources) ? body.sources.slice(0, 10) : [];
    const issuesToFix: string[] = Array.isArray(body.issues_to_fix)
      ? body.issues_to_fix.map((x: unknown) => String(x)).filter(Boolean).slice(0, 12)
      : [];
    const { systemInstruction, userPrompt } = buildPrompts({
      mode,
      lesson,
      metadataBlock: String(body.metadata_block || ''),
      activePrompt: String(body.active_prompt || ''),
      sources,
      mergeDraft: String(body.merge_draft || ''),
      resumeFrom: String(body.resume_from || ''),
      issuesToFix,
    });

    const userParts: Array<{ text: string } | { inline_data: { mime_type: string; data: string } }> = [
      { text: userPrompt },
    ];

    // Attach multimodal PDF / Image inline_data parts when provided
    for (const s of sources) {
      if (s.data_url && typeof s.data_url === 'string' && s.data_url.startsWith('data:')) {
        const commaIdx = s.data_url.indexOf(',');
        if (commaIdx > 0) {
          const header = s.data_url.slice(5, commaIdx);
          const mime = header.split(';')[0] || s.mime_type || 'application/octet-stream';
          const base64 = s.data_url.slice(commaIdx + 1);
          if (base64.length < 8_000_000 && (mime.startsWith('image/') || mime === 'application/pdf')) {
            userParts.push({
              inline_data: { mime_type: mime, data: base64 },
            });
          }
        }
      }
    }

    const formatGeminiErrorVi = (status: number, raw: string): string => {
      let msg = '';
      try {
        const parsed = JSON.parse(raw);
        msg = String(parsed?.error?.message || '');
      } catch {
        msg = raw;
      }
      if (status === 429 || /quota|rate.?limit|resource_exhausted/i.test(msg)) {
        const retryMatch = msg.match(/retry in\s+([0-9hms.]+)/i);
        const waitHint = retryMatch ? ` (Google hẹn mở lại sau ${retryMatch[1].replace(/\.\d+s$/, 's')})` : '';
        return `GEMINI_API_KEY của bạn đã dùng hết hạn mức miễn phí trong ngày${waitHint}. Hãy đổi sang key từ Gmail khác hoặc bật Billing trên Google AI Studio trong Cài đặt.`;
      }
      if (status === 401 || status === 403 || /api key not valid/i.test(msg)) {
        return 'GEMINI_API_KEY không hợp lệ hoặc đã bị thu hồi. Vui lòng kiểm tra lại trong mục Cài đặt.';
      }
      return msg || `Gemini API trả về mã lỗi ${status}`;
    };

    let lastErrorText = '';
    let lastStatus = 502;
    let quotaErrorText = '';
    const triedSet = new Set<string>();

    const tryCandidateList = async (
      candidates: string[]
    ): Promise<{ res: Response; model: string } | null> => {
      for (const candidateModel of candidates) {
        if (triedSet.has(candidateModel)) continue;
        triedSet.add(candidateModel);
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${candidateModel}:streamGenerateContent?alt=sse`;
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: 'user', parts: userParts }],
              generationConfig: {
                maxOutputTokens: MAX_OUTPUT_TOKENS,
                temperature: 0.35,
              },
            }),
            signal: req.signal,
          });

          if (res.ok && res.body) {
            return { res, model: candidateModel };
          }

          lastStatus = res.status;
          lastErrorText = await res.text().catch(() => `HTTP ${res.status}`);
          if (res.status === 429 || /quota|rate.?limit|resource_exhausted/i.test(lastErrorText)) {
            if (!quotaErrorText) quotaErrorText = lastErrorText;
          }
          if (res.status === 401 || res.status === 403) {
            return null;
          }
        } catch (fetchErr) {
          if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
            throw fetchErr;
          }
          lastStatus = 502;
          lastErrorText = fetchErr instanceof Error ? fetchErr.message : 'Lỗi mạng khi gọi Gemini';
        }
      }
      return null;
    };

    let matched = await tryCandidateList(orderedModels);
    if (!matched && lastStatus !== 401 && lastStatus !== 403) {
      const discovered = await discoverLiveGeminiModels(apiKey);
      if (discovered.length > 0) {
        matched = await tryCandidateList(discovered.slice(0, 3));
      }
    }

    if (!matched || !matched.res.body) {
      const effectiveStatus = quotaErrorText ? 429 : lastStatus === 401 || lastStatus === 403 ? lastStatus : 502;
      const effectiveRaw = quotaErrorText || lastErrorText;
      return new Response(
        JSON.stringify({ error: formatGeminiErrorVi(effectiveStatus, effectiveRaw) }),
        {
          status: effectiveStatus,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const activeModel = matched.model;
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const reader = matched.res.body.getReader();

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (obj: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
        };

        sendEvent({ meta: { model: activeModel, maxOutputTokens: MAX_OUTPUT_TOKENS } });

        let buffer = '';
        let finishReason = 'STOP';

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              const payloadStr = line.slice(5).trim();
              if (!payloadStr || payloadStr === '[DONE]') continue;

              try {
                const parsed = JSON.parse(payloadStr);
                const candidate = parsed?.candidates?.[0];
                if (candidate?.finishReason) {
                  finishReason = String(candidate.finishReason);
                }
                const parts = candidate?.content?.parts;
                if (Array.isArray(parts)) {
                  const delta = parts
                    .map((p: { text?: string }) => (typeof p?.text === 'string' ? p.text : ''))
                    .join('');
                  if (delta) {
                    sendEvent({ delta });
                  }
                }
              } catch {
                // Ignore partial JSON frames
              }
            }
          }

          // Flush trailing buffer
          if (buffer.trim().startsWith('data:')) {
            const payloadStr = buffer.trim().slice(5).trim();
            if (payloadStr && payloadStr !== '[DONE]') {
              try {
                const parsed = JSON.parse(payloadStr);
                const candidate = parsed?.candidates?.[0];
                if (candidate?.finishReason) finishReason = String(candidate.finishReason);
                const parts = candidate?.content?.parts;
                if (Array.isArray(parts)) {
                  const delta = parts
                    .map((p: { text?: string }) => (typeof p?.text === 'string' ? p.text : ''))
                    .join('');
                  if (delta) sendEvent({ delta });
                }
              } catch {}
            }
          }

          sendEvent({ done: true, finishReason, model: activeModel });
        } catch (err) {
          if (!(err instanceof Error && err.name === 'AbortError')) {
            sendEvent({
              error: err instanceof Error ? err.message : 'Lỗi kết nối trong quá trình stream bài giảng.',
            });
          }
        } finally {
          controller.close();
        }
      },
      cancel() {
        reader.cancel().catch(() => {});
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Lỗi máy chủ khi khởi tạo luồng sinh bài giảng.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
