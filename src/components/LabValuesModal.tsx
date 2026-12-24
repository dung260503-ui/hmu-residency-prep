'use client';

import React, { useMemo, useState } from 'react';
import { FlaskConical, Search, X } from 'lucide-react';
import { LAB_VALUE_GROUPS } from '@/data/lab_values';
import { cn, normalizeVietnamese } from '@/lib/utils';

interface LabValuesModalProps {
  open: boolean;
  onClose: () => void;
}

export function LabValuesModal({ open, onClose }: LabValuesModalProps) {
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<string>('all');

  const filteredGroups = useMemo(() => {
    const q = normalizeVietnamese(query);
    return LAB_VALUE_GROUPS.filter((g) => activeGroup === 'all' || g.id === activeGroup)
      .map((g) => ({
        ...g,
        items: q
          ? g.items.filter((it) =>
              normalizeVietnamese(`${it.name} ${it.normalRange} ${it.unit} ${it.note || ''}`).includes(q)
            )
          : g.items,
      }))
      .filter((g) => g.items.length > 0);
  }, [query, activeGroup]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bảng trị số xét nghiệm bình thường"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950 flex items-center justify-center text-teal-700 dark:text-teal-400">
              <FlaskConical className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                Bảng Trị Số Xét Nghiệm Bình Thường (Chuẩn SI · VN)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tra cứu nhanh trong lúc làm đề & Case lâm sàng (kiểu UWorld)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng trị số"
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Group Pills */}
        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/70 dark:bg-slate-900/50">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm nhanh: Creatinin, Kali, pH, Troponin, Hb, TSH..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/35"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveGroup('all')}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer',
                activeGroup === 'all'
                  ? 'bg-teal-700 text-white'
                  : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              )}
            >
              Tất cả
            </button>
            {LAB_VALUE_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGroup(g.id)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer',
                  activeGroup === g.id
                    ? 'bg-teal-700 text-white'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                )}
              >
                {g.title}
              </button>
            ))}
          </div>
        </div>

        {/* Values Table */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {filteredGroups.length === 0 ? (
            <p className="text-center text-sm text-slate-500 py-8">Không tìm thấy chỉ số phù hợp.</p>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.id} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  {group.title}
                </h3>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {group.items.map((item) => (
                    <div
                      key={item.name}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-3.5 py-2.5 text-xs sm:text-sm"
                    >
                      <div>
                        <span className="font-medium text-slate-900 dark:text-slate-100">{item.name}</span>
                        {item.note && (
                          <span className="block text-[11px] text-slate-400">{item.note}</span>
                        )}
                      </div>
                      <span className="font-mono font-semibold text-teal-800 dark:text-teal-300 sm:text-right">
                        {item.normalRange} {item.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
