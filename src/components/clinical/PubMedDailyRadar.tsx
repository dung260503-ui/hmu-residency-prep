'use client';

import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Newspaper,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import { MarkdownViewer } from '@/components/MarkdownViewer';
import { safeClinicalGet, safeClinicalPost } from '@/lib/clinicalFetch';
import { DEFAULT_QUIZ_MODEL } from '@/lib/geminiModels';

interface PubMedArticleCard {
  pmid: string;
  title: string;
  journal: string;
  pubDate: string;
  authors: string;
  pubTypes: string[];
  url: string;
}

const SPECIALTIES = [
  { id: 'all', label: 'Top Tạp chí (NEJM · Lancet · JAMA · BMJ)' },
  { id: 'cardiology', label: 'Tim mạch' },
  { id: 'icu', label: 'Hồi sức Cấp cứu' },
  { id: 'internal', label: 'Nội tổng hợp' },
  { id: 'surgery', label: 'Ngoại khoa' },
  { id: 'obgyn', label: 'Sản Phụ khoa' },
  { id: 'pediatrics', label: 'Nhi khoa' },
];

const TYPE_FILTERS = [
  { id: 'all', label: 'Tất cả bài nổi bật' },
  { id: 'guideline', label: 'Guideline mới' },
  { id: 'rct', label: 'Thử nghiệm RCT' },
  { id: 'review', label: 'Systematic Review / Meta' },
];

export function PubMedDailyRadar() {
  const { geminiApiKey, settings, showToast } = useApp();
  const [specialty, setSpecialty] = useState('all');
  const [filter, setFilter] = useState('all');
  const [customQ, setCustomQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [articles, setArticles] = useState<PubMedArticleCard[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [summarizingPmid, setSummarizingPmid] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Record<string, string>>({});

  const fetchFeed = async (spec = specialty, flt = filter, q = customQ) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({ specialty: spec, filter: flt });
      if (q.trim()) params.set('q', q.trim());
      const data = await safeClinicalGet<{ articles?: PubMedArticleCard[] }>(
        `/api/clinical/pubmed?${params.toString()}`
      );
      setArticles(Array.isArray(data.articles) ? data.articles : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi kết nối PubMed NIH.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeed(specialty, filter, '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specialty, filter]);

  const handleSummarize = async (art: PubMedArticleCard) => {
    if (summaries[art.pmid]) return;
    setSummarizingPmid(art.pmid);
    try {
      const data = await safeClinicalPost<{ summary: string }>(
        '/api/clinical/pubmed',
        {
          pmid: art.pmid,
          title: art.title,
          journal: art.journal,
          model: settings.gemini_model || DEFAULT_QUIZ_MODEL,
        },
        geminiApiKey
      );
      setSummaries((prev) => ({ ...prev, [art.pmid]: data.summary }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tóm tắt bài báo.', 'error');
    } finally {
      setSummarizingPmid(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Newspaper className="w-4 h-4 text-[#0f3d82] dark:text-[#93c5fd]" />
              Radar Y Văn &amp; Guideline Mới Nhất (Cập nhật trực tiếp từ NIH PubMed · 0 token)
            </h3>
            <p className="text-xs text-slate-500">
              Tự động kéo các Guideline, RCT &amp; Meta-analysis mới công bố từ NEJM, The Lancet, JAMA, BMJ, EHJ, Circulation... Bấm nút AI để đọc tóm tắt tiếng Việt trong 30 giây.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => fetchFeed()}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#0f3d82] cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
            Làm mới
          </button>
        </div>

        {/* Specialty pills */}
        <div className="flex flex-wrap gap-1.5">
          {SPECIALTIES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setCustomQ('');
                setSpecialty(s.id);
              }}
              className={cn(
                'px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors',
                specialty === s.id && !customQ.trim()
                  ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-[#0f3d82]'
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Filter + Custom English PubMed search */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex flex-wrap gap-1">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer',
                  filter === f.id
                    ? 'bg-[#b91c1c] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex-1 flex gap-1.5">
            <input
              type="text"
              value={customQ}
              onChange={(e) => setCustomQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchFeed(specialty, filter, customQ)}
              placeholder="Tìm chủ đề tiếng Anh trên PubMed (vd: SGLT2 heart failure, sepsis 2026)..."
              className="flex-1 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-2.5 text-xs"
            />
            <button
              type="button"
              onClick={() => fetchFeed(specialty, filter, customQ)}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#0f3d82] text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              Tìm
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#0f3d82]" />
          Đang tải bài báo mới nhất trực tiếp từ NIH PubMed...
        </div>
      ) : articles.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
          Không tìm thấy bài báo khớp bộ lọc này. Hãy đổi sang &quot;Tất cả bài nổi bật&quot; hoặc nhập từ khóa tiếng Anh rộng hơn.
        </div>
      ) : (
        <div className="space-y-3">
          {articles.map((art) => {
            const summaryMd = summaries[art.pmid];
            const isLoadingThis = summarizingPmid === art.pmid;
            return (
              <div
                key={art.pmid}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 shadow-2xs"
              >
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-[#0f3d82] dark:text-[#93c5fd]">
                    {art.journal}
                  </span>
                  <span className="font-mono text-slate-500">{art.pubDate}</span>
                  <span className="font-mono text-slate-400">· PMID {art.pmid}</span>
                  {art.pubTypes.slice(0, 2).map((pt) => (
                    <span
                      key={pt}
                      className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px]"
                    >
                      {pt}
                    </span>
                  ))}
                </div>

                <h4 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {art.title}
                </h4>

                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {art.authors}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isLoadingThis}
                    onClick={() => handleSummarize(art)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    {isLoadingThis ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {summaryMd ? 'Đã tóm tắt tiếng Việt' : isLoadingThis ? 'Đang tóm tắt PICO...' : 'Tóm tắt 30s (Tiếng Việt · PICO)'}
                  </button>
                  <a
                    href={art.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-[#0f3d82]"
                  >
                    Mở gốc trên PubMed
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                {summaryMd && (
                  <div className="rounded-xl border border-blue-200/80 dark:border-blue-900 bg-[#f5f8ff] dark:bg-blue-950/20 p-3.5 mt-2 text-xs">
                    <MarkdownViewer content={summaryMd} showToc={false} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
