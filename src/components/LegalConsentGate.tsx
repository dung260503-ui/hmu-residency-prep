'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ShieldCheck, Stethoscope } from 'lucide-react';
import { useApp } from '@/context/AppContext';

const LEGAL_CONSENT_KEY = 'hmu_legal_consent_v1';

export function LegalConsentGate() {
  const { settings, updateSettings, isAdmin } = useApp();
  const [visible, setVisible] = useState(false);
  const [checkedMedical, setCheckedMedical] = useState(true);
  const [checkedPrivacy, setCheckedPrivacy] = useState(true);

  useEffect(() => {
    try {
      const localAccepted = localStorage.getItem(LEGAL_CONSENT_KEY);
      if (localAccepted || settings.legal_consent_at) {
        if (!localAccepted && settings.legal_consent_at) {
          localStorage.setItem(LEGAL_CONSENT_KEY, settings.legal_consent_at);
        }
        setVisible(false);
      } else {
        setVisible(true);
      }
    } catch {
      setVisible(false);
    }
  }, [settings.legal_consent_at]);

  if (!visible) return null;

  const handleAccept = async () => {
    const ts = new Date().toISOString();
    try {
      localStorage.setItem(LEGAL_CONSENT_KEY, ts);
    } catch {}
    setVisible(false);
    try {
      await updateSettings({ legal_consent_at: ts });
    } catch {}
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xác nhận Miễn trừ Trách nhiệm Y khoa & Điều khoản sử dụng"
      className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#0f3d82] to-[#1e3a8a] px-5 py-4 text-white flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-base">Xác nhận Điều khoản &amp; An toàn Y khoa</h2>
            <p className="text-[11.5px] text-blue-100">
              HMU Residency Prep · Xác nhận 1 lần duy nhất trước khi bắt đầu
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-1.5 text-xs text-amber-950 dark:text-amber-100">
            <div className="font-bold flex items-center gap-1.5">
              <Stethoscope className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              Tuyên bố Miễn trừ Trách nhiệm Y khoa (Medical Disclaimer)
            </div>
            <p className="leading-relaxed">
              Ứng dụng được thiết kế cho mục đích <strong>ôn thi Bác sĩ Nội trú, CCHN và hỗ trợ tư duy tham khảo lâm sàng</strong>. Mọi bài giảng, công thức tính liều/pha thuốc và gợi ý AI <strong>không thay thế phán đoán chuyên môn của bác sĩ</strong> và hướng dẫn điều trị chính thức tại cơ sở khám chữa bệnh.
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={checkedMedical}
                onChange={(e) => setCheckedMedical(e.target.checked)}
                className="mt-0.5 rounded accent-[#0f3d82]"
              />
              <span className="leading-relaxed">
                Tôi hiểu rằng mọi quyết định chẩn đoán, kê đơn và xử trí bệnh nhân phải được <strong>bác sĩ trực tiếp kiểm chứng</strong> với Dược thư Quốc gia / Phác đồ Bộ Y tế &amp; bệnh viện.
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={checkedPrivacy}
                onChange={(e) => setCheckedPrivacy(e.target.checked)}
                className="mt-0.5 rounded accent-[#0f3d82]"
              />
              <span className="leading-relaxed">
                Tôi cam kết <strong>tuyệt đối không nhập họ tên thật, số CCCD, SĐT hay mã hồ sơ nhận diện bệnh nhân</strong> vào công cụ Lâm sàng hoặc khung chat AI, và tôn trọng bản quyền nội dung gốc của hệ thống.
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Link
              href="/legal?tab=terms"
              onClick={() => setVisible(false)}
              className="text-xs font-semibold text-[#0f3d82] dark:text-[#93c5fd] hover:underline"
            >
              Đọc toàn văn Điều khoản &amp; Bảo mật →
            </Link>
            <button
              type="button"
              disabled={!checkedMedical || !checkedPrivacy}
              onClick={handleAccept}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-45 text-white text-xs sm:text-sm font-bold cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isAdmin ? 'Xác nhận & Vào hệ thống (Admin)' : 'Tôi đồng ý & Bắt đầu học'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
