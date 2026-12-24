'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  BookOpen,
  BookPlus,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  Clock,
  FileUp,
  Flag,
  Layers,
  ListOrdered,
  MoreHorizontal,
  Play,
  Search,
  SlidersHorizontal,
  Stethoscope,
  StickyNote,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, normalizeVietnamese } from '@/lib/utils';
import {
  getModuleCodeFromLessonCode,
  isCchn128Lesson,
  MODULES_18,
  MODULE_MAP,
} from '@/data/curriculum_meta';
import {
  BSNT_2026_SECTIONS,
  CCHN_128_SECTIONS,
  type CurriculumEntry,
  type CurriculumSection,
} from '@/data/exam_curricula';
import { StudyPlannerCard } from '@/components/StudyPlannerCard';
import { AddCustomLessonModal } from '@/components/AddCustomLessonModal';
import type { Lesson, LessonStatus } from '@/types';

type CatalogTab = 'bsnt2026' | 'cchn128' | 'all321';
type FilterTab = 'all' | 'has_content' | 'uncertain' | 'not_started' | 'in_progress' | 'completed';
type ViewMode321 = 'stt' | 'module';

const SESSION_CATALOG_STATE_KEY = 'hmu_catalog_ui_state_v2';

const RANGE_JUMPS = [
  { label: 'Tất cả', min: 1, max: 9999 },
  { label: '001–040', min: 1, max: 40 },
  { label: '041–080', min: 41, max: 80 },
  { label: '081–120', min: 81, max: 120 },
  { label: '121–160', min: 121, max: 160 },
  { label: '161–200', min: 161, max: 200 },
  { label: '201–240', min: 201, max: 240 },
  { label: '241–280', min: 241, max: 280 },
  { label: '281–321+', min: 281, max: 9999 },
];

const COSO_SUBTAGS = [
  'Tất cả môn cơ sở',
  'Giải phẫu',
  'Sinh lý học',
  'Hóa sinh',
  'YSHDT',
  'Dược lý',
  'Vi sinh',
  'Mô phôi',
  'Giải phẫu bệnh',
];

function nextCycledStatus(cur: LessonStatus): LessonStatus {
  if (cur === 'not_started') return 'in_progress';
  if (cur === 'in_progress') return 'completed';
  return 'not_started';
}

function getEnergyBarColors(pct: number): { fill: string; text: string } {
  if (pct >= 100) {
    return {
      fill: 'bg-emerald-600 dark:bg-emerald-500',
      text: 'text-emerald-700 dark:text-emerald-400 font-bold',
    };
  }
  if (pct >= 75) {
    return {
      fill: 'bg-cyan-500 dark:bg-cyan-400',
      text: 'text-cyan-700 dark:text-cyan-300 font-semibold',
    };
  }
  if (pct >= 50) {
    return {
      fill: 'bg-blue-600 dark:bg-blue-500',
      text: 'text-blue-700 dark:text-blue-300 font-semibold',
    };
  }
  if (pct >= 25) {
    return {
      fill: 'bg-amber-500 dark:bg-amber-400',
      text: 'text-amber-700 dark:text-amber-300 font-semibold',
    };
  }
  if (pct > 0) {
    return {
      fill: 'bg-rose-400 dark:bg-rose-500/80',
      text: 'text-rose-600 dark:text-rose-300 font-medium',
    };
  }
  return {
    fill: 'bg-slate-300 dark:bg-slate-600',
    text: 'text-slate-400 dark:text-slate-500',
  };
}

function LessonEnergyBar({ pct }: { pct: number }) {
  const safePct = Math.min(100, Math.max(0, Math.round(pct)));
  const colors = getEnergyBarColors(safePct);
  return (
    <div
      className="flex items-center gap-1.5 min-w-[96px] sm:w-28"
      title={`Năng lượng tiến độ: ${safePct}% (Lý thuyết 25% · MCQ 25% · Đúng/Sai 25% · Case LS 25%)`}
    >
      <div className="flex-1 h-[5px] rounded-full bg-slate-200/85 dark:bg-slate-800 overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-all duration-300', colors.fill)}
          style={{ width: `${safePct}%` }}
        />
      </div>
      <span className={cn('font-mono text-[10px] leading-none tabular-nums shrink-0', colors.text)}>
        {safePct}%
      </span>
    </div>
  );
}

const LessonRow321 = React.memo(function LessonRow321({
  lesson,
  totalQ,
  progressPct,
  highlighted = false,
  onOpenLesson,
  onCycleStatus,
  onToggleUncertain,
}: {
  lesson: Lesson;
  totalQ: number;
  progressPct: number;
  highlighted?: boolean;
  onOpenLesson: (stt: string) => void;
  onCycleStatus: (stt: string, next: LessonStatus) => void;
  onToggleUncertain: (stt: string) => void;
}) {
  const hasTheory = lesson.theory_markdown.trim().length > 0;
  const hasNotes = lesson.user_notes.trim().length > 0;
  const cchn = isCchn128Lesson(lesson.stt);
  const readCount = lesson.theory_read_count || 0;

  return (
    <div
      data-lesson-stt={lesson.stt}
      className={cn(
        'cv-row group flex items-center gap-2.5 px-3.5 sm:px-4 py-3 hover:bg-teal-50/45 dark:hover:bg-teal-950/25 transition-colors',
        highlighted && 'bg-[#eef4ff] dark:bg-[#0f3d82]/30 ring-1 ring-inset ring-[#0f3d82]/30'
      )}
    >
      {/* 1-Tap Status Tick Button */}
      <button
        type="button"
        onClick={() => onCycleStatus(lesson.stt, nextCycledStatus(lesson.status))}
        title={
          lesson.status === 'completed'
            ? 'Đã hoàn thành (bấm để đặt lại)'
            : lesson.status === 'in_progress'
              ? 'Đang học (bấm để tick Hoàn thành)'
              : 'Chưa học (bấm để bắt đầu / tick)'
        }
        className={cn(
          'w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-all',
          lesson.status === 'completed'
            ? 'bg-emerald-600 border-emerald-600 text-white'
            : lesson.status === 'in_progress'
              ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-400 text-amber-600 dark:text-amber-400'
              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-transparent hover:border-teal-500'
        )}
      >
        {lesson.status === 'completed' ? (
          <Check className="w-3.5 h-3.5" />
        ) : lesson.status === 'in_progress' ? (
          <Clock className="w-3.5 h-3.5" />
        ) : (
          <Check className="w-3 h-3" />
        )}
      </button>

      {/* Main Clickable Row Link (NO Block labels!) */}
      <Link
        href={`/lessons/${lesson.stt}`}
        prefetch={false}
        onClick={() => onOpenLesson(lesson.stt)}
        className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 group-hover:bg-teal-600 group-hover:text-white transition-colors shrink-0 tabular-nums">
            {lesson.stt}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
              <span className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                {lesson.lesson_code}
              </span>
              {lesson.is_custom && (
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70">
                  Bài tự thêm
                </span>
              )}
              {cchn && (
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/70">
                  CCHN
                </span>
              )}
              {readCount > 0 && (
                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                  Đọc ×{readCount}
                </span>
              )}
              {hasNotes && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                  <StickyNote className="w-2.5 h-2.5" />
                </span>
              )}
            </div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-teal-800 dark:group-hover:text-teal-300 transition-colors leading-snug">
              {lesson.title}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 pl-9 sm:pl-0">
          <div className="flex flex-col sm:items-end gap-1">
            {(hasTheory || totalQ > 0) && (
              <div className="flex items-center gap-1.5">
                {hasTheory && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 text-[10px] font-semibold">
                    <BookOpen className="w-2.5 h-2.5" />
                    LT
                  </span>
                )}
                {totalQ > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 tabular-nums">
                    {totalQ} câu
                  </span>
                )}
              </div>
            )}
            <LessonEnergyBar pct={progressPct} />
          </div>
          <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-600 transition-colors hidden sm:block" />
        </div>
      </Link>

      {/* Uncertain Review Flag Toggle */}
      <button
        type="button"
        onClick={() => onToggleUncertain(lesson.stt)}
        title={lesson.is_uncertain ? 'Bỏ cờ Chưa chắc chắn' : 'Gắn cờ Chưa chắc chắn / Cần ôn lại'}
        className={cn(
          'p-1.5 rounded-lg transition-colors cursor-pointer shrink-0',
          lesson.is_uncertain
            ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400'
            : 'text-slate-300 dark:text-slate-600 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
        )}
      >
        <Flag className={cn('w-3.5 h-3.5', lesson.is_uncertain && 'fill-current')} />
      </button>
    </div>
  );
});

export default function HomePage() {
  const {
    lessons,
    lessonMap,
    questionCountByLesson,
    lessonProgressByStt,
    user,
    isAdmin,
    updateLessonStatus,
    toggleLessonUncertain,
  } = useApp();

  const [isPending, startTransition] = useTransition();
  const [guestBannerDismissed, setGuestBannerDismissed] = useState(true);
  useEffect(() => {
    try {
      setGuestBannerDismissed(localStorage.getItem('hmu_guest_banner_dismissed_v1') === '1');
    } catch {
      setGuestBannerDismissed(false);
    }
  }, []);
  const [catalogTab, setCatalogTab] = useState<CatalogTab>('bsnt2026');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');

  const [bsntSectionId, setBsntSectionId] = useState<string>('all');
  const [cosoSubtag, setCosoSubtag] = useState<string>('Tất cả môn cơ sở');
  const [cchnSectionId, setCchnSectionId] = useState<string>('all');
  const [viewMode321, setViewMode321] = useState<ViewMode321>('stt');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [rangeIdx, setRangeIdx] = useState(0);
  const [addCustomOpen, setAddCustomOpen] = useState(false);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [highlightedTarget, setHighlightedTarget] = useState<{ stt?: string; entryId?: string } | null>(null);

  // Race-free hydration & scroll-restoration refs
  const hasHydratedRef = useRef(false);
  const pendingRestoreRef = useRef<{
    scrollY: number;
    lastLessonStt?: string;
    lastEntryId?: string;
  } | null>(null);
  const [restoreTick, setRestoreTick] = useState(0);

  const customLessons = useMemo(() => lessons.filter((l) => l.is_custom), [lessons]);

  const persistCatalogState = useCallback(
    (overrides?: { scrollY?: number; lastLessonStt?: string; lastEntryId?: string }) => {
      try {
        const existingRaw =
          sessionStorage.getItem(SESSION_CATALOG_STATE_KEY) ||
          localStorage.getItem(SESSION_CATALOG_STATE_KEY);
        const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
        const payload = JSON.stringify({
          catalogTab,
          query,
          statusFilter,
          bsntSectionId,
          cosoSubtag,
          cchnSectionId,
          viewMode321,
          moduleFilter,
          rangeIdx,
          scrollY: overrides?.scrollY ?? window.scrollY,
          lastLessonStt: overrides?.lastLessonStt !== undefined ? overrides.lastLessonStt : existing.lastLessonStt,
          lastEntryId: overrides?.lastEntryId !== undefined ? overrides.lastEntryId : existing.lastEntryId,
        });
        sessionStorage.setItem(SESSION_CATALOG_STATE_KEY, payload);
        localStorage.setItem(SESSION_CATALOG_STATE_KEY, payload);
      } catch {}
    },
    [
      catalogTab,
      query,
      statusFilter,
      bsntSectionId,
      cosoSubtag,
      cchnSectionId,
      viewMode321,
      moduleFilter,
      rangeIdx,
    ]
  );

  const handleOpenLesson = useCallback(
    (stt: string, entryId?: string) => {
      persistCatalogState({
        scrollY: window.scrollY,
        lastLessonStt: stt,
        lastEntryId: entryId || '',
      });
    },
    [persistCatalogState]
  );

  // Step 1: Hydrate saved catalog tab, filters & pending scroll target ONCE on mount (BEFORE any save runs!)
  useEffect(() => {
    try {
      const raw =
        sessionStorage.getItem(SESSION_CATALOG_STATE_KEY) ||
        localStorage.getItem(SESSION_CATALOG_STATE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.catalogTab === 'bsnt2026' || saved.catalogTab === 'cchn128' || saved.catalogTab === 'all321') {
          setCatalogTab(saved.catalogTab);
        }
        if (typeof saved.query === 'string') setQuery(saved.query);
        if (saved.statusFilter) setStatusFilter(saved.statusFilter);
        if (typeof saved.bsntSectionId === 'string') setBsntSectionId(saved.bsntSectionId);
        if (typeof saved.cosoSubtag === 'string') setCosoSubtag(saved.cosoSubtag);
        if (typeof saved.cchnSectionId === 'string') setCchnSectionId(saved.cchnSectionId);
        if (saved.viewMode321 === 'stt' || saved.viewMode321 === 'module') setViewMode321(saved.viewMode321);
        if (typeof saved.moduleFilter === 'string') setModuleFilter(saved.moduleFilter);
        if (typeof saved.rangeIdx === 'number' && saved.rangeIdx >= 0 && saved.rangeIdx < RANGE_JUMPS.length) {
          setRangeIdx(saved.rangeIdx);
        }

        const savedScrollY = typeof saved.scrollY === 'number' ? saved.scrollY : 0;
        const savedStt = typeof saved.lastLessonStt === 'string' && saved.lastLessonStt ? saved.lastLessonStt : undefined;
        const savedEntryId = typeof saved.lastEntryId === 'string' && saved.lastEntryId ? saved.lastEntryId : undefined;
        if (savedScrollY > 0 || savedStt || savedEntryId) {
          pendingRestoreRef.current = {
            scrollY: savedScrollY,
            lastLessonStt: savedStt,
            lastEntryId: savedEntryId,
          };
        }
      }
    } catch {}

    hasHydratedRef.current = true;
    setRestoreTick((t) => t + 1);
  }, []);

  // Step 2: Restore exact lesson row (or exact scrollY) AFTER the restored catalog tab/list has rendered!
  useEffect(() => {
    if (!hasHydratedRef.current || !pendingRestoreRef.current) return;
    const target = pendingRestoreRef.current;

    const performScroll = () => {
      let el: HTMLElement | null = null;
      if (target.lastEntryId && catalogTab !== 'all321') {
        el = document.querySelector<HTMLElement>(`[data-entry-id="${CSS.escape(target.lastEntryId)}"]`);
      }
      if (!el && target.lastLessonStt) {
        el = document.querySelector<HTMLElement>(`[data-lesson-stt="${CSS.escape(target.lastLessonStt)}"]`);
      }

      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
        setHighlightedTarget({ stt: target.lastLessonStt, entryId: target.lastEntryId });
      } else if (target.scrollY > 0) {
        window.scrollTo({ top: target.scrollY, behavior: 'instant' as ScrollBehavior });
      }
    };

    const raf1 = requestAnimationFrame(() => {
      performScroll();
    });
    // Second assert after 110ms defeats any delayed Next.js / iOS Safari scroll-to-top
    const t1 = setTimeout(() => {
      performScroll();
      pendingRestoreRef.current = null;
    }, 110);
    const tClearHighlight = setTimeout(() => {
      setHighlightedTarget(null);
    }, 2400);

    return () => {
      cancelAnimationFrame(raf1);
      clearTimeout(t1);
      clearTimeout(tClearHighlight);
    };
  }, [restoreTick, catalogTab, viewMode321, rangeIdx, moduleFilter, bsntSectionId, cchnSectionId]);

  // Step 3: Persist catalog state & scroll position ONLY AFTER hydration & restoration settle!
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    if (!pendingRestoreRef.current) {
      persistCatalogState();
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      if (pendingRestoreRef.current) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => persistCatalogState({ scrollY: window.scrollY }), 140);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (timer) clearTimeout(timer);
    };
  }, [persistCatalogState, restoreTick]);

  const stats = useMemo(() => {
    let hasContent = 0;
    let uncertain = 0;
    let notStarted = 0;
    let inProgress = 0;
    let completed = 0;
    let totalQuestions = 0;

    for (const l of lessons) {
      const qCount = questionCountByLesson.get(l.stt)?.total ?? 0;
      totalQuestions += qCount;
      if (l.theory_markdown.trim().length > 0 || qCount > 0) hasContent += 1;
      if (l.is_uncertain) uncertain += 1;
      if (l.status === 'not_started') notStarted += 1;
      else if (l.status === 'in_progress') inProgress += 1;
      else if (l.status === 'completed') completed += 1;
    }

    return { hasContent, uncertain, notStarted, inProgress, completed, totalQuestions };
  }, [lessons, questionCountByLesson]);

  const getEntryMeta = (entry: CurriculumEntry) => {
    const linkedLessons = entry.lessonStts
      .map((s) => lessonMap.get(s))
      .filter((l): l is Lesson => Boolean(l));

    let totalQ = 0;
    let hasTheory = false;
    let completedCount = 0;
    let inProgressCount = 0;
    let isUncertain = false;
    let totalReads = 0;
    let progressSum = 0;

    for (const l of linkedLessons) {
      const qCount = questionCountByLesson.get(l.stt)?.total ?? 0;
      totalQ += qCount;
      if (l.theory_markdown.trim().length > 0) hasTheory = true;
      if (l.status === 'completed') completedCount += 1;
      else if (l.status === 'in_progress') inProgressCount += 1;
      if (l.is_uncertain) isUncertain = true;
      totalReads += l.theory_read_count || 0;
      progressSum += lessonProgressByStt.get(l.stt) ?? 0;
    }

    const progressPct =
      linkedLessons.length > 0 ? Math.round(progressSum / linkedLessons.length) : 0;

    const status: LessonStatus =
      linkedLessons.length > 0 && completedCount === linkedLessons.length
        ? 'completed'
        : completedCount > 0 || inProgressCount > 0
          ? 'in_progress'
          : 'not_started';

    return {
      linkedLessons,
      totalQ,
      hasTheory,
      hasContent: hasTheory || totalQ > 0,
      status,
      isUncertain,
      totalReads,
      progressPct,
    };
  };

  const filteredCurriculumSections = useMemo(() => {
    if (catalogTab === 'all321') return [];
    const source: CurriculumSection[] =
      catalogTab === 'bsnt2026' ? BSNT_2026_SECTIONS : CCHN_128_SECTIONS;
    const activeSecId = catalogTab === 'bsnt2026' ? bsntSectionId : cchnSectionId;
    const normQ = normalizeVietnamese(query);

    return source
      .filter((sec) => activeSecId === 'all' || sec.id === activeSecId)
      .map((sec) => {
        const entries = sec.entries.filter((entry) => {
          if (
            catalogTab === 'bsnt2026' &&
            sec.id === 'bsnt-coso' &&
            cosoSubtag !== 'Tất cả môn cơ sở' &&
            entry.subtag !== cosoSubtag
          ) {
            return false;
          }

          const meta = getEntryMeta(entry);
          if (statusFilter === 'has_content' && !meta.hasContent) return false;
          if (statusFilter === 'uncertain' && !meta.isUncertain) return false;
          if (statusFilter === 'not_started' && meta.status !== 'not_started') return false;
          if (statusFilter === 'in_progress' && meta.status !== 'in_progress') return false;
          if (statusFilter === 'completed' && meta.status !== 'completed') return false;

          if (!normQ) return true;

          const linkedText = meta.linkedLessons
            .map((l) => `${l.stt} ${l.lesson_code} ${l.title}`)
            .join(' ');
          const haystack = normalizeVietnamese(
            `${entry.order} ${String(entry.order).padStart(3, '0')} ${entry.title} ${entry.subtag || ''} ${sec.title} ${linkedText}`
          );
          return haystack.includes(normQ);
        });
        return { ...sec, entries };
      })
      .filter((sec) => sec.entries.length > 0);
  }, [catalogTab, bsntSectionId, cchnSectionId, cosoSubtag, statusFilter, query, lessonMap, questionCountByLesson]); // eslint-disable-line react-hooks/exhaustive-deps

  const curriculumMatchCount = useMemo(
    () => filteredCurriculumSections.reduce((acc, s) => acc + s.entries.length, 0),
    [filteredCurriculumSections]
  );

  const filteredLessons321 = useMemo(() => {
    if (catalogTab !== 'all321') return [];
    const normQ = normalizeVietnamese(query);
    const activeRange = RANGE_JUMPS[rangeIdx];

    return lessons.filter((lesson) => {
      const num = parseInt(lesson.stt, 10);
      if (
        !normQ &&
        viewMode321 === 'stt' &&
        moduleFilter === 'all' &&
        (num < activeRange.min || num > activeRange.max)
      ) {
        return false;
      }

      const modCode = getModuleCodeFromLessonCode(lesson.lesson_code);
      if (moduleFilter !== 'all' && modCode !== moduleFilter) return false;

      const qCount = questionCountByLesson.get(lesson.stt)?.total ?? 0;
      const hasContent = lesson.theory_markdown.trim().length > 0 || qCount > 0;

      if (statusFilter === 'has_content' && !hasContent) return false;
      if (statusFilter === 'uncertain' && !lesson.is_uncertain) return false;
      if (statusFilter === 'not_started' && lesson.status !== 'not_started') return false;
      if (statusFilter === 'in_progress' && lesson.status !== 'in_progress') return false;
      if (statusFilter === 'completed' && lesson.status !== 'completed') return false;

      if (!normQ) return true;

      const modInfo = MODULE_MAP.get(modCode);
      const haystack = normalizeVietnamese(
        `${lesson.stt} ${lesson.lesson_code} ${lesson.title} ${modInfo?.name || ''} ${lesson.custom_module_name || ''}`
      );
      return haystack.includes(normQ);
    });
  }, [catalogTab, lessons, query, statusFilter, moduleFilter, viewMode321, rangeIdx, questionCountByLesson]);

  const groupedByModule = useMemo(() => {
    if (catalogTab !== 'all321' || viewMode321 !== 'module') return [];
    const map = new Map<string, Lesson[]>();
    for (const l of filteredLessons321) {
      const m = getModuleCodeFromLessonCode(l.lesson_code);
      const list = map.get(m) ?? [];
      list.push(l);
      map.set(m, list);
    }
    return MODULES_18.map((mod) => ({
      module: mod,
      items: map.get(mod.code) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [catalogTab, viewMode321, filteredLessons321]);

  const handleCycleStatus = (stt: string, next: LessonStatus) => {
    updateLessonStatus(stt, next);
  };

  const handleSwitchCatalogTab = (next: CatalogTab) => {
    pendingRestoreRef.current = null;
    setHighlightedTarget(null);
    startTransition(() => {
      setCatalogTab(next);
    });
    persistCatalogState({ scrollY: 0, lastLessonStt: '', lastEntryId: '' });
  };

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (statusFilter !== 'all') n += 1;
    if (catalogTab === 'bsnt2026' && bsntSectionId !== 'all') n += 1;
    if (catalogTab === 'bsnt2026' && cosoSubtag !== 'Tất cả môn cơ sở') n += 1;
    if (catalogTab === 'cchn128' && cchnSectionId !== 'all') n += 1;
    if (catalogTab === 'all321' && viewMode321 === 'stt' && rangeIdx !== 0) n += 1;
    if (catalogTab === 'all321' && viewMode321 === 'module' && moduleFilter !== 'all') n += 1;
    return n;
  }, [statusFilter, catalogTab, bsntSectionId, cosoSubtag, cchnSectionId, viewMode321, rangeIdx, moduleFilter]);

  const resetAllFilters = () => {
    startTransition(() => {
      setStatusFilter('all');
      setBsntSectionId('all');
      setCosoSubtag('Tất cả môn cơ sở');
      setCchnSectionId('all');
      setRangeIdx(0);
      setModuleFilter('all');
    });
  };

  const completedPct = Math.round((stats.completed / Math.max(1, lessons.length)) * 100);
  const [lastReadStt, setLastReadStt] = useState<string | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem('hmu_lesson_reading_pos_v1');
      if (!raw) return;
      const map = JSON.parse(raw) as Record<string, { updatedAt?: number }>;
      let bestStt: string | null = null;
      let bestTs = 0;
      for (const [stt, info] of Object.entries(map)) {
        const ts = typeof info?.updatedAt === 'number' ? info.updatedAt : 0;
        if (ts > bestTs) {
          bestTs = ts;
          bestStt = stt;
        }
      }
      if (bestStt) setLastReadStt(bestStt);
    } catch {}
  }, []);

  const continueLesson = useMemo(() => {
    if (lastReadStt) {
      const recent = lessonMap.get(lastReadStt);
      if (recent) return recent;
    }
    const inProg = lessons.find((l) => l.status === 'in_progress');
    if (inProg) return inProg;
    const firstUnfinished = lessons.find((l) => l.status !== 'completed');
    return firstUnfinished || lessons[0];
  }, [lastReadStt, lessonMap, lessons]);

  return (
    <div className="space-y-3.5">
      <AddCustomLessonModal open={addCustomOpen} onClose={() => setAddCustomOpen(false)} />

      {/* Dismissible Guest Welcome Banner for First-Time Visitors */}
      {!user && !guestBannerDismissed && (
        <div className="rounded-2xl border border-[#0f3d82]/20 dark:border-blue-800/70 bg-gradient-to-r from-[#f0f5ff] via-white to-rose-50/40 dark:from-blue-950/35 dark:via-slate-900 dark:to-rose-950/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd] text-sm">
              Chào mừng đến HMU Residency Prep · Chuẩn BSNT Y Hà Nội &amp; CCHN 128
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Trải nghiệm ngay <strong>Bài học 001</strong>, <strong>Trợ lý Lâm sàng &amp; Bơm tiêm điện Offline 0 giây</strong>, hoặc đăng nhập để đồng bộ tiến độ giữa iPhone, iPad &amp; Máy tính.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <Link
              href="/lessons/001"
              className="px-3 py-1.5 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-bold transition-colors"
            >
              Học thử Bài 001
            </Link>
            <Link
              href="/clinical"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#0f3d82]/30 bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] text-xs font-bold hover:bg-blue-50 dark:hover:bg-blue-950/40"
            >
              <Stethoscope className="w-3.5 h-3.5" />
              Thử Lâm sàng
            </Link>
            <button
              type="button"
              aria-label="Ẩn thông báo chào mừng"
              onClick={() => {
                setGuestBannerDismissed(true);
                try {
                  localStorage.setItem('hmu_guest_banner_dismissed_v1', '1');
                } catch {}
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Minimal Editorial Header (Student-First 'Học tiếp' + 1-Tap Quick 10Q Drill + subtle overflow menu) */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-slate-900 dark:text-slate-100 leading-tight">
          Danh mục Học tập
        </h1>

        <div className="relative flex items-center gap-1.5 shrink-0">
          {stats.totalQuestions > 0 && (
            <Link
              href="/exam?quick=10"
              title="Luyện nhanh 10 câu trắc nghiệm thông minh (5 phút · Ưu tiên câu sai & chưa làm)"
              className="inline-flex items-center gap-1 h-8 px-2.5 sm:px-3 rounded-lg border border-[#b91c1c]/30 bg-rose-50/80 dark:bg-rose-950/35 hover:bg-[#b91c1c] hover:text-white text-[#b91c1c] dark:text-rose-300 text-xs font-bold transition-colors"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline">Ôn nhanh 10 câu</span>
              <span className="xs:hidden">10 câu</span>
            </Link>
          )}
          {continueLesson && (
            <Link
              href={`/lessons/${continueLesson.stt}`}
              title={`Học tiếp bài ${continueLesson.stt}: ${continueLesson.title}`}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-semibold transition-colors shadow-2xs"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Học tiếp</span>
            </Link>
          )}
          <button
            id="btn-catalog-more-actions"
            type="button"
            onClick={() => setActionsMenuOpen((v) => !v)}
            aria-label="Thêm thao tác"
            title="Thêm bài học hoặc công cụ quản trị"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0f3d82] text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {actionsMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setActionsMenuOpen(false)}
              />
              <div className="absolute right-0 top-10 z-40 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1.5 text-xs">
                <button
                  id="btn-add-custom-lesson"
                  type="button"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    setAddCustomOpen(true);
                  }}
                  className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium cursor-pointer"
                >
                  <BookPlus className="w-3.5 h-3.5 text-[#0f3d82] dark:text-[#93c5fd]" />
                  Thêm bài học mới
                </button>
                {isAdmin && (
                  <Link
                    href="/import?tab=batch"
                    onClick={() => setActionsMenuOpen(false)}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                  >
                    <FileUp className="w-3.5 h-3.5 text-[#0f3d82] dark:text-[#93c5fd]" />
                    Import &amp; AI Tạo hàng loạt
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Slim 1-Line Progress Strip + On-Demand Daily Study Planner Toggle */}
      <div className="border-y border-slate-200/80 dark:border-slate-800 py-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-slate-600 dark:text-slate-400 tabular-nums">
              <span>
                <strong className="font-mono text-slate-900 dark:text-slate-100">{stats.completed}/321</strong> xong
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                <strong className="font-mono text-amber-600 dark:text-amber-400">{stats.inProgress}</strong> đang học
              </span>
              {stats.uncertain > 0 && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <button
                    type="button"
                    onClick={() => startTransition(() => setStatusFilter(statusFilter === 'uncertain' ? 'all' : 'uncertain'))}
                    className="font-mono font-semibold text-[#b91c1c] dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    {stats.uncertain} chưa chắc
                  </button>
                </>
              )}
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">·</span>
              <span className="hidden sm:inline font-mono text-[#0f3d82] dark:text-[#93c5fd] font-semibold">
                {stats.totalQuestions} câu hỏi
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0f3d82] dark:bg-blue-500 transition-all duration-300"
                style={{ width: `${Math.max(2, completedPct)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPlannerOpen((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer transition-colors',
              plannerOpen
                ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#0f3d82]'
            )}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Kế hoạch</span>
            {plannerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {plannerOpen && (
          <div className="pt-1">
            <StudyPlannerCard compact={true} />
          </div>
        )}
      </div>

      {/* Compact 3-Track Horizontal Segmented Switcher (Always 1 Row on Mobile & Desktop!) */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 p-1">
        {[
          { id: 'bsnt2026' as CatalogTab, label: 'BSNT HMU', count: '217' },
          { id: 'cchn128' as CatalogTab, label: 'CCHN 128', count: '128' },
          { id: 'all321' as CatalogTab, label: 'Kho 321 bài', count: '321' },
        ].map((t) => {
          const active = catalogTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSwitchCatalogTab(t.id)}
              className={cn(
                'py-2 px-1.5 rounded-lg text-xs sm:text-[13px] font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap',
                active
                  ? 'bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] shadow-2xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <span>{t.label}</span>
              <span
                className={cn(
                  'hidden sm:inline font-mono text-[10px] px-1.5 py-0.2 rounded',
                  active
                    ? 'bg-[#0f3d82]/10 text-[#0f3d82] dark:text-[#93c5fd]'
                    : 'bg-slate-200/70 dark:bg-slate-700 text-slate-500'
                )}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Single Clean Search + Filter Button Row (Zero 5-row filter wall!) */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên bài, mã M01.01..."
            className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f3d82]/25 focus:border-[#0f3d82]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          id="btn-open-catalog-filters"
          type="button"
          onClick={() => setFilterDrawerOpen(true)}
          className={cn(
            'inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border text-xs font-semibold shrink-0 cursor-pointer transition-colors',
            activeFilterCount > 0
              ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#0f3d82]'
          )}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Bộ lọc</span>
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-white font-mono text-[10px] font-bold">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Active Filter Summary Chip Row (only renders when user actively filtered!) */}
      {(activeFilterCount > 0 || customLessons.length > 0) && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-[#b91c1c] dark:text-rose-300 text-[11px] font-semibold whitespace-nowrap cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" />
              Xóa bộ lọc ({activeFilterCount})
            </button>
          )}
          {customLessons.map((cl) => (
            <Link
              key={cl.stt}
              href={`/lessons/${cl.stt}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#0f3d82] text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <span className="font-mono text-[10px] font-bold text-[#0f3d82] dark:text-[#93c5fd]">{cl.stt}</span>
              {cl.title}
            </Link>
          ))}
        </div>
      )}

      {/* Filter Bottom Sheet / Modal (All Status, Section, Range & Module Filters tucked neatly inside!) */}
      {filterDrawerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Bộ lọc danh mục bài học"
            className="fixed inset-0 z-[90] bg-slate-950/55 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4"
            onClick={() => setFilterDrawerOpen(false)}
          >
            <div
              className="w-full sm:max-w-lg max-h-[82vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl pb-safe"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                    Bộ lọc Danh mục
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Lọc theo trạng thái học tập, chuyên ngành hoặc dải bài
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="text-xs font-semibold text-[#b91c1c] hover:underline cursor-pointer"
                    >
                      Đặt lại
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFilterDrawerOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Status Filter */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Trạng thái học tập
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as FilterTab, label: 'Tất cả' },
                    { id: 'uncertain' as FilterTab, label: `Chưa chắc chắn (${stats.uncertain})`, accent: 'amber' },
                    { id: 'has_content' as FilterTab, label: `Đã có bài (${stats.hasContent})` },
                    { id: 'not_started' as FilterTab, label: `Chưa học (${stats.notStarted})` },
                    { id: 'in_progress' as FilterTab, label: `Đang học (${stats.inProgress})` },
                    { id: 'completed' as FilterTab, label: `Đã xong (${stats.completed})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => startTransition(() => setStatusFilter(f.id))}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                        statusFilter === f.id
                          ? f.accent === 'amber'
                            ? 'bg-amber-500 text-white'
                            : 'bg-[#0f3d82] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Track-specific Sub-filters */}
              {catalogTab === 'bsnt2026' && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Phần thi BSNT HMU
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => startTransition(() => setBsntSectionId('all'))}
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer',
                        bsntSectionId === 'all'
                          ? 'bg-[#0f3d82] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      )}
                    >
                      Cả 5 phần (217)
                    </button>
                    {BSNT_2026_SECTIONS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => startTransition(() => setBsntSectionId(s.id))}
                        className={cn(
                          'px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer',
                          bsntSectionId === s.id
                            ? 'bg-[#0f3d82] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        )}
                      >
                        {s.shortTitle} ({s.entries.length})
                      </button>
                    ))}
                  </div>
                  {(bsntSectionId === 'all' || bsntSectionId === 'bsnt-coso') && (
                    <div className="flex flex-wrap gap-1.5">
                      {COSO_SUBTAGS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => startTransition(() => setCosoSubtag(tag))}
                          className={cn(
                            'px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer border',
                            cosoSubtag === tag
                              ? 'bg-[#b91c1c] border-[#b91c1c] text-white'
                              : 'bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          )}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {catalogTab === 'cchn128' && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Đề mục 128 CCHN Quốc gia
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => startTransition(() => setCchnSectionId('all'))}
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer',
                        cchnSectionId === 'all'
                          ? 'bg-[#0f3d82] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      )}
                    >
                      Cả 17 đề mục (128)
                    </button>
                    {CCHN_128_SECTIONS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => startTransition(() => setCchnSectionId(s.id))}
                        className={cn(
                          'px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer',
                          cchnSectionId === s.id
                            ? 'bg-[#0f3d82] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        )}
                      >
                        {s.shortTitle} ({s.weight})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {catalogTab === 'all321' && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Kiểu sắp xếp Kho 321 bài
                    </span>
                    <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
                      <button
                        type="button"
                        onClick={() => startTransition(() => setViewMode321('stt'))}
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer',
                          viewMode321 === 'stt'
                            ? 'bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] shadow-2xs'
                            : 'text-slate-500'
                        )}
                      >
                        <ListOrdered className="w-3.5 h-3.5" />
                        STT
                      </button>
                      <button
                        type="button"
                        onClick={() => startTransition(() => setViewMode321('module'))}
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer',
                          viewMode321 === 'module'
                            ? 'bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] shadow-2xs'
                            : 'text-slate-500'
                        )}
                      >
                        <Layers className="w-3.5 h-3.5" />
                        18 Module
                      </button>
                    </div>
                  </div>

                  {viewMode321 === 'stt' ? (
                    <div className="flex flex-wrap gap-1.5">
                      {RANGE_JUMPS.map((r, idx) => (
                        <button
                          key={r.label}
                          type="button"
                          onClick={() => startTransition(() => setRangeIdx(idx))}
                          className={cn(
                            'px-2.5 py-1.5 rounded-lg font-mono text-xs font-semibold cursor-pointer',
                            rangeIdx === idx
                              ? 'bg-[#0f3d82] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          )}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => startTransition(() => setModuleFilter('all'))}
                        className={cn(
                          'px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer',
                          moduleFilter === 'all'
                            ? 'bg-[#0f3d82] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        )}
                      >
                        Tất cả 18 Module
                      </button>
                      {MODULES_18.map((m) => (
                        <button
                          key={m.code}
                          type="button"
                          onClick={() => startTransition(() => setModuleFilter(m.code))}
                          className={cn(
                            'px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer',
                            moduleFilter === m.code
                              ? 'bg-[#0f3d82] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          )}
                        >
                          {m.code} · {m.shortName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-sm font-bold cursor-pointer"
              >
                Xem kết quả ({catalogTab === 'all321' ? filteredLessons321.length : curriculumMatchCount} bài)
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Results List */}
      <div className={cn('space-y-4 transition-opacity', isPending && 'opacity-70')}>
        {catalogTab !== 'all321' ? (
          filteredCurriculumSections.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
              Không tìm thấy bài học nào khớp bộ lọc hiện tại.
            </div>
          ) : (
            <>
              <div className="text-xs text-slate-500 dark:text-slate-400 px-1">
                Hiển thị <strong className="font-mono text-slate-800 dark:text-slate-200">{curriculumMatchCount}</strong> mục trong{' '}
                {catalogTab === 'bsnt2026' ? 'Danh mục BSNT HMU' : 'Danh mục 128 CCHN Quốc gia'}
              </div>
              {filteredCurriculumSections.map((sec) => (
                <section
                  key={sec.id}
                  className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs"
                >
                  <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {sec.title}
                    </h2>
                    <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 shrink-0">
                      {sec.entries.length} bài{sec.weight ? ` · ${sec.weight}` : ''}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {sec.entries.map((entry) => {
                      const meta = getEntryMeta(entry);
                      const primaryLesson = meta.linkedLessons[0];
                      const primaryStt = primaryLesson?.stt || entry.lessonStts[0] || '001';
                      const isRowHighlighted = Boolean(
                        highlightedTarget &&
                          (highlightedTarget.entryId === entry.id ||
                            (!highlightedTarget.entryId && highlightedTarget.stt === primaryStt))
                      );
                      return (
                        <div
                          key={entry.id}
                          data-entry-id={entry.id}
                          data-lesson-stt={primaryStt}
                          className={cn(
                            'cv-row group flex items-center gap-2.5 px-3.5 sm:px-4 py-3 hover:bg-teal-50/45 dark:hover:bg-teal-950/25 transition-colors',
                            isRowHighlighted &&
                              'bg-[#eef4ff] dark:bg-[#0f3d82]/30 ring-1 ring-inset ring-[#0f3d82]/30'
                          )}
                        >
                          {/* 1-Tap Quick Completion Tick */}
                          <button
                            type="button"
                            onClick={() => {
                              const next = nextCycledStatus(meta.status);
                              for (const stt of entry.lessonStts) {
                                updateLessonStatus(stt, next);
                              }
                            }}
                            title="Tick nhanh trạng thái học bài này"
                            className={cn(
                              'w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-all',
                              meta.status === 'completed'
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : meta.status === 'in_progress'
                                  ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-400 text-amber-600 dark:text-amber-400'
                                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-transparent hover:border-teal-500'
                            )}
                          >
                            {meta.status === 'completed' ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : meta.status === 'in_progress' ? (
                              <Clock className="w-3.5 h-3.5" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                          </button>

                          <Link
                            href={`/lessons/${primaryStt}`}
                            prefetch={false}
                            onClick={() => handleOpenLesson(primaryStt, entry.id)}
                            className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                          >
                            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 group-hover:bg-teal-600 group-hover:text-white transition-colors shrink-0 tabular-nums">
                                {String(entry.order).padStart(2, '0')}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                  {meta.linkedLessons.map((l) => (
                                    <span
                                      key={l.stt}
                                      className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400"
                                    >
                                      {l.stt} · {l.lesson_code}
                                    </span>
                                  ))}
                                  {entry.subtag && (
                                    <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                      {entry.subtag}
                                    </span>
                                  )}
                                  {meta.totalReads > 0 && (
                                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                                      Đọc ×{meta.totalReads}
                                    </span>
                                  )}
                                </div>
                                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-teal-800 dark:group-hover:text-teal-300 leading-snug">
                                  {entry.title}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 pl-9 sm:pl-0">
                              <div className="flex flex-col sm:items-end gap-1">
                                {(meta.hasTheory || meta.totalQ > 0) && (
                                  <div className="flex items-center gap-1.5">
                                    {meta.hasTheory && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 text-[10px] font-semibold">
                                        <BookOpen className="w-2.5 h-2.5" />
                                        LT
                                      </span>
                                    )}
                                    {meta.totalQ > 0 && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 tabular-nums">
                                        {meta.totalQ} câu
                                      </span>
                                    )}
                                  </div>
                                )}
                                <LessonEnergyBar pct={meta.progressPct} />
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-600 hidden sm:block" />
                            </div>
                          </Link>

                          {/* Uncertain Flag Toggle */}
                          <button
                            type="button"
                            onClick={() => toggleLessonUncertain(primaryStt)}
                            title="Gắn cờ Chưa chắc chắn / Cần ôn lại"
                            className={cn(
                              'p-1.5 rounded-lg transition-colors cursor-pointer shrink-0',
                              meta.isUncertain
                                ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400'
                                : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                            )}
                          >
                            <Flag className={cn('w-3.5 h-3.5', meta.isUncertain && 'fill-current')} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </>
          )
        ) : viewMode321 === 'module' ? (
          groupedByModule.map((grp) => (
            <section
              key={grp.module.code}
              className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs"
            >
              <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  <span className="font-mono text-teal-700 dark:text-teal-400 mr-1.5">{grp.module.code}</span>
                  {grp.module.name}
                </h2>
                <span className="font-mono text-xs font-semibold text-slate-500">
                  {grp.items.length} bài
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {grp.items.map((l) => (
                  <LessonRow321
                    key={l.stt}
                    lesson={l}
                    totalQ={questionCountByLesson.get(l.stt)?.total ?? 0}
                    progressPct={lessonProgressByStt.get(l.stt) ?? 0}
                    highlighted={highlightedTarget?.stt === l.stt}
                    onOpenLesson={handleOpenLesson}
                    onCycleStatus={handleCycleStatus}
                    onToggleUncertain={toggleLessonUncertain}
                  />
                ))}
              </div>
            </section>
          ))
        ) : (
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
            <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Danh mục chuẩn 321 bài (STT 001 → 321)
              </h2>
              <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">
                {filteredLessons321.length} bài
              </span>
            </div>
            {filteredLessons321.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Không tìm thấy bài học nào khớp bộ lọc.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredLessons321.map((l) => (
                  <LessonRow321
                    key={l.stt}
                    lesson={l}
                    totalQ={questionCountByLesson.get(l.stt)?.total ?? 0}
                    progressPct={lessonProgressByStt.get(l.stt) ?? 0}
                    highlighted={highlightedTarget?.stt === l.stt}
                    onOpenLesson={handleOpenLesson}
                    onCycleStatus={handleCycleStatus}
                    onToggleUncertain={toggleLessonUncertain}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
