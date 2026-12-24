'use client';

import React, { useState } from 'react';
import { Check, ClipboardCopy, Crown, QrCode, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

interface UpgradeProModalProps {
  open: boolean;
  onClose: () => void;
}

const PLANS = [
  {
    id: 'pro_6m',
    name: 'Pro Nội Trú 6 Tháng',
    price: 299000,
    priceLabel: '299.000đ',
    period: '/ 6 tháng',
    badge: 'Phổ biến nhất',
    features: [
      'Mở khóa trọn bộ 321 bài học (001 → 321) & 128 CCHN',
      'Không giới hạn Phòng Thi Thử (chấm lũy tiến Đúng/Sai)',
      'Ôn tập Anki FSRS thông minh đồng bộ mọi thiết bị',
      'AI Tutor & Giải thích cơ chế bệnh sinh (hạn mức server)',
    ],
  },
  {
    id: 'vip_12m',
    name: 'VIP Trọn Mùa Thi 12 Tháng',
    price: 499000,
    priceLabel: '499.000đ',
    period: '/ 12 tháng',
    badge: 'Tiết kiệm 30%',
    features: [
      'Toàn bộ quyền lợi gói Pro trong suốt 1 năm ôn thi',
      'Ưu tiên cập nhật ngân hàng câu hỏi & Case lâm sàng mới',
      'Hạn mức AI Tutor & Sinh đề chuyên sâu gấp 3 lần',
      'Hỗ trợ đồng bộ đa thiết bị iPhone / iPad / Mac / Windows',
    ],
  },
];

export function UpgradeProModal({ open, onClose }: UpgradeProModalProps) {
  const { user, isAdmin, settings, updateSettings, showToast } = useApp();
  const [selectedPlan, setSelectedPlan] = useState<'pro_6m' | 'vip_12m'>('pro_6m');
  const [showQr, setShowQr] = useState(false);

  if (!open) return null;

  const plan = PLANS.find((p) => p.id === selectedPlan) || PLANS[0];
  const emailPrefix = (user?.email || 'HOCVIEN').split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12);
  const transferMemo = `HMU ${selectedPlan === 'vip_12m' ? 'VIP' : 'PRO'} ${emailPrefix}`;

  const handleActivateDemoPro = async () => {
    if (!isAdmin) return;
    await updateSettings({ plan: 'pro' });
    showToast('Đã kích hoạt trạng thái Pro thử nghiệm (Admin)!', 'success');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nâng cấp gói Pro"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-r from-teal-900 to-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base">Nâng cấp HMU Residency Prep Pro</h2>
              <p className="text-xs text-teal-100/80">
                Mở khóa toàn bộ 321 bài BSNT HMU 2026 & 128 vấn đề CCHN 2027
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-lg text-white/75 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Plan Cards */}
          <div className="grid sm:grid-cols-2 gap-3.5">
            {PLANS.map((p) => {
              const active = selectedPlan === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlan(p.id as 'pro_6m' | 'vip_12m')}
                  className={cn(
                    'text-left rounded-2xl border p-4 space-y-3 transition-all cursor-pointer',
                    active
                      ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/40 ring-2 ring-teal-500/25'
                      : 'border-slate-200 dark:border-slate-800 hover:border-teal-400'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-slate-100">{p.name}</span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                      {p.badge}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold font-mono text-teal-700 dark:text-teal-400">
                      {p.priceLabel}
                    </span>
                    <span className="text-xs text-slate-500">{p.period}</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>

          {/* VietQR Payment Section */}
          {!showQr ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Hỗ trợ kích hoạt tự động 24/7 qua VietQR (SePay / PayOS)
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setShowQr(true)}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  Thanh toán VietQR ({plan.priceLabel})
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  Chuyển khoản nhanh VietQR · {plan.name}
                </h3>
                <span className="font-mono font-bold text-sm text-teal-700 dark:text-teal-300">
                  {plan.priceLabel}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs items-center">
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="text-slate-500">Nội dung chuyển khoản tự động (bắt buộc giữ nguyên):</div>
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono font-bold text-sm text-rose-700 dark:text-rose-400">
                      {transferMemo}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(transferMemo);
                        showToast('Đã copy nội dung chuyển khoản!', 'success');
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {(() => {
                    const cfg = settings.vietqr_config;
                    if (!cfg?.accountNo && !cfg?.supportContact) {
                      return (
                        <p className="text-[11px] text-slate-500 pt-1">
                          Chủ app có thể điền STK / tải ảnh QR trong trang Quản trị (/admin) để hiện mã QR tự động tại đây.
                        </p>
                      );
                    }
                    return (
                      <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px]">
                        {cfg.accountNo && (
                          <div>
                            <strong>NH / STK:</strong> {cfg.bankShortName} · <span className="font-mono font-bold">{cfg.accountNo}</span> ({cfg.accountName})
                          </div>
                        )}
                        {cfg.supportContact && (
                          <div className="text-[#0f3d82] dark:text-[#93c5fd] font-semibold">
                            Hỗ trợ kích hoạt: {cfg.supportContact}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex flex-col items-center justify-center text-center space-y-1">
                  {settings.vietqr_config?.customQrUrl || settings.vietqr_config?.accountNo ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          settings.vietqr_config?.customQrUrl ||
                          `https://img.vietqr.io/image/${encodeURIComponent(settings.vietqr_config?.bankShortName || 'MB')}-${encodeURIComponent(settings.vietqr_config?.accountNo || '')}-compact2.png?amount=${plan.price}&addInfo=${encodeURIComponent(transferMemo)}&accountName=${encodeURIComponent(settings.vietqr_config?.accountName || 'HMU RESIDENCY PREP')}`
                        }
                        alt="Mã QR chuyển khoản"
                        className="w-36 h-36 object-contain"
                      />
                      <span className="text-[10.5px] text-slate-500">Quét bằng app Ngân hàng bất kỳ</span>
                    </>
                  ) : (
                    <div className="py-4 text-[11px] text-slate-500 space-y-1">
                      <QrCode className="w-8 h-8 mx-auto text-slate-400" />
                      <div>Mở trang Bảng giá (/pricing) hoặc liên hệ Admin để thanh toán VietQR.</div>
                    </div>
                  )}
                </div>
              </div>

              {isAdmin && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleActivateDemoPro}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    [Admin Test] Mô phỏng kích hoạt Pro ngay
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
