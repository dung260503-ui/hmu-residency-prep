import type { AnkiRating, UserQuestionProgress } from '@/types';

/**
 * Quy tắc lõi chuẩn Anki + Nội trú HMU:
 * 1) Đúng NGAY LẦN ĐẦU TIÊN (attempts === 0 && isCorrect === true):
 *    -> KHÔNG đẩy vào mục ôn lại (needs_review = false).
 * 2) Làm SAI ở bất kỳ dạng nào (MCQ, Đúng/Sai, hoặc câu con nằm trong Case lâm sàng):
 *    -> Tự động thêm vào mục Ôn Anki (needs_review = true, consecutive_correct = 0, leitner_box = 1).
 * 3) Khi ôn trong chế độ Anki 4 nút (Quên / Khó / Tốt / Dễ):
 *    -> Tính lịch ôn tiếp theo kiểu FSRS/SM-2 đơn giản hóa, gỡ khỏi hàng đợi khi đạt thành thạo.
 */
export function calculateNextProgress(
  existing: UserQuestionProgress | undefined,
  questionId: string,
  lessonStt: string,
  isCorrect: boolean
): UserQuestionProgress {
  const now = new Date();
  const base: UserQuestionProgress = existing ?? {
    question_id: questionId,
    lesson_stt: lessonStt,
    attempts: 0,
    correct_count: 0,
    wrong_count: 0,
    consecutive_correct: 0,
    leitner_box: 1,
    ease_factor: 2.5,
    interval_days: 1,
    next_review_at: null,
    last_answered_at: null,
    last_is_correct: null,
    is_bookmarked: false,
    needs_review: false,
  };

  const attempts = base.attempts + 1;
  const correct_count = base.correct_count + (isCorrect ? 1 : 0);
  const wrong_count = base.wrong_count + (isCorrect ? 0 : 1);

  if (!isCorrect) {
    const ease_factor = Math.max(1.3, Number((base.ease_factor - 0.2).toFixed(2)));
    const nextReview = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000);
    return {
      ...base,
      lesson_stt: lessonStt,
      attempts,
      correct_count,
      wrong_count,
      consecutive_correct: 0,
      leitner_box: 1,
      ease_factor,
      interval_days: 1,
      next_review_at: nextReview.toISOString(),
      last_answered_at: now.toISOString(),
      last_is_correct: false,
      needs_review: true,
    };
  }

  // Đúng ngay từ lần đầu tiên -> KHÔNG thêm vào mục ôn lại
  if (!base.needs_review) {
    return {
      ...base,
      lesson_stt: lessonStt,
      attempts,
      correct_count,
      wrong_count,
      consecutive_correct: base.consecutive_correct + 1,
      leitner_box: 4,
      ease_factor: Math.min(3.0, Number((base.ease_factor + 0.05).toFixed(2))),
      interval_days: 14,
      next_review_at: null,
      last_answered_at: now.toISOString(),
      last_is_correct: true,
      needs_review: false,
    };
  }

  // Đang trong danh sách ôn lại và trả lời đúng
  const consecutive_correct = base.consecutive_correct + 1;
  const ease_factor = Math.min(3.0, Number((base.ease_factor + 0.1).toFixed(2)));

  let leitner_box = base.leitner_box;
  let interval_days = 1;
  let needs_review = true;

  if (consecutive_correct === 1) {
    leitner_box = 2;
    interval_days = 1;
  } else if (consecutive_correct === 2) {
    leitner_box = 3;
    interval_days = 3;
  } else {
    leitner_box = 4;
    interval_days = 7;
    needs_review = false;
  }

  const nextReview = new Date(now.getTime() + interval_days * 24 * 60 * 60 * 1000);

  return {
    ...base,
    lesson_stt: lessonStt,
    attempts,
    correct_count,
    wrong_count,
    consecutive_correct,
    leitner_box,
    ease_factor,
    interval_days,
    next_review_at: nextReview.toISOString(),
    last_answered_at: now.toISOString(),
    last_is_correct: true,
    needs_review,
  };
}

/**
 * Chấm tự đánh giá 4 nút chuẩn Anki FSRS/SM-2 trong phiên ôn tập tập trung:
 * - again (Quên): lặp lại ngay (+10 phút), reset về Hộp 1
 * - hard (Khó): ôn lại sau 1 ngày, giữ tiến độ thấp
 * - good (Tốt): tiến 1 bậc (1 ngày -> 3 ngày -> 7 ngày, đạt 3/3 liên tiếp sẽ tốt nghiệp)
 * - easy (Dễ): nhảy bậc nhanh (4 ngày -> 14 ngày, tốt nghiệp sớm)
 */
export function rateCardAnki(
  existing: UserQuestionProgress,
  rating: AnkiRating
): UserQuestionProgress {
  const now = new Date();
  const attempts = existing.attempts + 1;

  if (rating === 'again') {
    const nextReview = new Date(now.getTime() + 10 * 60 * 1000);
    return {
      ...existing,
      attempts,
      wrong_count: existing.wrong_count + 1,
      consecutive_correct: 0,
      leitner_box: 1,
      ease_factor: Math.max(1.3, Number((existing.ease_factor - 0.2).toFixed(2))),
      interval_days: 0,
      next_review_at: nextReview.toISOString(),
      last_answered_at: now.toISOString(),
      last_is_correct: false,
      needs_review: true,
    };
  }

  if (rating === 'hard') {
    const nextReview = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000);
    return {
      ...existing,
      attempts,
      correct_count: existing.correct_count + 1,
      consecutive_correct: Math.max(1, existing.consecutive_correct),
      leitner_box: 2,
      ease_factor: Math.max(1.3, Number((existing.ease_factor - 0.1).toFixed(2))),
      interval_days: 1,
      next_review_at: nextReview.toISOString(),
      last_answered_at: now.toISOString(),
      last_is_correct: true,
      needs_review: true,
    };
  }

  if (rating === 'good') {
    const consecutive = existing.consecutive_correct + 1;
    const interval = consecutive === 1 ? 1 : consecutive === 2 ? 3 : 7;
    const graduated = consecutive >= 3;
    const nextReview = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);
    return {
      ...existing,
      attempts,
      correct_count: existing.correct_count + 1,
      consecutive_correct: consecutive,
      leitner_box: graduated ? 4 : consecutive === 1 ? 2 : 3,
      ease_factor: Math.min(3.0, Number((existing.ease_factor + 0.05).toFixed(2))),
      interval_days: interval,
      next_review_at: nextReview.toISOString(),
      last_answered_at: now.toISOString(),
      last_is_correct: true,
      needs_review: !graduated,
    };
  }

  // rating === 'easy'
  const consecutive = existing.consecutive_correct + 2;
  const graduated = consecutive >= 3;
  const interval = graduated ? 14 : 4;
  const nextReview = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);
  return {
    ...existing,
    attempts,
    correct_count: existing.correct_count + 1,
    consecutive_correct: consecutive,
    leitner_box: graduated ? 4 : 3,
    ease_factor: Math.min(3.0, Number((existing.ease_factor + 0.15).toFixed(2))),
    interval_days: interval,
    next_review_at: nextReview.toISOString(),
    last_answered_at: now.toISOString(),
    last_is_correct: true,
    needs_review: !graduated,
  };
}

export function previewAnkiIntervals(progress: UserQuestionProgress): Record<AnkiRating, string> {
  const c = progress.consecutive_correct;
  const goodDays = c === 0 ? '1 ngày' : c === 1 ? '3 ngày' : '7 ngày (Đạt)';
  const easyDays = c >= 1 ? '14 ngày (Đạt)' : '4 ngày';
  return {
    again: '10 phút',
    hard: '1 ngày',
    good: goodDays,
    easy: easyDays,
  };
}

export function isDueForReview(progress: UserQuestionProgress, nowMs?: number | null): boolean {
  if (!progress.needs_review) return false;
  if (!progress.next_review_at) return true;
  if (progress.consecutive_correct === 0) return true;
  if (nowMs == null) return false;
  return new Date(progress.next_review_at).getTime() <= nowMs;
}

export function getLeitnerLabel(progress: UserQuestionProgress): {
  label: string;
  tone: 'danger' | 'amber' | 'teal' | 'emerald';
} {
  if (!progress.needs_review && progress.consecutive_correct >= 3) {
    return { label: 'Đã thành thạo (3/3)', tone: 'emerald' };
  }
  if (progress.consecutive_correct === 0) {
    return { label: 'Hộp 1 · Ôn gấp (0/3)', tone: 'danger' };
  }
  if (progress.consecutive_correct === 1) {
    return { label: 'Hộp 2 · 1 ngày (1/3)', tone: 'amber' };
  }
  return { label: 'Hộp 3 · 3 ngày (2/3)', tone: 'teal' };
}

/**
 * Thang điểm lũy tiến chuẩn câu Đúng/Sai 4 ý ĐH Y Hà Nội:
 * - Đúng 0 ý: 0.00đ
 * - Đúng 1 ý: 0.10đ
 * - Đúng 2 ý: 0.25đ
 * - Đúng 3 ý: 0.50đ
 * - Đúng 4 ý: 1.00đ
 */
export function calculateProgressiveTrueFalseScore(correctStatements: number, totalStatements = 4): number {
  if (totalStatements !== 4) {
    return totalStatements > 0 ? Number((correctStatements / totalStatements).toFixed(2)) : 0;
  }
  if (correctStatements >= 4) return 1.0;
  if (correctStatements === 3) return 0.5;
  if (correctStatements === 2) return 0.25;
  if (correctStatements === 1) return 0.1;
  return 0;
}
