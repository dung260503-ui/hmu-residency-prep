import { NextRequest, NextResponse } from 'next/server';
import { buildModelFallbackChain, discoverLiveGeminiModels } from '@/lib/geminiModels';
import { guardAiApiRequest } from '@/lib/apiSecurity';
import type {
  AiCritiqueVerdict,
  ClinicalCaseQuestion,
  ClinicalCaseSubQuestion,
  McqOption,
  McqQuestion,
  Question,
  TrueFalseQuestion,
  TrueFalseStatement,
} from '@/types';

export const maxDuration = 120;

const REVIEW_SYSTEM_INSTRUCTION = `Bạn là Hội đồng Thẩm định Đề thi Bác sĩ Nội trú Đại học Y Hà Nội (HMU Academic Peer-Review Board).
Nhiệm vụ của bạn là thẩm định KHÁCH QUAN, CÓ CHÍNH KIẾN KHOA HỌC VỮNG VÀNG trước mọi phản biện hoặc góp ý của người học (cả về **kiến thức y khoa** lẫn **chất lượng & kỹ thuật ra đề**).

NGUYÊN TẮC THẨM ĐỊNH BẮT BUỘC (CÓ CHÍNH KIẾN RIÊNG — KHÔNG NỊNH NỌT, KHÔNG MÙ QUÁNG):
1. PHÂN LOẠI PHẢN BIỆN / GÓP Ý THÀNH 2 NHÓM:
   - **Nhóm A — Kiến thức Y khoa (\`medical_fact\`):** Người học chỉ ra sai sót giải phẫu, sinh lý, sinh lý bệnh, liều thuốc, tiêu chuẩn chẩn đoán, đáp án sai hoặc đề bài mâu thuẫn với giải thích.
   - **Nhóm B — Kỹ thuật & Chất lượng ra đề (\`exam_craft\`):** Người học góp ý đề chưa sát lâm sàng, đáp án đúng dài hơn nên bị lộ, phương án nhiễu quá dễ loại trừ, câu hỏi học vẹt, muốn hỏi sâu hơn vào xử trí/chống chỉ định/chẩn đoán phân biệt...

2. KIỂM CHỨNG ĐỘC LẬP BẰNG CHỨNG CỨ KHOA HỌC:
   - Nếu phản biện Nhóm A **ĐÚNG Y VĂN** (đề/đáp án/giải thích gốc thực sự sai hoặc mâu thuẫn): đặt \`verdict: "user_correct"\`, \`critique_accepted: true\`, \`rule_category: "medical_fact"\`, thẳng thắn thừa nhận lỗi, soạn \`revised_question\` chuẩn 100%, và trích xuất 1 quy tắc tổng quát bắt đầu bằng \`[Y KHOA]\` để AI ghi nhớ vĩnh viễn cho mọi câu hỏi tương lai.
   - Nếu góp ý Nhóm B **HỢP LÝ & NÂNG CAO CHẤT LƯỢNG ĐỀ** (ví dụ: đáp án gốc bị lộ độ dài, chưa sát lâm sàng, nhiễu yếu, diễn đạt tối nghĩa): đặt \`verdict: "needs_clarification"\`, \`critique_accepted: true\`, \`rule_category: "exam_craft"\`, viết lại \`revised_question\` sắc bén chuẩn Nội trú HMU hơn, và trích xuất 1 quy tắc tổng quát bắt đầu bằng \`[KỸ THUẬT RA ĐỀ]\` để AI tự động áp dụng khắc phục cho TẤT CẢ các câu hỏi sinh ra sau này!
   - Nếu người học phản biện **SAI Y VĂN** (đề và đáp án gốc đã hoàn toàn chuẩn xác theo giáo trình & phác đồ, không bị lộ đáp án): PHẢI đặt \`verdict: "question_correct"\`, \`critique_accepted: false\`, \`rule_category: "rejected"\`, \`revised_question: null\`, \`lesson_learned_rule: ""\`. PHẢI GIỮ VỮNG CHÍNH KIẾN, bảo vệ kiến thức khoa học chuẩn bằng cơ chế sinh lý bệnh và dẫn chứng rõ ràng từ giáo trình/guideline — TUYỆT ĐỐI KHÔNG chiều theo ý sai để làm hỏng bộ nhớ AI!

3. CHUẨN ĐỐI CHIẾU Y VĂN 3 TẦNG (CHỐNG BỊA NGUỒN):
   - Tầng 1: Giáo trình Đại học Y Hà Nội bản cập nhật mới nhất.
   - Tầng 2: Hướng dẫn chẩn đoán & điều trị của Bộ Y tế (BYT) và phác đồ các bệnh viện tuyến cuối (Bạch Mai, Việt Đức, Phụ sản TW, Nhi TW, Viện Tim mạch Quốc gia, BV K...).
   - Tầng 3: WHO và Guideline quốc tế đầu ngành (ESC/AHA/ACC, GOLD/GINA, ADA/KDIGO, ACG/AASLD/EASL, Surviving Sepsis, FIGO/ACOG, Nelson/AAP, Harrison's, Sabiston).
   - TUYỆT ĐỐI không bịa số quyết định hành chính giả hay số trang sách.

4. CHUẨN BẢN SỬA (\`revised_question\`) & QUY TẮC TỰ HỌC VĨNH VIỄN (\`lesson_learned_rule\`):
   - \`revised_question\`: Giữ NGUYÊN cấu trúc JSON câu gốc; phương án A/B/C/D ngắn gọn trực diện 2–12 từ (≤65 ký tự), độ dài ngang nhau (chênh ≤15%), đồng nhất loại thực thể, không viết giải thích trong phương án.
   - \`lesson_learned_rule\`: Ngắn gọn (≤180 ký tự), mang tính TỔNG QUÁT HÓA CAO để khắc phục tất cả các câu sau này (bắt đầu bằng \`[Y KHOA]\` hoặc \`[KỸ THUẬT RA ĐỀ]\`). Để chuỗi rỗng \`""\` nếu \`critique_accepted: false\`.

TRẢ VỀ DUY NHẤT 1 KHỐI JSON HỢP LỆ THEO SCHEMA:
{
  "verdict": "user_correct" | "question_correct" | "needs_clarification",
  "critique_accepted": true | false,
  "rule_category": "medical_fact" | "exam_craft" | "rejected",
  "headline": "Kết luận 1 câu ngắn gọn, rõ ràng",
  "analysis": "Phân tích y khoa học thuật / kỹ thuật ra đề khách quan có dẫn chứng rõ ràng; nếu từ chối góp ý sai thì giải thích thuyết phục vì sao kiến thức gốc là chuẩn.",
  "reference": "Tên giáo trình / phác đồ / guideline uy tín dùng để đối chiếu",
  "changes_summary": "Tóm tắt chính xác điểm đã sửa (để chuỗi rỗng nếu critique_accepted là false)",
  "lesson_learned_rule": "[Y KHOA] ... hoặc [KỸ THUẬT RA ĐỀ] ... (để chuỗi rỗng nếu critique_accepted là false)",
  "revised_question": null hoặc object bản sửa hoàn chỉnh
}`;

const VALID_OPT_KEYS = ['A', 'B', 'C', 'D'] as const;
const VALID_TF_KEYS = ['a', 'b', 'c', 'd'] as const;

function sanitizeMcqOptions(raw: unknown, fallback: McqOption[]): McqOption[] {
  if (!Array.isArray(raw) || raw.length !== 4) return fallback;
  return raw.map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const rawKey = String(obj.key || VALID_OPT_KEYS[idx]).toUpperCase();
    const key = (VALID_OPT_KEYS.includes(rawKey as 'A' | 'B' | 'C' | 'D')
      ? rawKey
      : VALID_OPT_KEYS[idx]) as 'A' | 'B' | 'C' | 'D';
    return {
      key,
      text: String(obj.text || fallback[idx]?.text || '').trim(),
      distractor_analysis: String(
        obj.distractor_analysis ?? fallback[idx]?.distractor_analysis ?? ''
      ).trim(),
    };
  });
}

function sanitizeTfStatements(raw: unknown, fallback: TrueFalseStatement[]): TrueFalseStatement[] {
  if (!Array.isArray(raw) || raw.length !== 4) return fallback;
  return raw.map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const rawKey = String(obj.key || VALID_TF_KEYS[idx]).toLowerCase();
    const key = (VALID_TF_KEYS.includes(rawKey as 'a' | 'b' | 'c' | 'd')
      ? rawKey
      : VALID_TF_KEYS[idx]) as 'a' | 'b' | 'c' | 'd';
    return {
      key,
      text: String(obj.text || fallback[idx]?.text || '').trim(),
      is_true: typeof obj.is_true === 'boolean' ? obj.is_true : Boolean(fallback[idx]?.is_true),
      explanation: String(obj.explanation ?? fallback[idx]?.explanation ?? '').trim(),
    };
  });
}

function buildSafeRevisedQuestion(
  original: Question,
  rawRevised: unknown,
  subQuestionId?: string
): Question | null {
  if (!rawRevised || typeof rawRevised !== 'object') return null;
  const rev = rawRevised as Record<string, unknown>;
  const nowIso = new Date().toISOString();

  if (original.type === 'MCQ_SINGLE') {
    const revPayload =
      rev.payload && typeof rev.payload === 'object'
        ? (rev.payload as Record<string, unknown>)
        : rev;
    const options = sanitizeMcqOptions(revPayload.options, original.payload.options);
    const rawKey = String(revPayload.correct_key || original.payload.correct_key).toUpperCase();
    const correct_key = (VALID_OPT_KEYS.includes(rawKey as 'A' | 'B' | 'C' | 'D')
      ? rawKey
      : original.payload.correct_key) as 'A' | 'B' | 'C' | 'D';
    const nextQ: McqQuestion = {
      ...original,
      stem: String(rev.stem || original.stem).trim(),
      reference: String(rev.reference || original.reference || original.source_citation || '').trim(),
      source_citation: String(rev.reference || original.reference || original.source_citation || '').trim(),
      updated_at: nowIso,
      payload: {
        options,
        correct_key,
        explanation: String(revPayload.explanation || original.payload.explanation).trim(),
      },
    };
    return nextQ;
  }

  if (original.type === 'TRUE_FALSE_GROUP') {
    const revPayload =
      rev.payload && typeof rev.payload === 'object'
        ? (rev.payload as Record<string, unknown>)
        : rev;
    const statements = sanitizeTfStatements(revPayload.statements, original.payload.statements);
    const nextQ: TrueFalseQuestion = {
      ...original,
      stem: String(rev.stem || original.stem).trim(),
      reference: String(rev.reference || original.reference || original.source_citation || '').trim(),
      source_citation: String(rev.reference || original.reference || original.source_citation || '').trim(),
      updated_at: nowIso,
      payload: {
        statements,
        summary_explanation: String(
          revPayload.summary_explanation || original.payload.summary_explanation
        ).trim(),
      },
    };
    return nextQ;
  }

  if (original.type === 'CLINICAL_CASE') {
    // Support either returning a single revised sub_question OR the entire clinical case
    if (subQuestionId) {
      const targetSub = original.payload.sub_questions.find((s) => s.id === subQuestionId);
      if (targetSub) {
        const subObj = (
          rev.sub_question && typeof rev.sub_question === 'object'
            ? rev.sub_question
            : Array.isArray((rev.payload as Record<string, unknown> | undefined)?.sub_questions)
              ? ((rev.payload as Record<string, unknown>).sub_questions as Record<string, unknown>[]).find(
                  (s) => String(s.id || '') === subQuestionId
                ) || rev
              : rev
        ) as Record<string, unknown>;

        const rawKey = String(subObj.correct_key || targetSub.correct_key).toUpperCase();
        const updatedSub: ClinicalCaseSubQuestion = {
          ...targetSub,
          stage_label: String(subObj.stage_label || targetSub.stage_label).trim(),
          stem: String(subObj.stem || targetSub.stem).trim(),
          options: sanitizeMcqOptions(subObj.options, targetSub.options),
          correct_key: (VALID_OPT_KEYS.includes(rawKey as 'A' | 'B' | 'C' | 'D')
            ? rawKey
            : targetSub.correct_key) as 'A' | 'B' | 'C' | 'D',
          explanation: String(subObj.explanation || targetSub.explanation).trim(),
          reference: String(subObj.reference || targetSub.reference || original.reference || '').trim(),
        };

        const nextCase: ClinicalCaseQuestion = {
          ...original,
          updated_at: nowIso,
          payload: {
            ...original.payload,
            sub_questions: original.payload.sub_questions.map((s) =>
              s.id === subQuestionId ? updatedSub : s
            ),
          },
        };
        return nextCase;
      }
    }

    const revPayload =
      rev.payload && typeof rev.payload === 'object'
        ? (rev.payload as Record<string, unknown>)
        : {};
    const revSubs = Array.isArray(revPayload.sub_questions)
      ? (revPayload.sub_questions as Record<string, unknown>[]).map((sq, idx) => {
          const origSq = original.payload.sub_questions[idx];
          const rawKey = String(sq.correct_key || origSq?.correct_key || 'A').toUpperCase();
          return {
            id: origSq?.id || String(sq.id || `sub-${idx + 1}`),
            order: origSq?.order || idx + 1,
            stage_label: String(sq.stage_label || origSq?.stage_label || `Câu ${idx + 1}`).trim(),
            stem: String(sq.stem || origSq?.stem || '').trim(),
            options: sanitizeMcqOptions(sq.options, origSq?.options || []),
            correct_key: (VALID_OPT_KEYS.includes(rawKey as 'A' | 'B' | 'C' | 'D')
              ? rawKey
              : origSq?.correct_key || 'A') as 'A' | 'B' | 'C' | 'D',
            explanation: String(sq.explanation || origSq?.explanation || '').trim(),
            reference: String(sq.reference || origSq?.reference || original.reference || '').trim(),
          };
        })
      : original.payload.sub_questions;

    const nextCase: ClinicalCaseQuestion = {
      ...original,
      stem: String(rev.stem || original.stem).trim(),
      reference: String(rev.reference || original.reference || original.source_citation || '').trim(),
      source_citation: String(rev.reference || original.reference || original.source_citation || '').trim(),
      updated_at: nowIso,
      payload: {
        ...original.payload,
        patient_summary: String(revPayload.patient_summary || original.payload.patient_summary).trim(),
        vignette_markdown: String(
          revPayload.vignette_markdown || original.payload.vignette_markdown
        ).trim(),
        sub_questions: revSubs,
      },
    };
    return nextCase;
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const guard = await guardAiApiRequest(req, { route: 'ai-review', maxPerMin: 20, maxBodyBytes: 300_000 });
    if (!guard.ok) return guard.response;
    const apiKey = guard.apiKey;
    const body = await req.json();

    const question = body.question as Question | undefined;
    const subQuestionId = typeof body.sub_question_id === 'string' ? body.sub_question_id : undefined;
    const userCritique = String(body.user_critique || '').trim();
    const conversationExcerpt = String(body.conversation_excerpt || '').trim();
    const lesson = body.lesson as
      | { stt?: string; lesson_code?: string; title?: string; theory_markdown?: string }
      | undefined;

    if (!question || !question.id || !question.type) {
      return NextResponse.json({ error: 'Thiếu dữ liệu câu hỏi cần thẩm định.' }, { status: 400 });
    }
    if (!userCritique && !conversationExcerpt) {
      return NextResponse.json({ error: 'Vui lòng nhập nội dung phản biện hoặc lỗi bạn phát hiện.' }, { status: 400 });
    }

    const tryModels = buildModelFallbackChain(String(body.model || ''), 'quiz');

    const targetSubQuestion =
      question.type === 'CLINICAL_CASE' && subQuestionId
        ? question.payload.sub_questions.find((s) => s.id === subQuestionId)
        : undefined;

    const lessonInfo = lesson?.title
      ? `Bài học: STT ${lesson.stt || ''} | ${lesson.lesson_code || ''} — ${lesson.title}${
          lesson.theory_markdown
            ? `\nTrích lược lý thuyết bài học:\n${lesson.theory_markdown.slice(0, 3500)}`
            : ''
        }`
      : `Bài học STT: ${question.lesson_stt}`;

    const questionBlock =
      question.type === 'CLINICAL_CASE' && targetSubQuestion
        ? `CASE LÂM SÀNG GỐC:\n- Tiêu đề: ${question.stem}\n- Tóm tắt: ${question.payload.patient_summary}\n- Bệnh án:\n${question.payload.vignette_markdown}\n\nCÂU HỎI CON ĐANG BỊ PHẢN BIỆN (JSON):\n${JSON.stringify(targetSubQuestion, null, 2)}`
        : `CÂU HỎI GỐC ĐANG BỊ PHẢN BIỆN (JSON):\n${JSON.stringify(question, null, 2)}`;

    const userPrompt = `THÔNG TIN BÀI HỌC:
${lessonInfo}

${questionBlock}

PHẢN BIỆN / GÓP Ý TỪ NGƯỜI HỌC:
${userCritique || '(Xem cuộc tranh luận với AI Tutor bên dưới)'}
${conversationExcerpt ? `\nTRÍCH ĐOẠN TRANH LUẬN VỚI AI TUTOR:\n${conversationExcerpt.slice(0, 3500)}` : ''}

Hãy thẩm định khách quan và trả về DUY NHẤT 1 object JSON đúng schema quy định.
${
  targetSubQuestion
    ? 'Lưu ý: Vì đang thẩm định 1 câu hỏi con trong Case lâm sàng, nếu cần sửa thì trường `revised_question` phải là object câu hỏi con đó (gồm stage_label, stem, options [4 phần tử A/B/C/D kèm distractor_analysis], correct_key, explanation, reference).'
    : 'Lưu ý: Nếu cần sửa thì trường `revised_question` phải giữ nguyên đầy đủ cấu trúc JSON của câu hỏi gốc (đủ stem, payload, reference).'
}`;

    const callGemini = async (targetModel: string) => {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: REVIEW_SYSTEM_INSTRUCTION }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      return { res, json };
    };

    let response: Response | null = null;
    let data: Record<string, any> = {};
    let quotaMsg = '';
    const triedSet = new Set<string>();

    const runModels = async (list: string[]) => {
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

    const ok = await runModels(tryModels);
    if (!ok && response && (response as Response).status !== 401 && (response as Response).status !== 403) {
      const discovered = await discoverLiveGeminiModels(apiKey);
      if (discovered.length > 0) {
        await runModels(discovered.slice(0, 3));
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
        friendly = `GEMINI_API_KEY của bạn đã dùng hết hạn mức miễn phí trong ngày${waitHint}. Bạn vẫn có thể bấm "Gửi góp ý thẳng cho Admin" để lưu phản biện không tốn token!`;
      } else if (status === 401 || status === 403 || /api key not valid/i.test(rawMsg)) {
        friendly = 'GEMINI_API_KEY không hợp lệ hoặc đã bị thu hồi. Vui lòng kiểm tra lại trong Cài đặt.';
      }
      return NextResponse.json({ error: friendly }, { status });
    }

    const rawText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || '')
        .join('\n')
        .trim() || '';

    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json(
        { error: 'AI trả về định dạng chưa chuẩn JSON. Hãy thử bấm thẩm định lại một lần nữa.' },
        { status: 502 }
      );
    }

    const rawVerdict = String(parsed.verdict || 'needs_clarification');
    const verdict: AiCritiqueVerdict =
      rawVerdict === 'user_correct' || rawVerdict === 'question_correct' || rawVerdict === 'needs_clarification'
        ? rawVerdict
        : 'needs_clarification';

    const critiqueAccepted =
      verdict === 'question_correct'
        ? false
        : typeof parsed.critique_accepted === 'boolean'
          ? parsed.critique_accepted
          : true;

    const rawCat = String(parsed.rule_category || '');
    const ruleCategory =
      !critiqueAccepted
        ? 'rejected'
        : rawCat === 'medical_fact' || rawCat === 'exam_craft'
          ? rawCat
          : verdict === 'user_correct'
            ? 'medical_fact'
            : 'exam_craft';

    const revisedQuestion = !critiqueAccepted
      ? null
      : buildSafeRevisedQuestion(question, parsed.revised_question, subQuestionId);

    return NextResponse.json({
      verdict,
      critique_accepted: critiqueAccepted,
      rule_category: ruleCategory,
      headline: String(parsed.headline || 'Kết quả thẩm định câu hỏi từ Hội đồng AI').trim(),
      analysis: String(parsed.analysis || '').trim(),
      reference: String(parsed.reference || '').trim(),
      changes_summary: critiqueAccepted ? String(parsed.changes_summary || '').trim() : '',
      lesson_learned_rule: critiqueAccepted ? String(parsed.lesson_learned_rule || '').trim() : '',
      revised_question: revisedQuestion,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Lỗi máy chủ khi thẩm định phản biện.' },
      { status: 500 }
    );
  }
}
