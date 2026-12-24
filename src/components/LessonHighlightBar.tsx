'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, Highlighter, Sparkles, Trash2, X } from 'lucide-react';

export interface LessonHighlightItem {
  id: string;
  text: string;
  context?: string;
  sectionTitle?: string;
  createdAt: number;
}

export interface LessonClozeItem {
  id: string;
  text: string;
  context?: string;
  sectionTitle?: string;
  createdAt: number;
}

const HIGHLIGHTS_STORAGE_KEY = 'hmu_lesson_highlights_v1';
const CLOZES_STORAGE_KEY = 'hmu_lesson_clozes_v1';

export function loadLessonHighlights(lessonStt: string): LessonHighlightItem[] {
  try {
    const raw = localStorage.getItem(HIGHLIGHTS_STORAGE_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, LessonHighlightItem[]>;
    return Array.isArray(map?.[lessonStt]) ? map[lessonStt] : [];
  } catch {
    return [];
  }
}

export function saveLessonHighlights(lessonStt: string, items: LessonHighlightItem[]) {
  try {
    const raw = localStorage.getItem(HIGHLIGHTS_STORAGE_KEY);
    const map = (raw ? JSON.parse(raw) : {}) as Record<string, LessonHighlightItem[]>;
    map[lessonStt] = items;
    localStorage.setItem(HIGHLIGHTS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function loadLessonClozes(lessonStt: string): LessonClozeItem[] {
  try {
    const raw = localStorage.getItem(CLOZES_STORAGE_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, LessonClozeItem[]>;
    return Array.isArray(map?.[lessonStt]) ? map[lessonStt] : [];
  } catch {
    return [];
  }
}

export function saveLessonClozes(lessonStt: string, items: LessonClozeItem[]) {
  try {
    const raw = localStorage.getItem(CLOZES_STORAGE_KEY);
    const map = (raw ? JSON.parse(raw) : {}) as Record<string, LessonClozeItem[]>;
    map[lessonStt] = items;
    localStorage.setItem(CLOZES_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function loadAllLessonHighlights(): Record<string, LessonHighlightItem[]> {
  try {
    const raw = localStorage.getItem(HIGHLIGHTS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LessonHighlightItem[]>;
  } catch {
    return {};
  }
}

export function loadAllLessonClozes(): Record<string, LessonClozeItem[]> {
  try {
    const raw = localStorage.getItem(CLOZES_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LessonClozeItem[]>;
  } catch {
    return {};
  }
}

function findNearestSectionHeading(root: HTMLElement, node: Node): string | undefined {
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
  if (!el) return undefined;
  const headings = Array.from(root.querySelectorAll('h2, h3'));
  let lastHeading: string | undefined;
  for (const h of headings) {
    const pos = h.compareDocumentPosition(el);
    if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
      lastHeading = (h.textContent || '').trim();
    } else {
      break;
    }
  }
  return lastHeading;
}

function extractSurroundingContext(node: Node, selectedText: string): string | undefined {
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
  const block = el?.closest('p, li, td, blockquote');
  if (!block) return undefined;
  const full = (block.textContent || '').replace(/\s+/g, ' ').trim();
  if (!full || full.length <= selectedText.length + 4) return undefined;
  if (full.length <= 240) return full;
  const idx = full.indexOf(selectedText);
  if (idx === -1) return full.slice(0, 240) + '…';
  const start = Math.max(0, idx - 85);
  const end = Math.min(full.length, idx + selectedText.length + 100);
  return `${start > 0 ? '…' : ''}${full.slice(start, end)}${end < full.length ? '…' : ''}`;
}

function wrapFirstMatchingTextNode(
  root: HTMLElement,
  needle: string,
  skipSelector: string,
  createWrapper: () => HTMLElement
): boolean {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parentEl = node.parentElement;
      if (!parentEl) return NodeFilter.FILTER_REJECT;
      if (parentEl.closest(skipSelector)) {
        return NodeFilter.FILTER_REJECT;
      }
      if (!node.nodeValue || !node.nodeValue.includes(needle)) {
        return NodeFilter.FILTER_SKIP;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const matchNode = walker.nextNode() as Text | null;
  if (!matchNode || !matchNode.nodeValue) return false;
  const idx = matchNode.nodeValue.indexOf(needle);
  if (idx === -1) return false;

  const range = document.createRange();
  range.setStart(matchNode, idx);
  range.setEnd(matchNode, idx + needle.length);
  const wrapper = createWrapper();
  try {
    range.surroundContents(wrapper);
    return true;
  } catch {
    return false;
  }
}

export interface SelectionPayload {
  text: string;
  context?: string;
  sectionTitle?: string;
}

interface LessonHighlightToolbarProps {
  containerRef: React.RefObject<HTMLElement | null>;
  highlights: LessonHighlightItem[];
  clozes: LessonClozeItem[];
  autoClozeActive: boolean;
  clozeRevealTick?: { mode: 'reveal' | 'hide'; seq: number } | null;
  onAddHighlight: (payload: SelectionPayload) => void;
  onAddCloze: (payload: SelectionPayload) => void;
  onAskAiSelection: (text: string) => void;
}

/**
 * Safe non-destructive DOM highlighter & Active Recall Cloze engine:
 * - NEVER modifies stored Markdown, KaTeX math, or Mermaid diagrams
 * - Supports Yellow Highlights + User-Selected Custom Cloze + Auto-Cloze on bold keywords
 * - Captures surrounding full sentence + nearest heading for review clarity
 */
export function LessonHighlightToolbar({
  containerRef,
  highlights,
  clozes,
  autoClozeActive,
  clozeRevealTick,
  onAddHighlight,
  onAddCloze,
  onAskAiSelection,
}: LessonHighlightToolbarProps) {
  const [selectionPopup, setSelectionPopup] = useState<{
    text: string;
    context?: string;
    sectionTitle?: string;
    top: number;
    left: number;
  } | null>(null);

  // Non-destructively apply Custom Cloze masks & Yellow Highlights inside containerRef
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    // 1. Unwrap any previously injected custom cloze or highlight wrappers cleanly
    const unwrapAll = (selector: string) => {
      const nodes = root.querySelectorAll(selector);
      nodes.forEach((el) => {
        const parent = el.parentNode;
        if (!parent) return;
        while (el.firstChild) {
          parent.insertBefore(el.firstChild, el);
        }
        parent.removeChild(el);
        parent.normalize();
      });
    };

    unwrapAll('span[data-hmu-cloze="1"]');
    unwrapAll('mark[data-hmu-hl="1"]');

    // 2. Apply User-Selected Custom Cloze spans FIRST (higher interactive priority)
    for (const item of clozes) {
      const needle = item.text.trim();
      if (needle.length < 2) continue;
      wrapFirstMatchingTextNode(
        root,
        needle,
        '.katex, pre, code, svg, button, script, style, span[data-hmu-cloze="1"]',
        () => {
          const span = document.createElement('span');
          span.setAttribute('data-hmu-cloze', '1');
          span.setAttribute('data-cloze-id', item.id);
          span.setAttribute('title', 'Chạm để lật đáp án / che lại');
          span.className = 'hmu-custom-cloze';
          return span;
        }
      );
    }

    // 3. Apply Yellow Highlights (skip existing custom cloze & highlight marks)
    for (const item of highlights) {
      const needle = item.text.trim();
      if (needle.length < 2) continue;
      wrapFirstMatchingTextNode(
        root,
        needle,
        '.katex, pre, code, svg, mark, button, script, style, span[data-hmu-cloze="1"]',
        () => {
          const mark = document.createElement('mark');
          mark.setAttribute('data-hmu-hl', '1');
          mark.className = 'hmu-user-highlight';
          return mark;
        }
      );
    }
  }, [containerRef, highlights, clozes]);

  // Reset revealed state when autoClozeActive turns off
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    if (!autoClozeActive) {
      root.querySelectorAll('strong.hmu-cloze-revealed').forEach((el) => {
        el.classList.remove('hmu-cloze-revealed');
      });
    }
  }, [containerRef, autoClozeActive]);

  // Bulk Reveal All / Hide All trigger
  useEffect(() => {
    if (!clozeRevealTick) return;
    const root = containerRef.current;
    if (!root) return;
    const targets = root.querySelectorAll(
      'span[data-hmu-cloze="1"], .medical-prose p strong, .medical-prose li strong, .medical-prose td strong, .medical-prose blockquote strong'
    );
    targets.forEach((el) => {
      if (clozeRevealTick.mode === 'reveal') {
        el.classList.add('hmu-cloze-revealed');
      } else {
        el.classList.remove('hmu-cloze-revealed');
      }
    });
  }, [containerRef, clozeRevealTick]);

  // Delegated tap/click handler to flip individual Custom Cloze or Auto-Cloze chips
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const customCloze = target.closest('span[data-hmu-cloze="1"]');
      if (customCloze) {
        e.preventDefault();
        customCloze.classList.toggle('hmu-cloze-revealed');
        return;
      }

      if (autoClozeActive) {
        const strongEl = target.closest('strong');
        if (strongEl && strongEl.closest('p, li, td, blockquote') && !strongEl.closest('.katex')) {
          e.preventDefault();
          strongEl.classList.toggle('hmu-cloze-revealed');
        }
      }
    };

    root.addEventListener('click', handleClick);
    return () => root.removeEventListener('click', handleClick);
  }, [containerRef, autoClozeActive]);

  // Show floating toolbar when user selects text inside the lecture
  useEffect(() => {
    const checkSelection = () => {
      const root = containerRef.current;
      const sel = window.getSelection();
      if (!root || !sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelectionPopup(null);
        return;
      }

      const text = sel.toString().replace(/\s+/g, ' ').trim();
      if (text.length < 2 || text.length > 420) {
        setSelectionPopup(null);
        return;
      }

      const range = sel.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) {
        setSelectionPopup(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSelectionPopup(null);
        return;
      }

      const context = extractSurroundingContext(range.commonAncestorContainer, text);
      const sectionTitle = findNearestSectionHeading(root, range.commonAncestorContainer);

      const top = Math.max(64, rect.top - 52);
      const left = Math.min(window.innerWidth - 155, Math.max(155, rect.left + rect.width / 2));
      setSelectionPopup({ text, context, sectionTitle, top, left });
    };

    const onMouseUp = () => setTimeout(checkSelection, 25);
    const onSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) setSelectionPopup(null);
    };

    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('touchend', onMouseUp);
    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('touchend', onMouseUp);
      document.removeEventListener('selectionchange', onSelectionChange);
    };
  }, [containerRef]);

  if (!selectionPopup || typeof document === 'undefined') return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: `${selectionPopup.top}px`,
        left: `${selectionPopup.left}px`,
        transform: 'translateX(-50%)',
      }}
      className="z-[95] inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/95 text-white px-1.5 py-1 shadow-xl backdrop-blur-md max-w-[96vw]"
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        onClick={() => {
          onAddCloze({
            text: selectionPopup.text,
            context: selectionPopup.context,
            sectionTitle: selectionPopup.sectionTitle,
          });
          window.getSelection()?.removeAllRanges();
          setSelectionPopup(null);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
      >
        <EyeOff className="w-3.5 h-3.5 text-sky-300" />
        Che Cloze
      </button>
      <button
        type="button"
        onClick={() => {
          onAddHighlight({
            text: selectionPopup.text,
            context: selectionPopup.context,
            sectionTitle: selectionPopup.sectionTitle,
          });
          window.getSelection()?.removeAllRanges();
          setSelectionPopup(null);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
      >
        <Highlighter className="w-3.5 h-3.5 text-amber-300" />
        Tô vàng
      </button>
      <button
        type="button"
        onClick={() => {
          onAskAiSelection(selectionPopup.text);
          window.getSelection()?.removeAllRanges();
          setSelectionPopup(null);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0f3d82] hover:bg-[#1a52a8] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
      >
        <Sparkles className="w-3.5 h-3.5" />
        Hỏi AI
      </button>
      <button
        type="button"
        onClick={() => setSelectionPopup(null)}
        aria-label="Đóng"
        className="p-1 text-slate-400 hover:text-white cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>,
    document.body
  );
}

function renderContextWithHighlight(
  context: string | undefined,
  phrase: string,
  isCloze: boolean,
  revealed: boolean
): React.ReactNode {
  if (!context) {
    return isCloze ? (
      <span
        className={
          revealed
            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 px-1.5 py-0.5 rounded font-semibold'
            : 'bg-blue-100 dark:bg-blue-950/70 text-transparent border border-dashed border-blue-500 px-2 py-0.5 rounded select-none'
        }
      >
        {phrase}
      </span>
    ) : (
      <span className="bg-amber-200/70 dark:bg-amber-700/40 px-1 rounded">{phrase}</span>
    );
  }

  const idx = context.indexOf(phrase);
  if (idx === -1) {
    return (
      <>
        <span className="text-slate-500 dark:text-slate-400">{context} — </span>
        {renderContextWithHighlight(undefined, phrase, isCloze, revealed)}
      </>
    );
  }

  const before = context.slice(0, idx);
  const after = context.slice(idx + phrase.length);
  return (
    <>
      <span>{before}</span>
      {renderContextWithHighlight(undefined, phrase, isCloze, revealed)}
      <span>{after}</span>
    </>
  );
}

export function LessonHighlightsDrawer({
  highlights,
  clozes,
  onDeleteHighlight,
  onDeleteCloze,
  onAskAi,
}: {
  highlights: LessonHighlightItem[];
  clozes: LessonClozeItem[];
  onDeleteHighlight: (id: string) => void;
  onDeleteCloze: (id: string) => void;
  onAskAi: (text: string) => void;
}) {
  const [peekedClozeIds, setPeekedClozeIds] = useState<Record<string, boolean>>({});

  if (highlights.length === 0 && clozes.length === 0) return null;

  return (
    <div className="space-y-2.5">
      {/* Custom Cloze Self-Test Cards (with full sentence context!) */}
      {clozes.length > 0 && (
        <div className="rounded-2xl border border-blue-200/90 dark:border-blue-800/70 bg-blue-50/45 dark:bg-blue-950/20 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f3d82] dark:text-[#93c5fd]">
              <EyeOff className="w-3.5 h-3.5" />
              Thẻ Che Cloze tự chọn ({clozes.length})
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Chạm vào ô che để tự truy hồi · Hiện đủ câu ngữ cảnh
            </span>
          </div>
          <div className="space-y-1.5">
            {clozes.map((c) => {
              const revealed = Boolean(peekedClozeIds[c.id]);
              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-blue-200/70 dark:border-blue-900/60 bg-white/95 dark:bg-slate-900/90 px-3 py-2 flex items-start justify-between gap-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setPeekedClozeIds((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                    }
                    className="text-left flex-1 space-y-0.5 cursor-pointer"
                  >
                    {c.sectionTitle && (
                      <div className="text-[10.5px] font-semibold text-[#0f3d82]/80 dark:text-blue-400/90">
                        {c.sectionTitle}
                      </div>
                    )}
                    <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                      {renderContextWithHighlight(c.context, c.text, true, revealed)}
                    </p>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setPeekedClozeIds((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                      }
                      title={revealed ? 'Che lại' : 'Lật xem đáp án'}
                      className="p-1 rounded-md text-slate-500 hover:text-[#0f3d82] cursor-pointer"
                    >
                      {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onAskAi(c.context || c.text)}
                      title="Hỏi AI giải thích sâu đoạn này"
                      className="p-1 rounded-md text-[#0f3d82] dark:text-[#93c5fd] hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCloze(c.id)}
                      title="Gỡ Che Cloze này"
                      className="p-1 rounded-md text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Yellow Highlights Drawer (now with full sentence context + section heading!) */}
      {highlights.length > 0 && (
        <div className="rounded-2xl border border-amber-200/90 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
              <Highlighter className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Điểm nhấn đã tô vàng ({highlights.length})
            </div>
            <span className="text-[11px] text-amber-700/80 dark:text-amber-300/70">
              Tự động kèm trọn câu ngữ cảnh để dễ hiểu khi ôn lại
            </span>
          </div>
          <div className="space-y-1.5">
            {highlights.map((h) => (
              <div
                key={h.id}
                className="rounded-xl border border-amber-200/70 dark:border-amber-900/60 bg-white/95 dark:bg-slate-900/90 px-3 py-2 flex items-start justify-between gap-2 text-xs"
              >
                <div className="flex-1 space-y-0.5">
                  {h.sectionTitle && (
                    <div className="text-[10.5px] font-semibold text-amber-800/80 dark:text-amber-300/80">
                      {h.sectionTitle}
                    </div>
                  )}
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {renderContextWithHighlight(h.context, h.text, false, true)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAskAi(h.context || h.text)}
                    title="Hỏi AI giải thích sâu đoạn này"
                    className="p-1 rounded-md text-[#0f3d82] dark:text-[#93c5fd] hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHighlight(h.id)}
                    title="Xóa điểm nhấn này"
                    className="p-1 rounded-md text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
