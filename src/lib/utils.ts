import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type {
  ClinicalCaseQuestion,
  McqQuestion,
  Question,
  TrueFalseQuestion,
} from '@/types';
import { SEED_LESSONS_META } from '@/data/seed_lessons';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function normalizeVietnamese(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getDaysUntil(
  dateStr: string,
  nowMs?: number | null
): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
} {
  if (nowMs == null) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false };
  }
  const target = new Date(`${dateStr}T07:00:00+07:00`).getTime();
  const diff = target - nowMs;
  if (Number.isNaN(target) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, isPast: false };
}

export function generateId(prefix = 'q'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const out = [...items];
  let s = hashSeed(seedStr) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface ShuffledOptionView<T extends { key: 'A' | 'B' | 'C' | 'D' }> {
  displayKey: 'A' | 'B' | 'C' | 'D';
  originalKey: 'A' | 'B' | 'C' | 'D';
  option: T;
}

export function buildShuffledOptions<T extends { key: 'A' | 'B' | 'C' | 'D' }>(
  options: T[],
  enabled: boolean,
  seedStr: string
): ShuffledOptionView<T>[] {
  const keys: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  const ordered = enabled ? seededShuffle(options, seedStr) : options;
  return ordered.map((opt, idx) => ({
    displayKey: keys[idx] || opt.key,
    originalKey: opt.key,
    option: opt,
  }));
}

const VALID_STTS = new Set(SEED_LESSONS_META.map((l) => l.stt));
const CODE_TO_STT = new Map(SEED_LESSONS_META.map((l) => [l.lesson_code.toUpperCase(), l.stt]));

export function resolveLessonStt(input?: string, allowFallbackRaw = false): string | null {
  if (!input) return null;
  const trimmed = String(input).trim();
  if (!trimmed) return null;
  if (VALID_STTS.has(trimmed)) return trimmed;
  const padded = trimmed.padStart(3, '0');
  if (VALID_STTS.has(padded)) return padded;
  const byCode = CODE_TO_STT.get(trimmed.toUpperCase());
  if (byCode) return byCode;
  if (allowFallbackRaw) return trimmed;
  return null;
}

export interface JsonValidationResult {
  valid: boolean;
  questions: Question[];
  errors: string[];
  warnings: string[];
}

const OPTION_KEYS: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];

function stripLetterPrefix(text: string): string {
  return text.replace(/^[A-Da-d][\.\)\:\-]\s+/, '').trim();
}

function resolveCorrectKey(payload: Record<string, unknown>): 'A' | 'B' | 'C' | 'D' | null {
  if (typeof payload.correct_index === 'number' && payload.correct_index >= 0 && payload.correct_index <= 3) {
    return OPTION_KEYS[payload.correct_index];
  }
  const rawVal = payload.correct_key ?? payload.correct_answer ?? payload.correct ?? payload.answer ?? '';
  if (typeof rawVal === 'number' && rawVal >= 0 && rawVal <= 3) {
    return OPTION_KEYS[rawVal];
  }
  const raw = String(rawVal).trim().toUpperCase();
  if (raw === '0' || raw === '1' || raw === '2' || raw === '3') {
    return OPTION_KEYS[Number(raw)];
  }
  if (OPTION_KEYS.includes(raw as 'A' | 'B' | 'C' | 'D')) {
    return raw as 'A' | 'B' | 'C' | 'D';
  }
  // Handle strings like "A. Gãy thân xương cánh tay" or "Đáp án B"
  const leadingLetter = raw.match(/^(?:ĐÁP ÁN\s+|PHƯƠNG ÁN\s+)?([A-D])(?:[\.\)\:\-\s]|$)/);
  if (leadingLetter && OPTION_KEYS.includes(leadingLetter[1] as 'A' | 'B' | 'C' | 'D')) {
    return leadingLetter[1] as 'A' | 'B' | 'C' | 'D';
  }
  return null;
}

function normalizeFourOptions(
  rawOptions: unknown
): Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string; distractor_analysis: string }> | null {
  let list: unknown[] = [];

  if (Array.isArray(rawOptions)) {
    list = rawOptions;
  } else if (rawOptions && typeof rawOptions === 'object') {
    // Handle object maps like { A: "...", B: "...", C: "...", D: "..." } or { a: { text: "..." }, ... }
    const rec = rawOptions as Record<string, unknown>;
    const extracted = OPTION_KEYS.map((k) => {
      const val = rec[k] ?? rec[k.toLowerCase()];
      if (val === undefined) return undefined;
      if (typeof val === 'string') return { key: k, text: val, distractor_analysis: '' };
      if (val && typeof val === 'object') return { key: k, ...(val as Record<string, unknown>) };
      return undefined;
    }).filter((x) => x !== undefined);
    list = extracted;
  }

  if (list.length < 4) return null;
  const sliced = list.slice(0, 4);

  const normalized = sliced.map((opt, oIdx) => {
    if (typeof opt === 'string') {
      return { key: OPTION_KEYS[oIdx], text: stripLetterPrefix(opt), distractor_analysis: '' };
    }
    const o = (opt && typeof opt === 'object' ? opt : {}) as Record<string, unknown>;
    const rawKey = String(o.key || o.label || o.id || '').trim().toUpperCase();
    const key = (OPTION_KEYS.includes(rawKey as 'A' | 'B' | 'C' | 'D')
      ? rawKey
      : OPTION_KEYS[oIdx]) as 'A' | 'B' | 'C' | 'D';
    const rawText = String(o.text ?? o.content ?? o.option ?? o.value ?? '').trim();
    const distractor = String(
      o.distractor_analysis ?? o.analysis ?? o.rationale ?? o.explanation ?? ''
    ).trim();
    return {
      key,
      text: stripLetterPrefix(rawText),
      distractor_analysis: distractor,
    };
  });

  if (normalized.some((o) => !o.text)) return null;
  return normalized;
}

function coerceBoolean(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  const s = String(val ?? '').trim().toLowerCase();
  if (['true', 'đúng', 'dung', 't', '1', 'yes', 'y'].includes(s)) return true;
  return false;
}

function normalizeTfStatements(
  rawStatements: unknown
): Array<{ key: 'a' | 'b' | 'c' | 'd'; text: string; is_true: boolean; explanation: string }> | null {
  const tfKeys: Array<'a' | 'b' | 'c' | 'd'> = ['a', 'b', 'c', 'd'];
  let list: unknown[] = [];

  if (Array.isArray(rawStatements)) {
    list = rawStatements;
  } else if (rawStatements && typeof rawStatements === 'object') {
    const rec = rawStatements as Record<string, unknown>;
    list = tfKeys
      .map((k) => {
        const val = rec[k] ?? rec[k.toUpperCase()];
        if (val === undefined) return undefined;
        if (typeof val === 'string') return { key: k, text: val, is_true: false, explanation: '' };
        if (val && typeof val === 'object') return { key: k, ...(val as Record<string, unknown>) };
        return undefined;
      })
      .filter((x) => x !== undefined);
  }

  if (list.length < 2 || list.length > 6) return null;
  const out = list.slice(0, 4).map((st, sIdx) => {
    const s = (st && typeof st === 'object' ? st : {}) as Record<string, unknown>;
    const rawKey = String(s.key || s.label || s.id || '').trim().toLowerCase();
    const key = (tfKeys.includes(rawKey as 'a' | 'b' | 'c' | 'd')
      ? rawKey
      : tfKeys[sIdx]) as 'a' | 'b' | 'c' | 'd';
    const rawText = String(s.text ?? s.statement ?? s.content ?? '').trim();
    return {
      key,
      text: rawText.replace(/^[a-dA-D][\.\)\:\-]\s+/, '').trim(),
      is_true: coerceBoolean(s.is_true ?? s.correct ?? s.answer ?? s.isTrue),
      explanation: String(s.explanation ?? s.rationale ?? '').trim(),
    };
  });

  if (out.some((s) => !s.text)) return null;
  return out;
}

function safeParseJsonLoose(rawJson: string): unknown {
  const trimmed = rawJson
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Try extracting the outermost JSON array or object
    const firstBracket = trimmed.indexOf('[');
    const firstBrace = trimmed.indexOf('{');
    let start = -1;
    let end = -1;
    if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
      start = firstBracket;
      end = trimmed.lastIndexOf(']');
    } else if (firstBrace !== -1) {
      start = firstBrace;
      end = trimmed.lastIndexOf('}');
    }
    if (start !== -1 && end > start) {
      const candidate = trimmed.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(candidate);
    }
    throw new Error('Không thể phân tích cú pháp JSON.');
  }
}

/**
 * Hỗ trợ chuẩn hóa đồng thời:
 * 1) Mảng phẳng `[ { type: "MCQ_SINGLE" | "TRUE_FALSE_GROUP" | "CLINICAL_CASE", ... } ]` hoặc `{ questions / items: [...] }`
 * 2) Object phân nhóm Mẫu B / Structured Output: `{ mcq_questions / mcq_single, tf_questions / true_false_group, clinical_cases / cases }`
 * 3) Single root question object `{ type: "CLINICAL_CASE", ... }`
 */
function normalizeIncomingList(parsed: unknown, fallbackLessonStt?: string): Array<Record<string, unknown>> | null {
  if (Array.isArray(parsed)) {
    return parsed as Array<Record<string, unknown>>;
  }
  if (!parsed || typeof parsed !== 'object') return null;

  const obj = parsed as Record<string, unknown>;
  if (Array.isArray(obj.questions)) {
    return obj.questions as Array<Record<string, unknown>>;
  }
  if (Array.isArray(obj.items)) {
    return obj.items as Array<Record<string, unknown>>;
  }
  if (Array.isArray(obj.data)) {
    return obj.data as Array<Record<string, unknown>>;
  }

  // Single question object at root (e.g. when AI returns a single Clinical Case object instead of [object])
  if (
    typeof obj.type === 'string' ||
    typeof obj.vignette_markdown === 'string' ||
    typeof obj.scenario === 'string' ||
    Array.isArray(obj.sub_questions) ||
    Array.isArray(obj.statements) ||
    Array.isArray(obj.options)
  ) {
    return [obj];
  }

  // Grouped schema (Mẫu B & Gemini Structured Output bundle)
  const mcqBucket = (Array.isArray(obj.mcq_questions)
    ? obj.mcq_questions
    : Array.isArray(obj.mcq_single)
      ? obj.mcq_single
      : Array.isArray(obj.mcqs)
        ? obj.mcqs
        : null) as unknown[] | null;

  const tfBucket = (Array.isArray(obj.tf_questions)
    ? obj.tf_questions
    : Array.isArray(obj.true_false_group)
      ? obj.true_false_group
      : Array.isArray(obj.true_false)
        ? obj.true_false
        : null) as unknown[] | null;

  const caseBucket = (Array.isArray(obj.clinical_cases)
    ? obj.clinical_cases
    : Array.isArray(obj.cases)
      ? obj.cases
      : null) as unknown[] | null;

  if (!mcqBucket && !tfBucket && !caseBucket) return null;

  const sharedStt =
    (typeof obj.lesson_stt === 'string' && obj.lesson_stt) ||
    (typeof obj.lesson_code === 'string' && obj.lesson_code) ||
    fallbackLessonStt;

  const out: Array<Record<string, unknown>> = [];

  if (mcqBucket) {
    for (const item of mcqBucket) {
      if (item && typeof item === 'object') {
        const m = item as Record<string, unknown>;
        out.push({
          ...m,
          lesson_stt: m.lesson_stt || m.lesson_code || sharedStt,
          type: 'MCQ_SINGLE',
        });
      }
    }
  }

  if (tfBucket) {
    for (const item of tfBucket) {
      if (item && typeof item === 'object') {
        const tf = item as Record<string, unknown>;
        out.push({
          ...tf,
          lesson_stt: tf.lesson_stt || tf.lesson_code || sharedStt,
          type: 'TRUE_FALSE_GROUP',
        });
      }
    }
  }

  if (caseBucket) {
    for (const item of caseBucket) {
      if (item && typeof item === 'object') {
        const cc = item as Record<string, unknown>;
        // If already wrapped in payload, keep it and just stamp type & lesson_stt
        if (cc.payload && typeof cc.payload === 'object') {
          out.push({
            ...cc,
            lesson_stt: cc.lesson_stt || cc.lesson_code || sharedStt,
            type: 'CLINICAL_CASE',
          });
          continue;
        }
        const scenario = String(
          cc.scenario || cc.vignette_markdown || cc.vignette || cc.clinical_scenario || cc.case_description || ''
        ).trim();
        const rawQs = Array.isArray(cc.sub_questions)
          ? cc.sub_questions
          : Array.isArray(cc.questions)
            ? cc.questions
            : [];
        out.push({
          id: cc.id,
          lesson_stt: cc.lesson_stt || cc.lesson_code || sharedStt,
          type: 'CLINICAL_CASE',
          stem: String(
            cc.stem ||
              cc.title ||
              cc.case_title ||
              cc.patient_summary ||
              `Ca lâm sàng: ${scenario.slice(0, 90)}${scenario.length > 90 ? '...' : ''}`
          ),
          reference: cc.reference || cc.source_citation || '',
          difficulty: cc.difficulty || 'hard',
          payload: {
            patient_summary: String(cc.patient_summary || scenario.split('\n')[0] || '').slice(0, 220),
            vignette_markdown: scenario,
            vitals: cc.vitals,
            labs: cc.labs,
            imaging: cc.imaging,
            image_url: cc.image_url,
            sub_questions: rawQs,
          },
        });
      }
    }
  }

  return out;
}

export function validateBulkQuestionsJson(
  rawJson: string,
  fallbackLessonStt?: string
): JsonValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const questions: Question[] = [];

  if (!rawJson.trim()) {
    return { valid: false, questions: [], errors: ['Chưa có dữ liệu JSON để kiểm tra.'], warnings: [] };
  }

  let parsed: unknown;
  try {
    parsed = safeParseJsonLoose(rawJson);
  } catch (err) {
    return {
      valid: false,
      questions: [],
      errors: [`Lỗi cú pháp JSON: ${err instanceof Error ? err.message : String(err)}`],
      warnings: [],
    };
  }

  const list = normalizeIncomingList(parsed, fallbackLessonStt);

  if (!list) {
    return {
      valid: false,
      questions: [],
      errors: [
        'JSON phải là mảng câu hỏi `[...]`, object `{ "questions": [...] }`, hoặc định dạng Mẫu B `{ "lesson_code", "mcq_single", "true_false_group", "clinical_cases" }`.',
      ],
      warnings: [],
    };
  }

  if (list.length === 0) {
    return { valid: false, questions: [], errors: ['Mảng câu hỏi đang trống.'], warnings: [] };
  }

  list.forEach((item, idx) => {
    const label = `Câu #${idx + 1}`;
    if (!item || typeof item !== 'object') {
      errors.push(`${label}: Phải là một JSON object.`);
      return;
    }
    const obj = item as Record<string, unknown>;
    const rawStt = (obj.lesson_stt || obj.stt || obj.lesson_code || fallbackLessonStt) as string | undefined;
    const lesson_stt =
      resolveLessonStt(rawStt, false) ||
      (fallbackLessonStt ? resolveLessonStt(fallbackLessonStt, true) : null);
    if (!lesson_stt) {
      errors.push(
        `${label}: Không xác định được bài học hợp lệ (cần \`lesson_stt\` từ "001"–"321" hoặc \`lesson_code\` như "M01.01", hoặc chọn bài mặc định phía trên).`
      );
      return;
    }

    const payloadObj =
      obj.payload && typeof obj.payload === 'object' ? (obj.payload as Record<string, unknown>) : obj;

    // Infer type automatically if AI slightly altered or omitted type string
    let type = String(obj.type || '').trim().toUpperCase();
    if (!['MCQ_SINGLE', 'TRUE_FALSE_GROUP', 'CLINICAL_CASE'].includes(type)) {
      if (
        Array.isArray(payloadObj.sub_questions) ||
        Array.isArray(payloadObj.questions) ||
        typeof payloadObj.vignette_markdown === 'string' ||
        typeof payloadObj.scenario === 'string'
      ) {
        type = 'CLINICAL_CASE';
      } else if (Array.isArray(payloadObj.statements) || (payloadObj.statements && typeof payloadObj.statements === 'object')) {
        type = 'TRUE_FALSE_GROUP';
      } else if (payloadObj.options) {
        type = 'MCQ_SINGLE';
      }
    }

    const rawVignetteForTitle = String(
      payloadObj.vignette_markdown || payloadObj.vignette || payloadObj.scenario || payloadObj.clinical_scenario || ''
    ).trim();

    let stem = String(
      obj.stem ||
        obj.question ||
        obj.title ||
        obj.case_title ||
        payloadObj.stem ||
        payloadObj.question ||
        payloadObj.title ||
        ''
    ).trim();

    if (!stem && type === 'CLINICAL_CASE') {
      const summary = String(payloadObj.patient_summary || '').trim();
      stem = summary || (rawVignetteForTitle ? `Ca lâm sàng: ${rawVignetteForTitle.slice(0, 95)}...` : '');
    }

    if (!stem) {
      errors.push(`${label}: Thiếu nội dung câu hỏi (\`stem\` hoặc \`question\`).`);
      return;
    }

    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateId('imp');
    const rawReference = String(
      obj.reference || payloadObj.reference || obj.source_citation || payloadObj.source_citation || ''
    ).trim();
    const difficulty =
      obj.difficulty === 'easy' || obj.difficulty === 'hard' || obj.difficulty === 'medium'
        ? obj.difficulty
        : 'medium';

    if (type === 'MCQ_SINGLE') {
      const options = normalizeFourOptions(payloadObj.options ?? obj.options);
      if (!options) {
        errors.push(`${label} (MCQ_SINGLE): Cần đúng 4 đáp án A, B, C, D trong \`options\`.`);
        return;
      }
      const correctKey = resolveCorrectKey(payloadObj) || resolveCorrectKey(obj);
      if (!correctKey) {
        errors.push(`${label} (MCQ_SINGLE): \`correct_key\` phải là "A"–"D" hoặc \`correct_index\` từ 0–3.`);
        return;
      }
      const explanation = String(payloadObj.explanation || obj.explanation || '').trim();
      if (!explanation) {
        warnings.push(`${label}: Chưa có lời giải chi tiết (\`explanation\`).`);
      }

      const rawTestedConcept = String(obj.tested_concept || payloadObj.tested_concept || '').trim() || undefined;
      const rawSectionRef = String(obj.section_ref || payloadObj.section_ref || '').trim() || undefined;

      const q: McqQuestion = {
        id,
        lesson_stt,
        type: 'MCQ_SINGLE',
        stem,
        reference: rawReference,
        source_citation: rawReference,
        difficulty,
        ...(rawTestedConcept ? { tested_concept: rawTestedConcept } : {}),
        ...(rawSectionRef ? { section_ref: rawSectionRef } : {}),
        payload: {
          options,
          correct_key: correctKey,
          explanation: explanation || 'Chưa cập nhật giải thích chi tiết.',
        },
      };
      questions.push(q);
    } else if (type === 'TRUE_FALSE_GROUP') {
      const statements = normalizeTfStatements(payloadObj.statements ?? obj.statements);
      if (!statements) {
        errors.push(`${label} (TRUE_FALSE_GROUP): Cần 4 mệnh đề a, b, c, d trong \`statements\`.`);
        return;
      }
      const rawTestedConcept = String(obj.tested_concept || payloadObj.tested_concept || '').trim() || undefined;
      const rawSectionRef = String(obj.section_ref || payloadObj.section_ref || '').trim() || undefined;

      const q: TrueFalseQuestion = {
        id,
        lesson_stt,
        type: 'TRUE_FALSE_GROUP',
        stem,
        reference: rawReference,
        source_citation: rawReference,
        difficulty,
        ...(rawTestedConcept ? { tested_concept: rawTestedConcept } : {}),
        ...(rawSectionRef ? { section_ref: rawSectionRef } : {}),
        payload: {
          statements,
          summary_explanation: String(
            payloadObj.summary_explanation || payloadObj.explanation || obj.summary_explanation || ''
          ).trim(),
        },
      };
      questions.push(q);
    } else if (type === 'CLINICAL_CASE') {
      const vignette = String(
        payloadObj.vignette_markdown ||
          payloadObj.vignette ||
          payloadObj.scenario ||
          payloadObj.clinical_scenario ||
          payloadObj.case_description ||
          payloadObj.patient_summary ||
          stem
      ).trim();
      const rawSubs = Array.isArray(payloadObj.sub_questions)
        ? payloadObj.sub_questions
        : Array.isArray(payloadObj.questions)
          ? payloadObj.questions
          : Array.isArray(obj.sub_questions)
            ? obj.sub_questions
            : Array.isArray(obj.questions)
              ? obj.questions
              : [];
      if (!vignette) {
        errors.push(`${label} (CLINICAL_CASE): Thiếu nội dung bệnh án (\`vignette_markdown\` hoặc \`scenario\`).`);
        return;
      }
      if (rawSubs.length === 0) {
        errors.push(`${label} (CLINICAL_CASE): Cần ít nhất 1 câu hỏi con trong \`sub_questions\` hoặc \`questions\`.`);
        return;
      }
      const subQuestions = [];
      let subFailed = false;
      for (let sIdx = 0; sIdx < rawSubs.length; sIdx++) {
        const sq = (rawSubs[sIdx] && typeof rawSubs[sIdx] === 'object'
          ? rawSubs[sIdx]
          : {}) as Record<string, unknown>;
        const sqStem = String(sq.stem || sq.question || sq.prompt || '').trim();
        const sqOpts = normalizeFourOptions(sq.options);
        const sqCorrect = resolveCorrectKey(sq);
        if (!sqStem || !sqOpts || !sqCorrect) {
          errors.push(
            `${label} (CLINICAL_CASE) - Câu con #${sIdx + 1}: Thiếu nội dung câu hỏi, 4 \`options\`, hoặc \`correct_key\`/\`correct_index\`.`
          );
          subFailed = true;
          break;
        }
        const subRef = String(sq.reference || sq.source_citation || '').trim();
        subQuestions.push({
          id: typeof sq.id === 'string' && sq.id.trim() ? sq.id.trim() : `${id}-sub-${sIdx + 1}`,
          order: sIdx + 1,
          stage_label: String(sq.stage_label || `Bước ${sIdx + 1}`),
          stem: sqStem,
          options: sqOpts,
          correct_key: sqCorrect,
          explanation: String(sq.explanation || '').trim() || 'Chưa cập nhật giải thích.',
          ...(subRef ? { reference: subRef } : {}),
        });
      }
      if (subFailed) return;

      const caseRef = rawReference || subQuestions.find((sq) => sq.reference)?.reference || '';

      const q: ClinicalCaseQuestion = {
        id,
        lesson_stt,
        type: 'CLINICAL_CASE',
        stem,
        reference: caseRef,
        source_citation: caseRef,
        difficulty,
        payload: {
          patient_summary: String(payloadObj.patient_summary || '').trim() || stem,
          vignette_markdown: vignette,
          vitals: Array.isArray(payloadObj.vitals) ? payloadObj.vitals : undefined,
          labs: Array.isArray(payloadObj.labs) ? payloadObj.labs : undefined,
          imaging: typeof payloadObj.imaging === 'string' ? payloadObj.imaging : undefined,
          image_url: typeof payloadObj.image_url === 'string' ? payloadObj.image_url : undefined,
          sub_questions: subQuestions,
        },
      };
      questions.push(q);
    } else {
      errors.push(`${label}: \`type\` phải là "MCQ_SINGLE", "TRUE_FALSE_GROUP" hoặc "CLINICAL_CASE".`);
    }
  });

  return {
    valid: errors.length === 0 && questions.length > 0,
    questions,
    errors,
    warnings,
  };
}
