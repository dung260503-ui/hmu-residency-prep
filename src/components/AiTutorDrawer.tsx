'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, Scale, Send, Settings, Sparkles, Trash2, User, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MarkdownViewer } from '@/components/MarkdownViewer';
import { QuestionCritiquePanel } from '@/components/QuestionCritiquePanel';
import { safeClinicalPost } from '@/lib/clinicalFetch';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export function AiTutorDrawer() {
  const { tutorOpen, tutorContext, closeAiTutor, geminiApiKey, settings } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [critiqueOpen, setCritiqueOpen] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const contextSummary = useMemo(() => {
    if (!tutorContext) return '';
    const parts: string[] = [];
    if (tutorContext.lesson) {
      parts.push(
        `Bài học hiện tại: STT ${tutorContext.lesson.stt} | ${tutorContext.lesson.lesson_code} - ${tutorContext.lesson.title}`
      );
      if (tutorContext.lesson.theory_markdown) {
        parts.push(`Trích lược lý thuyết:\n${tutorContext.lesson.theory_markdown.slice(0, 2600)}`);
      }
    }
    if (tutorContext.question) {
      const q = tutorContext.question;
      parts.push(`Câu hỏi đang làm (${q.type}):\n${q.stem}`);
      if (q.type === 'MCQ_SINGLE') {
        parts.push(
          q.payload.options.map((o) => `${o.key}. ${o.text}`).join('\n') +
            `\nĐáp án đúng: ${q.payload.correct_key}\nGiải thích: ${q.payload.explanation}`
        );
      } else if (q.type === 'TRUE_FALSE_GROUP') {
        parts.push(
          q.payload.statements
            .map((s) => `${s.key}) ${s.text} -> ${s.is_true ? 'ĐÚNG' : 'SAI'} (${s.explanation})`)
            .join('\n')
        );
      } else if (q.type === 'CLINICAL_CASE') {
        parts.push(`Bệnh án:\n${q.payload.vignette_markdown}`);
        if (tutorContext.subQuestion) {
          const sq = tutorContext.subQuestion;
          parts.push(
            `Câu hỏi con (${sq.stage_label}): ${sq.stem}\n` +
              sq.options.map((o) => `${o.key}. ${o.text}`).join('\n') +
              `\nĐáp án đúng: ${sq.correct_key}\nGiải thích: ${sq.explanation}`
          );
        }
      }
    }
    if (settings.ai_feedback_rules && settings.ai_feedback_rules.length > 0) {
      parts.push(
        `LƯU Ý KIẾN THỨC ĐÃ CHUẨN HÓA TỪ PHẢN BIỆN HỌC VIÊN:\n${settings.ai_feedback_rules
          .slice(0, 15)
          .map((r, i) => `${i + 1}. ${r}`)
          .join('\n')}`
      );
    }
    return parts.join('\n\n');
  }, [tutorContext, settings.ai_feedback_rules]);

  const conversationExcerpt = useMemo(() => {
    if (messages.length === 0) return '';
    return messages
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Người học' : 'AI Tutor'}: ${m.content}`)
      .join('\n\n');
  }, [messages]);

  const latestUserMessage = useMemo(() => {
    const userMsgs = messages.filter((m) => m.role === 'user');
    return userMsgs.length > 0 ? userMsgs[userMsgs.length - 1].content : '';
  }, [messages]);

  useEffect(() => {
    if (tutorOpen && tutorContext?.initialPrompt) {
      setInput(tutorContext.initialPrompt);
    }
    setCritiqueOpen(false);
  }, [tutorOpen, tutorContext]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, critiqueOpen]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    setError(null);
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', content: text };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const data = await safeClinicalPost<{ reply?: string }>(
        '/api/ai/tutor',
        {
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          contextText: contextSummary,
          model: settings.gemini_model,
        },
        geminiApiKey
      );
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', content: data.reply || '' },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi mạng khi gọi AI Tutor.');
    } finally {
      setLoading(false);
    }
  };

  if (!tutorOpen) return null;

  const quickPrompts = tutorContext?.question
    ? [
        'Phân tích tại sao các phương án nhiễu lại sai?',
        'Giải thích cơ chế bệnh sinh cốt lõi của câu này',
        'Tôi nghi ngờ đề hoặc đáp án câu này có vấn đề — kiểm chứng lại giúp tôi',
      ]
    : [
        'Tóm tắt 5 điểm dễ ra đề Nội trú nhất của bài này',
        'Các bẫy trắc nghiệm thường gặp trong bài này là gì?',
        'Giải thích cơ chế sinh lý bệnh theo sơ đồ nhân quả',
      ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
        onClick={closeAiTutor}
      />

      {/* Drawer Panel */}
      <section
        aria-label="AI Tutor Y khoa"
        className="relative z-10 w-full max-w-md sm:max-w-lg h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#0f3d82]/10 dark:bg-[#0f3d82]/40 flex items-center justify-center text-[#0f3d82] dark:text-[#93c5fd] shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                AI Tutor · Giảng viên Nội trú
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {tutorContext?.lesson
                  ? `${tutorContext.lesson.stt} · ${tutorContext.lesson.lesson_code} · ${tutorContext.lesson.title}`
                  : `Model: ${settings.gemini_model}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="Xóa hội thoại"
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={closeAiTutor}
              aria-label="Đóng AI Tutor"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Context Banner + 1-click Critique Trigger */}
        {tutorContext?.question && (
          <div className="px-4 py-2.5 bg-[#0f3d82]/5 dark:bg-[#0f3d82]/25 border-b border-[#0f3d82]/15 dark:border-[#60a5fa]/20 flex items-center justify-between gap-2 text-xs text-slate-800 dark:text-slate-200">
            <div className="min-w-0">
              <span className="font-semibold text-[#0f3d82] dark:text-[#93c5fd]">Câu hỏi đang mở: </span>
              <span className="line-clamp-1">{tutorContext.subQuestion?.stem || tutorContext.question.stem}</span>
            </div>
            <button
              type="button"
              onClick={() => setCritiqueOpen((v) => !v)}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-[11px] font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              {critiqueOpen ? 'Đóng phản biện' : 'Phản biện / Sửa câu'}
            </button>
          </div>
        )}

        {/* API Key Warning */}
        {!geminiApiKey && (
          <div className="mx-4 mt-3 p-3 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold mb-0.5">Chưa nhập Gemini API Key</p>
              <p className="opacity-90">
                Vào phần Cài đặt để nhập khóa cá nhân (miễn phí từ Google AI Studio) để trò chuyện cùng AI Tutor.
              </p>
            </div>
            <Link
              href="/settings"
              onClick={closeAiTutor}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-medium hover:bg-amber-700"
            >
              <Settings className="w-3.5 h-3.5" />
              Cài đặt
            </Link>
          </div>
        )}

        {/* Messages + Inline Critique Panel */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 py-4">
              <div className="text-center space-y-1.5">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-[#0f3d82] dark:text-[#93c5fd]">
                  <Bot className="w-6 h-6" />
                </div>
                <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Hỏi đáp cơ chế bệnh sinh &amp; phản biện đề thi
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  AI Tutor tự động nắm ngữ cảnh bài học và câu hỏi đang mở. Nếu phát hiện đề sai, hãy tranh luận rồi bấm <strong>Phản biện / Sửa câu</strong> để tự sửa chuẩn!
                </p>
              </div>
              <div className="space-y-2">
                {quickPrompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => sendMessage(qp)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 hover:border-[#0f3d82]/50 dark:hover:border-[#60a5fa]/60 hover:bg-[#0f3d82]/5 dark:hover:bg-[#0f3d82]/20 text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={m.role === 'user' ? 'flex justify-end' : 'flex items-start gap-2.5'}
              >
                {m.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-lg bg-[#0f3d82]/10 dark:bg-[#0f3d82]/40 flex items-center justify-center text-[#0f3d82] dark:text-[#93c5fd] shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={
                    m.role === 'user'
                      ? 'max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 bg-[#0f3d82] text-white text-sm leading-relaxed'
                      : 'flex-1 min-w-0 rounded-2xl rounded-tl-sm px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 text-sm'
                  }
                >
                  {m.role === 'user' ? (
                    <div className="flex items-start gap-2">
                      <User className="w-3.5 h-3.5 shrink-0 mt-1 opacity-75" />
                      <span className="whitespace-pre-wrap">{m.content}</span>
                    </div>
                  ) : (
                    <MarkdownViewer content={m.content} showToc={false} className="[&_.medical-prose]:text-[13.5px]" />
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              <div className="w-7 h-7 rounded-lg bg-[#0f3d82]/10 dark:bg-[#0f3d82]/40 flex items-center justify-center text-[#0f3d82] dark:text-[#93c5fd]">
                <Bot className="w-4 h-4 animate-pulse" />
              </div>
              <span>AI Tutor đang phân tích lâm sàng...</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Contextual nudge right after debating a question */}
          {tutorContext?.question && messages.length >= 2 && !critiqueOpen && !loading && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/35 p-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-amber-900 dark:text-amber-200 font-medium">
                Phát hiện đề hoặc đáp án có sai sót sau cuộc trao đổi này?
              </p>
              <button
                type="button"
                onClick={() => setCritiqueOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-[11px] font-bold cursor-pointer"
              >
                <Scale className="w-3.5 h-3.5" />
                Gửi phản biện &amp; Tự sửa câu này
              </button>
            </div>
          )}

          {critiqueOpen && tutorContext?.question && (
            <QuestionCritiquePanel
              question={tutorContext.question}
              subQuestion={tutorContext.subQuestion}
              lesson={tutorContext.lesson}
              initialCritique={latestUserMessage}
              conversationExcerpt={conversationExcerpt}
              compact
              onClose={() => setCritiqueOpen(false)}
            />
          )}

          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-3 border-t border-slate-200 dark:border-slate-800 pb-safe bg-white dark:bg-slate-900"
        >
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Hỏi cơ chế bệnh sinh hoặc phản biện đề/đáp án..."
              className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f3d82]/35 focus:border-[#0f3d82]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Gửi câu hỏi"
              className="p-3 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
