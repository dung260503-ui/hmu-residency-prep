import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_GLOBAL_MASTER_PROMPT } from '@/lib/saasConfig';
import { validateBulkQuestionsJson } from '@/lib/utils';
import {
  buildModelFallbackChain,
  discoverLiveGeminiModels,
  modelSupportsGoogleSearchGrounding,
} from '@/lib/geminiModels';
import { guardAiApiRequest } from '@/lib/apiSecurity';

export const maxDuration = 300;

type GenerateMode =
  | 'theory'
  | 'deep_theory'
  | 'synthesize_sources'
  | 'merge_theory'
  | 'mcq_5'
  | 'tf_1'
  | 'case_1'
  | 'questions';

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;
type OptionKey = (typeof OPTION_KEYS)[number];

const CITATION_HIERARCHY_BLOCK = `DANH MỤC NGUỒN TRÍCH DẪN ĐƯỢC PHÉP (KHÓA CỨNG — CHỈ DÙNG CÁC NGUỒN THẬT SAU):
- Giáo trình Đại học Y Hà Nội (theo đúng chuyên ngành của bài).
- Sách kinh điển: Harrison's Principles of Internal Medicine, Sabiston Textbook of Surgery, Williams Obstetrics, Nelson Textbook of Pediatrics, Netter's Atlas of Human Anatomy, Guyton & Hall Textbook of Medical Physiology.
- Guideline quốc tế lớn: ESC, AHA/ACC, GOLD, ADA, KDIGO (và các hiệp hội uy tín tương đương như GINA, WHO, Surviving Sepsis Campaign, FIGO/ACOG, AASLD/EASL).
- Hướng dẫn chẩn đoán và điều trị của Bộ Y tế Việt Nam.

QUY TẮC CHỐNG BỊA NGUỒN (BẮT BUỘC TUYỆT ĐỐI):
- Trường \`reference\` chỉ được ghi tên nguồn thuộc danh mục trên (kèm chương/phần/năm nếu chắc chắn).
- KHÔNG chắc tên sách, số trang, số chương, năm hoặc số quyết định → TUYỆT ĐỐI KHÔNG tự bịa; chỉ ghi tên nguồn chung (vd: "Harrison's Principles of Internal Medicine — chương Tim mạch") hoặc "Giáo trình ĐH Y Hà Nội".
- Cấm bịa số "Quyết định .../QĐ-BYT", số trang, DOI, tên tác giả.`;


const HMU_EXAM_SYSTEM_INSTRUCTION = `Bạn là Hội đồng Ra đề thi Bác sĩ Nội trú Đại học Y Hà Nội (HMU) — chuẩn phân loại cao (cấp độ chuyên khoa lâm sàng và y học cơ sở tích hợp).
Mọi câu hỏi sinh ra BẮT BUỘC tuân thủ tuyệt đối 6 nguyên tắc vàng sau:

1. ĐỘ KHÓ & BẬC NHẬN THỨC BLOOM CAO (≥70% Vận dụng & Phân tích):
- Hạn chế tối đa câu hỏi định nghĩa học vẹt ("Triệu chứng nào sau đây...").
- Lồng ghép tình huống lâm sàng ngắn (2–3 câu: tuổi, giới, triệu chứng trọng tâm, 1–2 xét nghiệm/CĐHA) ngay cả trong câu MCQ đơn lẻ.
- Mọi chỉ số sinh hiệu và cận lâm sàng PHẢI có đơn vị chuẩn SI/thường quy tại Việt Nam (vd: mmHg, lần/phút, °C, %, g/L, G/L, mmol/L, µmol/L, U/L, mEq/L) và PHẢI nhất quán logic với bệnh cảnh (vd: sốc nhiễm khuẩn phải tụt huyết áp/mạch nhanh, không được ghi sinh hiệu bình thường vô lý).

2. ĐÁP ÁN NGẮN GỌN, TRỰC DIỆN & CHỐNG LỘ ĐÁP ÁN (CHUẨN THI THẬT "1 LÀ BIẾT, 2 LÀ KHÔNG BIẾT"):
- MỖI PHƯƠNG ÁN A, B, C, D PHẢI CỰC KỲ NGẮN GỌN, TRỰC DIỆN: CHỈ DÀI 2–12 TỪ (tối đa ~65 ký tự), nêu thẳng thực thể trả lời (tên bệnh/chẩn đoán, tên cơ quan/dây thần kinh, tên thuốc + liều, chỉ định xét nghiệm, con số hoặc 1 hành động xử trí ngắn).
- CẤM TUYỆT ĐỐI viết câu giải thích dài, giải thích lý do trong ngoặc đơn "(vì..., do...)", mệnh đề phụ giải thích cơ chế, hoặc từ rào đón ("đa số...", "thường là...") bên trong trường \`text\` của A, B, C, D. Toàn bộ phần giải thích cơ chế & phân tích nhiễu chỉ được đặt trong \`distractor_analysis\` và \`explanation\`.
- 4 phương án A, B, C, D phải có ĐỘ DÀI GẦN NHƯ BẰNG NHAU (chênh lệch tối đa 2–3 từ / ≤15% ký tự), ĐỒNG NHẤT cấu trúc ngữ pháp và cùng nhóm thực thể (cùng là thuốc, cùng là chẩn đoán, cùng là xét nghiệm hoặc cùng là hướng xử trí).
- CẤM TUYỆT ĐỐI các phương án: "Tất cả đều đúng", "Tất cả đều sai", "Cả A và B", "A và C đều đúng", hoặc từ tuyệt đối lộ liễu ("luôn luôn", "không bao giờ", "duy nhất").
- Phân bố ngẫu nhiên vị trí đáp án đúng trải đều cả A, B, C, D (không dồn vào B hoặc C).

3. CHUẨN CÂU ĐÚNG/SAI 4 Ý ĐẠI HỌC Y HÀ NỘI (TRUE_FALSE_GROUP):
- 1 thân câu hỏi + ĐÚNG 4 mệnh đề a, b, c, d.
- 4 mệnh đề phải ĐỘC LẬP hoàn toàn với nhau: CẤM viết 2 ý phủ định trực tiếp lẫn nhau (kiểu ý a nói "tăng X", ý b nói "giảm X").
- Mỗi mệnh đề chỉ kiểm tra 1 nhận định ĐƠN TRỊ, rõ ràng Đúng hoặc Sai (CẤM gộp 2 vế nửa đúng nửa sai gây tranh cãi).
- Tỷ lệ Đúng/Sai giữa 4 ý đa dạng (vd: 2 Đúng – 2 Sai, 3 Đúng – 1 Sai, hoặc 1 Đúng – 3 Sai), không cố định 1 khuôn mẫu.
- Mỗi mệnh đề bắt buộc có \`explanation\` riêng giải thích rõ tại sao Đúng hoặc tại sao Sai.

4. CHUẨN CASE LÂM SÀNG 4 CÂU TUẦN TỰ (CLINICAL_CASE – PROGRESSIVE DISCLOSURE):
- Bệnh án mở đầu đầy đủ: hành chính (tuổi, giới), lý do vào viện, bệnh sử, tiền sử, khám thực thể (sinh hiệu khớp logic bệnh cảnh) và cận lâm sàng ban đầu.
- BẮT BUỘC có chính xác 4 câu hỏi nhỏ (\`sub_questions\`) đi tuần tự theo tư duy bệnh phòng:
  * Câu 1 (Bước 1 · Tiếp cận hội chứng / Chẩn đoán sơ bộ): Xác định hội chứng chính hoặc chẩn đoán sơ bộ phù hợp nhất.
  * Câu 2 (Bước 2 · Chỉ định cận lâm sàng ưu tiên / Tiêu chuẩn vàng): Chọn thăm dò giá trị nhất để chẩn đoán xác định hoặc phân tầng nguy cơ.
  * Câu 3 (Bước 3 · Chẩn đoán xác định / Phân giai đoạn / Biến chứng): Cung cấp dữ kiện cận lâm sàng/diễn biến bổ sung ngay trong thân câu 3 để biện luận chẩn đoán xác định, phân độ hoặc biến chứng.
  * Câu 4 (Bước 4 · Xử trí cấp cứu / Phác đồ điều trị ưu tiên / Chống chỉ định): Quyết định xử trí ban đầu, phác đồ đặc hiệu hoặc nhận diện chống chỉ định trên ca bệnh này.
- QUY TẮC BẢO MẬT DỮ KIỆN (NO-SPOILER): Thân câu hỏi sau TUYỆT ĐỐI KHÔNG được tiết lộ đáp án của câu hỏi trước.

5. GIẢI THÍCH CHI TIẾT 2 CHIỀU & TRÍCH DẪN NGUỒN BẮT BUỘC (\`reference\`):
- Mọi câu hỏi phải có \`distractor_analysis\` cho TỪNG phương án A, B, C, D và \`explanation\` tổng hợp phân tích sâu cơ chế/phác đồ.
- Mọi câu hỏi (\`MCQ_SINGLE\`, \`TRUE_FALSE_GROUP\`, \`CLINICAL_CASE\` và từng \`sub_question\`) BẮT BUỘC có trường \`reference\` ghi rõ nguồn tài liệu uy tín cụ thể (theo 3 nhóm nguồn bên dưới).

6. BÁM SÁT LÝ THUYẾT BÀI HỌC:
- Nếu có nội dung lý thuyết bài học (\`theory_markdown\`), ưu tiên khai thác trực tiếp các điểm trọng tâm, bảng so sánh và bẫy lâm sàng trong đó.

${CITATION_HIERARCHY_BLOCK}`;

// ============================================================================
// NATIVE GEMINI STRUCTURED OUTPUT SCHEMAS (Constrained Decoding — 0% Schema Drift!)
// ============================================================================

const OPTION_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    key: { type: 'STRING', enum: ['A', 'B', 'C', 'D'] },
    text: { type: 'STRING' },
    distractor_analysis: { type: 'STRING' },
  },
  required: ['key', 'text', 'distractor_analysis'],
};

const MCQ_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    lesson_stt: { type: 'STRING' },
    type: { type: 'STRING', enum: ['MCQ_SINGLE'] },
    difficulty: { type: 'STRING', enum: ['easy', 'medium', 'hard'] },
    reference: { type: 'STRING' },
    tested_concept: { type: 'STRING' },
    section_ref: { type: 'STRING' },
    stem: { type: 'STRING' },
    payload: {
      type: 'OBJECT',
      properties: {
        options: { type: 'ARRAY', items: OPTION_ITEM_SCHEMA },
        correct_key: { type: 'STRING', enum: ['A', 'B', 'C', 'D'] },
        explanation: { type: 'STRING' },
      },
      required: ['options', 'correct_key', 'explanation'],
    },
  },
  required: ['lesson_stt', 'type', 'difficulty', 'reference', 'stem', 'payload'],
};

const TF_STATEMENT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    key: { type: 'STRING', enum: ['a', 'b', 'c', 'd'] },
    text: { type: 'STRING' },
    is_true: { type: 'BOOLEAN' },
    explanation: { type: 'STRING' },
  },
  required: ['key', 'text', 'is_true', 'explanation'],
};

const TF_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    lesson_stt: { type: 'STRING' },
    type: { type: 'STRING', enum: ['TRUE_FALSE_GROUP'] },
    difficulty: { type: 'STRING', enum: ['easy', 'medium', 'hard'] },
    reference: { type: 'STRING' },
    tested_concept: { type: 'STRING' },
    section_ref: { type: 'STRING' },
    stem: { type: 'STRING' },
    payload: {
      type: 'OBJECT',
      properties: {
        statements: { type: 'ARRAY', items: TF_STATEMENT_SCHEMA },
        summary_explanation: { type: 'STRING' },
      },
      required: ['statements', 'summary_explanation'],
    },
  },
  required: ['lesson_stt', 'type', 'difficulty', 'reference', 'stem', 'payload'],
};

const VITAL_OR_LAB_SCHEMA = {
  type: 'OBJECT',
  properties: {
    label: { type: 'STRING' },
    value: { type: 'STRING' },
    abnormal: { type: 'BOOLEAN' },
  },
  required: ['label', 'value', 'abnormal'],
};

const CASE_SUB_QUESTION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    order: { type: 'INTEGER' },
    stage_label: { type: 'STRING' },
    stem: { type: 'STRING' },
    options: { type: 'ARRAY', items: OPTION_ITEM_SCHEMA },
    correct_key: { type: 'STRING', enum: ['A', 'B', 'C', 'D'] },
    explanation: { type: 'STRING' },
    reference: { type: 'STRING' },
  },
  required: ['order', 'stage_label', 'stem', 'options', 'correct_key', 'explanation', 'reference'],
};

const CASE_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    lesson_stt: { type: 'STRING' },
    type: { type: 'STRING', enum: ['CLINICAL_CASE'] },
    difficulty: { type: 'STRING', enum: ['easy', 'medium', 'hard'] },
    reference: { type: 'STRING' },
    stem: { type: 'STRING' },
    payload: {
      type: 'OBJECT',
      properties: {
        patient_summary: { type: 'STRING' },
        vignette_markdown: { type: 'STRING' },
        vitals: { type: 'ARRAY', items: VITAL_OR_LAB_SCHEMA },
        labs: { type: 'ARRAY', items: VITAL_OR_LAB_SCHEMA },
        imaging: { type: 'STRING' },
        sub_questions: { type: 'ARRAY', items: CASE_SUB_QUESTION_SCHEMA },
      },
      required: ['patient_summary', 'vignette_markdown', 'vitals', 'labs', 'imaging', 'sub_questions'],
    },
  },
  required: ['lesson_stt', 'type', 'difficulty', 'reference', 'stem', 'payload'],
};

function getResponseSchemaForMode(mode: GenerateMode): Record<string, unknown> | null {
  if (mode === 'mcq_5') {
    return { type: 'ARRAY', items: MCQ_ITEM_SCHEMA };
  }
  if (mode === 'tf_1') {
    return { type: 'ARRAY', items: TF_ITEM_SCHEMA };
  }
  if (mode === 'case_1') {
    return { type: 'ARRAY', items: CASE_ITEM_SCHEMA };
  }
  if (mode === 'questions') {
    return {
      type: 'OBJECT',
      properties: {
        mcq_questions: { type: 'ARRAY', items: MCQ_ITEM_SCHEMA },
        tf_questions: { type: 'ARRAY', items: TF_ITEM_SCHEMA },
        clinical_cases: { type: 'ARRAY', items: CASE_ITEM_SCHEMA },
      },
      required: ['mcq_questions', 'tf_questions', 'clinical_cases'],
    };
  }
  return null;
}

interface RawOption {
  key?: string;
  text?: string;
  distractor_analysis?: string;
}

function rebalanceMcqOptions(
  options: RawOption[],
  correctKey: string,
  targetKey: OptionKey
): { options: Array<{ key: OptionKey; text: string; distractor_analysis: string }>; correct_key: OptionKey } | null {
  if (!Array.isArray(options) || options.length !== 4) return null;
  const normalized = options.map((opt, idx) => ({
    key: (OPTION_KEYS.includes(String(opt.key).toUpperCase() as OptionKey)
      ? String(opt.key).toUpperCase()
      : OPTION_KEYS[idx]) as OptionKey,
    text: String(opt.text || '').trim(),
    distractor_analysis: String(opt.distractor_analysis || '').trim(),
  }));

  const hasCrossRef = normalized.some((o) => /\b(phương án|đáp án|cả|ý)\s+[A-D]\b/i.test(o.text));
  const correctIdx = normalized.findIndex((o) => o.key === String(correctKey).toUpperCase());
  if (correctIdx === -1 || hasCrossRef) {
    return {
      options: normalized,
      correct_key: (OPTION_KEYS.includes(String(correctKey).toUpperCase() as OptionKey)
        ? String(correctKey).toUpperCase()
        : 'A') as OptionKey,
    };
  }

  const targetIdx = OPTION_KEYS.indexOf(targetKey);
  const reordered = [...normalized];
  const [correctItem] = reordered.splice(correctIdx, 1);
  for (let i = reordered.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
  }
  reordered.splice(targetIdx, 0, correctItem);

  return {
    options: reordered.map((item, idx) => ({
      key: OPTION_KEYS[idx],
      text: item.text,
      distractor_analysis: item.distractor_analysis,
    })),
    correct_key: targetKey,
  };
}

function postProcessAndValidateQuestions(
  rawJson: string,
  lessonStt: string,
  mode: GenerateMode
): { ok: boolean; normalizedJson: string; count: number; error?: string } {
  const validated = validateBulkQuestionsJson(rawJson, lessonStt);
  if (validated.questions.length === 0) {
    return {
      ok: false,
      normalizedJson: rawJson,
      count: 0,
      error: validated.errors[0] || 'AI trả về cấu trúc JSON chưa hợp lệ.',
    };
  }

  const shuffledTargets = (): OptionKey[] => {
    const pool: OptionKey[] = ['A', 'B', 'C', 'D'];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool;
  };

  let targetPool = shuffledTargets();
  const nextTargetKey = (): OptionKey => {
    if (targetPool.length === 0) targetPool = shuffledTargets();
    return targetPool.pop()!;
  };

  // Filter to expected type when mode targets a specific type
  const expectedType =
    mode === 'mcq_5'
      ? 'MCQ_SINGLE'
      : mode === 'tf_1'
        ? 'TRUE_FALSE_GROUP'
        : mode === 'case_1'
          ? 'CLINICAL_CASE'
          : null;

  const filtered = expectedType
    ? validated.questions.filter((q) => q.type === expectedType)
    : validated.questions;

  const poolToUse = filtered.length > 0 ? filtered : validated.questions;

  // For full 5-1-1 bundle, verify we have at least MCQ + something else (or full valid set)
  if (mode === 'questions' && poolToUse.length < 3) {
    return {
      ok: false,
      normalizedJson: rawJson,
      count: poolToUse.length,
      error: 'Gói câu hỏi 5-1-1 tạo chưa đủ số lượng tối thiểu.',
    };
  }

  const rebalanced = poolToUse.map((q) => {
    if (q.type === 'MCQ_SINGLE') {
      const balanced = rebalanceMcqOptions(q.payload.options, q.payload.correct_key, nextTargetKey());
      if (balanced) {
        return {
          ...q,
          lesson_stt: lessonStt,
          payload: {
            ...q.payload,
            options: balanced.options,
            correct_key: balanced.correct_key,
          },
        };
      }
    } else if (q.type === 'CLINICAL_CASE') {
      let casePool = shuffledTargets();
      return {
        ...q,
        lesson_stt: lessonStt,
        payload: {
          ...q.payload,
          sub_questions: q.payload.sub_questions.map((sq, idx) => {
            if (casePool.length === 0) casePool = shuffledTargets();
            const balanced = rebalanceMcqOptions(sq.options, sq.correct_key, casePool.pop()!);
            if (!balanced) return { ...sq, order: idx + 1 };
            return {
              ...sq,
              order: idx + 1,
              options: balanced.options,
              correct_key: balanced.correct_key,
            };
          }),
        },
      };
    }
    return { ...q, lesson_stt: lessonStt };
  });

  return {
    ok: true,
    normalizedJson: JSON.stringify(rebalanced),
    count: rebalanced.length,
  };
}

export async function POST(req: NextRequest) {
  try {
    const guard = await guardAiApiRequest(req, {
      route: 'ai-generate',
      maxPerMin: 20,
      maxBodyBytes: 12_000_000,
    });
    if (!guard.ok) return guard.response;
    const apiKey = guard.apiKey;
    const body = await req.json();

    const mode: GenerateMode = body.mode || 'theory';
    const rawCount = Number(body.count);
    const mcqCount = Number.isFinite(rawCount) ? Math.max(1, Math.min(50, Math.floor(rawCount))) : 5;
    const tfCount = Number.isFinite(rawCount) ? Math.max(1, Math.min(50, Math.floor(rawCount))) : 1;
    const caseCount = Number.isFinite(rawCount) ? Math.max(1, Math.min(5, Math.floor(rawCount))) : 1;

    const lesson = body.lesson as {
      stt: string;
      lesson_code: string;
      block_code: string;
      title: string;
      theory_markdown?: string;
    };
    const rawBlacklist = Array.isArray(body.existing_blacklist)
      ? body.existing_blacklist
      : Array.isArray(body.existing_questions)
        ? body.existing_questions
        : [];
    const existingQuestions: string[] = rawBlacklist
      .map((s: unknown) => String(s || '').trim())
      .filter(Boolean)
      .slice(-80);

    const rejectedHints: string[] = Array.isArray(body.rejected_hints)
      ? body.rejected_hints
          .map((s: unknown) => String(s || '').trim())
          .filter(Boolean)
          .slice(-30)
      : [];

    const batchAngle = String(body.batch_angle || '').trim().slice(0, 400);

    if (!lesson?.title) {
      return NextResponse.json({ error: 'Thiếu thông tin bài học.' }, { status: 400 });
    }

    const isTheoryMode =
      mode === 'theory' ||
      mode === 'deep_theory' ||
      mode === 'synthesize_sources' ||
      mode === 'merge_theory';

    const tryModels = buildModelFallbackChain(String(body.model || ''), isTheoryMode ? 'theory' : 'quiz');

    const theoryContext = lesson.theory_markdown?.trim()
      ? `\n\n=== NỘI DUNG LÝ THUYẾT HIỆN CÓ CỦA BÀI HỌC (TAB LÝ THUYẾT ĐANG CHỌN) ===\n${lesson.theory_markdown.trim().slice(0, 14000)}\n=== HẾT LÝ THUYẾT ===\nBẮT BUỘC KHỚP LÝ THUYẾT: câu hỏi phải bám sát nội dung trên; mọi ngưỡng số liệu, tiêu chuẩn chẩn đoán, phân độ, liều thuốc và phác đồ phải THỐNG NHẤT với bài này, không tự đưa ngưỡng/phác đồ mâu thuẫn.`
      : '';

    const angleBlock = batchAngle
      ? `\n\n=== PHÂN VÙNG GÓC HỎI RIÊNG CHO ĐỢT NÀY (BẮT BUỘC) ===\nTập trung khai thác sâu góc kiến thức sau để đa dạng hóa đề:\n- ${batchAngle}\nMỗi câu hỏi PHẢI trả về thêm 2 trường metadata: \`tested_concept\` (4–10 từ tóm tắt đúng ý kiến thức bị hỏi) và \`section_ref\` (tên mục/chủ đề lý thuyết liên quan).`
      : `\n\nMỗi câu hỏi nên trả về thêm 2 trường metadata: \`tested_concept\` (4–10 từ tóm tắt đúng ý kiến thức bị hỏi) và \`section_ref\` (tên mục/chủ đề lý thuyết liên quan).`;

    const rejectedBlock =
      rejectedHints.length > 0
        ? `\n\n=== CÁC Ý VỪA BỊ LOẠI DO TRÙNG (TRÁNH VIẾT LẠI NGUYÊN VĂN) ===\n${rejectedHints
            .map((h, i) => `${i + 1}. ${h}`)
            .join('\n')}`
        : '';

    const dedupBlock =
      existingQuestions.length > 0
        ? `${angleBlock}\n\n=== EXISTING_BLACKLIST — CÁC CÂU HỎI GẦN ĐÂY (${existingQuestions.length} câu) ===\n${existingQuestions
            .map((q, i) => `${i + 1}. ${q}`)
            .join('\n')}${rejectedBlock}\n=== CHỈ THỊ CHỐNG TRÙNG & ĐỦ SỐ LƯỢNG (BẮT BUỘC) ===\n- BẮT BUỘC trả về ĐỦ ĐÚNG số lượng \`count\` câu hỏi được yêu cầu trong mảng JSON — không được tự ý bỏ bớt.\n- Không lặp nguyên văn hoặc chỉ thay tuổi/giới tính cho các câu trong danh sách trên.\n- ĐƯỢC PHÉP hỏi lại cùng bệnh, cùng thuốc, cùng cơ quan hoặc cùng chẩn đoán miễn là đổi góc hỏi (chẩn đoán phân biệt, cơ chế, liều/chống chỉ định, biến chứng, xử trí bước tiếp theo) hoặc đổi tình huống lâm sàng khác biệt.`
        : `${angleBlock}${rejectedBlock}\n\nBẮT BUỘC trả về ĐỦ ĐÚNG số lượng \`count\` câu hỏi được yêu cầu trong mảng JSON.`;

    const focusTopic = String(body.focus_topic || '').trim().slice(0, 600);
    const focusBlock = focusTopic
      ? `\n\n=== TRỌNG TÂM CÁ NHÂN HÓA DO NGƯỜI HỌC YÊU CẦU (ƯU TIÊN SỐ 1) ===\nNgười học muốn TẬP TRUNG SÂU 100% vào phần kiến thức / chủ đề khó nhớ sau:\n"${focusTopic}"\nBẮT BUỘC: Mọi câu hỏi, mệnh đề và tình huống lâm sàng sinh ra trong lượt này PHẢI xoay quanh trực tiếp đúng trọng tâm trên — KHÔNG hỏi dàn trải sang các phần khác của bài học. Hãy đào sâu tối đa cơ chế, chẩn đoán phân biệt, liều thuốc, chống chỉ định và bẫy thi của đúng phần này!`
      : '';

    const activePrompt = String(body.active_prompt || '').trim();
    const metadataBlock = String(body.metadata_block || '').trim();
    const mergeDraft = String(body.merge_draft || '').trim();
    const sources: Array<{
      kind?: string;
      title?: string;
      content?: string;
      data_url?: string;
      mime_type?: string;
    }> = Array.isArray(body.sources) ? body.sources.slice(0, 10) : [];

    const userParts: Array<
      { text: string } | { inline_data: { mime_type: string; data: string } }
    > = [];

    const textSourcesBlock = sources
      .filter((s) => s.content && s.content.trim().length > 0)
      .map(
        (s, idx) =>
          `[NGUỒN #${idx + 1} · ${(s.kind || 'TEXT').toUpperCase()} · ${s.title || 'Tài liệu'}]\n${s.content!.trim().slice(0, 14000)}`
      )
      .join('\n\n---\n\n');

    const effectiveMasterPrompt = activePrompt || DEFAULT_GLOBAL_MASTER_PROMPT;
    const metaSection = metadataBlock
      ? `\n\n${metadataBlock}\n`
      : `\n- STT: ${lesson.stt} · Mã bài: ${lesson.lesson_code} · Tên bài: ${lesson.title}\n`;

    const feedbackRules: string[] = Array.isArray(body.ai_feedback_rules)
      ? body.ai_feedback_rules
          .map((r: unknown) => String(r || '').trim())
          .filter(Boolean)
          .slice(0, 30)
      : [];
    const learnedRulesBlock =
      feedbackRules.length > 0
        ? `\n\n=== BỘ NHỚ KINH NGHIỆM TRÁNH LỖI Y KHOA (TỪ PHẢN BIỆN HỌC VIÊN & ADMIN — BẮT BUỘC TUÂN THỦ) ===\n${feedbackRules
            .map((r, i) => `${i + 1}. ${r}`)
            .join('\n')}\nTUYỆT ĐỐI KHÔNG ĐƯỢC VI PHẠM HOẶC LẶP LẠI CÁC LỖI TRÊN!`
        : '';

    let systemInstruction = `${HMU_EXAM_SYSTEM_INSTRUCTION}${learnedRulesBlock}`;
    let prompt = '';

    if (mode === 'synthesize_sources') {
      systemInstruction = `${effectiveMasterPrompt}

NHIỆM VỤ ĐẶC BIỆT (NOTEBOOKLM MULTI-SOURCE GROUNDING):
- Tổng hợp và biên soạn bài giảng Tab 1 chuẩn Clinical Reasoning BÁM SÁT 100% các nguồn tài liệu người dùng đã nạp (file PDF, ảnh slide/sơ đồ, phụ đề YouTube, văn bản).
- KHÔNG tự ý bỏ sót tiêu chuẩn chẩn đoán, phân độ, liều thuốc hay chống chỉ định quan trọng có trong nguồn. KHÔNG in mã Block. KHÔNG sinh MCQ/Tab 2/Tab 3.`;

      prompt = `Hãy tổng hợp toàn bộ các nguồn tài liệu đính kèm thành 1 bài giảng Tab 1 hoàn chỉnh (đủ 7 phần chuẩn Clinical Reasoning) cho bài học:${metaSection}

${textSourcesBlock ? `=== KHO NGUỒN TÀI LIỆU VĂN BẢN / PHỤ ĐỀ YOUTUBE ===\n${textSourcesBlock}\n=== HẾT NGUỒN VĂN BẢN ===` : 'Các nguồn tài liệu hình ảnh / PDF được đính kèm trực tiếp bên dưới.'}

Chỉ trả về Markdown thuần túy, không bọc trong \`\`\`markdown.`;
    } else if (mode === 'merge_theory') {
      systemInstruction = `${effectiveMasterPrompt}

NHIỆM VỤ ĐẶC BIỆT (CẬP NHẬT & GỘP KIẾN THỨC MỚI):
- Đối chiếu bài lý thuyết hiện có với bản nháp / nguồn kiến thức mới, sau đó GỘP THÔNG MINH thành 1 bài Markdown thống nhất chuẩn Clinical Reasoning 7 phần.
- GIỮ NGUYÊN bảng biểu, sơ đồ Mermaid tốt và hình ảnh hiện có; BỔ SUNG ý mới không gây lặp lại; KHÔNG in mã Block; KHÔNG bọc trong \`\`\`markdown.`;

      prompt = `Hãy cập nhật và gộp kiến thức mới cho bài học:${metaSection}

=== BÀI LÝ THUYẾT HIỆN TẠI ===
${(lesson.theory_markdown || '(Trống)').slice(0, 18000)}
=== HẾT BÀI HIỆN TẠI ===

=== KIẾN THỨC / BẢN NHÁP MỚI CẦN GỘP ===
${mergeDraft.slice(0, 16000)}
${textSourcesBlock ? `\n\n${textSourcesBlock}` : ''}
=== HẾT KIẾN THỨC MỚI ===

Trả về duy nhất bài Markdown hoàn chỉnh sau khi gộp.`;
    } else if (mode === 'theory' || mode === 'deep_theory') {
      systemInstruction = `${effectiveMasterPrompt}

QUY TẮC BẮT BUỘC: Chỉ biên soạn nội dung Tab 1 (không sinh MCQ/Tab 2/Tab 3), dùng đúng STT/Mã bài từ Database, KHÔNG in mã Block, không bọc toàn bài trong \`\`\`markdown.`;

      prompt = `Hãy biên soạn bài giảng Tab 1 CHUYÊN SÂU, ĐẦY ĐỦ 7 PHẦN CHUẨN TƯ DUY LÂM SÀNG (Clinical Reasoning-Based Teaching) cho bài học:${metaSection}

Chỉ trả về Markdown thuần túy, bắt đầu trực tiếp bằng \`# ${lesson.title}\`.`;
    } else if (mode === 'mcq_5') {
      prompt = `Hãy tạo ĐÚNG ${mcqCount} câu hỏi trắc nghiệm MCQ_SINGLE MỚI chuẩn thi Bác sĩ Nội trú Đại học Y Hà Nội cho bài:
- STT: ${lesson.stt} | Mã bài: ${lesson.lesson_code} | Tên bài: ${lesson.title}${focusBlock}${theoryContext}${dedupBlock}

Yêu cầu bắt buộc:
- Trả về DUY NHẤT 1 mảng JSON hợp lệ gồm CHÍNH XÁC ${mcqCount} phần tử \`type: "MCQ_SINGLE"\`.
- Ít nhất 70% câu ở bậc Vận dụng / Phân tích (tình huống lâm sàng ngắn + thông số đơn vị SI/Việt Nam).
- MỖI câu PHẢI có mảng \`options\` gồm ĐÚNG 4 object có \`key\` là "A", "B", "C", "D", \`text\` ngắn gọn trực diện 2–12 từ (≤65 ký tự, độ dài 4 phương án ngang nhau), và \`distractor_analysis\` giải thích từng phương án.
- Phân bố đều \`correct_key\` ở A, B, C, D. Bắt buộc có \`explanation\` và \`reference\`.

Schema JSON bắt buộc:
[
  {
    "lesson_stt": "${lesson.stt}",
    "type": "MCQ_SINGLE",
    "difficulty": "medium",
    "reference": "Giáo trình [Chuyên ngành] – ĐH Y Hà Nội; Hướng dẫn Bộ Y tế / [Guideline quốc tế]",
    "stem": "Tình huống lâm sàng ngắn + câu hỏi trọng tâm...",
    "payload": {
      "options": [
        { "key": "A", "text": "Đáp án ngắn 2–12 từ", "distractor_analysis": "Đúng/Sai: giải thích chi tiết..." },
        { "key": "B", "text": "Đáp án ngắn 2–12 từ", "distractor_analysis": "Đúng/Sai: ..." },
        { "key": "C", "text": "Đáp án ngắn 2–12 từ", "distractor_analysis": "Đúng/Sai: ..." },
        { "key": "D", "text": "Đáp án ngắn 2–12 từ", "distractor_analysis": "Đúng/Sai: ..." }
      ],
      "correct_key": "A",
      "explanation": "Phân tích sâu cơ chế/phác đồ đáp án đúng và loại trừ 3 phương án nhiễu..."
    }
  }
]`;
    } else if (mode === 'tf_1') {
      prompt = `Hãy tạo ĐÚNG ${tfCount} câu hỏi Đúng/Sai 4 ý (\`TRUE_FALSE_GROUP\`) MỚI chuẩn thi Bác sĩ Nội trú Đại học Y Hà Nội cho bài:
- STT: ${lesson.stt} | Mã bài: ${lesson.lesson_code} | Tên bài: ${lesson.title}${focusBlock}${theoryContext}${dedupBlock}

Yêu cầu bắt buộc:
- Trả về DUY NHẤT 1 mảng JSON hợp lệ gồm CHÍNH XÁC ${tfCount} phần tử \`type: "TRUE_FALSE_GROUP"\`.
- Mỗi câu có \`stem\` rõ ràng + mảng \`statements\` gồm ĐÚNG 4 mệnh đề \`a, b, c, d\` ĐỘC LẬP hoàn toàn (mỗi mệnh đề đơn trị rõ ràng Đúng hoặc Sai), mỗi mệnh đề có \`explanation\` riêng, kèm \`summary_explanation\` và \`reference\`.

Schema JSON bắt buộc:
[
  {
    "lesson_stt": "${lesson.stt}",
    "type": "TRUE_FALSE_GROUP",
    "difficulty": "hard",
    "reference": "Giáo trình [Chuyên ngành] – ĐH Y Hà Nội; Hướng dẫn Bộ Y tế / [Guideline quốc tế]",
    "stem": "Đánh giá tính ĐÚNG hoặc SAI cho từng nhận định sau về ...",
    "payload": {
      "statements": [
        { "key": "a", "text": "...", "is_true": true, "explanation": "ĐÚNG. Giải thích cơ chế/bằng chứng..." },
        { "key": "b", "text": "...", "is_true": false, "explanation": "SAI. Chỉ rõ chỗ sai và kiến thức đúng..." },
        { "key": "c", "text": "...", "is_true": true, "explanation": "ĐÚNG. ..." },
        { "key": "d", "text": "...", "is_true": false, "explanation": "SAI. ..." }
      ],
      "summary_explanation": "Tổng hợp các điểm bẫy cốt lõi cần ghi nhớ..."
    }
  }
]`;
    } else if (mode === 'case_1') {
      prompt = `Hãy tạo ĐÚNG ${caseCount} Case Lâm Sàng (\`CLINICAL_CASE\`) MỚI chuẩn thi Bác sĩ Nội trú Đại học Y Hà Nội cho bài:
- STT: ${lesson.stt} | Mã bài: ${lesson.lesson_code} | Tên bài: ${lesson.title}${focusBlock}${theoryContext}${dedupBlock}

Yêu cầu bắt buộc:
- Trả về DUY NHẤT 1 mảng JSON hợp lệ gồm CHÍNH XÁC ${caseCount} phần tử \`type: "CLINICAL_CASE"\`.
- MỖI phần tử BẮT BUỘC có \`stem\` (tiêu đề ca bệnh ngắn gọn), \`payload.patient_summary\`, \`payload.vignette_markdown\` (bệnh án đầy đủ hành chính, bệnh sử, tiền sử, khám thực thể), \`payload.vitals\`, \`payload.labs\`, \`payload.imaging\`, và \`payload.sub_questions\` gồm CHÍNH XÁC 4 câu hỏi con đi tuần tự Bước 1 → Bước 4 (không lộ đáp án câu trước).
- MỖI \`sub_question\` có \`options\` gồm ĐÚNG 4 object (A, B, C, D) ngắn gọn trực diện 2–12 từ (≤65 ký tự), \`correct_key\`, \`explanation\`, và \`reference\`.

Schema JSON bắt buộc:
[
  {
    "lesson_stt": "${lesson.stt}",
    "type": "CLINICAL_CASE",
    "difficulty": "hard",
    "reference": "Giáo trình [Chuyên ngành] – ĐH Y Hà Nội; Hướng dẫn Bộ Y tế / [Guideline quốc tế]",
    "stem": "Tiêu đề ca lâm sàng ngắn gọn (VD: Nam 38 tuổi chấn thương đầu sau tai nạn giao thông)",
    "payload": {
      "patient_summary": "Nam, 38 tuổi · Vào cấp cứu sau tai nạn xe máy 2 giờ",
      "vignette_markdown": "**Bệnh sử:** ...\\n\\n**Tiền sử:** ...\\n\\n**Khám lâm sàng:** ...",
      "vitals": [
        { "label": "Mạch", "value": "58 lần/phút", "abnormal": true },
        { "label": "Huyết áp", "value": "165/95 mmHg", "abnormal": true },
        { "label": "SpO2", "value": "95% (khí phòng)", "abnormal": false },
        { "label": "GCS", "value": "11 điểm (E3V3M5)", "abnormal": true }
      ],
      "labs": [
        { "label": "Hemoglobin", "value": "132 g/L", "abnormal": false },
        { "label": "Đường máu mao mạch", "value": "6,4 mmol/L", "abnormal": false }
      ],
      "imaging": "Mô tả kết quả CĐHA ban đầu hoặc ghi Chưa có CĐHA tại thời điểm tiếp nhận.",
      "sub_questions": [
        {
          "order": 1,
          "stage_label": "Bước 1 · Tiếp cận hội chứng / Chẩn đoán sơ bộ",
          "stem": "Câu hỏi bước 1...",
          "options": [
            { "key": "A", "text": "Đáp án ngắn 2–12 từ", "distractor_analysis": "Đúng/Sai: ..." },
            { "key": "B", "text": "Đáp án ngắn 2–12 từ", "distractor_analysis": "Đúng/Sai: ..." },
            { "key": "C", "text": "Đáp án ngắn 2–12 từ", "distractor_analysis": "Đúng/Sai: ..." },
            { "key": "D", "text": "Đáp án ngắn 2–12 từ", "distractor_analysis": "Đúng/Sai: ..." }
          ],
          "correct_key": "A",
          "explanation": "Phân tích 2 chiều bước 1...",
          "reference": "Nguồn trích dẫn uy tín..."
        }
      ]
    }
  }
]`;
    } else {
      prompt = `Hãy tạo GÓI MẶC ĐỊNH CHUẨN (5-1-1) cho bài học:
- STT: ${lesson.stt} | Mã bài: ${lesson.lesson_code} | Tên bài: ${lesson.title}${focusBlock}${theoryContext}${dedupBlock}

Trả về DUY NHẤT 1 JSON object có đúng 3 mảng:
1. \`mcq_questions\`: CHÍNH XÁC 5 phần tử \`type: "MCQ_SINGLE"\` (mỗi câu có \`stem\`, \`payload.options\` đúng 4 object A/B/C/D ngắn gọn 2–12 từ kèm \`distractor_analysis\`, \`payload.correct_key\`, \`payload.explanation\`, \`reference\`).
2. \`tf_questions\`: CHÍNH XÁC 1 phần tử \`type: "TRUE_FALSE_GROUP"\` (có \`stem\`, \`payload.statements\` đúng 4 mệnh đề a/b/c/d độc lập kèm \`is_true\` và \`explanation\`, \`payload.summary_explanation\`, \`reference\`).
3. \`clinical_cases\`: CHÍNH XÁC 1 phần tử \`type: "CLINICAL_CASE"\` (có \`stem\` tiêu đề ca bệnh, \`payload.patient_summary\`, \`payload.vignette_markdown\`, \`payload.vitals\`, \`payload.labs\`, \`payload.imaging\`, và \`payload.sub_questions\` gồm CHÍNH XÁC 4 câu hỏi con tuần tự Bước 1 → Bước 4, mỗi câu có đúng 4 \`options\` A/B/C/D ngắn gọn 2–12 từ, \`correct_key\`, \`explanation\`, \`reference\`).

Tất cả phần tử đều đặt \`lesson_stt: "${lesson.stt}"\`.`;
    }

    userParts.push({ text: prompt });

    // Attach multimodal PDF / Image inline_data parts for NotebookLM synthesis & merge
    if (mode === 'synthesize_sources' || mode === 'merge_theory') {
      for (const s of sources) {
        if (s.data_url && typeof s.data_url === 'string' && s.data_url.startsWith('data:')) {
          const commaIdx = s.data_url.indexOf(',');
          if (commaIdx > 0) {
            const header = s.data_url.slice(5, commaIdx);
            const mime = header.split(';')[0] || s.mime_type || 'application/octet-stream';
            const base64 = s.data_url.slice(commaIdx + 1);
            if (
              base64.length < 8_000_000 &&
              (mime.startsWith('image/') || mime === 'application/pdf')
            ) {
              userParts.push({
                inline_data: { mime_type: mime, data: base64 },
              });
            }
          }
        }
      }
    }

    const responseSchema = isTheoryMode ? null : getResponseSchemaForMode(mode);

    const wantGrounding = body.use_grounding === true;

    const callGemini = async (targetModel: string, useStructuredSchema: boolean, ground = false) => {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;
      // Grounding cannot be combined with JSON mime type / schema -> plain text, parsed afterwards.
      const generationConfig: Record<string, unknown> = isTheoryMode
        ? { maxOutputTokens: 65536, temperature: 0.35 }
        : ground
          ? { maxOutputTokens: 65536, temperature: 0.4 }
          : {
              responseMimeType: 'application/json',
              maxOutputTokens: 65536,
              temperature: 0.4,
              ...(useStructuredSchema && responseSchema ? { responseSchema } : {}),
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: userParts }],
          generationConfig,
          ...(ground ? { tools: [{ google_search: {} }] } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      return { res, json };
    };

    let lastStatus = 502;
    let lastRawError = 'Không thể kết nối Gemini API.';
    let quotaErrorMsg = '';
    const triedModels = new Set<string>();

    const tryCandidateModels = async (candidates: string[]): Promise<NextResponse | null> => {
      for (const candidate of candidates) {
        if (triedModels.has(candidate)) continue;
        triedModels.add(candidate);

        // Attempt with strict responseSchema first (guarantees 100% valid JSON shape!),
        // and if the model ever returns 400 on schema complexity, immediately retry once without responseSchema.
        const schemaModes: Array<{ schema: boolean; ground: boolean }> = [];
        if (!isTheoryMode && wantGrounding && modelSupportsGoogleSearchGrounding(candidate)) {
          schemaModes.push({ schema: false, ground: true });
        }
        if (!isTheoryMode && responseSchema) {
          schemaModes.push({ schema: true, ground: false }, { schema: false, ground: false });
        } else {
          schemaModes.push({ schema: false, ground: false });
        }

        for (const { schema: useSchema, ground } of schemaModes) {
          try {
            const { res, json } = await callGemini(candidate, useSchema, ground);

            // Grounding is paid-tier / not always allowed: silently fall back to plain JSON mode.
            if (!res.ok && ground) {
              lastStatus = res.status;
              lastRawError = String(json?.error?.message || `Gemini API trả về mã lỗi ${res.status}`);
              if (res.status === 429) {
                if (!quotaErrorMsg) quotaErrorMsg = lastRawError;
                break;
              }
              continue;
            }

            if (!res.ok) {
              lastStatus = res.status;
              lastRawError = String(json?.error?.message || `Gemini API trả về mã lỗi ${res.status}`);

              if (res.status === 429 || /quota|rate.?limit|resource_exhausted/i.test(lastRawError)) {
                if (!quotaErrorMsg) quotaErrorMsg = lastRawError;
              }

              // Hard stop immediately ONLY on invalid/revoked API key
              if (res.status === 401 || res.status === 403 || /api key not valid/i.test(lastRawError)) {
                return NextResponse.json(
                  { error: 'GEMINI_API_KEY không hợp lệ hoặc đã bị thu hồi. Vui lòng kiểm tra lại trong mục Cài đặt.' },
                  { status: res.status }
                );
              }

              // If 400 with responseSchema, retry same model without responseSchema
              if (res.status === 400 && useSchema) {
                continue;
              }

              // Otherwise (429 / 404 / 500 / 503) move to next fallback model
              break;
            }

            const text =
              json?.candidates?.[0]?.content?.parts
                ?.map((p: { text?: string }) => p.text || '')
                .join('\n')
                .trim() || '';

            if (!text) {
              lastStatus = 502;
              lastRawError = 'Gemini không trả về nội dung.';
              continue;
            }

            if (isTheoryMode) {
              const cleaned = text.replace(/^```(?:markdown)?\s*/i, '').replace(/\s*```$/, '').trim();
              return NextResponse.json({ theory_markdown: cleaned, model: candidate });
            }

            // Server-side validation + normalization + answer-key rebalancing BEFORE responding!
            let cleanedJson = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
            if (ground) {
              const s = cleanedJson.indexOf('[');
              const e = cleanedJson.lastIndexOf(']');
              if (s >= 0 && e > s) cleanedJson = cleanedJson.slice(s, e + 1);
            }
            const checked = postProcessAndValidateQuestions(cleanedJson, lesson.stt, mode);
            if (checked.ok) {
              return NextResponse.json({
                raw_json: checked.normalizedJson,
                model: candidate,
                count: checked.count,
              });
            }

            // Validation failed on this attempt -> try next schema mode or fallback model automatically!
            lastStatus = 502;
            lastRawError = checked.error || 'Dữ liệu câu hỏi AI sinh ra chưa đúng cấu trúc chuẩn.';
          } catch (netErr) {
            lastStatus = 502;
            lastRawError = netErr instanceof Error ? netErr.message : 'Lỗi kết nối mạng tới Gemini API.';
            break;
          }
        }
      }
      return null;
    };

    const primaryResult = await tryCandidateModels(tryModels);
    if (primaryResult) return primaryResult;

    // Auto-discover currently active Gemini models from Google's API if static models ever fail/deprecate!
    const discovered = await discoverLiveGeminiModels(apiKey);
    if (discovered.length > 0) {
      const discoveredResult = await tryCandidateModels(discovered.slice(0, 3));
      if (discoveredResult) return discoveredResult;
    }

    const finalRaw = quotaErrorMsg || lastRawError;
    const finalStatus = quotaErrorMsg ? 429 : lastStatus;
    let friendly = finalRaw;
    if (finalStatus === 429 || /quota|rate.?limit|resource_exhausted/i.test(finalRaw)) {
      const retryMatch = finalRaw.match(/retry in\s+([0-9hms.]+)/i);
      const waitHint = retryMatch ? ` (Google hẹn mở lại sau ${retryMatch[1].replace(/\.\d+s$/, 's')})` : '';
      friendly = `GEMINI_API_KEY của bạn đã dùng hết hạn mức miễn phí trong ngày${waitHint}. Hãy đổi sang key từ Gmail khác hoặc bật Billing trên Google AI Studio trong Cài đặt.`;
    } else if (finalStatus === 401 || finalStatus === 403 || /api key not valid/i.test(finalRaw)) {
      friendly = 'GEMINI_API_KEY không hợp lệ hoặc đã bị thu hồi. Vui lòng kiểm tra lại trong mục Cài đặt.';
    }
    return NextResponse.json({ error: friendly }, { status: finalStatus === 429 ? 429 : 502 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Lỗi máy chủ khi gọi Gemini API.' },
      { status: 500 }
    );
  }
}
