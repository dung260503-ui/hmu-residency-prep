'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { buildVietQrUrl, formatVnd, getActiveVietQrConfig, PLAN_CONFIGS } from '@/lib/saasConfig';
import { cn } from '@/lib/utils';
import type { PaymentOrder, SubscriptionPlan } from '@/types';

const DURATIONS: Array<{ months: 3 | 6 | 12; label: string; badge?: string }> = [
  { months: 3, label: '3 tháng' },
  { months: 6, label: '6 tháng', badge: 'Tiết kiệm 15%' },
  { months: 12, label: 'Trọn mùa thi BSNT', badge: 'Tốt nhất' },
];

export default function PricingPage() {
  const {
    plan: currentPlan,
    isAdmin,
    settings,
    createPaymentOrder,
    confirmOrderPaidLocally,
    paymentOrders,
    showToast,
  } = useApp();

  const activeVietQr = getActiveVietQrConfig(settings.vietqr_config);

  const [months, setMonths] = useState<3 | 6 | 12>(6);
  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null);
  const [creating, setCreating] = useState(false);

  const orderedPlans: SubscriptionPlan[] = ['free', 'plus', 'pro', 'ultra'];

  const handleSelectPaidPlan = async (p: Exclude<SubscriptionPlan, 'free'>) => {
    setCreating(true);
    try {
      const ord = await createPaymentOrder(p, months);
      setActiveOrder(ord);
      showToast(`Đã tạo đơn ${ord.order_code}. Quét mã VietQR để kích hoạt tự động!`, 'info');
    } finally {
      setCreating(false);
    }
  };

  const liveActiveOrder = activeOrder
    ? paymentOrders.find((o) => o.order_code === activeOrder.order_code) || activeOrder
    : null;

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <p className="text-xs font-mono font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
          Bảng giá minh bạch · Thanh toán VietQR tự động 24/7
        </p>
        <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Chọn lộ trình ôn thi BSNT &amp; CCHN phù hợp
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Từ gói PLUS tiết kiệm mở khóa đủ 321 bài, đến gói PRO/ULTRA tích hợp sẵn AI trên server &amp; Kho nguồn NotebookLM không cần tự mua API Key.
        </p>

        {/* Duration Toggle */}
        <div className="inline-flex items-center gap-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 mt-3 shadow-2xs">
          {DURATIONS.map((d) => (
            <button
              key={d.months}
              type="button"
              onClick={() => setMonths(d.months)}
              className={cn(
                'px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5',
                months === d.months
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              {d.label}
              {d.badge && (
                <span
                  className={cn(
                    'text-[10px] px-1.5 py-0.5 rounded-md font-bold',
                    months === d.months
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                  )}
                >
                  {d.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Tier Pricing Grid */}
      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        {orderedPlans.map((planId) => {
          const def = PLAN_CONFIGS[planId];
          const price = def.pricesVnd[months];
          const isCurrent = currentPlan === planId && !isAdmin;

          return (
            <div
              key={planId}
              className={cn(
                'rounded-2xl border bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-5 shadow-xs transition-all',
                def.highlighted
                  ? 'border-teal-600 ring-2 ring-teal-600/15'
                  : 'border-slate-200/90 dark:border-slate-800'
              )}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-bold tracking-wider text-teal-700 dark:text-teal-400">
                      GÓI {def.name}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {def.tagline}
                    </p>
                  </div>
                  {def.badge && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold shrink-0">
                      {def.badge}
                    </span>
                  )}
                </div>

                <div>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatVnd(price)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {price === 0 ? 'Miễn phí vĩnh viễn' : `Trọn gói ${months} tháng · Kích hoạt tức thì`}
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {def.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                      <span className="leading-snug">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                {planId === 'free' ? (
                  <Link
                    href="/lessons/001"
                    className="w-full inline-flex items-center justify-center py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {isCurrent ? 'Gói hiện tại của bạn' : 'Trải nghiệm ngay'}
                  </Link>
                ) : (
                  <button
                    id={`btn-buy-${planId}`}
                    type="button"
                    disabled={creating}
                    onClick={() => handleSelectPaidPlan(planId)}
                    className={cn(
                      'w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-2xs',
                      def.highlighted
                        ? 'bg-teal-600 hover:bg-teal-700 text-white'
                        : planId === 'ultra'
                          ? 'bg-slate-900 hover:bg-slate-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950'
                          : 'bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800'
                    )}
                  >
                    <QrCode className="w-4 h-4" />
                    {isCurrent ? `Gia hạn gói ${def.name}` : `Đăng ký gói ${def.name}`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Security & Webhook Info Banner */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Kích hoạt tự động 24/7 qua VietQR Webhook (SePay / PayOS / Casso)
            </div>
            <p>
              Sau khi chuyển khoản đúng số tiền và mã đơn <code className="font-mono font-bold">HMUxxxxxx</code>, hệ thống tự động mở khóa gói VIP trong 5–15 giây mà không cần chờ Admin duyệt tay. Hỗ trợ tối đa 2 thiết bị cá nhân.
            </p>
          </div>
        </div>
        <Link
          href="/legal?tab=terms"
          className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline shrink-0"
        >
          Xem Chính sách bảo mật &amp; hoàn tiền →
        </Link>
      </div>

      {/* Dynamic VietQR Checkout Modal */}
      {liveActiveOrder && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveOrder(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-500" />
                <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  Thanh toán VietQR · Gói {liveActiveOrder.plan.toUpperCase()}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveOrder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {liveActiveOrder.status === 'PAID' ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h3 className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  Thanh toán thành công!
                </h3>
                <p className="text-xs text-slate-500">
                  Gói <strong>{liveActiveOrder.plan.toUpperCase()}</strong> đã được kích hoạt tự động cho tài khoản của bạn.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  className="px-5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
                >
                  Bắt đầu học ngay
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3 flex flex-col items-center">
                  {buildVietQrUrl(liveActiveOrder.order_code, liveActiveOrder.amount_vnd, activeVietQr) ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={buildVietQrUrl(liveActiveOrder.order_code, liveActiveOrder.amount_vnd, activeVietQr)}
                        alt={`Mã VietQR đơn hàng ${liveActiveOrder.order_code}`}
                        className="w-56 h-56 object-contain"
                      />
                      <span className="text-[11px] text-slate-500 mt-1">
                        Mở app Ngân hàng bất kỳ và quét mã QR trên
                      </span>
                    </>
                  ) : (
                    <div className="py-6 px-3 text-center space-y-2 text-xs text-slate-600">
                      <QrCode className="w-10 h-10 text-slate-400 mx-auto" />
                      <div className="font-bold text-slate-800">
                        Chủ hệ thống chưa cập nhật mã QR / STK ngân hàng
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {isAdmin
                          ? 'Vào trang Quản trị (/admin) → mục "Cấu hình Thanh toán VietQR" để điền STK hoặc tải ảnh QR của bạn lên.'
                          : 'Vui lòng liên hệ quản trị viên để nhận thông tin chuyển khoản kích hoạt gói VIP.'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Ngân hàng / STK</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {activeVietQr.accountNo
                        ? `${activeVietQr.bankShortName} · ${activeVietQr.accountNo}`
                        : 'Đang cập nhật'}
                    </span>
                  </div>
                  {activeVietQr.accountName && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Chủ tài khoản</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {activeVietQr.accountName}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500">Số tiền chính xác</span>
                    <span className="font-mono font-bold text-teal-700 dark:text-teal-400">
                      {formatVnd(liveActiveOrder.amount_vnd)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-700">
                    <span className="text-slate-500">Nội dung CK (bắt buộc)</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(liveActiveOrder.order_code);
                        showToast(`Đã copy mã ${liveActiveOrder.order_code}`, 'success');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 font-mono font-bold cursor-pointer"
                    >
                      {liveActiveOrder.order_code}
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  {activeVietQr.supportContact && (
                    <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                      <span className="text-slate-500">Hỗ trợ kích hoạt</span>
                      <span className="font-semibold text-[#0f3d82] dark:text-[#93c5fd]">
                        {activeVietQr.supportContact}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    Đang chờ tín hiệu Webhook ngân hàng...
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => confirmOrderPaidLocally(liveActiveOrder.order_code)}
                      className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-bold hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Admin duyệt thử
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
