'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  FileText,
  HelpCircle,
  Search,
  Stethoscope,
  StickyNote,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, normalizeVietnamese } from '@/lib/utils';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
}

interface SearchHit {
  id: string;
  kind: 'lesson' | 'theory' | 'question' | 'case' | 'note';
  lessonStt: string;
  lessonCode: string;
  lessonTitle: string;
  snippet: string;
  targetTab: 'theory' | 'quiz' | 'cases';
}

function extractSnippet(text: string, normQuery: string): string {
  const clean = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  const normText = normalizeVietnamese(clean);
  const idx = normText.indexOf(normQuery);
  if (idx === -1) return clean.slice(0, 140);
  const start = Math.max(0, idx - 45);
  const end = Math.min(clean.length, idx + normQuery.length + 95);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

export function GlobalSearchModal({ open, onClose }: GlobalSearchModalProps) {
  const router = useRouter();
  const { lessons, questions, lessonMap } = useApp();
  const [query, setQuery] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | 'theory' | 'question' | 'note'>('all');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo<SearchHit[]>(() => {
    const q = normalizeVietnamese(query.trim());
    if (q.length < 2) return [];

    const hits: SearchHit[] = [];
    const MAX_HITS = 40;

    // 1. Match lesson title / STT / code + full theory markdown + personal notes
    for (const l of lessons) {
      if (hits.length >= MAX_HITS) break;
      const metaHay = normalizeVietnamese(`${l.stt} ${l.lesson_code} ${l.title}`);
      const titleMatch = metaHay.includes(q);
      const hasTheory = l.theory_markdown.trim().length > 0;
      const theoryMatch = hasTheory && normalizeVietnamese(l.theory_markdown).includes(q);

      if ((filterKind === 'all' || filterKind === 'theory') && (titleMatch || theoryMatch)) {
        hits.push({
          id: `l-${l.stt}`,
          kind: theoryMatch && !titleMatch ? 'theory' : 'lesson',
          lessonStt: l.stt,
          lessonCode: l.lesson_code,
          lessonTitle: l.title,
          snippet: theoryMatch
            ? extractSnippet(l.theory_markdown, q)
            : hasTheory
              ? 'Bài giảng lý thuyết đã sẵn sàng'
              : 'Mở bài học để xem hoặc soạn lý thuyết',
          targetTab: 'theory',
        });
      }

      if (
        (filterKind === 'all' || filterKind === 'note') &&
        l.user_notes.trim().length > 0 &&
        normalizeVietnamese(l.user_notes).includes(q)
      ) {
        hits.push({
          id: `n-${l.stt}`,
          kind: 'note',
          lessonStt: l.stt,
          lessonCode: l.lesson_code,
          lessonTitle: l.title,
          snippet: extractSnippet(l.user_notes, q),
          targetTab: 'theory',
        });
      }
    }

    // 2. Match questions (MCQ, True/False, Clinical Cases)
    if (filterKind === 'all' || filterKind === 'question') {
      for (const question of questions) {
        if (hits.length >= MAX_HITS) break;
        const lesson = lessonMap.get(question.lesson_stt);
        let combined = question.stem;
        if (question.type === 'MCQ_SINGLE') {
          combined += ' ' + question.payload.options.map((o) => o.text).join(' ') + ' ' + question.payload.explanation;
        } else if (question.type === 'TRUE_FALSE_GROUP') {
          combined +=
            ' ' +
            question.payload.statements.map((s) => `${s.text} ${s.explanation}`).join(' ') +
            ' ' +
            (question.payload.summary_explanation || '');
        } else if (question.type === 'CLINICAL_CASE') {
          combined +=
            ' ' +
            question.payload.patient_summary +
            ' ' +
            question.payload.vignette_markdown +
            ' ' +
            question.payload.sub_questions.map((sq) => `${sq.stem} ${sq.explanation}`).join(' ');
        }

        if (normalizeVietnamese(combined).includes(q)) {
          hits.push({
            id: `q-${question.id}`,
            kind: question.type === 'CLINICAL_CASE' ? 'case' : 'question',
            lessonStt: question.lesson_stt,
            lessonCode: lesson?.lesson_code || '',
            lessonTitle: lesson?.title || `Bài ${question.lesson_stt}`,
            snippet: extractSnippet(combined, q),
            targetTab: question.type === 'CLINICAL_CASE' ? 'cases' : 'quiz',
          });
        }
      }
    }

    return hits;
  }, [query, filterKind, lessons, questions, lessonMap]);

  if (!open || typeof document === 'undefined') return null;

  const handleSelectHit = (hit: SearchHit) => {
    try {
      const key = 'hmu_lesson_reading_pos_v1';
      const raw = localStorage.getItem(key);
      const map = raw ? (JSON.parse(raw) as Record<string, Record<string, unknown>>) : {};
      const prev = map[hit.lessonStt] || {};
      map[hit.lessonStt] = {
        ...prev,
        activeTab: hit.targetTab,
        updatedAt: Date.now(),
      };
      localStorage.setItem(key, JSON.stringify(map));
    } catch {}
    onClose();
    router.push(`/lessons/${hit.lessonStt}`);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm toàn cục 321 bài học"
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-[2px] flex items-start justify-center p-3 sm:p-6 pt-[8vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800">
          <Search className="w-4.5 h-4.5 text-[#0f3d82] dark:text-[#93c5fd] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm xuyên 321 bài lý thuyết, câu hỏi, ghi chú (vd: Cushing, tăng kali, GCS)..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Scope Filter Pills */}
        <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-slate-50/70 dark:bg-slate-900/60">
          {[
            { id: 'all' as const, label: 'Tất cả' },
            { id: 'theory' as const, label: 'Lý thuyết' },
            { id: 'question' as const, label: 'Câu hỏi & Case' },
            { id: 'note' as const, label: 'Ghi chú cá nhân' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterKind(f.id)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors',
                filterKind === f.id
                  ? 'bg-[#0f3d82] text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {query.trim().length < 2 ? (
            <div className="p-8 text-center space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-slate-700 dark:text-slate-200">
                Tra cứu nhanh toàn bộ kho kiến thức HMU (0 token AI)
              </p>
              <p>Gõ ít nhất 2 ký tự (vd: <em>vancomycin</em>, <em>tam chứng Cushing</em>, <em>thần kinh quay</em>, <em>M01.01</em>...)</p>
            </div>
          ) : results.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Không tìm thấy kết quả khớp với <strong>&ldquo;{query}&rdquo;</strong>.
            </div>
          ) : (
            results.map((hit) => {
              const Icon =
                hit.kind === 'question'
                  ? HelpCircle
                  : hit.kind === 'case'
                    ? Stethoscope
                    : hit.kind === 'note'
                      ? StickyNote
                      : hit.kind === 'theory'
                        ? FileText
                        : BookOpen;
              const badgeLabel =
                hit.kind === 'question'
                  ? 'Trắc nghiệm'
                  : hit.kind === 'case'
                    ? 'Case LS'
                    : hit.kind === 'note'
                      ? 'Ghi chú'
                      : hit.kind === 'theory'
                        ? 'Trong Lý thuyết'
                        : 'Bài học';
              return (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => handleSelectHit(hit)}
                  className="w-full text-left px-4 py-3 hover:bg-[#f0f5ff]/70 dark:hover:bg-slate-800/70 transition-colors flex items-start gap-3 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0f3d82] dark:text-[#93c5fd] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-[#0f3d82] dark:text-[#93c5fd]">
                        {hit.lessonStt} · {hit.lessonCode}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {badgeLabel}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {hit.lessonTitle}
                    </div>
                    {hit.snippet && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {hit.snippet}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
