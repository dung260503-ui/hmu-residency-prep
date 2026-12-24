'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileImage,
  Flag,
  FlaskConical,
  RotateCcw,
  Scale,
  Shuffle,
  Sparkles,
  Stethoscope,
  Strikethrough,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ClinicalCaseQuestion, Lesson } from '@/types';
import { useApp } from '@/context/AppContext';
import { buildShuffledOptions, cn } from '@/lib/utils';
import { MarkdownViewer } from '@/components/MarkdownViewer';
import { ReferenceBadge } from '@/components/ReferenceBadge';
import { QuestionCritiquePanel } from '@/components/QuestionCritiquePanel';

interface ClinicalCaseViewProps {
  clinicalCase: ClinicalCaseQuestion;
  lesson?: Lesson;
  shuffleOptions?: boolean;
  shuffleSeed?: number;
  resetVersion?: number;
  onDeleted?: (caseId: string) => void;
}

export function ClinicalCaseView({
  clinicalCase,
  lesson,
  shuffleOptions = false,
  shuffleSeed = 0,
  resetVersion = 0,
  onDeleted,
}: ClinicalCaseViewProps) {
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
  const isLockedCore = !isAdmin && (Boolean(clinicalCase.is_core) || isCoreQuestion(clinicalCase.id));
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [struckBySub, setStruckBySub] = useState<Record<string, Record<string, boolean>>>({});
  const [checkedSubs, setCheckedSubs] = useState<Record<string, boolean>>({});
  const [mobileChartOpen, setMobileChartOpen] = useState(true);
  const [reportingSubId, setReportingSubId] = useState<string | null>(null);
  const [localShuffle, setLocalShuffle] = useState(shuffleOptions);
  const [localSeed, setLocalSeed] = useState(shuffleSeed);
  const [onlyWrongSubs, setOnlyWrongSubs] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setLocalShuffle(shuffleOptions);
    setLocalSeed(shuffleSeed);
  }, [shuffleOptions, shuffleSeed]);

  useEffect(() => {
    if (resetVersion > 0) {
      setSelectedAnswers({});
      setStruckBySub({});
      setCheckedSubs({});
      setOnlyWrongSubs(false);
    }
  }, [resetVersion]);

  const { payload } = clinicalCase;
  const totalSubs = payload.sub_questions.length;
  const answeredCount = Object.keys(checkedSubs).length;
  const correctCount = payload.sub_questions.filter(
    (sq) => checkedSubs[sq.id] && selectedAnswers[sq.id] === sq.correct_key
  ).length;

  const wrongSubIds = payload.sub_questions
    .filter((sq) => {
      const p = progress[`${clinicalCase.id}::${sq.id}`];
      const wrongNow = checkedSubs[sq.id] && selectedAnswers[sq.id] !== sq.correct_key;
      const wrongBefore = Boolean(p && (p.needs_review || p.last_is_correct === false));
      return wrongNow || wrongBefore;
    })
    .map((sq) => sq.id);

  const visibleSubQuestions = onlyWrongSubs
    ? payload.sub_questions.filter((sq) => wrongSubIds.includes(sq.id))
    : payload.sub_questions;

  const toggleSubStrike = (subId: string, optKey: string) => {
    if (checkedSubs[subId]) return;
    setStruckBySub((prev) => ({
      ...prev,
      [subId]: { ...(prev[subId] || {}), [optKey]: !(prev[subId]?.[optKey]) },
    }));
  };

  const handleCheckSub = async (subId: string, correctKey: 'A' | 'B' | 'C' | 'D') => {
    const picked = selectedAnswers[subId];
    if (!picked || checkedSubs[subId]) return;
    setCheckedSubs((prev) => ({ ...prev, [subId]: true }));
    await recordAnswer(`${clinicalCase.id}::${subId}`, clinicalCase.lesson_stt, picked === correctKey);
  };

  const handleResetCase = () => {
    setSelectedAnswers({});
    setStruckBySub({});
    setCheckedSubs({});
    setOnlyWrongSubs(false);
  };

  const handleResetSingleSub = (subId: string) => {
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
    setCheckedSubs((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
    setStruckBySub((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
  };

  const handleRetryWrongSubs = () => {
    if (wrongSubIds.length === 0) return;
    setOnlyWrongSubs(true);
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      for (const id of wrongSubIds) delete next[id];
      return next;
    });
    setCheckedSubs((prev) => {
      const next = { ...prev };
      for (const id of wrongSubIds) delete next[id];
      return next;
    });
    setStruckBySub({});
  };

  const PatientChartContent = (
    <div className="space-y-4">
      <div className="text-xs font-medium px-3 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200 border border-teal-200/70 dark:border-teal-800/70">
        {payload.patient_summary}
      </div>

      <MarkdownViewer content={payload.vignette_markdown} showToc={false} className="[&_.medical-prose]:text-sm" />

      {/* Vitals */}
      {payload.vitals && payload.vitals.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            <Activity className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            Dấu hiệu sinh tồn
          </div>
          <div className="grid grid-cols-2 gap-2">
            {payload.vitals.map((v) => (
              <div
                key={v.label}
                className={cn(
                  'rounded-lg border px-3 py-2',
                  v.abnormal
                    ? 'border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50'
                )}
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{v.label}</div>
                <div
                  className={cn(
                    'text-xs font-mono font-semibold mt-0.5',
                    v.abnormal ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-slate-100'
                  )}
                >
                  {v.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Labs / Exam findings */}
      {payload.labs && payload.labs.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            <FlaskConical className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            Khám chuyên khoa &amp; Cận lâm sàng
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {payload.labs.map((lab) => (
              <div key={lab.label} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                <span className="text-slate-600 dark:text-slate-400">{lab.label}</span>
                <span
                  className={cn(
                    'font-mono font-semibold text-right',
                    lab.abnormal ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'
                  )}
                >
                  {lab.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Imaging */}
      {payload.imaging && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <FileImage className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            Chẩn đoán hình ảnh
          </div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{payload.imaging}</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Score & Practice Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Stethoscope className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                {clinicalCase.stem}
              </h3>
              {!isAdmin && (
                <span
                  className={cn(
                    'text-[10px] font-semibold px-2 py-0.5 rounded-md border shrink-0',
                    isLockedCore
                      ? 'bg-[#0f3d82]/5 dark:bg-[#0f3d82]/30 text-[#0f3d82] dark:text-[#93c5fd] border-[#0f3d82]/20'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  )}
                >
                  {isLockedCore ? '🔒 Case gốc HMU' : '✨ Case tôi thêm'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chùm {totalSubs} câu liên hoàn · Đã chấm {answeredCount}/{totalSubs} · Đúng{' '}
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {correctCount}/{totalSubs}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          <button
            type="button"
            onClick={() => {
              setLocalShuffle((v) => !v);
              setLocalSeed((s) => s + 1);
            }}
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors',
              localShuffle
                ? 'bg-teal-700 border-teal-700 text-white'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-400'
            )}
          >
            <Shuffle className="w-3.5 h-3.5" />
            {localShuffle ? 'Đang đảo' : 'Đảo đáp án'}
          </button>

          {wrongSubIds.length > 0 && (
            <button
              type="button"
              onClick={onlyWrongSubs ? () => setOnlyWrongSubs(false) : handleRetryWrongSubs}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap',
                onlyWrongSubs
                  ? 'bg-rose-600 border-rose-600 text-white'
                  : 'border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
              )}
            >
              {onlyWrongSubs ? 'Cả 4 câu' : `Câu sai (${wrongSubIds.length})`}
            </button>
          )}

          <button
            type="button"
            onClick={handleResetCase}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={() =>
              openAiTutor({
                lesson,
                question: clinicalCase,
                initialPrompt: 'Hãy phân tích biện luận lâm sàng từng bước cho ca bệnh này theo chuẩn thi Nội trú Y Hà Nội.',
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs font-medium hover:bg-teal-100/70 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Hỏi AI
          </button>

          {!isLockedCore && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              title="Xóa Case lâm sàng này khỏi bài học"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 text-[#b91c1c] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Xóa Case</span>
            </button>
          )}
        </div>
      </div>

      {/* Careful Delete Case Confirmation Modal */}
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
                    Xác nhận xóa Case lâm sàng này?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Bao gồm <strong>chùm {totalSubs} câu hỏi liên hoàn</strong> bên trong
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{clinicalCase.stem}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-3">
                  {payload.patient_summary}
                </div>
              </div>

              <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                ⚠️ Case lâm sàng này cùng toàn bộ {totalSubs} câu hỏi con sẽ bị <strong>xóa vĩnh viễn</strong> khỏi bài học và đồng bộ xóa trên Cloud. Không thể hoàn tác!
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
                      await deleteQuestion(clinicalCase.id);
                      onDeleted?.(clinicalCase.id);
                      showToast('Đã xóa Case lâm sàng khỏi bài học.', 'info');
                      setConfirmDeleteOpen(false);
                    } finally {
                      setDeleting(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deleting ? 'Đang xóa...' : 'Xác nhận xóa Case'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Responsive Split: Mobile Pinned Collapsible Chart + Desktop 2-Column */}
      <div className="lg:grid lg:grid-cols-[minmax(0,44%)_minmax(0,56%)] lg:gap-6 items-start space-y-4 lg:space-y-0">
        {/* Patient Chart Column */}
        <section className="sticky top-14 lg:top-6 z-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setMobileChartOpen((v) => !v)}
            className="w-full lg:pointer-events-none px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/60 flex items-center justify-between text-left"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Hồ sơ Bệnh án Lâm sàng
            </span>
            <span className="lg:hidden inline-flex items-center gap-1 text-xs text-teal-700 dark:text-teal-400 font-medium">
              {mobileChartOpen ? 'Thu gọn' : 'Mở bệnh án'}
              {mobileChartOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </button>
          <div
            className={cn(
              'p-4 max-h-[42vh] lg:max-h-[calc(100vh-11rem)] overflow-y-auto',
              !mobileChartOpen && 'hidden lg:block'
            )}
          >
            {PatientChartContent}
          </div>
        </section>

        {/* Sequential Sub-Questions Column */}
        <div className="space-y-4">
          {visibleSubQuestions.map((sq, idx) => {
            const picked = selectedAnswers[sq.id];
            const checked = Boolean(checkedSubs[sq.id]);
            const progressId = `${clinicalCase.id}::${sq.id}`;
            const isBookmarked = Boolean(progress[progressId]?.is_bookmarked);
            const isCorrect = checked && picked === sq.correct_key;
            const shuffledOpts = buildShuffledOptions(
              sq.options,
              localShuffle,
              `${clinicalCase.id}-${sq.id}-${localSeed}`
            );

            return (
              <div
                key={sq.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/70">
                    {sq.stage_label || `Câu ${idx + 1}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {checked && (
                      <button
                        type="button"
                        onClick={() => handleResetSingleSub(sq.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                        title="Làm lại riêng câu này"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Làm lại
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setReportingSubId((cur) => (cur === sq.id ? null : sq.id))}
                      className={cn(
                        'p-1.5 rounded-lg border text-xs cursor-pointer transition-colors',
                        reportingSubId === sq.id
                          ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600'
                      )}
                      title="Báo lỗi câu hỏi này"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(progressId, clinicalCase.lesson_stt)}
                      className={cn(
                        'p-1.5 rounded-lg border text-xs cursor-pointer transition-colors',
                        isBookmarked
                          ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-700'
                      )}
                      title="Đánh dấu câu hỏi này"
                    >
                      <Bookmark className={cn('w-3.5 h-3.5', isBookmarked && 'fill-current')} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openAiTutor({
                          lesson,
                          question: clinicalCase,
                          subQuestion: sq,
                          initialPrompt: `Giải thích chi tiết "${sq.stage_label}" trong ca lâm sàng này.`,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-medium hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Hỏi AI
                    </button>
                  </div>
                </div>

                {reportingSubId === sq.id && (
                  <QuestionCritiquePanel
                    question={clinicalCase}
                    subQuestion={sq}
                    lesson={lesson}
                    compact
                    onClose={() => setReportingSubId(null)}
                    onAppliedFix={() => setReportingSubId(null)}
                  />
                )}

                <p className="text-sm sm:text-[15px] font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                  {sq.stem}
                </p>

                <div className="space-y-2">
                  {shuffledOpts.map(({ displayKey, originalKey, option: opt }) => {
                    const isSelected = picked === originalKey;
                    const isRight = originalKey === sq.correct_key;
                    const isStruck = Boolean(struckBySub[sq.id]?.[originalKey]) && !checked;

                    let style =
                      'border-slate-200 dark:border-slate-700/80 hover:border-teal-400 bg-white dark:bg-slate-900';
                    if (!checked && isSelected) {
                      style = 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40';
                    } else if (checked && isRight) {
                      style = 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40';
                    } else if (checked && isSelected && !isRight) {
                      style = 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40';
                    }

                    return (
                      <div key={originalKey} className="flex items-stretch gap-1.5">
                        <button
                          type="button"
                          disabled={checked}
                          onClick={() => setSelectedAnswers((prev) => ({ ...prev, [sq.id]: originalKey }))}
                          onContextMenu={(e) => {
                            if (!checked) {
                              e.preventDefault();
                              toggleSubStrike(sq.id, originalKey);
                            }
                          }}
                          className={cn(
                            'flex-1 text-left p-3 rounded-xl border transition-all flex items-start gap-3',
                            !checked && 'cursor-pointer',
                            isStruck && 'opacity-50',
                            style
                          )}
                        >
                          <span
                            className={cn(
                              'w-6 h-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5',
                              checked && isRight
                                ? 'bg-emerald-600 text-white'
                                : checked && isSelected && !isRight
                                  ? 'bg-rose-600 text-white'
                                  : isSelected
                                    ? 'bg-teal-700 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            )}
                          >
                            {displayKey}
                          </span>
                          <div className="flex-1 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                            <span className={cn(isStruck && 'line-through text-slate-400 dark:text-slate-500')}>
                              {opt.text}
                            </span>
                            {checked && opt.distractor_analysis && (
                              <p className="mt-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-400">
                                {opt.distractor_analysis}
                              </p>
                            )}
                          </div>
                          {checked && isRight && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                          )}
                          {checked && isSelected && !isRight && (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-1" />
                          )}
                        </button>
                        {!checked && (
                          <button
                            type="button"
                            onClick={() => toggleSubStrike(sq.id, originalKey)}
                            title={isStruck ? 'Bỏ gạch loại trừ' : 'Gạch bỏ phương án nhiễu'}
                            className={cn(
                              'px-2 rounded-xl border transition-colors cursor-pointer shrink-0 flex items-center justify-center',
                              isStruck
                                ? 'border-slate-400 dark:border-slate-600 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                : 'border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                            )}
                          >
                            <Strikethrough className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!checked ? (
                  <button
                    type="button"
                    disabled={!picked}
                    onClick={() => handleCheckSub(sq.id, sq.correct_key)}
                    className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Chấm câu {idx + 1}
                  </button>
                ) : (
                  <div className="space-y-2">
                    {!isCorrect && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                        <XCircle className="w-3.5 h-3.5" />
                        Đã thêm vào Ôn Anki (giữ nguyên toàn bộ Bệnh án ca này)
                      </div>
                    )}
                    <div className="rounded-xl bg-teal-50/60 dark:bg-teal-950/35 border border-teal-200/70 dark:border-teal-800/70 p-3.5 text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      <strong className="text-teal-800 dark:text-teal-300">Giải thích: </strong>
                      {sq.explanation}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ReferenceBadge
                        reference={sq.reference || clinicalCase.reference || clinicalCase.source_citation}
                      />
                      <button
                        type="button"
                        onClick={() => setReportingSubId(sq.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#b91c1c]/40 hover:text-[#b91c1c] dark:hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Scale className="w-3 h-3" />
                        Phát hiện lỗi? Phản biện AI
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
