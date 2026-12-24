'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calculator,
  ChevronDown,
  ChevronUp,
  Flame,
  HeartPulse,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  EMERGENCY_POCKET_CARDS,
  solveAbgExact,
} from '@/data/clinicalCalculators';
import { ClinicalPracticeToolkit } from '@/components/clinical/ClinicalPracticeToolkit';

type CalcId =
  | 'gcs'
  | 'qsofa'
  | 'curb65'
  | 'chadsvasc'
  | 'egfr'
  | 'childpugh'
  | 'wells_pe'
  | 'corrected_na_ca';

export function ClinicalCalculatorsSuite() {
  const [section, setSection] = useState<'scores' | 'abg' | 'emergency' | 'practice'>('scores');
  const [activeCalc, setActiveCalc] = useState<CalcId>('gcs');

  // --- GCS ---
  const [gcsE, setGcsE] = useState(4);
  const [gcsV, setGcsV] = useState(5);
  const [gcsM, setGcsM] = useState(6);

  // --- qSOFA ---
  const [qsofaFlags, setQsofaFlags] = useState<Record<string, boolean>>({});

  // --- CURB-65 ---
  const [curbFlags, setCurbFlags] = useState<Record<string, boolean>>({});

  // --- CHA2DS2-VASc ---
  const [chadsFlags, setChadsFlags] = useState<Record<string, boolean>>({});

  // --- eGFR CKD-EPI 2021 ---
  const [egfrAge, setEgfrAge] = useState(55);
  const [egfrSex, setEgfrSex] = useState<'male' | 'female'>('male');
  const [egfrUnit, setEgfrUnit] = useState<'umol' | 'mgdl'>('umol');
  const [egfrCreat, setEgfrCreat] = useState(110);

  // --- Child-Pugh ---
  const [cpBili, setCpBili] = useState(1);
  const [cpAlb, setCpAlb] = useState(1);
  const [cpInr, setCpInr] = useState(1);
  const [cpAscites, setCpAscites] = useState(1);
  const [cpEnceph, setCpEnceph] = useState(1);

  // --- Wells PE ---
  const [wellsPeFlags, setWellsPeFlags] = useState<Record<string, boolean>>({});

  // --- Corrected Na & Ca ---
  const [rawNa, setRawNa] = useState(130);
  const [gluMmol, setGluMmol] = useState(25);
  const [rawCaMmol, setRawCaMmol] = useState(1.9);
  const [albGl, setAlbGl] = useState(25);

  // --- ABG Solver ---
  const [abgPh, setAbgPh] = useState(7.24);
  const [abgPaco2, setAbgPaco2] = useState(26);
  const [abgHco3, setAbgHco3] = useState(11);
  const [abgNa, setAbgNa] = useState(138);
  const [abgCl, setAbgCl] = useState(102);
  const [abgAlb, setAbgAlb] = useState(38);

  // --- Emergency expanded card ---
  const [openEmergencyId, setOpenEmergencyId] = useState<string>(EMERGENCY_POCKET_CARDS[0].id);

  // Calculations
  const gcsTotal = gcsE + gcsV + gcsM;

  const qsofaTotal = Object.values(qsofaFlags).filter(Boolean).length;
  const curbTotal = Object.values(curbFlags).filter(Boolean).length;

  const chadsTotal =
    (chadsFlags.chf ? 1 : 0) +
    (chadsFlags.htn ? 1 : 0) +
    (chadsFlags.age75 ? 2 : chadsFlags.age65 ? 1 : 0) +
    (chadsFlags.dm ? 1 : 0) +
    (chadsFlags.stroke ? 2 : 0) +
    (chadsFlags.vasc ? 1 : 0) +
    (chadsFlags.female ? 1 : 0);

  const egfrResult = useMemo(() => {
    const scrMgDl = egfrUnit === 'umol' ? Math.max(10, egfrCreat) / 88.4 : Math.max(0.1, egfrCreat);
    const kappa = egfrSex === 'female' ? 0.7 : 0.9;
    const alpha = egfrSex === 'female' ? -0.241 : -0.302;
    const sexFactor = egfrSex === 'female' ? 1.012 : 1.0;
    const ratio = scrMgDl / kappa;
    const val =
      142 *
      Math.pow(Math.min(ratio, 1), alpha) *
      Math.pow(Math.max(ratio, 1), -1.2) *
      Math.pow(0.9938, Math.max(18, egfrAge)) *
      sexFactor;
    const rounded = Math.round(val);
    let stage = 'G1 (≥ 90 · Bình thường / cao)';
    if (rounded < 15) stage = 'G5 (< 15 · Suy thận giai đoạn cuối — xem xét lọc máu & chỉnh liều tối đa!)';
    else if (rounded < 30) stage = 'G4 (15–29 · Giảm nặng — CHỐNG CHỈ ĐỊNH Metformin, chỉnh liều Lovenox/Kháng sinh!)';
    else if (rounded < 45) stage = 'G3b (30–44 · Giảm trung bình–nặng — chỉnh liều nhiều kháng sinh & DOAC!)';
    else if (rounded < 60) stage = 'G3a (45–59 · Giảm nhẹ–trung bình — thận trọng NSAID & cản quang!)';
    else if (rounded < 90) stage = 'G2 (60–89 · Giảm nhẹ)';
    return { egfr: rounded, stage, scrMgDl };
  }, [egfrAge, egfrSex, egfrUnit, egfrCreat]);

  const childPughTotal = cpBili + cpAlb + cpInr + cpAscites + cpEnceph;
  const childPughClass =
    childPughTotal <= 6
      ? 'Child-Pugh A (5–6 điểm · Xơ gan còn bù · Sống còn 1 năm ~100%)'
      : childPughTotal <= 9
        ? 'Child-Pugh B (7–9 điểm · Suy chức năng gan rõ · Thận trọng phẫu thuật & chỉnh liều thuốc chuyển hóa gan)'
        : 'Child-Pugh C (10–15 điểm · Xơ gan mất bù nặng · Tử vong 1 năm ~55% · Đánh giá ghép gan)';

  const wellsPeTotal =
    (wellsPeFlags.dvt ? 3 : 0) +
    (wellsPeFlags.peLikely ? 3 : 0) +
    (wellsPeFlags.hr100 ? 1.5 : 0) +
    (wellsPeFlags.immob ? 1.5 : 0) +
    (wellsPeFlags.prev ? 1.5 : 0) +
    (wellsPeFlags.hemo ? 1 : 0) +
    (wellsPeFlags.cancer ? 1 : 0);

  // Corrected Na (Katz: +1.6 mEq/L per 5.55 mmol/L above 5.55 mmol/L) & Corrected Ca (mmol/L: +0.02 * (40 - Alb))
  const correctedNa = rawNa + Math.max(0, (gluMmol - 5.55) / 5.55) * 1.6;
  const correctedCa = rawCaMmol + 0.02 * (40 - albGl);

  const abgResult = useMemo(
    () =>
      solveAbgExact({
        ph: abgPh,
        paco2: abgPaco2,
        hco3: abgHco3,
        na: abgNa,
        cl: abgCl,
        albumin: abgAlb,
      }),
    [abgPh, abgPaco2, abgHco3, abgNa, abgCl, abgAlb]
  );

  return (
    <div className="space-y-4">
      {/* Top 4-Segment Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 p-1">
        {[
          { id: 'scores' as const, label: 'Thang điểm MDCalc', icon: Calculator },
          { id: 'abg' as const, label: 'Giải Khí máu ABG', icon: Activity },
          { id: 'emergency' as const, label: 'Cấp cứu 5 Phút Đầu', icon: Flame },
          { id: 'practice' as const, label: 'Pháp lý · SBAR · EBM', icon: ShieldCheck },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={cn(
                'flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer',
                section === t.id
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

      {/* SECTION 1: INSTANT OFFLINE MDCALC SCORES */}
      {section === 'scores' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'gcs' as const, label: 'GCS (Hôn mê)' },
              { id: 'qsofa' as const, label: 'qSOFA (Sepsis)' },
              { id: 'curb65' as const, label: 'CURB-65 (Viêm phổi)' },
              { id: 'chadsvasc' as const, label: 'CHA₂DS₂-VASc (Rung nhĩ)' },
              { id: 'egfr' as const, label: 'eGFR (CKD-EPI 2021)' },
              { id: 'childpugh' as const, label: 'Child-Pugh (Xơ gan)' },
              { id: 'wells_pe' as const, label: 'Wells PE (Thuyên tắc phổi)' },
              { id: 'corrected_na_ca' as const, label: 'Hiệu chỉnh Na+ & Ca2+' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCalc(c.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors',
                  activeCalc === c.id
                    ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-[#0f3d82]'
                )}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-2xs">
            {/* GCS */}
            {activeCalc === 'gcs' && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Thang điểm Hôn mê Glasgow (GCS · 3–15 điểm)
                </h3>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1.5">
                    <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd]">Mắt (E: 1–4)</div>
                    {[
                      [4, '4 · Mở mắt tự nhiên'],
                      [3, '3 · Mở mắt khi gọi'],
                      [2, '2 · Mở mắt khi kích thích đau'],
                      [1, '1 · Không mở mắt'],
                    ].map(([val, lbl]) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() => setGcsE(Number(val))}
                        className={cn(
                          'w-full text-left px-2.5 py-1.5 rounded-lg border cursor-pointer',
                          gcsE === val
                            ? 'bg-[#0f3d82] border-[#0f3d82] text-white font-semibold'
                            : 'border-slate-200 dark:border-slate-700'
                        )}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd]">Lời nói (V: 1–5)</div>
                    {[
                      [5, '5 · Trả lời đúng, định hướng tốt'],
                      [4, '4 · Lẫn lộn, mất định hướng'],
                      [3, '3 · Nói từ vô nghĩa'],
                      [2, '2 · Âm thanh không rõ (rên)'],
                      [1, '1 · Không đáp ứng lời nói'],
                    ].map(([val, lbl]) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() => setGcsV(Number(val))}
                        className={cn(
                          'w-full text-left px-2.5 py-1.5 rounded-lg border cursor-pointer',
                          gcsV === val
                            ? 'bg-[#0f3d82] border-[#0f3d82] text-white font-semibold'
                            : 'border-slate-200 dark:border-slate-700'
                        )}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd]">Vận động (M: 1–6)</div>
                    {[
                      [6, '6 · Làm theo mệnh lệnh'],
                      [5, '5 · Gạt đúng chỗ đau'],
                      [4, '4 · Co rụt khi kích thích đau'],
                      [3, '3 · Gấp cứng mất vỏ'],
                      [2, '2 · Duỗi cứng mất não'],
                      [1, '1 · Không đáp ứng vận động'],
                    ].map(([val, lbl]) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() => setGcsM(Number(val))}
                        className={cn(
                          'w-full text-left px-2.5 py-1.5 rounded-lg border cursor-pointer',
                          gcsM === val
                            ? 'bg-[#0f3d82] border-[#0f3d82] text-white font-semibold'
                            : 'border-slate-200 dark:border-slate-700'
                        )}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                <div className={cn(
                  'rounded-xl p-3.5 border',
                  gcsTotal <= 8
                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                    : gcsTotal <= 12
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
                      : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                )}>
                  <div className="text-lg font-mono font-extrabold text-slate-900 dark:text-slate-100">
                    GCS = {gcsTotal}/15 (E{gcsE}V{gcsV}M{gcsM})
                  </div>
                  <p className="text-xs mt-1 text-slate-700 dark:text-slate-200">
                    {gcsTotal <= 8
                      ? '🚨 HÔN MÊ NẶNG (GCS ≤ 8): Chỉ định ĐẶT ỐNG NỘI KHÍ QUẢN bảo vệ đường thở ("Less than 8 — Intubate!") và chụp CT sọ não cấp cứu.'
                      : gcsTotal <= 12
                        ? '⚠️ Rối loạn ý thức mức độ TRUNG BÌNH (9–12): Theo dõi sát thần kinh mỗi 30–60 phút, tìm nguyên nhân (Glucose, CT sọ, điện giải, ngộ độc).'
                        : '✅ Nhẹ / Tỉnh (13–15): Tiếp tục theo dõi dấu hiệu thần kinh khu trú và dấu hiệu cờ đỏ.'}
                  </p>
                </div>
              </div>
            )}

            {/* qSOFA */}
            {activeCalc === 'qsofa' && (
              <div className="space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Thang điểm qSOFA (Sàng lọc nguy cơ tử vong cao ở BN nghi Nhiễm khuẩn huyết)
                </h3>
                {[
                  { k: 'rr', label: 'Tần số thở ≥ 22 lần/phút (+1)' },
                  { k: 'ams', label: 'Rối loạn ý thức mới xuất hiện — GCS < 15 (+1)' },
                  { k: 'sbp', label: 'Huyết áp tâm thu ≤ 100 mmHg (+1)' },
                ].map((item) => (
                  <label
                    key={item.k}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(qsofaFlags[item.k])}
                      onChange={(e) => setQsofaFlags((p) => ({ ...p, [item.k]: e.target.checked }))}
                    />
                    <span className="font-medium">{item.label}</span>
                  </label>
                ))}
                <div className="rounded-xl p-3.5 border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30">
                  <div className="text-lg font-mono font-extrabold">qSOFA = {qsofaTotal}/3</div>
                  <p className="mt-1">
                    {qsofaTotal >= 2
                      ? '🚨 qSOFA ≥ 2: Nguy cơ tử vong nội viện cao! Đánh giá ngay thang SOFA đầy đủ, lấy Lactat máu, cấy máu 2 vị trí, kháng sinh phổ rộng & hồi sức dịch trong Gói 1 Giờ (Surviving Sepsis).'
                      : 'qSOFA < 2: Không loại trừ Sepsis nếu lâm sàng còn nghi ngờ — tiếp tục theo dõi sinh hiệu và Lactat.'}
                  </p>
                </div>
              </div>
            )}

            {/* CURB-65 */}
            {activeCalc === 'curb65' && (
              <div className="space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Thang điểm CURB-65 (Phân tầng Viêm phổi mắc phải cộng đồng)
                </h3>
                {[
                  { k: 'c', label: 'C — Confusion (Lú lẫn mới xuất hiện) (+1)' },
                  { k: 'u', label: 'U — Urea máu > 7 mmol/L (BUN > 19 mg/dL) (+1)' },
                  { k: 'r', label: 'R — Respiratory rate ≥ 30 lần/phút (+1)' },
                  { k: 'b', label: 'B — Blood pressure: HATT < 90 hoặc HATTr ≤ 60 mmHg (+1)' },
                  { k: '65', label: '65 — Tuổi ≥ 65 (+1)' },
                ].map((item) => (
                  <label
                    key={item.k}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(curbFlags[item.k])}
                      onChange={(e) => setCurbFlags((p) => ({ ...p, [item.k]: e.target.checked }))}
                    />
                    <span className="font-medium">{item.label}</span>
                  </label>
                ))}
                <div className="rounded-xl p-3.5 border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30">
                  <div className="text-lg font-mono font-extrabold">CURB-65 = {curbTotal}/5</div>
                  <p className="mt-1">
                    {curbTotal <= 1
                      ? '✅ 0–1 điểm (Nguy cơ thấp): Cân nhắc điều trị NGOẠI TRÚ bằng kháng sinh đường uống (nếu SpO2 ổn định & không nôn).'
                      : curbTotal === 2
                        ? '⚠️ 2 điểm (Nguy cơ trung bình): Chỉ định NHẬP VIỆN khoa Nội / Hô hấp điều trị nội trú.'
                        : '🚨 3–5 điểm (Viêm phổi NẶNG — tử vong 15–40%): Nhập viện khẩn, đánh giá tiêu chuẩn nhập ICU ngay!'}
                  </p>
                </div>
              </div>
            )}

            {/* CHA2DS2-VASc */}
            {activeCalc === 'chadsvasc' && (
              <div className="space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Thang điểm CHA₂DS₂-VASc (Chỉ định Chống đông trong Rung nhĩ không do van tim)
                </h3>
                <div className="grid sm:grid-cols-2 gap-2">
                  {[
                    { k: 'chf', label: 'C — Suy tim sung huyết / LVEF ≤ 40% (+1)' },
                    { k: 'htn', label: 'H — Tăng huyết áp (+1)' },
                    { k: 'age75', label: 'A₂ — Tuổi ≥ 75 (+2)' },
                    { k: 'age65', label: 'A — Tuổi 65–74 (+1)' },
                    { k: 'dm', label: 'D — Đái tháo đường (+1)' },
                    { k: 'stroke', label: 'S₂ — Tiền sử Đột quỵ / TIA / Thuyên tắc mạch (+2)' },
                    { k: 'vasc', label: 'V — Bệnh mạch máu (NMCT cũ, PAD, mảng xơ vữa ĐMC) (+1)' },
                    { k: 'female', label: 'Sc — Giới tính Nữ (+1)' },
                  ].map((item) => (
                    <label
                      key={item.k}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(chadsFlags[item.k])}
                        onChange={(e) => setChadsFlags((p) => ({ ...p, [item.k]: e.target.checked }))}
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
                <div className="rounded-xl p-3.5 border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30">
                  <div className="text-lg font-mono font-extrabold">CHA₂DS₂-VASc = {chadsTotal} điểm</div>
                  <p className="mt-1">
                    {chadsTotal >= 2 && !(chadsTotal === 2 && chadsFlags.female && !chadsFlags.chf && !chadsFlags.htn && !chadsFlags.age75 && !chadsFlags.age65 && !chadsFlags.dm && !chadsFlags.stroke && !chadsFlags.vasc)
                      ? '🚨 Nam ≥ 2 hoặc Nữ ≥ 3: CHỈ ĐỊNH MẠNH (Class I) dùng thuốc CHỐNG ĐÔNG ĐƯỜNG UỐNG (ưu tiên DOAC: Rivaroxaban/Apixaban/Dabigatran; trừ hẹp van 2 lá vừa-nặng hoặc van cơ học bắt buộc dùng Kháng Vitamin K!).'
                      : chadsTotal === 0 || (chadsTotal === 1 && chadsFlags.female)
                        ? '✅ Nguy cơ rất thấp (Nam 0 / Nữ 1): KHÔNG cần chống đông đường uống.'
                        : '⚠️ Nguy cơ trung bình (Nam 1 / Nữ 2): Cân nhắc (Class IIa) khởi trị chống đông sau khi đánh giá nguy cơ xuất huyết HAS-BLED.'}
                  </p>
                </div>
              </div>
            )}

            {/* eGFR CKD-EPI 2021 */}
            {activeCalc === 'egfr' && (
              <div className="space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Tính Mức Lọc Cầu Thận Ước Tính — eGFR (CKD-EPI 2021 chuẩn KDIGO)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-semibold mb-1">Tuổi (≥ 18)</label>
                    <input
                      type="number"
                      value={egfrAge}
                      onChange={(e) => setEgfrAge(Number(e.target.value) || 18)}
                      className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Giới tính</label>
                    <select
                      value={egfrSex}
                      onChange={(e) => setEgfrSex(e.target.value as 'male' | 'female')}
                      className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5"
                    >
                      <option value="male">Nam</option>
                      <option value="female">Nữ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Đơn vị Creatinin</label>
                    <select
                      value={egfrUnit}
                      onChange={(e) => setEgfrUnit(e.target.value as 'umol' | 'mgdl')}
                      className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5"
                    >
                      <option value="umol">µmol/L (chuẩn VN)</option>
                      <option value="mgdl">mg/dL</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      Creatinin ({egfrUnit === 'umol' ? 'µmol/L' : 'mg/dL'})
                    </label>
                    <input
                      type="number"
                      step={egfrUnit === 'umol' ? 1 : 0.1}
                      value={egfrCreat}
                      onChange={(e) => setEgfrCreat(Number(e.target.value) || 1)}
                      className="w-full h-9 rounded-lg border border-[#0f3d82] bg-blue-50/40 dark:bg-blue-950/30 px-2.5 font-mono font-bold"
                    />
                  </div>
                </div>
                <div className="rounded-xl p-3.5 border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30">
                  <div className="text-xl font-mono font-extrabold text-[#0f3d82] dark:text-[#93c5fd]">
                    eGFR = {egfrResult.egfr} ml/phút/1.73m²
                  </div>
                  <div className="mt-1 font-semibold">{egfrResult.stage}</div>
                </div>
              </div>
            )}

            {/* Child-Pugh */}
            {activeCalc === 'childpugh' && (
              <div className="space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Thang điểm Child-Pugh (Phân độ nặng Xơ gan)
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-semibold mb-1">Bilirubin TP (µmol/L)</label>
                    <select value={cpBili} onChange={(e) => setCpBili(Number(e.target.value))} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2">
                      <option value={1}>&lt; 34 (+1)</option>
                      <option value={2}>34 – 50 (+2)</option>
                      <option value={3}>&gt; 50 (+3)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Albumin (g/L)</label>
                    <select value={cpAlb} onChange={(e) => setCpAlb(Number(e.target.value))} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2">
                      <option value={1}>&gt; 35 (+1)</option>
                      <option value={2}>28 – 35 (+2)</option>
                      <option value={3}>&lt; 28 (+3)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">INR</label>
                    <select value={cpInr} onChange={(e) => setCpInr(Number(e.target.value))} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2">
                      <option value={1}>&lt; 1.7 (+1)</option>
                      <option value={2}>1.7 – 2.2 (+2)</option>
                      <option value={3}>&gt; 2.2 (+3)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Cổ trướng</label>
                    <select value={cpAscites} onChange={(e) => setCpAscites(Number(e.target.value))} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2">
                      <option value={1}>Không (+1)</option>
                      <option value={2}>Nhẹ / Đáp ứng lợi tiểu (+2)</option>
                      <option value={3}>Trung bình–Nhiều / Kháng trị (+3)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Bệnh não gan</label>
                    <select value={cpEnceph} onChange={(e) => setCpEnceph(Number(e.target.value))} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2">
                      <option value={1}>Không (+1)</option>
                      <option value={2}>Độ I–II (+2)</option>
                      <option value={3}>Độ III–IV (+3)</option>
                    </select>
                  </div>
                </div>
                <div className="rounded-xl p-3.5 border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30">
                  <div className="text-lg font-mono font-extrabold">Child-Pugh = {childPughTotal}/15 điểm</div>
                  <div className="mt-1 font-semibold">{childPughClass}</div>
                </div>
              </div>
            )}

            {/* Wells PE */}
            {activeCalc === 'wells_pe' && (
              <div className="space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Thang điểm Wells cho Thuyên Tắc Động Mạch Phổi (PE)
                </h3>
                <div className="grid sm:grid-cols-2 gap-2">
                  {[
                    { k: 'dvt', label: 'Triệu chứng lâm sàng huyết khối TM sâu chi dưới (DVT) (+3)' },
                    { k: 'peLikely', label: 'PE là chẩn đoán khả dĩ nhất hoặc tương đương (+3)' },
                    { k: 'hr100', label: 'Nhịp tim > 100 lần/phút (+1.5)' },
                    { k: 'immob', label: 'Bất động ≥ 3 ngày hoặc phẫu thuật trong 4 tuần qua (+1.5)' },
                    { k: 'prev', label: 'Tiền sử DVT / PE trước đây (+1.5)' },
                    { k: 'hemo', label: 'Ho ra máu (+1)' },
                    { k: 'cancer', label: 'Ung thư đang hoạt động / điều trị trong 6 tháng (+1)' },
                  ].map((item) => (
                    <label key={item.k} className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(wellsPeFlags[item.k])}
                        onChange={(e) => setWellsPeFlags((p) => ({ ...p, [item.k]: e.target.checked }))}
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
                <div className="rounded-xl p-3.5 border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30">
                  <div className="text-lg font-mono font-extrabold">Wells PE = {wellsPeTotal} điểm</div>
                  <p className="mt-1">
                    {wellsPeTotal > 4
                      ? '🚨 > 4 điểm (PE Khả dĩ cao): KHÔNG làm D-dimer để loại trừ — chỉ định CHỤP CT ĐỘNG MẠCH PHỔI (CTPA) trực tiếp (và chống đông sớm nếu không chống chỉ định)!'
                      : '≤ 4 điểm (PE Ít khả năng): Làm xét nghiệm D-dimer độ nhạy cao — nếu âm tính thì loại trừ PE.'}
                  </p>
                </div>
              </div>
            )}

            {/* Corrected Na & Ca */}
            {activeCalc === 'corrected_na_ca' && (
              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                  <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd]">
                    Hiệu chỉnh Natri máu trong Tăng Đường Huyết (DKA/HHS)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block mb-1">Na+ đo được (mmol/L)</label>
                      <input type="number" value={rawNa} onChange={(e) => setRawNa(Number(e.target.value) || 0)} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 font-mono font-bold" />
                    </div>
                    <div>
                      <label className="block mb-1">Glucose máu (mmol/L)</label>
                      <input type="number" value={gluMmol} onChange={(e) => setGluMmol(Number(e.target.value) || 0)} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 font-mono font-bold" />
                    </div>
                  </div>
                  <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 p-2.5 font-mono font-bold text-sm text-[#0f3d82] dark:text-[#93c5fd]">
                    Na+ hiệu chỉnh = {correctedNa.toFixed(1)} mmol/L
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                  <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd]">
                    Hiệu chỉnh Calci Toàn Phần theo Albumin (mmol/L)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block mb-1">Calci TP (mmol/L)</label>
                      <input type="number" step={0.1} value={rawCaMmol} onChange={(e) => setRawCaMmol(Number(e.target.value) || 0)} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 font-mono font-bold" />
                    </div>
                    <div>
                      <label className="block mb-1">Albumin (g/L)</label>
                      <input type="number" value={albGl} onChange={(e) => setAlbGl(Number(e.target.value) || 0)} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 font-mono font-bold" />
                    </div>
                  </div>
                  <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 p-2.5 font-mono font-bold text-sm text-[#0f3d82] dark:text-[#93c5fd]">
                    Calci hiệu chỉnh = {correctedCa.toFixed(2)} mmol/L <span className="font-normal text-[11px]">(BT: 2.15–2.55)</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: DETERMINISTIC ABG ACID-BASE SOLVER */}
      {section === 'abg' && (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4 text-[#b91c1c] dark:text-rose-400" />
                Bộ Giải Khí Máu Động Mạch (ABG · Winter · Anion Gap · Delta-Delta)
              </h3>
              <p className="text-xs text-slate-500">
                Tính toán bằng công thức sinh lý học 100% chính xác (Offline 0 token — không bao giờ bị AI cộng trừ nhầm!).
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAbgPh(7.24); setAbgPaco2(26); setAbgHco3(11); setAbgNa(138); setAbgCl(102); setAbgAlb(38);
                }}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold cursor-pointer hover:border-[#0f3d82]"
              >
                Mẫu: DKA
              </button>
              <button
                type="button"
                onClick={() => {
                  setAbgPh(7.28); setAbgPaco2(68); setAbgHco3(31); setAbgNa(139); setAbgCl(98); setAbgAlb(36);
                }}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold cursor-pointer hover:border-[#0f3d82]"
              >
                Mẫu: Đợt cấp COPD
              </button>
              <button
                type="button"
                onClick={() => {
                  setAbgPh(7.14); setAbgPaco2(52); setAbgHco3(14); setAbgNa(140); setAbgCl(104); setAbgAlb(24);
                }}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold cursor-pointer hover:border-[#0f3d82]"
              >
                Mẫu: Sốc nhiễm khuẩn hỗn hợp
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            {[
              { label: 'pH (7.35–7.45)', val: abgPh, set: setAbgPh, step: 0.01 },
              { label: 'PaCO₂ (mmHg)', val: abgPaco2, set: setAbgPaco2, step: 1 },
              { label: 'HCO₃⁻ (mEq/L)', val: abgHco3, set: setAbgHco3, step: 0.5 },
              { label: 'Na⁺ (mEq/L)', val: abgNa, set: setAbgNa, step: 1 },
              { label: 'Cl⁻ (mEq/L)', val: abgCl, set: setAbgCl, step: 1 },
              { label: 'Albumin (g/L)', val: abgAlb, set: setAbgAlb, step: 1 },
            ].map((f) => (
              <div key={f.label}>
                <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {f.label}
                </label>
                <input
                  type="number"
                  step={f.step}
                  value={f.val}
                  onChange={(e) => f.set(Number(e.target.value) || 0)}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-2.5 font-mono text-sm font-bold"
                />
              </div>
            ))}
          </div>

          <div
            className={cn(
              'rounded-2xl border p-4 space-y-2 text-xs',
              abgResult.severity === 'critical'
                ? 'border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30'
                : abgResult.severity === 'warning'
                  ? 'border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/25'
                  : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20'
            )}
          >
            <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              🎯 {abgResult.primaryDisorder}
            </div>
            <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
              <strong>Bù trừ &amp; Rối loạn phối hợp:</strong> {abgResult.compensationDetail}
            </p>
            {abgResult.deltaRatioText && (
              <p className="text-[#0f3d82] dark:text-[#93c5fd] font-medium leading-relaxed">
                <strong>Phân tích Delta / Delta:</strong> {abgResult.deltaRatioText}
              </p>
            )}
            <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-300 pt-1">
              {abgResult.clinicalSummary.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* SECTION 3: OFFLINE 5-MINUTE EMERGENCY POCKET CARDS */}
      {section === 'emergency' && (
        <div className="space-y-3">
          {EMERGENCY_POCKET_CARDS.map((card) => {
            const isOpen = openEmergencyId === card.id;
            return (
              <div
                key={card.id}
                className="rounded-2xl border border-rose-200/90 dark:border-rose-900/70 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenEmergencyId(isOpen ? '' : card.id)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left bg-rose-50/60 dark:bg-rose-950/25 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#b91c1c] dark:text-rose-300">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{card.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      {card.subtitle}
                    </div>
                  </div>
                  {isOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                </button>

                {isOpen && (
                  <div className="p-4 space-y-3 text-xs border-t border-rose-100 dark:border-rose-900/50">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100 mb-1">
                        ⚡ Xử trí 5 phút đầu:
                      </div>
                      <ul className="space-y-1 text-slate-800 dark:text-slate-200 leading-relaxed">
                        {card.first5MinSteps.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-900 p-3 space-y-1">
                      <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd]">
                        💉 Thuốc &amp; Liều chính xác:
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-slate-800 dark:text-slate-200">
                        {card.exactDrugs.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-3 space-y-1 text-rose-950 dark:text-rose-100">
                      <div className="font-bold text-[#b91c1c] dark:text-rose-300 flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Bẫy chết người tuyệt đối tránh:
                      </div>
                      <ul className="list-disc pl-4 space-y-1">
                        {card.criticalTraps.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="text-[11px] text-slate-500">📚 Nguồn: {card.source}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* SECTION 4: ZERO-FLUFF MEDICAL LAW, SBAR HANDOVER & EBM NNT TOOLKIT (Offline 0 token) */}
      {section === 'practice' && <ClinicalPracticeToolkit />}
    </div>
  );
}
