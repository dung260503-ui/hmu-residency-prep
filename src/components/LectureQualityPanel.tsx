'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  validateLectureQuality,
  type LectureValidationCheck,
  type ValidationCategory,
  type ValidationStatus,
} from '@/lib/lectureValidator';
import type { Lesson } from '@/types';

interface LectureQualityPanelProps {
  markdown: string;
  lesson: Lesson;
  validLessonCodes: Set<string>;
  isStreaming: boolean;
  onResume?: () => void;
  onImproveTo100?: (issues: LectureValidationCheck[]) => void;
}

function getBadgeForCheck(status: ValidationStatus, category: ValidationCategory): {
  label: string;
  className: string;
} {
  if (status === 'pass') {
    return {
      label: 'ĐẠT',
      className:
        'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    };
  }
  if (status === 'na' || category === 'NỘI DUNG KHÔNG ÁP DỤNG') {
    return {
      label: 'NỘI DUNG KHÔNG ÁP DỤNG',
      className:
        'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    };
  }
  if (category === 'LỖI CẤU TRÚC') {
    return {
      label: 'LỖI CẤU TRÚC',
      className:
        'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    };
  }
  if (category === 'LỖI HIỂN THỊ') {
    return {
      label: 'LỖI HIỂN THỊ',
      className:
        'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
    };
  }
  return {
    label: 'NGHI VẤN NỘI DUNG',
    className:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  };
}

export const LectureQualityPanel = React.memo(function LectureQualityPanel({
  markdown,
  lesson,
  validLessonCodes,
  isStreaming,
  onResume,
  onImproveTo100,
}: LectureQualityPanelProps) {
  const [expanded, setExpanded] = useState(false);

  const report = useMemo(() => {
    if (!markdown.trim()) return null;
    return validateLectureQuality(markdown, lesson, validLessonCodes);
  }, [markdown, lesson, validLessonCodes]);

  const counts = useMemo(() => {
    const c = {
      LOI_CAU_TRUC: 0,
      LOI_HIEN_THI: 0,
      NGHI_VAN_NOI_DUNG: 0,
      KHONG_AP_DUNG: 0,
    };
    if (!report) return c;
    for (const chk of report.checks) {
      if (chk.status === 'pass') continue;
      if (chk.status === 'na' || chk.category === 'NỘI DUNG KHÔNG ÁP DỤNG') {
        c.KHONG_AP_DUNG += 1;
      } else if (chk.category === 'LỖI CẤU TRÚC') {
        c.LOI_CAU_TRUC += 1;
      } else if (chk.category === 'LỖI HIỂN THỊ') {
        c.LOI_HIEN_THI += 1;
      } else if (chk.category === 'NGHI VẤN NỘI DUNG') {
        c.NGHI_VAN_NOI_DUNG += 1;
      }
    }
    return c;
  }, [report]);

  if (!report) return null;

  const isPass = report.overall === 'pass';
  const isIncomplete = report.isTruncated;
  const improvableIssues = report.checks.filter((c) => c.status === 'fail' || c.status === 'warning');

  return (
    <div
      id="lecture-quality-validator"
      className={cn(
        'rounded-2xl border p-3.5 sm:p-4 space-y-3 shadow-2xs transition-colors',
        isIncomplete
          ? 'border-rose-300 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/25'
          : isPass
            ? 'border-emerald-200/90 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20'
            : 'border-amber-200/90 dark:border-amber-800/70 bg-amber-50/45 dark:bg-amber-950/20'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {isIncomplete ? (
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          ) : isPass ? (
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          )}

          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Kiểm định chất lượng bài giảng
          </span>

          <span
            className={cn(
              'px-2 py-0.5 rounded-md text-[11px] font-bold border',
              isIncomplete
                ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800'
                : isPass
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
                  : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-800'
            )}
          >
            {isIncomplete
              ? 'Chưa hoàn chỉnh (bị cắt dở)'
              : isPass
                ? `Đạt chuẩn · ${report.score}%`
                : `Cần rà soát · ${report.score}%`}
          </span>

          <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
            {report.wordCount.toLocaleString('vi-VN')} từ
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {counts.LOI_CAU_TRUC > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">
              {counts.LOI_CAU_TRUC} Lỗi cấu trúc
            </span>
          )}
          {counts.LOI_HIEN_THI > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-orange-100 dark:bg-orange-950/70 text-orange-700 dark:text-orange-300">
              {counts.LOI_HIEN_THI} Lỗi hiển thị
            </span>
          )}
          {counts.NGHI_VAN_NOI_DUNG > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
              {counts.NGHI_VAN_NOI_DUNG} Nghi vấn nội dung
            </span>
          )}
          {counts.KHONG_AP_DUNG > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {counts.KHONG_AP_DUNG} Không áp dụng
            </span>
          )}

          {isIncomplete && onResume && !isStreaming && (
            <button
              id="btn-resume-lecture"
              type="button"
              onClick={onResume}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-[11px] font-bold cursor-pointer shadow-2xs"
            >
              <Play className="w-3 h-3" />
              Tiếp tục viết (Resume)
            </button>
          )}

          {!isIncomplete && improvableIssues.length > 0 && onImproveTo100 && !isStreaming && (
            <button
              id="btn-improve-lecture-100"
              type="button"
              onClick={() => onImproveTo100(improvableIssues)}
              title="Giữ nguyên 100% bài hiện có và chỉ AI bổ sung đúng các tiêu chí còn thiếu để đạt chuẩn 100%"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-[11px] font-bold cursor-pointer shadow-2xs transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              AI Bổ sung đạt 100%
            </button>
          )}

          <button
            id="btn-toggle-validator-details"
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0f3d82] cursor-pointer"
          >
            {expanded ? (
              <>
                Thu gọn <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Xem {report.checks.length} tiêu chí <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {isIncomplete && (
        <div className="flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200 bg-white/80 dark:bg-slate-900/70 rounded-xl p-2.5 border border-rose-200/80 dark:border-rose-800/70">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <strong>Phát hiện bài giảng chưa hoàn chỉnh (có thể bị cắt dở giữa chừng):</strong> Hệ thống KHÔNG tự đánh dấu hoàn thành. Hãy bấm{' '}
            <strong>&ldquo;Tiếp tục viết (Resume)&rdquo;</strong> để AI viết nối tiếp phần còn thiếu.
          </div>
        </div>
      )}

      {expanded && (
        <div className="space-y-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
          <div className="grid sm:grid-cols-2 gap-2">
            {report.checks.map((item) => {
              const badge = getBadgeForCheck(item.status, item.category);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.status === 'pass' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : item.status === 'na' ? (
                        <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      <span>{item.label}</span>
                    </div>
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0',
                        badge.className
                      )}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed pl-5">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60 rounded-lg px-3 py-2 border border-slate-200/70 dark:border-slate-800">
            <Sparkles className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
            <span>{report.disclaimer}</span>
          </div>
        </div>
      )}
    </div>
  );
});
