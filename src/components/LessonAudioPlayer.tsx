'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface LessonAudioPlayerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  markdown: string;
}

interface SpeechChunk {
  heading: string;
  text: string;
}

function cleanMarkdownForSpeech(md: string): SpeechChunk[] {
  // Remove fenced code blocks (Mermaid, code) and images
  const stripped = md
    .replace(/```[\s\S]*?```/g, '\n')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\$\$[\s\S]*?\$\$/g, ' công thức toán học ')
    .replace(/\$[^$\n]+\$/g, ' ');

  const lines = stripped.split('\n');
  const chunks: SpeechChunk[] = [];
  let currentHeading = 'Mở đầu bài giảng';
  let buffer: string[] = [];

  const flush = () => {
    const joined = buffer.join('. ').replace(/\s+/g, ' ').trim();
    if (joined.length >= 12) {
      // Split very long paragraphs into ~320-char utterances so Web Speech never stalls on iOS Safari
      const sentences = joined.split(/(?<=[.!?])\s+/);
      let acc = '';
      for (const s of sentences) {
        if ((acc + ' ' + s).length > 320 && acc.trim()) {
          chunks.push({ heading: currentHeading, text: acc.trim() });
          acc = s;
        } else {
          acc = acc ? `${acc} ${s}` : s;
        }
      }
      if (acc.trim()) {
        chunks.push({ heading: currentHeading, text: acc.trim() });
      }
    }
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    // Skip table divider rows
    if (/^\|?[\s:-]+\|[\s|:-]+$/.test(line)) continue;
    // Heading starts a new section
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flush();
      const cleanHeading = headingMatch[1].replace(/[*_`]/g, '').trim();
      currentHeading = cleanHeading;
      buffer.push(cleanHeading);
      continue;
    }

    const cleaned = line
      .replace(/^>\s*(\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*)?/i, '')
      .replace(/^[-*+]\s+/, '')
      .replace(/^\d+\.\s+/, '')
      .replace(/\|/g, ', ')
      .replace(/[*_`~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length >= 4) {
      buffer.push(cleaned);
    }
  }
  flush();
  return chunks;
}

function pickBestVietnameseVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  const viVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('vi'));
  if (viVoices.length === 0) return null;
  const preferredKeywords = ['hoaimy', 'namminh', 'google', 'linh', 'enhanced', 'premium', 'natural', 'siri'];
  for (const kw of preferredKeywords) {
    const found = viVoices.find((v) => v.name.toLowerCase().includes(kw));
    if (found) return found;
  }
  return viVoices[0];
}

function extractSummaryMarkdownForAudio(md: string): string {
  const lines = md.split('\n');
  const kept: string[] = [];
  for (const raw of lines) {
    const t = raw.trim();
    if (/^##\s+(?:Phần\s*7[\.:]?\s*)?Tài liệu tham khảo/i.test(t)) break;
    if (/^#{1,3}\s+/.test(t) || t.startsWith('>') || /\*\*[^*]+\*\*/.test(t)) {
      kept.push(raw);
    }
  }
  return kept.join('\n').trim() || md;
}

const SPEED_OPTIONS = [1, 1.25, 1.5] as const;

export function LessonAudioPlayer({ open, onClose, title, markdown }: LessonAudioPlayerProps) {
  const [summaryMode, setSummaryMode] = useState(false);
  const effectiveMarkdown = useMemo(
    () => (summaryMode ? extractSummaryMarkdownForAudio(markdown) : markdown),
    [markdown, summaryMode]
  );
  const chunks = useMemo(() => cleanMarkdownForSpeech(effectiveMarkdown), [effectiveMarkdown]);
  const [supported, setSupported] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [chunkIdx, setChunkIdx] = useState(0);
  const [rate, setRate] = useState<(typeof SPEED_OPTIONS)[number]>(1);

  const activeRef = useRef(false);
  const rateRef = useRef<number>(1);
  rateRef.current = rate;

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false);
    }
  }, []);

  const stopSpeech = () => {
    activeRef.current = false;
    setPlaying(false);
    setPaused(false);
    try {
      window.speechSynthesis?.cancel();
    } catch {}
  };

  useEffect(() => {
    if (!open) {
      stopSpeech();
    }
    return () => {
      try {
        window.speechSynthesis?.cancel();
      } catch {}
    };
  }, [open]);

  const speakFrom = (startIndex: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || chunks.length === 0) {
      return;
    }
    const safeIdx = Math.max(0, Math.min(startIndex, chunks.length - 1));
    try {
      window.speechSynthesis.cancel();
    } catch {}

    activeRef.current = true;
    setChunkIdx(safeIdx);
    setPlaying(true);
    setPaused(false);

    const runIndex = (idx: number) => {
      if (!activeRef.current || idx >= chunks.length) {
        activeRef.current = false;
        setPlaying(false);
        setPaused(false);
        return;
      }

      setChunkIdx(idx);
      const utter = new SpeechSynthesisUtterance(chunks[idx].text);
      utter.lang = 'vi-VN';
      utter.rate = rateRef.current;

      const viVoice = pickBestVietnameseVoice();
      if (viVoice) utter.voice = viVoice;

      utter.onend = () => {
        if (activeRef.current) {
          runIndex(idx + 1);
        }
      };
      utter.onerror = () => {
        if (activeRef.current) {
          activeRef.current = false;
          setPlaying(false);
          setPaused(false);
        }
      };

      window.speechSynthesis.speak(utter);
    };

    runIndex(safeIdx);
  };

  const handleTogglePlay = () => {
    if (!supported || chunks.length === 0) return;
    if (playing && !paused) {
      try {
        window.speechSynthesis.pause();
        setPaused(true);
      } catch {
        stopSpeech();
      }
      return;
    }
    if (playing && paused) {
      try {
        window.speechSynthesis.resume();
        setPaused(false);
      } catch {
        speakFrom(chunkIdx);
      }
      return;
    }
    speakFrom(chunkIdx);
  };

  const handleCycleRate = () => {
    const curIdx = SPEED_OPTIONS.indexOf(rate);
    const nextRate = SPEED_OPTIONS[(curIdx + 1) % SPEED_OPTIONS.length];
    setRate(nextRate);
    rateRef.current = nextRate;
    if (playing && !paused) {
      speakFrom(chunkIdx);
    }
  };

  if (!open) return null;

  const currentChunk = chunks[Math.min(chunkIdx, Math.max(0, chunks.length - 1))];
  const pct = chunks.length > 0 ? Math.round(((chunkIdx + 1) / chunks.length) * 100) : 0;

  return (
    <div className="rounded-2xl border border-[#0f3d82]/25 dark:border-blue-800/80 bg-[#f5f8ff] dark:bg-slate-900 px-3.5 py-2.5 shadow-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#0f3d82] text-white flex items-center justify-center shrink-0">
            <Headphones className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
              Nghe bài giảng · {title}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {!supported
                ? 'Trình duyệt không hỗ trợ đọc giọng nói.'
                : chunks.length === 0
                  ? 'Chưa có nội dung để đọc.'
                  : `${currentChunk?.heading || 'Đang đọc'} (${chunkIdx + 1}/${chunks.length} · ${pct}%)`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!supported || chunks.length === 0}
            onClick={() => speakFrom(Math.max(0, chunkIdx - 1))}
            aria-label="Đoạn trước"
            className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-40"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={!supported || chunks.length === 0}
            onClick={handleTogglePlay}
            aria-label={playing && !paused ? 'Tạm dừng' : 'Phát'}
            className="w-8 h-8 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            {playing && !paused ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
          </button>

          <button
            type="button"
            disabled={!supported || chunks.length === 0}
            onClick={() => speakFrom(Math.min(chunks.length - 1, chunkIdx + 1))}
            aria-label="Đoạn tiếp theo"
            className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-40"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          {playing && (
            <button
              type="button"
              onClick={stopSpeech}
              aria-label="Dừng hẳn"
              className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-rose-600 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
          )}

          <button
            type="button"
            onClick={handleCycleRate}
            title="Đổi tốc độ đọc"
            className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-[11px] font-bold text-[#0f3d82] dark:text-[#93c5fd] cursor-pointer"
          >
            {rate}x
          </button>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            aria-label="Đóng trình nghe bài"
            className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Slim playback progress bar + Toàn bài / Tóm tắt nhanh (0 token) */}
      <div className="space-y-1.5">
        <div className="h-1 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#0f3d82] dark:bg-blue-400 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <div className="inline-flex items-center rounded-md bg-white/90 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 p-0.5">
            <button
              type="button"
              onClick={() => {
                if (summaryMode) {
                  stopSpeech();
                  setChunkIdx(0);
                  setSummaryMode(false);
                }
              }}
              className={cn(
                'px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors',
                !summaryMode
                  ? 'bg-[#0f3d82] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              )}
            >
              Đọc toàn bài
            </button>
            <button
              type="button"
              onClick={() => {
                if (!summaryMode) {
                  stopSpeech();
                  setChunkIdx(0);
                  setSummaryMode(true);
                }
              }}
              className={cn(
                'px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors',
                summaryMode
                  ? 'bg-amber-500 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              )}
            >
              Nghe tóm tắt trọng tâm
            </button>
          </div>
          <span className="text-slate-400 dark:text-slate-500">0 token AI · Offline</span>
        </div>
      </div>
    </div>
  );
}
