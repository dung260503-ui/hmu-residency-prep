'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Loader2,
  Lock,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AiCritiqueRuleCategory,
  AiCritiqueVerdict,
  ClinicalCaseSubQuestion,
  Lesson,
  Question,
} from '@/types';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import { safeClinicalPost } from '@/lib/clinicalFetch';
import { ReferenceBadge } from '@/components/ReferenceBadge';

interface ReviewApiResult {
  verdict: AiCritiqueVerdict;
  critique_accepted: boolean;
  rule_category: AiCritiqueRuleCategory;
  headline: string;
  analysis: string;
  reference?: string;
  changes_summary?: string;
  lesson_learned_rule?: string;
  revised_question: Question | null;
}

interface QuestionCritiquePanelProps {
  question: Question;
  subQuestion?: ClinicalCaseSubQuestion;
  lesson?: Lesson;
  initialCritique?: string;
  conversationExcerpt?: string;
  compact?: boolean;
  onClose: () => void;
  onAppliedFix?: (revised: Question) => void;
}

const QUICK_CRITIQUE_CHIPS = [
  'Đáp án đúng bị sai so với giáo trình / phác đồ',
  'Đề bài và phần giải thích mâu thuẫn nhau',
  'Đáp án đúng dài/lộ quá, cần viết ngắn đồng đều',
  'Đề chưa sát lâm sàng, phương án nhiễu dễ loại quá',
  'Sai chi tiết giải phẫu / sinh lý / liều thuốc',
];

function RevisedQuestionPreview({
  revised,
  subQuestionId,
}: {
  revised: Question;
  subQuestionId?: string;
}) {
  if (revised.type === 'MCQ_SINGLE') {
    return (
      <div className="space-y-1.5 text-xs">
        <p className="font-semibold text-slate-900 dark:text-slate-100">{revised.stem}</p>
        <div className="grid gap-1">
          {revised.payload.options.map((o) => {
            const isRight = o.key === revised.payload.correct_key;
            return (
              <div
                key={o.key}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg border',
                  isRight
                    ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                )}
              >
                <span className="font-mono font-bold mr-1.5">{o.key}.</span>
                {o.text} {isRight && '✓'}
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-600 dark:text-slate-300 pt-1">
          <strong>Giải thích mới:</strong> {revised.payload.explanation}
        </p>
      </div>
    );
  }

  if (revised.type === 'TRUE_FALSE_GROUP') {
    return (
      <div className="space-y-1.5 text-xs">
        <p className="font-semibold text-slate-900 dark:text-slate-100">{revised.stem}</p>
        <div className="space-y-1">
          {revised.payload.statements.map((st) => (
            <div
              key={st.key}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-0.5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-800 dark:text-slate-100">
                  <strong className="font-mono uppercase mr-1">{st.key})</strong>
                  {st.text}
                </span>
                <span
                  className={cn(
                    'shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold',
                    st.is_true
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                  )}
                >
                  {st.is_true ? 'ĐÚNG' : 'SAI'}
                </span>
              </div>
              {st.explanation && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{st.explanation}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (revised.type === 'CLINICAL_CASE') {
    const targetSub = subQuestionId
      ? revised.payload.sub_questions.find((s) => s.id === subQuestionId)
      : revised.payload.sub_questions[0];
    if (!targetSub) return null;
    return (
      <div className="space-y-1.5 text-xs">
        <p className="font-semibold text-slate-900 dark:text-slate-100">
          {targetSub.stage_label}: {targetSub.stem}
        </p>
        <div className="grid gap-1">
          {targetSub.options.map((o) => {
            const isRight = o.key === targetSub.correct_key;
            return (
              <div
                key={o.key}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg border',
                  isRight
                    ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                )}
              >
                <span className="font-mono font-bold mr-1.5">{o.key}.</span>
                {o.text} {isRight && '✓'}
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-600 dark:text-slate-300 pt-1">
          <strong>Giải thích mới:</strong> {targetSub.explanation}
        </p>
      </div>
    );
  }

  return null;
}

export function QuestionCritiquePanel({
  question,
  subQuestion,
  lesson,
  initialCritique = '',
  conversationExcerpt,
  compact = false,
  onClose,
  onAppliedFix,
}: QuestionCritiquePanelProps) {
  const {
    isAdmin,
    geminiApiKey,
    settings,
    submitQuestionReport,
    applyReportFix,
    addAiFeedbackRule,
    showToast,
  } = useApp();

  const [critiqueText, setCritiqueText] = useState(initialCritique);
  const [reviewing, setReviewing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [autoLearned, setAutoLearned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviewResult, setReviewResult] = useState<ReviewApiResult | null>(null);
  const [savedReportId, setSavedReportId] = useState<string | null>(null);

  const reportQuestionId = subQuestion ? `${question.id}::${subQuestion.id}` : question.id;
  const stemPreview = subQuestion ? `${subQuestion.stage_label}: ${subQuestion.stem}` : question.stem;
  // Admin can modify any question; Students can ONLY modify their own added (non-core) questions!
  const canModifyThisQuestion = isAdmin || !question.is_core;

  const handleAiPeerReview = async () => {
    const text = critiqueText.trim();
    if (!text && !conversationExcerpt) {
      setError('Hãy mô tả phản biện y khoa hoặc góp ý cải thiện cách ra đề.');
      return;
    }
    setError(null);
    setReviewing(true);
    setApplied(false);
    setAutoLearned(false);

    try {
      const data = await safeClinicalPost<ReviewApiResult>(
        '/api/ai/review-question',
        {
          question,
          sub_question_id: subQuestion?.id,
          lesson: lesson
            ? {
                stt: lesson.stt,
                lesson_code: lesson.lesson_code,
                title: lesson.title,
                theory_markdown: lesson.theory_markdown,
              }
            : undefined,
          user_critique: text || 'Người học phản biện trực tiếp trong cuộc trò chuyện với AI Tutor.',
          conversation_excerpt: conversationExcerpt,
          model: settings.gemini_model,
        },
        geminiApiKey
      );

      const result: ReviewApiResult = {
        verdict: data.verdict,
        critique_accepted: Boolean(data.critique_accepted),
        rule_category: data.rule_category || 'rejected',
        headline: data.headline,
        analysis: data.analysis,
        reference: data.reference,
        changes_summary: data.changes_summary,
        lesson_learned_rule: data.lesson_learned_rule,
        revised_question: data.revised_question ?? null,
      };
      setReviewResult(result);

      // AUTONOMOUS PER-USER FOREVER LEARNING:
      // Only when AI independently verifies the critique is scientifically/pedagogically VALID!
      if (result.critique_accepted && result.lesson_learned_rule?.trim()) {
        await addAiFeedbackRule(result.lesson_learned_rule.trim());
        setAutoLearned(true);
      }

      // Funnel critique + AI verdict into Admin Central Feedback Hub (for Admin review of core bank)
      const saved = await submitQuestionReport(
        reportQuestionId,
        question.lesson_stt,
        text || 'Phản biện từ AI Tutor',
        {
          question_stem: stemPreview,
          sub_question_id: subQuestion?.id,
          ai_verdict: result.verdict,
          critique_accepted: result.critique_accepted,
          rule_category: result.rule_category,
          ai_headline: result.headline,
          ai_analysis: result.analysis,
          ai_reference: result.reference,
          changes_summary: result.changes_summary,
          proposed_question: result.revised_question,
          lesson_learned_rule: result.lesson_learned_rule,
          status: 'open',
        }
      );
      setSavedReportId(saved.id);

      if (result.critique_accepted) {
        showToast(
          'AI xác nhận góp ý chuẩn & ĐÃ TỰ ĐỘNG GHI NHỚ vĩnh viễn cho AI tài khoản của bạn!',
          'success'
        );
      } else {
        showToast('AI đã đối chiếu y văn và giữ vững đáp án gốc có chứng cứ rõ ràng.', 'info');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi mạng khi gọi AI thẩm định.');
    } finally {
      setReviewing(false);
    }
  };

  const handleSendPlainReport = async () => {
    const text = critiqueText.trim();
    if (!text) return;
    await submitQuestionReport(reportQuestionId, question.lesson_stt, text, {
      question_stem: stemPreview,
      sub_question_id: subQuestion?.id,
    });
    setCritiqueText('');
    onClose();
  };

  const handleApplyFixNow = async () => {
    if (!reviewResult?.revised_question || !canModifyThisQuestion) return;
    setApplying(true);
    try {
      const ok = await applyReportFix(
        savedReportId || '',
        reviewResult.revised_question,
        reviewResult.lesson_learned_rule
      );
      if (ok) {
        setApplied(true);
        onAppliedFix?.(reviewResult.revised_question);
      }
    } finally {
      setApplying(false);
    }
  };

  return (
    <div
      className={cn(
        'rounded-2xl border border-[#0f3d82]/25 dark:border-[#60a5fa]/30 bg-gradient-to-br from-[#f8fbff] to-white dark:from-slate-900 dark:to-slate-900/95 shadow-sm space-y-3',
        compact ? 'p-3.5' : 'p-4'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#0f3d82]/10 dark:bg-[#0f3d82]/40 text-[#0f3d82] dark:text-[#93c5fd] flex items-center justify-center shrink-0">
            <Scale className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Phản biện y khoa &amp; Góp ý chất lượng ra đề
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              AI thẩm định có chính kiến bằng y văn; nếu góp ý chuẩn sẽ <strong>tự động ghi nhớ vĩnh viễn</strong> cho riêng tài khoản của bạn
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
          aria-label="Đóng khung phản biện"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Chips */}
      {!reviewResult && (
        <div className="flex flex-wrap gap-1.5">
          {QUICK_CRITIQUE_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() =>
                setCritiqueText((prev) => (prev.trim() ? `${prev.trim()}. ${chip}` : chip))
              }
              className="text-[11px] px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#0f3d82]/50 hover:text-[#0f3d82] dark:hover:text-[#93c5fd] transition-colors cursor-pointer"
            >
              + {chip}
            </button>
          ))}
        </div>
      )}

      {/* Input Area */}
      <div className="space-y-2">
        <textarea
          rows={compact ? 2 : 3}
          value={critiqueText}
          onChange={(e) => setCritiqueText(e.target.value)}
          disabled={reviewing}
          placeholder="Nhập phản biện sai kiến thức HOẶC góp ý cách ra đề (vd: Đáp án đúng dài lộ quá, hãy viết 4 đáp án ngắn đều nhau; hoặc ý d gãy Smith phải di lệch lên trên)..."
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f3d82]/30 focus:border-[#0f3d82]"
        />

        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={reviewing || (!critiqueText.trim() && !conversationExcerpt)}
            onClick={handleAiPeerReview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-40 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            {reviewing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {reviewing ? 'AI đang đối chiếu y văn...' : 'AI Thẩm định & Tự ghi nhớ'}
          </button>

          <button
            type="button"
            disabled={reviewing || !critiqueText.trim()}
            onClick={handleSendPlainReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Send className="w-3 h-3" />
            Gửi thẳng Admin (0 token)
          </button>
        </div>
      </div>

      {/* AI Peer-Review Verdict & Autonomous Learning Feedback */}
      {reviewResult && (
        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 space-y-3">
          {/* Verdict Banner */}
          <div
            className={cn(
              'rounded-xl border p-3 space-y-1.5',
              reviewResult.verdict === 'user_correct'
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40'
                : reviewResult.verdict === 'needs_clarification'
                  ? 'border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40'
                  : 'border-sky-300 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/40'
            )}
          >
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              {reviewResult.verdict === 'user_correct' ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-emerald-900 dark:text-emerald-200">
                    PHẢN BIỆN Y KHOA CHÍNH XÁC · Đề gốc có lỗi!
                  </span>
                </>
              ) : reviewResult.verdict === 'needs_clarification' ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="text-amber-900 dark:text-amber-200">
                    TIẾP THU GÓP Ý CHẤT LƯỢNG RA ĐỀ
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span className="text-sky-900 dark:text-sky-200">
                    AI BẢO VỆ ĐÁP ÁN GỐC CHUẨN Y VĂN (KHÔNG GHI ĐÈ QUY TẮC SAI)
                  </span>
                </>
              )}
            </div>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {reviewResult.headline}
            </p>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {reviewResult.analysis}
            </p>
            {reviewResult.reference && <ReferenceBadge reference={reviewResult.reference} />}
          </div>

          {/* Autonomous Forever Learning Banner */}
          {autoLearned && reviewResult.lesson_learned_rule && (
            <div className="flex items-start gap-2 text-xs px-3 py-2.5 rounded-xl bg-[#0f3d82]/8 dark:bg-[#0f3d82]/30 border border-[#0f3d82]/25 text-[#0f3d82] dark:text-[#93c5fd]">
              <Brain className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold">
                  AI tài khoản của bạn đã tự động ghi nhớ vĩnh viễn quy tắc này!
                </div>
                <div className="text-[11px] opacity-90">{reviewResult.lesson_learned_rule}</div>
                <div className="text-[10px] opacity-75">
                  Áp dụng tự động cho mọi câu hỏi mới bạn tạo sau này · Cá thể hóa riêng nick của bạn.
                </div>
              </div>
            </div>
          )}

          {/* Proposed Corrected Question + Role-Aware Apply */}
          {reviewResult.revised_question && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <Wrench className="w-3.5 h-3.5" />
                  Bản câu hỏi đã chuẩn hóa
                </div>
                {applied && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                    ✓ Đã áp dụng
                  </span>
                )}
              </div>

              {reviewResult.changes_summary && (
                <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/60 text-amber-900 dark:text-amber-200">
                  <strong>Thay đổi chính:</strong> {reviewResult.changes_summary}
                </div>
              )}

              <RevisedQuestionPreview
                revised={reviewResult.revised_question}
                subQuestionId={subQuestion?.id}
              />

              {canModifyThisQuestion ? (
                <button
                  type="button"
                  disabled={applying || applied}
                  onClick={handleApplyFixNow}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {applying ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  {applied
                    ? 'Đã cập nhật câu hỏi chuẩn lên Cloud!'
                    : applying
                      ? 'Đang cập nhật câu hỏi...'
                      : isAdmin
                        ? 'Áp dụng bản sửa chuẩn ngay vào Bản cứng Admin'
                        : 'Áp dụng bản sửa cho câu hỏi riêng của tôi'}
                </button>
              ) : (
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-2 text-[11px] text-slate-700 dark:text-slate-300 flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#0f3d82] dark:text-[#93c5fd] shrink-0 mt-0.5" />
                  <span>
                    Câu hỏi này thuộc <strong>Bản cứng Core của Admin</strong> nên tài khoản Học viên không chỉnh sửa trực tiếp. Phản biện + bản đề xuất sửa đã tự động gửi về Admin duyệt, đồng thời quy tắc chuẩn đã lưu riêng cho AI tài khoản của bạn!
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
