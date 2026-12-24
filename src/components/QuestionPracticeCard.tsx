'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bookmark,
  BookMarked,
  CheckCircle2,
  Flag,
  HelpCircle,
  RotateCcw,
  Scale,
  Sparkles,
  Strikethrough,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { Lesson, McqQuestion, TrueFalseQuestion } from '@/types';
import { useApp } from '@/context/AppContext';
import { buildShuffledOptions, cn, seededShuffle } from '@/lib/utils';
import { ReferenceBadge } from '@/components/ReferenceBadge';
import { QuestionCritiquePanel } from '@/components/QuestionCritiquePanel';

interface QuestionPracticeCardProps {
  question: McqQuestion | TrueFalseQuestion;
  index: number;
  lesson?: Lesson;
  shuffleOptions?: boolean;
  shuffleSeed?: number;
  resetVersion?: number;
  selectedForRedo?: boolean;
  onToggleSelectForRedo?: () => void;
  onAnswered?: (isCorrect: boolean) => void;
  onDeleted?: (questionId: string) => void;
}

export function QuestionPracticeCard({
  question,
  index,
  lesson,
  shuffleOptions = false,
  shuffleSeed = 0,
  resetVersion = 0,
  selectedForRedo = false,
  onToggleSelectForRedo,
  onAnswered,
  onDeleted,
}: QuestionPracticeCardProps) {
  const {
    isAdmin,
    isCoreQuestion,
    progress,
    recordAnswer,
    toggleBookmark,
    deleteQuestion,
    openAiTutor,
    showToast,
  } = useApp();
  const isLockedCore = !isAdmin && (Boolean(question.is_core) || isCoreQuestion(question.id));
  const qProgress = progress[question.id];
  const isBookmarked = Boolean(qProgress?.is_bookmarked);
  const wasFirstAttemptBeforeCheck = !qProgress || qProgress.attempts === 0;

  // MCQ state (stores originalKey 'A'|'B'|'C'|'D')
  const [selectedMcq, setSelectedMcq] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  // UWorld Strikethrough state (keyed by originalKey)
  const [struckOptions, setStruckOptions] = useState<Record<string, boolean>>({});
  // True/False state: original statement key -> true | false
  const [selectedTf, setSelectedTf] = useState<Record<string, boolean>>({});
  const [checked, setChecked] = useState(false);
  const [firstTrySuccess, setFirstTrySuccess] = useState(false);

  // Critique & AI Peer-Review inline panel state
  const [reportOpen, setReportOpen] = useState(false);
  // Delete Question confirmation modal state
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Reset card whenever parent increments resetVersion or shuffleSeed changes
  useEffect(() => {
    if (resetVersion > 0 || shuffleSeed > 0) {
      setSelectedMcq(null);
      setSelectedTf({});
      setStruckOptions({});
      setChecked(false);
      setFirstTrySuccess(false);
    }
  }, [resetVersion, shuffleSeed]);

  const displayedMcqOptions = useMemo(() => {
    if (question.type !== 'MCQ_SINGLE') return [];
    return buildShuffledOptions(
      question.payload.options,
      shuffleOptions,
      `${question.id}-${shuffleSeed}`
    );
  }, [question, shuffleOptions, shuffleSeed]);

  const displayedTfStatements = useMemo(() => {
    if (question.type !== 'TRUE_FALSE_GROUP') return [];
    const labels: Array<'a' | 'b' | 'c' | 'd'> = ['a', 'b', 'c', 'd'];
    const ordered = shuffleOptions
      ? seededShuffle(question.payload.statements, `${question.id}-tf-${shuffleSeed}`)
      : question.payload.statements;
    return ordered.map((st, idx) => ({
      displayKey: labels[idx] || st.key,
      statement: st,
    }));
  }, [question, shuffleOptions, shuffleSeed]);

  const toggleStrike = (key: string) => {
    if (checked) return;
    setStruckOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const canCheck =
    question.type === 'MCQ_SINGLE'
      ? selectedMcq !== null
      : question.payload.statements.every((st) => typeof selectedTf[st.key] === 'boolean');

  const isCorrect =
    question.type === 'MCQ_SINGLE'
      ? selectedMcq === question.payload.correct_key
      : question.payload.statements.every((st) => selectedTf[st.key] === st.is_true);

  const tfCorrectCount =
    question.type === 'TRUE_FALSE_GROUP'
      ? question.payload.statements.filter((st) => selectedTf[st.key] === st.is_true).length
      : 0;

  const handleCheck = async () => {
    if (!canCheck || checked) return;
    setFirstTrySuccess(wasFirstAttemptBeforeCheck && isCorrect);
    setChecked(true);
    await recordAnswer(question.id, question.lesson_stt, isCorrect);
    onAnswered?.(isCorrect);
  };

  const handleReset = () => {
    setSelectedMcq(null);
    setSelectedTf({});
    setStruckOptions({});
    setChecked(false);
    setFirstTrySuccess(false);
  };

  const difficultyBadge = () => {
    if (question.difficulty === 'hard')
      return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
    if (question.difficulty === 'easy')
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  };

  return (
    <div
      className={cn(
        'rounded-2xl border bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4 shadow-2xs transition-colors',
        selectedForRedo
          ? 'border-teal-500 ring-1 ring-teal-500/25'
          : 'border-slate-200 dark:border-slate-800'
      )}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {onToggleSelectForRedo && (
            <label
              title="Tick chọn câu này để làm lại riêng"
              className="inline-flex items-center cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedForRedo}
                onChange={onToggleSelectForRedo}
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-500 cursor-pointer"
              />
            </label>
          )}
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900">
            Câu {index + 1}
          </span>
          <span
            className={cn(
              'text-[11px] font-semibold px-2.5 py-1 rounded-lg border',
              question.type === 'MCQ_SINGLE'
                ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800'
                : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
            )}
          >
            {question.type === 'MCQ_SINGLE' ? 'MCQ 1 đáp án' : 'Đúng / Sai (4 ý HMU)'}
          </span>
          <span className={cn('text-[11px] font-medium px-2 py-0.5 rounded-md border', difficultyBadge())}>
            {question.difficulty === 'hard'
              ? 'Vận dụng cao'
              : question.difficulty === 'easy'
                ? 'Cơ bản'
                : 'Trung bình'}
          </span>
          {!isAdmin && (
            <span
              className={cn(
                'text-[10px] font-semibold px-2 py-0.5 rounded-md border',
                isLockedCore
                  ? 'bg-[#0f3d82]/5 dark:bg-[#0f3d82]/30 text-[#0f3d82] dark:text-[#93c5fd] border-[#0f3d82]/20'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              )}
            >
              {isLockedCore ? '🔒 Đề gốc HMU' : '✨ Câu tôi thêm'}
            </span>
          )}
          {qProgress && qProgress.attempts > 0 && (
            <span className="text-[11px] font-mono text-slate-400">
              Đã làm {qProgress.attempts}x ({qProgress.correct_count} đúng)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setReportOpen((v) => !v)}
            title="Phản biện câu hỏi / góp ý chất lượng đề"
            className={cn(
              'p-1.5 rounded-lg border transition-colors cursor-pointer',
              reportOpen
                ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-slate-50 dark:hover:bg-slate-800'
            )}
          >
            <Flag className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => toggleBookmark(question.id, question.lesson_stt)}
            title={isBookmarked ? 'Bỏ đánh dấu sao' : 'Đánh dấu sao (Bookmark)'}
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer',
              isBookmarked
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
            )}
          >
            <Bookmark className={cn('w-3.5 h-3.5', isBookmarked && 'fill-current')} />
            <span className="hidden sm:inline">{isBookmarked ? 'Đã lưu' : 'Đánh dấu'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              openAiTutor({
                lesson,
                question,
                initialPrompt: 'Hãy phân tích chi tiết cơ chế và chỉ rõ bẫy của các phương án nhiễu trong câu này.',
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 hover:bg-teal-100/70 dark:hover:bg-teal-900/50 text-xs font-medium transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Hỏi AI
          </button>

          {!isLockedCore && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              title="Xóa câu hỏi này khỏi bài học"
              aria-label={`Xóa Câu ${index + 1}`}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-[#b91c1c] hover:border-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Careful Delete Confirmation Modal */}
      {confirmDeleteOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !deleting && setConfirmDeleteOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-rose-200 dark:border-rose-900/80 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/70 text-[#b91c1c] dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                    Xác nhận xóa Câu {index + 1}?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Loại: <strong>{question.type === 'MCQ_SINGLE' ? 'MCQ 1 đáp án' : 'Đúng / Sai 4 ý'}</strong>
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-4">
                {question.stem}
              </div>

              <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                ⚠️ Hành động này sẽ <strong>xóa vĩnh viễn</strong> câu hỏi này khỏi bài học và đồng bộ xóa trên Cloud. Không thể hoàn tác sau khi xác nhận!
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Hủy, giữ lại
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      await deleteQuestion(question.id);
                      onDeleted?.(question.id);
                      showToast(`Đã xóa Câu ${index + 1} khỏi bài học.`, 'info');
                      setConfirmDeleteOpen(false);
                    } finally {
                      setDeleting(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deleting ? 'Đang xóa...' : 'Xác nhận xóa vĩnh viễn'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Interactive AI Peer-Review & Critique Panel */}
      {reportOpen && (
        <QuestionCritiquePanel
          question={question}
          lesson={lesson}
          onClose={() => setReportOpen(false)}
          onAppliedFix={() => {
            setReportOpen(false);
          }}
        />
      )}

      {/* Stem */}
      <p className="text-[15px] sm:text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
        {question.stem}
      </p>

      {/* Options: MCQ_SINGLE */}
      {question.type === 'MCQ_SINGLE' && (
        <div className="space-y-2.5">
          {displayedMcqOptions.map(({ displayKey, originalKey, option: opt }) => {
            const isSelected = selectedMcq === originalKey;
            const isRightOption = originalKey === question.payload.correct_key;
            const isStruck = Boolean(struckOptions[originalKey]) && !checked;

            let style =
              'border-slate-200 dark:border-slate-700/80 hover:border-teal-400 dark:hover:border-teal-600 bg-white dark:bg-slate-900';
            if (!checked && isSelected) {
              style =
                'border-teal-600 dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 ring-1 ring-teal-600/30';
            } else if (checked && isRightOption) {
              style =
                'border-emerald-500 dark:border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40';
            } else if (checked && isSelected && !isRightOption) {
              style = 'border-rose-500 dark:border-rose-500 bg-rose-50/80 dark:bg-rose-950/40';
            }

            return (
              <div key={originalKey} className="relative flex items-stretch gap-1.5">
                <button
                  type="button"
                  disabled={checked}
                  onClick={() => setSelectedMcq(originalKey)}
                  onContextMenu={(e) => {
                    if (!checked) {
                      e.preventDefault();
                      toggleStrike(originalKey);
                    }
                  }}
                  className={cn(
                    'flex-1 text-left p-3.5 rounded-xl border transition-all flex items-start gap-3',
                    !checked && 'cursor-pointer',
                    isStruck && 'opacity-50',
                    style
                  )}
                >
                  <span
                    className={cn(
                      'w-6 h-6 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5',
                      checked && isRightOption
                        ? 'bg-emerald-600 text-white'
                        : checked && isSelected && !isRightOption
                          ? 'bg-rose-600 text-white'
                          : isSelected
                            ? 'bg-teal-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    {displayKey}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div
                      className={cn(
                        'text-sm leading-relaxed text-slate-800 dark:text-slate-100',
                        isStruck && 'line-through text-slate-400 dark:text-slate-500'
                      )}
                    >
                      {opt.text}
                    </div>
                    {checked && opt.distractor_analysis && (
                      <div
                        className={cn(
                          'mt-2 pt-2 border-t text-xs leading-relaxed',
                          isRightOption
                            ? 'border-emerald-200/80 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                            : 'border-slate-200/70 dark:border-slate-700/60 text-slate-600 dark:text-slate-400'
                        )}
                      >
                        {opt.distractor_analysis}
                      </div>
                    )}
                  </div>
                  {checked && isRightOption && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  {checked && isSelected && !isRightOption && (
                    <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  )}
                </button>

                {!checked && (
                  <button
                    type="button"
                    onClick={() => toggleStrike(originalKey)}
                    title={isStruck ? 'Bỏ gạch loại trừ' : 'Gạch bỏ phương án nhiễu'}
                    className={cn(
                      'px-2 rounded-xl border transition-colors cursor-pointer shrink-0 flex items-center justify-center',
                      isStruck
                        ? 'border-slate-400 dark:border-slate-600 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    )}
                  >
                    <Strikethrough className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Options: TRUE_FALSE_GROUP */}
      {question.type === 'TRUE_FALSE_GROUP' && (
        <div className="space-y-3">
          {displayedTfStatements.map(({ displayKey, statement: st }) => {
            const val = selectedTf[st.key];
            const stmtCorrect = checked && val === st.is_true;
            const stmtWrong = checked && val !== st.is_true;

            return (
              <div
                key={st.key}
                className={cn(
                  'rounded-xl border p-3.5 transition-colors',
                  stmtCorrect
                    ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/30'
                    : stmtWrong
                      ? 'border-rose-400 dark:border-rose-700 bg-rose-50/50 dark:bg-rose-950/30'
                      : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/40 dark:bg-slate-800/30'
                )}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 flex-1">
                    <span className="font-mono text-xs font-bold uppercase w-6 h-6 rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                      {displayKey}
                    </span>
                    <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                      {st.text}
                    </p>
                  </div>

                  {/* Đúng / Sai toggle pills */}
                  <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                    {[
                      { label: 'Đúng', value: true },
                      { label: 'Sai', value: false },
                    ].map((choice) => {
                      const active = val === choice.value;
                      const isAnswer = st.is_true === choice.value;
                      return (
                        <button
                          key={choice.label}
                          type="button"
                          disabled={checked}
                          onClick={() =>
                            setSelectedTf((prev) => ({ ...prev, [st.key]: choice.value }))
                          }
                          className={cn(
                            'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all',
                            !checked && 'cursor-pointer',
                            checked && isAnswer
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : checked && active && !isAnswer
                                ? 'bg-rose-600 border-rose-600 text-white'
                                : active
                                  ? 'bg-teal-700 border-teal-700 text-white'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-400'
                          )}
                        >
                          {choice.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {checked && st.explanation && (
                  <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/70 pl-8 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Đáp án {st.is_true ? 'ĐÚNG' : 'SAI'}:{' '}
                    </span>
                    {st.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {!checked ? (
          <button
            type="button"
            disabled={!canCheck}
            onClick={handleCheck}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            Kiểm tra đáp án
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold',
                isCorrect
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
              )}
            >
              {isCorrect ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {firstTrySuccess
                    ? 'Chính xác ngay lần đầu · Không cần đẩy vào Ôn Anki'
                    : 'Chính xác!'}
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4" />
                  {question.type === 'TRUE_FALSE_GROUP'
                    ? `Đúng ${tfCorrectCount}/${question.payload.statements.length} ý · Đã thêm vào Ôn Anki`
                    : 'Chưa chính xác · Đã thêm vào Ôn Anki'}
                </>
              )}
            </span>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Làm lại
            </button>
          </div>
        )}
      </div>

      {/* Detailed Explanation Box + Authoritative Reference Card */}
      {checked && (
        <div className="space-y-2.5">
          <div className="rounded-xl border border-teal-200/80 dark:border-teal-800/70 bg-teal-50/50 dark:bg-teal-950/30 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
              <BookMarked className="w-4 h-4" />
              Giải thích chuyên sâu
            </div>
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
              {question.type === 'MCQ_SINGLE'
                ? question.payload.explanation
                : question.payload.summary_explanation}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ReferenceBadge reference={question.reference || question.source_citation} />
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#b91c1c]/40 hover:text-[#b91c1c] dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              Nghi ngờ đề/đáp án sai? Phản biện AI
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
