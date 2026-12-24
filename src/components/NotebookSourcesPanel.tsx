'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Crown,
  FileText,
  FileUp,
  GitMerge,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Video,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, generateId } from '@/lib/utils';
import { safeClinicalPost } from '@/lib/clinicalFetch';
import { DEFAULT_THEORY_MODEL } from '@/lib/geminiModels';
import type { Lesson, LessonSource } from '@/types';

interface NotebookSourcesPanelProps {
  lesson: Lesson;
  aiLoading: string | null;
  hasPromptOrSourceChanged?: boolean;
  onCancelStream?: () => void;
  onRunSynthesis: (
    mode: 'synthesize_sources' | 'deep_theory' | 'merge_theory' | 'resume_theory',
    mergeDraft?: string
  ) => Promise<void>;
}

/**
 * Lightweight browser DOCX XML text extractor (no external library needed).
 * Extracts readable text from word/document.xml inside .docx ZIP archives or falls back gracefully.
 */
async function extractDocxText(file: File): Promise<string> {
  try {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const raw = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const xmlMatches = raw.match(/<w:t[^>]*>([^<]+)<\/w:t>/g);
    if (xmlMatches && xmlMatches.length > 0) {
      return xmlMatches
        .map((m) => m.replace(/<[^>]+>/g, ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 20000);
    }
    return `[Tệp DOCX đính kèm: ${file.name} (${Math.round(file.size / 1024)} KB) — Khuyên xuất sang PDF hoặc dán văn bản để AI đọc trọn vẹn 100% bảng biểu]`;
  } catch {
    return `[Tệp DOCX: ${file.name}]`;
  }
}

export function NotebookSourcesPanel({
  lesson,
  aiLoading,
  hasPromptOrSourceChanged = false,
  onCancelStream,
  onRunSynthesis,
}: NotebookSourcesPanelProps) {
  const {
    settings,
    canUseNotebookLmSources,
    updateLessonPatch,
    showToast,
  } = useApp();

  const [expanded, setExpanded] = useState(false);
  const [promptPanelOpen, setPromptPanelOpen] = useState(false);
  const [youtubeUrl, setVideoUrl] = useState('');
  const [youtubeLoading, setVideoLoading] = useState(false);
  const [textTitle, setTextTitle] = useState('');
  const [textBody, setTextBody] = useState('');
  const [showTextAdder, setShowTextAdder] = useState(false);
  const [showMergeBox, setShowMergeBox] = useState(false);
  const [mergeDraft, setMergeDraft] = useState('');

  const visualSources = (lesson.sources || []).filter((s) => s.id.startsWith('vis_'));
  const sources = (lesson.sources || []).filter((s) => !s.id.startsWith('vis_'));
  const useCustomPrompt = Boolean(lesson.use_custom_prompt);
  const customPrompt = lesson.custom_prompt || '';

  const saveSources = async (nextRefSources: LessonSource[]) => {
    await updateLessonPatch(lesson.stt, { sources: [...visualSources, ...nextRefSources] });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const added: LessonSource[] = [];

    for (const file of files) {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.txt') || lower.endsWith('.md')) {
        const content = await file.text();
        added.push({
          id: generateId('src'),
          kind: 'text',
          title: file.name,
          content: content.slice(0, 24000),
          mime_type: file.type || 'text/plain',
          size_bytes: file.size,
          created_at: new Date().toISOString(),
        });
      } else if (lower.endsWith('.docx')) {
        const content = await extractDocxText(file);
        added.push({
          id: generateId('src'),
          kind: 'docx',
          title: file.name,
          content,
          mime_type: file.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          size_bytes: file.size,
          created_at: new Date().toISOString(),
        });
      } else if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        if (file.size > 5 * 1024 * 1024) {
          showToast(`File "${file.name}" lớn hơn 5MB — vui lòng nén nhẹ hơn hoặc cắt đúng chương bài học.`, 'error');
          continue;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Không thể đọc file PDF.'));
          reader.readAsDataURL(file);
        });
        added.push({
          id: generateId('src'),
          kind: 'pdf',
          title: file.name,
          data_url: dataUrl,
          mime_type: 'application/pdf',
          size_bytes: file.size,
          created_at: new Date().toISOString(),
        });
      } else if (file.type.startsWith('image/')) {
        if (file.size > 4 * 1024 * 1024) {
          showToast(`Ảnh "${file.name}" lớn hơn 4MB — hãy chọn ảnh nhẹ hơn.`, 'error');
          continue;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Không thể đọc ảnh.'));
          reader.readAsDataURL(file);
        });
        added.push({
          id: generateId('src'),
          kind: 'image',
          title: file.name,
          data_url: dataUrl,
          mime_type: file.type,
          size_bytes: file.size,
          created_at: new Date().toISOString(),
        });
      } else {
        showToast(`Định dạng "${file.name}" chưa hỗ trợ. Hỗ trợ: PDF, DOCX, TXT, MD và Ảnh.`, 'error');
      }
    }

    if (added.length > 0) {
      await saveSources([...sources, ...added]);
      showToast(`Đã nạp ${added.length} nguồn tài liệu vào bài ${lesson.stt}! Bài cũ vẫn giữ nguyên cho đến khi bạn bấm Tạo lại/Gộp.`, 'success');
    }
    e.target.value = '';
  };

  const handleAddVideo = async () => {
    if (!youtubeUrl.trim()) return;
    setVideoLoading(true);
    try {
      const data = await safeClinicalPost<{
        title?: string;
        transcript?: string;
        warning?: string;
        wordCount?: number;
      }>('/api/sources/youtube', { url: youtubeUrl.trim() });

      const nextSource: LessonSource = {
        id: generateId('src'),
        kind: 'youtube',
        title: data.title || 'Bài giảng YouTube',
        url: youtubeUrl.trim(),
        content: data.transcript || '',
        created_at: new Date().toISOString(),
      };
      await saveSources([...sources, nextSource]);
      setVideoUrl('');
      showToast(
        data.warning
          ? `Đã thêm video YouTube (${data.warning})`
          : `Đã bóc phụ đề YouTube (${data.wordCount} từ) — tiết kiệm tối đa token AI!`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi bóc phụ đề YouTube.', 'error');
    } finally {
      setVideoLoading(false);
    }
  };

  const handleAddTextSource = async () => {
    if (!textBody.trim()) return;
    const nextSource: LessonSource = {
      id: generateId('src'),
      kind: 'text',
      title: textTitle.trim() || `Bản nháp #${sources.length + 1}`,
      content: textBody.trim().slice(0, 24000),
      created_at: new Date().toISOString(),
    };
    await saveSources([...sources, nextSource]);
    setTextTitle('');
    setTextBody('');
    setShowTextAdder(false);
    showToast('Đã lưu nguồn văn bản / bản nháp AI vào kho bài học.', 'success');
  };

  const handleRemoveSource = async (id: string) => {
    await saveSources(sources.filter((s) => s.id !== id));
    showToast('Đã xóa nguồn tài liệu.', 'info');
  };

  const isTheoryStreaming =
    aiLoading === 'deep_theory' ||
    aiLoading === 'synthesize_sources' ||
    aiLoading === 'merge_theory' ||
    aiLoading === 'resume_theory';

  return (
    <div className="space-y-2.5">
      {/* EXPLICIT PROMPT/SOURCE CHANGE GUARD BANNER — NEVER OVERWRITES EXISTING LECTURE AUTOMATICALLY! */}
      {hasPromptOrSourceChanged && !isTheoryStreaming && (
        <div
          id="prompt-change-guard-banner"
          className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
              <strong>Prompt hoặc nguồn tài liệu của bài này vừa thay đổi.</strong> Bài giảng cũ bên dưới{' '}
              <strong>vẫn được giữ nguyên 100%</strong>. Chỉ khi bạn chủ động bấm nút bên cạnh, hệ thống mới tạo lại hoặc gộp kiến thức mới.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              id="btn-regenerate-new-prompt"
              type="button"
              disabled={aiLoading !== null}
              onClick={() => onRunSynthesis(sources.length > 0 ? 'synthesize_sources' : 'deep_theory')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-xs font-bold cursor-pointer shadow-2xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Tạo lại theo Prompt mới
            </button>
            <button
              id="btn-merge-new-prompt"
              type="button"
              disabled={aiLoading !== null}
              onClick={() => onRunSynthesis('merge_theory')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 text-xs font-semibold cursor-pointer"
            >
              <GitMerge className="w-3.5 h-3.5" />
              Cập nhật &amp; Gộp kiến thức mới
            </button>
          </div>
        </div>
      )}

      <div
        id="guide-notebook-sources"
        className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden"
      >
        {/* Collapsible Header Strip */}
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 bg-slate-50/70 dark:bg-slate-900/70">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                Nguồn tài liệu chuẩn &amp; AI Soạn bài (Clinical Reasoning)
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300">
                  {sources.length} nguồn
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {settings.theory_model || DEFAULT_THEORY_MODEL} · Streaming 65K
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Nạp PDF, DOCX, ảnh slide, YouTube hoặc tự soạn thẳng từ Prompt v3.0 kể cả khi chưa nạp nguồn
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            {isTheoryStreaming && onCancelStream && (
              <button
                type="button"
                onClick={onCancelStream}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                Dừng stream
              </button>
            )}

            <button
              id="btn-toggle-lesson-prompt"
              type="button"
              onClick={() => {
                setExpanded(true);
                setPromptPanelOpen((v) => !v);
              }}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors',
                useCustomPrompt
                  ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-300 dark:border-sky-800 text-sky-800 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-500'
              )}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {useCustomPrompt ? 'Prompt Riêng' : 'Prompt Toàn cục'}
            </button>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {expanded ? (
                <>
                  Thu gọn <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Mở kho nguồn <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Expanded Body */}
        {expanded && (
          <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 space-y-4">
          {!canUseNotebookLmSources ? (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-sm font-bold text-amber-900 dark:text-amber-200">
                  <Crown className="w-4 h-4 text-amber-600" />
                  Tính năng Kho Nguồn Đa Phương Tiện dành cho gói ULTRA
                </div>
                <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
                  Nâng cấp gói ULTRA để nạp trực tiếp PDF, DOCX, ảnh slide và link YouTube riêng cho từng bài học.
                </p>
              </div>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0"
              >
                <Crown className="w-3.5 h-3.5" />
                Xem gói ULTRA
              </Link>
            </div>
          ) : (
            <>
              {/* 2-Level Prompt Override Box */}
              {promptPanelOpen && (
                <div className="rounded-xl border border-sky-200/80 dark:border-sky-900 bg-sky-50/40 dark:bg-sky-950/25 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-sky-900 dark:text-sky-200">
                      Khung Prompt 2 cấp độ (Toàn cục vs Riêng bài {lesson.stt})
                    </div>
                    <div className="inline-flex rounded-lg border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => updateLessonPatch(lesson.stt, { use_custom_prompt: false })}
                        className={cn(
                          'px-2.5 py-1 rounded-md cursor-pointer transition-colors',
                          !useCustomPrompt
                            ? 'bg-teal-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        )}
                      >
                        Dùng Prompt Toàn cục
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLessonPatch(lesson.stt, { use_custom_prompt: true })}
                        className={cn(
                          'px-2.5 py-1 rounded-md cursor-pointer transition-colors',
                          useCustomPrompt
                            ? 'bg-sky-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        )}
                      >
                        Prompt Riêng bài này
                      </button>
                    </div>
                  </div>

                  {useCustomPrompt ? (
                    <textarea
                      rows={3}
                      value={customPrompt}
                      onChange={(e) => updateLessonPatch(lesson.stt, { custom_prompt: e.target.value })}
                      placeholder='Ví dụ: "Tập trung sâu vào phân độ hình ảnh CT sọ não, tiêu chuẩn phẫu thuật cấp cứu và bảng liều thuốc chống phù não..."'
                      className="w-full rounded-lg border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                    />
                  ) : (
                    <div className="text-xs text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900/70 rounded-lg border border-slate-200/80 dark:border-slate-800 p-2.5 line-clamp-3">
                      <strong>Đang dùng Prompt Toàn cục:</strong>{' '}
                      {settings.global_master_prompt?.slice(0, 260)}...{' '}
                      <Link href="/settings" className="text-teal-700 dark:text-teal-400 underline font-semibold">
                        Sửa trong Cài đặt
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* 4 Multi-Source Upload / Input Controls */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <label className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-500 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors">
                  <FileUp className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  Tải PDF / DOCX / MD
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.docx,.txt,.md"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <label className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-500 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors">
                  <ImagePlus className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  Tải Ảnh / Slide
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setShowTextAdder((v) => !v)}
                  className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-500 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Dán bản nháp / Text
                </button>

                <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden h-9">
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="Dán link YouTube..."
                    className="flex-1 min-w-0 px-2.5 text-xs bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={youtubeLoading || !youtubeUrl.trim()}
                    onClick={handleAddVideo}
                    className="h-full px-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {youtubeLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Video className="w-3.5 h-3.5" />}
                    Lấy
                  </button>
                </div>
              </div>

              {/* Text / Multi-AI Draft Paste Box */}
              {showTextAdder && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2">
                  <input
                    type="text"
                    value={textTitle}
                    onChange={(e) => setTextTitle(e.target.value)}
                    placeholder="Tên nguồn (vd: Bản tóm tắt ChatGPT o3, Phác đồ BV Bạch Mai...)"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                  <textarea
                    rows={4}
                    value={textBody}
                    onChange={(e) => setTextBody(e.target.value)}
                    placeholder="Dán đoạn văn bản, bài giảng hoặc bản nháp Markdown từ ChatGPT / Claude / Gemini vào đây..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTextAdder(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={handleAddTextSource}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Lưu vào kho nguồn
                    </button>
                  </div>
                </div>
              )}

              {/* Attached Sources List */}
              {sources.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-2">
                  {sources.map((src) => (
                    <div
                      key={src.id}
                      className="flex items-start justify-between gap-2 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="mt-0.5 shrink-0">
                          {src.kind === 'youtube' ? (
                            <Video className="w-4 h-4 text-rose-600" />
                          ) : src.kind === 'image' ? (
                            <ImagePlus className="w-4 h-4 text-sky-600" />
                          ) : (
                            <FileText className="w-4 h-4 text-teal-600" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {src.title}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono uppercase">
                            {src.kind}
                            {src.content ? ` · ${src.content.length.toLocaleString('vi-VN')} ký tự` : ''}
                            {src.size_bytes ? ` · ${Math.round(src.size_bytes / 1024)} KB` : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSource(src.id)}
                        aria-label="Xóa nguồn"
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* 3 Clear AI Synthesis & Merge Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  id="btn-ai-synthesize-sources"
                  type="button"
                  disabled={aiLoading !== null || sources.length === 0}
                  onClick={() => onRunSynthesis('synthesize_sources')}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer shadow-2xs"
                >
                  {aiLoading === 'synthesize_sources' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  Soạn bài chuẩn từ nguồn đã nạp ({sources.length})
                </button>

                <button
                  id="btn-ai-deep-theory"
                  type="button"
                  disabled={aiLoading !== null}
                  onClick={() => onRunSynthesis('deep_theory')}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer shadow-2xs"
                >
                  {aiLoading === 'deep_theory' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  AI Tự soạn chuyên sâu (7 phần Clinical Reasoning)
                </button>

                <button
                  id="btn-ai-merge-toggle"
                  type="button"
                  disabled={aiLoading !== null}
                  onClick={() => setShowMergeBox((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 hover:bg-teal-100/70 text-xs font-semibold cursor-pointer"
                >
                  <GitMerge className="w-3.5 h-3.5" />
                  Cập nhật &amp; Gộp kiến thức mới
                </button>
              </div>

              {showMergeBox && (
                <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/25 p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-teal-900 dark:text-teal-200">
                    Dán bản Markdown mới (từ ChatGPT/Claude/phác đồ cập nhật) để AI gộp thông minh vào bài hiện tại mà không làm mất cấu trúc cũ:
                  </div>
                  <textarea
                    rows={4}
                    value={mergeDraft}
                    onChange={(e) => setMergeDraft(e.target.value)}
                    placeholder="Dán nội dung mới cần bổ sung hoặc gộp vào bài hiện tại..."
                    className="w-full rounded-lg border border-teal-200 dark:border-teal-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowMergeBox(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                    >
                      Đóng
                    </button>
                    <button
                      type="button"
                      disabled={aiLoading !== null || (!mergeDraft.trim() && sources.length === 0)}
                      onClick={async () => {
                        await onRunSynthesis('merge_theory', mergeDraft);
                        setMergeDraft('');
                        setShowMergeBox(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
                    >
                      {aiLoading === 'merge_theory' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <GitMerge className="w-3.5 h-3.5" />
                      )}
                      Tiến hành Gộp kiến thức
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
