'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  ClipboardCheck,
  Copy,
  FileWarning,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

const LEGAL_CHART_CHECKLIST = [
  { id: 'l1', text: 'Ghi rõ NGÀY – GIỜ – PHÚT chính xác lúc khám, lúc ra y lệnh cấp cứu và lúc đánh giá lại sau xử trí.' },
  { id: 'l2', text: 'Ghi rõ kết quả hỏi TIỀN SỬ DỊ ỨNG THUỐC (kể cả khi bệnh nhân khai "không rõ dị ứng").' },
  { id: 'l3', text: 'Ghi rõ CÁC DẤU HIỆU ÂM TÍNH QUAN TRỌNG đã khám để loại trừ cấp cứu (vd: "Bụng mềm không phản ứng thành bụng, không dấu thần kinh khu trú").' },
  { id: 'l4', text: 'Khi KHÔNG dùng một thuốc chuẩn do chống chỉ định (vd: không dùng tiêu sợi huyết, không dùng NSAID/chống đông), PHẢI ghi rõ lý do y khoa vào tờ điều trị.' },
  { id: 'l5', text: 'Mọi ca nặng / thủ thuật xâm lấn / thuốc nguy cơ cao đều phải ghi biên bản giải thích tiên lượng & nguy cơ tai biến có CHỮ KÝ + HỌ TÊN + QUAN HỆ người đại diện.' },
  { id: 'l6', text: 'Nếu bệnh nhân/gia đình TỪ CHỐI nhập viện, từ chối mổ hoặc tự xin về (AMA): BẮT BUỘC ghi rõ đã giải thích nguy cơ tử vong/di chứng & cho ký cam kết tự chịu trách nhiệm.' },
  { id: 'l7', text: 'Tuyệt đối KHÔNG tẩy xóa, không dùng bút xóa, không ghi đè lùi giờ trong hồ sơ bệnh án; sửa sai phải gạch ngang 1 nét và ký xác nhận bên cạnh.' },
  { id: 'l8', text: 'Khi cho ra viện ngoại trú: ghi rõ DẤU HIỆU CẢNH BÁO TÁI KHÁM NGAY ("Red flag return precautions") trong đơn thuốc / giấy ra viện.' },
];

const LEGAL_TEMPLATES = [
  {
    id: 'critical_prognosis',
    title: 'Mẫu 1 · Biên bản giải thích tình trạng nặng / nguy cơ tử vong cao',
    body: `Lúc ... giờ ... phút ngày .../.../..., bác sĩ đã trực tiếp giải thích rõ cho đại diện gia đình (Ông/Bà ..., quan hệ: ...) về tình trạng bệnh hiện tại của bệnh nhân: [chẩn đoán], diễn biến rất nặng, có nguy cơ cao xảy ra các biến chứng nguy hiểm (suy hô hấp, tụt huyết áp, rối loạn nhịp, suy đa tạng, thậm chí ngừng tuần hoàn/tử vong đột ngột) mặc dù đã được hồi sức tích cực theo đúng phác đồ. Đại diện gia đình đã nghe, hiểu rõ, đồng ý phối hợp điều trị và ký xác nhận.`,
  },
  {
    id: 'ama_refusal',
    title: 'Mẫu 2 · Ghi nhận Bệnh nhân / Gia đình TỪ CHỐI nhập viện hoặc Tự xin về (AMA)',
    body: `Lúc ... giờ ... phút ngày .../.../..., bác sĩ đã thăm khám và tư vấn rõ chỉ định cần [nhập viện theo dõi / thực hiện thủ thuật / tiếp tục điều trị nội trú], đồng thời giải thích cụ thể các nguy cơ nghiêm trọng có thể xảy ra nếu không thực hiện (bệnh diễn biến nặng đột ngột, biến chứng không hồi phục, nguy cơ tử vong ngoài bệnh viện). Bệnh nhân (tỉnh táo, đủ năng lực hành vi) / Đại diện gia đình đã nghe rõ nhưng vẫn tự nguyện từ chối và xin tự chịu hoàn toàn trách nhiệm. Đã hướng dẫn các dấu hiệu nguy hiểm cần quay lại cấp cứu ngay lập tức.`,
  },
  {
    id: 'procedure_consent',
    title: 'Mẫu 3 · Ghi nhận Giải thích trước Thủ thuật xâm lấn / Tiêm cản quang',
    body: `Đã giải thích rõ mục đích, lợi ích, quy trình và các tai biến có thể gặp của thủ thuật [tên thủ thuật / chụp CT có thuốc cản quang] bao gồm: phản vệ (có thể đe dọa tính mạng), chảy máu/tụ máu, nhiễm khuẩn, tổn thương cơ quan lân cận, tổn thương thận cấp do cản quang (nếu có) và các phương án thay thế. Người bệnh / Đại diện hợp pháp đã hiểu, không còn thắc mắc và tự nguyện ký giấy đồng ý thực hiện.`,
  },
];

export function ClinicalPracticeToolkit() {
  const { showToast } = useApp();
  const [checkedLegal, setCheckedLegal] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // SBAR Shift Handover Builder
  const [sbarS, setSbarS] = useState('');
  const [sbarB, setSbarB] = useState('');
  const [sbarA, setSbarA] = useState('');
  const [sbarR, setSbarR] = useState('');

  // EBM NNT / ARR / RRR Calculator
  const [cerPct, setCerPct] = useState<number>(10); // Control Event Rate (%)
  const [eerPct, setEerPct] = useState<number>(7); // Experimental Event Rate (%)

  const ebmCalc = useMemo(() => {
    const cer = Math.max(0.01, Math.min(100, cerPct));
    const eer = Math.max(0, Math.min(100, eerPct));
    const arr = cer - eer; // Absolute Risk Reduction (%)
    const rrr = ((cer - eer) / cer) * 100; // Relative Risk Reduction (%)
    const nnt = arr !== 0 ? Math.ceil(100 / Math.abs(arr)) : null;
    const isHarm = arr < 0;
    return { arr, rrr, nnt, isHarm };
  }, [cerPct, eerPct]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast('Đã sao chép vào bộ nhớ tạm!', 'success');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {}
  };

  const sbarFormatted = useMemo(() => {
    return [
      '📋 BÀN GIAO CA TRỰC (SBAR)',
      `• S (Tình trạng hiện tại): ${sbarS || '...'}`,
      `• B (Bối cảnh / Chẩn đoán): ${sbarB || '...'}`,
      `• A (Đánh giá / Bất thường): ${sbarA || '...'}`,
      `• R (Cần kíp sau làm / Theo dõi): ${sbarR || '...'}`,
    ].join('\n');
  }, [sbarS, sbarB, sbarA, sbarR]);

  const checkedCount = Object.values(checkedLegal).filter(Boolean).length;

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Legal Documentation Checklist & Defensible Templates */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0f3d82] dark:text-[#93c5fd]" />
              Checklist Pháp Lý &amp; Ghi Bệnh Án Bảo Vệ Bác Sĩ (Luật KCB 2023)
            </h3>
            <p className="text-[11.5px] text-slate-500">
              Thực tế đi viện: &quot;Có làm mà không ghi trong hồ sơ = Chưa làm.&quot; Rà nhanh 8 điểm sống còn trước khi ký bệnh án ca nặng / xuất viện.
            </p>
          </div>
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0f3d82] dark:text-[#93c5fd]">
            {checkedCount}/{LEGAL_CHART_CHECKLIST.length}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-2">
          {LEGAL_CHART_CHECKLIST.map((item) => {
            const done = Boolean(checkedLegal[item.id]);
            return (
              <label
                key={item.id}
                className={cn(
                  'flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors',
                  done
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25'
                    : 'border-slate-200/80 dark:border-slate-800'
                )}
              >
                <input
                  type="checkbox"
                  checked={done}
                  onChange={(e) => setCheckedLegal((p) => ({ ...p, [item.id]: e.target.checked }))}
                  className="mt-0.5 shrink-0"
                />
                <span className="leading-relaxed text-slate-800 dark:text-slate-200">{item.text}</span>
              </label>
            );
          })}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <FileWarning className="w-3.5 h-3.5 text-[#b91c1c]" />
            3 Mẫu câu Pháp lý chuẩn Bệnh án VN (Bấm chép dùng ngay)
          </div>
          <div className="space-y-2">
            {LEGAL_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0f3d82] dark:text-[#93c5fd]">{tpl.title}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(tpl.id, tpl.body)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#0f3d82] text-[11px] font-semibold cursor-pointer shrink-0"
                  >
                    {copiedId === tpl.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    {copiedId === tpl.id ? 'Đã chép' : 'Chép mẫu'}
                  </button>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{tpl.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Bottom 2-Column Practical Grid: SBAR Handover + EBM NNT/ARR Calculator */}
      <div className="grid lg:grid-cols-2 gap-4">
        {/* SBAR Shift Handover */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                Bàn Giao Ca Trực SBAR (Chống sót ca nặng)
              </h3>
              <p className="text-[11px] text-slate-500">Điền nhanh 4 ý → chép gửi kíp trực sau / giao ban sáng.</p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('sbar', sbarFormatted)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-[11px] font-bold cursor-pointer shrink-0"
            >
              {copiedId === 'sbar' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              Chép SBAR
            </button>
          </div>
          <div className="space-y-2">
            <input
              type="text"
              value={sbarS}
              onChange={(e) => setSbarS(e.target.value)}
              placeholder="S — Tình trạng (vd: Phòng 302 G4 · BN nam 68t đang khó thở nhẹ, SpO2 93% oxy kính 3L/p)"
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 px-2.5"
            />
            <input
              type="text"
              value={sbarB}
              onChange={(e) => setSbarB(e.target.value)}
              placeholder="B — Bối cảnh (vd: Đợt cấp COPD ngày 2, nền THA/ĐTĐ2, đang truyền Solu-Medrol + Ceftriaxone)"
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 px-2.5"
            />
            <input
              type="text"
              value={sbarA}
              onChange={(e) => setSbarA(e.target.value)}
              placeholder="A — Đánh giá (vd: Đã khí dung Combivent 2 lần đỡ ran rít, đường huyết 19h tăng 14.5 mmol/L)"
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 px-2.5"
            />
            <input
              type="text"
              value={sbarR}
              onChange={(e) => setSbarR(e.target.value)}
              placeholder="R — Kíp sau cần làm (vd: Check lại SpO2 & khí máu 23h; nếu SpO2 < 88% hoặc lơ mơ -> báo BS đặt NIV!)"
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 px-2.5"
            />
          </div>
        </div>

        {/* EBM NNT / ARR / RRR Calculator */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xs">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-[#b91c1c]" />
              Máy Tính EBM Thực Chiến (NNT · ARR · RRR)
            </h3>
            <p className="text-[11px] text-slate-500">
              Thẩm định nhanh bài báo / quảng cáo thuốc mới — phân biệt giảm tương đối (RRR dễ gây ảo giác) vs hiệu quả thật (ARR &amp; NNT).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Tỷ lệ biến cố nhóm Chứng — CER (%)
              </label>
              <input
                type="number"
                step={0.5}
                min={0.1}
                max={100}
                value={cerPct}
                onChange={(e) => setCerPct(Number(e.target.value) || 0.1)}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono text-sm font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Tỷ lệ biến cố nhóm Thuốc — EER (%)
              </label>
              <input
                type="number"
                step={0.5}
                min={0}
                max={100}
                value={eerPct}
                onChange={(e) => setEerPct(Number(e.target.value) || 0)}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono text-sm font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-2.5">
              <div className="text-[10px] text-slate-500">RRR (Quảng cáo hay khoe)</div>
              <div className="font-mono text-base font-extrabold text-slate-800 dark:text-slate-100">
                {ebmCalc.rrr.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-2.5">
              <div className="text-[10px] text-[#0f3d82] dark:text-[#93c5fd]">ARR (Hiệu quả tuyệt đối)</div>
              <div className="font-mono text-base font-extrabold text-[#0f3d82] dark:text-[#93c5fd]">
                {ebmCalc.arr.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-2.5">
              <div className="text-[10px] text-emerald-800 dark:text-emerald-300">
                {ebmCalc.isHarm ? 'NNH (Gây hại)' : 'NNT (Cần điều trị)'}
              </div>
              <div className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                {ebmCalc.nnt ?? '∞'} BN
              </div>
            </div>
          </div>

          <p className="text-[11.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
            {ebmCalc.nnt === null
              ? 'Không có sự khác biệt giữa 2 nhóm.'
              : ebmCalc.isHarm
                ? `⚠️ Thuốc LÀM TĂNG biến cố thêm ${Math.abs(ebmCalc.arr).toFixed(1)}% (cứ điều trị ${ebmCalc.nnt} bệnh nhân sẽ có thêm 1 ca bị biến cố hại!).`
                : `💡 Diễn giải thực tế: Dù quảng cáo có thể ghi "giảm ${ebmCalc.rrr.toFixed(0)}% nguy cơ", nhưng thực tế bạn cần điều trị đúng ${ebmCalc.nnt} bệnh nhân để ngăn chặn được 1 biến cố (giảm tuyệt đối ${ebmCalc.arr.toFixed(1)}%). NNT càng nhỏ (< 10–20) thì lợi ích lâm sàng càng mạnh!`}
          </p>
        </div>
      </div>
    </div>
  );
}
