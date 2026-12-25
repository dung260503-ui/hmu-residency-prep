import type { Question, UserQuestionProgress } from '@/types';

/**
 * Deterministic 3-tier deduplication helpers for Vietnamese medical exam questions.
 * Works for MCQ_SINGLE, TRUE_FALSE_GROUP, and CLINICAL_CASE without requiring DB schema changes.
 */

export const LESSON_BATCH_ANGLES: readonly string[] = [
  'Cơ chế bệnh sinh, giải phẫu/sinh lý bệnh nền tảng và mối liên hệ triệu chứng',
  'Tiêu chuẩn chẩn đoán, phân độ/giai đoạn và các ngưỡng cắt cận lâm sàng quan trọng',
  'Tiêu chuẩn vàng chẩn đoán xác định so với thăm dò đầu tay/sàng lọc',
  'Chẩn đoán phân biệt và các bẫy lâm sàng dễ nhầm lẫn',
  'Xử trí cấp cứu ban đầu, phác đồ điều trị hàng 1 và hàng 2',
  'Liều thuốc trọng yếu, chống chỉ định tuyệt đối/tương đối và tác dụng không mong muốn (ADR)',
  'Biến chứng nặng, dấu hiệu cảnh báo đỏ (red flags) và tiêu chuẩn nhập viện/mổ cấp cứu',
  'Xử trí trên đối tượng đặc biệt (phụ nữ có thai, trẻ em, người cao tuổi, suy thận/suy gan, bệnh nền)',
  'Tình huống lâm sàng tích hợp diễn giải xét nghiệm/CĐHA và theo dõi đáp ứng điều trị',
] as const;

// Boilerplate Vietnamese clinical stem openings & filler phrases to strip before similarity comparison
const BOILERPLATE_PHRASES: RegExp[] = [
  /\b(bệnh\s+nhân|bn|người\s+bệnh)\b/gi,
  /\b(nam|nữ)\s*(giới)?\b/gi,
  /\b\d+\s*(tuổi|tháng\s+tuổi|ngày\s+tuổi|t)\b/gi,
  /\b(vào\s+viện|nhập\s+viện|đến\s+khám|đi\s+khám)\s*(vì|do|trong\s+tình\s+trạng)?\b/gi,
  /\b(khám\s+lâm\s+sàng|khám\s+thấy|thăm\s+khám\s+ghi\s+nhận|ghi\s+nhận)\b/gi,
  /\b(chẩn\s+đoán|xử\s+trí|điều\s+trị|lựa\s+chọn)\s*(phù\s+hợp|ưu\s+tiên|hàng\s+đầu|đúng|thích\s+hợp)?\s*(nhất)?\b/gi,
  /\b(là\s+gì|nào\s+sau\s+đây|sau\s+đây|đúng\s+nhất|phù\s+hợp\s+nhất|chính\s+xác\s+nhất)\b/gi,
  /\b(chọn\s+câu|chọn\s+đáp\s+án|câu\s+nào|ý\s+nào|nhận\s+định\s+nào|phát\s+biểu\s+nào)\b/gi,
  /\b(ngoại\s+trừ|trừ|đúng\s+hay\s+sai|theo\s+hướng\s+dẫn|theo\s+khuyến\s+cáo)\b/gi,
];

const STOPWORDS = new Set([
  'la', 'cua', 'va', 'cac', 'nhung', 'mot', 'co', 'khong', 'duoc', 'trong', 'voi',
  'cho', 'khi', 'sau', 'truoc', 'tren', 'duoi', 'tai', 'tu', 'den', 'theo', 'bi',
  'do', 'vi', 'nen', 'hay', 'hoac', 'nhu', 've', 'gi', 'nao', 'nay', 'do', 'se',
  'da', 'dang', 'rat', 'nhieu', 'it', 'nhat', 'hon', 'bang', 'kem', 'the', 'hien',
]);

export function normalizeMedicalText(raw: string): string {
  let text = String(raw || '').toLowerCase();
  // Normalize units & numeric spacing so paraphrases match better
  text = text
    .replace(/\b\d+\s*(tuổi|tháng\s+tuổi|ngày\s+tuổi)\b/gi, ' ')
    .replace(/(\d+)\s*(mmhg|mmol\/l|mg\/dl|µmol\/l|umol\/l|g\/l|u\/l|meq\/l|lần\/phút|%|ml|mg|mcg|kg)\b/gi, '$1$2');

  for (const rx of BOILERPLATE_PHRASES) {
    text = text.replace(rx, ' ');
  }

  return text
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

function tokenize(normText: string): string[] {
  if (!normText) return [];
  return normText
    .split(' ')
    .map((t) => stripDiacritics(t))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function toBigrams(tokens: string[]): string[] {
  if (tokens.length < 2) return tokens;
  const out: string[] = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    out.push(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return out;
}

export function jaccardSetSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let inter = 0;
  for (const x of setA) {
    if (setB.has(x)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function diceBigramSimilarity(tokensA: string[], tokensB: string[]): number {
  const biA = toBigrams(tokensA);
  const biB = toBigrams(tokensB);
  if (biA.length === 0 || biB.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const g of biA) counts.set(g, (counts.get(g) || 0) + 1);
  let inter = 0;
  for (const g of biB) {
    const c = counts.get(g) || 0;
    if (c > 0) {
      inter += 1;
      counts.set(g, c - 1);
    }
  }
  return (2 * inter) / (biA.length + biB.length);
}

export function computeTextSimilarity(textA: string, textB: string): number {
  const normA = normalizeMedicalText(textA);
  const normB = normalizeMedicalText(textB);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  const tokA = tokenize(normA);
  const tokB = tokenize(normB);
  if (tokA.length === 0 || tokB.length === 0) return 0;
  return Math.max(diceBigramSimilarity(tokA, tokB), jaccardSetSimilarity(tokA, tokB));
}

interface QuestionFingerprint {
  id: string;
  type: Question['type'];
  normStem: string;
  stemTokens: string[];
  normConcept: string;
  conceptTokens: string[];
  normAnswer: string;
  answerTokens: string[];
  optionTokens: string[];
}

function extractStemForDedup(q: Question): string {
  if (q.type === 'MCQ_SINGLE') return q.stem || '';
  if (q.type === 'TRUE_FALSE_GROUP') {
    const stmts = (q.payload?.statements || []).map((s) => s.text).join(' ');
    return `${q.stem || ''} ${stmts}`;
  }
  const subs = (q.payload?.sub_questions || []).map((sq) => sq.stem).join(' ');
  return `${q.stem || ''} ${q.payload?.patient_summary || ''} ${subs}`;
}

function extractCorrectAnswerText(q: Question): string {
  if (q.type === 'MCQ_SINGLE') {
    const opt = (q.payload?.options || []).find((o) => o.key === q.payload?.correct_key);
    return opt?.text || '';
  }
  if (q.type === 'TRUE_FALSE_GROUP') {
    return (q.payload?.statements || [])
      .filter((s) => s.is_true)
      .map((s) => s.text)
      .join(' ');
  }
  return (q.payload?.sub_questions || [])
    .map((sq) => (sq.options || []).find((o) => o.key === sq.correct_key)?.text || '')
    .join(' ');
}

function extractOptionsText(q: Question): string {
  if (q.type === 'MCQ_SINGLE') {
    return (q.payload?.options || []).map((o) => o.text).join(' ');
  }
  if (q.type === 'TRUE_FALSE_GROUP') {
    return (q.payload?.statements || []).map((s) => s.text).join(' ');
  }
  return '';
}

function buildFingerprint(q: Question): QuestionFingerprint {
  const normStem = normalizeMedicalText(extractStemForDedup(q));
  const normConcept = normalizeMedicalText(q.tested_concept || '');
  const normAnswer = normalizeMedicalText(extractCorrectAnswerText(q));
  const normOptions = normalizeMedicalText(extractOptionsText(q));
  return {
    id: q.id,
    type: q.type,
    normStem,
    stemTokens: tokenize(normStem),
    normConcept,
    conceptTokens: tokenize(normConcept),
    normAnswer,
    answerTokens: tokenize(normAnswer),
    optionTokens: tokenize(normOptions),
  };
}

export const DEDUP_THRESHOLDS = {
  STEM_CONTAINMENT: 0.88,
  STEM_SIMILARITY: 0.78,
  CONCEPT_SIMILARITY: 0.88,
  CONCEPT_WITH_ANSWER_MIN: 0.70,
  ANSWER_OVERLAP: 0.85,
  ANSWER_WITH_STEM_MIN: 0.65,
  ANSWER_WITH_OPTIONS_MIN: 0.85,
} as const;

export function isDuplicateFingerprint(a: QuestionFingerprint, b: QuestionFingerprint): boolean {
  // Rule 1: Exact normalized stem match or very high substring containment (>= 0.88)
  if (a.normStem && b.normStem) {
    if (a.normStem === b.normStem) return true;
    const shorter = a.normStem.length <= b.normStem.length ? a.normStem : b.normStem;
    const longer = a.normStem.length > b.normStem.length ? a.normStem : b.normStem;
    if (
      shorter.length >= 28 &&
      longer.includes(shorter) &&
      shorter.length / longer.length >= DEDUP_THRESHOLDS.STEM_CONTAINMENT
    ) {
      return true;
    }
  }

  // Rule 2: Normalized stem bigram Dice / token Jaccard >= 0.78
  const stemSim = Math.max(
    diceBigramSimilarity(a.stemTokens, b.stemTokens),
    jaccardSetSimilarity(a.stemTokens, b.stemTokens)
  );
  if (stemSim >= DEDUP_THRESHOLDS.STEM_SIMILARITY) return true;

  // Compute answer overlap once for Rules 3 & 4
  let ansOverlap = 0;
  if (a.normAnswer && b.normAnswer) {
    const ansExact = a.normAnswer === b.normAnswer && a.normAnswer.length >= 4;
    ansOverlap = ansExact
      ? 1
      : Math.max(
          diceBigramSimilarity(a.answerTokens, b.answerTokens),
          jaccardSetSimilarity(a.answerTokens, b.answerTokens)
        );
  }

  // Rule 3: tested_concept >= 0.88 AND target answer overlap >= 0.70
  // (Allows multiple questions about the same medical concept from different angles!)
  if (a.conceptTokens.length >= 2 && b.conceptTokens.length >= 2 && ansOverlap >= DEDUP_THRESHOLDS.CONCEPT_WITH_ANSWER_MIN) {
    const conceptSim = Math.max(
      diceBigramSimilarity(a.conceptTokens, b.conceptTokens),
      jaccardSetSimilarity(a.conceptTokens, b.conceptTokens)
    );
    if (conceptSim >= DEDUP_THRESHOLDS.CONCEPT_SIMILARITY) return true;
  }

  // Rule 4: Same target answer (>= 0.85) AND (stem >= 0.65 OR options overlap >= 0.85)
  if (ansOverlap >= DEDUP_THRESHOLDS.ANSWER_OVERLAP) {
    if (stemSim >= DEDUP_THRESHOLDS.ANSWER_WITH_STEM_MIN) return true;
    const optSim = jaccardSetSimilarity(a.optionTokens, b.optionTokens);
    if (optSim >= DEDUP_THRESHOLDS.ANSWER_WITH_OPTIONS_MIN) return true;
  }

  return false;
}

export function isDuplicateQuestion(candidate: Question, existing: Question): boolean {
  return isDuplicateFingerprint(buildFingerprint(candidate), buildFingerprint(existing));
}

function shortenWords(text: string, maxWords: number): string {
  const words = String(text || '').trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return `${words.slice(0, maxWords).join(' ')}…`;
}

/**
 * Builds a compact 1-line-per-question blacklist (~10-15 words/line) for AI prompts.
 * Prioritizes the most recent `maxItems` questions (default 80) so AI is not choked by long blacklists.
 */
export function buildCompressedBlacklist(questions: Question[], maxItems = 80): string[] {
  if (!Array.isArray(questions) || questions.length === 0) return [];
  const seen = new Set<string>();
  const lines: string[] = [];

  for (let i = questions.length - 1; i >= 0; i--) {
    const q = questions[i];
    const coreStem = shortenWords(q.stem, 10);
    const ans = shortenWords(extractCorrectAnswerText(q), 5);
    const concept = q.tested_concept ? shortenWords(q.tested_concept, 8) : '';
    const parts = [coreStem];
    if (ans) parts.push(`ĐA: ${ans}`);
    if (concept) parts.push(`Ý: ${concept}`);
    const line = parts.join(' | ');
    const key = stripDiacritics(line.toLowerCase());
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(line);
    if (lines.length >= maxItems) break;
  }

  return lines.reverse();
}

export interface DedupFilterResult {
  accepted: Question[];
  rejected: Question[];
  rejectedHints: string[];
}

/**
 * Filters candidate questions deterministically against both existing lesson questions
 * and previously accepted candidates within the same generation run.
 */
export function filterDuplicateCandidates(
  candidates: Question[],
  existing: Question[]
): DedupFilterResult {
  const poolFps: QuestionFingerprint[] = existing.map(buildFingerprint);
  const accepted: Question[] = [];
  const rejected: Question[] = [];
  const rejectedHints: string[] = [];

  for (const cand of candidates) {
    const fp = buildFingerprint(cand);
    const dup = poolFps.some((other) => isDuplicateFingerprint(fp, other));
    if (dup) {
      rejected.push(cand);
      const hint = cand.tested_concept?.trim() || shortenWords(cand.stem, 10);
      if (hint) rejectedHints.push(hint);
    } else {
      accepted.push(cand);
      poolFps.push(fp);
    }
  }

  return { accepted, rejected, rejectedHints };
}

/**
 * Detects duplicate groups inside a lesson's question list and returns ONLY redundant IDs.
 * Keeps 1 original per group (prefers question with progress/bookmark, then earliest created_at).
 * Never mutates or deletes anything — only returns suggested IDs to pre-check in Bulk Select UI.
 */
export function findDuplicateQuestionIds(
  questions: Question[],
  progress: Record<string, UserQuestionProgress> = {}
): string[] {
  if (questions.length < 2) return [];

  // Score priority: higher = more valuable to KEEP as original
  const keepPriority = (q: Question, idx: number): number => {
    const p = progress[q.id];
    const attemptsScore = (p?.attempts || 0) * 1000;
    const bookmarkScore = p?.is_bookmarked ? 5000 : 0;
    // Earlier created_at / earlier index gets slight tie-break preference
    const createdMs = q.created_at ? new Date(q.created_at).getTime() : 0;
    const ageBonus = createdMs > 0 ? Math.max(0, 100 - Math.floor(createdMs / 1e11)) : Math.max(0, 100 - idx * 0.01);
    return bookmarkScore + attemptsScore + ageBonus;
  };

  const indexed = questions.map((q, idx) => ({
    q,
    idx,
    fp: buildFingerprint(q),
    priority: keepPriority(q, idx),
  }));

  // Sort descending by keep priority so the best original is always seen first
  indexed.sort((a, b) => b.priority - a.priority || a.idx - b.idx);

  const kept: QuestionFingerprint[] = [];
  const duplicateIds: string[] = [];

  for (const item of indexed) {
    const isDup = kept.some((k) => isDuplicateFingerprint(item.fp, k));
    if (isDup) {
      duplicateIds.push(item.q.id);
    } else {
      kept.push(item.fp);
    }
  }

  return duplicateIds;
}
