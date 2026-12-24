'use client';

import React, { useEffect, useState } from 'react';
import {
  Calculator,
  Newspaper,
  Stethoscope,
  Syringe,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BedsideWorkupCopilot } from '@/components/clinical/BedsideWorkupCopilot';
import { DrugPrepStudio } from '@/components/clinical/DrugPrepStudio';
import { ClinicalCalculatorsSuite } from '@/components/clinical/ClinicalCalculatorsSuite';
import { PubMedDailyRadar } from '@/components/clinical/PubMedDailyRadar';

type ClinicalTab = 'workup' | 'drugs' | 'calculators' | 'pubmed';

const CLINICAL_TAB_STORAGE_KEY = 'hmu_clinical_active_tab_v1';

const TABS: Array<{
  id: ClinicalTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}> = [
  { id: 'workup', label: 'Tiếp cận & DDx', shortLabel: 'Hỏi–Khám–DDx', icon: Stethoscope },
  { id: 'drugs', label: 'Pha thuốc & Dược thư', shortLabel: 'Thuốc & Pha', icon: Syringe },
  { id: 'calculators', label: 'MDCalc · ABG · Cấp cứu', shortLabel: 'Tính & Cấp cứu', icon: Calculator, badge: 'Offline' },
  { id: 'pubmed', label: 'Radar PubMed & Guideline', shortLabel: 'Y văn mới', icon: Newspaper, badge: 'Live' },
];

export default function ClinicalWorkspacePage() {
  const [activeTab, setActiveTab] = useState<ClinicalTab>('workup');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CLINICAL_TAB_STORAGE_KEY);
      if (saved === 'workup' || saved === 'drugs' || saved === 'calculators' || saved === 'pubmed') {
        setActiveTab(saved);
      }
    } catch {}
  }, []);

  const handleSelectTab = (tab: ClinicalTab) => {
    setActiveTab(tab);
    try {
      localStorage.setItem(CLINICAL_TAB_STORAGE_KEY, tab);
    } catch {}
  };

  return (
    <div className="space-y-5">
      {/* Compact Editorial Header */}
      <div className="space-y-1.5 pb-2 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#b91c1c] dark:text-rose-400 font-bold">
          <span>HMU Clinical Assistant</span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="text-[#0f3d82] dark:text-[#93c5fd]">Thực hành Buồng bệnh &amp; Trực đêm</span>
        </div>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100 leading-tight">
          Trợ lý Lâm sàng &amp; Dược thư Thực chiến
        </h1>
      </div>

      {/* 4 Clean Primary Module Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTab(t.id)}
              className={cn(
                'flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-all cursor-pointer',
                active
                  ? 'bg-[#0f3d82] border-[#0f3d82] text-white shadow-sm'
                  : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#0f3d82]'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline truncate">{t.label}</span>
              <span className="sm:hidden truncate">{t.shortLabel}</span>
              {t.badge && (
                <span
                  className={cn(
                    'hidden xl:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded',
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  )}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Module View */}
      <div>
        {activeTab === 'workup' && <BedsideWorkupCopilot />}
        {activeTab === 'drugs' && <DrugPrepStudio />}
        {activeTab === 'calculators' && <ClinicalCalculatorsSuite />}
        {activeTab === 'pubmed' && <PubMedDailyRadar />}
      </div>
    </div>
  );
}
