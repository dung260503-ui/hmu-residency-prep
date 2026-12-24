'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BookPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Flag,
  List,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, normalizeVietnamese } from '@/lib/utils';
import { AddCustomLessonModal } from '@/components/AddCustomLessonModal';
import type { Lesson } from '@/types';

type QuickFilter = 'all' | 'uncertain' | 'has_content';

const SwitcherRow = React.memo(function SwitcherRow({
  lesson,
  active,
  hasContent,
  onSelect,
  rowRef,
}: {
  lesson: Lesson;
  active: boolean;
  hasContent: boolean;
  onSelect?: () => void;
  rowRef?: React.Ref<HTMLAnchorElement>;
}) {
  return (
    <Link
      ref={rowRef}
      href={`/lessons/${lesson.stt}`}
      prefetch={false}
      onClick={onSelect}
      className={cn(
        'cv-row flex items-start gap-2 px-2.5 py-2 rounded-xl text-left transition-colors border',
        active
          ? 'bg-teal-50 dark:bg-teal-950/70 border-teal-300 dark:border-teal-700 text-teal-950 dark:text-teal-100 font-semibold'
          : 'border-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
      )}
    >
      <span
        className={cn(
          'font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 mt-0.5 tabular-nums',
          active
            ? 'bg-teal-600 text-white'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
        )}
      >
        {lesson.stt}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
          <span className="text-teal-700 dark:text-teal-400 font-semibold">{lesson.lesson_code}</span>
          {hasContent && <span className="w-1.5 h-1.5 rounded-full bg-teal-500" title="Đã có nội dung" />}
          {lesson.is_uncertain && (
            <Flag className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
          )}
          {(lesson.theory_read_count || 0) > 0 && (
            <span className="text-[9px] text-sky-600 dark:text-sky-400 font-sans font-semibold">
              · {lesson.theory_read_count} lượt
            </span>
          )}
        </div>
        <div className="text-xs leading-snug line-clamp-2 mt-0.5">{lesson.title}</div>
      </div>
      <span className="shrink-0 mt-1">
        {lesson.status === 'completed' ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        ) : lesson.status === 'in_progress' ? (
          <Clock className="w-3.5 h-3.5 text-amber-500" />
        ) : (
          <Circle className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
        )}
      </span>
    </Link>
  );
});

interface QuickLessonSwitcherProps {
  currentStt: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function QuickLessonSwitcher({
  currentStt,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: QuickLessonSwitcherProps) {
  const { lessons, questionCountByLesson } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const activeDesktopRef = useRef<HTMLAnchorElement | null>(null);
  const activeMobileRef = useRef<HTMLAnchorElement | null>(null);

  const filtered = useMemo(() => {
    const normQ = normalizeVietnamese(query);
    return lessons.filter((l) => {
      const qCount = questionCountByLesson.get(l.stt)?.total ?? 0;
      const hasContent = l.theory_markdown.trim().length > 0 || qCount > 0;
      if (filter === 'uncertain' && !l.is_uncertain) return false;
      if (filter === 'has_content' && !hasContent) return false;
      if (!normQ) return true;
      const hay = normalizeVietnamese(`${l.stt} ${l.lesson_code} ${l.title}`);
      return hay.includes(normQ);
    });
  }, [lessons, questionCountByLesson, query, filter]);

  const uncertainCount = useMemo(
    () => lessons.filter((l) => l.is_uncertain).length,
    [lessons]
  );

  useEffect(() => {
    if (!collapsed && activeDesktopRef.current) {
      activeDesktopRef.current.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    }
  }, [currentStt, collapsed]);

  useEffect(() => {
    if (mobileOpen && activeMobileRef.current) {
      setTimeout(() => {
        activeMobileRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      }, 60);
    }
  }, [mobileOpen, currentStt]);

  const renderPanelContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-slate-200/80 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <List className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            Danh sách {lessons.length} bài
          </div>
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Đóng danh sách bài"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Thu gọn cột danh sách bài"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhảy tới STT (vd: 196), M03..."
            className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1">
          {[
            { id: 'all' as QuickFilter, label: 'Tất cả' },
            { id: 'uncertain' as QuickFilter, label: `Chưa chắc (${uncertainCount})` },
            { id: 'has_content' as QuickFilter, label: 'Đã có bài' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                'px-1.5 py-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer truncate',
                filter === f.id
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {filtered.length === 0 ? (
          <p className="p-4 text-center text-xs text-slate-500">Không có bài học khớp bộ lọc.</p>
        ) : (
          filtered.map((l) => {
            const qCount = questionCountByLesson.get(l.stt)?.total ?? 0;
            const hasContent = l.theory_markdown.trim().length > 0 || qCount > 0;
            const isCurrent = l.stt === currentStt;
            return (
              <SwitcherRow
                key={l.stt}
                lesson={l}
                active={isCurrent}
                hasContent={hasContent}
                onSelect={isMobile ? onCloseMobile : undefined}
                rowRef={isCurrent ? (isMobile ? activeMobileRef : activeDesktopRef) : undefined}
              />
            );
          })
        )}
      </div>

      <div className="p-2.5 border-t border-slate-200/80 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            if (isMobile) onCloseMobile();
            setAddModalOpen(true);
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-dashed border-teal-400 dark:border-teal-700 bg-teal-50/50 dark:bg-teal-950/30 hover:bg-teal-100/70 text-teal-800 dark:text-teal-300 text-xs font-semibold cursor-pointer transition-colors"
        >
          <BookPlus className="w-3.5 h-3.5" />
          + Thêm bài học mới
        </button>
      </div>
    </div>
  );

  return (
    <>
      <AddCustomLessonModal open={addModalOpen} onClose={() => setAddModalOpen(false)} />
      {/* Desktop / iPad Collapsible Sidebar */}
      <aside className="hidden lg:block shrink-0">
        {collapsed ? (
          <div className="sticky top-6">
            <button
              id="btn-expand-lesson-switcher"
              type="button"
              onClick={onToggleCollapse}
              title="Mở thanh danh sách 321 bài học"
              className="w-10 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex flex-col items-center gap-2 text-slate-600 dark:text-slate-300 hover:border-teal-500 hover:text-teal-700 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              <span className="text-[10px] font-mono font-bold [writing-mode:vertical-rl] rotate-180 tracking-wider">
                321 BÀI
              </span>
            </button>
          </div>
        ) : (
          <div className="sticky top-6 w-64 h-[calc(100vh-4.5rem)] rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
            {renderPanelContent(false)}
          </div>
        )}
      </aside>

      {/* Mobile Bottom-Sheet / Slide-Over Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-start"
          onClick={onCloseMobile}
        >
          <div
            className="w-[86vw] max-w-xs h-full bg-white dark:bg-slate-900 shadow-2xl border-r border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            {renderPanelContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
