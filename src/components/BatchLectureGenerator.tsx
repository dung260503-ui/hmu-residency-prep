'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Square,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MODULES_18, getModuleCodeFromLessonCode } from '@/data/curriculum_meta';
import { BSNT_2026_SECTIONS, CCHN_128_SECTIONS } from '@/data/exam_curricula';
import { buildLessonMetadataContext, formatMetadataPromptBlock } from '@/lib/lessonMetadata';
import { validateLectureQuality } from '@/lib/lectureValidator';
import { buildSafeApiHeaders } from '@/lib/clinicalFetch';
import { DEFAULT_THEORY_MODEL } from '@/lib/geminiModels';
import {
  DEFAULT_GLOBAL_MASTER_PROMPT,
  computeShortHash,
  computeSourcesSignature,
} from '@/lib/saasConfig';
import { cn } from '@/lib/utils';
import type { Lesson } from '@/types';

type BatchScope = 'all_empty' | 'bsnt2026' | 'cchn128' | 'module' | 'range';

interface BatchResultRow {
  stt: string;
  lesson_code: string;
  title: string;
  status: 'pending' | 'running' | 'done' | 'error' | 'skipped';
  wordCount?: number;
  score?: number;
  validatorStatus?: 'pass' | 'warning' | 'incomplete';
  message?: string;
}

export function BatchLectureGenerator() {
  const {
    lessons,
    settings,
    geminiApiKey,
    updateLessonPatch,
    showToast,
  } = useApp();

  const [scope, setScope] = useState<BatchScope>('bsnt2026');
  const [selectedModule, setSelectedModule] = useState<string>('M03');
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(20);
  const [skipExisting, setSkipExisting] = useState<boolean>(true);

  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [currentStt, setCurrentStt] = useState<string | null>(null);
  const [currentLiveWords, setCurrentLiveWords] = useState<number>(0);
  const [results, setResults] = useState<BatchResultRow[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const stopFlagRef = useRef(false);
  const pauseFlagRef = useRef(false);

  const bsntSttSet = useMemo(() => {
    const set = new Set<string>();
    for (const sec of BSNT_2026_SECTIONS) {
      for (const entry of sec.entries) {
        for (const s of entry.lessonStts) set.add(s);
      }
    }
    return set;
  }, []);

  const cchnSttSet = useMemo(() => {
    const set = new Set<string>();
    for (const sec of CCHN_128_SECTIONS) {
      for (const entry of sec.entries) {
        for (const s of entry.lessonStts) set.add(s);
      }
    }
    return set;
  }, []);

  const validLessonCodes = useMemo(
    () => new Set(lessons.map((l) => l.lesson_code)),
    [lessons]
  );

  const targetLessons = useMemo<Lesson[]>(() => {
    let base: Lesson[] = [];
    if (scope === 'all_empty') {
      base = lessons.filter((l) => !l.theory_markdown.trim());
    } else if (scope === 'bsnt2026') {
      base = lessons.filter((l) => bsntSttSet.has(l.stt));
    } else if (scope === 'cchn128') {
      base = lessons.filter((l) => cchnSttSet.has(l.stt));
    } else if (scope === 'module') {
      base = lessons.filter((l) => getModuleCodeFromLessonCode(l.lesson_code) === selectedModule);
    } else {
      const lo = Math.min(rangeStart, rangeEnd);
      const hi = Math.max(rangeStart, rangeEnd);
      base = lessons.filter((l) => {
        const n = parseInt(l.stt, 10);
        return n >= lo && n <= hi;
      });
    }
    return skipExisting ? base.filter((l) => !l.theory_markdown.trim()) : base;
  }, [lessons, scope, bsntSttSet, cchnSttSet, selectedModule, rangeStart, rangeEnd, skipExisting]);

  const updateRow = (stt: string, patch: Partial<BatchResultRow>) => {
    setResults((prev) => prev.map((r) => (r.stt === stt ? { ...r, ...patch } : r)));
  };

  const handleStartBatch = async () => {
    if (running || targetLessons.length === 0) return;

    const queue = [...targetLessons];
    setResults(
      queue.map((l) => ({
        stt: l.stt,
        lesson_code: l.lesson_code,
        title: l.title,
        status: 'pending',
      }))
    );

    stopFlagRef.current = false;
    pauseFlagRef.current = false;
    setPaused(false);
    setRunning(true);

    const activeGlobalPrompt = (settings.global_master_prompt || DEFAULT_GLOBAL_MASTER_PROMPT).trim();
    const model = settings.theory_model || DEFAULT_THEORY_MODEL;
    let successCount = 0;

    for (const lesson of queue) {
      if (stopFlagRef.current) break;

      while (pauseFlagRef.current && !stopFlagRef.current) {
        await new Promise((r) => setTimeout(r, 350));
      }
      if (stopFlagRef.current) break;

      setCurrentStt(lesson.stt);
      setCurrentLiveWords(0);
      updateRow(lesson.stt, { status: 'running', message: `Đang stream (${model})...` });

      const controller = new AbortController();
      abortRef.current = controller;

      const effectivePrompt = lesson.use_custom_prompt && lesson.custom_prompt?.trim()
        ? lesson.custom_prompt.trim()
        : activeGlobalPrompt;

      let accumulated = '';
      try {
        const metadataBlock = formatMetadataPromptBlock(
          buildLessonMetadataContext(lesson, lessons)
        );
        const safeHeaders = await buildSafeApiHeaders(geminiApiKey);
        const res = await fetch('/api/ai/generate/stream', {
          method: 'POST',
          headers: safeHeaders,
          body: JSON.stringify({
            mode: 'deep_theory',
            lesson: {
              stt: lesson.stt,
              lesson_code: lesson.lesson_code,
              block_code: lesson.block_code,
              title: lesson.title,
            },
            metadata_block: metadataBlock,
            sources: lesson.sources || [],
            active_prompt: effectivePrompt,
            model,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
          throw new Error(errData.error || `HTTP ${res.status}`);
        }
        if (!res.body) throw new Error('Không nhận được luồng stream.');

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const frames = buf.split('\n\n');
          buf = frames.pop() ?? '';

          for (const frame of frames) {
            const line = frame.split('\n').find((l) => l.trim().startsWith('data:'));
            if (!line) continue;
            const raw = line.trim().slice(5).trim();
            if (!raw) continue;
            try {
              const evt = JSON.parse(raw);
              if (evt.error) throw new Error(String(evt.error));
              if (typeof evt.delta === 'string' && evt.delta) {
                accumulated += evt.delta;
                setCurrentLiveWords(accumulated.trim().split(/\s+/).length);
              }
            } catch (e) {
              if (e instanceof Error && !e.message.includes('JSON')) throw e;
            }
          }
        }

        const cleaned = accumulated
          .replace(/^```(?:markdown)?\s*/i, '')
          .replace(/\s*```$/, '')
          .trim();

        if (!cleaned) throw new Error('AI không trả về nội dung.');

        await updateLessonPatch(lesson.stt, {
          theory_markdown: cleaned,
          last_generated_prompt_hash: computeShortHash(effectivePrompt),
          last_generated_sources_sig: computeSourcesSignature(lesson.sources),
        });

        const report = validateLectureQuality(cleaned, lesson, validLessonCodes);
        successCount += 1;
        updateRow(lesson.stt, {
          status: 'done',
          wordCount: report.wordCount,
          score: report.score,
          validatorStatus: report.overall,
          message:
            report.overall === 'pass'
              ? 'Đạt chuẩn & đã lưu Cloud'
              : report.overall === 'incomplete'
                ? 'Đã lưu (cần bấm Resume trong bài)'
                : 'Đã lưu (có mục cần rà soát)',
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          updateRow(lesson.stt, { status: 'skipped', message: 'Đã dừng bởi người dùng' });
          break;
        }
        const msg = err instanceof Error ? err.message : 'Lỗi không xác định';
        updateRow(lesson.stt, { status: 'error', message: msg });
        // If missing API key or 401/403, stop entire queue instead of failing 300 times
        if (/GEMINI_API_KEY|401|403|API key/i.test(msg)) {
          showToast(`Dừng hàng đợi: ${msg}`, 'error');
          break;
        }
      } finally {
        abortRef.current = null;
      }

      // Polite pause between lessons to stay friendly with Gemini rate limits
      if (!stopFlagRef.current) {
        await new Promise((r) => setTimeout(r, 900));
      }
    }

    setRunning(false);
    setPaused(false);
    setCurrentStt(null);
    if (successCount > 0) {
      showToast(`Hoàn tất biên soạn tự động ${successCount} bài giảng Clinical Reasoning!`, 'success');
    }
  };

  const handleTogglePause = () => {
    pauseFlagRef.current = !pauseFlagRef.current;
    setPaused(pauseFlagRef.current);
  };

  const handleStop = () => {
    stopFlagRef.current = true;
    pauseFlagRef.current = false;
    setPaused(false);
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  const doneCount = results.filter((r) => r.status === 'done').length;
  const pct = results.length > 0 ? Math.round((doneCount / results.length) * 100) : 0;

  return (
    <div id="batch-lecture-generator" className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                AI Tự động Biên soạn Hàng loạt Bài giảng (Batch Clinical Reasoning v3.0)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tự động nạp đúng Metadata từ Database (`STT`, `Mxx.yy`, bài liên quan), gọi Streaming SSE (`16.384 tokens`), kiểm định 12 tiêu chí và lưu từng bài lên Cloud.
            </p>
          </div>
          <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
            Model: {settings.theory_model || DEFAULT_THEORY_MODEL}
          </span>
        </div>

        {!geminiApiKey && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/35 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Chưa nhập GEMINI_API_KEY cá nhân.</strong> Để chạy tạo hàng loạt không giới hạn cho cả 321 bài (hoặc BSNT/CCHN), hãy nhập API Key của bạn trong phần Cài đặt trước.
              </span>
            </div>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Nhập Key tại Cài đặt
            </Link>
          </div>
        )}

        {/* Scope selector */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {(
            [
              { id: 'bsnt2026', label: 'BSNT HMU 2026', desc: `${bsntSttSet.size} bài đề cương` },
              { id: 'cchn128', label: '128 CCHN Quốc gia', desc: `${cchnSttSet.size} bài trọng tâm` },
              { id: 'all_empty', label: 'Tất cả bài chưa có bài', desc: `${lessons.filter((l) => !l.theory_markdown.trim()).length} bài trống` },
              { id: 'module', label: 'Theo Module M01–M18', desc: 'Chọn 1 chuyên ngành' },
              { id: 'range', label: 'Theo dải STT', desc: 'VD: 001 → 040' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={running}
              onClick={() => setScope(opt.id)}
              className={cn(
                'p-3 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50',
                scope === opt.id
                  ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50'
                  : 'border-slate-200 dark:border-slate-800 hover:border-teal-400'
              )}
            >
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{opt.label}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{opt.desc}</div>
            </button>
          ))}
        </div>

        {/* Conditional Sub-Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            {scope === 'module' && (
              <select
                value={selectedModule}
                disabled={running}
                onChange={(e) => setSelectedModule(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                {MODULES_18.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.code} — {m.name}
                  </option>
                ))}
              </select>
            )}

            {scope === 'range' && (
              <div className="flex items-center gap-2 text-xs">
                <span>Từ STT</span>
                <input
                  type="number"
                  min={1}
                  max={lessons.length}
                  disabled={running}
                  value={rangeStart}
                  onChange={(e) => setRangeStart(Math.max(1, Number(e.target.value) || 1))}
                  className="w-18 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 font-mono text-center"
                />
                <span>đến</span>
                <input
                  type="number"
                  min={1}
                  max={lessons.length}
                  disabled={running}
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(Math.max(1, Number(e.target.value) || 1))}
                  className="w-18 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 font-mono text-center"
                />
              </div>
            )}

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={skipExisting}
                disabled={running}
                onChange={(e) => setSkipExisting(e.target.checked)}
                className="rounded text-teal-600 focus:ring-teal-500"
              />
              <span>Bỏ qua bài đã có lý thuyết (an toàn, không ghi đè bài cũ)</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            {!running ? (
              <button
                id="btn-start-batch-generate"
                type="button"
                disabled={targetLessons.length === 0}
                onClick={handleStartBatch}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-45 text-white text-xs font-bold cursor-pointer shadow-2xs"
              >
                <Play className="w-3.5 h-3.5" />
                Chạy tạo hàng loạt ({targetLessons.length} bài)
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {paused ? 'Tiếp tục' : 'Tạm dừng'}
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Dừng hẳn
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Live Queue Progress & Results Table */}
      {results.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Tiến độ hàng đợi: {doneCount}/{results.length} bài ({pct}%)
              {currentStt && (
                <span className="ml-2 text-teal-700 dark:text-teal-400 font-mono">
                  · Đang viết STT {currentStt} ({currentLiveWords.toLocaleString('vi-VN')} từ)
                </span>
              )}
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {results.map((row) => (
              <div key={row.stt} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                    {row.stt}
                  </span>
                  <span className="font-mono text-teal-700 dark:text-teal-400 shrink-0">
                    {row.lesson_code}
                  </span>
                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                    {row.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {row.status === 'running' && (
                    <span className="inline-flex items-center gap-1 text-teal-600 font-semibold">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {row.message}
                    </span>
                  )}
                  {row.status === 'done' && (
                    <>
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {row.wordCount} từ · {row.score}%
                      </span>
                      <Link
                        href={`/lessons/${row.stt}`}
                        className="inline-flex items-center gap-0.5 text-teal-700 dark:text-teal-400 hover:underline font-semibold"
                      >
                        Mở <ExternalLink className="w-3 h-3" />
                      </Link>
                    </>
                  )}
                  {row.status === 'error' && (
                    <span className="text-rose-600 dark:text-rose-400 max-w-[240px] truncate" title={row.message}>
                      Lỗi: {row.message}
                    </span>
                  )}
                  {row.status === 'pending' && <span className="text-slate-400">Đang chờ</span>}
                  {row.status === 'skipped' && <span className="text-slate-400">{row.message}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
