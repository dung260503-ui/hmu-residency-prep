'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

interface ContentProtectionProps {
  children: React.ReactNode;
  className?: string;
  label?: string;
}

/**
 * Role-Aware Content Protection Wrapper:
 * - ADMIN (owner): 100% unobstructed view — ZERO watermark, ZERO screenshot/copy blocking.
 * - STUDENTS (non-admin):
 *   1. Dynamic diagonal forensic watermark (email + UID + timestamp) shifting subtly every 15s.
 *   2. Blocks right-click, Ctrl+C/S/P/U, PrintScreen, Cmd+Shift+3/4/5, Win+Shift+S.
 *   3. Instant Privacy Blur Shield when capture shortcuts are detected + hidden on @media print.
 */
export function ContentProtection({ children, className, label }: ContentProtectionProps) {
  const { user, isAdmin, logSecurityEvent, showToast } = useApp();
  const [shiftIdx, setShiftIdx] = useState(0);
  const [stamp, setStamp] = useState('');
  const [captureShielded, setCaptureShielded] = useState(false);

  useEffect(() => {
    if (isAdmin) return;
    const updateStamp = () => {
      const now = new Date();
      setStamp(
        `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')} ${String(
          now.getHours()
        ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
      setShiftIdx((i) => (i + 1) % 6);
    };
    updateStamp();
    const timer = setInterval(updateStamp, 15000);
    return () => clearInterval(timer);
  }, [isAdmin]);

  // Guard copy/print/screenshot hotkeys strictly for non-admin accounts
  useEffect(() => {
    if (isAdmin) return;

    let shieldTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerShield = (reason: string) => {
      setCaptureShielded(true);
      logSecurityEvent('PRINT_SCREEN', reason);
      showToast('Nội dung được bảo vệ bản quyền — không hỗ trợ chụp màn hình hoặc sao chép.', 'error');
      if (shieldTimer) clearTimeout(shieldTimer);
      shieldTimer = setTimeout(() => setCaptureShielded(false), 3500);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isEditable) return;

      const key = e.key.toLowerCase();

      // PrintScreen, macOS Cmd+Shift+3/4/5, Windows Meta+Shift+S
      if (
        e.key === 'PrintScreen' ||
        ((e.metaKey || e.ctrlKey) && e.shiftKey && ['3', '4', '5', 's'].includes(key))
      ) {
        e.preventDefault();
        triggerShield(`Phát hiện tổ hợp chụp màn hình (${e.key}) tại ${label || 'nội dung bài học'}`);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && ['c', 's', 'p', 'u'].includes(key)) {
        e.preventDefault();
        logSecurityEvent('COPY_BLOCKED', `Chặn phím tắt Ctrl+${key.toUpperCase()} tại ${label || 'bài học'}`);
        showToast('Nội dung được bảo vệ bản quyền — không hỗ trợ sao chép hoặc in ấn.', 'info');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        triggerShield(`Phát hiện phím PrintScreen tại ${label || 'nội dung bài học'}`);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (shieldTimer) clearTimeout(shieldTimer);
    };
  }, [isAdmin, label, logSecurityEvent, showToast]);

  const watermarkText = useMemo(() => {
    const email = user?.email || 'HMU-MEMBER';
    const uid = user?.id ? user.id.slice(0, 8).toUpperCase() : 'LOCAL';
    return `${email} · #${uid} · ${stamp}`;
  }, [user, stamp]);

  // Admin gets 100% clean, watermark-free, unrestricted experience!
  if (isAdmin) {
    return <div className={cn('relative min-w-0 max-w-full', className)}>{children}</div>;
  }

  const offsetX = (shiftIdx % 3) * 18 - 18;
  const offsetY = Math.floor(shiftIdx / 3) * 16 - 8;

  return (
    <div
      onContextMenu={(e) => {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
        // Allow UWorld option right-click strikethrough inside buttons that handle contextmenu
        if (target?.closest('[data-allow-strike="true"]')) return;
        e.preventDefault();
      }}
      className={cn(
        'hmu-protected-content relative min-w-0 max-w-full overflow-hidden select-none',
        className
      )}
    >
      {/* Dynamic Diagonal Watermark Overlay (Students only, GPU composited) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed sm:absolute inset-0 z-10 overflow-hidden select-none"
        style={{
          opacity: 0.055,
          transform: `translate3d(${offsetX}px, ${offsetY}px, 0)`,
          transition: 'transform 1.2s ease-in-out',
          willChange: 'transform',
          contain: 'layout style',
        }}
      >
        <div className="w-[160%] h-[160%] -ml-[30%] -mt-[20%] grid grid-cols-3 gap-y-24 gap-x-10 -rotate-24 content-center">
          {Array.from({ length: 18 }).map((_, i) => (
            <div
              key={i}
              className="font-mono text-[11px] font-semibold tracking-wider text-slate-900 dark:text-slate-100 whitespace-nowrap text-center"
            >
              {watermarkText}
            </div>
          ))}
        </div>
      </div>

      {/* Anti-Capture Privacy Blur Shield */}
      {captureShielded && (
        <div className="absolute inset-0 z-30 backdrop-blur-xl bg-slate-950/70 flex flex-col items-center justify-center p-6 text-center text-white rounded-2xl">
          <ShieldAlert className="w-10 h-10 text-rose-400 mb-2" />
          <div className="font-bold text-sm sm:text-base">Nội dung được bảo vệ bản quyền</div>
          <p className="text-xs text-slate-200 mt-1 max-w-sm">
            Tài khoản học viên không hỗ trợ chụp màn hình hoặc in ấn bài giảng. Hệ thống đã ghi nhận theo chính sách bảo mật.
          </p>
        </div>
      )}

      <div className={cn('relative z-0 transition-all', captureShielded && 'blur-lg opacity-20')}>
        {children}
      </div>
    </div>
  );
}
