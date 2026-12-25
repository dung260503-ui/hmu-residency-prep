'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  BookOpen,
  Cloud,
  CloudOff,
  Crown,
  FileUp,
  FlaskConical,
  HelpCircle,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  Sun,
  Timer,
  Trash2,
} from 'lucide-react';
import { useApp, useToasts } from '@/context/AppContext';
import { cn, getDaysUntil } from '@/lib/utils';
import { isDueForReview } from '@/lib/spacedRepetition';
import { AiTutorDrawer } from '@/components/AiTutorDrawer';
import { LabValuesModal } from '@/components/LabValuesModal';
import { UpgradeProModal } from '@/components/UpgradeProModal';
import { InteractiveGuideModal } from '@/components/InteractiveGuideModal';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { LegalConsentGate } from '@/components/LegalConsentGate';

const LAST_ACTIVE_ROUTE_KEY = 'hmu_last_active_route_v1';
const SESSION_BOOTED_KEY = 'hmu_session_booted_v1';
const RESUMABLE_ROUTE_PREFIXES = ['/lessons/', '/clinical', '/review', '/exam', '/dashboard', '/import', '/settings', '/admin'];

const PRIMARY_NAV_ITEMS = [
  { href: '/', label: '321 Bài học', shortLabel: 'Học', icon: BookOpen },
  { href: '/clinical', label: 'Lâm sàng & Dược thư', shortLabel: 'Lâm sàng', icon: Stethoscope },
  { href: '/review', label: 'Ôn tập Anki', shortLabel: 'Anki', icon: RotateCcw },
  { href: '/exam', label: 'Phòng Thi & Trộn', shortLabel: 'Thi thử', icon: Timer },
  { href: '/dashboard', label: 'Kế Hoạch & Tiến Độ', shortLabel: 'Tiến độ', icon: BarChart3 },
  { href: '/settings', label: 'Tài Khoản & Cài Đặt', shortLabel: 'Cài đặt', icon: Settings },
];

function HmuCrestMark({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      {/* Royal Blue HMU Shield Backdrop */}
      <rect width="40" height="40" rx="11" fill="#0F3D82" />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" stroke="white" strokeOpacity="0.18" strokeWidth="1.5" />
      {/* Crisp White Academic Shield */}
      <path
        d="M20 6.5L30.5 10.5V19.2C30.5 25.55 26.05 30.85 20 33C13.95 30.85 9.5 25.55 9.5 19.2V10.5L20 6.5Z"
        fill="#FFFFFF"
      />
      {/* Subtle Inner Blue Rim */}
      <path
        d="M20 8.5L28.6 11.75V19.1C28.6 24.35 24.95 28.8 20 30.7C15.05 28.8 11.4 24.35 11.4 19.1V11.75L20 8.5Z"
        stroke="#0F3D82"
        strokeOpacity="0.16"
        strokeWidth="1"
      />
      {/* HMU Crimson Medical Cross */}
      <rect x="17.75" y="12.5" width="4.5" height="13.5" rx="1.2" fill="#B91C1C" />
      <rect x="13.25" y="17" width="13.5" height="4.5" rx="1.2" fill="#B91C1C" />
      {/* Subtle White Center Highlight */}
      <circle cx="20" cy="19.25" r="1.15" fill="#FFFFFF" fillOpacity="0.9" />
    </svg>
  );
}

function ToastStack() {
  const toasts = useToasts();
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'pointer-events-auto rounded-xl px-4 py-3 text-xs sm:text-sm font-medium shadow-lg border backdrop-blur-md transition-all',
            t.tone === 'success' &&
              'bg-emerald-950/92 text-emerald-50 border-emerald-700/80',
            t.tone === 'error' &&
              'bg-[#7f1d1d]/95 text-rose-50 border-[#b91c1c]/80',
            t.tone === 'info' &&
              'bg-[#0b2f66]/95 text-slate-50 border-[#1e4e9e]/80'
          )}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    lessons,
    progress,
    questionReports,
    settings,
    isAdmin,
    plan,
    isPro,
    theme,
    toggleTheme,
    zenMode,
    authLoading,
    syncState,
    syncError,
    lastSyncedAt,
    forceCloudSync,
    user,
    devices,
    deviceLimitBlocked,
    removeDevice,
    signOut,
    openAiTutor,
    labValuesOpen,
    setLabValuesOpen,
    upgradeModalOpen,
    setUpgradeModalOpen,
    setGuideOpen,
    showToast,
  } = useApp();

  const [nowMs, setNowMs] = useState<number | null>(null);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [bottomNavHidden, setBottomNavHidden] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [quickScroll, setQuickScroll] = useState<{ canTop: boolean; canBottom: boolean }>({
    canTop: false,
    canBottom: false,
  });
  const [inputFocused, setInputFocused] = useState(false);
  const [bulkSelectActive, setBulkSelectActive] = useState(false);
  const loadedVersionRef = useRef<string | null>(null);
  const coldResumeRedirectingRef = useRef(false);
  const coldResumeScrollRef = useRef<{ path: string; scrollY: number } | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  // Real iOS Safari tactile key-press bridge:
  // 1) Passive touchstart listener unlocks WebKit :active pseudo-class inside scrollable pages
  // 2) Applies [data-ios-pressed="true"] for ~72ms minimum on crisp taps, cancelling immediately on scroll drag
  useEffect(() => {
    const INTERACTIVE_SELECTOR =
      'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), summary, a[href][class*="rounded-"], label[class*="rounded-"][class*="cursor-pointer"]';
    let activeEl: HTMLElement | null = null;
    let startX = 0;
    let startY = 0;
    let pressedAt = 0;
    let releaseTimer: ReturnType<typeof setTimeout> | null = null;

    const clearPressed = (immediate = false) => {
      if (releaseTimer) {
        clearTimeout(releaseTimer);
        releaseTimer = null;
      }
      if (!activeEl) return;
      const elToClear = activeEl;
      activeEl = null;
      if (immediate) {
        elToClear.removeAttribute('data-ios-pressed');
      } else {
        const elapsed = performance.now() - pressedAt;
        const holdMs = Math.max(0, 72 - elapsed);
        releaseTimer = setTimeout(() => {
          elToClear.removeAttribute('data-ios-pressed');
        }, holdMs);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      const interactive = target?.closest?.(INTERACTIVE_SELECTOR) as HTMLElement | null;
      if (!interactive) return;
      if (releaseTimer) {
        clearTimeout(releaseTimer);
        releaseTimer = null;
      }
      if (activeEl && activeEl !== interactive) {
        activeEl.removeAttribute('data-ios-pressed');
      }
      activeEl = interactive;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      pressedAt = performance.now();
      interactive.setAttribute('data-ios-pressed', 'true');
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!activeEl || e.touches.length === 0) return;
      const dx = Math.abs(e.touches[0].clientX - startX);
      const dy = Math.abs(e.touches[0].clientY - startY);
      if (dx > 8 || dy > 8) {
        clearPressed(true);
      }
    };

    const onTouchEnd = () => clearPressed(false);
    const onTouchCancel = () => clearPressed(true);

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('touchcancel', onTouchCancel, { passive: true });
    return () => {
      clearPressed(true);
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchCancel);
    };
  }, []);

  // Track scrollable range for slim ↑ Đầu trang / ↓ Cuối trang capsule & hide automatically when typing in any input
  useEffect(() => {
    let rafId: number | null = null;
    const measureScroll = () => {
      rafId = null;
      const docEl = document.documentElement;
      const scrollH = Math.max(docEl.scrollHeight, document.body?.scrollHeight || 0);
      const maxScroll = scrollH - window.innerHeight;
      const isLong = maxScroll > 340;
      const y = window.scrollY || docEl.scrollTop || 0;
      const nextTop = isLong && y > 240;
      const nextBottom = isLong && maxScroll - y > 240;
      setQuickScroll((prev) =>
        prev.canTop === nextTop && prev.canBottom === nextBottom
          ? prev
          : { canTop: nextTop, canBottom: nextBottom }
      );
    };
    const scheduleMeasure = () => {
      if (rafId === null) rafId = requestAnimationFrame(measureScroll);
    };

    const checkActiveInput = () => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) {
        setInputFocused(false);
        return;
      }
      if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable) {
        setInputFocused(true);
        return;
      }
      if (el.tagName === 'INPUT') {
        const t = ((el as HTMLInputElement).type || 'text').toLowerCase();
        const nonTyping = ['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'file'];
        setInputFocused(!nonTyping.includes(t));
        return;
      }
      setInputFocused(false);
    };

    scheduleMeasure();
    const t = setTimeout(measureScroll, 180);
    window.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    document.addEventListener('focusin', checkActiveInput);
    document.addEventListener('focusout', checkActiveInput);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      ro = new ResizeObserver(scheduleMeasure);
      ro.observe(document.body);
    }

    const onBulkSelectChange = () => {
      setBulkSelectActive(document.body?.dataset?.bulkSelect === 'true');
    };
    onBulkSelectChange();
    window.addEventListener('hmu-bulk-select-change', onBulkSelectChange);

    return () => {
      clearTimeout(t);
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('hmu-bulk-select-change', onBulkSelectChange);
      window.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
      document.removeEventListener('focusin', checkActiveInput);
      document.removeEventListener('focusout', checkActiveInput);
      ro?.disconnect();
    };
  }, [pathname]);

  // Lightweight PWA new-version detector (never auto-reloads or interrupts user's work)
  useEffect(() => {
    let active = true;
    const checkVersion = async () => {
      try {
        const res = await fetch('/api/version', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        if (!active || !data?.version) return;
        if (!loadedVersionRef.current) {
          loadedVersionRef.current = data.version;
        } else if (loadedVersionRef.current !== data.version) {
          setUpdateAvailable(true);
        }
      } catch {}
    };
    void checkVersion();
    const onFocus = () => {
      if (document.visibilityState === 'visible') void checkVersion();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for instant 321-lesson full-text search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Readwise Reader style: auto-hide mobile bottom nav when scrolling down inside a lesson
  useEffect(() => {
    if (!pathname.startsWith('/lessons/')) {
      setBottomNavHidden(false);
      return;
    }
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY;
      if (y < 90) {
        setBottomNavHidden(false);
      } else if (delta > 14 && y > 140) {
        setBottomNavHidden(true);
      } else if (delta < -8) {
        setBottomNavHidden(false);
      }
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  // Cold-boot exact session resume: if app was closed / phone died / PWA reopened at '/',
  // jump straight back to the exact last page & section where the user left off!
  useEffect(() => {
    try {
      const alreadyBooted = sessionStorage.getItem(SESSION_BOOTED_KEY) === '1';
      sessionStorage.setItem(SESSION_BOOTED_KEY, '1');

      if (!alreadyBooted && pathname === '/') {
        const raw = localStorage.getItem(LAST_ACTIVE_ROUTE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as {
            path?: string;
            search?: string;
            scrollY?: number;
            savedAt?: number;
          };
          const targetPath = typeof saved.path === 'string' ? saved.path : '';
          const isRecent = typeof saved.savedAt === 'number' && Date.now() - saved.savedAt < 14 * 24 * 60 * 60 * 1000;
          const isResumable =
            targetPath !== '/' &&
            RESUMABLE_ROUTE_PREFIXES.some((prefix) => targetPath.startsWith(prefix));

          if (isRecent && isResumable) {
            coldResumeRedirectingRef.current = true;
            if (typeof saved.scrollY === 'number' && saved.scrollY > 20) {
              coldResumeScrollRef.current = { path: targetPath, scrollY: saved.scrollY };
            }
            const nextUrl = `${targetPath}${typeof saved.search === 'string' ? saved.search : ''}`;
            router.replace(nextUrl, { scroll: false });
          }
        }
      }
    } catch {}
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Continuously record exact active route + scrollY in localStorage (survives reboot / force-quit / dead battery)
  useEffect(() => {
    if (coldResumeRedirectingRef.current) {
      if (pathname === '/') return;
      coldResumeRedirectingRef.current = false;
    }

    // Restore saved scrollY for non-lesson, non-home routes after cold-boot redirect
    const pendingScroll = coldResumeScrollRef.current;
    if (
      pendingScroll &&
      pendingScroll.path === pathname &&
      pathname !== '/' &&
      !pathname.startsWith('/lessons/')
    ) {
      coldResumeScrollRef.current = null;
      let cancelled = false;
      const cancel = () => {
        cancelled = true;
      };
      window.addEventListener('touchstart', cancel, { passive: true, once: true });
      window.addEventListener('wheel', cancel, { passive: true, once: true });
      const apply = () => {
        if (!cancelled) window.scrollTo({ top: pendingScroll.scrollY, behavior: 'instant' as ScrollBehavior });
      };
      requestAnimationFrame(apply);
      setTimeout(apply, 140);
    }

    const persistRouteNow = () => {
      try {
        if (coldResumeRedirectingRef.current) return;
        const isTrackable =
          pathname === '/' || RESUMABLE_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
        if (!isTrackable) return;
        localStorage.setItem(
          LAST_ACTIVE_ROUTE_KEY,
          JSON.stringify({
            path: pathname,
            search: window.location.search || '',
            scrollY: Math.max(0, Math.round(window.scrollY)),
            savedAt: Date.now(),
          })
        );
      } catch {}
    };

    persistRouteNow();

    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(persistRouteNow, 180);
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') persistRouteNow();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('pagehide', persistRouteNow);

    return () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('pagehide', persistRouteNow);
      persistRouteNow();
    };
  }, [pathname]);

  const dueCount = useMemo(
    () => Object.values(progress).filter((p) => isDueForReview(p, nowMs)).length,
    [progress, nowMs]
  );

  const openReportCount = useMemo(
    () => questionReports.filter((r) => r.status === 'open').length,
    [questionReports]
  );

  const completedCount = useMemo(
    () => lessons.filter((l) => l.status === 'completed').length,
    [lessons]
  );

  const countdown = useMemo(() => getDaysUntil(settings.exam_date, nowMs), [settings.exam_date, nowMs]);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/' || pathname.startsWith('/lessons/');
    return pathname.startsWith(href);
  };

  const renderSyncPill = (compact = false) => {
    if (authLoading) {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
          <RefreshCw className="w-3 h-3 animate-spin" />
          {!compact && 'Đang khôi phục phiên...'}
        </span>
      );
    }
    if (syncState === 'syncing') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/70">
          <RefreshCw className="w-3 h-3 animate-spin" />
          {!compact && 'Đang đồng bộ...'}
        </span>
      );
    }
    if (syncState === 'synced' && user) {
      const hhmm = lastSyncedAt
        ? new Date(lastSyncedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        : '';
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          {compact ? (hhmm || 'Cloud') : hhmm ? `Đã đồng bộ lúc ${hhmm}` : 'Đã đồng bộ'}
        </span>
      );
    }
    if (syncState === 'offline') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          <CloudOff className="w-3 h-3" />
          {compact ? 'Offline' : 'Chế độ Offline'}
        </span>
      );
    }
    if (syncState === 'error') {
      return (
        <button
          type="button"
          onClick={() => void forceCloudSync()}
          title={syncError || 'Lỗi đồng bộ Cloud — bấm để thử lại'}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/60 cursor-pointer"
        >
          <CloudOff className="w-3 h-3" />
          {compact ? 'Thử lại' : 'Lỗi đồng bộ · Thử lại'}
        </button>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
        <Cloud className="w-3 h-3" />
        {compact ? 'Local' : 'Lưu cục bộ'}
      </span>
    );
  };

  const bgPreset = settings.bg_preset || 'hmu-clean';
  const bgImageUrl = settings.bg_image_url || '';
  const bgOpacity = Math.min(96, Math.max(60, Number(settings.bg_opacity ?? 88)));
  const avatarUrl = settings.avatar_url || '';

  return (
    <div className="relative min-h-screen flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Per-User Custom Background / Wallpaper Layer (GPU fixed, never slows scroll) */}
      {bgPreset === 'warm-paper' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 bg-[#fbf8f1] dark:bg-[#14120f]"
        />
      )}
      {bgPreset === 'soft-blue' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-br from-[#eef4fc] via-[#f7faff] to-[#fdf4f4] dark:from-[#071124] dark:via-[#0b1730] dark:to-[#131426]"
        />
      )}
      {bgPreset === 'academic-grid' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-70 dark:opacity-35"
          style={{
            backgroundImage:
              theme === 'dark'
                ? 'radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px)'
                : 'radial-gradient(rgba(15,61,130,0.14) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
      )}
      {bgPreset === 'custom-image' && bgImageUrl && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-[1.01]"
            style={{ backgroundImage: `url(${bgImageUrl})` }}
          />
          <div
            className="absolute inset-0 transition-opacity"
            style={{
              backgroundColor: theme === 'dark' ? '#09101f' : '#f7f9fc',
              opacity: bgOpacity / 100,
            }}
          />
        </div>
      )}

      {/* Desktop Sidebar Rail (Hidden in Zen Focus Mode!) */}
      {!zenMode && (
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-[#10192d]/95 backdrop-blur-md z-30">
          {/* Signature 3px HMU Royal Blue -> Crimson Red Heritage Strip */}
          <div className="h-[3px] w-full hmu-heritage-bar shrink-0" />

          {/* Brand */}
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800/90">
            <Link href="/" prefetch={true} className="flex items-center gap-3 group">
              <HmuCrestMark className="w-9 h-9 shadow-xs group-hover:scale-[1.03] transition-transform" />
              <div className="min-w-0">
                <div className="font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100 truncate">
                  HMU Residency Prep
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                  <span>Y Hà Nội · BSNT</span>
                  <span className="px-1.5 py-0.2 rounded bg-rose-50 dark:bg-rose-950/70 text-[#b91c1c] dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/70 font-mono text-[10px] font-bold uppercase">
                    {isAdmin ? 'ADMIN' : plan}
                  </span>
                </div>
              </div>
            </Link>
          </div>

          {/* Countdown & Progress Mini Strip */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 bg-[#f8fafd] dark:bg-slate-950/40 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Ngày thi BSNT</span>
              <span className="font-mono font-bold text-[#b91c1c] dark:text-rose-400 tabular-nums">
                {countdown.isPast ? 'Đã đến ngày thi' : `Còn ${countdown.days} ngày`}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Hoàn thành</span>
              <span className="font-mono font-semibold text-[#0f3d82] dark:text-teal-300 tabular-nums">
                {completedCount}/321 bài
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-200/90 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0f3d82] to-[#b91c1c] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(2, (completedCount / 321) * 100))}%` }}
              />
            </div>
          </div>

          {/* Quick Global Search Trigger (Ctrl+K) */}
          <div className="px-3 pt-3">
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 hover:border-[#0f3d82] text-xs text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Tìm nhanh 321 bài...</span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[10px] text-slate-500">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto" aria-label="Điều hướng chính">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  scroll={item.href !== '/'}
                  className={cn(
                    'relative flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
                    active
                      ? 'bg-[#f0f5ff] dark:bg-teal-950/60 text-[#0f3d82] dark:text-teal-200 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  )}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[#b91c1c]"
                    />
                  )}
                  <span className="flex items-center gap-3">
                    <Icon
                      className={cn(
                        'w-4 h-4 shrink-0 transition-colors',
                        active ? 'text-[#0f3d82] dark:text-teal-300' : 'text-slate-400 dark:text-slate-500'
                      )}
                    />
                    {item.label}
                  </span>
                  {item.href === '/review' && dueCount > 0 && (
                    <span className="px-2 py-0.5 text-[11px] font-mono font-bold rounded-full bg-[#b91c1c] text-white tabular-nums">
                      {dueCount}
                    </span>
                  )}
                </Link>
              );
            })}

            <Link
              href="/pricing"
              prefetch={true}
              className={cn(
                'relative flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
                isActive('/pricing')
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-[#991b1b] dark:text-rose-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
              )}
            >
              {isActive('/pricing') && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[#b91c1c]"
                />
              )}
              <span className="flex items-center gap-3">
                <Crown className="w-4 h-4 shrink-0 text-[#b91c1c] dark:text-rose-400" />
                Bảng giá &amp; Gói VIP
              </span>
            </Link>

            {/* Admin Links */}
            {isAdmin && (
              <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Quản trị hệ thống
                </div>
                <Link
                  href="/admin"
                  prefetch={true}
                  className={cn(
                    'relative flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                    isActive('/admin')
                      ? 'bg-[#f0f5ff] dark:bg-teal-950/60 text-[#0f3d82] dark:text-teal-200 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                  )}
                >
                  {isActive('/admin') && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[#b91c1c]"
                    />
                  )}
                  <span className="flex items-center gap-3">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-[#0f3d82] dark:text-teal-400" />
                    Admin Dashboard
                  </span>
                </Link>
                <Link
                  href="/import"
                  prefetch={true}
                  className={cn(
                    'relative flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                    isActive('/import')
                      ? 'bg-[#f0f5ff] dark:bg-teal-950/60 text-[#0f3d82] dark:text-teal-200 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                  )}
                >
                  {isActive('/import') && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[#b91c1c]"
                    />
                  )}
                  <span className="flex items-center gap-3">
                    <FileUp className="w-4 h-4 shrink-0 text-slate-400" />
                    Import &amp; Báo lỗi
                  </span>
                  {openReportCount > 0 && (
                    <span className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded-full bg-rose-100 dark:bg-rose-950 text-[#b91c1c] dark:text-rose-300">
                      {openReportCount}
                    </span>
                  )}
                </Link>
              </div>
            )}

            {!isPro && (
              <div className="pt-3">
                <Link
                  href="/pricing"
                  className="block w-full rounded-xl border border-rose-200/90 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 p-3 text-left space-y-1 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#991b1b] dark:text-rose-300">
                    <Crown className="w-3.5 h-3.5 text-[#b91c1c]" />
                    Nâng cấp Plus / Pro / Ultra
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    Mở đủ 321 bài, NotebookLM đa nguồn &amp; QR tự động.
                  </p>
                </Link>
              </div>
            )}
          </nav>

          {/* Bottom Controls */}
          <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
            {/* Compact User Profile & Avatar Strip */}
            <Link
              href="/settings#guide-personalization"
              className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors group"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={settings.display_name || 'Avatar'}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-[#0f3d82]/25 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0f3d82] to-[#b91c1c] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {(settings.display_name || user?.email || 'H').trim().charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {settings.display_name || user?.email?.split('@')[0] || 'BSNT Ứng viên'}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {settings.school_cohort || 'Đổi ảnh đại diện & nền'}
                </div>
              </div>
            </Link>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => openAiTutor()}
                className="flex items-center justify-center gap-1 px-2 py-2 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-[11px] font-semibold transition-colors cursor-pointer shadow-2xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI
              </button>
              <button
                type="button"
                onClick={() => setLabValuesOpen(true)}
                className="flex items-center justify-center gap-1 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:border-[#0f3d82] text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <FlaskConical className="w-3.5 h-3.5 text-[#0f3d82] dark:text-teal-300" />
                XN
              </button>
              <button
                id="btn-open-guide"
                type="button"
                onClick={() => setGuideOpen(true)}
                className="flex items-center justify-center gap-1 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:border-[#b91c1c] text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#b91c1c] dark:text-rose-400" />
                HD
              </button>
            </div>

            <div className="flex items-center justify-between px-1 pt-0.5 gap-2">
              {renderSyncPill(false)}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Chuyển đổi giao diện Sáng/Tối"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Mobile Top Header (Hidden in Zen Mode!) */}
      {!zenMode && (
        <header className="lg:hidden sticky top-0 z-30 pt-safe border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-[#10192d]/95 backdrop-blur-md will-change-transform">
          <div className="h-[3px] w-full hmu-heritage-bar" />
          <div className="h-13 px-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Link href="/" prefetch={true} className="flex items-center gap-2 shrink-0">
                <div className="relative">
                  <HmuCrestMark className="w-8 h-8 shadow-2xs" />
                  <span
                    title={
                      syncState === 'synced' && user
                        ? 'Đã đồng bộ Cloud'
                        : syncState === 'syncing'
                          ? 'Đang đồng bộ Cloud...'
                          : syncState === 'error'
                            ? 'Lỗi đồng bộ Cloud'
                            : 'Chế độ cục bộ'
                    }
                    className={cn(
                      'absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#10192d]',
                      syncState === 'synced' && user
                        ? 'bg-emerald-500'
                        : syncState === 'syncing'
                          ? 'bg-amber-500 animate-pulse'
                          : syncState === 'error'
                            ? 'bg-rose-500'
                            : 'bg-slate-400'
                    )}
                  />
                </div>
                <div className="leading-tight">
                  <div className="font-bold text-[13.5px] tracking-tight leading-none whitespace-nowrap text-slate-900 dark:text-slate-100">
                    HMU Prep
                  </div>
                  <div className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums flex items-center gap-1 whitespace-nowrap">
                    <span>{completedCount}/321</span>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="font-semibold text-[#b91c1c] dark:text-rose-400">
                      {countdown.isPast ? 'Thi' : `${countdown.days}d`}
                    </span>
                  </div>
                </div>
              </Link>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setGlobalSearchOpen(true)}
                aria-label="Tìm kiếm toàn cục"
                title="Tìm xuyên 321 bài (Ctrl+K)"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Search className="w-[17px] h-[17px]" />
              </button>
              <button
                type="button"
                onClick={() => setLabValuesOpen(true)}
                aria-label="Tra cứu Trị số Xét nghiệm"
                title="Trị số Xét nghiệm chuẩn"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#0f3d82] dark:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <FlaskConical className="w-[17px] h-[17px]" />
              </button>
              <button
                type="button"
                onClick={() => openAiTutor()}
                aria-label="Mở AI Tutor"
                className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-bold tracking-tight cursor-pointer shadow-2xs"
              >
                AI Tutor
              </button>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                aria-label="Hướng dẫn sử dụng App"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-[#b91c1c] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <HelpCircle className="w-[17px] h-[17px]" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Chuyển đổi Dark Mode"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-[17px] h-[17px]" /> : <Moon className="w-[17px] h-[17px]" />}
              </button>
              <Link
                href="/settings"
                aria-label="Cài đặt & Tài khoản"
                className="shrink-0"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Avatar"
                    className="w-7 h-7 rounded-full object-cover ring-2 ring-[#0f3d82]/25"
                  />
                ) : (
                  <span className="w-8 h-8 flex items-center justify-center rounded-full text-slate-600 dark:text-slate-300">
                    <Settings className="w-[17px] h-[17px]" />
                  </span>
                )}
              </Link>
            </div>
          </div>
        </header>
      )}

      {/* Main Content Area */}
      <main
        className={cn(
          'relative z-10 flex-1 min-w-0 flex flex-col',
          zenMode ? 'lg:pl-0 pb-16' : 'lg:pl-64 pb-36 lg:pb-20'
        )}
      >
        <div
          className={cn(
            'flex-1 w-full mx-auto',
            zenMode ? 'max-w-none px-3 sm:px-6 py-3' : 'max-w-[1380px] px-3.5 sm:px-6 lg:px-8 py-5 sm:py-6'
          )}
        >
          {children}
        </div>

        {/* Clean Compliance & Legal Footer (Hidden in Zen Mode) */}
        {!zenMode && (
          <footer className="mt-10 border-t border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-8 py-5 text-xs text-slate-500 dark:text-slate-400">
            <div className="max-w-[1380px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-gradient-to-r from-[#0f3d82] to-[#b91c1c]" />
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">HMU Residency Prep v3.0</strong> · Nền tảng ôn thi học thuật Bác sĩ Nội trú &amp; CCHN Quốc gia.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <Link href="/legal?tab=terms" className="hover:text-[#0f3d82] dark:hover:text-teal-300 transition-colors">
                  Điều khoản &amp; Chống chia sẻ
                </Link>
                <Link href="/legal?tab=copyright" className="hover:text-[#0f3d82] dark:hover:text-teal-300 transition-colors">
                  Bản quyền nội dung
                </Link>
                <Link href="/legal?tab=disclaimer" className="hover:text-[#0f3d82] dark:hover:text-teal-300 transition-colors">
                  Miễn trừ trách nhiệm Y khoa
                </Link>
                <Link href="/pricing" className="hover:text-[#b91c1c] dark:hover:text-rose-400 font-medium transition-colors">
                  Bảng giá VIP
                </Link>
              </div>
            </div>
          </footer>
        )}
      </main>

      {/* Slim Non-Overlapping Quick-Scroll Capsule (↑ Đầu trang / ↓ Cuối trang)
          Centered away from right-edge MCQ elimination buttons & Exam 90p button; auto-hides when any input is focused */}
      {(quickScroll.canTop || quickScroll.canBottom) &&
        !bulkSelectActive &&
        !inputFocused &&
        !globalSearchOpen &&
        !labValuesOpen &&
        !upgradeModalOpen &&
        !updateAvailable && (
          <div
            aria-label="Cuộn nhanh trang"
            className={cn(
              'fixed inset-x-0 z-30 flex justify-center pointer-events-none transition-all duration-200',
              !zenMode && 'lg:pl-64',
              !zenMode && !bottomNavHidden
                ? 'bottom-[calc(4.1rem+env(safe-area-inset-bottom))] lg:bottom-3.5'
                : 'bottom-[max(0.65rem,env(safe-area-inset-bottom))] lg:bottom-3.5'
            )}
          >
            <div className="pointer-events-auto inline-flex items-center h-7 rounded-full border border-slate-200/90 dark:border-slate-700/90 bg-white/92 dark:bg-[#10192d]/92 backdrop-blur-md shadow-md px-1">
              {quickScroll.canTop && (
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="inline-flex items-center gap-1 h-5.5 px-2.5 rounded-full text-[11px] font-semibold text-[#0f3d82] dark:text-[#93c5fd] hover:bg-[#f0f5ff] dark:hover:bg-slate-800/80 cursor-pointer whitespace-nowrap"
                >
                  <ArrowUp className="w-3 h-3 shrink-0" />
                  <span>Đầu trang</span>
                </button>
              )}
              {quickScroll.canTop && quickScroll.canBottom && (
                <span aria-hidden="true" className="w-px h-3.5 bg-slate-200 dark:bg-slate-700 mx-0.5" />
              )}
              {quickScroll.canBottom && (
                <button
                  type="button"
                  onClick={() =>
                    window.scrollTo({
                      top: document.documentElement.scrollHeight,
                      behavior: 'smooth',
                    })
                  }
                  className="inline-flex items-center gap-1 h-5.5 px-2.5 rounded-full text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0f3d82] dark:hover:text-[#93c5fd] hover:bg-[#f0f5ff] dark:hover:bg-slate-800/80 cursor-pointer whitespace-nowrap"
                >
                  <ArrowDown className="w-3 h-3 shrink-0" />
                  <span>Cuối trang</span>
                </button>
              )}
            </div>
          </div>
        )}

      {/* Mobile Bottom Navigation Bar (5 clean tabs; auto-hides smoothly when reading down inside a lesson!) */}
      {!zenMode && (
        <nav
          aria-label="Điều hướng di động"
          className={cn(
            'lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-[#10192d]/95 backdrop-blur-md pb-safe will-change-transform transition-transform duration-200',
            bottomNavHidden ? 'translate-y-full' : 'translate-y-0'
          )}
        >
          <div className="grid grid-cols-5 h-15">
            {PRIMARY_NAV_ITEMS.filter((i) => i.href !== '/settings').map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  scroll={item.href !== '/'}
                  className={cn(
                    'relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                    active
                      ? 'text-[#0f3d82] dark:text-teal-300 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  )}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-b-full bg-gradient-to-r from-[#0f3d82] to-[#b91c1c]"
                    />
                  )}
                  <div className="relative">
                    <Icon className="w-5 h-5" />
                    {item.href === '/review' && dueCount > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-[#b91c1c] text-white text-[9px] font-mono font-bold">
                        {dueCount > 99 ? '99+' : dueCount}
                      </span>
                    )}
                  </div>
                  <span className="leading-none">{item.shortLabel}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {/* 2-Device Limit Enforcement Modal */}
      {deviceLimitBlocked && user && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  Vượt giới hạn tối đa 2 thiết bị
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Tài khoản <strong>{user.email}</strong> đã đăng ký 2 thiết bị. Vui lòng gỡ 1 thiết bị cũ để tiếp tục (giới hạn 1 lần đổi thiết bị / 30 ngày).
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {devices.map((d) => (
                <div
                  key={d.device_id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Smartphone className="w-4 h-4 text-slate-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {d.device_name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Hoạt động: {new Date(d.last_seen_at).toLocaleDateString('vi-VN')}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await removeDevice(d.device_id);
                      if (res.error) showToast(res.error, 'error');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Gỡ
                  </button>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void signOut()}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-intrusive PWA New Update Pill */}
      {updateAvailable && (
        <div className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-[60]">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-bold shadow-xl border border-white/20 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Đã có bản cập nhật mới — Bấm để làm mới
          </button>
        </div>
      )}

      {/* Global Drawers & Modals */}
      <LegalConsentGate />
      <GlobalSearchModal open={globalSearchOpen} onClose={() => setGlobalSearchOpen(false)} />
      <AiTutorDrawer />
      <LabValuesModal open={labValuesOpen} onClose={() => setLabValuesOpen(false)} />
      <UpgradeProModal open={upgradeModalOpen} onClose={() => setUpgradeModalOpen(false)} />
      <InteractiveGuideModal />
      <ToastStack />
    </div>
  );
}
