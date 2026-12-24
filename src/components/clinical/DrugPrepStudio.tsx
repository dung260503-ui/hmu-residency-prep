'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Droplets,
  ExternalLink,
  FlaskConical,
  Loader2,
  Pill,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Syringe,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import { safeClinicalPost } from '@/lib/clinicalFetch';
import {
  VN_DRUG_PREP_GUIDES,
  VN_IV_PUMP_DRUGS,
  calculatePumpRateMlPerHr,
} from '@/data/clinicalCalculators';
import { lookupOfflineDrugMonograph } from '@/data/offlineDrugDb';
import { checkOfflineDrugInteractions } from '@/data/offlineDrugInteractions';
import { DEFAULT_QUIZ_MODEL } from '@/lib/geminiModels';

interface DrugMonograph {
  generic_name: string;
  drug_class: string;
  vn_brand_names: string[];
  vn_packaging_forms: string[];
  reconstitution_and_dilution: string[];
  adult_dosing: string;
  pediatric_dosing: string;
  renal_adjustment: string;
  hepatic_adjustment: string;
  pregnancy_lactation: string;
  indications: string[];
  absolute_contraindications: string[];
  incompatibilities_and_traps: string[];
  serious_adrs_monitoring: string[];
  sample_vn_order: string;
  references: string[];
  isOfflineMatch?: boolean;
}

interface InteractionReport {
  overall_risk: string;
  interactions: Array<{
    pair: string;
    severity: string;
    mechanism: string;
    clinical_consequence: string;
    practical_action_or_alternative: string;
  }>;
  summary_advice: string;
  references: string[];
  isOfflineMatch?: boolean;
}

const POPULAR_DRUG_SEARCHES = [
  'Ceftazidime (Fortum)',
  'Noradrenalin',
  'Ceftriaxone (Rocephin)',
  'Augmentin 1g',
  'Lovenox (Enoxaparin)',
  'Cordarone (Amiodaron)',
  'Solu-Medrol 40mg',
  'Vancomycin',
  'Meronem (Meropenem)',
];

export function DrugPrepStudio() {
  const { geminiApiKey, settings, showToast } = useApp();
  const [subTab, setSubTab] = useState<'pump' | 'ward_prep' | 'lookup' | 'interactions'>('pump');

  // --- Subtab 1: Offline IV Pump & Drip Calculator ---
  const [selectedPumpId, setSelectedPumpId] = useState(VN_IV_PUMP_DRUGS[0].id);
  const selectedPump = useMemo(
    () => VN_IV_PUMP_DRUGS.find((d) => d.id === selectedPumpId) || VN_IV_PUMP_DRUGS[0],
    [selectedPumpId]
  );
  const [pumpWeightKg, setPumpWeightKg] = useState<number>(60);
  const [pumpTotalDrug, setPumpTotalDrug] = useState<number>(VN_IV_PUMP_DRUGS[0].defaultTotalDrug);
  const [pumpTotalVol, setPumpTotalVol] = useState<number>(VN_IV_PUMP_DRUGS[0].defaultTotalVolumeMl);
  const [pumpDose, setPumpDose] = useState<number>(VN_IV_PUMP_DRUGS[0].defaultDose);
  const [copiedOrder, setCopiedOrder] = useState(false);

  // IV Drip Drops/Min Calculator
  const [bagVolMl, setBagVolMl] = useState<number>(500);
  const [infuseMin, setInfuseMin] = useState<number>(120);
  const [dropFactor, setDropFactor] = useState<20 | 60>(20);

  // --- Subtab 2: Offline Ward Reconstitution Guides ---
  const [wardSearch, setWardSearch] = useState('');

  // --- Subtab 3: AI Global Drug Lookup ---
  const [drugQuery, setDrugQuery] = useState('');
  const [lookupWeight, setLookupWeight] = useState('');
  const [lookupEgfr, setLookupEgfr] = useState('');
  const [lookupPregnant, setLookupPregnant] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [monograph, setMonograph] = useState<DrugMonograph | null>(null);

  // --- Subtab 4: Multi-Drug Interaction Checker ---
  const [rxInput, setRxInput] = useState('');
  const [rxList, setRxList] = useState<string[]>(['Clopidogrel (Plavix)', 'Omeprazole', 'Aspirin 81mg']);
  const [rxEgfr, setRxEgfr] = useState('');
  const [rxLoading, setRxLoading] = useState(false);
  const [rxReport, setRxReport] = useState<InteractionReport | null>(null);

  const handleSelectPumpDrug = (id: string) => {
    const found = VN_IV_PUMP_DRUGS.find((d) => d.id === id);
    if (!found) return;
    setSelectedPumpId(id);
    setPumpTotalDrug(found.defaultTotalDrug);
    setPumpTotalVol(found.defaultTotalVolumeMl);
    setPumpDose(found.defaultDose);
  };

  const pumpResult = useMemo(
    () => calculatePumpRateMlPerHr(selectedPump, pumpTotalDrug, pumpTotalVol, pumpDose, pumpWeightKg),
    [selectedPump, pumpTotalDrug, pumpTotalVol, pumpDose, pumpWeightKg]
  );

  const nursingOrder = useMemo(
    () =>
      selectedPump.nursingOrderTemplate({
        totalDrug: pumpTotalDrug,
        volumeMl: pumpTotalVol,
        dose: pumpDose,
        weightKg: pumpWeightKg,
        rateMlPerHr: pumpResult.rateMlPerHr,
      }),
    [selectedPump, pumpTotalDrug, pumpTotalVol, pumpDose, pumpWeightKg, pumpResult.rateMlPerHr]
  );

  const dripCalc = useMemo(() => {
    const safeMin = Math.max(1, infuseMin);
    const dropsPerMin = (bagVolMl * dropFactor) / safeMin;
    const mlPerHr = (bagVolMl / safeMin) * 60;
    return { dropsPerMin, mlPerHr };
  }, [bagVolMl, infuseMin, dropFactor]);

  const filteredWardGuides = useMemo(() => {
    const q = wardSearch.trim().toLowerCase();
    if (!q) return VN_DRUG_PREP_GUIDES;
    return VN_DRUG_PREP_GUIDES.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.brands.toLowerCase().includes(q) ||
        g.group.toLowerCase().includes(q)
    );
  }, [wardSearch]);

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedOrder(true);
      showToast('Đã sao chép câu Y lệnh mẫu!', 'success');
      setTimeout(() => setCopiedOrder(false), 1800);
    } catch {}
  };

  const handleDrugLookup = async (overrideQuery?: string, forceAi = false) => {
    const q = (overrideQuery ?? drugQuery).trim();
    if (!q) return;
    if (overrideQuery) setDrugQuery(overrideQuery);

    // Offline-First: Instant 0ms match when no custom patient personalization is requested
    const hasPersonalParams = Boolean(lookupWeight.trim() || lookupEgfr.trim() || lookupPregnant);
    if (!forceAi && !hasPersonalParams) {
      const offlineHit = lookupOfflineDrugMonograph(q);
      if (offlineHit) {
        setMonograph({ ...offlineHit, isOfflineMatch: true });
        return;
      }
    }

    setLookupLoading(true);
    try {
      const data = await safeClinicalPost<{ drug: DrugMonograph }>(
        '/api/clinical/drug',
        {
          action: 'lookup',
          query: q,
          weight_kg: lookupWeight,
          egfr: lookupEgfr,
          pregnant: lookupPregnant,
          model: settings.gemini_model || DEFAULT_QUIZ_MODEL,
        },
        geminiApiKey
      );
      setMonograph({ ...data.drug, isOfflineMatch: false });
    } catch (err) {
      // Fallback gracefully to offline monograph if network/AI fails!
      const fallbackHit = lookupOfflineDrugMonograph(q);
      if (fallbackHit) {
        setMonograph({ ...fallbackHit, isOfflineMatch: true });
        showToast('AI đang bận — đã mở ngay Dược thư Offline chuẩn viện VN (0 giây)!', 'info');
      } else {
        showToast(err instanceof Error ? err.message : 'Lỗi tra cứu thuốc.', 'error');
      }
    } finally {
      setLookupLoading(false);
    }
  };

  const handleAddRxDrug = () => {
    const clean = rxInput.trim();
    if (!clean) return;
    if (!rxList.includes(clean)) setRxList((prev) => [...prev, clean]);
    setRxInput('');
  };

  const handleCheckInteractions = async (forceAi = false) => {
    if (rxList.length < 2) {
      showToast('Cần ít nhất 2 thuốc trong đơn để kiểm tra tương tác.', 'error');
      return;
    }

    // Offline-First: Instant 0ms clinical interaction engine!
    if (!forceAi) {
      const offlineReport = checkOfflineDrugInteractions(rxList, rxEgfr);
      if (offlineReport) {
        setRxReport(offlineReport);
        return;
      }
    }

    setRxLoading(true);
    try {
      const data = await safeClinicalPost<{ report: InteractionReport }>(
        '/api/clinical/drug',
        {
          action: 'interactions',
          drugs: rxList,
          egfr: rxEgfr,
          model: settings.gemini_model || DEFAULT_QUIZ_MODEL,
        },
        geminiApiKey
      );
      setRxReport({ ...data.report, isOfflineMatch: false });
    } catch (err) {
      const fallbackReport = checkOfflineDrugInteractions(rxList, rxEgfr);
      if (fallbackReport) {
        setRxReport(fallbackReport);
        showToast('AI đang bận — đã hiển thị kết quả Quét tương tác Offline tức thì!', 'info');
      } else {
        showToast(err instanceof Error ? err.message : 'Lỗi soát tương tác.', 'error');
      }
    } finally {
      setRxLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation Pills */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 p-1">
        {[
          { id: 'pump' as const, label: 'Bơm tiêm điện', badge: '0 token', icon: Syringe },
          { id: 'ward_prep' as const, label: 'Pha thuốc VN', badge: `${VN_DRUG_PREP_GUIDES.length}`, icon: FlaskConical },
          { id: 'lookup' as const, label: 'Dược thư QT', badge: 'AI', icon: Pill },
          { id: 'interactions' as const, label: 'Tương tác đơn', badge: 'AI', icon: ShieldAlert },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={cn(
                'flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer',
                subTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              )}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: OFFLINE IV SYRINGE PUMP & DRIP RATE CALCULATOR */}
      {subTab === 'pump' && (
        <div className="grid lg:grid-cols-3 gap-4">
          {/* Left 2 cols: Syringe Pump Exact Calculator */}
          <div className="lg:col-span-2 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Syringe className="w-4 h-4 text-[#b91c1c] dark:text-rose-400" />
                  Máy Tính Pha Thuốc Bơm Tiêm Điện Chuẩn Bệnh Viện VN
                </h3>
                <p className="text-xs text-slate-500">
                  Toán học chính xác 100% (chạy Offline 0 token) · Quy cách ống thật tại bệnh viện Việt Nam.
                </p>
              </div>
            </div>

            {/* Drug Picker Chips */}
            <div className="flex flex-wrap gap-1.5">
              {VN_IV_PUMP_DRUGS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleSelectPumpDrug(d.id)}
                  className={cn(
                    'px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors',
                    selectedPumpId === d.id
                      ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-[#0f3d82]'
                  )}
                >
                  {d.name.split('(')[0].trim()}
                </button>
              ))}
            </div>

            {/* Ampoule & Standard Mixing Spec */}
            <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/70 bg-blue-50/50 dark:bg-blue-950/25 p-3 space-y-1 text-xs">
              <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd]">
                {selectedPump.name} · <span className="font-normal text-slate-600 dark:text-slate-300">{selectedPump.brandExamples}</span>
              </div>
              <div>
                <strong>📦 Quy cách ống/lọ:</strong> {selectedPump.ampouleSpec}
              </div>
              <div>
                <strong>🧪 Cách pha chuẩn:</strong> {selectedPump.standardMixLabel}
              </div>
              <div>
                <strong>💧 Dịch pha tương thích:</strong> {selectedPump.compatibleDiluents}
              </div>
              <div className="text-rose-700 dark:text-rose-300">
                <strong>⛔ Tương kỵ &amp; Đường truyền:</strong> {selectedPump.incompatibilities} {selectedPump.routeWarning}
              </div>
            </div>

            {/* Interactive Inputs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(selectedPump.doseUnit === 'mcg/kg/phút' || selectedPump.doseUnit === 'UI/kg/giờ') && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Cân nặng BN (kg)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={200}
                    step={1}
                    value={pumpWeightKg}
                    onChange={(e) => setPumpWeightKg(Number(e.target.value) || 1)}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono text-sm font-bold"
                  />
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Tổng lượng thuốc ({selectedPump.drugUnit})
                </label>
                <input
                  type="number"
                  min={0.1}
                  step={0.5}
                  value={pumpTotalDrug}
                  onChange={(e) => setPumpTotalDrug(Number(e.target.value) || 0.1)}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Tổng thể tích pha (ml)
                </label>
                <input
                  type="number"
                  min={10}
                  step={10}
                  value={pumpTotalVol}
                  onChange={(e) => setPumpTotalVol(Number(e.target.value) || 50)}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Liều đích ({selectedPump.doseUnit})
                </label>
                <input
                  type="number"
                  min={0.01}
                  step={selectedPump.doseUnit === 'mcg/kg/phút' ? 0.05 : 1}
                  value={pumpDose}
                  onChange={(e) => setPumpDose(Number(e.target.value) || 0)}
                  className="w-full h-9 rounded-lg border border-[#0f3d82] bg-blue-50/40 dark:bg-blue-950/30 px-2.5 font-mono text-sm font-bold text-[#0f3d82] dark:text-[#93c5fd]"
                />
              </div>
            </div>

            <div className="text-[11px] text-slate-500">
              💡 <strong>Dải liều lâm sàng:</strong> {selectedPump.doseRangeHint}
            </div>

            {/* Big Exact Output Box + Copyable Nursing Order */}
            <div className="rounded-2xl border-2 border-[#0f3d82]/30 dark:border-blue-700 bg-gradient-to-br from-[#f0f5ff] to-white dark:from-blue-950/40 dark:to-slate-900 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Tốc độ đặt Bơm Tiêm Điện
                  </div>
                  <div className="text-2xl sm:text-3xl font-mono font-extrabold text-[#b91c1c] dark:text-rose-400 tabular-nums">
                    {pumpResult.rateMlPerHr.toFixed(1)} <span className="text-base font-bold">ml/giờ</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Nồng độ dung dịch sau pha</div>
                  <div className="font-mono text-sm font-bold text-[#0f3d82] dark:text-[#93c5fd]">
                    {pumpResult.concentrationText}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/70 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    📝 Câu Y lệnh Điều dưỡng mẫu:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(nursingOrder)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-[#0f3d82] hover:text-white text-[11px] font-semibold cursor-pointer transition-colors"
                  >
                    {copiedOrder ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedOrder ? 'Đã chép' : 'Chép Y lệnh'}
                  </button>
                </div>
                <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">{nursingOrder}</p>
              </div>
            </div>
          </div>

          {/* Right Col: Instant IV Drip Drops/Min Calculator */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5 shadow-2xs h-fit">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-sky-600" />
                Tính Số Giọt/Phút Truyền Dịch
              </h3>
              <p className="text-[11px] text-slate-500">
                Công thức chuẩn: (Thể tích × Số giọt/ml) ÷ Thời gian (phút)
              </p>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Thể tích chai dịch (ml)
                </label>
                <div className="flex gap-1.5 mb-1.5">
                  {[50, 100, 250, 500, 1000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setBagVolMl(v)}
                      className={cn(
                        'px-2 py-0.5 rounded text-[11px] font-mono font-semibold cursor-pointer border',
                        bagVolMl === v
                          ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      )}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={10}
                  value={bagVolMl}
                  onChange={(e) => setBagVolMl(Number(e.target.value) || 100)}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Thời gian truyền (phút)
                </label>
                <div className="flex gap-1.5 mb-1.5">
                  {[15, 30, 60, 120, 240].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setInfuseMin(m)}
                      className={cn(
                        'px-2 py-0.5 rounded text-[11px] font-mono font-semibold cursor-pointer border',
                        infuseMin === m
                          ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      )}
                    >
                      {m}p
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={5}
                  value={infuseMin}
                  onChange={(e) => setInfuseMin(Number(e.target.value) || 30)}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Loại dây truyền
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDropFactor(20)}
                    className={cn(
                      'py-1.5 rounded-lg border text-xs font-semibold cursor-pointer',
                      dropFactor === 20
                        ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    Người lớn (20g/ml)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDropFactor(60)}
                    className={cn(
                      'py-1.5 rounded-lg border text-xs font-semibold cursor-pointer',
                      dropFactor === 60
                        ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    Nhi khoa (60g/ml)
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 p-3.5 text-center space-y-1">
              <div className="text-[11px] font-semibold text-sky-800 dark:text-sky-300">
                Tốc độ đếm giọt
              </div>
              <div className="text-2xl font-mono font-extrabold text-[#0f3d82] dark:text-[#93c5fd]">
                {Math.round(dripCalc.dropsPerMin)} giọt/phút
              </div>
              <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                (≈ {dripCalc.mlPerHr.toFixed(0)} ml/giờ)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: OFFLINE VN WARD RECONSTITUTION & PREP GUIDES */}
      {subTab === 'ward_prep' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={wardSearch}
              onChange={(e) => setWardSearch(e.target.value)}
              placeholder="Tìm nhanh thuốc hay pha trên buồng bệnh (vd: Ceftriaxone, Vancomycin, Tazocin, Augmentin, Lovenox, Oresol...)"
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            {filteredWardGuides.map((g) => (
              <div
                key={g.id}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{g.name}</h4>
                    <div className="text-[11px] text-slate-500">{g.brands}</div>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                    {g.group}
                  </span>
                </div>
                <div className="space-y-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                  <div><strong>📦 Đóng gói:</strong> {g.packaging}</div>
                  <div><strong>💧 Hoàn nguyên:</strong> {g.reconstitution}</div>
                  <div><strong>⏱️ Pha dịch &amp; Tốc độ / Cách uống:</strong> {g.dilutionAndInfusion}</div>
                  <div><strong>📏 Liều chuẩn:</strong> {g.standardDose}</div>
                  <div className="rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 p-2 text-amber-950 dark:text-amber-200">
                    <strong>⚠️ Lưu ý sống còn:</strong> {g.renalOrSpecialNote}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 p-2 flex items-start justify-between gap-2">
                  <div className="text-[11.5px] text-slate-800 dark:text-slate-200">
                    <strong>Y lệnh mẫu:</strong> {g.sampleOrder}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyText(g.sampleOrder)}
                    className="p-1 text-slate-400 hover:text-[#0f3d82] cursor-pointer shrink-0"
                    title="Chép y lệnh"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: AI GLOBAL DRUG MONOGRAPH & VN RECONSTITUTION LOOKUP */}
      {subTab === 'lookup' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={drugQuery}
                onChange={(e) => setDrugQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleDrugLookup()}
                placeholder="Nhập tên bất kỳ hoạt chất hoặc biệt dược (vd: Cordarone, Cefoperazone-Sulbactam, Plavix, Medrol, Digoxin...)"
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-3.5 text-sm"
              />
              <button
                type="button"
                disabled={lookupLoading}
                onClick={() => handleDrugLookup()}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0"
              >
                {lookupLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {lookupLoading ? 'Đang tra Dược thư...' : 'Tra Dược thư & Cách pha'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={lookupWeight}
                onChange={(e) => setLookupWeight(e.target.value)}
                placeholder="Cân nặng BN (kg, tùy chọn)"
                className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
              />
              <input
                type="text"
                value={lookupEgfr}
                onChange={(e) => setLookupEgfr(e.target.value)}
                placeholder="eGFR (ml/phút, tùy chọn)"
                className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
              />
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 px-2">
                <input
                  type="checkbox"
                  checked={lookupPregnant}
                  onChange={(e) => setLookupPregnant(e.target.checked)}
                />
                Mang thai / Cho con bú
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {POPULAR_DRUG_SEARCHES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDrugLookup(d)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-[#0f3d82] text-[11px] font-medium cursor-pointer"
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {monograph && (
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 text-xs shadow-xs">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                      {monograph.generic_name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-[#0f3d82] dark:text-[#93c5fd] font-semibold text-[11px]">
                      {monograph.drug_class}
                    </span>
                    {monograph.isOfflineMatch && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10.5px]">
                        <Zap className="w-3 h-3" />
                        Dược thư chuẩn viện VN · Offline 0 giây
                      </span>
                    )}
                  </div>
                  {monograph.isOfflineMatch && (
                    <button
                      type="button"
                      disabled={lookupLoading}
                      onClick={() => handleDrugLookup(monograph.generic_name, true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#0f3d82]/30 text-[#0f3d82] dark:text-[#93c5fd] hover:bg-blue-50 dark:hover:bg-blue-950/40 text-[11px] font-semibold cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Hỏi AI cá nhân hóa (eGFR/cân nặng)
                    </button>
                  )}
                </div>
                <div className="text-slate-600 dark:text-slate-300 mt-1">
                  <strong>Biệt dược phổ biến tại VN:</strong> {monograph.vn_brand_names.join(', ')}
                </div>
                <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                  <strong>Quy cách đóng gói:</strong> {monograph.vn_packaging_forms.join(' · ')}
                </div>
              </div>

              {/* Highlighted Reconstitution & Practical Administration Box */}
              <div className="rounded-xl border border-[#0f3d82]/25 dark:border-blue-800 bg-[#f5f8ff] dark:bg-blue-950/25 p-3.5 space-y-1.5">
                <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd] text-xs sm:text-sm">
                  🧪 Cách lấy thuốc – Hoàn nguyên – Pha dịch – Tốc độ truyền / Cách uống thực chiến
                </div>
                <ul className="list-disc pl-5 space-y-1 text-slate-800 dark:text-slate-200 leading-relaxed">
                  {monograph.reconstitution_and_dilution.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                  <div className="font-bold text-slate-900 dark:text-slate-100">📏 Liều dùng</div>
                  <div><strong>Người lớn:</strong> {monograph.adult_dosing}</div>
                  <div><strong>Nhi khoa:</strong> {monograph.pediatric_dosing}</div>
                </div>
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/40 dark:bg-amber-950/20 p-3 space-y-1.5">
                  <div className="font-bold text-amber-900 dark:text-amber-200">⚖️ Chỉnh liều đặc biệt</div>
                  <div><strong>Suy thận (eGFR):</strong> {monograph.renal_adjustment}</div>
                  <div><strong>Suy gan:</strong> {monograph.hepatic_adjustment}</div>
                  <div><strong>Thai kỳ / Cho con bú:</strong> {monograph.pregnancy_lactation}</div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                  <div className="font-bold text-emerald-800 dark:text-emerald-300">✅ Chỉ định chính</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300">
                    {monograph.indications.map((x, i) => <li key={i}>{x}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20 p-3 space-y-1">
                  <div className="font-bold text-[#b91c1c] dark:text-rose-300">⛔ Chống chỉ định tuyệt đối</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-rose-950 dark:text-rose-100">
                    {monograph.absolute_contraindications.map((x, i) => <li key={i}>{x}</li>)}
                  </ul>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/60 p-3 space-y-1">
                  <div className="font-bold text-rose-700 dark:text-rose-300">⚠️ Tương kỵ dịch truyền &amp; Bẫy thực hành</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300">
                    {monograph.incompatibilities_and_traps.map((x, i) => <li key={i}>{x}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-slate-100">🔍 ADR nặng &amp; Theo dõi</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300">
                    {monograph.serious_adrs_monitoring.map((x, i) => <li key={i}>{x}</li>)}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-emerald-900 dark:text-emerald-200">📝 Y lệnh mẫu chuẩn bệnh án VN:</div>
                  <p className="text-slate-800 dark:text-slate-200 mt-0.5">{monograph.sample_vn_order}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText(monograph.sample_vn_order)}
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Verified Live External Drug Authorities */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <div>
                  📚 <strong>Nguồn tham chiếu:</strong> {monograph.references.join(' · ')}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Đối chiếu gốc:</span>
                  <a
                    href={`https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(monograph.generic_name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-[#0f3d82] hover:text-white font-semibold transition-colors"
                  >
                    DailyMed NIH <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  <a
                    href={`https://www.medicines.org.uk/emc/search?q=${encodeURIComponent(monograph.generic_name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-[#0f3d82] hover:text-white font-semibold transition-colors"
                  >
                    EMC UK <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  <a
                    href={`https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(monograph.generic_name + ' dosing guideline')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-[#0f3d82] hover:text-white font-semibold transition-colors"
                  >
                    PubMed <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: MULTI-DRUG INTERACTION CHECKER */}
      {subTab === 'interactions' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={rxInput}
                onChange={(e) => setRxInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddRxDrug()}
                placeholder="Nhập tên thuốc muốn thêm vào đơn (vd: Spironolactone, Enalapril, Ibuprofen, Warfarin...) rồi nhấn Enter"
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-3.5 text-sm"
              />
              <button
                type="button"
                onClick={handleAddRxDrug}
                className="inline-flex items-center justify-center gap-1 h-10 px-3.5 rounded-xl border border-[#0f3d82] text-[#0f3d82] dark:text-[#93c5fd] text-xs font-bold cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                Thêm thuốc
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {rxList.map((drug) => (
                <span
                  key={drug}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-[#0f3d82] dark:text-[#93c5fd]"
                >
                  {drug}
                  <button
                    type="button"
                    onClick={() => setRxList((prev) => prev.filter((x) => x !== drug))}
                    className="hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                value={rxEgfr}
                onChange={(e) => setRxEgfr(e.target.value)}
                placeholder="eGFR bệnh nhân (nếu có, vd: 35)"
                className="h-9 w-52 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
              />
              <button
                type="button"
                disabled={rxLoading || rxList.length < 2}
                onClick={() => handleCheckInteractions(false)}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {rxLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                {rxLoading ? 'Đang quét tương tác...' : `Kiểm tra tương tác (${rxList.length} thuốc)`}
              </button>
            </div>
          </div>

          {rxReport && (
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Kết quả rà soát tương tác đơn thuốc
                  </h4>
                  {rxReport.isOfflineMatch && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10.5px]">
                      <Zap className="w-3 h-3" />
                      Quét Offline 0 giây
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {rxReport.isOfflineMatch && (
                    <button
                      type="button"
                      disabled={rxLoading}
                      onClick={() => handleCheckInteractions(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#0f3d82]/30 text-[#0f3d82] dark:text-[#93c5fd] hover:bg-blue-50 dark:hover:bg-blue-950/40 text-[11px] font-semibold cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Quét sâu thêm bằng AI
                    </button>
                  )}
                  <span
                    className={cn(
                      'px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase',
                      rxReport.overall_risk === 'high'
                        ? 'bg-rose-600 text-white'
                        : rxReport.overall_risk === 'moderate'
                          ? 'bg-amber-500 text-white'
                          : 'bg-emerald-600 text-white'
                    )}
                  >
                    Nguy cơ: {rxReport.overall_risk}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {rxReport.interactions.map((it, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      'rounded-xl border p-3 space-y-1',
                      it.severity === 'contraindicated' || it.severity === 'major'
                        ? 'border-rose-300 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/25'
                        : it.severity === 'moderate'
                          ? 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20'
                          : 'border-slate-200 dark:border-slate-700'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">{it.pair}</span>
                      <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10">
                        {it.severity}
                      </span>
                    </div>
                    <div><strong>Cơ chế:</strong> {it.mechanism}</div>
                    <div><strong>Hậu quả lâm sàng:</strong> {it.clinical_consequence}</div>
                    <div className="text-emerald-800 dark:text-emerald-300 font-semibold">
                      ✅ Xử trí / Thuốc thay thế: {it.practical_action_or_alternative}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 text-slate-800 dark:text-slate-200">
                <strong>💡 Tóm tắt khuyến nghị:</strong> {rxReport.summary_advice}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <div>📚 {rxReport.references.join(' · ')}</div>
                <a
                  href={`https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(rxList.slice(0, 3).join(' ') + ' drug interaction')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-[#0f3d82] hover:text-white font-semibold transition-colors"
                >
                  Đối chiếu PubMed <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
