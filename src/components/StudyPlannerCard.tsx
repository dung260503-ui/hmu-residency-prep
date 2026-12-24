'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck2,
  Check,
  ChevronRight,
  Flag,
  RotateCcw,
  Target,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, getDaysUntil } from '@/lib/utils';
import { isDueForReview } from '@/lib/spacedRepetition';
import { BSNT_2026_SECTIONS, CCHN_128_SECTIONS, getSttSetForSections } from '@/data/exam_curricula';
import type { Lesson, StudyPlanConfig } from '@/types';

interface StudyPlannerCardProps {
  compact?: boolean;
}

export function StudyPlannerCard({ compact = false }: StudyPlannerCardProps) {
  const {
    lessons,
    lessonMap,
    progress,
    settings,
    updateSettings,
    updateLessonStatus,
    showToast,
  } = useApp();

  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const plan: StudyPlanConfig = settings.study_plan || {
    track: 'bsnt2026',
    daily_lessons: 3,
    auto_pace: true,
  };

  const countdown = useMemo(() => getDaysUntil(settings.exam_date, nowMs), [settings.exam_date, nowMs]);

  // Ordered unique STTs for the selected track
  const trackLessons = useMemo<Lesson[]>(() => {
    if (plan.track === 'all321') return lessons;
    const sections = plan.track === 'bsnt2026' ? BSNT_2026_SECTIONS : CCHN_128_SECTIONS;
    const set = getSttSetForSections(sections, sections.map((s) => s.id));
    return lessons.filter((l) => set.has(l.stt));
  }, [lessons, plan.track]);

  const completedInTrack = useMemo(
    () => trackLessons.filter((l) => l.status === 'completed').length,
    [trackLessons]
  );

  const remainingLessons = useMemo(
    () => trackLessons.filter((l) => l.status !== 'completed'),
    [trackLessons]
  );

  const uncertainLessons = useMemo(
    () => trackLessons.filter((l) => l.is_uncertain),
    [trackLessons]
  );

  const daysLeft = Math.max(1, countdown.days || 1);
  const recommendedDaily = Math.max(1, Math.ceil(remainingLessons.length / daysLeft));
  const activeDailyGoal = plan.auto_pace ? recommendedDaily : Math.max(1, plan.daily_lessons || 3);

  // Pick today's actionable lessons: prioritize in_progress, then uncertain, then next not_started
  const todayTasks = useMemo(() => {
    const picked: Lesson[] = [];
    const seen = new Set<string>();
    const addList = (arr: Lesson[]) => {
      for (const l of arr) {
        if (picked.length >= Math.min(activeDailyGoal, compact ? 4 : 8)) break;
        if (!seen.has(l.stt)) {
          seen.add(l.stt);
          picked.push(l);
        }
      }
    };
    addList(remainingLessons.filter((l) => l.status === 'in_progress'));
    addList(uncertainLessons);
    addList(remainingLessons.filter((l) => l.status === 'not_started'));
    return picked;
  }, [remainingLessons, uncertainLessons, activeDailyGoal, compact]);

  const dueAnkiCount = useMemo(
    () => Object.values(progress).filter((p) => isDueForReview(p, nowMs)).length,
    [progress, nowMs]
  );

  const pct = trackLessons.length > 0 ? Math.round((completedInTrack / trackLessons.length) * 100) : 0;

  const updatePlan = (patch: Partial<StudyPlanConfig>) => {
    updateSettings({ study_plan: { ...plan, ...patch } });
  };

  return (
    <section
      id="guide-study-plan"
      className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              Kế hoạch học tập hôm nay (Smart Study Plan)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Đã xong <strong>{completedInTrack}/{trackLessons.length}</strong> bài ({pct}%) · Còn{' '}
              <strong>{countdown.isPast ? 0 : daysLeft}</strong> ngày → Mục tiêu{' '}
              <strong className="text-teal-700 dark:text-teal-400">{activeDailyGoal} bài/ngày</strong>
            </p>
          </div>
        </div>

        {/* Track selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'bsnt2026', label: 'BSNT HMU' },
              { id: 'cchn128', label: '128 CCHN' },
              { id: 'all321', label: '321 bài' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => updatePlan({ track: t.id })}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors',
                plan.track === t.id
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pacing Control (Full Dashboard mode) */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200 font-medium">
            <input
              type="checkbox"
              checked={plan.auto_pace}
              onChange={(e) => updatePlan({ auto_pace: e.target.checked })}
              className="rounded text-teal-600 focus:ring-teal-500"
            />
            Tự động chia tốc độ theo ngày thi ({recommendedDaily} bài/ngày)
          </label>
          {!plan.auto_pace && (
            <div className="inline-flex items-center gap-2">
              <span className="text-slate-500">Số bài/ngày:</span>
              <input
                type="number"
                min={1}
                max={20}
                value={plan.daily_lessons}
                onChange={(e) =>
                  updatePlan({ daily_lessons: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })
                }
                className="w-14 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-center font-bold"
              />
            </div>
          )}
        </div>
      )}

      {/* Progress Bar */}
      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-teal-600 dark:bg-teal-500 transition-all duration-500"
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>

      {/* Today's Actionable Checklist */}
      <div className="grid sm:grid-cols-2 gap-2">
        {dueAnkiCount > 0 && (
          <Link
            href="/review"
            className="flex items-center justify-between gap-2 p-3 rounded-xl border border-rose-200/80 dark:border-rose-900/70 bg-rose-50/60 dark:bg-rose-950/30 hover:border-rose-400 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <RotateCcw className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-rose-900 dark:text-rose-200">
                  Ôn tập Anki đến hạn hôm nay
                </div>
                <div className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
                  {dueAnkiCount} câu sai / cần ôn lại đang chờ
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-rose-500 shrink-0" />
          </Link>
        )}

        {todayTasks.map((l) => {
          const live = lessonMap.get(l.stt) || l;
          const isDone = live.status === 'completed';
          return (
            <div
              key={l.stt}
              className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/35 hover:border-teal-400 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={async () => {
                    const nextStatus = isDone ? 'in_progress' : 'completed';
                    await updateLessonStatus(l.stt, nextStatus);
                    showToast(
                      nextStatus === 'completed'
                        ? `Tuyệt vời! Đã hoàn thành bài ${l.stt}.`
                        : `Đã chuyển bài ${l.stt} về Đang học.`,
                      'success'
                    );
                  }}
                  aria-label={`Đánh dấu hoàn thành bài ${l.stt}`}
                  className={cn(
                    'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors',
                    isDone
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-teal-500'
                  )}
                >
                  {isDone && <Check className="w-3.5 h-3.5" />}
                </button>
                <Link href={`/lessons/${l.stt}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{l.stt}</span>
                    <span className="text-teal-700 dark:text-teal-400 font-semibold">{l.lesson_code}</span>
                    {live.is_uncertain && <Flag className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />}
                  </div>
                  <div
                    className={cn(
                      'text-xs font-semibold truncate',
                      isDone
                        ? 'line-through text-slate-400'
                        : 'text-slate-800 dark:text-slate-100'
                    )}
                  >
                    {l.title}
                  </div>
                </Link>
              </div>
              <Link
                href={`/lessons/${l.stt}`}
                className="p-1 text-slate-400 hover:text-teal-600 shrink-0"
                aria-label={`Mở bài ${l.stt}`}
              >
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          );
        })}

        {todayTasks.length === 0 && (
          <div className="sm:col-span-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <Target className="w-4 h-4" />
            Chúc mừng! Bạn đã hoàn thành toàn bộ lộ trình này. Hãy chuyển sang Phòng Thi Thử để cày đề tổng hợp!
          </div>
        )}
      </div>
    </section>
  );
}
