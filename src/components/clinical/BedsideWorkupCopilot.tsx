'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FlaskConical,
  Loader2,
  Pill,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import { matchInstantWorkupTemplate } from '@/data/clinicalWorkupTemplates';
import { safeClinicalPost } from '@/lib/clinicalFetch';
import { DEFAULT_QUIZ_MODEL } from '@/lib/geminiModels';

interface WorkupData {
  red_flags: string[];
  history_questions: Array<{ id: string; question: string; clinical_purpose: string }>;
  exam_items: Array<{ id: string; maneuver: string; clinical_purpose: string }>;
  workup_tier1: Array<{ test: string; purpose: string; key_finding: string }>;
  workup_tier2: Array<{ test: string; purpose: string; when_to_order: string }>;
  avoid_overtesting: string[];
  related_lesson_keywords: string[];
  references: string[];
}

interface DdxData {
  must_not_miss: Array<{
    diagnosis: string;
    probability_pct: number;
    supporting_points: string;
    against_points: string;
    key_rule_out_test: string;
  }>;
  ranked_ddx: Array<{
    diagnosis: string;
    probability_pct: number;
    tier: string;
    supporting_points: string;
    against_points: string;
    distinguishing_clues: string;
    next_step: string;
  }>;
  cognitive_bias_alert: string;
  references: string[];
}

interface PlanData {
  disposition: string;
  immediate_stabilization: string[];
  practical_orders: Array<{
    drug_or_intervention: string;
    packaging_vn: string;
    exact_preparation_and_mixing: string;
    dose_and_rate: string;
    duration_and_timing: string;
    monitoring_and_safety: string;
  }>;
  avoid_pitfalls: string[];
  patient_counseling: string[];
  references: string[];
}

const QUICK_SYMPTOMS = [
  'Khó thở cấp, SpO2 giảm',
  'Đau ngực trái cấp tính',
  'Đau bụng cấp hố chậu phải',
  'Sốt cao rét run chưa rõ ổ nhiễm khuẩn',
  'Yếu liệt nửa người đột ngột',
  'Nôn ra máu / đi ngoài phân đen',
  'Đau đầu dữ dội đột ngột như sét đánh',
  'Trẻ nhỏ sốt cao co giật',
  'Ngất / Chóng mặt cấp',
];

const QUICK_COMORBIDITIES = [
  'THA',
  'ĐTĐ 2',
  'Bệnh mạch vành',
  'Suy tim',
  'COPD / Hen',
  'Bệnh thận mạn',
  'Xơ gan',
  'Rung nhĩ',
  'Đột quỵ cũ',
  'Ung thư',
];

const QUICK_ALLERGIES = [
  'Không rõ dị ứng',
  'Penicillin / Beta-lactam',
  'NSAID / Aspirin',
  'Thuốc cản quang',
];

export function BedsideWorkupCopilot() {
  const { lessons, geminiApiKey, settings, showToast } = useApp();

  // Anonymized patient intake (NEVER store patient PII)
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'Nam' | 'Nữ' | 'Chưa rõ'>('Nam');
  const [weightKg, setWeightKg] = useState('');
  const [egfr, setEgfr] = useState('');

  // Split dedicated numeric Vitals inputs (instant iPhone numeric keypad + automatic abnormal alerts!)
  const [hr, setHr] = useState(''); // Mạch (l/p)
  const [sbp, setSbp] = useState(''); // HATT (mmHg)
  const [dbp, setDbp] = useState(''); // HATTr (mmHg)
  const [rr, setRr] = useState(''); // Nhịp thở (l/p)
  const [spo2, setSpo2] = useState(''); // SpO2 (%)
  const [temp, setTemp] = useState(''); // Nhiệt độ (°C)
  const [gcs, setGcs] = useState(''); // GCS (/15)

  // Quick-toggle Comorbidities & Allergies + short optional extra text
  const [selectedComorbids, setSelectedComorbids] = useState<string[]>([]);
  const [extraComorbids, setExtraComorbids] = useState('');
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>(['Không rõ dị ứng']);
  const [extraAllergies, setExtraAllergies] = useState('');

  // Step 1: Workup state (supports INSTANT 0ms template OR optional AI deep personalization)
  const [workupLoading, setWorkupLoading] = useState(false);
  const [workupSource, setWorkupSource] = useState<'instant' | 'ai' | null>(null);
  const [workup, setWorkup] = useState<WorkupData | null>(null);
  const [findingMarks, setFindingMarks] = useState<Record<string, 'pos' | 'neg'>>({});
  const [customNotes, setCustomNotes] = useState('');
  const [labsAndImaging, setLabsAndImaging] = useState('');

  // Step 2: DDx state
  const [ddxLoading, setDdxLoading] = useState(false);
  const [ddx, setDdx] = useState<DdxData | null>(null);

  // Step 3: Doctor-chosen Working Diagnosis & Treatment Plan
  const [workingDiagnosis, setWorkingDiagnosis] = useState('');
  const [planLoading, setPlanLoading] = useState(false);
  const [plan, setPlan] = useState<PlanData | null>(null);

  // Auto-detect abnormal vital signs in real time (0ms offline safety check!)
  const vitalAlerts = useMemo(() => {
    const alerts: string[] = [];
    const hrNum = Number(hr);
    const sbpNum = Number(sbp);
    const rrNum = Number(rr);
    const spo2Num = Number(spo2);
    const tempNum = Number(temp);
    const gcsNum = Number(gcs);

    if (spo2 && spo2Num > 0 && spo2Num < 94) {
      alerts.push(spo2Num < 90 ? `🚨 SpO₂ rất thấp (${spo2Num}%)` : `⚠️ SpO₂ giảm (${spo2Num}%)`);
    }
    if (sbp && sbpNum > 0) {
      if (sbpNum < 90) alerts.push(`🚨 Tụt HA (${sbpNum}/${dbp || '?'} mmHg)`);
      else if (sbpNum >= 180) alerts.push(`🚨 Tăng HA nặng (${sbpNum}/${dbp || '?'} mmHg)`);
    }
    if (hr && hrNum > 0) {
      if (hrNum > 110) alerts.push(`⚠️ Mạch rất nhanh (${hrNum} l/p)`);
      else if (hrNum < 50) alerts.push(`⚠️ Mạch chậm (${hrNum} l/p)`);
    }
    if (rr && rrNum > 0 && (rrNum >= 22 || rrNum < 10)) {
      alerts.push(`⚠️ Nhịp thở bất thường (${rrNum} l/p)`);
    }
    if (temp && tempNum > 0 && (tempNum >= 38.0 || tempNum < 36.0)) {
      alerts.push(tempNum >= 38.0 ? `⚠️ Sốt (${tempNum}°C)` : `⚠️ Hạ thân nhiệt (${tempNum}°C)`);
    }
    if (gcs && gcsNum > 0 && gcsNum < 15) {
      alerts.push(gcsNum <= 8 ? `🚨 Hôn mê nặng (GCS ${gcsNum}/15 — cân nhắc NKQ!)` : `⚠️ Rối loạn ý thức (GCS ${gcsNum}/15)`);
    }
    return alerts;
  }, [hr, sbp, dbp, rr, spo2, temp, gcs]);

  const formattedVitals = useMemo(() => {
    const parts: string[] = [];
    if (hr) parts.push(`Mạch ${hr} l/p`);
    if (sbp || dbp) parts.push(`HA ${sbp || '?'}/${dbp || '?'} mmHg`);
    if (rr) parts.push(`Nhịp thở ${rr} l/p`);
    if (spo2) parts.push(`SpO2 ${spo2}%`);
    if (temp) parts.push(`Nhiệt độ ${temp}°C`);
    if (gcs) parts.push(`GCS ${gcs}/15`);
    return parts.join(', ');
  }, [hr, sbp, dbp, rr, spo2, temp, gcs]);

  const formattedComorbidities = useMemo(() => {
    return [...selectedComorbids, extraComorbids.trim()].filter(Boolean).join(', ');
  }, [selectedComorbids, extraComorbids]);

  const formattedAllergies = useMemo(() => {
    return [...selectedAllergies, extraAllergies.trim()].filter(Boolean).join(', ');
  }, [selectedAllergies, extraAllergies]);

  const toggleComorbid = (tag: string) => {
    setSelectedComorbids((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
    );
  };

  const toggleAllergy = (tag: string) => {
    if (tag === 'Không rõ dị ứng') {
      setSelectedAllergies(['Không rõ dị ứng']);
      return;
    }
    setSelectedAllergies((prev) => {
      const cleaned = prev.filter((x) => x !== 'Không rõ dị ứng');
      return cleaned.includes(tag) ? cleaned.filter((x) => x !== tag) : [...cleaned, tag];
    });
  };

  // Match related lessons from the 321-lesson catalog automatically!
  const relatedLessons = useMemo(() => {
    if (!workup?.related_lesson_keywords?.length) return [];
    const kws = workup.related_lesson_keywords.map((k) => k.toLowerCase().trim()).filter((k) => k.length >= 3);
    if (kws.length === 0) return [];
    const scored = lessons
      .map((l) => {
        const lowerTitle = l.title.toLowerCase();
        let score = 0;
        for (const kw of kws) {
          if (lowerTitle.includes(kw)) score += 3;
          else {
            const parts = kw.split(/\s+/).filter((p) => p.length >= 3);
            for (const p of parts) {
              if (lowerTitle.includes(p)) score += 1;
            }
          }
        }
        return { lesson: l, score };
      })
      .filter((x) => x.score >= 2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
    return scored.map((x) => x.lesson);
  }, [workup, lessons]);

  const toggleFinding = (key: string, val: 'pos' | 'neg') => {
    setFindingMarks((prev) => {
      if (prev[key] === val) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      return { ...prev, [key]: val };
    });
  };

  /**
   * INSTANT 0ms workup first! Falls back to fast AI only for rare/unlisted symptoms OR when user clicks "AI Cá nhân hóa".
   */
  const handleGenerateWorkup = async (overrideSymptom?: string, forceAi = false) => {
    const symptom = (overrideSymptom ?? chiefComplaint).trim();
    if (!symptom) {
      showToast('Hãy nhập triệu chứng chính của bệnh nhân trước.', 'error');
      return;
    }
    if (overrideSymptom) setChiefComplaint(overrideSymptom);

    setDdx(null);
    setPlan(null);
    setFindingMarks({});

    // 1. INSTANT 0ms match against built-in standard protocols (zero wait, zero tokens!)
    if (!forceAi) {
      const instantMatch = matchInstantWorkupTemplate(symptom);
      if (instantMatch) {
        setWorkup({
          red_flags: instantMatch.red_flags,
          history_questions: instantMatch.history_questions,
          exam_items: instantMatch.exam_items,
          workup_tier1: instantMatch.workup_tier1,
          workup_tier2: instantMatch.workup_tier2,
          avoid_overtesting: instantMatch.avoid_overtesting,
          related_lesson_keywords: instantMatch.related_lesson_keywords,
          references: instantMatch.references,
        });
        setWorkupSource('instant');
        return;
      }
    }

    // 2. Fast AI path for rare/custom symptoms or explicit user personalization
    setWorkupLoading(true);
    try {
      const data = await safeClinicalPost<{ workup: WorkupData }>(
        '/api/clinical/workup',
        {
          action: 'workup',
          chief_complaint: symptom,
          age,
          sex,
          comorbidities: formattedComorbidities,
          vitals: formattedVitals,
          model: settings.gemini_model || DEFAULT_QUIZ_MODEL,
        },
        geminiApiKey
      );
      setWorkup(data.workup);
      setWorkupSource('ai');
      showToast('AI đã cá nhân hóa Checklist Hỏi – Khám – CLS cho ca này!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kết nối AI lâm sàng.', 'error');
    } finally {
      setWorkupLoading(false);
    }
  };

  const handleGenerateDdx = async () => {
    if (!chiefComplaint.trim()) return;
    setDdxLoading(true);
    setPlan(null);

    const posList: string[] = [];
    const negList: string[] = [];
    if (workup) {
      for (const h of workup.history_questions) {
        if (findingMarks[`h_${h.id}`] === 'pos') posList.push(h.question);
        if (findingMarks[`h_${h.id}`] === 'neg') negList.push(h.question);
      }
      for (const e of workup.exam_items) {
        if (findingMarks[`e_${e.id}`] === 'pos') posList.push(e.maneuver);
        if (findingMarks[`e_${e.id}`] === 'neg') negList.push(e.maneuver);
      }
    }
    if (customNotes.trim()) posList.push(`Ghi chú khám thêm: ${customNotes.trim()}`);

    try {
      const data = await safeClinicalPost<{ ddx: DdxData }>(
        '/api/clinical/workup',
        {
          action: 'ddx',
          chief_complaint: chiefComplaint,
          age,
          sex,
          comorbidities: formattedComorbidities,
          vitals: formattedVitals,
          findings_positive: posList.join('; '),
          findings_negative: negList.join('; '),
          labs_and_imaging: labsAndImaging,
          model: settings.gemini_model || DEFAULT_QUIZ_MODEL,
        },
        geminiApiKey
      );
      setDdx(data.ddx);
      if (data.ddx?.ranked_ddx?.[0]?.diagnosis) {
        setWorkingDiagnosis(data.ddx.ranked_ddx[0].diagnosis);
      }
      showToast('Đã hoàn tất bảng Chẩn đoán phân biệt từ Cao → Thấp!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kết nối AI.', 'error');
    } finally {
      setDdxLoading(false);
    }
  };

  const handleGeneratePlan = async (diagOverride?: string) => {
    const diag = (diagOverride ?? workingDiagnosis).trim();
    if (!diag) {
      showToast('Hãy chọn hoặc nhập Chẩn đoán làm việc của bác sĩ trước.', 'error');
      return;
    }
    if (diagOverride) setWorkingDiagnosis(diagOverride);
    setPlanLoading(true);
    try {
      const data = await safeClinicalPost<{ plan: PlanData }>(
        '/api/clinical/workup',
        {
          action: 'plan',
          working_diagnosis: diag,
          age,
          sex,
          weight_kg: weightKg,
          egfr,
          allergies: formattedAllergies,
          comorbidities: formattedComorbidities,
          clinical_context: `Triệu chứng: ${chiefComplaint}. Sinh hiệu: ${formattedVitals}. CLS: ${labsAndImaging}. ${customNotes}`,
          model: settings.gemini_model || DEFAULT_QUIZ_MODEL,
        },
        geminiApiKey
      );
      setPlan(data.plan);
      showToast('Đã lập Khung Kế hoạch Điều trị & Cách pha/dùng thuốc thực chiến!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kết nối AI.', 'error');
    } finally {
      setPlanLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Privacy & Clinical Safety Reminder */}
      <div className="rounded-xl border border-amber-200/90 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-100">
        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Nguyên tắc an toàn y khoa &amp; bảo mật:</strong> Tuyệt đối <strong>không nhập họ tên, CCCD, SĐT bệnh nhân thật</strong>. Mọi gợi ý chỉ hỗ trợ tư duy — <strong>bác sĩ trực tiếp khám quyết định cuối cùng</strong>.
        </p>
      </div>

      {/* Step 0: Fast Bedside Intake Card */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-[#b91c1c] dark:text-rose-400" />
            Bước 1 · Tiếp nhận Bệnh nhân (Checklist hiện Tức thì · 0 giây)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gõ hoặc chọn triệu chứng thường gặp để mở ngay Checklist chuẩn ĐHYHN/BYT trong 0.01 giây; chỉ dùng AI khi phân tích DDx &amp; lập Y lệnh.
          </p>
        </div>

        {/* Chief Complaint Input */}
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGenerateWorkup()}
              placeholder="Gõ triệu chứng chính (vd: Khó thở, Đau ngực, Đau bụng, Sốt, Đau đầu...)"
              className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0f3d82]"
            />
            <button
              type="button"
              disabled={workupLoading}
              onClick={() => handleGenerateWorkup()}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0 shadow-xs"
            >
              {workupLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              {workupLoading ? 'Đang tải...' : 'Mở Checklist ngay'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_SYMPTOMS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => handleGenerateWorkup(sym)}
                className={cn(
                  'px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors',
                  chiefComplaint === sym
                    ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-[#0f3d82] text-slate-700 dark:text-slate-300'
                )}
              >
                {sym}
              </button>
            ))}
          </div>
        </div>

        {/* Basic Demographics (Split numeric inputs) */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Thông số cơ bản (Chỉ điền số)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">Tuổi</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="62"
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-2.5 pr-10 font-mono text-sm font-semibold"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">tuổi</span>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">Giới tính</label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as 'Nam' | 'Nữ' | 'Chưa rõ')}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm font-medium"
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
                <option value="Chưa rõ">Chưa rõ</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">Cân nặng</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="60"
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-2.5 pr-8 font-mono text-sm font-semibold"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">kg</span>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">eGFR (nếu có)</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={egfr}
                  onChange={(e) => setEgfr(e.target.value)}
                  placeholder="90"
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-2.5 pr-12 font-mono text-sm font-semibold"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">ml/p</span>
              </div>
            </div>
          </div>
        </div>

        {/* Dedicated Split Numeric Vital Signs Grid (1 number per box — instant mobile keypad!) */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Sinh hiệu (Từng ô số riêng · Tự cảnh báo đỏ khi bất thường)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {/* Mạch */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">Mạch</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={hr}
                  onChange={(e) => setHr(e.target.value)}
                  placeholder="80"
                  className={cn(
                    'w-full h-9 rounded-lg border pl-2.5 pr-9 font-mono text-sm font-bold',
                    hr && (Number(hr) > 100 || Number(hr) < 50)
                      ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                  )}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">l/p</span>
              </div>
            </div>

            {/* Huyết áp (2 ô số HATT / HATTr) */}
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">
                Huyết áp (mmHg)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  inputMode="numeric"
                  value={sbp}
                  onChange={(e) => setSbp(e.target.value)}
                  placeholder="120"
                  aria-label="Huyết áp tâm thu"
                  className={cn(
                    'w-full h-9 rounded-lg border px-2 font-mono text-sm font-bold text-center',
                    sbp && (Number(sbp) < 90 || Number(sbp) >= 180)
                      ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                  )}
                />
                <span className="text-slate-400 font-bold">/</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={dbp}
                  onChange={(e) => setDbp(e.target.value)}
                  placeholder="80"
                  aria-label="Huyết áp tâm trương"
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 font-mono text-sm font-bold text-center"
                />
              </div>
            </div>

            {/* Nhịp thở */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">Nhịp thở</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={rr}
                  onChange={(e) => setRr(e.target.value)}
                  placeholder="18"
                  className={cn(
                    'w-full h-9 rounded-lg border pl-2.5 pr-9 font-mono text-sm font-bold',
                    rr && (Number(rr) >= 22 || Number(rr) < 10)
                      ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                  )}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">l/p</span>
              </div>
            </div>

            {/* SpO2 */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">SpO₂</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={spo2}
                  onChange={(e) => setSpo2(e.target.value)}
                  placeholder="98"
                  className={cn(
                    'w-full h-9 rounded-lg border pl-2.5 pr-7 font-mono text-sm font-bold',
                    spo2 && Number(spo2) < 94
                      ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                  )}
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">%</span>
              </div>
            </div>

            {/* Nhiệt độ */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">Nhiệt độ</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  value={temp}
                  onChange={(e) => setTemp(e.target.value)}
                  placeholder="37.0"
                  className={cn(
                    'w-full h-9 rounded-lg border pl-2.5 pr-7 font-mono text-sm font-bold',
                    temp && (Number(temp) >= 38 || Number(temp) < 36)
                      ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                  )}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">°C</span>
              </div>
            </div>

            {/* GCS */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">GCS</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={gcs}
                  onChange={(e) => setGcs(e.target.value)}
                  placeholder="15"
                  className={cn(
                    'w-full h-9 rounded-lg border pl-2.5 pr-8 font-mono text-sm font-bold',
                    gcs && Number(gcs) < 15
                      ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                  )}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">/15</span>
              </div>
            </div>
          </div>

          {/* Instant Live Abnormal Vitals Banner */}
          {vitalAlerts.length > 0 && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/35 px-3 py-2 text-xs font-semibold text-[#b91c1c] dark:text-rose-300 flex flex-wrap gap-x-3 gap-y-1">
              {vitalAlerts.map((a, i) => (
                <span key={i}>{a}</span>
              ))}
            </div>
          )}
        </div>

        {/* 1-Tap Comorbidities & Allergies Chips (no tedious typing!) */}
        <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Bệnh nền (Chạm chọn nhanh)
            </div>
            <div className="flex flex-wrap gap-1">
              {QUICK_COMORBIDITIES.map((tag) => {
                const active = selectedComorbids.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleComorbid(tag)}
                    className={cn(
                      'px-2 py-0.5 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors',
                      active
                        ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={extraComorbids}
              onChange={(e) => setExtraComorbids(e.target.value)}
              placeholder="Bệnh nền / thuốc đang dùng khác (nếu có)..."
              className="w-full h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Dị ứng thuốc (Chạm chọn nhanh)
            </div>
            <div className="flex flex-wrap gap-1">
              {QUICK_ALLERGIES.map((tag) => {
                const active = selectedAllergies.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleAllergy(tag)}
                    className={cn(
                      'px-2 py-0.5 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors',
                      active
                        ? tag === 'Không rõ dị ứng'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-[#b91c1c] border-[#b91c1c] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={extraAllergies}
              onChange={(e) => setExtraAllergies(e.target.value)}
              placeholder="Dị ứng thuốc khác (nếu có)..."
              className="w-full h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Step 1 Result: Red Flags + Interactive History & Exam Checklists + Tiered Workup */}
      {workup && (
        <div className="space-y-4">
          {/* Instant vs AI source strip + Optional AI Personalize button */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
              {workupSource === 'instant' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                  <Zap className="w-3.5 h-3.5" />
                  Checklist chuẩn ĐHYHN / BYT · Hiện tức thì (0 giây · 0 token)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-950/60 text-[#0f3d82] dark:text-[#93c5fd]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Đã cá nhân hóa bằng AI theo tình huống ca bệnh
                </span>
              )}
            </div>
            {workupSource === 'instant' && (
              <button
                type="button"
                disabled={workupLoading}
                onClick={() => handleGenerateWorkup(chiefComplaint, true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#0f3d82]/25 bg-white dark:bg-slate-900 hover:border-[#0f3d82] text-[11px] font-semibold text-[#0f3d82] dark:text-[#93c5fd] cursor-pointer"
              >
                {workupLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                AI Cá nhân hóa sâu theo bệnh nền/sinh hiệu này
              </button>
            )}
          </div>

          {/* Red Flags */}
          <div className="rounded-2xl border border-rose-300/90 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/30 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#b91c1c] dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              🚩 Cờ Đỏ Cấp Cứu (Kiểm tra &amp; loại trừ trong 5 phút đầu!)
            </div>
            <ul className="grid sm:grid-cols-2 gap-1.5 text-xs text-rose-950 dark:text-rose-100">
              {workup.red_flags.map((rf, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="font-bold text-[#b91c1c] dark:text-rose-400">•</span>
                  <span>{rf}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 2-Column Interactive History & Exam Checklists */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <ClipboardList className="w-4 h-4 text-[#0f3d82] dark:text-[#93c5fd]" />
                Checklist Hỏi Bệnh Sử (Tích + / − sau khi hỏi)
              </h3>
              <div className="space-y-2">
                {workup.history_questions.map((hq) => {
                  const mark = findingMarks[`h_${hq.id}`];
                  return (
                    <div
                      key={hq.id}
                      className={cn(
                        'rounded-xl border p-2.5 flex items-start justify-between gap-2 transition-colors',
                        mark === 'pos'
                          ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/25'
                          : mark === 'neg'
                            ? 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 opacity-80'
                            : 'border-slate-200/80 dark:border-slate-800'
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {hq.question}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          🎯 {hq.clinical_purpose}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFinding(`h_${hq.id}`, 'pos')}
                          title="Có / Dương tính (+)"
                          className={cn(
                            'w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer border',
                            mark === 'pos'
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-emerald-500'
                          )}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFinding(`h_${hq.id}`, 'neg')}
                          title="Không / Âm tính (−)"
                          className={cn(
                            'w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer border',
                            mark === 'neg'
                              ? 'bg-slate-700 border-slate-700 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-500'
                          )}
                        >
                          −
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-[#b91c1c] dark:text-rose-400" />
                Checklist Khám Thực Thể Trọng Tâm (Tích + / −)
              </h3>
              <div className="space-y-2">
                {workup.exam_items.map((ex) => {
                  const mark = findingMarks[`e_${ex.id}`];
                  return (
                    <div
                      key={ex.id}
                      className={cn(
                        'rounded-xl border p-2.5 flex items-start justify-between gap-2 transition-colors',
                        mark === 'pos'
                          ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/25'
                          : mark === 'neg'
                            ? 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 opacity-80'
                            : 'border-slate-200/80 dark:border-slate-800'
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {ex.maneuver}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          🎯 {ex.clinical_purpose}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFinding(`e_${ex.id}`, 'pos')}
                          title="Dương tính / Bất thường (+)"
                          className={cn(
                            'w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer border',
                            mark === 'pos'
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-emerald-500'
                          )}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFinding(`e_${ex.id}`, 'neg')}
                          title="Âm tính / Bình thường (−)"
                          className={cn(
                            'w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer border',
                            mark === 'neg'
                              ? 'bg-slate-700 border-slate-700 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-500'
                          )}
                        >
                          −
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Tiered Lab & Imaging Workup */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4 text-[#0f3d82] dark:text-[#93c5fd]" />
              Đề xuất Cận Lâm Sàng theo Tầng (Ghi rõ mục đích — Chống lạm dụng!)
            </h3>
            <div className="grid lg:grid-cols-2 gap-3">
              <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/70 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-2">
                <div className="text-xs font-bold text-[#0f3d82] dark:text-[#93c5fd]">
                  Tầng 1 · Làm ngay tại giường / Cấp cứu
                </div>
                {workup.workup_tier1.map((t, i) => (
                  <div key={i} className="text-xs space-y-0.5 border-t border-blue-100 dark:border-blue-900/50 pt-1.5 first:border-0 first:pt-0">
                    <div className="font-bold text-slate-900 dark:text-slate-100">{t.test}</div>
                    <div className="text-slate-600 dark:text-slate-300">Mục đích: {t.purpose}</div>
                    <div className="text-[11px] text-[#0f3d82] dark:text-blue-300">Tìm dấu hiệu: {t.key_finding}</div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/30 p-3 space-y-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Tầng 2 · Chuyên sâu (CHỈ định khi có chỉ định)
                </div>
                {workup.workup_tier2.map((t, i) => (
                  <div key={i} className="text-xs space-y-0.5 border-t border-slate-200/70 dark:border-slate-700/50 pt-1.5 first:border-0 first:pt-0">
                    <div className="font-bold text-slate-900 dark:text-slate-100">{t.test}</div>
                    <div className="text-slate-600 dark:text-slate-300">Mục đích: {t.purpose}</div>
                    <div className="text-[11px] text-amber-700 dark:text-amber-300">Chỉ làm khi: {t.when_to_order}</div>
                  </div>
                ))}
              </div>
            </div>
            {workup.avoid_overtesting.length > 0 && (
              <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                <strong>🚫 Tránh chỉ định thừa thãi:</strong> {workup.avoid_overtesting.join(' · ')}
              </div>
            )}

            {relatedLessons.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-[#0f3d82]" />
                  Bài học liên quan trong Kho 321 bài:
                </span>
                {relatedLessons.map((l) => (
                  <Link
                    key={l.stt}
                    href={`/lessons/${l.stt}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#f0f5ff] dark:bg-blue-950/50 border border-[#0f3d82]/20 text-[11px] font-semibold text-[#0f3d82] dark:text-[#93c5fd] hover:underline"
                  >
                    {l.stt} · {l.title}
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Step 2 Trigger: Enter Results -> AI Deep DDx Reasoning */}
          <div className="rounded-2xl border border-[#0f3d82]/25 dark:border-blue-800/80 bg-[#f5f8ff] dark:bg-slate-900 p-4 space-y-3">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Brain className="w-4 h-4 text-[#0f3d82] dark:text-[#93c5fd]" />
              Bước 2 · Nhập kết quả khám &amp; CLS đã có → AI Biện luận Chẩn đoán Phân biệt (Cao → Thấp)
            </h3>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <textarea
                rows={2}
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Ghi thêm dấu hiệu khám được ngoài checklist trên (nếu có)..."
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={labsAndImaging}
                onChange={(e) => setLabsAndImaging(e.target.value)}
                placeholder="Kết quả CLS / ECG / X-quang / CT hiện có (vd: ECG ST chênh lên V1-V4, Troponin I 250 ng/L)..."
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              disabled={ddxLoading}
              onClick={handleGenerateDdx}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
            >
              {ddxLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Brain className="w-3.5 h-3.5" />}
              {ddxLoading ? 'AI đang biện luận DDx sâu...' : 'Phân tích & Xếp hạng Chẩn đoán Phân biệt'}
            </button>
          </div>
        </div>
      )}

      {/* Step 2 Result: Must-Not-Miss + Ranked DDx */}
      {ddx && (
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 px-3.5 py-2.5 text-xs text-indigo-950 dark:text-indigo-100">
            <strong>🧠 Bẫy tư duy cần cảnh giác (Cognitive Bias):</strong> {ddx.cognitive_bias_alert}
          </div>

          <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h3 className="text-xs sm:text-sm font-bold text-[#b91c1c] dark:text-rose-400">
              🚨 Nhóm Bệnh Nguy Hiểm TUYỆT ĐỐI KHÔNG ĐƯỢC BỎ SÓT (Must-Not-Miss)
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ddx.must_not_miss.map((m, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/50 dark:bg-rose-950/20 p-3 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">{m.diagnosis}</span>
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-rose-600 text-white shrink-0">
                      ~{m.probability_pct}%
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                    <strong>Ủng hộ:</strong> {m.supporting_points}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    <strong>Chưa khớp:</strong> {m.against_points}
                  </p>
                  <p className="text-[11px] font-semibold text-[#b91c1c] dark:text-rose-300">
                    🔑 Loại trừ bằng: {m.key_rule_out_test}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleGeneratePlan(m.diagnosis)}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#0f3d82] dark:text-[#93c5fd] hover:underline cursor-pointer"
                  >
                    Chọn lập kế hoạch điều trị <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
              📊 Bảng Chẩn Đoán Phân Biệt Xếp Từ Xác Suất CAO → THẤP
            </h3>
            <div className="space-y-2.5">
              {ddx.ranked_ddx.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-400">#{idx + 1}</span>
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        {item.diagnosis}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            item.tier === 'high'
                              ? 'bg-[#b91c1c]'
                              : item.tier === 'moderate'
                                ? 'bg-amber-500'
                                : 'bg-slate-400'
                          )}
                          style={{ width: `${Math.min(100, Math.max(8, item.probability_pct))}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200 w-9 text-right">
                        {item.probability_pct}%
                      </span>
                      <button
                        type="button"
                        onClick={() => handleGeneratePlan(item.diagnosis)}
                        className="px-2.5 py-1 rounded-lg bg-[#f0f5ff] dark:bg-blue-950/60 border border-[#0f3d82]/25 text-[#0f3d82] dark:text-[#93c5fd] text-[11px] font-bold hover:bg-[#0f3d82] hover:text-white transition-colors cursor-pointer"
                      >
                        Chọn chẩn đoán này
                      </button>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2 text-[11.5px]">
                    <div className="text-emerald-800 dark:text-emerald-300">
                      <Check className="w-3 h-3 inline mr-1" />
                      <strong>Ủng hộ:</strong> {item.supporting_points}
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      <X className="w-3 h-3 inline mr-1 text-rose-500" />
                      <strong>Điểm trừ:</strong> {item.against_points}
                    </div>
                  </div>
                  <div className="text-[11.5px] text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 rounded-lg px-2.5 py-1.5">
                    <strong>Cách phân biệt:</strong> {item.distinguishing_clues} ·{' '}
                    <strong className="text-[#0f3d82] dark:text-[#93c5fd]">Bước kế tiếp:</strong> {item.next_step}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Step 3: Doctor Final Working Diagnosis */}
          <div className="rounded-2xl border border-emerald-300/80 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-2.5">
            <h3 className="text-xs sm:text-sm font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <Pill className="w-4 h-4" />
              Bước 3 · Bác sĩ tự chốt Chẩn đoán Làm việc → Lập Kế hoạch Điều trị &amp; Cách Pha/Dùng Thuốc Thực Chiến
            </h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={workingDiagnosis}
                onChange={(e) => setWorkingDiagnosis(e.target.value)}
                placeholder="Bác sĩ nhập hoặc chọn chẩn đoán cuối cùng..."
                className="flex-1 h-10 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 px-3 text-sm"
              />
              <button
                type="button"
                disabled={planLoading}
                onClick={() => handleGeneratePlan()}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0"
              >
                {planLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {planLoading ? 'Đang soạn Y lệnh...' : 'Gợi ý Kế hoạch & Cách Pha Thuốc'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 3 Result: Practical Vietnamese Hospital Treatment Plan & Drug Prep Orders */}
      {plan && (
        <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                📋 Khung Kế Hoạch Điều Trị Tham Khảo: {workingDiagnosis}
              </h3>
              <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium mt-0.5">
                🏥 Phân tầng điều trị: {plan.disposition}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
              1. Ổn định ban đầu &amp; Theo dõi
            </div>
            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5">
              {plan.immediate_stabilization.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#0f3d82] dark:text-[#93c5fd]">
              2. Chi tiết Thuốc, Cách lấy – Pha dịch – Tốc độ truyền / Cách uống chuẩn bệnh viện VN
            </div>
            <div className="space-y-2.5">
              {plan.practical_orders.map((ord, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {i + 1}. {ord.drug_or_intervention}
                    </span>
                    <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-[#0f3d82] dark:text-[#93c5fd] font-semibold">
                      {ord.packaging_vn}
                    </span>
                  </div>
                  <div className="text-slate-800 dark:text-slate-200">
                    <strong>🧪 Cách pha / Lấy thuốc:</strong> {ord.exact_preparation_and_mixing}
                  </div>
                  <div className="text-slate-800 dark:text-slate-200">
                    <strong>⏱️ Liều &amp; Tốc độ / Cách dùng:</strong> {ord.dose_and_rate} ({ord.duration_and_timing})
                  </div>
                  <div className="text-amber-800 dark:text-amber-300 text-[11.5px]">
                    <strong>⚠️ Theo dõi &amp; An toàn:</strong> {ord.monitoring_and_safety}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/50 dark:bg-rose-950/20 p-3 space-y-1">
              <div className="font-bold text-[#b91c1c] dark:text-rose-300">🚫 Lỗi kê đơn &amp; pha thuốc cần tránh</div>
              <ul className="list-disc pl-4 space-y-1 text-rose-950 dark:text-rose-100">
                {plan.avoid_pitfalls.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1">
              <div className="font-bold text-slate-800 dark:text-slate-200">🗣️ Dặn dò bệnh nhân &amp; tái khám</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                {plan.patient_counseling.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div>
              {plan.references.length > 0 && (
                <>
                  📚 <strong>Nguồn tham khảo:</strong> {plan.references.join(' · ')}
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Đối chiếu gốc:</span>
              <a
                href={`https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(workingDiagnosis + ' guideline treatment')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-[#0f3d82] hover:text-white font-semibold transition-colors"
              >
                PubMed <ExternalLink className="w-2.5 h-2.5" />
              </a>
              <a
                href={`https://www.uptodate.com/contents/search?search=${encodeURIComponent(workingDiagnosis)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-[#0f3d82] hover:text-white font-semibold transition-colors"
              >
                UpToDate <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
