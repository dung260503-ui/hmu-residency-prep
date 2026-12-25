'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Brain,
  Camera,
  CheckCircle2,
  Cloud,
  CloudOff,
  Crown,
  Eye,
  EyeOff,
  FileUp,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { getSupabaseClient } from '@/lib/supabase';
import { compressImageToDataUrl } from '@/lib/imageCompress';
import { buildSafeApiHeaders, safeClinicalPost } from '@/lib/clinicalFetch';
import {
  DEFAULT_QUIZ_MODEL,
  QUIZ_MODEL_OPTIONS,
  isValidCustomTextGeminiModel,
  modelSupportsGoogleSearchGrounding,
  type DiscoveredGeminiModelInfo,
} from '@/lib/geminiModels';
import { cn } from '@/lib/utils';
import type { SubscriptionPlan, UserSettings } from '@/types';

export default function SettingsPage() {
  const {
    supabaseConfigured,
    hydrated,
    authLoading: sessionLoading,
    user,
    syncState,
    syncError,
    lastSyncedAt,
    cloudQuestionCount,
    clearSecondaryLocalCache,
    getLocalStorageUsageMb,
    questions,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    unsyncedCount,
    signOut,
    forceCloudSync,
    exportFullBackup,
    exportFullBackupWithCloud,
    geminiApiKey,
    setGeminiApiKey,
    settings,
    updateSettings,
    addAiFeedbackRule,
    removeAiFeedbackRule,
    isAdmin,
    plan,
    aiQuotaLimit,
    aiQuotaUsed,
    devices,
    removeDevice,
    questionReports,
    theme,
    toggleTheme,
    showToast,
  } = useApp();

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreedLegal, setAgreedLegal] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Change password state
  const [newPassword, setNewPassword] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  // Gemini key & dynamic model picker state
  const [keyDraft, setKeyDraft] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [discoveredModels, setDiscoveredModels] = useState<DiscoveredGeminiModelInfo[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [customModelDraft, setCustomModelDraft] = useState('');
  const [signOutModalOpen, setSignOutModalOpen] = useState(false);
  const [localStorageMb, setLocalStorageMb] = useState<number>(0);

  const DISCOVERED_MODELS_STORAGE_KEY = 'hmu_discovered_gemini_models_v1';

  useEffect(() => {
    setKeyDraft(geminiApiKey);
  }, [geminiApiKey]);

  useEffect(() => {
    if (!hydrated) return;
    setLocalStorageMb(getLocalStorageUsageMb());
  }, [hydrated, lastSyncedAt, unsyncedCount, getLocalStorageUsageMb]);

  useEffect(() => {
    try {
      const cached = localStorage.getItem(DISCOVERED_MODELS_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as DiscoveredGeminiModelInfo[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setDiscoveredModels(parsed);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    setCustomModelDraft(settings.gemini_model || DEFAULT_QUIZ_MODEL);
  }, [settings.gemini_model]);

  const openReportCount = questionReports.filter((r) => r.status === 'open').length;
  const autoSyncOn = settings.auto_sync_enabled !== false;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === 'signup' && !agreedLegal) {
      setAuthFeedback({
        type: 'error',
        text: 'Vui lòng tick đồng ý Điều khoản chống chia sẻ, Bản quyền & Miễn trừ trách nhiệm Y khoa trước khi đăng ký.',
      });
      return;
    }
    setAuthLoading(true);
    setAuthFeedback(null);
    if (authMode === 'login') {
      const res = await signInWithEmail(email, password);
      if (res.error) setAuthFeedback({ type: 'error', text: res.error });
      else showToast('Đăng nhập Supabase thành công! Đang đồng bộ Cloud-First...', 'success');
    } else {
      const res = await signUpWithEmail(email, password);
      if (res.error) setAuthFeedback({ type: 'error', text: res.error });
      else setAuthFeedback({ type: 'success', text: res.message || 'Đăng ký thành công!' });
    }
    setAuthLoading(false);
  };

  const handleChangePassword = async () => {
    if (newPassword.trim().length < 6) {
      showToast('Mật khẩu mới phải có ít nhất 6 ký tự.', 'error');
      return;
    }
    const client = getSupabaseClient();
    if (!client || !user) return;
    setChangingPwd(true);
    const { error } = await client.auth.updateUser({ password: newPassword.trim() });
    setChangingPwd(false);
    if (error) {
      showToast(error.message, 'error');
    } else {
      setNewPassword('');
      showToast('Đã đổi mật khẩu tài khoản Supabase thành công!', 'success');
    }
  };

  const handleSaveGeminiKey = () => {
    setGeminiApiKey(keyDraft);
    showToast(keyDraft.trim() ? 'Đã lưu GEMINI_API_KEY cá nhân bảo mật trên thiết bị.' : 'Đã xóa GEMINI_API_KEY cá nhân.', 'success');
  };

  const handleLoadGeminiModels = async () => {
    const k = (keyDraft.trim() || geminiApiKey).replace(/[^\x20-\x7E]/g, '').trim();
    if (!k && !isAdmin) {
      showToast('Hãy nhập và lưu GEMINI_API_KEY trước khi tải danh sách model khả dụng.', 'error');
      return;
    }
    if (k && k !== geminiApiKey) {
      setGeminiApiKey(k);
    }
    setLoadingModels(true);
    try {
      const safeHeaders = await buildSafeApiHeaders(k);
      const res = await fetch('/api/ai/models?refresh=1', {
        method: 'GET',
        headers: safeHeaders,
      });
      const data = (await res.json().catch(() => ({}))) as {
        models?: DiscoveredGeminiModelInfo[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Không thể tải danh sách model (HTTP ${res.status}).`);
      }
      const list = Array.isArray(data.models) ? data.models : [];
      if (list.length === 0) {
        showToast('Không tìm thấy model sinh văn bản/JSON nào khả dụng cho API Key này.', 'info');
        return;
      }
      setDiscoveredModels(list);
      try {
        localStorage.setItem(DISCOVERED_MODELS_STORAGE_KEY, JSON.stringify(list));
      } catch {}

      const currentModel = (settings.gemini_model || '').trim();
      const hasCurrent = list.some((m) => m.id === currentModel);
      if (!hasCurrent && list[0]?.id) {
        await updateSettings({ gemini_model: list[0].id });
      }
      showToast(`Đã tải ${list.length} model sinh văn bản/JSON khả dụng từ Google Gemini API!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải danh sách model Gemini.', 'error');
    } finally {
      setLoadingModels(false);
    }
  };

  const handleApplyCustomModel = async () => {
    const cleaned = customModelDraft.trim().replace(/^models\//i, '');
    if (!cleaned) {
      showToast('Vui lòng nhập tên model (VD: gemini-3.8-flash).', 'error');
      return;
    }
    if (!isValidCustomTextGeminiModel(cleaned)) {
      showToast(
        'Tên model không hợp lệ hoặc thuộc nhóm model cũ đã ngừng/không hỗ trợ sinh văn bản & JSON.',
        'error'
      );
      return;
    }
    await updateSettings({ gemini_model: cleaned });
    setCustomModelDraft(cleaned);
    showToast(`Đã áp dụng model "${cleaned}" cho Tab 2/3, Lâm sàng & AI Tutor!`, 'success');
  };

  const handleTestGeminiKey = async () => {
    const k = (keyDraft.trim() || geminiApiKey).replace(/[^\x20-\x7E]/g, '').trim();
    if (!k) {
      showToast('Hãy nhập GEMINI_API_KEY trước khi kiểm tra.', 'error');
      return;
    }
    setTestingKey(true);
    try {
      await safeClinicalPost(
        '/api/ai/tutor',
        {
          messages: [{ role: 'user', content: 'Trả lời đúng 1 câu: Kết nối Gemini API thành công.' }],
          model: settings.gemini_model,
        },
        k
      );
      setGeminiApiKey(k);
      showToast('Kết nối Gemini API thành công!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi kiểm tra Gemini API.', 'error');
    } finally {
      setTestingKey(false);
    }
  };

  const mergedModelOptions = React.useMemo(() => {
    const map = new Map<string, { value: string; label: string }>();
    if (discoveredModels.length > 0) {
      for (const m of discoveredModels) {
        map.set(m.id, {
          value: m.id,
          label:
            m.displayName && m.displayName !== m.id
              ? `${m.id} — ${m.displayName}`
              : m.id,
        });
      }
    }
    for (const opt of QUIZ_MODEL_OPTIONS) {
      if (!map.has(opt.value)) {
        map.set(opt.value, { value: opt.value, label: opt.label });
      }
    }
    const active = (settings.gemini_model || DEFAULT_QUIZ_MODEL).trim();
    if (active && !map.has(active)) {
      map.set(active, { value: active, label: `${active} (Tùy chỉnh)` });
    }
    return Array.from(map.values());
  }, [discoveredModels, settings.gemini_model]);

  return (
    <div className="space-y-6 max-w-4xl pb-12 sm:pb-10">
      <div>
        <p className="text-xs font-mono font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-1">
          Tài khoản · Đồng bộ Cloud · Cấu hình AI · Thiết bị &amp; Gói VIP
        </p>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
          Tài Khoản &amp; Cài Đặt Hệ Thống
        </h1>
      </div>

      {/* 1. SUPABASE CLOUD SYNC & AUTO-SYNC TOGGLE */}
      <section
        id="guide-cloud-sync"
        className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 shadow-2xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950 flex items-center justify-center text-teal-600 dark:text-teal-400 shrink-0">
              {user && autoSyncOn ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                Đồng bộ Cloud giữa các thiết bị
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Mọi thao tác tạo/sửa/xóa đều ghi thẳng lên Supabase ngay lập tức khi đăng nhập. Công tắc bên phải bật/tắt tự động kéo nền giữa các thiết bị.
              </p>
            </div>
          </div>

          {/* Background Auto-Sync Toggle Switch */}
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Tự động kéo nền
            </span>
            <button
              id="toggle-auto-sync"
              type="button"
              role="switch"
              aria-checked={autoSyncOn}
              onClick={() => {
                const next = !autoSyncOn;
                void updateSettings({ auto_sync_enabled: next });
                showToast(
                  next
                    ? 'Đã BẬT tự động kéo nền & đang đồng bộ với Cloud!'
                    : 'Đã tắt tự động kéo nền (thao tác tạo/sửa/xóa vẫn ghi thẳng lên Cloud).',
                  'info'
                );
              }}
              className={cn(
                'relative w-11 h-6 rounded-full transition-colors cursor-pointer',
                autoSyncOn ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform',
                  autoSyncOn && 'translate-x-5'
                )}
              />
            </button>
          </label>
        </div>

        {/* Warning Banner when background auto-sync is OFF */}
        {user && !autoSyncOn && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <span>
              <strong>Lưu ý:</strong> Tự động kéo nền đang tắt — máy này sẽ không tự nhận thay đổi từ thiết bị khác cho tới khi bạn bấm Đồng bộ.
            </span>
            <button
              type="button"
              onClick={() => {
                void updateSettings({ auto_sync_enabled: true });
                showToast('Đã bật lại đồng bộ tự động & đang đồng bộ ngay!', 'success');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0F3D82] text-white font-semibold cursor-pointer shrink-0"
            >
              Bật lại đồng bộ
            </button>
          </div>
        )}

        {/* Always-visible diagnostics strip: Cloud / Local / Pending / Storage MB + Vercel Build SHA */}
        {(() => {
          const nearQuota = localStorageMb > 3.5;
          const buildSha = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || 'local';
          return (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span>
                  Cloud: <strong className="text-slate-900 dark:text-slate-100">{cloudQuestionCount !== null ? `${cloudQuestionCount} câu` : '—'}</strong>
                </span>
                <span>·</span>
                <span>
                  Máy: <strong className="text-slate-900 dark:text-slate-100">{questions.length} câu</strong>
                </span>
                <span>·</span>
                <span>
                  Chờ đẩy:{' '}
                  <strong className={unsyncedCount > 0 ? 'text-[#b91c1c] dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
                    {unsyncedCount}
                  </strong>
                </span>
                <span>·</span>
                <span className={nearQuota ? 'text-[#b91c1c] dark:text-amber-400 font-bold' : ''}>
                  Cache cài đặt (localStorage): ~{localStorageMb.toFixed(2)} MB / 5 MB
                </span>
                <span>·</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  Dữ liệu chính: IndexedDB
                </span>
              </div>
              <div className="flex items-center gap-2">
                {nearQuota && unsyncedCount === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = clearSecondaryLocalCache();
                      setLocalStorageMb(getLocalStorageUsageMb());
                      showToast(res.message, res.ok ? 'success' : 'error');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-sans text-[11px] font-semibold cursor-pointer"
                  >
                    Dọn cache thừa
                  </button>
                )}
                <span className="px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                  Build: {buildSha}
                </span>
              </div>
            </div>
          );
        })()}

        {!supabaseConfigured ? (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200">
            Chưa phát hiện biến môi trường Supabase. Ứng dụng đang chạy an toàn ở chế độ lưu cục bộ.
          </div>
        ) : sessionLoading ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <Loader2 className="w-4 h-4 animate-spin text-[#0F3D82] dark:text-sky-400" />
            <span>Đang khôi phục phiên đăng nhập...</span>
          </div>
        ) : user ? (
          <div className="space-y-4">
            <div
              className={cn(
                'rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3',
                syncState === 'error'
                  ? 'border-rose-200 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/25'
                  : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30'
              )}
            >
              <div className="space-y-1 flex-1 min-w-[220px]">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Đang đăng nhập: <span className="font-mono">{user.email}</span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  Trạng thái:{' '}
                  <strong>
                    {syncState === 'syncing'
                      ? 'Đang đồng bộ...'
                      : syncState === 'synced'
                        ? lastSyncedAt
                          ? `Đã đồng bộ lúc ${new Date(lastSyncedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
                          : 'Đã đồng bộ'
                        : syncState === 'error'
                          ? 'Lỗi đồng bộ'
                          : syncState === 'offline'
                            ? 'Tắt tự động kéo nền'
                            : 'Lưu cục bộ'}
                  </strong>
                </div>
                {syncError && (
                  <div className="mt-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-3 py-2.5 text-xs text-rose-800 dark:text-rose-200 space-y-2">
                    <div>
                      <strong>Lỗi đồng bộ Cloud:</strong> <span className="font-mono break-all">{syncError}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void forceCloudSync()}
                        className="px-2.5 py-1 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white font-semibold cursor-pointer"
                      >
                        Thử lưu lại lên Cloud
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const payload = await exportFullBackupWithCloud();
                          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `hmu-prep-backup-${new Date().toISOString().slice(0, 10)}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          showToast(`Đã tải Backup JSON (${payload.questions.length} câu hỏi)!`, 'success');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0F3D82] hover:bg-[#0b2f66] text-white font-semibold cursor-pointer"
                      >
                        Tải file Backup JSON ngay
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await forceCloudSync();
                    setLocalStorageMb(getLocalStorageUsageMb());
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer',
                    syncState === 'error'
                      ? 'border-rose-300 dark:border-rose-700 bg-[#b91c1c] text-white hover:bg-[#991b1b]'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                  )}
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', syncState === 'syncing' && 'animate-spin')} />
                  {syncState === 'error' ? 'Thử lại' : 'Đồng bộ ngay'}
                </button>
                <button
                  type="button"
                  onClick={() => setSignOutModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Đăng xuất
                </button>
              </div>
            </div>

            {signOutModalOpen && (
              <div
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
                onClick={() => setSignOutModalOpen(false)}
              >
                <div
                  className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-3.5 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Chọn kiểu đăng xuất
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Hệ thống sẽ cố đẩy thay đổi lên Cloud trước khi thoát.
                    </p>
                  </div>

                  {unsyncedCount > 0 && (
                    <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-2 text-xs text-amber-900 dark:text-amber-200">
                      <p>
                        <strong>Cảnh báo:</strong> Hiện còn <strong>{unsyncedCount}</strong> mục/câu hỏi chưa đồng bộ lên Cloud. Hãy xuất bản sao lưu JSON trước nếu định đổi tài khoản!
                      </p>
                      <button
                        type="button"
                        onClick={async () => {
                          const payload = await exportFullBackupWithCloud();
                          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `hmu-prep-backup-${new Date().toISOString().slice(0, 10)}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          showToast(`Đã tải xuống file Backup JSON an toàn (${payload.questions.length} câu hỏi)!`, 'success');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F3D82] text-white text-xs font-semibold cursor-pointer"
                      >
                        Xuất Backup JSON ngay
                      </button>
                    </div>
                  )}

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setSignOutModalOpen(false);
                        await signOut({ wipeLocalData: false });
                      }}
                      className="w-full text-left rounded-xl border border-[#0F3D82]/30 bg-[#f0f5ff] dark:bg-blue-950/40 px-3.5 py-2.5 cursor-pointer hover:bg-[#e5eeff] dark:hover:bg-blue-950/60"
                    >
                      <div className="text-xs font-bold text-[#0F3D82] dark:text-sky-300">
                        Đăng nhập lại (làm mới phiên · Khuyên dùng)
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                        Giữ nguyên toàn bộ câu hỏi và bài soạn trên máy, không bao giờ mất dữ liệu.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          unsyncedCount > 0 &&
                          !window.confirm(
                            `Còn ${unsyncedCount} mục chưa lên Cloud. Nếu máy không flush được, dữ liệu sẽ vẫn được giữ lại. Bạn vẫn muốn chuyển tài khoản?`
                          )
                        ) {
                          return;
                        }
                        setSignOutModalOpen(false);
                        await signOut({ wipeLocalData: true });
                      }}
                      className="w-full text-left rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/30 px-3.5 py-2.5 cursor-pointer hover:bg-rose-100/70 dark:hover:bg-rose-950/50"
                    >
                      <div className="text-xs font-bold text-[#b91c1c] dark:text-rose-300">
                        Xóa dữ liệu máy để đổi tài khoản khác
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                        Xóa sạch cache cục bộ sau khi đã đồng bộ xong để đăng nhập Gmail khác.
                      </div>
                    </button>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSignOutModalOpen(false)}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Inline Change Password */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="relative flex-1 min-w-[200px]">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <button
                type="button"
                disabled={changingPwd || newPassword.length < 6}
                onClick={handleChangePassword}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-45 text-xs font-semibold cursor-pointer"
              >
                {changingPwd ? 'Đang đổi...' : 'Đổi mật khẩu'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer',
                  authMode === 'login'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                )}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer',
                  authMode === 'signup'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                )}
              >
                Tạo tài khoản mới
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email của bạn..."
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu (tối thiểu 6 ký tự)..."
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>

              {authMode === 'signup' && (
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    id="chk-agree-legal"
                    type="checkbox"
                    checked={agreedLegal}
                    onChange={(e) => setAgreedLegal(e.target.checked)}
                    className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span>
                    Tôi đã đọc và đồng ý với{' '}
                    <Link href="/legal?tab=terms" className="text-teal-700 dark:text-teal-400 underline font-semibold">
                      Điều khoản chống chia sẻ (tối đa 2 thiết bị)
                    </Link>
                    ,{' '}
                    <Link href="/legal?tab=copyright" className="text-teal-700 dark:text-teal-400 underline font-semibold">
                      Chính sách bản quyền
                    </Link>{' '}
                    và{' '}
                    <Link href="/legal?tab=disclaimer" className="text-teal-700 dark:text-teal-400 underline font-semibold">
                      Miễn trừ trách nhiệm Y khoa
                    </Link>
                    .
                  </span>
                </label>
              )}

              {authFeedback && (
                <div
                  className={cn(
                    'rounded-xl px-3.5 py-2.5 text-xs font-medium',
                    authFeedback.type === 'error'
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                      : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  )}
                >
                  {authFeedback.text}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={authLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {authLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {authMode === 'login' ? 'Đăng nhập & Đồng bộ Cloud' : 'Đăng ký tài khoản'}
                </button>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Tiếp tục bằng Google
                </button>
              </div>
            </form>
          </div>
        )}
      </section>


      {/* 3. SAAS PLAN, QUOTA AI & 2-DEVICE SECURITY */}
      <section
        id="guide-security-devices"
        className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 shadow-2xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/70 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  Gói dịch vụ, Quota AI &amp; Quản lý 2 Thiết bị
                </h2>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 uppercase">
                  {isAdmin ? 'ADMIN · ULTRA UNLIMITED' : `GÓI ${plan}`}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Lượt AI tháng này:{' '}
                <strong className="font-mono">
                  {isAdmin ? 'Không giới hạn' : `${aiQuotaUsed} / ${aiQuotaLimit} lượt`}
                </strong>{' '}
                · Thiết bị đăng ký: <strong className="font-mono">{devices.length} / 2</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-2xs"
            >
              <Crown className="w-3.5 h-3.5" />
              Bảng giá 4 gói &amp; VietQR
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin Dashboard
                {openReportCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-mono font-bold">
                    {openReportCount}
                  </span>
                )}
              </Link>
            )}
          </div>
        </div>

        {/* Registered Devices */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex flex-wrap items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-[#0f3d82] dark:text-teal-300" />
            {isAdmin ? (
              <span>
                Thiết bị đã đăng nhập ({devices.length} · <strong className="text-[#0f3d82] dark:text-teal-300">Admin: Không giới hạn thiết bị &amp; chụp màn hình tự do</strong>)
              </span>
            ) : (
              <span>
                Thiết bị đã đăng ký ({devices.length}/2 · Đổi tối đa 1 lần / 30 ngày · Chống chụp màn hình)
              </span>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {devices.map((d) => (
              <div
                key={d.device_id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {d.device_name} {d.is_current && <span className="text-[#0f3d82] dark:text-teal-300">(Hiện tại)</span>}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">
                    {new Date(d.last_seen_at).toLocaleString('vi-VN')}
                  </div>
                </div>
                {!d.is_current && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await removeDevice(d.device_id);
                      if (res.error) showToast(res.error, 'error');
                    }}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Owner Preview Switcher (5 Modes) */}
        {isAdmin && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <UserCheck className="w-4 h-4 text-[#0f3d82] dark:text-teal-400" />
            Xem thử giao diện các gói dịch vụ (dành cho Chủ app):
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => updateSettings({ role: 'admin', plan: 'ultra' })}
              className={cn(
                'flex-1 min-w-0 px-1 py-1.5 rounded-lg border text-center text-[11px] cursor-pointer',
                settings.role === 'admin'
                  ? 'border-[#0f3d82] bg-[#f0f5ff] dark:bg-teal-950/60 font-bold'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
              )}
            >
              <div>Admin</div>
                          </button>
            {(['free', 'plus', 'pro', 'ultra'] as SubscriptionPlan[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => updateSettings({ role: 'student', plan: p })}
                className={cn(
                  'flex-1 min-w-0 px-1 py-1.5 rounded-lg border text-center text-[11px] cursor-pointer',
                  settings.role === 'student' && settings.plan === p
                    ? 'border-[#b91c1c] bg-rose-50 dark:bg-rose-950/50 font-bold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                )}
              >
                <div className="uppercase">{p}</div>
              </button>
            ))}
          </div>
        </div>
        )}
      </section>

      {/* CẤU HÌNH AI & NÂNG CAO (thu gọn mặc định) */}
      <details id="guide-advanced-ai" className="group rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
        <summary className="cursor-pointer list-none flex items-center justify-between gap-2 p-5 sm:p-6 font-bold text-base text-slate-900 dark:text-slate-100">
          <span className="flex items-center gap-2"><SlidersHorizontal className="w-5 h-5 text-sky-600 dark:text-sky-400" />Cấu hình AI &amp; Nâng cao</span>
          <span className="text-xs font-semibold text-[#0f3d82] dark:text-[#93c5fd] whitespace-nowrap">Mở / Thu gọn</span>
        </summary>
        <div className="px-3 sm:px-4 pb-4">
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 shadow-2xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#f0f5ff] dark:bg-teal-950 flex items-center justify-center text-[#0f3d82] dark:text-teal-400 shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  Cấu hình Gemini API Key &amp; Model AI
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Áp dụng cho tạo câu hỏi Trắc nghiệm &amp; Case lâm sàng (Tab 2/3), Công cụ Lâm sàng và AI Tutor.
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="select-quiz-model"
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1"
                >
                  Model Tab 2/3, Lâm sàng &amp; AI Tutor
                </label>
                <select
                  id="select-quiz-model"
                  value={settings.gemini_model || DEFAULT_QUIZ_MODEL}
                  onChange={(e) => updateSettings({ gemini_model: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-mono"
                >
                  {mergedModelOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadGeminiModels}
                    disabled={loadingModels}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-[#0F3D82] dark:text-sky-300 disabled:opacity-60"
                  >
                    {loadingModels ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    Tải danh sách model từ Gemini API
                  </button>
                  {discoveredModels.length > 0 && (
                    <span className="text-[11px] text-slate-500">{discoveredModels.length} model khả dụng</span>
                  )}
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customModelDraft}
                    onChange={(e) => setCustomModelDraft(e.target.value)}
                    placeholder="Tự nhập tên model (vd: gemini-3.8-flash)"
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCustomModel}
                    className="rounded-xl bg-[#0F3D82] text-white px-3 py-2 text-xs font-semibold"
                  >
                    Áp dụng
                  </button>
                </div>
                <label className="mt-3 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={settings.enable_google_search_grounding !== false}
                    onChange={(e) => updateSettings({ enable_google_search_grounding: e.target.checked })}
                    className="mt-0.5"
                  />
                  <span>
                    Bật Google Search Grounding khi tạo đề (chỉ áp dụng nếu model hỗ trợ
                    {modelSupportsGoogleSearchGrounding(settings.gemini_model || DEFAULT_QUIZ_MODEL)
                      ? ')'
                      : '; model hiện tại không hỗ trợ nên sẽ bỏ qua)'}
                    .
                  </span>
                </label>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                  GEMINI_API_KEY cá nhân (lưu an toàn trong trình duyệt)
                </label>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={keyDraft}
                      onChange={(e) => setKeyDraft(e.target.value)}
                      placeholder="AIzaSy..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-3 pr-9 py-2.5 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveGeminiKey}
                    className="px-3.5 py-2.5 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-semibold cursor-pointer"
                  >
                    Lưu Key
                  </button>
                  <button
                    type="button"
                    disabled={testingKey}
                    onClick={handleTestGeminiKey}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    {testingKey ? '...' : 'Test'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </details>

      {/* 5. PERSONALIZATION STUDIO: AVATAR, CUSTOM WALLPAPER & PROFILE */}
      <section
        id="guide-personalization"
        className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center text-[#b91c1c] dark:text-rose-400 shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                Cá nhân hóa Hồ sơ, Ảnh đại diện &amp; Hình nền Giao diện
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Mỗi tài khoản tự do đổi ảnh đại diện và chọn hình nền / tải ảnh riêng theo sở thích (tự động đồng bộ Cloud theo nick).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:border-[#0f3d82]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#0f3d82]" />}
            {theme === 'dark' ? 'Chuyển sang Light Mode' : 'Chuyển sang Dark Mode'}
          </button>
        </div>

        {/* Avatar Upload Row */}
        <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          {settings.avatar_url ? (
            <img
              src={settings.avatar_url}
              alt="Ảnh đại diện cá nhân"
              className="w-16 h-16 rounded-full object-cover ring-2 ring-[#0f3d82]/30 shadow-xs shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#0f3d82] to-[#b91c1c] text-white font-bold text-xl flex items-center justify-center shadow-xs shrink-0">
              {(settings.display_name || user?.email || 'H').trim().charAt(0).toUpperCase()}
            </div>
          )}

          <div className="flex-1 min-w-[200px] space-y-2">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Ảnh đại diện (Avatar cá nhân)</div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tự động cắt vuông và nén sắc nét để hiển thị mượt trên thanh điều hướng &amp; đồng bộ giữa điện thoại và máy tính.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-semibold cursor-pointer transition-colors">
                <Camera className="w-3.5 h-3.5" />
                Tải ảnh đại diện
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const dataUrl = await compressImageToDataUrl(file, {
                        maxDim: 256,
                        quality: 0.85,
                        squareCrop: true,
                      });
                      await updateSettings({ avatar_url: dataUrl });
                      showToast('Đã cập nhật ảnh đại diện cá nhân!', 'success');
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Không thể xử lý ảnh đại diện.', 'error');
                    }
                  }}
                />
              </label>
              {settings.avatar_url && (
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ avatar_url: '' });
                    showToast('Đã gỡ ảnh đại diện về mặc định.', 'info');
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer"
                >
                  Gỡ ảnh
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Background / Wallpaper Picker */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-[#0f3d82] dark:text-teal-300" />
              Hình nền &amp; Không gian đọc bài
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#0f3d82]/30 bg-[#f0f5ff] dark:bg-teal-950/60 text-[#0f3d82] dark:text-teal-200 text-xs font-semibold cursor-pointer hover:bg-[#e1ecfe] transition-colors">
              <Upload className="w-3.5 h-3.5" />
              Tải ảnh nền riêng từ thiết bị
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const dataUrl = await compressImageToDataUrl(file, {
                      maxDim: 1600,
                      quality: 0.78,
                      squareCrop: false,
                    });
                    await updateSettings({
                      bg_preset: 'custom-image',
                      bg_image_url: dataUrl,
                      bg_opacity: settings.bg_opacity ?? 86,
                    });
                    showToast('Đã áp dụng hình nền cá nhân!', 'success');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Không thể xử lý ảnh nền.', 'error');
                  }
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                {
                  id: 'hmu-clean',
                  label: 'Trắng sứ HMU',
                  desc: 'Chuẩn học thuật',
                  swatch: 'bg-[#f7f9fc] border-slate-200',
                },
                {
                  id: 'warm-paper',
                  label: 'Giấy dịu mắt',
                  desc: 'Đọc đêm êm mắt',
                  swatch: 'bg-[#fbf8f1] border-amber-200',
                },
                {
                  id: 'soft-blue',
                  label: 'Xanh học thuật',
                  desc: 'Phối màu HMU nhẹ',
                  swatch: 'bg-gradient-to-br from-[#eef4fc] to-[#fdf4f4] border-sky-200',
                },
                {
                  id: 'academic-grid',
                  label: 'Lưới tối giản',
                  desc: 'Chấm lưới tối giản',
                  swatch: 'bg-[#f8fafc] border-slate-300',
                },
              ] as Array<{ id: NonNullable<UserSettings['bg_preset']>; label: string; desc: string; swatch: string }>
            ).map((preset) => {
              const active = (settings.bg_preset || 'hmu-clean') === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => updateSettings({ bg_preset: preset.id })}
                  className={cn(
                    'flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer',
                    active
                      ? 'border-[#0f3d82] ring-1 ring-[#0f3d82]/25 bg-[#f0f5ff]/60 dark:bg-teal-950/50'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                  )}
                >
                  <span className={cn('w-7 h-7 rounded-lg border shrink-0', preset.swatch)} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {preset.label}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{preset.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {settings.bg_image_url && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={settings.bg_image_url}
                  alt="Ảnh nền đã tải"
                  className="w-14 h-10 rounded-lg object-cover border border-slate-300 shrink-0"
                />
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Ảnh nền tùy chỉnh · Độ phủ làm rõ chữ: {settings.bg_opacity ?? 88}%
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={96}
                    value={settings.bg_opacity ?? 88}
                    onChange={(e) =>
                      updateSettings({
                        bg_preset: 'custom-image',
                        bg_opacity: Number(e.target.value),
                      })
                    }
                    className="w-44 accent-[#0f3d82] cursor-pointer"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                {settings.bg_preset !== 'custom-image' && (
                  <button
                    type="button"
                    onClick={() => updateSettings({ bg_preset: 'custom-image' })}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0f3d82] text-white text-xs font-semibold cursor-pointer"
                  >
                    Dùng ảnh này
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ bg_preset: 'hmu-clean', bg_image_url: '' });
                    showToast('Đã xóa ảnh nền tùy chỉnh.', 'info');
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 cursor-pointer"
                >
                  Xóa ảnh nền
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Profile Info & Exam Date */}
        <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="text-xs text-slate-500 block mb-1">Tên hiển thị / BXH ẩn danh</label>
            <input
              type="text"
              value={settings.display_name || ''}
              onChange={(e) => updateSettings({ display_name: e.target.value })}
              placeholder="VD: Nguyễn V. A."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">Trường / Khóa</label>
            <input
              type="text"
              value={settings.school_cohort || ''}
              onChange={(e) => updateSettings({ school_cohort: e.target.value })}
              placeholder="VD: ĐH Y Hà Nội · Y6"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">Ngày thi BSNT mục tiêu</label>
            <input
              type="date"
              value={settings.exam_date}
              onChange={(e) => updateSettings({ exam_date: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-xs"
            />
          </div>
        </div>

        {isAdmin && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500">Quản lý nhập hàng loạt Markdown &amp; JSON ngân hàng đề:</span>
            <Link
              href="/import"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-semibold transition-colors"
            >
              <FileUp className="w-3.5 h-3.5" />
              Mở Import Center
            </Link>
          </div>
        )}
      </section>

      {/* PER-USER ISOLATED AI SELF-LEARNING MEMORY */}
      <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0f3d82]/10 dark:bg-[#0f3d82]/40 text-[#0f3d82] dark:text-[#93c5fd] flex items-center justify-center shrink-0">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
              Bộ nhớ Tự học của AI · Cá thể hóa riêng nick này ({(settings.ai_feedback_rules || []).length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mọi góp ý chuẩn về y khoa hoặc cách ra đề đã được AI thẩm định sẽ tự động ghi nhớ vĩnh viễn tại đây để khắc phục tất cả các câu hỏi mới bạn tạo sau này. <strong>Hoàn toàn tách biệt theo từng tài khoản — nick này không ảnh hưởng nick khác.</strong>
            </p>
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const inputEl = form.elements.namedItem('personalAiRule') as HTMLInputElement | null;
            const val = inputEl?.value?.trim() || '';
            if (!val) return;
            await addAiFeedbackRule(val);
            if (inputEl) inputEl.value = '';
            showToast('Đã lưu quy tắc riêng vào Bộ nhớ AI tài khoản của bạn!', 'success');
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            name="personalAiRule"
            type="text"
            placeholder="Dạy AI riêng của bạn (vd: [KỸ THUẬT RA ĐỀ] Ra câu hỏi sâu hơn về chỉ định phẫu thuật & chống chỉ định thuốc)..."
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0f3d82]/30"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-bold cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Lưu quy tắc
          </button>
        </form>

        {(settings.ai_feedback_rules || []).length === 0 ? (
          <p className="text-xs text-slate-500 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4">
            Chưa có quy tắc nào. Khi bạn góp ý câu hỏi bằng nút <strong>Phản biện AI</strong> và được AI thẩm định là chính xác, quy tắc khắc phục sẽ tự động lưu vĩnh viễn vào đây!
          </p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {(settings.ai_feedback_rules || []).map((rule, idx) => (
              <div
                key={`${idx}-${rule.slice(0, 18)}`}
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
    </div>
  );
}
