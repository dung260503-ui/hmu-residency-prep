'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Bookmark,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Flame,
  FlaskConical,
  Highlighter,
  Layers,
  List,
  Play,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import { getLeitnerLabel, isDueForReview, previewAnkiIntervals } from '@/lib/spacedRepetition';
import { ReferenceBadge } from '@/components/ReferenceBadge';
import { MarkdownViewer } from '@/components/MarkdownViewer';
import {
  loadAllLessonClozes,
  loadAllLessonHighlights,
  type LessonClozeItem,
  type LessonHighlightItem,
} from '@/components/LessonHighlightBar';
import type {
  AnkiRating,
  ClinicalCaseQuestion,
  ClinicalCaseSubQuestion,
  McqQuestion,
  TrueFalseQuestion,
  UserQuestionProgress,
} from '@/types';

type ReviewTab = 'due' | 'wrong' | 'bookmarked' | 'mastered' | 'notebook';
type ViewMode = 'anki' | 'list';

interface ResolvedQuestion {
  progressId: string;
  lesson_stt: string;
  progress: UserQuestionProgress;
  kind: 'MCQ_SINGLE' | 'TRUE_FALSE_GROUP' | 'CASE_SUB';
  mcq?: McqQuestion;
  tf?: TrueFalseQuestion;
  parentCase?: ClinicalCaseQuestion;
  sub?: ClinicalCaseSubQuestion;
}

export default function SpacedRepetitionReviewPage() {
  const {
    questions,
    progress,
    lessonMap,
    settings,
    rateAnkiCard,
    toggleBookmark,
    openAiTutor,
    setLabValuesOpen,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<ReviewTab>('due');
  const [viewMode, setViewMode] = useState<ViewMode>('anki');
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [revealedClozeIds, setRevealedClozeIds] = useState<Record<string, boolean>>({});
  const [localHlMap, setLocalHlMap] = useState<Record<string, LessonHighlightItem[]>>({});
  const [localClzMap, setLocalClzMap] = useState<Record<string, LessonClozeItem[]>>({});

  // Anki 1-card focus session state
  const [deckIndex, setDeckIndex] = useState(0);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [caseVignetteOpen, setCaseVignetteOpen] = useState(true);

  // Interactive answer state per progressId
  const [selected, setSelected] = useState<Record<string, unknown>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setNowMs(Date.now());
    setLocalHlMap(loadAllLessonHighlights());
    setLocalClzMap(loadAllLessonClozes());
  }, []);

  const unifiedClozes = useMemo(() => {
    const out: Array<{ lessonStt: string; item: LessonClozeItem }> = [];
    const seen = new Set<string>();
    const allStts = new Set([
      ...Object.keys(settings.lesson_clozes || {}),
      ...Object.keys(localClzMap),
    ]);
    for (const stt of allStts) {
      const merged = [...(settings.lesson_clozes?.[stt] || []), ...(localClzMap[stt] || [])];
      for (const item of merged) {
        if (!item?.id || seen.has(`${stt}:${item.id}`)) continue;
        seen.add(`${stt}:${item.id}`);
        out.push({ lessonStt: stt, item });
      }
    }
    return out.sort((a, b) => (b.item.createdAt || 0) - (a.item.createdAt || 0));
  }, [settings.lesson_clozes, localClzMap]);

  const unifiedHighlights = useMemo(() => {
    const out: Array<{ lessonStt: string; item: LessonHighlightItem }> = [];
    const seen = new Set<string>();
    const allStts = new Set([
      ...Object.keys(settings.lesson_highlights || {}),
      ...Object.keys(localHlMap),
    ]);
    for (const stt of allStts) {
      const merged = [...(settings.lesson_highlights?.[stt] || []), ...(localHlMap[stt] || [])];
      for (const item of merged) {
        if (!item?.id || seen.has(`${stt}:${item.id}`)) continue;
        seen.add(`${stt}:${item.id}`);
        out.push({ lessonStt: stt, item });
      }
    }
    return out.sort((a, b) => (b.item.createdAt || 0) - (a.item.createdAt || 0));
  }, [settings.lesson_highlights, localHlMap]);

  const resolvedList = useMemo<ResolvedQuestion[]>(() => {
    const qById = new Map(questions.map((q) => [q.id, q]));
    const list: ResolvedQuestion[] = [];

    for (const p of Object.values(progress)) {
      if (p.question_id.includes('::')) {
        const [caseId, subId] = p.question_id.split('::');
        const parent = qById.get(caseId);
        if (parent && parent.type === 'CLINICAL_CASE') {
          const sub = parent.payload.sub_questions.find((s) => s.id === subId);
          if (sub) {
            list.push({
              progressId: p.question_id,
              lesson_stt: p.lesson_stt,
              progress: p,
              kind: 'CASE_SUB',
              parentCase: parent,
              sub,
            });
          }
        }
      } else {
        const q = qById.get(p.question_id);
        if (!q) continue;
        if (q.type === 'MCQ_SINGLE') {
          list.push({ progressId: p.question_id, lesson_stt: p.lesson_stt, progress: p, kind: 'MCQ_SINGLE', mcq: q });
        } else if (q.type === 'TRUE_FALSE_GROUP') {
          list.push({
            progressId: p.question_id,
            lesson_stt: p.lesson_stt,
            progress: p,
            kind: 'TRUE_FALSE_GROUP',
            tf: q,
          });
        }
      }
    }

    return list.sort((a, b) => (b.progress.last_answered_at || '').localeCompare(a.progress.last_answered_at || ''));
  }, [questions, progress]);

  const dueItems = useMemo(() => resolvedList.filter((i) => isDueForReview(i.progress, nowMs)), [resolvedList, nowMs]);
  const wrongItems = useMemo(() => resolvedList.filter((i) => i.progress.needs_review), [resolvedList]);
  const bookmarkedItems = useMemo(() => resolvedList.filter((i) => i.progress.is_bookmarked), [resolvedList]);
  const masteredItems = useMemo(
    () => resolvedList.filter((i) => !i.progress.needs_review && i.progress.consecutive_correct >= 3),
    [resolvedList]
  );

  const visibleItems =
    tab === 'due'
      ? dueItems
      : tab === 'wrong'
        ? wrongItems
        : tab === 'bookmarked'
          ? bookmarkedItems
          : masteredItems;

  const safeDeckIdx = visibleItems.length > 0 ? Math.min(deckIndex, visibleItems.length - 1) : 0;
  const activeCard = visibleItems[safeDeckIdx];

  const handleAnkiRate = async (item: ResolvedQuestion, rating: AnkiRating) => {
    const next = await rateAnkiCard(item.progressId, rating);
    setSessionReviewed((c) => c + 1);
    setRevealed((prev) => ({ ...prev, [item.progressId]: false }));
    setSelected((prev) => {
      const copy = { ...prev };
      delete copy[item.progressId];
      return copy;
    });

    if (rating === 'again') {
      showToast('Đã đánh dấu Quên — thẻ sẽ lặp lại ngay sau 10 phút.', 'info');
      setDeckIndex((i) => (visibleItems.length > 1 ? (i + 1) % visibleItems.length : 0));
    } else if (next && !next.needs_review) {
      showToast('Tuyệt vời! Thẻ đã đạt thành thạo và được gỡ khỏi hàng đợi ôn gấp.', 'success');
      setDeckIndex(0);
    } else if (next) {
      showToast(`Đã xếp lịch ôn tiếp sau ${next.interval_days} ngày (${next.consecutive_correct}/3).`, 'success');
      setDeckIndex((i) => (visibleItems.length > 1 ? Math.min(i, visibleItems.length - 2) : 0));
    }
  };

  const renderParentCaseBox = (parentCase: ClinicalCaseQuestion, stageLabel?: string) => (
    <div className="rounded-xl border border-teal-200/80 dark:border-teal-800/70 bg-teal-50/40 dark:bg-teal-950/30 overflow-hidden">
      <button
        type="button"
        onClick={() => setCaseVignetteOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left bg-teal-50/80 dark:bg-teal-950/50 border-b border-teal-200/60 dark:border-teal-800/60 cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 text-xs font-bold text-teal-900 dark:text-teal-200">
          <Stethoscope className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          Bệnh án gốc · {stageLabel || parentCase.stem}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400">
          {caseVignetteOpen ? 'Thu gọn' : 'Mở bệnh án'}
          {caseVignetteOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </span>
      </button>

      {caseVignetteOpen && (
        <div className="p-3.5 space-y-3 text-xs sm:text-sm max-h-64 overflow-y-auto">
          <p className="font-medium text-teal-950 dark:text-teal-100">{parentCase.payload.patient_summary}</p>
          <MarkdownViewer
            content={parentCase.payload.vignette_markdown}
            showToc={false}
            className="[&_.medical-prose]:text-xs sm:[&_.medical-prose]:text-[13px]"
          />
          {parentCase.payload.vitals && parentCase.payload.vitals.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {parentCase.payload.vitals.map((v) => (
                <span
                  key={v.label}
                  className={cn(
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] border',
                    v.abnormal
                      ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  )}
                >
                  <Activity className="w-3 h-3" />
                  {v.label}: <strong>{v.value}</strong>
                </span>
              ))}
            </div>
          )}
          {parentCase.payload.labs && parentCase.payload.labs.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {parentCase.payload.labs.map((l) => (
                <span
                  key={l.label}
                  className={cn(
                    'px-2 py-0.5 rounded-md font-mono text-[11px] border',
                    l.abnormal
                      ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  )}
                >
                  {l.label}: <strong>{l.value}</strong>
                </span>
              ))}
            </div>
          )}
          {parentCase.payload.imaging && (
            <p className="text-xs text-slate-700 dark:text-slate-300 bg-white/80 dark:bg-slate-900/60 p-2.5 rounded-lg border border-slate-200/70 dark:border-slate-800">
              <strong>CĐHA:</strong> {parentCase.payload.imaging}
            </p>
          )}
        </div>
      )}
    </div>
  );

  const renderCardBody = (item: ResolvedQuestion) => {
    const lesson = lessonMap.get(item.lesson_stt);
    const leitner = getLeitnerLabel(item.progress);
    const isRevealed = Boolean(revealed[item.progressId]);
    const ans = selected[item.progressId];
    const intervals = previewAnkiIntervals(item.progress);

    const canCheck =
      item.kind === 'TRUE_FALSE_GROUP' && item.tf
        ? item.tf.payload.statements.every(
            (s) => typeof ((ans as Record<string, boolean> | undefined) || {})[s.key] === 'boolean'
          )
        : typeof ans === 'string' && ans.length > 0;

    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4 shadow-2xs">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-semibold',
                leitner.tone === 'danger' && 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300',
                leitner.tone === 'amber' && 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300',
                leitner.tone === 'teal' && 'bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300',
                leitner.tone === 'emerald' &&
                  'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
              )}
            >
              {leitner.label}
            </span>
            {item.kind === 'CASE_SUB' && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                Câu trong Case lâm sàng
              </span>
            )}
            {lesson && (
              <Link
                href={`/lessons/${lesson.stt}`}
                className="text-xs font-mono text-teal-700 dark:text-teal-400 hover:underline"
              >
                {lesson.stt} · {lesson.lesson_code} · {lesson.title}
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLabValuesOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5 text-teal-600" />
              <span className="hidden sm:inline">Trị số XN</span>
            </button>
            <button
              type="button"
              onClick={() => toggleBookmark(item.progressId, item.lesson_stt)}
              className={cn(
                'p-1.5 rounded-lg border cursor-pointer',
                item.progress.is_bookmarked
                  ? 'bg-amber-50 dark:bg-amber-950 border-amber-300 text-amber-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-400'
              )}
            >
              <Bookmark className={cn('w-3.5 h-3.5', item.progress.is_bookmarked && 'fill-current')} />
            </button>
            <button
              type="button"
              onClick={() =>
                openAiTutor({
                  lesson,
                  question: item.mcq || item.tf || item.parentCase,
                  subQuestion: item.sub,
                  initialPrompt: 'Tôi hay làm sai câu này, hãy giúp tôi hiểu sâu bản chất và cách nhớ nhanh.',
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-medium cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Hỏi AI
            </button>
          </div>
        </div>

        {/* FULL Parent Clinical Case Vignette when reviewing a Case Sub-question! */}
        {item.kind === 'CASE_SUB' && item.parentCase && renderParentCaseBox(item.parentCase, item.sub?.stage_label)}

        {/* Stem */}
        <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
          {item.kind === 'MCQ_SINGLE'
            ? item.mcq?.stem
            : item.kind === 'TRUE_FALSE_GROUP'
              ? item.tf?.stem
              : item.sub?.stem}
        </p>

        {/* Options */}
        {(item.kind === 'MCQ_SINGLE' || item.kind === 'CASE_SUB') && (
          <div className="space-y-2">
            {(item.kind === 'MCQ_SINGLE' ? item.mcq!.payload.options : item.sub!.options).map((opt) => {
              const picked = ans === opt.key;
              const correctKey =
                item.kind === 'MCQ_SINGLE' ? item.mcq!.payload.correct_key : item.sub!.correct_key;
              const isRight = opt.key === correctKey;
              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={isRevealed}
                  onClick={() => setSelected((prev) => ({ ...prev, [item.progressId]: opt.key }))}
                  className={cn(
                    'w-full text-left p-3 rounded-xl border text-sm flex items-start gap-3 transition-colors',
                    !isRevealed && 'cursor-pointer',
                    isRevealed && isRight
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40'
                      : isRevealed && picked && !isRight
                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/40'
                        : picked
                          ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/40'
                          : 'border-slate-200 dark:border-slate-700'
                  )}
                >
                  <span className="font-mono font-bold text-xs w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    {opt.key}
                  </span>
                  <div className="flex-1 text-slate-800 dark:text-slate-100">
                    <div>{opt.text}</div>
                    {isRevealed && opt.distractor_analysis && (
                      <p className="mt-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-400">
                        {opt.distractor_analysis}
                      </p>
                    )}
                  </div>
                  {isRevealed && isRight && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  {isRevealed && picked && !isRight && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {item.kind === 'TRUE_FALSE_GROUP' && item.tf && (
          <div className="space-y-2">
            {item.tf.payload.statements.map((st) => {
              const rec = (ans as Record<string, boolean> | undefined) || {};
              const val = rec[st.key];
              return (
                <div
                  key={st.key}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-sm text-slate-800 dark:text-slate-100">
                      <strong className="font-mono uppercase mr-1.5">{st.key})</strong>
                      {st.text}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {[
                        { label: 'Đúng', v: true },
                        { label: 'Sai', v: false },
                      ].map((ch) => (
                        <button
                          key={ch.label}
                          type="button"
                          disabled={isRevealed}
                          onClick={() =>
                            setSelected((prev) => ({
                              ...prev,
                              [item.progressId]: {
                                ...((prev[item.progressId] as Record<string, boolean> | undefined) || {}),
                                [st.key]: ch.v,
                              },
                            }))
                          }
                          className={cn(
                            'px-2.5 py-1 rounded-lg border text-xs font-semibold',
                            !isRevealed && 'cursor-pointer',
                            isRevealed && st.is_true === ch.v
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : val === ch.v
                                ? 'bg-teal-700 border-teal-700 text-white'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          )}
                        >
                          {ch.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {isRevealed && st.explanation && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <strong>{st.is_true ? 'ĐÚNG' : 'SAI'}:</strong> {st.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Reveal Answer OR 4-Button Anki FSRS Self-Rating */}
        {!isRevealed ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!canCheck}
              onClick={() => setRevealed((prev) => ({ ...prev, [item.progressId]: true }))}
              className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Xem đáp án & Giải thích
            </button>
            <button
              type="button"
              onClick={() => setRevealed((prev) => ({ ...prev, [item.progressId]: true }))}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Lật nhanh đáp án (Anki)
            </button>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            <div className="rounded-xl bg-teal-50/60 dark:bg-teal-950/35 border border-teal-200/70 dark:border-teal-800/70 p-3.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {item.kind === 'MCQ_SINGLE'
                ? item.mcq?.payload.explanation
                : item.kind === 'CASE_SUB'
                  ? item.sub?.explanation
                  : item.tf?.payload.summary_explanation}
            </div>

            <ReferenceBadge
              reference={
                item.kind === 'MCQ_SINGLE'
                  ? item.mcq?.reference || item.mcq?.source_citation
                  : item.kind === 'CASE_SUB'
                    ? item.sub?.reference || item.parentCase?.reference || item.parentCase?.source_citation
                    : item.tf?.reference || item.tf?.source_citation
              }
            />

            {/* 4 Anki FSRS Self-Rating Buttons */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Đánh giá mức độ ghi nhớ của bạn (thuật toán Anki FSRS):
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    {
                      rating: 'again' as AnkiRating,
                      label: 'Quên',
                      sub: intervals.again,
                      cls: 'border-rose-300 dark:border-rose-800 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200',
                    },
                    {
                      rating: 'hard' as AnkiRating,
                      label: 'Khó',
                      sub: intervals.hard,
                      cls: 'border-amber-300 dark:border-amber-800 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200',
                    },
                    {
                      rating: 'good' as AnkiRating,
                      label: 'Tốt',
                      sub: intervals.good,
                      cls: 'border-teal-300 dark:border-teal-800 bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200',
                    },
                    {
                      rating: 'easy' as AnkiRating,
                      label: 'Dễ',
                      sub: intervals.easy,
                      cls: 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200',
                    },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.rating}
                    type="button"
                    onClick={() => handleAnkiRate(item, btn.rating)}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 text-center transition-colors cursor-pointer',
                      btn.cls
                    )}
                  >
                    <div className="text-sm font-bold">{btn.label}</div>
                    <div className="text-[11px] font-mono opacity-85 mt-0.5">{btn.sub}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-1">
            Anki Active Recall · Chỉ lưu câu làm sai (kể cả trong Case) & Bookmark
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
            Ôn Tập Anki & Sổ Tay Câu Sai
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Câu đúng ngay lần đầu <strong>không</strong> vào hàng đợi ôn. Câu sai (gồm cả câu con của Case kèm bệnh án gốc) sẽ ôn lặp lại theo 4 mức Quên / Khó / Tốt / Dễ.
          </p>
        </div>

        {/* Mode Switcher: Anki 1-card Focus vs List */}
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('anki')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer',
              viewMode === 'anki'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-300'
            )}
          >
            <Play className="w-3.5 h-3.5" />
            Phiên Anki (từng thẻ)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer',
              viewMode === 'list'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-300'
            )}
          >
            <List className="w-3.5 h-3.5" />
            Danh sách
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/70 bg-rose-50/50 dark:bg-rose-950/30 p-3.5">
          <div className="text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1.5 font-medium">
            <Flame className="w-3.5 h-3.5" />
            Cần ôn hôm nay
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-rose-800 dark:text-rose-200">{dueItems.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-amber-600" />
            Đang trong deck
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
            {wrongItems.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Bookmark className="w-3.5 h-3.5 text-amber-500" />
            Đã đánh dấu sao
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
            {bookmarkedItems.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Brain className="w-3.5 h-3.5 text-emerald-600" />
            Đã thành thạo
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
            {masteredItems.length}
          </div>
        </div>
      </div>

      {/* Deck Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'due' as ReviewTab, label: `Cần ôn ngay (${dueItems.length})` },
          { id: 'wrong' as ReviewTab, label: `Tất cả câu sai (${wrongItems.length})` },
          { id: 'bookmarked' as ReviewTab, label: `Đã đánh dấu (${bookmarkedItems.length})` },
          { id: 'mastered' as ReviewTab, label: `Đã thành thạo (${masteredItems.length})` },
          {
            id: 'notebook' as ReviewTab,
            label: `Sổ tay Tô vàng & Cloze (${unifiedClozes.length + unifiedHighlights.length})`,
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setDeckIndex(0);
            }}
            className={cn(
              'px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors',
              tab === t.id
                ? 'bg-teal-700 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Unified Cross-Lesson Highlights & Custom Cloze Notebook Tab */}
      {tab === 'notebook' ? (
        <div className="space-y-5">
          {unifiedClozes.length === 0 && unifiedHighlights.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 px-4 text-center space-y-3">
              <Highlighter className="w-10 h-10 text-amber-500 mx-auto" />
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                Chưa có đoạn Tô vàng hoặc Che Cloze nào
              </p>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Khi đọc Lý thuyết ở bất kỳ bài học nào, hãy bôi đen đoạn kiến thức quan trọng (liều thuốc, tiêu chuẩn vàng, mốc giải phẫu) rồi bấm <strong>Tô vàng</strong> hoặc <strong>Che Cloze</strong> — toàn bộ sẽ tự động gom về đây và đồng bộ Cloud!
              </p>
              <Link
                href="/lessons/001"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f3d82] text-white text-xs sm:text-sm font-semibold"
              >
                Mở Bài 001 để thử bôi đen
              </Link>
            </div>
          ) : (
            <>
              {/* Custom Cloze Active Recall Cards */}
              {unifiedClozes.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <EyeOff className="w-4 h-4 text-[#0f3d82] dark:text-[#93c5fd]" />
                      Thẻ Tự Che Cloze ({unifiedClozes.length} mục — Chạm ô xanh để lật đáp án)
                    </h2>
                    <button
                      type="button"
                      onClick={() => setRevealedClozeIds({})}
                      className="text-xs font-semibold text-[#0f3d82] dark:text-[#93c5fd] hover:underline cursor-pointer"
                    >
                      Úp lại toàn bộ
                    </button>
                  </div>
                  <div className="grid md:grid-cols-2 gap-3">
                    {unifiedClozes.map(({ lessonStt, item }) => {
                      const lesson = lessonMap.get(lessonStt);
                      const key = `${lessonStt}:${item.id}`;
                      const isShown = Boolean(revealedClozeIds[key]);
                      const ctx = item.context || item.text;
                      const parts = ctx.includes(item.text) ? ctx.split(item.text) : null;

                      return (
                        <div
                          key={key}
                          className="rounded-2xl border border-blue-200/80 dark:border-blue-900/70 bg-white dark:bg-slate-900 p-4 space-y-2.5 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <Link
                              href={`/lessons/${lessonStt}`}
                              className="font-mono font-bold text-[#0f3d82] dark:text-[#93c5fd] hover:underline truncate"
                            >
                              {lessonStt} · {lesson?.title || `Bài ${lessonStt}`}
                            </Link>
                            {item.sectionTitle && (
                              <span className="text-slate-500 truncate max-w-[45%]">{item.sectionTitle}</span>
                            )}
                          </div>

                          <div className="text-xs sm:text-[13px] leading-relaxed text-slate-800 dark:text-slate-200">
                            {parts ? (
                              <>
                                {parts[0]}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedClozeIds((prev) => ({ ...prev, [key]: !prev[key] }))
                                  }
                                  className={cn(
                                    'mx-1 px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer inline-flex items-center gap-1',
                                    isShown
                                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-200'
                                      : 'bg-[#0f3d82] text-white'
                                  )}
                                >
                                  {isShown ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                  {isShown ? item.text : '[ ••• Bấm để lật ••• ]'}
                                </button>
                                {parts.slice(1).join(item.text)}
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedClozeIds((prev) => ({ ...prev, [key]: !prev[key] }))
                                }
                                className={cn(
                                  'px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5',
                                  isShown
                                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-200'
                                    : 'bg-[#0f3d82] text-white'
                                )}
                              >
                                {isShown ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                {isShown ? item.text : '[ ••• Bấm để lật Cloze ••• ]'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Yellow Highlights Notebook */}
              {unifiedHighlights.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Highlighter className="w-4 h-4 text-amber-500" />
                    Sổ tay Điểm nhấn Tô vàng ({unifiedHighlights.length} trích dẫn kèm trọn câu)
                  </h2>
                  <div className="grid md:grid-cols-2 gap-3">
                    {unifiedHighlights.map(({ lessonStt, item }) => {
                      const lesson = lessonMap.get(lessonStt);
                      return (
                        <div
                          key={`${lessonStt}:${item.id}`}
                          className="rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/15 p-4 space-y-2 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <Link
                              href={`/lessons/${lessonStt}`}
                              className="font-mono font-bold text-[#0f3d82] dark:text-[#93c5fd] hover:underline truncate"
                            >
                              {lessonStt} · {lesson?.title || `Bài ${lessonStt}`}
                            </Link>
                            {item.sectionTitle && (
                              <span className="text-slate-500 truncate max-w-[45%]">{item.sectionTitle}</span>
                            )}
                          </div>
                          <div className="text-xs sm:text-[13px] font-semibold text-amber-950 dark:text-amber-100 bg-amber-200/60 dark:bg-amber-900/50 rounded-lg px-2.5 py-1.5">
                            “{item.text}”
                          </div>
                          {item.context && item.context !== item.text && (
                            <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                              <strong>Ngữ cảnh:</strong> {item.context}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      ) : visibleItems.length === 0 ? (
        /* Empty State / Session Complete */
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 px-4 text-center space-y-3">
          {sessionReviewed > 0 ? (
            <Trophy className="w-11 h-11 text-amber-500 mx-auto" />
          ) : (
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          )}
          <p className="text-base font-bold text-slate-900 dark:text-slate-100">
            {sessionReviewed > 0
              ? `Hoàn thành phiên ôn Anki! Bạn đã xử lý ${sessionReviewed} thẻ hôm nay.`
              : tab === 'due'
                ? 'Tuyệt vời! Bạn không còn thẻ nào đến hạn ôn hôm nay.'
                : 'Chưa có câu hỏi nào trong bộ thẻ này.'}
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Mọi câu bạn trả lời đúng ngay lần đầu sẽ không làm đầy bộ thẻ. Chỉ câu sai (kể cả câu con trong Case lâm sàng) hoặc câu Bookmark mới xuất hiện tại đây.
          </p>
          <Link
            href="/lessons/001"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-semibold"
          >
            Luyện tập ngay bài mẫu 001
          </Link>
        </div>
      ) : viewMode === 'anki' && activeCard ? (
        /* ANKI 1-CARD FOCUS SESSION */
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
            <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
              Thẻ {safeDeckIdx + 1} / {visibleItems.length} · Đã ôn phiên này: {sessionReviewed}
            </span>
            <div className="flex items-center gap-2">
              {activeCard.progress.next_review_at && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Lịch cũ: {new Date(activeCard.progress.next_review_at).toLocaleDateString('vi-VN')}
                </span>
              )}
              {visibleItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDeckIndex((i) => (i + 1) % visibleItems.length)}
                  className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-semibold hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Đổi thẻ
                </button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{ width: `${Math.max(8, ((safeDeckIdx + 1) / visibleItems.length) * 100)}%` }}
            />
          </div>

          {renderCardBody(activeCard)}
        </div>
      ) : (
        /* LIST VIEW */
        <div className="space-y-4">{visibleItems.map((it) => <div key={it.progressId}>{renderCardBody(it)}</div>)}</div>
      )}
    </div>
  );
}
