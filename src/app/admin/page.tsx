'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Crown,
  FileUp,
  Loader2,
  Plus,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatVnd } from '@/lib/saasConfig';
import { safeClinicalPost } from '@/lib/clinicalFetch';
import { compressImageToDataUrl } from '@/lib/imageCompress';
import { cn } from '@/lib/utils';
import type { QuestionReport, SubscriptionPlan } from '@/types';

export default function AdminDashboardPage() {
  const {
    isAdmin,
    user,
    lessons,
    questions,
    settings,
    geminiApiKey,
    updateSettings,
    paymentOrders,
    confirmOrderPaidLocally,
    devices,
    removeDevice,
    securityLogs,
    questionReports,
    updateQuestionReport,
    applyReportFix,
    resolveQuestionReport,
    addAiFeedbackRule,
    removeAiFeedbackRule,
    coreCatalogMeta,
    publishingCore,
    publishCoreCatalog,
    showToast,
  } = useApp();

  const [reportFilter, setReportFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [reviewingReportId, setReviewingReportId] = useState<string | null>(null);
  const [applyingReportId, setApplyingReportId] = useState<string | null>(null);
  const [newRuleText, setNewRuleText] = useState('');

  // Admin VietQR Payment & Support Config (saved to Supabase settings + localStorage — never hardcoded!)
  const [qrBank, setQrBank] = useState(settings.vietqr_config?.bankShortName || 'MB');
  const [qrAccountNo, setQrAccountNo] = useState(settings.vietqr_config?.accountNo || '');
  const [qrAccountName, setQrAccountName] = useState(settings.vietqr_config?.accountName || 'HMU RESIDENCY PREP');
  const [qrCustomUrl, setQrCustomUrl] = useState(settings.vietqr_config?.customQrUrl || '');
  const [qrSupportContact, setQrSupportContact] = useState(settings.vietqr_config?.supportContact || '');
  const [savingQr, setSavingQr] = useState(false);

  const handleUploadQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, { maxDim: 720, quality: 0.85 });
      setQrCustomUrl(dataUrl);
      showToast('Đã tải ảnh mã QR! Bấm "Lưu cấu hình VietQR" để áp dụng.', 'success');
    } catch {
      showToast('Không đọc được ảnh mã QR. Hãy chọn file PNG/JPG khác.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveVietQrConfig = async () => {
    setSavingQr(true);
    try {
      const cfg = {
        bankShortName: qrBank.trim() || 'MB',
        accountNo: qrAccountNo.trim(),
        accountName: qrAccountName.trim().toUpperCase() || 'HMU RESIDENCY PREP',
        customQrUrl: qrCustomUrl.trim() || undefined,
        supportContact: qrSupportContact.trim() || undefined,
      };
      try {
        localStorage.setItem('hmu_admin_vietqr_config_v1', JSON.stringify(cfg));
      } catch {}
      await updateSettings({ vietqr_config: cfg });
      showToast('Đã lưu cấu hình Thanh toán VietQR & Hỗ trợ lên Cloud!', 'success');
    } finally {
      setSavingQr(false);
    }
  };

  const authoredTheoryCount = useMemo(
    () => lessons.filter((l) => Boolean(l.theory_markdown?.trim())).length,
    [lessons]
  );

  const totalRevenue = useMemo(
    () =>
      paymentOrders
        .filter((o) => o.status === 'PAID')
        .reduce((acc, o) => acc + o.amount_vnd, 0),
    [paymentOrders]
  );

  const openReports = useMemo(
    () => questionReports.filter((r) => r.status === 'open'),
    [questionReports]
  );
  const resolvedReports = useMemo(
    () => questionReports.filter((r) => r.status === 'resolved'),
    [questionReports]
  );
  const displayedReports = useMemo(() => {
    if (reportFilter === 'open') return openReports;
    if (reportFilter === 'resolved') return resolvedReports;
    return questionReports;
  }, [reportFilter, openReports, resolvedReports, questionReports]);

  const aiRules = settings.ai_feedback_rules || [];

  const handleRunAiReviewOnReport = async (rep: QuestionReport) => {
    const baseQuestionId = rep.question_id.includes('::')
      ? rep.question_id.split('::')[0]
      : rep.question_id;
    const subQuestionId =
      rep.sub_question_id ||
      (rep.question_id.includes('::') ? rep.question_id.split('::')[1] : undefined);
    const targetQuestion = questions.find((q) => q.id === baseQuestionId);
    if (!targetQuestion) {
      showToast('Không tìm thấy câu hỏi gốc trong ngân hàng đề hiện tại (có thể đã bị xóa).', 'error');
      return;
    }

    setReviewingReportId(rep.id);
    try {
      const lessonMeta = lessons.find((l) => l.stt === rep.lesson_stt);
      const data = await safeClinicalPost<{
        verdict?: QuestionReport['ai_verdict'];
        critique_accepted?: boolean;
        rule_category?: QuestionReport['rule_category'];
        headline?: string;
        analysis?: string;
        reference?: string;
        changes_summary?: string;
        revised_question?: QuestionReport['proposed_question'];
        lesson_learned_rule?: string;
      }>(
        '/api/ai/review-question',
        {
          question: targetQuestion,
          sub_question_id: subQuestionId,
          lesson: lessonMeta
            ? {
                stt: lessonMeta.stt,
                lesson_code: lessonMeta.lesson_code,
                title: lessonMeta.title,
                theory_markdown: lessonMeta.theory_markdown,
              }
            : undefined,
          user_critique: rep.reason,
          model: settings.gemini_model,
        },
        geminiApiKey
      );

      await updateQuestionReport(rep.id, {
        ai_verdict: data.verdict,
        critique_accepted: data.critique_accepted,
        rule_category: data.rule_category,
        ai_headline: data.headline,
        ai_analysis: data.analysis,
        ai_reference: data.reference,
        changes_summary: data.changes_summary,
        proposed_question: data.revised_question ?? null,
        lesson_learned_rule: data.lesson_learned_rule,
      });
      showToast('AI đã thẩm định xong! Xem kết luận và bấm Duyệt sửa nếu cần.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi mạng khi gọi AI thẩm định.', 'error');
    } finally {
      setReviewingReportId(null);
    }
  };

  const handleApproveAndApplyFix = async (rep: QuestionReport) => {
    setApplyingReportId(rep.id);
    try {
      await applyReportFix(rep.id);
    } finally {
      setApplyingReportId(null);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newRuleText.trim();
    if (!cleaned) return;
    await addAiFeedbackRule(cleaned);
    setNewRuleText('');
    showToast('Đã nạp quy tắc mới vào Bộ nhớ Tự học của AI!', 'success');
  };

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3 max-w-lg mx-auto">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Khu vực dành riêng cho Quản trị viên (Admin)
        </h1>
        <p className="text-xs text-slate-500">
          Bạn đang ở chế độ xem thử Học viên. Vào trang Cài đặt để chuyển lại quyền Admin nếu bạn là chủ sở hữu.
        </p>
        <Link
          href="/settings"
          className="inline-flex items-center px-4 py-2 rounded-xl bg-[#0f3d82] text-white text-xs font-semibold"
        >
          Về trang Cài đặt
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono font-semibold uppercase tracking-wider text-[#0f3d82] dark:text-[#93c5fd]">
            Hệ điều hành Trung tâm · HMU Admin Hub
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Admin Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/import?tab=reports"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-semibold"
          >
            <FileUp className="w-4 h-4" />
            Import &amp; Báo lỗi ({openReports.length})
          </Link>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <Crown className="w-4 h-4 text-amber-500" />
            Xem trang Bảng giá
          </Link>
        </div>
      </div>

      {/* MASTER CORE PUBLISHER (IMMUTABLE CORE FOR ALL STUDENTS) */}
      <section className="rounded-2xl border-2 border-[#0f3d82]/30 dark:border-[#60a5fa]/30 bg-gradient-to-br from-[#f3f7ff] via-white to-[#fff5f5] dark:from-[#0f3d82]/25 dark:via-slate-900 dark:to-slate-900 p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0f3d82] text-white text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Bản cứng Core Lõi (Immutable Master)
            </div>
            <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">
              Xuất bản Bản cứng Core của Admin cho toàn bộ Học viên
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Toàn bộ bài lý thuyết (<strong>{authoredTheoryCount} bài</strong>) &amp; ngân hàng câu hỏi (<strong>{questions.length} câu</strong>) bạn đã soạn sẽ trở thành <strong>Bản cứng lõi bất biến</strong>. Mọi tài khoản Học viên (Gmail khác) khi đăng nhập sẽ tự động nhận đủ bộ này ở chế độ <strong>CHỈ ĐỌC + CHỈ ĐƯỢC THÊM</strong> (không thể xóa, sửa hay bớt câu/bài gốc của Admin; mỗi nick một thế giới tiến độ &amp; AI riêng biệt).
            </p>
          </div>
          <button
            type="button"
            disabled={publishingCore}
            onClick={() => publishCoreCatalog(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer shrink-0"
          >
            {publishingCore ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            {publishingCore ? 'Đang xuất bản Bản cứng...' : 'Xuất bản Bản cứng Core ngay'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
          {coreCatalogMeta ? (
            <>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                ✓ Bản cứng đang phát hành: {coreCatalogMeta.theory_count} bài lý thuyết · {coreCatalogMeta.question_count} câu hỏi
              </span>
              <span>· Cập nhật lúc {new Date(coreCatalogMeta.published_at).toLocaleString('vi-VN')}</span>
            </>
          ) : (
            <span>
              Bấm nút <strong>Xuất bản Bản cứng Core ngay</strong> sau mỗi đợt bạn soạn xong bài/đề mới để mọi tài khoản Gmail học viên tự động đồng bộ bản mới nhất!
            </span>
          )}
        </div>
      </section>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Scale className="w-4 h-4 text-[#b91c1c]" />
            Phản biện chờ duyệt
          </div>
          <div className="text-xl font-bold font-mono text-[#b91c1c] dark:text-rose-400 tabular-nums">
            {openReports.length} / {questionReports.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Brain className="w-4 h-4 text-[#0f3d82] dark:text-[#93c5fd]" />
            Quy tắc AI đã học
          </div>
          <div className="text-xl font-bold font-mono text-[#0f3d82] dark:text-[#93c5fd] tabular-nums">
            {aiRules.length} quy tắc
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Wallet className="w-4 h-4 text-emerald-600" />
            Doanh thu đã xác nhận
          </div>
          <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatVnd(totalRevenue)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Users className="w-4 h-4 text-sky-600" />
            Đơn VietQR / Thiết bị
          </div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
            {paymentOrders.length} đơn · {devices.length} TB
          </div>
        </div>
      </div>

      {/* CENTRAL AI PEER-REVIEW & AUTO-FIX HUB */}
      <section className="rounded-2xl border border-[#0f3d82]/25 dark:border-[#60a5fa]/25 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0f3d82]/10 dark:bg-[#0f3d82]/40 text-[#0f3d82] dark:text-[#93c5fd] flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                Trung tâm Phản biện Học viên &amp; Tự sửa Câu hỏi (AI Peer-Review Hub)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mọi phản biện từ tất cả người dùng được gom về đây kèm thẩm định AI. Duyệt 1 chạm để cập nhật đề chuẩn &amp; dạy AI khôn hơn!
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800 text-xs font-semibold">
            {(
              [
                { id: 'open', label: `Chờ duyệt (${openReports.length})` },
                { id: 'resolved', label: `Đã xử lý (${resolvedReports.length})` },
                { id: 'all', label: `Tất cả (${questionReports.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setReportFilter(t.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg transition-colors cursor-pointer',
                  reportFilter === t.id
                    ? 'bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {displayedReports.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center space-y-1.5">
            <Scale className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {reportFilter === 'open'
                ? 'Không có phản biện nào đang chờ duyệt'
                : 'Chưa có phản biện nào trong mục này'}
            </p>
            <p className="text-xs text-slate-500">
              Khi học viên hoặc bạn phản biện một câu hỏi (trong Tab Trắc nghiệm, Case lâm sàng hoặc AI Tutor), toàn bộ phân tích &amp; bản sửa chuẩn sẽ hiện ngay tại đây.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayedReports.map((rep) => {
              const lessonMeta = lessons.find((l) => l.stt === rep.lesson_stt);
              const isReviewing = reviewingReportId === rep.id;
              const isApplying = applyingReportId === rep.id;

              return (
                <div
                  key={rep.id}
                  className={cn(
                    'rounded-2xl border p-4 space-y-3 transition-colors',
                    rep.status === 'open'
                      ? 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/35'
                      : 'border-emerald-200/70 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/15'
                  )}
                >
                  {/* Top Metadata Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md font-bold text-[11px]',
                          rep.applied_fix
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                            : rep.status === 'open'
                              ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        )}
                      >
                        {rep.applied_fix
                          ? '✓ Đã tự sửa câu hỏi'
                          : rep.status === 'open'
                            ? 'Chờ duyệt'
                            : 'Đã xử lý'}
                      </span>

                      {rep.ai_verdict && (
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md font-bold text-[11px]',
                            rep.ai_verdict === 'user_correct'
                              ? 'bg-emerald-600 text-white'
                              : rep.ai_verdict === 'needs_clarification'
                                ? 'bg-amber-500 text-white'
                                : 'bg-sky-600 text-white'
                          )}
                        >
                          {rep.ai_verdict === 'user_correct'
                            ? 'AI: Phản biện ĐÚNG (Đề lỗi)'
                            : rep.ai_verdict === 'needs_clarification'
                              ? 'AI: Cần làm rõ diễn đạt'
                              : 'AI: Đề gốc đúng'}
                        </span>
                      )}

                      <Link
                        href={`/lessons/${rep.lesson_stt}`}
                        className="font-mono font-bold text-[#0f3d82] dark:text-[#93c5fd] hover:underline"
                      >
                        STT {rep.lesson_stt}
                        {lessonMeta ? ` · ${lessonMeta.lesson_code} · ${lessonMeta.title}` : ''}
                      </Link>
                    </div>

                    <div className="text-[11px] text-slate-500 font-mono">
                      {rep.reporter_email || 'local-user'} ·{' '}
                      {new Date(rep.created_at).toLocaleString('vi-VN')}
                    </div>
                  </div>

                  {/* Original Question Stem + User Rebuttal */}
                  {rep.question_stem && (
                    <div className="text-xs text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 px-3 py-2 line-clamp-2">
                      <strong className="text-slate-800 dark:text-slate-200">Câu hỏi: </strong>
                      {rep.question_stem}
                    </div>
                  )}

                  <div className="text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                    <span className="font-bold text-[#b91c1c] dark:text-rose-400">Phản biện của người học: </span>
                    {rep.reason}
                  </div>

                  {/* AI Analysis & Proposed Changes */}
                  {rep.ai_analysis && (
                    <div className="rounded-xl border border-[#0f3d82]/20 dark:border-[#60a5fa]/25 bg-white dark:bg-slate-900 p-3 space-y-1.5 text-xs">
                      <div className="font-bold text-[#0f3d82] dark:text-[#93c5fd] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        {rep.ai_headline || 'Phân tích thẩm định từ Hội đồng AI'}
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {rep.ai_analysis}
                      </p>
                      {rep.changes_summary && (
                        <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
                          <strong className="inline-flex items-center gap-1">
                            <Wrench className="w-3 h-3" /> Đề xuất sửa:
                          </strong>{' '}
                          {rep.changes_summary}
                        </div>
                      )}
                      {rep.lesson_learned_rule && (
                        <div className="px-2.5 py-1.5 rounded-lg bg-[#0f3d82]/5 dark:bg-[#0f3d82]/25 border border-[#0f3d82]/20 text-[#0f3d82] dark:text-[#93c5fd] flex items-start gap-1.5">
                          <Brain className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>
                            <strong>Quy tắc AI tự học:</strong> {rep.lesson_learned_rule}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Admin Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {!rep.ai_verdict && (
                      <button
                        type="button"
                        disabled={isReviewing}
                        onClick={() => handleRunAiReviewOnReport(rep)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        {isReviewing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        {isReviewing ? 'AI đang thẩm định...' : 'Cho AI thẩm định & Đề xuất sửa'}
                      </button>
                    )}

                    {rep.proposed_question && !rep.applied_fix && (
                      <button
                        type="button"
                        disabled={isApplying}
                        onClick={() => handleApproveAndApplyFix(rep)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-2xs"
                      >
                        {isApplying ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {isApplying
                          ? 'Đang cập nhật...'
                          : 'Duyệt & Tự cập nhật câu hỏi + Dạy AI'}
                      </button>
                    )}

                    {rep.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => resolveQuestionReport(rep.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        Đánh dấu đã xong (giữ đề gốc)
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* AI SELF-LEARNING MEMORY PANEL */}
      <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                Bộ nhớ Tự học của AI (Chống lặp lại lỗi y khoa · {aiRules.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mọi bài học rút ra từ phản biện đã duyệt được tự động tiêm vào prompt tạo đề &amp; AI Tutor để AI ngày càng chuẩn xác tuyệt đối.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleAddRule} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newRuleText}
            onChange={(e) => setNewRuleText(e.target.value)}
            placeholder="Thêm quy tắc cho AI nhớ (vd: Gãy Smith: đoạn ngoại vi di lệch ra trước phía gan tay và lên trên, KHÔNG phải xuống dưới)..."
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0f3d82]/30"
          />
          <button
            type="submit"
            disabled={!newRuleText.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-40 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Dạy AI quy tắc này
          </button>
        </form>

        {aiRules.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-500 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            Chưa có quy tắc tự học nào. Mỗi khi bạn bấm &quot;Duyệt &amp; Tự cập nhật câu hỏi + Dạy AI&quot; ở hộp thư phía trên, AI sẽ tự ghi nhớ vào đây!
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {aiRules.map((rule, idx) => (
              <div
                key={`${idx}-${rule.slice(0, 20)}`}
                className="flex items-start justify-between gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span className="font-mono font-bold text-[#0f3d82] dark:text-[#93c5fd] shrink-0">
                    #{idx + 1}
                  </span>
                  <span className="text-slate-800 dark:text-slate-200 leading-relaxed">{rule}</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeAiFeedbackRule(idx)}
                  title="Xóa quy tắc này"
                  className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quick Tier Preview & Manual Account Control */}
      <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#0f3d82] dark:text-[#93c5fd]" />
          <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
            Nâng / hạ gói nhanh &amp; Xem thử giao diện khách hàng
          </h2>
        </div>
        <p className="text-xs text-slate-500">
          Tài khoản hiện tại: <strong className="font-mono">{user?.email || 'Admin Local'}</strong> · Quyền:{' '}
          <strong className="uppercase">{settings.role}</strong> · Gói đang chọn:{' '}
          <strong className="uppercase">{settings.plan}</strong>
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <button
            type="button"
            onClick={() => {
              updateSettings({ role: 'admin', plan: 'ultra' });
              showToast('Đang ở chế độ Admin (Ultra không giới hạn).', 'info');
            }}
            className={cn(
              'p-2.5 rounded-xl border text-left cursor-pointer text-xs',
              settings.role === 'admin'
                ? 'border-[#0f3d82] bg-[#0f3d82]/5 dark:bg-[#0f3d82]/30 font-bold'
                : 'border-slate-200 dark:border-slate-700'
            )}
          >
            <div>Admin (Chủ app)</div>
            <div className="text-[10px] text-slate-500">Full quyền + Không giới hạn</div>
          </button>
          {(['free', 'plus', 'pro', 'ultra'] as SubscriptionPlan[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                updateSettings({ role: 'student', plan: p });
                showToast(`Đang xem thử giao diện Học viên gói ${p.toUpperCase()}.`, 'info');
              }}
              className={cn(
                'p-2.5 rounded-xl border text-left cursor-pointer text-xs',
                settings.role === 'student' && settings.plan === p
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 font-bold'
                  : 'border-slate-200 dark:border-slate-700'
              )}
            >
              <div className="uppercase">Khách · {p}</div>
              <div className="text-[10px] text-slate-500">
                {p === 'free'
                  ? '001–015 · 5 AI'
                  : p === 'plus'
                    ? '321 bài · 0 AI'
                    : p === 'pro'
                      ? '321 bài · 100 AI'
                      : '321 bài · 500 AI + Nguồn'}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* VietQR Orders Management */}
      <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
          Quản lý Đơn hàng VietQR &amp; Webhook (`/api/payment/webhook`)
        </h2>
        {paymentOrders.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            Chưa có đơn hàng VietQR nào. Bạn có thể tạo thử 1 đơn tại trang Bảng giá để kiểm tra luồng kích hoạt.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Mã đơn</th>
                  <th className="py-2 px-2">Email</th>
                  <th className="py-2 px-2">Gói</th>
                  <th className="py-2 px-2">Số tiền</th>
                  <th className="py-2 px-2">Trạng thái</th>
                  <th className="py-2 pl-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paymentOrders.map((ord) => (
                  <tr key={ord.order_code}>
                    <td className="py-2.5 pr-3 font-mono font-bold">{ord.order_code}</td>
                    <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">{ord.user_email}</td>
                    <td className="py-2.5 px-2 font-mono uppercase font-semibold">
                      {ord.plan} ({ord.duration_months}T)
                    </td>
                    <td className="py-2.5 px-2 font-mono">{formatVnd(ord.amount_vnd)}</td>
                    <td className="py-2.5 px-2">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-bold',
                          ord.status === 'PAID'
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                        )}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      {ord.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => confirmOrderPaidLocally(ord.order_code)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Duyệt tay
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Admin VietQR Payment & Support Config Card */}
      <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#0f3d82] dark:text-[#93c5fd]" />
              Cấu hình Thanh toán VietQR &amp; Liên hệ Hỗ trợ (Chủ App tự điền)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Điền số tài khoản ngân hàng hoặc tải lên ảnh QR cá nhân của bạn — Trang Bảng giá (`/pricing`) và Modal nâng cấp sẽ tự động dùng thông tin này ngay lập tức.
            </p>
          </div>
          <button
            type="button"
            disabled={savingQr}
            onClick={handleSaveVietQrConfig}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
          >
            {savingQr ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            Lưu cấu hình VietQR
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Ngân hàng (Mã VietQR)</label>
            <select
              value={qrBank}
              onChange={(e) => setQrBank(e.target.value)}
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 font-mono text-xs"
            >
              <option value="MB">MB Bank (MB)</option>
              <option value="VCB">Vietcombank (VCB)</option>
              <option value="TCB">Techcombank (TCB)</option>
              <option value="BIDV">BIDV</option>
              <option value="ICB">VietinBank (ICB)</option>
              <option value="ACB">ACB</option>
              <option value="VPB">VPBank (VPB)</option>
              <option value="TPB">TPBank (TPB)</option>
              <option value="VIB">VIB</option>
              <option value="VBA">Agribank (VBA)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Số tài khoản nhận tiền</label>
            <input
              type="text"
              value={qrAccountNo}
              onChange={(e) => setQrAccountNo(e.target.value)}
              placeholder="Nhập STK thật của bạn..."
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Tên chủ tài khoản (không dấu)</label>
            <input
              type="text"
              value={qrAccountName}
              onChange={(e) => setQrAccountName(e.target.value)}
              placeholder="VD: NGUYEN VAN A"
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 font-mono text-xs uppercase"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Zalo / SĐT / Email hỗ trợ học viên</label>
            <input
              type="text"
              value={qrSupportContact}
              onChange={(e) => setQrSupportContact(e.target.value)}
              placeholder="VD: Zalo 09xx... hoặc Email"
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-[#0f3d82]/50 text-[#0f3d82] dark:text-[#93c5fd] hover:bg-blue-50/60 dark:hover:bg-blue-950/30 text-xs font-semibold cursor-pointer">
            <FileUp className="w-3.5 h-3.5" />
            Hoặc tải ảnh mã QR cá nhân lên (tùy chọn)
            <input type="file" accept="image/*" className="hidden" onChange={handleUploadQrImage} />
          </label>
          {qrCustomUrl && (
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrCustomUrl} alt="Ảnh QR tùy chỉnh" className="w-12 h-12 rounded-lg border border-slate-200 object-contain bg-white" />
              <button
                type="button"
                onClick={() => setQrCustomUrl('')}
                className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                Xóa ảnh QR (dùng VietQR tự động theo STK)
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Devices & Security Logs */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#0f3d82]" />
              Thiết bị đăng nhập ({devices.length} · Admin không giới hạn)
            </h2>
          </div>
          <div className="space-y-2">
            {devices.map((d) => (
              <div
                key={d.device_id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {d.device_name}{' '}
                    {d.is_current && <span className="text-[#0f3d82] dark:text-[#93c5fd]">(Thiết bị này)</span>}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    ID: {d.device_id} · {new Date(d.last_seen_at).toLocaleString('vi-VN')}
                  </div>
                </div>
                {!d.is_current && (
                  <button
                    type="button"
                    onClick={() => removeDevice(d.device_id)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
            Nhật ký Bảo mật ({securityLogs.length})
          </h2>
          {securityLogs.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có cảnh báo bảo mật bất thường nào.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {securityLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl border border-rose-200/80 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/25 text-xs"
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold text-rose-700 dark:text-rose-400">{log.event_type}</span>
                    <span className="text-slate-500">{new Date(log.created_at).toLocaleString('vi-VN')}</span>
                  </div>
                  <div className="text-slate-700 dark:text-slate-300 mt-0.5">{log.detail}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
