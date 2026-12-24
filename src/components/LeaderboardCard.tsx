'use client';

import React from 'react';
import { Medal, Trophy } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, formatDuration } from '@/lib/utils';

export function LeaderboardCard() {
  const { leaderboard } = useApp();

  return (
    <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              Bảng Xếp Hạng &amp; Mốc Điểm Chuẩn Thi Thử
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              So sánh kết quả thi thử của bạn với mốc điểm mục tiêu BSNT &amp; CCHN
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="py-2 pr-2">#</th>
              <th className="py-2 px-2">Thí sinh / Mốc</th>
              <th className="py-2 px-2 hidden sm:table-cell">Đề thi</th>
              <th className="py-2 px-2 text-right">Điểm</th>
              <th className="py-2 pl-2 text-right">Thời gian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {leaderboard.slice(0, 10).map((row, idx) => (
              <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="py-2.5 pr-2 font-mono font-bold">
                  <span
                    className={cn(
                      'inline-flex items-center justify-center w-6 h-6 rounded-full text-xs',
                      idx === 0
                        ? 'bg-amber-400 text-amber-950'
                        : idx === 1
                          ? 'bg-slate-300 text-slate-900'
                          : idx === 2
                            ? 'bg-orange-300 text-orange-950'
                            : 'text-slate-500'
                    )}
                  >
                    {idx < 3 ? <Medal className="w-3.5 h-3.5" /> : idx + 1}
                  </span>
                </td>
                <td className="py-2.5 px-2">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <span className="whitespace-nowrap">{row.display_name}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                    <span>{row.school_cohort}</span>
                    {row.id.startsWith('lb-') && (
                      <span className="text-[9.5px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 whitespace-nowrap">
                        Mốc tham chiếu
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-2.5 px-2 hidden sm:table-cell text-xs text-slate-600 dark:text-slate-300">
                  {row.exam_title} ({row.total_questions} câu)
                </td>
                <td className="py-2.5 px-2 text-right font-mono font-bold text-teal-700 dark:text-teal-400">
                  {row.score_percent}%
                </td>
                <td className="py-2.5 pl-2 text-right font-mono text-xs text-slate-500">
                  {formatDuration(row.duration_seconds)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
