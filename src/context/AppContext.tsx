'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  AiTutorContext,
  AnkiRating,
  CoreCatalogMeta,
  CoreCatalogSnapshot,
  ExamSession,
  FullBackupPayload,
  GuideHighlightState,
  LeaderboardEntry,
  Lesson,
  LessonChecklist,
  LessonStatus,
  PaymentOrder,
  Question,
  QuestionReport,
  SecurityLogEntry,
  SubscriptionPlan,
  TheoryDocTab,
  UserDevice,
  UserQuestionProgress,
  UserSettings,
} from '@/types';
import { SEED_LESSONS, SEED_LESSONS_META, SEED_QUESTIONS } from '@/data/seed_lessons';
import { BENCHMARK_LECTURES_BY_STT } from '@/data/benchmark_lectures';
import { calculateNextProgress, rateCardAnki } from '@/lib/spacedRepetition';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { idbGet, idbRemove, idbSet } from '@/lib/localCacheDb';
import {
  DEFAULT_GLOBAL_MASTER_PROMPT,
  GLOBAL_MASTER_PROMPT_VERSION,
  PLAN_CONFIGS,
  SEED_LEADERBOARD,
  computeShortHash,
} from '@/lib/saasConfig';
import { generateId } from '@/lib/utils';
import { decodeReportRowFromCloud, encodeReportReasonForCloud } from '@/lib/reportCodec';
import {
  buildCoreCatalogSnapshot,
  extractCoreMeta,
  fetchLatestCoreCatalog,
  publishCoreCatalogToCloud,
  readLocalCoreSnapshot,
} from '@/lib/coreCatalog';

const SEED_QUESTION_ID_SET = new Set(SEED_QUESTIONS.map((q) => q.id));

const STORAGE_KEYS = {
  LESSONS: 'hmu_prep_lessons_v1',
  QUESTIONS: 'hmu_prep_questions_v1',
  PROGRESS: 'hmu_prep_progress_v1',
  EXAMS: 'hmu_prep_exams_v1',
  SETTINGS: 'hmu_prep_settings_v1',
  GEMINI_KEY: 'hmu_prep_gemini_key_v1',
  THEME: 'hmu_prep_theme_v1',
  ACTIVITY: 'hmu_prep_activity_v1',
  REPORTS: 'hmu_prep_reports_v1',
  DEVICE_ID: 'hmu_prep_device_id_v2',
  DEVICES: 'hmu_prep_devices_v2',
  ORDERS: 'hmu_prep_orders_v2',
  SEC_LOGS: 'hmu_prep_seclogs_v2',
  LEADERBOARD: 'hmu_prep_leaderboard_v2',
  LAST_UID: 'hmu_prep_last_uid_v2',
  PENDING_SYNC: 'hmu_prep_pending_sync_v1',
};

import {
  isMainTabDeleted,
  mergeDeletedQuestionMaps,
  mergeTheoryDocsWithTombstones,
} from '@/lib/theoryDocsSync';
import {
  DEFAULT_QUIZ_MODEL,
  DEFAULT_THEORY_MODEL,
  normalizeActiveGeminiModel,
} from '@/lib/geminiModels';

function normalizeGeminiModel(model?: string | null): string {
  return normalizeActiveGeminiModel(model, DEFAULT_QUIZ_MODEL);
}

function normalizeTheoryModel(model?: string | null): string {
  return normalizeActiveGeminiModel(model, DEFAULT_THEORY_MODEL);
}

const DEFAULT_PROMPT_HASH = computeShortHash(DEFAULT_GLOBAL_MASTER_PROMPT);
const LEGACY_V2_PROMPT_PREFIX = 'Biên soạn tài liệu ôn thi Bác sĩ Nội trú Đại học Y Hà Nội (HMU) trình độ học thuật cao';
const LEGACY_SEED_001_PREFIX = '# Xương Khớp Chi Trên (M01.01';

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function todayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function detectDeviceName(): string {
  if (typeof navigator === 'undefined') return 'Trình duyệt Web';
  const ua = navigator.userAgent || '';
  const os = /iPhone/i.test(ua)
    ? 'iPhone'
    : /iPad/i.test(ua)
      ? 'iPad'
      : /Android/i.test(ua)
        ? 'Android'
        : /Mac OS X/i.test(ua)
          ? 'Mac'
          : /Windows/i.test(ua)
            ? 'Windows'
            : 'Linux';
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome|CriOS/i.test(ua)
      ? 'Chrome'
      : /Safari/i.test(ua)
        ? 'Safari'
        : /Firefox/i.test(ua)
          ? 'Firefox'
          : 'Browser';
  return `${os} ${browser}`;
}

function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'dev-ssr';
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
    if (existing) return existing;
    const created = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(STORAGE_KEYS.DEVICE_ID, created);
    return created;
  } catch {
    return `dev-${Date.now().toString(36)}`;
  }
}

const OWNER_ADMIN_EMAILS = new Set(['dung260503@gmail.com']);

function isOwnerEmail(email?: string | null): boolean {
  return Boolean(email && OWNER_ADMIN_EMAILS.has(email.toLowerCase().trim()));
}

const DEFAULT_CHECKLIST: LessonChecklist = {
  theory: false,
  mcq: false,
  tf: false,
  cases: false,
};

const DEFAULT_SETTINGS: UserSettings = {
  exam_date: '2027-08-15',
  daily_goal: 40,
  gemini_model: DEFAULT_QUIZ_MODEL,
  theory_model: DEFAULT_THEORY_MODEL,
  role: 'admin',
  plan: 'ultra',
  global_master_prompt: DEFAULT_GLOBAL_MASTER_PROMPT,
  global_master_prompt_version: GLOBAL_MASTER_PROMPT_VERSION,
  auto_sync_enabled: true,
  study_plan: {
    track: 'bsnt2026',
    daily_lessons: 3,
    auto_pace: true,
  },
  ai_used_this_month: 0,
  ai_quota_month: currentMonthKey(),
  display_name: 'BSNT Ứng viên',
  school_cohort: 'ĐH Y Hà Nội · Y6',
  avatar_url: '',
  bg_preset: 'hmu-clean',
  bg_image_url: '',
  bg_opacity: 88,
  enable_google_search_grounding: true,
};

export type SyncState = 'local' | 'syncing' | 'synced' | 'offline' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'error';
}

// Separate lightweight Toast Context so popping/closing toasts NEVER re-renders 321 catalog rows!
const ToastContext = createContext<ToastItem[]>([]);
export function useToasts() {
  return useContext(ToastContext);
}

interface AppContextValue {
  // Data
  lessons: Lesson[];
  questions: Question[];
  progress: Record<string, UserQuestionProgress>;
  examSessions: ExamSession[];
  settings: UserSettings;
  studyActivity: Record<string, number>;
  questionReports: QuestionReport[];
  hydrated: boolean;

  // SaaS 4-Tier Roles, Quota & Access
  isAdmin: boolean;
  plan: SubscriptionPlan;
  isPro: boolean; // true for plus / pro / ultra / admin (all 321 lessons unlocked)
  canUseNotebookLmSources: boolean;
  aiQuotaLimit: number; // -1 = unlimited
  aiQuotaUsed: number;
  aiQuotaRemaining: number; // Infinity when unlimited
  consumeAiQuota: () => boolean;
  isLessonUnlocked: (stt: string) => boolean;

  // Security, Devices, Orders & Leaderboard
  currentDeviceId: string;
  devices: UserDevice[];
  deviceLimitBlocked: boolean;
  removeDevice: (deviceId: string) => Promise<{ error?: string }>;
  paymentOrders: PaymentOrder[];
  createPaymentOrder: (plan: Exclude<SubscriptionPlan, 'free'>, months: 3 | 6 | 12) => Promise<PaymentOrder>;
  confirmOrderPaidLocally: (orderCode: string) => Promise<void>;
  securityLogs: SecurityLogEntry[];
  logSecurityEvent: (type: SecurityLogEntry['event_type'], detail: string) => void;
  leaderboard: LeaderboardEntry[];
  submitLeaderboardScore: (entry: Omit<LeaderboardEntry, 'id' | 'created_at'>) => Promise<void>;

  // Derived helpers
  lessonMap: Map<string, Lesson>;
  questionCountByLesson: Map<string, { total: number; mcq: number; tf: number; cases: number }>;
  lessonProgressByStt: Map<string, number>;
  hiddenQuestionIdSet: Set<string>;

  // Auth & Cloud Sync 24/7
  supabaseConfigured: boolean;
  authLoading: boolean;
  user: User | null;
  syncState: SyncState;
  syncError: string | null;
  lastSyncedAt: string | null;
  cloudQuestionCount: number | null;
  clearSecondaryLocalCache: () => { ok: boolean; freedMb: number; message: string };
  getLocalStorageUsageMb: () => number;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ error?: string; message?: string }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  unsyncedCount: number;
  signOut: (options?: { wipeLocalData?: boolean }) => Promise<void>;
  forceCloudSync: () => Promise<void>;

  // Lesson actions
  updateLessonPatch: (stt: string, patch: Partial<Lesson>) => Promise<void>;
  updateLessonTheory: (stt: string, theory_markdown: string) => Promise<void>;
  updateLessonNotes: (stt: string, user_notes: string) => Promise<void>;
  updateLessonStatus: (stt: string, status: LessonStatus) => Promise<void>;
  incrementTheoryReadCount: (stt: string) => Promise<void>;
  incrementMcqCompletedCount: (stt: string) => Promise<void>;
  incrementCaseCompletedCount: (stt: string) => Promise<void>;
  toggleLessonUncertain: (stt: string) => Promise<void>;
  toggleLessonChecklist: (stt: string, key: keyof LessonChecklist) => Promise<void>;
  addCustomLesson: (input: {
    title: string;
    moduleCode: string;
    customModuleName?: string;
    customPrompt?: string;
  }) => Promise<Lesson>;
  deleteCustomLesson: (stt: string) => Promise<void>;

  // Question & progress actions
  upsertQuestions: (newQuestions: Question[]) => Promise<{ ok: boolean; savedCount: number; cloudTotal: number | null; error?: string; localSaved: boolean }>;
  deleteQuestion: (questionId: string) => Promise<void>;
  deleteQuestionsBatch: (ids: string[]) => Promise<{ deletedCount: number; syncedToCloud: boolean }>;
  recordAnswer: (questionId: string, lessonStt: string, isCorrect: boolean) => Promise<UserQuestionProgress>;
  rateAnkiCard: (questionId: string, rating: AnkiRating) => Promise<UserQuestionProgress | null>;
  toggleBookmark: (questionId: string, lessonStt: string) => Promise<void>;
  toggleHideQuestion: (questionId: string) => Promise<void>;
  saveExamSession: (session: ExamSession) => Promise<void>;
  submitQuestionReport: (
    questionId: string,
    lessonStt: string,
    reason: string,
    meta?: Partial<QuestionReport>
  ) => Promise<QuestionReport>;
  updateQuestionReport: (reportId: string, patch: Partial<QuestionReport>) => Promise<void>;
  applyReportFix: (
    reportId: string,
    overrideQuestion?: Question | null,
    overrideRule?: string
  ) => Promise<boolean>;
  resolveQuestionReport: (reportId: string) => Promise<void>;
  addAiFeedbackRule: (rule: string) => Promise<void>;
  removeAiFeedbackRule: (index: number) => Promise<void>;
  // Immutable Admin Core Master Catalog
  coreCatalogMeta: CoreCatalogMeta | null;
  publishingCore: boolean;
  publishCoreCatalog: (silent?: boolean) => Promise<{ ok: boolean; error?: string }>;
  isCoreQuestion: (questionId: string) => boolean;

  // Settings & Backup
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  geminiApiKey: string;
  setGeminiApiKey: (key: string) => void;
  exportFullBackup: () => FullBackupPayload;
  exportFullBackupWithCloud: () => Promise<FullBackupPayload>;
  restoreFullBackup: (backup: FullBackupPayload) => Promise<void>;

  // Theme, Zen Mode, Guide & Global Modals
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  zenMode: boolean;
  setZenMode: (open: boolean) => void;
  labValuesOpen: boolean;
  setLabValuesOpen: (open: boolean) => void;
  upgradeModalOpen: boolean;
  setUpgradeModalOpen: (open: boolean) => void;
  guideOpen: boolean;
  setGuideOpen: (open: boolean) => void;
  guideHighlight: GuideHighlightState | null;
  triggerGuideHighlight: (targetId: string, label: string) => void;
  clearGuideHighlight: () => void;

  // AI Tutor Drawer
  tutorOpen: boolean;
  tutorContext: AiTutorContext | null;
  openAiTutor: (ctx?: AiTutorContext) => void;
  closeAiTutor: () => void;

  // Toast
  showToast: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizeLesson(
  raw: Partial<Lesson>,
  meta: { stt: string; lesson_code: string; block_code: string; title: string },
  seedFallback?: Lesson
): Lesson {
  const benchmark = BENCHMARK_LECTURES_BY_STT[meta.stt];
  const rawTheory = typeof raw.theory_markdown === 'string' ? raw.theory_markdown : '';
  const isLegacyShort001 =
    meta.stt === '001' && rawTheory.trim().startsWith(LEGACY_SEED_001_PREFIX);
  const shouldUseBenchmark = Boolean(benchmark) && (!rawTheory.trim() || isLegacyShort001);

  const finalTheory = shouldUseBenchmark
    ? benchmark
    : rawTheory || seedFallback?.theory_markdown || '';

  const finalPromptHash =
    typeof raw.last_generated_prompt_hash === 'string' && raw.last_generated_prompt_hash
      ? raw.last_generated_prompt_hash
      : shouldUseBenchmark
        ? DEFAULT_PROMPT_HASH
        : undefined;

  return {
    stt: meta.stt,
    lesson_code: meta.lesson_code,
    block_code: meta.block_code,
    title: meta.title,
    theory_markdown: finalTheory,
    user_notes: raw.user_notes ?? seedFallback?.user_notes ?? '',
    status: (raw.status as LessonStatus) ?? seedFallback?.status ?? 'not_started',
    sources: Array.isArray(raw.sources) ? raw.sources : [],
    custom_prompt: typeof raw.custom_prompt === 'string' ? raw.custom_prompt : '',
    use_custom_prompt: Boolean(raw.use_custom_prompt),
    theory_docs: Array.isArray(raw.theory_docs) ? raw.theory_docs : [],
    clinical_pearls: typeof raw.clinical_pearls === 'string' ? raw.clinical_pearls : seedFallback?.clinical_pearls ?? '',
    theory_read_count: typeof raw.theory_read_count === 'number' ? raw.theory_read_count : 0,
    mcq_completed_count: typeof raw.mcq_completed_count === 'number' ? raw.mcq_completed_count : 0,
    case_completed_count: typeof raw.case_completed_count === 'number' ? raw.case_completed_count : 0,
    is_uncertain: Boolean(raw.is_uncertain),
    checklist:
      raw.checklist && typeof raw.checklist === 'object'
        ? { ...DEFAULT_CHECKLIST, ...raw.checklist }
        : { ...DEFAULT_CHECKLIST },
    is_custom: Boolean(raw.is_custom) || parseInt(meta.stt, 10) > 321,
    custom_module_name: typeof raw.custom_module_name === 'string' ? raw.custom_module_name : undefined,
    last_generated_prompt_hash: finalPromptHash,
    last_generated_sources_sig:
      typeof raw.last_generated_sources_sig === 'string' ? raw.last_generated_sources_sig : undefined,
    updated_at: raw.updated_at,
  };
}

const SEED_BY_STT = new Map(SEED_LESSONS.map((l) => [l.stt, l]));
const OFFICIAL_STT_SET = new Set(SEED_LESSONS_META.map((m) => m.stt));

function mergeWithSeedLessons(stored: Lesson[] | null | undefined): Lesson[] {
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    return SEED_LESSONS.map((s) => normalizeLesson(s, s, s));
  }
  const byStt = new Map(stored.map((l) => [l.stt, l]));
  const official = SEED_LESSONS_META.map((meta) => {
    const existing = byStt.get(meta.stt);
    const seed = SEED_BY_STT.get(meta.stt);
    return normalizeLesson(existing || seed || {}, meta, seed);
  });

  // Preserve custom user-added lessons (STT 322+)
  const custom = stored
    .filter((l) => !OFFICIAL_STT_SET.has(l.stt) && (l.is_custom || parseInt(l.stt, 10) > 321))
    .sort((a, b) => parseInt(a.stt, 10) - parseInt(b.stt, 10))
    .map((l) =>
      normalizeLesson(
        { ...l, is_custom: true },
        {
          stt: l.stt,
          lesson_code: l.lesson_code || `MC.${l.stt}`,
          block_code: l.block_code || '',
          title: l.title || `Bài tự thêm ${l.stt}`,
        }
      )
    );

  return [...official, ...custom];
}

function isMissingColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return err.code === '42703' || err.code === 'PGRST204' || msg.includes('column') || msg.includes('schema cache');
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

function purgeSecondaryLocalStorageKeys(): void {
  if (typeof window === 'undefined') return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k.startsWith('hmu_prep_backup_') ||
        k === 'hmu_prep_core_catalog_v1' ||
        k === 'hmu_discovered_gemini_models_v1' ||
        k === STORAGE_KEYS.SEC_LOGS
      ) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) localStorage.removeItem(k);
  } catch {
    // ignore
  }
}

function safeSetLocalStorageItem(key: string, value: string, onQuotaError?: () => void): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      // Auto-purge secondary bloat keys and retry ONCE before alarming the user
      purgeSecondaryLocalStorageKeys();
      try {
        localStorage.setItem(key, value);
        return true;
      } catch {
        console.warn(`localStorage quota exceeded while saving ${key} even after cleanup`);
        onQuotaError?.();
      }
    } else {
      console.warn(`localStorage write failed for ${key}:`, err);
    }
    return false;
  }
}

function measureLocalStorageMb(): number {
  if (typeof window === 'undefined') return 0;
  try {
    let totalChars = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k) || '';
      totalChars += k.length + v.length;
    }
    // UTF-16: ~2 bytes per char
    return Number(((totalChars * 2) / (1024 * 1024)).toFixed(2));
  } catch {
    return 0;
  }
}

async function ensureFreshJwt(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  step: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data: sessData } = await client.auth.getSession();
    const sess = sessData.session;
    const nowSec = Math.floor(Date.now() / 1000);
    if (sess?.access_token && (!sess.expires_at || sess.expires_at > nowSec + 30)) {
      return { ok: true };
    }
    const { data: refreshed, error: refErr } = await client.auth.refreshSession();
    if (refreshed.session?.access_token) {
      return { ok: true };
    }
    return {
      ok: false,
      error: `[${step}] ${refErr?.message || 'Phiên JWT chưa sẵn sàng hoặc đã hết hạn — hãy thử lại hoặc đăng nhập lại.'}`,
    };
  } catch (err) {
    return {
      ok: false,
      error: formatSupabaseError(step, err),
    };
  }
}

async function fetchExactCloudQuestionCount(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  userId: string
): Promise<number | null> {
  try {
    const { count, error } = await client
      .from('questions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);
    if (!error && typeof count === 'number') return count;
    return null;
  } catch {
    return null;
  }
}

function formatSupabaseError(step: string, err: unknown): string {
  const e = err as { code?: string; message?: string; details?: string } | null;
  const code = e?.code ? `(${e.code}) ` : '';
  const msg = e?.message || (err instanceof Error ? err.message : 'Lỗi không xác định');
  const detail = e?.details ? ` — ${e.details}` : '';
  return `[${step}] ${code}${msg}${detail}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lessons, setLessons] = useState<Lesson[]>(() =>
    SEED_LESSONS.map((s) => ({ ...normalizeLesson(s, s, s), is_core: true }))
  );
  const [questions, setQuestions] = useState<Question[]>(() =>
    SEED_QUESTIONS.map((q) => ({ ...q, is_core: true }))
  );
  const [progress, setProgress] = useState<Record<string, UserQuestionProgress>>({});
  const [examSessions, setExamSessions] = useState<ExamSession[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [studyActivity, setStudyActivity] = useState<Record<string, number>>({});
  const [questionReports, setQuestionReports] = useState<QuestionReport[]>([]);
  const reportsRef = useRef<QuestionReport[]>(questionReports);
  reportsRef.current = questionReports;
  const [geminiApiKey, setGeminiApiKeyState] = useState<string>('');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [hydrated, setHydrated] = useState(false);

  // Commercial / Security / Core Master Catalog state
  const [currentDeviceId, setCurrentDeviceId] = useState<string>('dev-init');
  const [devices, setDevices] = useState<UserDevice[]>([]);
  const [deviceLimitBlocked, setDeviceLimitBlocked] = useState(false);
  const [paymentOrders, setPaymentOrders] = useState<PaymentOrder[]>([]);
  const [securityLogs, setSecurityLogs] = useState<SecurityLogEntry[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(SEED_LEADERBOARD);
  const [coreCatalogMeta, setCoreCatalogMeta] = useState<CoreCatalogMeta | null>(null);
  const [publishingCore, setPublishingCore] = useState(false);

  // Auth & Sync state
  const [user, setUser] = useState<User | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudQuestionCount, setCloudQuestionCount] = useState<number | null>(null);

  // UI overlays
  const [zenMode, setZenMode] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorContext, setTutorContext] = useState<AiTutorContext | null>(null);
  const [labValuesOpen, setLabValuesOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideHighlight, setGuideHighlight] = useState<GuideHighlightState | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);

  // Live Refs so async Cloud writes NEVER suffer React 19 state-updater batching races!
  const userRef = useRef<User | null>(null);
  const lessonsRef = useRef<Lesson[]>(lessons);
  const questionsRef = useRef<Question[]>(questions);
  const progressRef = useRef<Record<string, UserQuestionProgress>>(progress);
  const settingsRef = useRef<UserSettings>(settings);
  const activityRef = useRef<Record<string, number>>(studyActivity);
  const activeSessionIdRef = useRef<string>('');
  const coreQuestionIdsRef = useRef<Set<string>>(new Set(SEED_QUESTION_ID_SET));
  const isAdminRef = useRef<boolean>(true);
  // Pending sync queues & deduplication refs so offline / backgrounded edits flush reliably
  const pendingLessonSttsRef = useRef<Set<string>>(new Set());
  const pendingQuestionIdsRef = useRef<Set<string>>(new Set());
  const pendingDeletedQIdsRef = useRef<Set<string>>(new Set());
  const pendingProgressIdsRef = useRef<Set<string>>(new Set());
  const pendingSettingsSyncRef = useRef<boolean>(false);
  const pullInFlightRef = useRef<boolean>(false);
  const lastPullMsRef = useRef<number>(0);
  const hydratedRef = useRef<boolean>(false);
  const lastQuotaWarnMsRef = useRef<number>(0);
  const [unsyncedCount, setUnsyncedCount] = useState<number>(0);

  const getPendingCount = useCallback((): number => {
    return (
      pendingLessonSttsRef.current.size +
      pendingQuestionIdsRef.current.size +
      pendingDeletedQIdsRef.current.size +
      pendingProgressIdsRef.current.size +
      (pendingSettingsSyncRef.current ? 1 : 0)
    );
  }, []);

  const showToast = useCallback((message: string, tone: 'success' | 'info' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const warnStorageQuotaExceeded = useCallback(() => {
    const now = Date.now();
    if (now - lastQuotaWarnMsRef.current < 15_000) return;
    lastQuotaWarnMsRef.current = now;
    showToast(
      'Bộ nhớ máy gần đầy, không lưu được trên máy — hãy bấm Xuất Backup JSON.',
      'error'
    );
  }, [showToast]);

  const persistPendingQueues = useCallback(() => {
    const count =
      pendingLessonSttsRef.current.size +
      pendingQuestionIdsRef.current.size +
      pendingDeletedQIdsRef.current.size +
      pendingProgressIdsRef.current.size +
      (pendingSettingsSyncRef.current ? 1 : 0);
    setUnsyncedCount(count);
    safeSetLocalStorageItem(
      STORAGE_KEYS.PENDING_SYNC,
      JSON.stringify({
        lessons: Array.from(pendingLessonSttsRef.current),
        questions: Array.from(pendingQuestionIdsRef.current),
        deletedQuestions: Array.from(pendingDeletedQIdsRef.current),
        progress: Array.from(pendingProgressIdsRef.current),
        settings: pendingSettingsSyncRef.current,
      }),
      warnStorageQuotaExceeded
    );
  }, [warnStorageQuotaExceeded]);

  useEffect(() => { userRef.current = user; }, [user]);
  useEffect(() => { lessonsRef.current = lessons; }, [lessons]);
  useEffect(() => { questionsRef.current = questions; }, [questions]);
  useEffect(() => { progressRef.current = progress; }, [progress]);
  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { activityRef.current = studyActivity; }, [studyActivity]);

  const triggerGuideHighlight = useCallback((targetId: string, label: string) => {
    setGuideHighlight({ targetId, label, expiresAt: Date.now() + 9000 });
    setTimeout(() => {
      const el =
        document.getElementById(targetId) ||
        document.querySelector(`[data-guide-target="${targetId}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 280);
  }, []);

  const clearGuideHighlight = useCallback(() => {
    setGuideHighlight(null);
  }, []);

  useEffect(() => {
    if (!guideHighlight) return;
    const ms = Math.max(500, guideHighlight.expiresAt - Date.now());
    const t = setTimeout(() => setGuideHighlight(null), ms);
    return () => clearTimeout(t);
  }, [guideHighlight]);

  const bumpTodayActivity = useCallback((delta = 1) => {
    const key = todayKey();
    const nextCount = (activityRef.current[key] || 0) + delta;
    const nextMap = { ...activityRef.current, [key]: nextCount };
    activityRef.current = nextMap;
    setStudyActivity(nextMap);

    const client = getSupabaseClient();
    const activeUser = userRef.current;
    if (client && activeUser && settingsRef.current.auto_sync_enabled !== false) {
      client
        .from('study_logs')
        .upsert(
          {
            user_id: activeUser.id,
            study_date: key,
            activity_count: nextCount,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,study_date' }
        )
        .then(() => {});
    }
  }, []);

  const logSecurityEvent = useCallback(
    (event_type: SecurityLogEntry['event_type'], detail: string) => {
      const entry: SecurityLogEntry = {
        id: generateId('sec'),
        user_email: userRef.current?.email || 'local-user',
        event_type,
        detail,
        created_at: new Date().toISOString(),
      };
      setSecurityLogs((prev) => [entry, ...prev].slice(0, 80));

      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (client && activeUser && settingsRef.current.auto_sync_enabled !== false) {
        client
          .from('security_logs')
          .insert({
            id: entry.id,
            user_id: activeUser.id,
            user_email: entry.user_email,
            event_type: entry.event_type,
            detail: entry.detail,
          })
          .then(() => {});
      }
    },
    []
  );

  // 1. Hydrate light keys synchronously from localStorage & heavy keys asynchronously from IndexedDB (with safe migration)
  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      try {
        // --- A. Light keys (sync from localStorage) ---
        const devId = getOrCreateDeviceId();
        setCurrentDeviceId(devId);

        let initialPendingCount = 0;
        try {
          const rawPending = localStorage.getItem(STORAGE_KEYS.PENDING_SYNC);
          if (rawPending) {
            const parsedPending = JSON.parse(rawPending) as {
              lessons?: string[];
              questions?: string[];
              deletedQuestions?: string[];
              progress?: string[];
              settings?: boolean;
            };
            if (Array.isArray(parsedPending.lessons)) {
              pendingLessonSttsRef.current = new Set(parsedPending.lessons);
            }
            if (Array.isArray(parsedPending.questions)) {
              pendingQuestionIdsRef.current = new Set(parsedPending.questions);
            }
            if (Array.isArray(parsedPending.deletedQuestions)) {
              pendingDeletedQIdsRef.current = new Set(parsedPending.deletedQuestions);
            }
            if (Array.isArray(parsedPending.progress)) {
              pendingProgressIdsRef.current = new Set(parsedPending.progress);
            }
            pendingSettingsSyncRef.current = Boolean(parsedPending.settings);
            initialPendingCount =
              pendingLessonSttsRef.current.size +
              pendingQuestionIdsRef.current.size +
              pendingDeletedQIdsRef.current.size +
              pendingProgressIdsRef.current.size +
              (pendingSettingsSyncRef.current ? 1 : 0);
            setUnsyncedCount(initialPendingCount);
          }
        } catch {}

        let hydratedDeletedQMap: Record<string, string> = {};
        try {
          const rawSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
          if (rawSettings) {
            const parsedSettings = JSON.parse(rawSettings);
            if (parsedSettings?.deleted_question_ids && typeof parsedSettings.deleted_question_ids === 'object') {
              hydratedDeletedQMap = parsedSettings.deleted_question_ids as Record<string, string>;
            }
            const curMonth = currentMonthKey();
            const resetQuota = parsedSettings?.ai_quota_month !== curMonth;
            const savedPrompt =
              typeof parsedSettings?.global_master_prompt === 'string'
                ? parsedSettings.global_master_prompt.trim()
                : '';
            const shouldUpgradePrompt =
              !savedPrompt ||
              (parsedSettings?.global_master_prompt_version !== GLOBAL_MASTER_PROMPT_VERSION &&
                savedPrompt.startsWith(LEGACY_V2_PROMPT_PREFIX));

            const normalized: UserSettings = {
              ...DEFAULT_SETTINGS,
              ...parsedSettings,
              gemini_model: normalizeGeminiModel(parsedSettings?.gemini_model),
              theory_model: normalizeTheoryModel(parsedSettings?.theory_model),
              global_master_prompt: shouldUpgradePrompt ? DEFAULT_GLOBAL_MASTER_PROMPT : savedPrompt,
              global_master_prompt_version: GLOBAL_MASTER_PROMPT_VERSION,
              auto_sync_enabled: parsedSettings?.auto_sync_enabled !== false,
              study_plan: {
                ...DEFAULT_SETTINGS.study_plan!,
                ...(parsedSettings?.study_plan || {}),
              },
              ai_quota_month: curMonth,
              ai_used_this_month: resetQuota ? 0 : Number(parsedSettings?.ai_used_this_month || 0),
            };
            settingsRef.current = normalized;
            setSettings(normalized);
          }
        } catch {}

        try {
          const rawReports = localStorage.getItem(STORAGE_KEYS.REPORTS);
          if (rawReports) setQuestionReports(JSON.parse(rawReports));

          const rawDevices = localStorage.getItem(STORAGE_KEYS.DEVICES);
          if (rawDevices) {
            setDevices(JSON.parse(rawDevices));
          } else {
            setDevices([
              {
                device_id: devId,
                device_name: detectDeviceName(),
                last_seen_at: new Date().toISOString(),
                created_at: new Date().toISOString(),
                is_current: true,
              },
            ]);
          }

          const rawOrders = localStorage.getItem(STORAGE_KEYS.ORDERS);
          if (rawOrders) setPaymentOrders(JSON.parse(rawOrders));

          const rawSec = localStorage.getItem(STORAGE_KEYS.SEC_LOGS);
          if (rawSec) setSecurityLogs(JSON.parse(rawSec));

          const rawLb = localStorage.getItem(STORAGE_KEYS.LEADERBOARD);
          if (rawLb) {
            const parsedLb = JSON.parse(rawLb);
            if (Array.isArray(parsedLb) && parsedLb.length > 0) setLeaderboard(parsedLb);
          }

          const rawKey = localStorage.getItem(STORAGE_KEYS.GEMINI_KEY);
          if (rawKey) {
            const cleanKey = rawKey.replace(/[^\x20-\x7E]/g, '').trim();
            setGeminiApiKeyState(cleanKey);
            if (cleanKey !== rawKey) {
              localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, cleanKey);
            }
          }

          const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) as 'light' | 'dark' | null;
          const prefersDark =
            typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
          const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');
          setTheme(initialTheme);
          document.documentElement.classList.toggle('dark', initialTheme === 'dark');
        } catch {}

        // --- B. Heavy keys (async from IndexedDB with safe one-way migration from localStorage) ---
        const loadAndMigrateHeavy = async <T,>(key: string): Promise<T | null> => {
          const fromIdb = await idbGet<T>(key);
          if (fromIdb !== null) {
            // Only remove redundant legacy copy from localStorage when there are no unsynced pending edits
            if (initialPendingCount === 0) {
              try {
                if (localStorage.getItem(key) !== null) localStorage.removeItem(key);
              } catch {}
            }
            return fromIdb;
          }
          let legacyRaw: string | null = null;
          try {
            legacyRaw = localStorage.getItem(key);
          } catch {}
          if (!legacyRaw) return null;
          try {
            const parsed = JSON.parse(legacyRaw) as T;
            const ok = await idbSet(key, parsed);
            if (ok) {
              try {
                localStorage.removeItem(key);
              } catch {}
            }
            return parsed;
          } catch {
            return null;
          }
        };

        const [loadedLessons, loadedQuestions, loadedProgress, loadedExams, loadedActivity] =
          await Promise.all([
            loadAndMigrateHeavy<Lesson[]>(STORAGE_KEYS.LESSONS),
            loadAndMigrateHeavy<Question[]>(STORAGE_KEYS.QUESTIONS),
            loadAndMigrateHeavy<Record<string, UserQuestionProgress>>(STORAGE_KEYS.PROGRESS),
            loadAndMigrateHeavy<ExamSession[]>(STORAGE_KEYS.EXAMS),
            loadAndMigrateHeavy<Record<string, number>>(STORAGE_KEYS.ACTIVITY),
          ]);

        if (cancelled) return;

        if (Array.isArray(loadedLessons) && loadedLessons.length > 0) {
          const merged = mergeWithSeedLessons(loadedLessons);
          lessonsRef.current = merged;
          setLessons(merged);
        }

        if (Array.isArray(loadedQuestions)) {
          const seedById = new Map(SEED_QUESTIONS.map((sq) => [sq.id, sq]));
          const existingIds = new Set<string>();
          const refreshed = loadedQuestions
            .filter((q) => !hydratedDeletedQMap[q.id])
            .map((q) => {
              existingIds.add(q.id);
              return seedById.get(q.id) ?? q;
            });
          const missingSeeds = SEED_QUESTIONS.filter(
            (sq) => !existingIds.has(sq.id) && !hydratedDeletedQMap[sq.id]
          );
          const mergedLocalQ = [...missingSeeds, ...refreshed];
          questionsRef.current = mergedLocalQ;
          setQuestions(mergedLocalQ);
        } else if (Object.keys(hydratedDeletedQMap).length > 0) {
          const filteredSeeds = SEED_QUESTIONS.filter((sq) => !hydratedDeletedQMap[sq.id]);
          questionsRef.current = filteredSeeds;
          setQuestions(filteredSeeds);
        }

        if (loadedProgress && typeof loadedProgress === 'object') {
          progressRef.current = loadedProgress;
          setProgress(loadedProgress);
        }

        if (Array.isArray(loadedExams)) {
          setExamSessions(loadedExams);
        }

        if (loadedActivity && typeof loadedActivity === 'object') {
          activityRef.current = loadedActivity;
          setStudyActivity(loadedActivity);
        }
      } catch {
        // Fall back safely
      } finally {
        if (!cancelled) {
          hydratedRef.current = true;
          setHydrated(true);
        }
      }
    };

    void hydrate();

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then((reg) => reg.update().catch(() => {})).catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced IndexedDB persistence for heavy data & localStorage for light settings
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      if (pullInFlightRef.current) return;
      void idbSet(STORAGE_KEYS.LESSONS, lessons);
    }, 450);
    return () => clearTimeout(t);
  }, [lessons, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      if (pullInFlightRef.current) return;
      void idbSet(STORAGE_KEYS.QUESTIONS, questions);
    }, 350);
    return () => clearTimeout(t);
  }, [questions, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      void idbSet(STORAGE_KEYS.PROGRESS, progress);
    }, 300);
    return () => clearTimeout(t);
  }, [progress, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      void idbSet(STORAGE_KEYS.EXAMS, examSessions);
    }, 350);
    return () => clearTimeout(t);
  }, [examSessions, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      safeSetLocalStorageItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings), warnStorageQuotaExceeded);
    }, 250);
    return () => clearTimeout(t);
  }, [settings, hydrated, warnStorageQuotaExceeded]);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      void idbSet(STORAGE_KEYS.ACTIVITY, studyActivity);
    }, 350);
    return () => clearTimeout(t);
  }, [studyActivity, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(questionReports)); } catch {}
  }, [questionReports, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEYS.DEVICES, JSON.stringify(devices)); } catch {}
  }, [devices, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(paymentOrders)); } catch {}
  }, [paymentOrders, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEYS.SEC_LOGS, JSON.stringify(securityLogs)); } catch {}
  }, [securityLogs, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEYS.LEADERBOARD, JSON.stringify(leaderboard)); } catch {}
  }, [leaderboard, hydrated]);

  // Helper: serialize a Lesson for Supabase upsert (full v2.0 payload + safe v1 fallback)
  const buildLessonCloudRow = (userId: string, l: Lesson, includeV2: boolean) => {
    const base = {
      user_id: userId,
      stt: l.stt,
      lesson_code: l.lesson_code,
      block_code: l.block_code,
      title: l.title,
      theory_markdown: l.theory_markdown,
      user_notes: l.user_notes,
      status: l.status,
      updated_at: l.updated_at || new Date().toISOString(),
    };
    if (!includeV2) return base;
    return {
      ...base,
      sources: l.sources ?? [],
      custom_prompt: l.custom_prompt ?? '',
      use_custom_prompt: Boolean(l.use_custom_prompt),
      theory_docs: l.theory_docs ?? [],
      clinical_pearls: l.clinical_pearls ?? '',
      theory_read_count: l.theory_read_count ?? 0,
      mcq_completed_count: l.mcq_completed_count ?? 0,
      case_completed_count: l.case_completed_count ?? 0,
      is_uncertain: Boolean(l.is_uncertain),
      checklist: l.checklist ?? DEFAULT_CHECKLIST,
    };
  };

  const syncLessonToCloud = useCallback(
    async (updated: Lesson): Promise<{ ok: boolean; error?: string }> => {
      // Immediately persist lessons into IndexedDB & queue pending sync before network attempt
      void idbSet(STORAGE_KEYS.LESSONS, lessonsRef.current);
      pendingLessonSttsRef.current.add(updated.stt);
      persistPendingQueues();

      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (!client || !activeUser) {
        return { ok: false, error: '[upsert:lessons] Chưa đăng nhập tài khoản Cloud.' };
      }

      const jwt = await ensureFreshJwt(client, 'upsert:lessons');
      if (!jwt.ok) {
        setSyncError(jwt.error || '[upsert:lessons] Phiên JWT hết hạn.');
        setSyncState('error');
        return { ok: false, error: jwt.error };
      }

      setSyncState('syncing');
      try {
        let res = await client
          .from('lessons')
          .upsert(buildLessonCloudRow(activeUser.id, updated, true), { onConflict: 'user_id,stt' })
          .select('stt');

        if (res.error && isMissingColumnError(res.error)) {
          res = await client
            .from('lessons')
            .upsert(buildLessonCloudRow(activeUser.id, updated, false), { onConflict: 'user_id,stt' })
            .select('stt');
        }

        if (res.error) {
          const errText = formatSupabaseError('upsert:lessons', res.error);
          console.error('Lesson cloud sync error:', res.error);
          pendingLessonSttsRef.current.add(updated.stt);
          persistPendingQueues();
          setSyncError(errText);
          setSyncState('error');
          return { ok: false, error: errText };
        }
        if (!Array.isArray(res.data) || res.data.length === 0) {
          const errText = '[upsert:lessons] Supabase không xác nhận dòng đã lưu (có thể bị RLS chặn).';
          pendingLessonSttsRef.current.add(updated.stt);
          persistPendingQueues();
          setSyncError(errText);
          setSyncState('error');
          return { ok: false, error: errText };
        }
        pendingLessonSttsRef.current.delete(updated.stt);
        persistPendingQueues();
        setSyncError(null);
        setSyncState('synced');
        setLastSyncedAt(new Date().toISOString());
        return { ok: true };
      } catch (err) {
        const errText = formatSupabaseError('upsert:lessons', err);
        pendingLessonSttsRef.current.add(updated.stt);
        persistPendingQueues();
        setSyncError(errText);
        setSyncState('error');
        return { ok: false, error: errText };
      }
    },
    [persistPendingQueues, warnStorageQuotaExceeded]
  );

  // Register device & single-session ID in Supabase (Admin has UNLIMITED devices & NEVER gets kicked!)
  const registerDeviceAndSession = useCallback(async (activeUser: User) => {
    const client = getSupabaseClient();
    if (!client) return;
    const devId = getOrCreateDeviceId();
    const devName = detectDeviceName();
    const mySessionId = generateId('sess');
    activeSessionIdRef.current = mySessionId;
    const isAdminAccount = isOwnerEmail(activeUser.email);

    try {
      const { data: existingDevices, error: devErr } = await client
        .from('user_devices')
        .select('*')
        .eq('user_id', activeUser.id)
        .order('last_seen_at', { ascending: false });

      if (!devErr && Array.isArray(existingDevices)) {
        const alreadyRegistered = existingDevices.some((d) => d.device_id === devId);
        // Only enforce 2-device limit on non-admin student accounts!
        if (!isAdminAccount && !alreadyRegistered && existingDevices.length >= 2) {
          setDevices(
            existingDevices.map((d) => ({
              device_id: d.device_id,
              device_name: d.device_name,
              last_seen_at: d.last_seen_at,
              created_at: d.created_at,
              is_current: d.device_id === devId,
            }))
          );
          setDeviceLimitBlocked(true);
          logSecurityEvent('DEVICE_LIMIT', `Thiết bị thứ 3 (${devName}) cố đăng nhập vượt giới hạn 2 thiết bị.`);
          return;
        }
        setDeviceLimitBlocked(false);
        await client.from('user_devices').upsert(
          {
            user_id: activeUser.id,
            device_id: devId,
            device_name: devName,
            last_seen_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,device_id' }
        );

        const refreshed = existingDevices.filter((d) => d.device_id !== devId);
        setDevices([
          {
            device_id: devId,
            device_name: devName,
            last_seen_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
            is_current: true,
          },
          ...refreshed.map((d) => ({
            device_id: d.device_id,
            device_name: d.device_name,
            last_seen_at: d.last_seen_at,
            created_at: d.created_at,
            is_current: false,
          })),
        ]);
      }

      // Read server-authoritative subscription plan (NEVER trust client localStorage plan!)
      if (!isAdminAccount) {
        const { data: subRow } = await client
          .from('user_subscriptions')
          .select('plan, expires_at, ai_used_this_month')
          .eq('user_id', activeUser.id)
          .maybeSingle();

        const serverPlanRaw = (subRow?.plan as SubscriptionPlan | undefined) || 'free';
        const isExpired = subRow?.expires_at
          ? new Date(subRow.expires_at).getTime() < Date.now()
          : false;
        const authoritativePlan: SubscriptionPlan = isExpired ? 'free' : serverPlanRaw;

        if (settingsRef.current.plan !== authoritativePlan) {
          const synced = {
            ...settingsRef.current,
            plan: authoritativePlan,
            role: 'student' as const,
            ai_used_this_month:
              typeof subRow?.ai_used_this_month === 'number'
                ? subRow.ai_used_this_month
                : settingsRef.current.ai_used_this_month,
          };
          settingsRef.current = synced;
          setSettings(synced);
        }

        // Update only active_session_id (protected by DB trigger so students can never alter plan)
        if (subRow) {
          await client
            .from('user_subscriptions')
            .update({
              active_session_id: mySessionId,
              updated_at: new Date().toISOString(),
            })
            .eq('user_id', activeUser.id);
        } else {
          await client.from('user_subscriptions').insert({
            user_id: activeUser.id,
            email: activeUser.email || '',
            plan: 'free',
            ai_quota_monthly: 0,
            active_session_id: mySessionId,
            updated_at: new Date().toISOString(),
          });
        }
      }
    } catch {
      // Optional v2.0 tables may not exist yet before SQL migration is run
    }
  }, [logSecurityEvent]);

  // 2. Zero-Loss Smart Merge (Admin) & Immutable Core Master Inheritance + Strict Isolation (Students)
  const pullOrSeedCloudData = useCallback(
    async (activeUser: User, options?: { force?: boolean }) => {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Chưa cấu hình Supabase.' };
      if (!options?.force && settingsRef.current.auto_sync_enabled === false) {
        setSyncState('offline');
        return { ok: true };
      }
      if (!hydratedRef.current) {
        return { ok: false, error: 'Đang nạp dữ liệu trên máy, vui lòng thử lại sau giây lát.' };
      }
      if (pullInFlightRef.current) return { ok: true };
      pullInFlightRef.current = true;
      lastPullMsRef.current = Date.now();
      setSyncState('syncing');
      setSyncError(null);

      const isOwnerAccount = isOwnerEmail(activeUser.email);
      let prevUid = '';
      try {
        prevUid = localStorage.getItem(STORAGE_KEYS.LAST_UID) || '';
        localStorage.setItem(STORAGE_KEYS.LAST_UID, activeUser.id);
      } catch {}
      const switchedAccount = Boolean(prevUid && prevUid !== activeUser.id);

      // STRICT ACCOUNT ISOLATION: Switching Gmail on the same device NEVER leaks User A's state into User B!
      if (switchedAccount) {
        const freshLessons = SEED_LESSONS.map((s) => ({
          ...normalizeLesson(s, s, s),
          is_core: true,
          core_locked: !isOwnerAccount,
        }));
        const freshQuestions = SEED_QUESTIONS.map((q) => ({ ...q, is_core: true }));
        const freshSettings: UserSettings = {
          ...DEFAULT_SETTINGS,
          role: isOwnerAccount ? 'admin' : 'student',
          plan: isOwnerAccount ? 'ultra' : 'free',
          ai_feedback_rules: [],
        };
        lessonsRef.current = freshLessons;
        questionsRef.current = freshQuestions;
        progressRef.current = {};
        activityRef.current = {};
        settingsRef.current = freshSettings;
        reportsRef.current = [];
        setLessons(freshLessons);
        setQuestions(freshQuestions);
        setProgress({});
        setExamSessions([]);
        setStudyActivity({});
        setQuestionReports([]);
        setSettings(freshSettings);
      }

      let currentSyncStep = 'pull:session';
      let pushBackError: string | null = null;
      try {
        // Ensure a valid authenticated JWT is attached before querying RLS-protected tables (avoid anon 42501)
        const jwt = await ensureFreshJwt(client, 'pull:session');
        if (!jwt.ok) {
          const msg = jwt.error || '[pull:session] Phiên JWT chưa sẵn sàng hoặc đã hết hạn.';
          setSyncState('error');
          setSyncError(msg);
          return { ok: false, error: msg };
        }

        currentSyncStep = 'pull:lessons';
        const fetchAllPaged = async (table: 'questions' | 'user_question_progress', orderCol: string) => {
          const allRows: Record<string, unknown>[] = [];
          const PAGE_SIZE = 1000;
          let from = 0;
          while (true) {
            const { data, error } = await client
              .from(table)
              .select('*')
              .eq('user_id', activeUser.id)
              .order(orderCol, { ascending: true })
              .range(from, from + PAGE_SIZE - 1);
            if (error) return { data: null as Record<string, unknown>[] | null, error };
            const batch = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
            allRows.push(...batch);
            if (batch.length < PAGE_SIZE) break;
            from += PAGE_SIZE;
          }
          return { data: allRows, error: null };
        };

        const [
          lessonsRes,
          questionsRes,
          progressRes,
          examsRes,
          settingsRes,
          logsRes,
          ordersRes,
          lbRes,
          reportsRes,
          coreCatalog,
        ] = await Promise.all([
          client.from('lessons').select('*').eq('user_id', activeUser.id).order('stt', { ascending: true }),
          fetchAllPaged('questions', 'id'),
          fetchAllPaged('user_question_progress', 'question_id'),
          client
            .from('exam_sessions')
            .select('*')
            .eq('user_id', activeUser.id)
            .order('completed_at', { ascending: false }),
          client.from('user_settings').select('*').eq('user_id', activeUser.id).maybeSingle(),
          client.from('study_logs').select('*').eq('user_id', activeUser.id),
          client
            .from('payment_orders')
            .select('*')
            .eq('user_id', activeUser.id)
            .order('created_at', { ascending: false }),
          client
            .from('mock_exam_leaderboard')
            .select('*')
            .order('score_percent', { ascending: false })
            .limit(20),
          client
            .from('question_reports')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(200),
          fetchLatestCoreCatalog(client),
        ]);

        if (lessonsRes.error) {
          throw Object.assign(new Error(lessonsRes.error.message), lessonsRes.error, { _step: 'select:lessons' });
        }
        if (questionsRes.error) {
          throw Object.assign(new Error(questionsRes.error.message), questionsRes.error, { _step: 'select:questions' });
        }
        if (Array.isArray(questionsRes.data)) {
          setCloudQuestionCount(questionsRes.data.length);
        }

        if (coreCatalog) {
          setCoreCatalogMeta(extractCoreMeta(coreCatalog));
          const nextCoreQIds = new Set<string>(SEED_QUESTION_ID_SET);
          for (const cq of coreCatalog.questions) nextCoreQIds.add(cq.id);
          coreQuestionIdsRef.current = nextCoreQIds;
        } else {
          const cached = readLocalCoreSnapshot();
          if (cached) {
            setCoreCatalogMeta(extractCoreMeta(cached));
            const nextCoreQIds = new Set<string>(SEED_QUESTION_ID_SET);
            for (const cq of cached.questions) nextCoreQIds.add(cq.id);
            coreQuestionIdsRef.current = nextCoreQIds;
          }
        }

        const activeCoreSnapshot: CoreCatalogSnapshot | null = coreCatalog || readLocalCoreSnapshot();
        const coreLessonByStt = new Map((activeCoreSnapshot?.lessons || []).map((cl) => [cl.stt, cl]));

        const buildCoreQuestionsForStudent = (): Question[] => {
          const map = new Map<string, Question>();
          for (const sq of SEED_QUESTIONS) map.set(sq.id, { ...sq, is_core: true });
          for (const cq of activeCoreSnapshot?.questions || []) {
            map.set(cq.id, { ...cq, is_core: true });
          }
          return Array.from(map.values());
        };

        const buildFreshStudentLessonsFromCore = (): Lesson[] => {
          const base = SEED_LESSONS.map((s) => {
            const coreEntry = coreLessonByStt.get(s.stt);
            const norm = normalizeLesson(
              {
                stt: s.stt,
                lesson_code: coreEntry?.lesson_code || s.lesson_code,
                block_code: coreEntry?.block_code || s.block_code,
                title: coreEntry?.title || s.title,
                theory_markdown: coreEntry?.theory_markdown || s.theory_markdown || '',
                clinical_pearls: coreEntry?.clinical_pearls || '',
                user_notes: '',
                status: 'not_started',
                checklist: { ...DEFAULT_CHECKLIST },
                theory_read_count: 0,
                mcq_completed_count: 0,
                case_completed_count: 0,
                is_uncertain: false,
                sources: [],
                theory_docs: [],
              },
              s,
              s
            );
            return { ...norm, is_core: true, core_locked: true };
          });
          // Also include Admin's custom core lessons (STT 322+)
          for (const cl of activeCoreSnapshot?.lessons || []) {
            if (!OFFICIAL_STT_SET.has(cl.stt)) {
              base.push({
                ...normalizeLesson(
                  {
                    stt: cl.stt,
                    lesson_code: cl.lesson_code,
                    block_code: cl.block_code || '',
                    title: cl.title,
                    theory_markdown: cl.theory_markdown || '',
                    clinical_pearls: cl.clinical_pearls || '',
                    is_custom: true,
                    custom_module_name: cl.custom_module_name,
                    user_notes: '',
                    status: 'not_started',
                    checklist: { ...DEFAULT_CHECKLIST },
                  },
                  { stt: cl.stt, lesson_code: cl.lesson_code, block_code: cl.block_code || '', title: cl.title }
                ),
                is_core: true,
                core_locked: true,
              });
            }
          }
          return base;
        };

        let resolvedLessonsForAdminAutoPublish: Lesson[] = lessonsRef.current;
        let resolvedQuestionsForAdminAutoPublish: Question[] = questionsRef.current;

        if (!lessonsRes.data || lessonsRes.data.length === 0) {
          // Brand new Cloud account:
          // - Student account -> strictly seeded from Admin's Core Master Catalog (0% progress, isolated world!)
          // - Owner Admin account -> seeded from local drafts if same device, else seed
          const toSeed: Lesson[] = !isOwnerAccount
            ? buildFreshStudentLessonsFromCore()
            : switchedAccount
              ? SEED_LESSONS.map((s) => ({ ...normalizeLesson(s, s, s), is_core: true }))
              : lessonsRef.current;

          lessonsRef.current = toSeed;
          setLessons(toSeed);
          resolvedLessonsForAdminAutoPublish = toSeed;

          let useV2Columns = true;
          for (let i = 0; i < toSeed.length; i += 80) {
            const chunk = toSeed.slice(i, i + 80);
            let seedRes = await client
              .from('lessons')
              .upsert(
                chunk.map((l) => buildLessonCloudRow(activeUser.id, l, useV2Columns)),
                { onConflict: 'user_id,stt' }
              );
            if (seedRes.error && useV2Columns && isMissingColumnError(seedRes.error)) {
              useV2Columns = false;
              seedRes = await client
                .from('lessons')
                .upsert(
                  chunk.map((l) => buildLessonCloudRow(activeUser.id, l, false)),
                  { onConflict: 'user_id,stt' }
                );
            }
            if (seedRes.error) throw Object.assign(new Error(seedRes.error.message), seedRes.error, { _step: 'seed:lessons' });
          }

          const seedQuestionsToUpload: Question[] = !isOwnerAccount
            ? buildCoreQuestionsForStudent()
            : switchedAccount
              ? SEED_QUESTIONS.map((q) => ({ ...q, is_core: true }))
              : questionsRef.current.length > 0
                ? questionsRef.current
                : SEED_QUESTIONS.map((q) => ({ ...q, is_core: true }));

          questionsRef.current = seedQuestionsToUpload;
          setQuestions(seedQuestionsToUpload);
          resolvedQuestionsForAdminAutoPublish = seedQuestionsToUpload;

          if (seedQuestionsToUpload.length > 0) {
            for (let i = 0; i < seedQuestionsToUpload.length; i += 100) {
              const qChunk = seedQuestionsToUpload.slice(i, i + 100);
              await client.from('questions').upsert(
                qChunk.map((q) => ({
                  user_id: activeUser.id,
                  id: q.id,
                  lesson_stt: q.lesson_stt,
                  type: q.type,
                  stem: q.stem,
                  payload: q.payload,
                  source_citation: q.reference || q.source_citation || '',
                  difficulty: q.difficulty || 'medium',
                })),
                { onConflict: 'user_id,id' }
              );
            }
          }

          const initialSettings: UserSettings = {
            ...DEFAULT_SETTINGS,
            ...(isOwnerAccount && !switchedAccount ? settingsRef.current : {}),
            role: isOwnerAccount ? 'admin' : 'student',
            plan: isOwnerAccount ? 'ultra' : 'free',
            ai_feedback_rules: isOwnerAccount && !switchedAccount ? settingsRef.current.ai_feedback_rules || [] : [],
          };
          settingsRef.current = initialSettings;
          setSettings(initialSettings);

          await client.from('user_settings').upsert(
            {
              user_id: activeUser.id,
              exam_date: initialSettings.exam_date,
              daily_goal: initialSettings.daily_goal,
              gemini_model: initialSettings.gemini_model,
            },
            { onConflict: 'user_id' }
          );
        } else {
          // Existing Cloud account:
          const localByStt = switchedAccount
            ? new Map<string, Lesson>()
            : new Map(lessonsRef.current.map((l) => [l.stt, l]));
          const lessonsToPushBack: Lesson[] = [];

          const cloudLessons: Lesson[] = lessonsRes.data.map((row) => {
            const local = localByStt.get(row.stt);
            const coreEntry = coreLessonByStt.get(row.stt);
            const cloudTheory = String(row.theory_markdown || '');
            const localTheory = local?.theory_markdown || '';
            const cloudTs = row.updated_at ? new Date(row.updated_at).getTime() : 0;
            const localTs = local?.updated_at ? new Date(local.updated_at).getTime() : 0;

            const isCoreLessonRow = OFFICIAL_STT_SET.has(row.stt) || Boolean(coreEntry);

            // Merge theory_docs per-tab using updated_at & tombstones (works equally for all tabs including 'main')
            const mergedTheoryDocs = switchedAccount
              ? Array.isArray(row.theory_docs)
                ? row.theory_docs
                : []
              : mergeTheoryDocsWithTombstones(local?.theory_docs, row.theory_docs);
            const mainWasDeleted = isMainTabDeleted(mergedTheoryDocs);

            // Preserve newer local edits on the same account so old cloud state never overwrites fresh edits
            const localIsNewer = !switchedAccount && Boolean(local) && localTs > cloudTs + 1000;
            const keepLocalContent =
              localIsNewer ||
              (isOwnerAccount &&
                !switchedAccount &&
                Boolean(local) &&
                localTheory.trim().length > 0 &&
                !cloudTheory.trim());

            const fallbackCoreTheory =
              !mainWasDeleted && !cloudTheory.trim() && !localTheory.trim() && coreEntry?.theory_markdown?.trim()
                ? coreEntry.theory_markdown
                : '';

            const authoritativeTheory = mainWasDeleted
              ? ''
              : keepLocalContent
                ? localTheory
                : cloudTheory || fallbackCoreTheory;

            const authoritativePearls =
              !isOwnerAccount && isCoreLessonRow && coreEntry?.clinical_pearls?.trim()
                ? coreEntry.clinical_pearls
                : row.clinical_pearls || local?.clinical_pearls || '';

            const mergedDocsDifferFromCloud =
              !switchedAccount &&
              JSON.stringify(mergedTheoryDocs) !== JSON.stringify(Array.isArray(row.theory_docs) ? row.theory_docs : []);

            const merged = normalizeLesson(
              {
                stt: row.stt,
                lesson_code: (!isOwnerAccount && coreEntry?.lesson_code) || row.lesson_code,
                block_code: row.block_code,
                title: (!isOwnerAccount && coreEntry?.title) || row.title,
                theory_markdown: authoritativeTheory,
                user_notes:
                  (keepLocalContent ? local?.user_notes : row.user_notes) || local?.user_notes || '',
                status: (keepLocalContent ? local?.status : (row.status as LessonStatus)) || 'not_started',
                sources:
                  Array.isArray(row.sources) && row.sources.length > 0
                    ? row.sources
                    : local?.sources || [],
                custom_prompt: row.custom_prompt || local?.custom_prompt || '',
                use_custom_prompt:
                  typeof row.use_custom_prompt === 'boolean'
                    ? row.use_custom_prompt
                    : Boolean(local?.use_custom_prompt),
                theory_docs: mergedTheoryDocs,
                clinical_pearls: authoritativePearls,
                theory_read_count: Math.max(Number(row.theory_read_count || 0), local?.theory_read_count || 0),
                mcq_completed_count: Math.max(Number(row.mcq_completed_count || 0), local?.mcq_completed_count || 0),
                case_completed_count: Math.max(Number(row.case_completed_count || 0), local?.case_completed_count || 0),
                is_uncertain:
                  typeof row.is_uncertain === 'boolean' ? row.is_uncertain : Boolean(local?.is_uncertain),
                checklist: row.checklist || local?.checklist || DEFAULT_CHECKLIST,
                last_generated_prompt_hash: local?.last_generated_prompt_hash,
                last_generated_sources_sig: local?.last_generated_sources_sig,
                updated_at: keepLocalContent ? local?.updated_at : row.updated_at,
              },
              {
                stt: row.stt,
                lesson_code: row.lesson_code,
                block_code: row.block_code,
                title: row.title,
              },
              SEED_BY_STT.get(row.stt)
            );

            const tagged: Lesson = {
              ...merged,
              is_core: isCoreLessonRow,
              core_locked: !isOwnerAccount && isCoreLessonRow,
            };

            if (keepLocalContent || mergedDocsDifferFromCloud) {
              lessonsToPushBack.push(tagged);
            }
            return tagged;
          });

          // For Students: inject any newly added Admin custom core lessons (STT 322+) they don't have yet
          const existingSttSet = new Set(cloudLessons.map((l) => l.stt));
          if (!isOwnerAccount && activeCoreSnapshot) {
            for (const cl of activeCoreSnapshot.lessons) {
              if (!existingSttSet.has(cl.stt)) {
                cloudLessons.push({
                  ...normalizeLesson(
                    {
                      stt: cl.stt,
                      lesson_code: cl.lesson_code,
                      block_code: cl.block_code || '',
                      title: cl.title,
                      theory_markdown: cl.theory_markdown || '',
                      clinical_pearls: cl.clinical_pearls || '',
                      is_custom: !OFFICIAL_STT_SET.has(cl.stt),
                      custom_module_name: cl.custom_module_name,
                      user_notes: '',
                      status: 'not_started',
                      checklist: { ...DEFAULT_CHECKLIST },
                    },
                    { stt: cl.stt, lesson_code: cl.lesson_code, block_code: cl.block_code || '', title: cl.title }
                  ),
                  is_core: true,
                  core_locked: true,
                });
                existingSttSet.add(cl.stt);
              }
            }
          }

          // Restore per-UID safety backup if user re-logged into the same account
          let uidBackupLessons: Lesson[] = [];
          let uidBackupQuestions: Question[] = [];
          try {
            const rawUidBackup = localStorage.getItem(`hmu_prep_backup_${activeUser.id}`);
            if (rawUidBackup) {
              const parsedB = JSON.parse(rawUidBackup) as { lessons?: Lesson[]; questions?: Question[] };
              if (Array.isArray(parsedB.lessons)) uidBackupLessons = parsedB.lessons;
              if (Array.isArray(parsedB.questions)) uidBackupQuestions = parsedB.questions;
            }
          } catch {}

          // Preserve ANY locally edited lesson (both custom AND edited SEED_LESSONS) not yet on Cloud
          if (!switchedAccount) {
            const localCandidates = [...lessonsRef.current, ...uidBackupLessons];
            for (const localL of localCandidates) {
              if (existingSttSet.has(localL.stt)) continue;
              const hasLocalEdits =
                Boolean(localL.is_custom) ||
                Boolean(localL.theory_markdown?.trim()) ||
                (Array.isArray(localL.theory_docs) && localL.theory_docs.length > 0) ||
                Boolean(localL.user_notes?.trim()) ||
                localL.status !== 'not_started';
              if (hasLocalEdits) {
                cloudLessons.push(localL);
                lessonsToPushBack.push(localL);
                existingSttSet.add(localL.stt);
              }
            }
          }

          const mergedCloudLessons = mergeWithSeedLessons(cloudLessons).map((l) => {
            const isCoreL = OFFICIAL_STT_SET.has(l.stt) || coreLessonByStt.has(l.stt);
            return {
              ...l,
              is_core: isCoreL,
              core_locked: !isOwnerAccount && isCoreL,
            };
          });
          lessonsRef.current = mergedCloudLessons;
          setLessons(mergedCloudLessons);
          resolvedLessonsForAdminAutoPublish = mergedCloudLessons;

          if (lessonsToPushBack.length > 0) {
            for (const l of lessonsToPushBack) {
              const lRes = await syncLessonToCloud(l);
              if (!lRes.ok && lRes.error && !pushBackError) {
                pushBackError = lRes.error;
              }
            }
          }

          // Resolve merged deleted_question_ids tombstones BEFORE merging questions so deleted questions never resurrect
          const rawPlanForTomb =
            settingsRes.data?.study_plan && typeof settingsRes.data.study_plan === 'object'
              ? (settingsRes.data.study_plan as Record<string, unknown>)
              : {};
          const cloudUiForTomb =
            rawPlanForTomb._ui_profile && typeof rawPlanForTomb._ui_profile === 'object'
              ? (rawPlanForTomb._ui_profile as Record<string, unknown>)
              : {};
          const cloudDeletedQMap =
            cloudUiForTomb.deleted_question_ids && typeof cloudUiForTomb.deleted_question_ids === 'object'
              ? (cloudUiForTomb.deleted_question_ids as Record<string, string>)
              : {};
          const mergedDeletedQMap = mergeDeletedQuestionMaps(
            switchedAccount ? {} : settingsRef.current.deleted_question_ids,
            cloudDeletedQMap
          );
          const isQuestionTombstoned = (q: Question): boolean => {
            const delTs = mergedDeletedQMap[q.id];
            if (!delTs) return false;
            const delMs = new Date(delTs).getTime();
            const qMs = q.updated_at ? new Date(q.updated_at).getTime() : 0;
            return !qMs || delMs >= qMs;
          };

          // Questions merge with updated_at & tombstone filtering
          if (questionsRes.data) {
            const cloudQs = questionsRes.data.map((row) => ({
              id: String(row.id || ''),
              lesson_stt: String(row.lesson_stt || ''),
              type: row.type,
              stem: String(row.stem || ''),
              payload: row.payload,
              reference: String(row.source_citation || ''),
              source_citation: String(row.source_citation || ''),
              difficulty: (row.difficulty as Question['difficulty']) || 'medium',
              is_core: isOwnerAccount || coreQuestionIdsRef.current.has(String(row.id || '')),
              created_at: row.created_at ? String(row.created_at) : undefined,
              updated_at: row.updated_at ? String(row.updated_at) : undefined,
            })) as Question[];

            const byId = new Map<string, Question>();
            // 1. Seed core questions (skip tombstoned)
            for (const sq of SEED_QUESTIONS) {
              const q = { ...sq, is_core: true };
              if (!isQuestionTombstoned(q)) byId.set(q.id, q);
            }
            const cloudById = new Map<string, Question>(cloudQs.map((cq) => [cq.id, cq]));
            const questionsToPushBack: Question[] = [];

            // 2. Union Merge: ALWAYS preserve local & per-UID backup questions unless tombstoned by user delete
            const localQuestionPool = switchedAccount
              ? uidBackupQuestions
              : [...questionsRef.current, ...uidBackupQuestions];
            for (const lq of localQuestionPool) {
              if (!lq?.id || isQuestionTombstoned(lq)) continue;
              const existing = byId.get(lq.id);
              const exMs = existing?.updated_at ? new Date(existing.updated_at).getTime() : 0;
              const lqMs = lq.updated_at ? new Date(lq.updated_at).getTime() : 0;
              if (!existing || lqMs >= exMs) {
                byId.set(lq.id, lq);
              }
              const cloudMatch = cloudById.get(lq.id);
              const cloudMs = cloudMatch?.updated_at ? new Date(cloudMatch.updated_at).getTime() : 0;
              if (!SEED_QUESTION_ID_SET.has(lq.id) && (!cloudMatch || lqMs > cloudMs + 1000)) {
                questionsToPushBack.push(lq);
                pendingQuestionIdsRef.current.add(lq.id);
              }
            }
            // 3. User's own Cloud questions (newer updated_at wins)
            for (const cq of cloudQs) {
              if (isQuestionTombstoned(cq)) continue;
              const prev = byId.get(cq.id);
              const prevMs = prev?.updated_at ? new Date(prev.updated_at).getTime() : 0;
              const cqMs = cq.updated_at ? new Date(cq.updated_at).getTime() : 0;
              if (!prev || cqMs >= prevMs) {
                byId.set(cq.id, cq);
              }
            }
            // 4. For Students: overlay Admin's Core Master questions unless user deleted them
            if (!isOwnerAccount && activeCoreSnapshot) {
              for (const coreQ of activeCoreSnapshot.questions) {
                const q = { ...coreQ, is_core: true };
                if (!isQuestionTombstoned(q) && !byId.has(q.id)) {
                  byId.set(q.id, q);
                }
              }
            }

            const finalQuestions = Array.from(byId.values());
            questionsRef.current = finalQuestions;
            setQuestions(finalQuestions);
            resolvedQuestionsForAdminAutoPublish = finalQuestions;

            // Push back any local-only or newer questions to Cloud and AWAIT completion (never fire-and-forget!)
            if (questionsToPushBack.length > 0) {
              const uniquePush = Array.from(new Map(questionsToPushBack.map((q) => [q.id, q])).values());
              persistPendingQueues();
              for (let idx = 0; idx < uniquePush.length; idx += 50) {
                const chunk = uniquePush.slice(idx, idx + 50);
                const { data: pbData, error: pbErr } = await client
                  .from('questions')
                  .upsert(
                    chunk.map((q) => ({
                      user_id: activeUser.id,
                      id: q.id,
                      lesson_stt: q.lesson_stt,
                      type: q.type,
                      stem: q.stem,
                      payload: q.payload,
                      source_citation: q.reference || q.source_citation || '',
                      difficulty: q.difficulty || 'medium',
                      updated_at: q.updated_at || new Date().toISOString(),
                    })),
                    { onConflict: 'user_id,id' }
                  )
                  .select('id');
                if (pbErr) {
                  const errText = formatSupabaseError('pushBack:questions', pbErr);
                  if (!pushBackError) pushBackError = errText;
                } else if (!Array.isArray(pbData) || pbData.length !== chunk.length) {
                  const errText = `[pushBack:questions] Supabase chỉ xác nhận ${Array.isArray(pbData) ? pbData.length : 0}/${chunk.length} câu.`;
                  if (!pushBackError) pushBackError = errText;
                } else {
                  for (const q of chunk) pendingQuestionIdsRef.current.delete(q.id);
                }
              }
              persistPendingQueues();
              const exactAfterPush = await fetchExactCloudQuestionCount(client, activeUser.id);
              if (exactAfterPush !== null) setCloudQuestionCount(exactAfterPush);
            }
          }

          if (progressRes.data) {
            const pMap: Record<string, UserQuestionProgress> = switchedAccount ? {} : { ...progressRef.current };
            for (const row of progressRes.data) {
              const qId = String(row.question_id || '');
              if (!qId) continue;
              const incoming: UserQuestionProgress = {
                question_id: qId,
                lesson_stt: String(row.lesson_stt || ''),
                attempts: Number(row.attempts || 0),
                correct_count: Number(row.correct_count || 0),
                wrong_count: Number(row.wrong_count || 0),
                consecutive_correct: Number(row.consecutive_correct || 0),
                leitner_box: Number(row.leitner_box || 1),
                ease_factor: Number(row.ease_factor || 2.5),
                interval_days: Number(row.interval_days || 1),
                next_review_at: row.next_review_at ? String(row.next_review_at) : null,
                last_answered_at: row.last_answered_at ? String(row.last_answered_at) : null,
                last_is_correct: typeof row.last_is_correct === 'boolean' ? row.last_is_correct : null,
                is_bookmarked: Boolean(row.is_bookmarked),
                needs_review: Boolean(row.needs_review),
              };
              const existing = pMap[qId];
              const existingMs = existing?.last_answered_at ? new Date(existing.last_answered_at).getTime() : 0;
              const incomingMs = incoming.last_answered_at ? new Date(incoming.last_answered_at).getTime() : 0;
              if (!existing || incomingMs >= existingMs || incoming.attempts > existing.attempts) {
                pMap[qId] = incoming;
              }
            }
            progressRef.current = pMap;
            setProgress(pMap);
          }

          if (examsRes.data) {
            setExamSessions(
              examsRes.data.map((row) => ({
                id: row.id,
                title: row.title,
                lesson_stts: row.lesson_stts || [],
                total_questions: row.total_questions,
                correct_questions: row.correct_questions,
                score_percent: row.score_percent,
                duration_seconds: row.duration_seconds,
                details: Array.isArray(row.details) ? row.details : [],
                completed_at: row.completed_at,
              }))
            );
          }

          if (!logsRes.error && Array.isArray(logsRes.data)) {
            const act: Record<string, number> = switchedAccount ? {} : { ...activityRef.current };
            for (const row of logsRes.data) {
              const dKey = String(row.study_date);
              act[dKey] = Math.max(act[dKey] || 0, Number(row.activity_count || 0));
            }
            activityRef.current = act;
            setStudyActivity(act);
          }

          if (settingsRes.data) {
            const cloudPrompt = String(settingsRes.data.global_master_prompt || '').trim();
            const localPrompt = switchedAccount ? '' : String(settingsRef.current.global_master_prompt || '').trim();
            const cloudPromptIsLegacy =
              !cloudPrompt || cloudPrompt.startsWith(LEGACY_V2_PROMPT_PREFIX);
            const finalPrompt = !cloudPromptIsLegacy
              ? cloudPrompt
              : localPrompt && !localPrompt.startsWith(LEGACY_V2_PROMPT_PREFIX)
                ? localPrompt
                : DEFAULT_GLOBAL_MASTER_PROMPT;

            const rawPlanObj =
              settingsRes.data.study_plan && typeof settingsRes.data.study_plan === 'object'
                ? (settingsRes.data.study_plan as Record<string, unknown>)
                : {};
            const cloudUiProfile =
              (rawPlanObj._ui_profile && typeof rawPlanObj._ui_profile === 'object'
                ? (rawPlanObj._ui_profile as Record<string, unknown>)
                : {}) as {
                avatar_url?: string;
                bg_preset?: UserSettings['bg_preset'];
                bg_image_url?: string;
                bg_opacity?: number;
                display_name?: string;
                school_cohort?: string;
                ai_feedback_rules?: string[];
                legal_consent_at?: string;
                vietqr_config?: UserSettings['vietqr_config'];
                lesson_highlights?: UserSettings['lesson_highlights'];
                lesson_clozes?: UserSettings['lesson_clozes'];
                hidden_question_ids?: string[];
                deleted_question_ids?: Record<string, string>;
                enable_google_search_grounding?: boolean;
              };

            // PER-USER ISOLATED AI RULES: never carry User A's rules when switching accounts!
            const mergedRules = Array.from(
              new Set([
                ...(Array.isArray(cloudUiProfile.ai_feedback_rules)
                  ? cloudUiProfile.ai_feedback_rules.map((r) => String(r).trim()).filter(Boolean)
                  : []),
                ...(!switchedAccount && Array.isArray(settingsRef.current.ai_feedback_rules)
                  ? settingsRef.current.ai_feedback_rules.map((r) => String(r).trim()).filter(Boolean)
                  : []),
              ])
            );

            const mergedHiddenIds = Array.from(
              new Set([
                ...(Array.isArray(cloudUiProfile.hidden_question_ids)
                  ? cloudUiProfile.hidden_question_ids.map((id) => String(id).trim()).filter(Boolean)
                  : []),
                ...(!switchedAccount && Array.isArray(settingsRef.current.hidden_question_ids)
                  ? settingsRef.current.hidden_question_ids.map((id) => String(id).trim()).filter(Boolean)
                  : []),
              ])
            );

            const nextSettings: UserSettings = {
              ...(switchedAccount ? DEFAULT_SETTINGS : settingsRef.current),
              exam_date: settingsRes.data.exam_date || DEFAULT_SETTINGS.exam_date,
              daily_goal: settingsRes.data.daily_goal || DEFAULT_SETTINGS.daily_goal,
              gemini_model: normalizeGeminiModel(settingsRes.data.gemini_model),
              global_master_prompt: finalPrompt,
              global_master_prompt_version: GLOBAL_MASTER_PROMPT_VERSION,
              auto_sync_enabled:
                typeof settingsRes.data.auto_sync_enabled === 'boolean'
                  ? settingsRes.data.auto_sync_enabled
                  : true,
              study_plan: settingsRes.data.study_plan || DEFAULT_SETTINGS.study_plan,
              display_name: cloudUiProfile.display_name || (switchedAccount ? '' : settingsRef.current.display_name),
              school_cohort: cloudUiProfile.school_cohort || (switchedAccount ? '' : settingsRef.current.school_cohort),
              avatar_url:
                typeof cloudUiProfile.avatar_url === 'string'
                  ? cloudUiProfile.avatar_url
                  : switchedAccount
                    ? ''
                    : settingsRef.current.avatar_url,
              bg_preset: cloudUiProfile.bg_preset || (switchedAccount ? 'hmu-clean' : settingsRef.current.bg_preset || 'hmu-clean'),
              bg_image_url:
                typeof cloudUiProfile.bg_image_url === 'string'
                  ? cloudUiProfile.bg_image_url
                  : switchedAccount
                    ? ''
                    : settingsRef.current.bg_image_url,
              bg_opacity:
                typeof cloudUiProfile.bg_opacity === 'number'
                  ? cloudUiProfile.bg_opacity
                  : switchedAccount
                    ? 88
                    : settingsRef.current.bg_opacity ?? 88,
              ai_feedback_rules: mergedRules,
              legal_consent_at:
                cloudUiProfile.legal_consent_at || (switchedAccount ? undefined : settingsRef.current.legal_consent_at),
              vietqr_config: isOwnerAccount
                ? cloudUiProfile.vietqr_config || (switchedAccount ? undefined : settingsRef.current.vietqr_config)
                : undefined,
              lesson_highlights:
                cloudUiProfile.lesson_highlights || (switchedAccount ? undefined : settingsRef.current.lesson_highlights),
              lesson_clozes:
                cloudUiProfile.lesson_clozes || (switchedAccount ? undefined : settingsRef.current.lesson_clozes),
              hidden_question_ids: Array.isArray(cloudUiProfile.hidden_question_ids)
                ? cloudUiProfile.hidden_question_ids.map((id) => String(id).trim()).filter(Boolean)
                : mergedHiddenIds,
              deleted_question_ids: mergedDeletedQMap,
              enable_google_search_grounding:
                typeof cloudUiProfile.enable_google_search_grounding === 'boolean'
                  ? cloudUiProfile.enable_google_search_grounding
                  : settingsRef.current.enable_google_search_grounding !== false,
              role: isOwnerAccount
                ? settingsRef.current.role || 'admin'
                : 'student',
            };
            settingsRef.current = nextSettings;
            setSettings(nextSettings);
          }

          if (!ordersRes.error && Array.isArray(ordersRes.data)) {
            setPaymentOrders(ordersRes.data as PaymentOrder[]);
          }

          if (!lbRes.error && Array.isArray(lbRes.data) && lbRes.data.length > 0) {
            setLeaderboard(lbRes.data as LeaderboardEntry[]);
          }

          if (!reportsRes.error && Array.isArray(reportsRes.data)) {
            const decodedCloudReports = reportsRes.data.map((row) => decodeReportRowFromCloud(row));
            setQuestionReports((prevLocal) => {
              const byId = new Map<string, QuestionReport>();
              if (!switchedAccount) {
                for (const r of prevLocal) byId.set(r.id, r);
              }
              for (const cr of decodedCloudReports) byId.set(cr.id, cr);
              return Array.from(byId.values()).sort(
                (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              );
            });
          }
        }

        // AUTO-INITIALIZE ADMIN CORE SNAPSHOT IN BACKGROUND:
        // If Admin logs in and no Core Master Snapshot exists in Supabase Storage yet, publish it automatically
        // so any new Student Gmail immediately receives Admin's live authored lessons & questions!
        if (isOwnerAccount && !coreCatalog && resolvedLessonsForAdminAutoPublish.length > 0) {
          const snap = buildCoreCatalogSnapshot(
            resolvedLessonsForAdminAutoPublish,
            resolvedQuestionsForAdminAutoPublish,
            activeUser.email || 'admin'
          );
          publishCoreCatalogToCloud(client, activeUser.id, snap)
            .then((pubRes) => {
              if (pubRes.ok) {
                setCoreCatalogMeta(extractCoreMeta(snap));
              }
            })
            .catch(() => {});
        }

        // Secondary tables (device/subscription) must never block study-data sync
        await registerDeviceAndSession(activeUser).catch(() => {});
        if (pushBackError) {
          setSyncState('error');
          setSyncError(pushBackError);
          return { ok: false, error: pushBackError };
        }
        // Persist merged heavy datasets to IndexedDB and safely free any legacy localStorage bloat when queue is clean
        if (getPendingCount() === 0) {
          const [okL, okQ, okP] = await Promise.all([
            idbSet(STORAGE_KEYS.LESSONS, lessonsRef.current),
            idbSet(STORAGE_KEYS.QUESTIONS, questionsRef.current),
            idbSet(STORAGE_KEYS.PROGRESS, progressRef.current),
          ]);
          try {
            if (okL) localStorage.removeItem(STORAGE_KEYS.LESSONS);
            if (okQ) localStorage.removeItem(STORAGE_KEYS.QUESTIONS);
            if (okP) localStorage.removeItem(STORAGE_KEYS.PROGRESS);
            purgeSecondaryLocalStorageKeys();
          } catch {}
        }

        setSyncState('synced');
        setSyncError(null);
        setLastSyncedAt(new Date().toISOString());
        return { ok: true };
      } catch (err: unknown) {
        const eObj = err as { _step?: string; code?: string; message?: string; details?: string };
        const step = eObj?._step || currentSyncStep;
        const exactError = formatSupabaseError(step, err);
        console.error('Supabase sync error:', step, err);
        setSyncState('error');
        setSyncError(exactError);
        return { ok: false, error: exactError };
      } finally {
        pullInFlightRef.current = false;
      }
    },
    [registerDeviceAndSession, syncLessonToCloud]
  );

  // Flush any queued offline/pending edits to Supabase (used on push-before-pull, focus, online, visibilitychange, pagehide)
  const flushPendingSync = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const client = getSupabaseClient();
    const activeUser = userRef.current;
    if (!client || !activeUser) {
      return { ok: true };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, error: 'Đang offline — chưa thể đẩy thay đổi lên Cloud.' };
    }

    const jwt = await ensureFreshJwt(client, 'flush:session');
    if (!jwt.ok) {
      setSyncState('error');
      setSyncError(jwt.error || '[flush:session] Phiên JWT hết hạn.');
      return { ok: false, error: jwt.error };
    }

    let firstError: string | null = null;

    const lessonStts = Array.from(pendingLessonSttsRef.current);
    for (const stt of lessonStts) {
      const lesson = lessonsRef.current.find((l) => l.stt === stt);
      if (lesson) {
        const lRes = await syncLessonToCloud(lesson);
        if (!lRes.ok && lRes.error && !firstError) firstError = lRes.error;
      } else {
        pendingLessonSttsRef.current.delete(stt);
      }
    }

    const qIds = Array.from(pendingQuestionIdsRef.current);
    if (qIds.length > 0) {
      const qIdSet = new Set(qIds);
      const toPush = questionsRef.current.filter((q) => qIdSet.has(q.id));
      const existingIdsInLocal = new Set(toPush.map((q) => q.id));
      // Clean orphan pending IDs that no longer exist locally
      for (const id of qIds) {
        if (!existingIdsInLocal.has(id)) pendingQuestionIdsRef.current.delete(id);
      }
      for (let i = 0; i < toPush.length; i += 50) {
        const chunk = toPush.slice(i, i + 50);
        try {
          const { data, error } = await client
            .from('questions')
            .upsert(
              chunk.map((q) => ({
                user_id: activeUser.id,
                id: q.id,
                lesson_stt: q.lesson_stt,
                type: q.type,
                stem: q.stem,
                payload: q.payload,
                source_citation: q.reference || q.source_citation || '',
                difficulty: q.difficulty || 'medium',
                updated_at: q.updated_at || new Date().toISOString(),
              })),
              { onConflict: 'user_id,id' }
            )
            .select('id');
          if (error) {
            if (!firstError) firstError = formatSupabaseError('flush:questions', error);
          } else if (!Array.isArray(data) || data.length !== chunk.length) {
            if (!firstError) {
              firstError = `[flush:questions] Supabase chỉ xác nhận ${Array.isArray(data) ? data.length : 0}/${chunk.length} câu.`;
            }
          } else {
            for (const q of chunk) pendingQuestionIdsRef.current.delete(q.id);
          }
        } catch (err) {
          if (!firstError) firstError = formatSupabaseError('flush:questions', err);
        }
      }
    }

    const delQIds = Array.from(pendingDeletedQIdsRef.current);
    for (let i = 0; i < delQIds.length; i += 100) {
      const chunk = delQIds.slice(i, i + 100);
      try {
        const { error } = await client
          .from('questions')
          .delete()
          .eq('user_id', activeUser.id)
          .in('id', chunk);
        if (error) {
          if (!firstError) firstError = formatSupabaseError('flush:delete_questions', error);
        } else {
          for (const id of chunk) pendingDeletedQIdsRef.current.delete(id);
        }
      } catch (err) {
        if (!firstError) firstError = formatSupabaseError('flush:delete_questions', err);
      }
    }

    const progIds = Array.from(pendingProgressIdsRef.current);
    for (const qId of progIds) {
      const item = progressRef.current[qId];
      if (item) {
        try {
          const { error } = await client.from('user_question_progress').upsert(
            { user_id: activeUser.id, ...item, updated_at: new Date().toISOString() },
            { onConflict: 'user_id,question_id' }
          );
          if (error) {
            if (!firstError) firstError = formatSupabaseError('flush:user_question_progress', error);
          } else {
            pendingProgressIdsRef.current.delete(qId);
          }
        } catch (err) {
          if (!firstError) firstError = formatSupabaseError('flush:user_question_progress', err);
        }
      } else {
        pendingProgressIdsRef.current.delete(qId);
      }
    }

    if (pendingSettingsSyncRef.current) {
      const cur = settingsRef.current;
      const isOwnerNow = isOwnerEmail(activeUser.email);
      const studyPlanWithProfile = {
        ...(cur.study_plan || DEFAULT_SETTINGS.study_plan),
        _ui_profile: {
          display_name: cur.display_name || '',
          school_cohort: cur.school_cohort || '',
          avatar_url: cur.avatar_url || '',
          bg_preset: cur.bg_preset || 'hmu-clean',
          bg_image_url: cur.bg_image_url || '',
          bg_opacity: cur.bg_opacity ?? 88,
          ai_feedback_rules: cur.ai_feedback_rules || [],
          legal_consent_at: cur.legal_consent_at || '',
          ...(isOwnerNow && cur.vietqr_config ? { vietqr_config: cur.vietqr_config } : {}),
          lesson_highlights: cur.lesson_highlights || {},
          lesson_clozes: cur.lesson_clozes || {},
          hidden_question_ids: cur.hidden_question_ids || [],
          deleted_question_ids: cur.deleted_question_ids || {},
          enable_google_search_grounding: cur.enable_google_search_grounding === true,
        },
      };
      try {
        const { error } = await client.from('user_settings').upsert(
          {
            user_id: activeUser.id,
            exam_date: cur.exam_date,
            daily_goal: cur.daily_goal,
            gemini_model: cur.gemini_model,
            global_master_prompt: cur.global_master_prompt || '',
            auto_sync_enabled: cur.auto_sync_enabled !== false,
            study_plan: studyPlanWithProfile,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
        if (error) {
          if (!firstError) firstError = formatSupabaseError('flush:user_settings', error);
        } else {
          pendingSettingsSyncRef.current = false;
        }
      } catch (err) {
        if (!firstError) firstError = formatSupabaseError('flush:user_settings', err);
      }
    }

    persistPendingQueues();
    const exactCount = await fetchExactCloudQuestionCount(client, activeUser.id);
    if (exactCount !== null) setCloudQuestionCount(exactCount);

    if (firstError) {
      setSyncState('error');
      setSyncError(firstError);
      return { ok: false, error: firstError };
    }
    return { ok: true };
  }, [syncLessonToCloud, persistPendingQueues]);

  // 3. Subscribe to Supabase Auth with resilient iOS/PWA session handling (never signOut on transient network failure)
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    let initialPullDoneForUid: string | null = null;

    client.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const sessionUser = data.session?.user ?? null;
        userRef.current = sessionUser;
        setUser(sessionUser);
        setAuthLoading(false);
        if (sessionUser && hydratedRef.current) {
          initialPullDoneForUid = sessionUser.id;
          void flushPendingSync().then((fRes) => {
            if (fRes.ok) void pullOrSeedCloudData(sessionUser);
          });
        } else if (!sessionUser) {
          setSyncState('local');
        }
      })
      .catch(() => {
        // Network/storage hiccup during boot: stop loading spinner without wiping existing local state
        if (mounted) setAuthLoading(false);
      });

    const { data: authListener } = client.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;

      if (event === 'SIGNED_OUT') {
        initialPullDoneForUid = null;
        userRef.current = null;
        setUser(null);
        setAuthLoading(false);
        setSyncState('local');
        setDeviceLimitBlocked(false);
        return;
      }

      if (nextUser) {
        const isNewLogin = initialPullDoneForUid !== nextUser.id;
        userRef.current = nextUser;
        setUser(nextUser);
        setAuthLoading(false);
        if (
          hydratedRef.current &&
          ((event === 'SIGNED_IN' && isNewLogin) ||
            event === 'USER_UPDATED' ||
            (event === 'TOKEN_REFRESHED' && Date.now() - lastPullMsRef.current > 30_000))
        ) {
          initialPullDoneForUid = nextUser.id;
          void flushPendingSync().then((fRes) => {
            if (fRes.ok) void pullOrSeedCloudData(nextUser);
          });
        }
      }
      // If nextUser is null on non-SIGNED_OUT events (e.g. offline/transient refresh error), keep current session intact!
    });

    // Manage iOS Safari / PWA background suspension & automatic cross-device sync on resume/focus/online/pagehide
    const syncOnResume = () => {
      const activeUser = userRef.current;
      if (!activeUser || settingsRef.current.auto_sync_enabled === false) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (Date.now() - lastPullMsRef.current < 5_000) {
        void flushPendingSync();
        return;
      }
      if (!hydratedRef.current) return;
      void flushPendingSync().then((fRes) => {
        if (fRes.ok) void pullOrSeedCloudData(activeUser);
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        client.auth.startAutoRefresh();
        syncOnResume();
      } else {
        void flushPendingSync();
        client.auth.stopAutoRefresh();
      }
    };

    const onFocus = () => {
      syncOnResume();
    };

    const onOnline = () => {
      client.auth.startAutoRefresh();
      syncOnResume();
    };

    const onPageHide = () => {
      void flushPendingSync();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [pullOrSeedCloudData, flushPendingSync]);

  // Trigger initial Push -> Pull once localStorage hydration has completed & user is authenticated
  const initialHydratedSyncUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (!hydrated || !user || settings.auto_sync_enabled === false) return;
    if (initialHydratedSyncUidRef.current === user.id) return;
    initialHydratedSyncUidRef.current = user.id;
    void flushPendingSync().then((fRes) => {
      if (fRes.ok) void pullOrSeedCloudData(user);
    });
  }, [hydrated, user, settings.auto_sync_enabled, flushPendingSync, pullOrSeedCloudData]);

  // 4. Supabase Realtime 24/7 across lessons, questions, progress, study_logs, settings, subscriptions, payment_orders
  const autoSyncEnabled = settings.auto_sync_enabled !== false;

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !user) return;
    if (!autoSyncEnabled) {
      setSyncState('offline');
      return;
    }

    const channel = client
      .channel(`hmu-realtime-v2-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lessons', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && typeof payload.old === 'object') {
            const oldStt = String((payload.old as Record<string, unknown>).stt || '');
            if (oldStt && !OFFICIAL_STT_SET.has(oldStt)) {
              setLessons((prev) => {
                const next = prev.filter((l) => l.stt !== oldStt);
                lessonsRef.current = next;
                return next;
              });
            }
          } else if (payload.new && typeof payload.new === 'object') {
            const row = payload.new as Record<string, unknown>;
            const rowStt = String(row.stt || '');
            setLessons((prev) => {
              const exists = prev.some((l) => l.stt === rowStt);
              let next: Lesson[];
              if (!exists && rowStt && !OFFICIAL_STT_SET.has(rowStt)) {
                const incomingCustom = normalizeLesson(
                  {
                    stt: rowStt,
                    lesson_code: String(row.lesson_code || `MC.${rowStt}`),
                    block_code: String(row.block_code || ''),
                    title: String(row.title || `Bài tự thêm ${rowStt}`),
                    theory_markdown: String(row.theory_markdown ?? ''),
                    user_notes: String(row.user_notes ?? ''),
                    status: (row.status as LessonStatus) ?? 'not_started',
                    sources: Array.isArray(row.sources) ? row.sources : [],
                    custom_prompt: typeof row.custom_prompt === 'string' ? row.custom_prompt : '',
                    use_custom_prompt: Boolean(row.use_custom_prompt),
                    theory_docs: Array.isArray(row.theory_docs) ? row.theory_docs : [],
                    clinical_pearls: typeof row.clinical_pearls === 'string' ? row.clinical_pearls : '',
                    theory_read_count: Number(row.theory_read_count || 0),
                    mcq_completed_count: Number(row.mcq_completed_count || 0),
                    case_completed_count: Number(row.case_completed_count || 0),
                    is_uncertain: Boolean(row.is_uncertain),
                    checklist:
                      row.checklist && typeof row.checklist === 'object'
                        ? { ...DEFAULT_CHECKLIST, ...(row.checklist as LessonChecklist) }
                        : { ...DEFAULT_CHECKLIST },
                    is_custom: true,
                    updated_at: String(row.updated_at ?? new Date().toISOString()),
                  },
                  {
                    stt: rowStt,
                    lesson_code: String(row.lesson_code || `MC.${rowStt}`),
                    block_code: String(row.block_code || ''),
                    title: String(row.title || `Bài tự thêm ${rowStt}`),
                  }
                );
                next = [...prev, incomingCustom].sort((a, b) => parseInt(a.stt, 10) - parseInt(b.stt, 10));
              } else {
                next = prev.map((l) =>
                  l.stt === rowStt
                    ? {
                        ...l,
                        title: typeof row.title === 'string' && l.is_custom ? row.title : l.title,
                        theory_markdown:
                          isMainTabDeleted(
                            mergeTheoryDocsWithTombstones(
                              l.theory_docs,
                              Array.isArray(row.theory_docs) ? (row.theory_docs as TheoryDocTab[]) : []
                            )
                          )
                            ? ''
                            : String(row.theory_markdown ?? l.theory_markdown),
                        user_notes: String(row.user_notes ?? l.user_notes),
                        status: (row.status as LessonStatus) ?? l.status,
                        sources: Array.isArray(row.sources) ? row.sources : l.sources,
                        custom_prompt: typeof row.custom_prompt === 'string' ? row.custom_prompt : l.custom_prompt,
                        use_custom_prompt:
                          typeof row.use_custom_prompt === 'boolean' ? row.use_custom_prompt : l.use_custom_prompt,
                        theory_docs: mergeTheoryDocsWithTombstones(
                          l.theory_docs,
                          Array.isArray(row.theory_docs) ? (row.theory_docs as TheoryDocTab[]) : []
                        ),
                        clinical_pearls:
                          typeof row.clinical_pearls === 'string' ? row.clinical_pearls : l.clinical_pearls,
                        theory_read_count:
                          typeof row.theory_read_count === 'number' ? row.theory_read_count : l.theory_read_count,
                        mcq_completed_count:
                          typeof row.mcq_completed_count === 'number'
                            ? row.mcq_completed_count
                            : l.mcq_completed_count,
                        case_completed_count:
                          typeof row.case_completed_count === 'number'
                            ? row.case_completed_count
                            : l.case_completed_count,
                        is_uncertain: typeof row.is_uncertain === 'boolean' ? row.is_uncertain : l.is_uncertain,
                        checklist:
                          row.checklist && typeof row.checklist === 'object'
                            ? { ...DEFAULT_CHECKLIST, ...(row.checklist as LessonChecklist) }
                            : l.checklist,
                        updated_at: String(row.updated_at ?? new Date().toISOString()),
                      }
                    : l
                );
              }
              lessonsRef.current = next;
              return next;
            });
            setLastSyncedAt(new Date().toISOString());
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'questions', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && typeof payload.old === 'object') {
            const oldId = String((payload.old as Record<string, unknown>).id || '');
            setQuestions((prev) => prev.filter((q) => q.id !== oldId));
          } else if (payload.new && typeof payload.new === 'object') {
            const row = payload.new as Record<string, unknown>;
            const incoming = {
              id: String(row.id),
              lesson_stt: String(row.lesson_stt),
              type: row.type,
              stem: String(row.stem),
              payload: row.payload,
              reference: String(row.source_citation || ''),
              source_citation: String(row.source_citation || ''),
              difficulty: (row.difficulty as Question['difficulty']) || 'medium',
              updated_at: String(row.updated_at || new Date().toISOString()),
            } as Question;
            const deletedMap = settingsRef.current.deleted_question_ids || {};
            const delTs = deletedMap[incoming.id];
            const delMs = delTs ? new Date(delTs).getTime() : 0;
            const incMs = incoming.updated_at ? new Date(incoming.updated_at).getTime() : 0;
            if (!delTs || incMs > delMs) {
              setQuestions((prev) => {
                const idx = prev.findIndex((q) => q.id === incoming.id);
                const next = idx === -1 ? [...prev, incoming] : prev.map((q, i) => (i === idx ? incoming : q));
                questionsRef.current = next;
                return next;
              });
            }
          }
          setLastSyncedAt(new Date().toISOString());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_question_progress', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            const row = payload.new as UserQuestionProgress;
            setProgress((prev) => {
              const next = { ...prev, [row.question_id]: row };
              progressRef.current = next;
              return next;
            });
            setLastSyncedAt(new Date().toISOString());
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'study_logs', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            const row = payload.new as { study_date?: string; activity_count?: number };
            if (row.study_date) {
              setStudyActivity((prev) => {
                const next = { ...prev, [row.study_date!]: Number(row.activity_count || 0) };
                activityRef.current = next;
                return next;
              });
            }
            setLastSyncedAt(new Date().toISOString());
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_subscriptions', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            const row = payload.new as { plan?: SubscriptionPlan; active_session_id?: string };
            // Auto-upgrade plan in Realtime when VietQR Webhook confirms payment!
            if (row.plan && row.plan !== settingsRef.current.plan) {
              const updated = { ...settingsRef.current, plan: row.plan };
              settingsRef.current = updated;
              setSettings(updated);
              showToast(`Tài khoản của bạn vừa được kích hoạt gói ${row.plan.toUpperCase()} tự động!`, 'success');
            }
            // NOTE: Do NOT call signOut() when active_session_id changes — accounts support up to 2 devices
            // and multi-tab usage; forcing signOut() caused unexpected logouts on iOS Safari/PWA & cross-device use.
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payment_orders', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            const ord = payload.new as PaymentOrder;
            setPaymentOrders((prev) => {
              const exists = prev.some((o) => o.order_code === ord.order_code);
              return exists
                ? prev.map((o) => (o.order_code === ord.order_code ? ord : o))
                : [ord, ...prev];
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'question_reports' },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            const decoded = decodeReportRowFromCloud(
              payload.new as {
                id: string;
                question_id: string;
                lesson_stt: string;
                reason: string;
                status: string;
                reporter_email?: string | null;
                created_at?: string | null;
                resolved_at?: string | null;
              }
            );
            setQuestionReports((prev) => {
              const exists = prev.some((r) => r.id === decoded.id);
              const next = exists
                ? prev.map((r) => (r.id === decoded.id ? decoded : r))
                : [decoded, ...prev];
              return next.sort(
                (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              );
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_settings', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            const row = payload.new as { study_plan?: Record<string, unknown> };
            const rawPlan = row.study_plan && typeof row.study_plan === 'object' ? row.study_plan : {};
            const uiProfile =
              rawPlan._ui_profile && typeof rawPlan._ui_profile === 'object'
                ? (rawPlan._ui_profile as Record<string, unknown>)
                : null;
            if (uiProfile) {
              const patch: Partial<UserSettings> = {};
              if (Array.isArray(uiProfile.hidden_question_ids)) {
                patch.hidden_question_ids = uiProfile.hidden_question_ids
                  .map((id) => String(id).trim())
                  .filter(Boolean);
              }
              if (uiProfile.deleted_question_ids && typeof uiProfile.deleted_question_ids === 'object') {
                const mergedDel = mergeDeletedQuestionMaps(
                  settingsRef.current.deleted_question_ids,
                  uiProfile.deleted_question_ids as Record<string, string>
                );
                patch.deleted_question_ids = mergedDel;
                setQuestions((prev) => {
                  const next = prev.filter((q) => !mergedDel[q.id]);
                  questionsRef.current = next;
                  return next;
                });
              }
              if (Object.keys(patch).length > 0) {
                setSettings((prev) => {
                  const next = { ...prev, ...patch };
                  settingsRef.current = next;
                  return next;
                });
                setLastSyncedAt(new Date().toISOString());
              }
            }
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setSyncState((prev) => (prev === 'error' ? prev : 'synced'));
        }
      });

    return () => {
      client.removeChannel(channel);
    };
  }, [user, autoSyncEnabled, showToast, logSecurityEvent]);

  // Auth methods
  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) return { error: 'Chưa cấu hình biến môi trường Supabase.' };
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) return { error: 'Chưa cấu hình biến môi trường Supabase.' };
    const { error } = await client.auth.signUp({ email, password });
    if (error) return { error: error.message };
    return { message: 'Đăng ký thành công! Bạn có thể đăng nhập ngay hoặc kiểm tra email xác nhận.' };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) return { error: 'Chưa cấu hình biến môi trường Supabase.' };
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/settings` : undefined },
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signOut = useCallback(
    async (options?: { wipeLocalData?: boolean }) => {
      const activeUid = userRef.current?.id || '';
      const wantWipe = Boolean(options?.wipeLocalData);

      // 1. Always attempt to flush pending writes to Cloud BEFORE signing out
      try {
        await flushPendingSync();
      } catch {}

      const remainingPending = getPendingCount();

      // 2. Persist current heavy data safely in IndexedDB (never duplicate multi-MB backup into 5 MB localStorage)
      if (!wantWipe || remainingPending > 0) {
        await Promise.all([
          idbSet(STORAGE_KEYS.LESSONS, lessonsRef.current),
          idbSet(STORAGE_KEYS.QUESTIONS, questionsRef.current),
          idbSet(STORAGE_KEYS.PROGRESS, progressRef.current),
        ]);
      }

      const client = getSupabaseClient();
      if (client) {
        try {
          await client.auth.signOut();
        } catch {}
      }
      userRef.current = null;
      setUser(null);
      setDeviceLimitBlocked(false);
      setSyncState('local');

      // 3. Safety Lock: NEVER delete core localStorage if only re-logging/refreshing session OR if unsynced changes remain!
      if (!wantWipe || remainingPending > 0) {
        showToast(
          remainingPending > 0
            ? `Đã đăng xuất an toàn và GIỮ NGUYÊN ${remainingPending} thay đổi chưa đồng bộ trên máy.`
            : 'Đã đăng xuất (giữ nguyên dữ liệu trên máy để đăng nhập lại không mất bài).',
          'info'
        );
        return;
      }

      // 4. Explicit account switch wipe (only after user confirmed warning modal)
      try {
        const keysToClear = [
          STORAGE_KEYS.LESSONS,
          STORAGE_KEYS.QUESTIONS,
          STORAGE_KEYS.PROGRESS,
          STORAGE_KEYS.EXAMS,
          STORAGE_KEYS.SETTINGS,
          STORAGE_KEYS.ACTIVITY,
          STORAGE_KEYS.REPORTS,
          STORAGE_KEYS.DEVICES,
          STORAGE_KEYS.ORDERS,
          STORAGE_KEYS.SEC_LOGS,
          STORAGE_KEYS.LAST_UID,
          STORAGE_KEYS.PENDING_SYNC,
        ];
        for (const k of keysToClear) localStorage.removeItem(k);
        if (activeUid) localStorage.removeItem(`hmu_prep_backup_${activeUid}`);
        purgeSecondaryLocalStorageKeys();
      } catch {}
      await Promise.all([
        idbRemove(STORAGE_KEYS.LESSONS),
        idbRemove(STORAGE_KEYS.QUESTIONS),
        idbRemove(STORAGE_KEYS.PROGRESS),
        idbRemove(STORAGE_KEYS.EXAMS),
        idbRemove(STORAGE_KEYS.ACTIVITY),
      ]);

      pendingLessonSttsRef.current.clear();
      pendingQuestionIdsRef.current.clear();
      pendingDeletedQIdsRef.current.clear();
      pendingProgressIdsRef.current.clear();
      pendingSettingsSyncRef.current = false;
      setUnsyncedCount(0);

      const freshLessons = SEED_LESSONS.map((s) => ({ ...normalizeLesson(s, s, s), is_core: true }));
      const freshQuestions = SEED_QUESTIONS.map((q) => ({ ...q, is_core: true }));
      lessonsRef.current = freshLessons;
      questionsRef.current = freshQuestions;
      progressRef.current = {};
      activityRef.current = {};
      reportsRef.current = [];
      settingsRef.current = DEFAULT_SETTINGS;
      setLessons(freshLessons);
      setQuestions(freshQuestions);
      setProgress({});
      setExamSessions([]);
      setStudyActivity({});
      setQuestionReports([]);
      setDevices([]);
      setPaymentOrders([]);
      setSecurityLogs([]);
      setSettings(DEFAULT_SETTINGS);
      showToast('Đã đăng xuất và xóa dữ liệu máy để chuyển tài khoản.', 'info');
    },
    [flushPendingSync, getPendingCount, showToast]
  );

  const forceCloudSync = useCallback(async () => {
    if (!userRef.current) return;
    if (!hydratedRef.current) {
      showToast('Đang nạp dữ liệu trên máy, vui lòng thử lại sau giây lát.', 'info');
      return;
    }
    const flushRes = await flushPendingSync();
    if (!flushRes.ok) {
      const msg = flushRes.error || 'Không đẩy được dữ liệu đang chờ lên Cloud.';
      setSyncState('error');
      setSyncError(msg);
      showToast(`Chưa kéo dữ liệu vì lỗi đẩy lên: ${msg}`, 'error');
      return;
    }
    const res = await pullOrSeedCloudData(userRef.current, { force: true });
    if (res?.ok) {
      showToast('Đã đồng bộ dữ liệu mới nhất từ Supabase Cloud.', 'success');
    } else if (res?.error) {
      showToast(`Lỗi đồng bộ: ${res.error}`, 'error');
    }
  }, [flushPendingSync, pullOrSeedCloudData, showToast]);

  const isCoreQuestion = useCallback((questionId: string): boolean => {
    if (SEED_QUESTION_ID_SET.has(questionId) || coreQuestionIdsRef.current.has(questionId)) {
      return true;
    }
    const found = questionsRef.current.find((q) => q.id === questionId);
    return Boolean(found?.is_core);
  }, []);

  const publishCoreCatalog = useCallback(
    async (silent = false): Promise<{ ok: boolean; error?: string }> => {
      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (!activeUser || !isOwnerEmail(activeUser.email)) {
        const msg = 'Chỉ tài khoản Admin chủ sở hữu mới có quyền xuất bản Bản cứng Core.';
        if (!silent) showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      if (!client) {
        const msg = 'Chưa kết nối Supabase Cloud.';
        if (!silent) showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      setPublishingCore(true);
      try {
        // Merge 100% paged questions from Supabase with local so Core Snapshot never drops questions > 1000 rows
        const mergedQuestions = [...questionsRef.current];
        const byId = new Map<string, Question>(mergedQuestions.map((q) => [q.id, q]));
        const delMap = settingsRef.current.deleted_question_ids || {};
        const PAGE_SIZE = 1000;
        let from = 0;
        while (true) {
          const { data, error } = await client
            .from('questions')
            .select('*')
            .eq('user_id', activeUser.id)
            .order('id', { ascending: true })
            .range(from, from + PAGE_SIZE - 1);
          if (error || !Array.isArray(data)) break;
          for (const row of data as Record<string, unknown>[]) {
            const qId = String(row.id || '');
            if (!qId || delMap[qId] || byId.has(qId)) continue;
            byId.set(qId, {
              id: qId,
              lesson_stt: String(row.lesson_stt || ''),
              type: row.type,
              stem: String(row.stem || ''),
              payload: row.payload,
              reference: String(row.source_citation || ''),
              source_citation: String(row.source_citation || ''),
              difficulty: (row.difficulty as Question['difficulty']) || 'medium',
              created_at: row.created_at ? String(row.created_at) : undefined,
              updated_at: row.updated_at ? String(row.updated_at) : undefined,
            } as Question);
          }
          if (data.length < PAGE_SIZE) break;
          from += PAGE_SIZE;
        }
        const snapshot = buildCoreCatalogSnapshot(
          lessonsRef.current,
          Array.from(byId.values()),
          activeUser.email || 'admin'
        );
        const res = await publishCoreCatalogToCloud(client, activeUser.id, snapshot);
        if (!res.ok) {
          if (!silent) showToast(`Lỗi xuất bản Bản cứng Core: ${res.error}`, 'error');
          return res;
        }
        const meta = extractCoreMeta(snapshot);
        setCoreCatalogMeta(meta);
        const nextCoreIds = new Set<string>(SEED_QUESTION_ID_SET);
        for (const q of snapshot.questions) nextCoreIds.add(q.id);
        coreQuestionIdsRef.current = nextCoreIds;

        if (!silent) {
          showToast(
            `Đã xuất bản Bản cứng Core (${meta?.theory_count || 0} bài lý thuyết · ${meta?.question_count || 0} câu hỏi) cho toàn bộ Học viên!`,
            'success'
          );
        }
        return { ok: true };
      } finally {
        setPublishingCore(false);
      }
    },
    [showToast]
  );

  // Unified Lesson Patch (with Immutable Admin Core guard for Students!)
  const updateLessonPatch = useCallback(
    async (stt: string, patch: Partial<Lesson>) => {
      const existing = lessonsRef.current.find((l) => l.stt === stt);
      if (!existing) return;

      let safePatch = patch;
      const isCoreLesson = OFFICIAL_STT_SET.has(stt) || Boolean(existing.is_core) || Boolean(existing.core_locked);
      if (!isAdminRef.current && isCoreLesson) {
        // Students can freely edit/rename/delete all theory pages (including theory_markdown & theory_docs);
        // only official lesson_code / title / clinical_pearls metadata remain immutable.
        const triedCoreEdit =
          patch.clinical_pearls !== undefined ||
          patch.title !== undefined ||
          patch.lesson_code !== undefined;
        const { clinical_pearls: _p, title: _ti, lesson_code: _lc, ...allowedPersonalPatch } = patch;
        void _p;
        void _ti;
        void _lc;
        safePatch = allowedPersonalPatch;
        if (triedCoreEdit && Object.keys(safePatch).length === 0) {
          return;
        }
      }

      const updated: Lesson = {
        ...existing,
        ...safePatch,
        updated_at: new Date().toISOString(),
      };
      const nextLessons = lessonsRef.current.map((l) => (l.stt === stt ? updated : l));
      lessonsRef.current = nextLessons;
      setLessons(nextLessons);
      await syncLessonToCloud(updated);
    },
    [syncLessonToCloud, showToast]
  );

  const updateLessonTheory = useCallback(
    (stt: string, theory_markdown: string) => updateLessonPatch(stt, { theory_markdown }),
    [updateLessonPatch]
  );

  const updateLessonNotes = useCallback(
    (stt: string, user_notes: string) => updateLessonPatch(stt, { user_notes }),
    [updateLessonPatch]
  );

  const updateLessonStatus = useCallback(
    (stt: string, status: LessonStatus) => updateLessonPatch(stt, { status }),
    [updateLessonPatch]
  );

  const incrementTheoryReadCount = useCallback(
    async (stt: string) => {
      const existing = lessonsRef.current.find((l) => l.stt === stt);
      if (!existing) return;
      const nextCount = (existing.theory_read_count || 0) + 1;
      const nextChecklist = { ...(existing.checklist || DEFAULT_CHECKLIST), theory: true };
      const nextStatus: LessonStatus =
        existing.status === 'not_started' ? 'in_progress' : existing.status;
      await updateLessonPatch(stt, {
        theory_read_count: nextCount,
        checklist: nextChecklist,
        status: nextStatus,
      });
      bumpTodayActivity(1);
      showToast(`Đã ghi nhận hoàn thành lần đọc lý thuyết thứ ${nextCount}!`, 'success');
    },
    [updateLessonPatch, bumpTodayActivity, showToast]
  );

  const incrementMcqCompletedCount = useCallback(
    async (stt: string) => {
      const existing = lessonsRef.current.find((l) => l.stt === stt);
      if (!existing) return;
      const nextCount = (existing.mcq_completed_count || 0) + 1;
      const nextChecklist = { ...(existing.checklist || DEFAULT_CHECKLIST), mcq: true };
      await updateLessonPatch(stt, {
        mcq_completed_count: nextCount,
        checklist: nextChecklist,
      });
      bumpTodayActivity(1);
      showToast(`Đã ghi nhận hoàn thành trọn bộ MCQ lần thứ ${nextCount}!`, 'success');
    },
    [updateLessonPatch, bumpTodayActivity, showToast]
  );

  const incrementCaseCompletedCount = useCallback(
    async (stt: string) => {
      const existing = lessonsRef.current.find((l) => l.stt === stt);
      if (!existing) return;
      const nextCount = (existing.case_completed_count || 0) + 1;
      const nextChecklist = { ...(existing.checklist || DEFAULT_CHECKLIST), cases: true };
      await updateLessonPatch(stt, {
        case_completed_count: nextCount,
        checklist: nextChecklist,
      });
      bumpTodayActivity(1);
      showToast(`Đã ghi nhận hoàn thành trọn bộ Case lần thứ ${nextCount}!`, 'success');
    },
    [updateLessonPatch, bumpTodayActivity, showToast]
  );

  const toggleLessonUncertain = useCallback(
    async (stt: string) => {
      const existing = lessonsRef.current.find((l) => l.stt === stt);
      if (!existing) return;
      const next = !existing.is_uncertain;
      await updateLessonPatch(stt, { is_uncertain: next });
      showToast(
        next ? 'Đã gắn cờ "Chưa chắc chắn / Cần ôn lại" cho bài này.' : 'Đã gỡ cờ "Chưa chắc chắn".',
        'info'
      );
    },
    [updateLessonPatch, showToast]
  );

  const toggleLessonChecklist = useCallback(
    async (stt: string, key: keyof LessonChecklist) => {
      const existing = lessonsRef.current.find((l) => l.stt === stt);
      if (!existing) return;
      const cur = existing.checklist || DEFAULT_CHECKLIST;
      const nextChecklist: LessonChecklist = { ...cur, [key]: !cur[key] };
      const allDone = nextChecklist.theory && nextChecklist.mcq && nextChecklist.tf && nextChecklist.cases;
      const anyDone = nextChecklist.theory || nextChecklist.mcq || nextChecklist.tf || nextChecklist.cases;
      const nextStatus: LessonStatus = allDone
        ? 'completed'
        : anyDone && existing.status === 'not_started'
          ? 'in_progress'
          : existing.status;
      await updateLessonPatch(stt, { checklist: nextChecklist, status: nextStatus });
    },
    [updateLessonPatch]
  );

  const addCustomLesson = useCallback(
    async (input: {
      title: string;
      moduleCode: string;
      customModuleName?: string;
      customPrompt?: string;
    }): Promise<Lesson> => {
      const maxSttNum = lessonsRef.current.reduce((acc, l) => {
        const n = parseInt(l.stt, 10);
        return Number.isFinite(n) && n > acc ? n : acc;
      }, 321);
      const nextStt = String(Math.max(322, maxSttNum + 1)).padStart(3, '0');
      const normalizedModule = /^M\d{2}$/.test(input.moduleCode) ? input.moduleCode : 'MC';
      const customInModule = lessonsRef.current.filter(
        (l) => l.is_custom && l.lesson_code.startsWith(`${normalizedModule}.C`)
      ).length;
      const nextCode = `${normalizedModule}.C${String(customInModule + 1).padStart(2, '0')}`;
      const cleanPrompt = (input.customPrompt || '').trim();

      const newLesson: Lesson = {
        stt: nextStt,
        lesson_code: nextCode,
        block_code: '',
        title: input.title.trim(),
        theory_markdown: '',
        user_notes: '',
        status: 'not_started',
        sources: [],
        custom_prompt: cleanPrompt,
        use_custom_prompt: cleanPrompt.length > 0,
        theory_docs: [],
        clinical_pearls: '',
        theory_read_count: 0,
        mcq_completed_count: 0,
        case_completed_count: 0,
        is_uncertain: false,
        checklist: { ...DEFAULT_CHECKLIST },
        is_custom: true,
        is_core: isAdminRef.current,
        core_locked: false,
        custom_module_name: input.customModuleName?.trim() || undefined,
        updated_at: new Date().toISOString(),
      };

      const nextLessons = [...lessonsRef.current, newLesson];
      lessonsRef.current = nextLessons;
      setLessons(nextLessons);
      await syncLessonToCloud(newLesson);
      showToast(`Đã thêm bài học mới: STT ${nextStt} · ${nextCode} — ${newLesson.title}`, 'success');
      return newLesson;
    },
    [syncLessonToCloud, showToast]
  );

  const deleteCustomLesson = useCallback(
    async (stt: string) => {
      const target = lessonsRef.current.find((l) => l.stt === stt);
      if (!target || !target.is_custom || OFFICIAL_STT_SET.has(stt)) {
        showToast('Chỉ có thể xóa các bài tự thêm (STT 322+), không xóa 321 bài gốc.', 'error');
        return;
      }
      if (!isAdminRef.current && (target.is_core || target.core_locked)) {
        showToast('Bài học này thuộc Bản cứng Core của Admin — tài khoản Học viên không thể xóa.', 'error');
        return;
      }
      const nextLessons = lessonsRef.current.filter((l) => l.stt !== stt);
      lessonsRef.current = nextLessons;
      setLessons(nextLessons);

      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (client && activeUser && settingsRef.current.auto_sync_enabled !== false) {
        await client.from('lessons').delete().eq('user_id', activeUser.id).eq('stt', stt);
      }
      showToast(`Đã xóa bài tự thêm STT ${stt} (${target.title}).`, 'info');
    },
    [showToast]
  );

  // Question & Progress mutations (Append-Only on Core for Students, Full Control for Admin!)
  const upsertQuestions = useCallback(
    async (
      newQuestions: Question[]
    ): Promise<{ ok: boolean; savedCount: number; cloudTotal: number | null; error?: string; localSaved: boolean }> => {
      const adminNow = isAdminRef.current;
      const sanitized: Question[] = [];
      let blockedCount = 0;

      for (const q of newQuestions) {
        const isExistingCore =
          SEED_QUESTION_ID_SET.has(q.id) ||
          coreQuestionIdsRef.current.has(q.id) ||
          Boolean(questionsRef.current.find((ex) => ex.id === q.id)?.is_core);

        if (!adminNow && isExistingCore) {
          blockedCount += 1;
          continue;
        }
        const safeId = q.id && q.id.trim() ? q.id.trim() : generateId('q');
        sanitized.push({
          ...q,
          id: safeId,
          is_core: adminNow ? true : false,
          created_at: q.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      if (blockedCount > 0 && sanitized.length === 0) {
        const msg = 'Không thể sửa hoặc ghi đè câu hỏi thuộc Bản cứng Core của Admin! Bạn chỉ có thể thêm câu mới.';
        showToast(msg, 'error');
        return { ok: false, savedCount: 0, cloudTotal: null, error: msg, localSaved: false };
      }
      if (sanitized.length === 0) {
        return { ok: true, savedCount: 0, cloudTotal: null, localSaved: true };
      }

      const map = new Map(questionsRef.current.map((q) => [q.id, q]));
      for (const q of sanitized) {
        map.set(q.id, q);
      }
      const nextAll = Array.from(map.values());
      questionsRef.current = nextAll;
      setQuestions(nextAll);

      // Immediately persist questions into IndexedDB (3s timeout-safe, never blocks Supabase Write-Through)
      const localSaved = await idbSet(STORAGE_KEYS.QUESTIONS, nextAll);
      if (!localSaved) {
        console.warn('IndexedDB save skipped/failed for questions; proceeding with Supabase Write-Through.');
      }
      for (const q of sanitized) pendingQuestionIdsRef.current.add(q.id);
      persistPendingQueues();

      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (!client || !activeUser) {
        return {
          ok: false,
          savedCount: 0,
          cloudTotal: null,
          error: '[upsert:questions] Chưa đăng nhập tài khoản Cloud.',
          localSaved,
        };
      }

      // Write-Through: ALWAYS write directly to Supabase when logged in (never blocked by auto_sync_enabled!)
      const jwt = await ensureFreshJwt(client, 'upsert:questions');
      if (!jwt.ok) {
        const errMsg = jwt.error || '[upsert:questions] Phiên JWT đã hết hạn.';
        setSyncError(errMsg);
        setSyncState('error');
        return { ok: false, savedCount: 0, cloudTotal: null, error: errMsg, localSaved };
      }

      setSyncState('syncing');
      let confirmedCount = 0;
      let firstError: string | null = null;
      try {
        for (let i = 0; i < sanitized.length; i += 50) {
          const chunk = sanitized.slice(i, i + 50);
          const { data, error } = await client
            .from('questions')
            .upsert(
              chunk.map((q) => ({
                user_id: activeUser.id,
                id: q.id,
                lesson_stt: q.lesson_stt,
                type: q.type,
                stem: q.stem,
                payload: q.payload,
                source_citation: q.reference || q.source_citation || '',
                difficulty: q.difficulty || 'medium',
                updated_at: q.updated_at || new Date().toISOString(),
              })),
              { onConflict: 'user_id,id' }
            )
            .select('id');

          if (error) {
            if (!firstError) firstError = formatSupabaseError('upsert:questions', error);
          } else if (!Array.isArray(data) || data.length !== chunk.length) {
            const returned = Array.isArray(data) ? data.length : 0;
            if (!firstError) {
              firstError = `[upsert:questions] Supabase chỉ xác nhận ${returned}/${chunk.length} câu (có thể bị RLS chặn).`;
            }
          } else {
            confirmedCount += data.length;
            for (const q of chunk) pendingQuestionIdsRef.current.delete(q.id);
          }
        }
      } catch (err) {
        if (!firstError) firstError = formatSupabaseError('upsert:questions', err);
      }

      persistPendingQueues();
      const cloudTotal = await fetchExactCloudQuestionCount(client, activeUser.id);
      if (cloudTotal !== null) setCloudQuestionCount(cloudTotal);

      if (firstError || confirmedCount < sanitized.length) {
        const errMsg = firstError || `[upsert:questions] Chỉ lưu được ${confirmedCount}/${sanitized.length} câu lên Cloud.`;
        setSyncError(errMsg);
        setSyncState('error');
        return { ok: false, savedCount: confirmedCount, cloudTotal, error: errMsg, localSaved };
      }

      setSyncError(null);
      setSyncState('synced');
      setLastSyncedAt(new Date().toISOString());
      return { ok: true, savedCount: confirmedCount, cloudTotal, localSaved };
    },
    [persistPendingQueues, showToast, warnStorageQuotaExceeded]
  );

  const deleteQuestion = useCallback(
    async (questionId: string) => {
      const deletedAt = new Date().toISOString();
      const nextAll = questionsRef.current.filter((q) => q.id !== questionId);
      questionsRef.current = nextAll;
      setQuestions(nextAll);
      pendingQuestionIdsRef.current.delete(questionId);

      // Persist tombstone locally & in user_settings so deleted question never resurrects across devices
      const nextDeletedMap: Record<string, string> = {
        ...(settingsRef.current.deleted_question_ids || {}),
        [questionId]: deletedAt,
      };
      const nextSettings: UserSettings = {
        ...settingsRef.current,
        deleted_question_ids: nextDeletedMap,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      pendingSettingsSyncRef.current = true;

      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (client && activeUser) {
        const jwt = await ensureFreshJwt(client, 'delete:questions');
        if (!jwt.ok) {
          pendingDeletedQIdsRef.current.add(questionId);
          persistPendingQueues();
          setSyncError(jwt.error || '[delete:questions] Phiên JWT hết hạn.');
          setSyncState('error');
          return;
        }
        setSyncState('syncing');
        try {
          const { error: delErr } = await client
            .from('questions')
            .delete()
            .eq('user_id', activeUser.id)
            .eq('id', questionId);
          if (delErr) {
            pendingDeletedQIdsRef.current.add(questionId);
          } else {
            pendingDeletedQIdsRef.current.delete(questionId);
          }

          const isOwnerNow = isOwnerEmail(activeUser.email);
          const studyPlanWithProfile = {
            ...(nextSettings.study_plan || DEFAULT_SETTINGS.study_plan),
            _ui_profile: {
              display_name: nextSettings.display_name || '',
              school_cohort: nextSettings.school_cohort || '',
              avatar_url: nextSettings.avatar_url || '',
              bg_preset: nextSettings.bg_preset || 'hmu-clean',
              bg_image_url: nextSettings.bg_image_url || '',
              bg_opacity: nextSettings.bg_opacity ?? 88,
              ai_feedback_rules: nextSettings.ai_feedback_rules || [],
              legal_consent_at: nextSettings.legal_consent_at || '',
              ...(isOwnerNow && nextSettings.vietqr_config ? { vietqr_config: nextSettings.vietqr_config } : {}),
              lesson_highlights: nextSettings.lesson_highlights || {},
              lesson_clozes: nextSettings.lesson_clozes || {},
              hidden_question_ids: nextSettings.hidden_question_ids || [],
              deleted_question_ids: nextDeletedMap,
              enable_google_search_grounding: nextSettings.enable_google_search_grounding !== false,
            },
          };
          const { error: setErr } = await client.from('user_settings').upsert(
            {
              user_id: activeUser.id,
              exam_date: nextSettings.exam_date,
              daily_goal: nextSettings.daily_goal,
              gemini_model: nextSettings.gemini_model,
              global_master_prompt: nextSettings.global_master_prompt || '',
              auto_sync_enabled: true,
              study_plan: studyPlanWithProfile,
              updated_at: deletedAt,
            },
            { onConflict: 'user_id' }
          );
          if (setErr) {
            setSyncError(formatSupabaseError('upsert:user_settings', setErr));
            setSyncState('error');
          } else {
            pendingSettingsSyncRef.current = false;
            setSyncError(null);
            setSyncState('synced');
            setLastSyncedAt(new Date().toISOString());
          }
        } catch (err) {
          pendingDeletedQIdsRef.current.add(questionId);
          setSyncError(formatSupabaseError('delete:questions', err));
          setSyncState('error');
        }
      } else {
        pendingDeletedQIdsRef.current.add(questionId);
      }
    },
    []
  );

  // Atomic bulk delete: 1 React state update + 1 tombstone merge + chunked Supabase .in() delete + 1 settings upsert
  const deleteQuestionsBatch = useCallback(
    async (ids: string[]): Promise<{ deletedCount: number; syncedToCloud: boolean }> => {
      const uniqueIds = Array.from(new Set(ids.map((id) => String(id || '').trim()).filter(Boolean)));
      if (uniqueIds.length === 0) return { deletedCount: 0, syncedToCloud: true };

      const idSet = new Set(uniqueIds);
      const deletedAt = new Date().toISOString();

      // 1. Single React state & localStorage update for questions
      const nextAll = questionsRef.current.filter((q) => !idSet.has(q.id));
      questionsRef.current = nextAll;
      setQuestions(nextAll);
      void idbSet(STORAGE_KEYS.QUESTIONS, nextAll);

      // Clean pending upsert queue for deleted IDs
      for (const id of uniqueIds) pendingQuestionIdsRef.current.delete(id);

      // 2. Single atomic tombstone merge into deleted_question_ids
      const nextDeletedMap: Record<string, string> = {
        ...(settingsRef.current.deleted_question_ids || {}),
      };
      for (const id of uniqueIds) {
        nextDeletedMap[id] = deletedAt;
      }
      const nextSettings: UserSettings = {
        ...settingsRef.current,
        deleted_question_ids: nextDeletedMap,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      safeSetLocalStorageItem(
        STORAGE_KEYS.SETTINGS,
        JSON.stringify(nextSettings),
        warnStorageQuotaExceeded
      );

      for (const id of uniqueIds) pendingDeletedQIdsRef.current.add(id);
      pendingSettingsSyncRef.current = true;
      persistPendingQueues();

      // 3. Push to Supabase in chunks of 100 + 1 single user_settings upsert
      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (!client || !activeUser) {
        return { deletedCount: uniqueIds.length, syncedToCloud: false };
      }

      const jwt = await ensureFreshJwt(client, 'delete:questions');
      if (!jwt.ok) {
        setSyncError(jwt.error || '[delete:questions] Phiên JWT hết hạn.');
        setSyncState('error');
        return { deletedCount: uniqueIds.length, syncedToCloud: false };
      }

      setSyncState('syncing');
      let anyError: string | null = null;
      try {
        for (let i = 0; i < uniqueIds.length; i += 100) {
          const chunk = uniqueIds.slice(i, i + 100);
          const { error: delErr } = await client
            .from('questions')
            .delete()
            .eq('user_id', activeUser.id)
            .in('id', chunk);
          if (delErr) {
            anyError = formatSupabaseError('delete:questions', delErr);
          } else {
            for (const id of chunk) pendingDeletedQIdsRef.current.delete(id);
          }
        }

        const isOwnerNow = isOwnerEmail(activeUser.email);
        const studyPlanWithProfile = {
          ...(nextSettings.study_plan || DEFAULT_SETTINGS.study_plan),
          _ui_profile: {
            display_name: nextSettings.display_name || '',
            school_cohort: nextSettings.school_cohort || '',
            avatar_url: nextSettings.avatar_url || '',
            bg_preset: nextSettings.bg_preset || 'hmu-clean',
            bg_image_url: nextSettings.bg_image_url || '',
            bg_opacity: nextSettings.bg_opacity ?? 88,
            ai_feedback_rules: nextSettings.ai_feedback_rules || [],
            legal_consent_at: nextSettings.legal_consent_at || '',
            ...(isOwnerNow && nextSettings.vietqr_config ? { vietqr_config: nextSettings.vietqr_config } : {}),
            lesson_highlights: nextSettings.lesson_highlights || {},
            lesson_clozes: nextSettings.lesson_clozes || {},
            hidden_question_ids: nextSettings.hidden_question_ids || [],
            deleted_question_ids: nextDeletedMap,
            enable_google_search_grounding: nextSettings.enable_google_search_grounding === true,
          },
        };
        const { error: setErr } = await client.from('user_settings').upsert(
          {
            user_id: activeUser.id,
            exam_date: nextSettings.exam_date,
            daily_goal: nextSettings.daily_goal,
            gemini_model: nextSettings.gemini_model,
            global_master_prompt: nextSettings.global_master_prompt || '',
            auto_sync_enabled: true,
            study_plan: studyPlanWithProfile,
            updated_at: deletedAt,
          },
          { onConflict: 'user_id' }
        );
        if (setErr) {
          anyError = anyError || formatSupabaseError('upsert:user_settings', setErr);
        } else {
          pendingSettingsSyncRef.current = false;
        }
      } catch (err) {
        anyError = formatSupabaseError('delete:questions', err);
      }

      persistPendingQueues();
      if (anyError) {
        setSyncError(anyError);
        setSyncState('error');
        showToast('Đã xóa trên máy, chưa lên Cloud — sẽ tự đồng bộ lại.', 'info');
        return { deletedCount: uniqueIds.length, syncedToCloud: false };
      }

      const exactAfterDel = await fetchExactCloudQuestionCount(client, activeUser.id);
      if (exactAfterDel !== null) setCloudQuestionCount(exactAfterDel);
      setSyncError(null);
      setSyncState('synced');
      setLastSyncedAt(new Date().toISOString());
      return { deletedCount: uniqueIds.length, syncedToCloud: true };
    },
    [persistPendingQueues, showToast]
  );

  const syncProgressToCloud = useCallback(async (item: UserQuestionProgress) => {
    const client = getSupabaseClient();
    const activeUser = userRef.current;
    if (!client || !activeUser || settingsRef.current.auto_sync_enabled === false) {
      pendingProgressIdsRef.current.add(item.question_id);
      return;
    }
    setSyncState('syncing');
    try {
      const { error } = await client.from('user_question_progress').upsert(
        {
          user_id: activeUser.id,
          ...item,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,question_id' }
      );
      if (error) {
        pendingProgressIdsRef.current.add(item.question_id);
        setSyncError(formatSupabaseError('upsert:user_question_progress', error));
        setSyncState('error');
      } else {
        pendingProgressIdsRef.current.delete(item.question_id);
        setSyncError(null);
        setSyncState('synced');
        setLastSyncedAt(new Date().toISOString());
      }
    } catch (err) {
      pendingProgressIdsRef.current.add(item.question_id);
      setSyncError(formatSupabaseError('upsert:user_question_progress', err));
      setSyncState('error');
    }
  }, []);

  const recordAnswer = useCallback(
    async (questionId: string, lessonStt: string, isCorrect: boolean) => {
      const nextRecord = calculateNextProgress(
        progressRef.current[questionId],
        questionId,
        lessonStt,
        isCorrect
      );
      const nextMap = { ...progressRef.current, [questionId]: nextRecord };
      progressRef.current = nextMap;
      setProgress(nextMap);
      bumpTodayActivity(1);
      await syncProgressToCloud(nextRecord);
      return nextRecord;
    },
    [syncProgressToCloud, bumpTodayActivity]
  );

  const rateAnkiCard = useCallback(
    async (questionId: string, rating: AnkiRating) => {
      const cur = progressRef.current[questionId];
      if (!cur) return null;
      const nextRecord = rateCardAnki(cur, rating);
      const nextMap = { ...progressRef.current, [questionId]: nextRecord };
      progressRef.current = nextMap;
      setProgress(nextMap);
      bumpTodayActivity(1);
      await syncProgressToCloud(nextRecord);
      return nextRecord;
    },
    [syncProgressToCloud, bumpTodayActivity]
  );

  const toggleBookmark = useCallback(
    async (questionId: string, lessonStt: string) => {
      const cur = progressRef.current[questionId] ?? {
        question_id: questionId,
        lesson_stt: lessonStt,
        attempts: 0,
        correct_count: 0,
        wrong_count: 0,
        consecutive_correct: 0,
        leitner_box: 1,
        ease_factor: 2.5,
        interval_days: 1,
        next_review_at: null,
        last_answered_at: null,
        last_is_correct: null,
        is_bookmarked: false,
        needs_review: false,
      };
      const nextRecord: UserQuestionProgress = { ...cur, is_bookmarked: !cur.is_bookmarked };
      const nextMap = { ...progressRef.current, [questionId]: nextRecord };
      progressRef.current = nextMap;
      setProgress(nextMap);
      await syncProgressToCloud(nextRecord);
    },
    [syncProgressToCloud]
  );

  const saveExamSession = useCallback(async (session: ExamSession) => {
    setExamSessions((prev) => [session, ...prev]);
    const client = getSupabaseClient();
    const activeUser = userRef.current;
    if (client && activeUser && settingsRef.current.auto_sync_enabled !== false) {
      await client.from('exam_sessions').upsert(
        {
          user_id: activeUser.id,
          id: session.id,
          title: session.title,
          lesson_stts: session.lesson_stts,
          total_questions: session.total_questions,
          correct_questions: session.correct_questions,
          score_percent: session.score_percent,
          duration_seconds: session.duration_seconds,
          details: session.details,
          completed_at: session.completed_at,
        },
        { onConflict: 'user_id,id' }
      );
    }
  }, []);

  const updateSettings = useCallback(async (patch: Partial<UserSettings>) => {
    const isOwnerNow = isOwnerEmail(userRef.current?.email);
    const safePatch: Partial<UserSettings> = { ...patch };
    if (!isOwnerNow) {
      // Security: non-owner clients can NEVER self-escalate role, plan, or Admin VietQR config!
      delete safePatch.role;
      delete safePatch.plan;
      delete safePatch.vietqr_config;
    }

    const nextSettings: UserSettings = { ...settingsRef.current, ...safePatch };
    settingsRef.current = nextSettings;
    setSettings(nextSettings);

    if (safePatch.auto_sync_enabled === false && userRef.current) {
      setSyncState('offline');
    }

    const client = getSupabaseClient();
    const activeUser = userRef.current;
    if (client && activeUser) {
      const studyPlanWithProfile = {
        ...(nextSettings.study_plan || DEFAULT_SETTINGS.study_plan),
        _ui_profile: {
          display_name: nextSettings.display_name || '',
          school_cohort: nextSettings.school_cohort || '',
          avatar_url: nextSettings.avatar_url || '',
          bg_preset: nextSettings.bg_preset || 'hmu-clean',
          bg_image_url: nextSettings.bg_image_url || '',
          bg_opacity: nextSettings.bg_opacity ?? 88,
          ai_feedback_rules: nextSettings.ai_feedback_rules || [],
          legal_consent_at: nextSettings.legal_consent_at || '',
          ...(isOwnerNow && nextSettings.vietqr_config ? { vietqr_config: nextSettings.vietqr_config } : {}),
          lesson_highlights: nextSettings.lesson_highlights || {},
          lesson_clozes: nextSettings.lesson_clozes || {},
          hidden_question_ids: nextSettings.hidden_question_ids || [],
          deleted_question_ids: nextSettings.deleted_question_ids || {},
          enable_google_search_grounding: nextSettings.enable_google_search_grounding !== false,
        },
      };
      try {
        let res = await client.from('user_settings').upsert(
          {
            user_id: activeUser.id,
            exam_date: nextSettings.exam_date,
            daily_goal: nextSettings.daily_goal,
            gemini_model: nextSettings.gemini_model,
            global_master_prompt: nextSettings.global_master_prompt || '',
            auto_sync_enabled: nextSettings.auto_sync_enabled !== false,
            study_plan: studyPlanWithProfile,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
        if (res.error && isMissingColumnError(res.error)) {
          res = await client.from('user_settings').upsert(
            {
              user_id: activeUser.id,
              exam_date: nextSettings.exam_date,
              daily_goal: nextSettings.daily_goal,
              gemini_model: nextSettings.gemini_model,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          );
        }
        if (res.error) {
          pendingSettingsSyncRef.current = true;
          persistPendingQueues();
          setSyncError(formatSupabaseError('upsert:user_settings', res.error));
          setSyncState('error');
        } else {
          pendingSettingsSyncRef.current = false;
          persistPendingQueues();
          setSyncError(null);
          setLastSyncedAt(new Date().toISOString());
          // When user turns background auto-sync back ON, immediately flush & pull!
          if (safePatch.auto_sync_enabled === true) {
            void flushPendingSync().then((fRes) => {
              if (fRes.ok && userRef.current) void pullOrSeedCloudData(userRef.current, { force: true });
            });
          }
        }
      } catch (err) {
        pendingSettingsSyncRef.current = true;
        setSyncError(formatSupabaseError('upsert:user_settings', err));
        setSyncState('error');
      }
    } else if (nextSettings.auto_sync_enabled !== false) {
      pendingSettingsSyncRef.current = true;
      persistPendingQueues();
    }
  }, [flushPendingSync, persistPendingQueues, pullOrSeedCloudData]);

  const toggleHideQuestion = useCallback(
    async (questionId: string) => {
      const existing = settingsRef.current.hidden_question_ids || [];
      const isHidden = existing.includes(questionId);
      const nextHidden = isHidden
        ? existing.filter((id) => id !== questionId)
        : [...existing, questionId];
      await updateSettings({ hidden_question_ids: nextHidden });
      showToast(
        isHidden
          ? 'Đã bỏ ẩn câu hỏi và hiển thị lại trong danh sách ôn.'
          : 'Đã ẩn câu hỏi khỏi danh sách ôn (vẫn giữ nguyên % tiến độ & đồng bộ Cloud).',
        'info'
      );
    },
    [updateSettings, showToast]
  );

  const addAiFeedbackRule = useCallback(
    async (rule: string) => {
      const cleaned = rule.trim();
      if (!cleaned) return;
      const existing = settingsRef.current.ai_feedback_rules || [];
      if (existing.some((r) => r.toLowerCase() === cleaned.toLowerCase())) return;
      const nextRules = [cleaned, ...existing].slice(0, 60);
      await updateSettings({ ai_feedback_rules: nextRules });
    },
    [updateSettings]
  );

  const removeAiFeedbackRule = useCallback(
    async (index: number) => {
      const existing = settingsRef.current.ai_feedback_rules || [];
      const nextRules = existing.filter((_, i) => i !== index);
      await updateSettings({ ai_feedback_rules: nextRules });
      showToast('Đã xóa quy tắc khỏi bộ nhớ AI.', 'info');
    },
    [updateSettings, showToast]
  );

  const submitQuestionReport = useCallback(
    async (
      questionId: string,
      lessonStt: string,
      reason: string,
      meta?: Partial<QuestionReport>
    ): Promise<QuestionReport> => {
      const report: QuestionReport = {
        id: generateId('rpt'),
        question_id: questionId,
        lesson_stt: lessonStt,
        reason: reason.trim(),
        status: meta?.status || 'open',
        reporter_email: userRef.current?.email || 'local-user',
        created_at: new Date().toISOString(),
        question_stem: meta?.question_stem,
        sub_question_id: meta?.sub_question_id,
        ai_verdict: meta?.ai_verdict,
        ai_headline: meta?.ai_headline,
        ai_analysis: meta?.ai_analysis,
        ai_reference: meta?.ai_reference,
        changes_summary: meta?.changes_summary,
        proposed_question: meta?.proposed_question ?? null,
        lesson_learned_rule: meta?.lesson_learned_rule,
        applied_fix: Boolean(meta?.applied_fix),
      };
      setQuestionReports((prev) => {
        const next = [report, ...prev];
        reportsRef.current = next;
        return next;
      });
      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (client && activeUser) {
        await client.from('question_reports').insert({
          id: report.id,
          user_id: activeUser.id,
          reporter_email: report.reporter_email,
          question_id: report.question_id,
          lesson_stt: report.lesson_stt,
          reason: encodeReportReasonForCloud(report),
          status: report.status,
        });
      }
      if (!meta?.ai_verdict) {
        showToast('Đã gửi phản biện / góp ý câu hỏi về hệ thống Admin kiểm duyệt. Cảm ơn bạn!', 'success');
      }
      return report;
    },
    [showToast]
  );

  const updateQuestionReport = useCallback(
    async (reportId: string, patch: Partial<QuestionReport>) => {
      let updatedReport: QuestionReport | null = null;
      setQuestionReports((prev) => {
        const next = prev.map((r) => {
          if (r.id !== reportId) return r;
          updatedReport = { ...r, ...patch };
          return updatedReport;
        });
        reportsRef.current = next;
        return next;
      });
      const client = getSupabaseClient();
      if (client && userRef.current && updatedReport) {
        const rep = updatedReport as QuestionReport;
        await client
          .from('question_reports')
          .update({
            reason: encodeReportReasonForCloud(rep),
            status: rep.status,
            ...(rep.status === 'resolved'
              ? { resolved_at: rep.resolved_at || new Date().toISOString() }
              : {}),
          })
          .eq('id', reportId);
      }
    },
    []
  );

  const applyReportFix = useCallback(
    async (
      reportId: string,
      overrideQuestion?: Question | null,
      overrideRule?: string
    ): Promise<boolean> => {
      const target = reportsRef.current.find((r) => r.id === reportId);
      const revised = overrideQuestion ?? target?.proposed_question ?? null;
      if (!revised) {
        showToast('Báo lỗi này chưa có bản đề xuất sửa câu hỏi từ AI.', 'error');
        return false;
      }

      await upsertQuestions([revised]);

      const ruleToLearn = (overrideRule ?? target?.lesson_learned_rule ?? '').trim();
      if (ruleToLearn) {
        await addAiFeedbackRule(ruleToLearn);
      }

      if (target) {
        await updateQuestionReport(reportId, {
          status: 'resolved',
          applied_fix: true,
          proposed_question: revised,
          lesson_learned_rule: ruleToLearn || target.lesson_learned_rule,
          resolved_at: new Date().toISOString(),
        });
      }

      showToast(
        ruleToLearn
          ? 'Đã cập nhật câu hỏi chuẩn mới lên Cloud & lưu bài học rút ra cho AI!'
          : 'Đã cập nhật câu hỏi chuẩn mới lên Cloud!',
        'success'
      );
      return true;
    },
    [upsertQuestions, addAiFeedbackRule, updateQuestionReport, showToast]
  );

  const resolveQuestionReport = useCallback(
    async (reportId: string) => {
      await updateQuestionReport(reportId, {
        status: 'resolved',
        resolved_at: new Date().toISOString(),
      });
      showToast('Đã đánh dấu xử lý xong phản hồi.', 'success');
    },
    [updateQuestionReport, showToast]
  );

  // Device removal (30-day swap limit to prevent account sharing)
  const removeDevice = useCallback(
    async (deviceId: string): Promise<{ error?: string }> => {
      const lastSwap = settingsRef.current.device_swap_last_at;
      const isAdminRole = isOwnerEmail(userRef.current?.email);
      if (!isAdminRole && lastSwap) {
        const daysSince = (Date.now() - new Date(lastSwap).getTime()) / (1000 * 60 * 60 * 24);
        if (daysSince < 30) {
          const left = Math.ceil(30 - daysSince);
          return {
            error: `Mỗi tài khoản chỉ được đổi thiết bị 1 lần mỗi 30 ngày (còn ${left} ngày nữa).`,
          };
        }
      }

      setDevices((prev) => prev.filter((d) => d.device_id !== deviceId));
      setDeviceLimitBlocked(false);
      await updateSettings({ device_swap_last_at: new Date().toISOString() });

      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (client && activeUser) {
        await client.from('user_devices').delete().eq('user_id', activeUser.id).eq('device_id', deviceId);
        await registerDeviceAndSession(activeUser);
      }
      showToast('Đã gỡ thiết bị cũ thành công.', 'success');
      return {};
    },
    [updateSettings, registerDeviceAndSession, showToast]
  );

  // VietQR Payment Order creation
  const createPaymentOrder = useCallback(
    async (plan: Exclude<SubscriptionPlan, 'free'>, months: 3 | 6 | 12): Promise<PaymentOrder> => {
      const code = `HMU${Math.floor(100000 + Math.random() * 900000)}`;
      const amount_vnd = PLAN_CONFIGS[plan].pricesVnd[months];
      const order: PaymentOrder = {
        order_code: code,
        user_email: userRef.current?.email || 'khach@hmu.edu.vn',
        plan,
        duration_months: months,
        amount_vnd,
        status: 'PENDING',
        created_at: new Date().toISOString(),
      };
      setPaymentOrders((prev) => [order, ...prev]);

      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (client && activeUser) {
        await client.from('payment_orders').insert({
          order_code: order.order_code,
          user_id: activeUser.id,
          user_email: order.user_email,
          plan: order.plan,
          duration_months: order.duration_months,
          amount_vnd: order.amount_vnd,
          status: 'PENDING',
        });
      }
      return order;
    },
    []
  );

  const confirmOrderPaidLocally = useCallback(
    async (orderCode: string) => {
      if (!isOwnerEmail(userRef.current?.email)) {
        showToast('Chỉ tài khoản Chủ hệ thống (Admin) mới có quyền duyệt đơn thủ công.', 'error');
        return;
      }
      const target = paymentOrders.find((o) => o.order_code === orderCode);
      if (!target) return;
      const now = new Date().toISOString();
      setPaymentOrders((prev) =>
        prev.map((o) => (o.order_code === orderCode ? { ...o, status: 'PAID', paid_at: now } : o))
      );
      await updateSettings({ plan: target.plan });

      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (client && activeUser) {
        await client
          .from('payment_orders')
          .update({ status: 'PAID', paid_at: now })
          .eq('order_code', orderCode);
        await client.from('user_subscriptions').upsert(
          {
            user_id: activeUser.id,
            email: activeUser.email || '',
            plan: target.plan,
            ai_quota_monthly: PLAN_CONFIGS[target.plan].aiQuotaMonthly,
            updated_at: now,
          },
          { onConflict: 'user_id' }
        );
      }
      showToast(`Đã xác nhận thanh toán đơn ${orderCode} và kích hoạt gói ${target.plan.toUpperCase()}!`, 'success');
    },
    [paymentOrders, updateSettings, showToast]
  );

  const submitLeaderboardScore = useCallback(
    async (entry: Omit<LeaderboardEntry, 'id' | 'created_at'>) => {
      const full: LeaderboardEntry = {
        ...entry,
        id: generateId('lb'),
        created_at: new Date().toISOString(),
      };
      setLeaderboard((prev) =>
        [full, ...prev]
          .sort((a, b) => b.score_percent - a.score_percent || a.duration_seconds - b.duration_seconds)
          .slice(0, 30)
      );
      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (client && activeUser) {
        await client.from('mock_exam_leaderboard').insert({
          id: full.id,
          user_id: activeUser.id,
          display_name: full.display_name,
          school_cohort: full.school_cohort,
          exam_title: full.exam_title,
          score_percent: full.score_percent,
          total_questions: full.total_questions,
          duration_seconds: full.duration_seconds,
        });
      }
      showToast('Đã ghi danh kết quả vào Bảng xếp hạng Thi thử toàn quốc!', 'success');
    },
    [showToast]
  );

  const setGeminiApiKey = useCallback((key: string) => {
    const trimmed = key.replace(/[^\x20-\x7E]/g, '').trim();
    setGeminiApiKeyState(trimmed);
    try {
      if (trimmed) localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, trimmed);
      else localStorage.removeItem(STORAGE_KEYS.GEMINI_KEY);
    } catch {}
  }, []);

  const getLocalStorageUsageMb = useCallback((): number => measureLocalStorageMb(), []);

  const clearSecondaryLocalCache = useCallback((): { ok: boolean; freedMb: number; message: string } => {
    const pending = getPendingCount();
    if (pending > 0) {
      return {
        ok: false,
        freedMb: 0,
        message: `Còn ${pending} mục chưa đồng bộ lên Cloud — hãy đồng bộ xong trước khi dọn cache.`,
      };
    }
    const before = measureLocalStorageMb();
    try {
      const secondaryKeys: string[] = [];
      const legacyHeavyKeys = new Set<string>([
        STORAGE_KEYS.LESSONS,
        STORAGE_KEYS.QUESTIONS,
        STORAGE_KEYS.PROGRESS,
        STORAGE_KEYS.EXAMS,
        STORAGE_KEYS.ACTIVITY,
      ]);
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (
          k.startsWith('hmu_prep_backup_') ||
          k === 'hmu_prep_core_catalog_v1' ||
          k === 'hmu_discovered_gemini_models_v1' ||
          k === STORAGE_KEYS.SEC_LOGS ||
          legacyHeavyKeys.has(k)
        ) {
          secondaryKeys.push(k);
        }
      }
      for (const k of secondaryKeys) localStorage.removeItem(k);
    } catch {}
    const after = measureLocalStorageMb();
    const freedMb = Number(Math.max(0, before - after).toFixed(2));
    return {
      ok: true,
      freedMb,
      message:
        freedMb > 0
          ? `Đã dọn ~${freedMb} MB cache thừa (giữ nguyên toàn bộ bài học, câu hỏi & phiên đăng nhập).`
          : 'Không có cache thừa đáng kể để dọn.',
    };
  }, [getPendingCount]);

  const exportFullBackup = useCallback((): FullBackupPayload => {
    return {
      version: '2.0.0',
      exported_at: new Date().toISOString(),
      lessons: lessonsRef.current,
      questions: questionsRef.current,
      progress: progressRef.current,
      exam_sessions: examSessions,
      settings: settingsRef.current,
      study_activity: activityRef.current,
      question_reports: questionReports,
    };
  }, [examSessions, questionReports]);

  // Cloud-backed full export: fetches 100% paged questions from Supabase (.range) + merges unsynced local items
  const exportFullBackupWithCloud = useCallback(async (): Promise<FullBackupPayload> => {
    const base = exportFullBackup();
    const client = getSupabaseClient();
    const activeUser = userRef.current;
    if (!client || !activeUser) return base;

    try {
      const jwt = await ensureFreshJwt(client, 'export:session');
      if (!jwt.ok) return base;

      const cloudQuestions: Question[] = [];
      const PAGE_SIZE = 1000;
      let from = 0;
      while (true) {
        const { data, error } = await client
          .from('questions')
          .select('*')
          .eq('user_id', activeUser.id)
          .order('id', { ascending: true })
          .range(from, from + PAGE_SIZE - 1);
        if (error || !Array.isArray(data)) break;
        for (const row of data as Record<string, unknown>[]) {
          cloudQuestions.push({
            id: String(row.id || ''),
            lesson_stt: String(row.lesson_stt || ''),
            type: row.type,
            stem: String(row.stem || ''),
            payload: row.payload,
            reference: String(row.source_citation || ''),
            source_citation: String(row.source_citation || ''),
            difficulty: (row.difficulty as Question['difficulty']) || 'medium',
            created_at: row.created_at ? String(row.created_at) : undefined,
            updated_at: row.updated_at ? String(row.updated_at) : undefined,
          } as Question);
        }
        if (data.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }

      if (cloudQuestions.length > 0) {
        const delMap = settingsRef.current.deleted_question_ids || {};
        const byId = new Map<string, Question>();
        for (const q of cloudQuestions) {
          if (q.id && !delMap[q.id]) byId.set(q.id, q);
        }
        for (const lq of base.questions) {
          if (!lq?.id || delMap[lq.id]) continue;
          const prev = byId.get(lq.id);
          const prevMs = prev?.updated_at ? new Date(prev.updated_at).getTime() : 0;
          const lqMs = lq.updated_at ? new Date(lq.updated_at).getTime() : 0;
          if (!prev || lqMs >= prevMs) byId.set(lq.id, lq);
        }
        return { ...base, questions: Array.from(byId.values()) };
      }
    } catch {
      // Fallback to local snapshot if offline
    }
    return base;
  }, [exportFullBackup]);

  const restoreFullBackup = useCallback(
    async (backup: FullBackupPayload) => {
      const mergedLessons = mergeWithSeedLessons(backup.lessons);
      lessonsRef.current = mergedLessons;
      setLessons(mergedLessons);
      if (Array.isArray(backup.questions)) setQuestions(backup.questions);
      if (backup.progress && typeof backup.progress === 'object') {
        progressRef.current = backup.progress;
        setProgress(backup.progress);
      }
      if (Array.isArray(backup.exam_sessions)) setExamSessions(backup.exam_sessions);
      if (backup.settings) {
        const nextS = { ...DEFAULT_SETTINGS, ...backup.settings };
        settingsRef.current = nextS;
        setSettings(nextS);
      }
      if (backup.study_activity) {
        activityRef.current = backup.study_activity;
        setStudyActivity(backup.study_activity);
      }
      if (Array.isArray(backup.question_reports)) setQuestionReports(backup.question_reports);

      const client = getSupabaseClient();
      const activeUser = userRef.current;
      if (client && activeUser && settingsRef.current.auto_sync_enabled !== false) {
        setSyncState('syncing');
        let res = await client.from('lessons').upsert(
          mergedLessons.map((l) => buildLessonCloudRow(activeUser.id, l, true)),
          { onConflict: 'user_id,stt' }
        );
        if (res.error && isMissingColumnError(res.error)) {
          await client.from('lessons').upsert(
            mergedLessons.map((l) => buildLessonCloudRow(activeUser.id, l, false)),
            { onConflict: 'user_id,stt' }
          );
        }
        if (Array.isArray(backup.questions) && backup.questions.length > 0) {
          await client.from('questions').upsert(
            backup.questions.map((q) => ({
              user_id: activeUser.id,
              id: q.id,
              lesson_stt: q.lesson_stt,
              type: q.type,
              stem: q.stem,
              payload: q.payload,
              source_citation: q.reference || q.source_citation || '',
              difficulty: q.difficulty || 'medium',
            })),
            { onConflict: 'user_id,id' }
          );
        }
        setSyncState('synced');
        setLastSyncedAt(new Date().toISOString());
      }
      showToast('Đã khôi phục toàn bộ dữ liệu thành công!', 'success');
    },
    [showToast]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try { localStorage.setItem(STORAGE_KEYS.THEME, next); } catch {}
      return next;
    });
  }, []);

  const openAiTutor = useCallback((ctx?: AiTutorContext) => {
    setTutorContext(ctx ?? null);
    setTutorOpen(true);
  }, []);

  const closeAiTutor = useCallback(() => {
    setTutorOpen(false);
  }, []);

  // SaaS 4-Tier Roles, Quota & Access (STRICT: Guests are NEVER Admin!)
  const isOwner = isOwnerEmail(user?.email);
  const isAdmin = Boolean(user && isOwner && settings.role !== 'student');
  isAdminRef.current = isAdmin;
  const plan: SubscriptionPlan = isAdmin ? 'ultra' : user ? settings.plan || 'free' : 'free';
  const planDef = PLAN_CONFIGS[plan];
  const isPro = isAdmin || plan !== 'free';
  const canUseNotebookLmSources = isAdmin || planDef.allowNotebookLmSources;
  const aiQuotaLimit = isAdmin ? -1 : planDef.aiQuotaMonthly;
  const aiQuotaUsed = Number(settings.ai_used_this_month || 0);
  const aiQuotaRemaining =
    isAdmin || geminiApiKey.trim().length > 0
      ? Number.POSITIVE_INFINITY
      : Math.max(0, aiQuotaLimit - aiQuotaUsed);

  const consumeAiQuota = useCallback((): boolean => {
    if (isAdmin || geminiApiKey.trim().length > 0) return true;
    const limit = PLAN_CONFIGS[settingsRef.current.plan || 'free'].aiQuotaMonthly;
    const used = Number(settingsRef.current.ai_used_this_month || 0);
    if (used >= limit) {
      showToast(
        limit === 0
          ? 'Gói PLUS không gồm lượt gọi AI server. Hãy nâng cấp gói PRO/ULTRA hoặc nhập Gemini API Key cá nhân trong Cài đặt.'
          : `Bạn đã dùng hết ${limit} lượt AI trong tháng này. Hãy nâng cấp gói cao hơn hoặc dùng API Key cá nhân.`,
        'error'
      );
      return false;
    }
    updateSettings({
      ai_used_this_month: used + 1,
      ai_quota_month: currentMonthKey(),
    });
    return true;
  }, [isAdmin, geminiApiKey, showToast, updateSettings]);

  const isLessonUnlocked = useCallback(
    (stt: string) => {
      if (isAdmin) return true;
      if (!OFFICIAL_STT_SET.has(stt)) return true; // Custom user lessons are always unlocked
      return parseInt(stt, 10) <= PLAN_CONFIGS[plan].maxUnlockedStt;
    },
    [isAdmin, plan]
  );

  // Derived maps
  const lessonMap = useMemo(() => new Map(lessons.map((l) => [l.stt, l])), [lessons]);

  const questionCountByLesson = useMemo(() => {
    const map = new Map<string, { total: number; mcq: number; tf: number; cases: number }>();
    for (const q of questions) {
      const cur = map.get(q.lesson_stt) ?? { total: 0, mcq: 0, tf: 0, cases: 0 };
      if (q.type === 'MCQ_SINGLE') {
        cur.mcq += 1;
        cur.total += 1;
      } else if (q.type === 'TRUE_FALSE_GROUP') {
        cur.tf += 1;
        cur.total += 1;
      } else if (q.type === 'CLINICAL_CASE') {
        cur.cases += 1;
        cur.total += q.payload.sub_questions.length;
      }
      map.set(q.lesson_stt, cur);
    }
    return map;
  }, [questions]);

  const hiddenQuestionIdSet = useMemo(
    () => new Set(settings.hidden_question_ids || []),
    [settings.hidden_question_ids]
  );

  // 4-Part × 25% Lesson Mastery Formula (0..100%, preserves % even when easy questions are hidden!)
  const lessonProgressByStt = useMemo(() => {
    const qBuckets = new Map<
      string,
      {
        mcqTotal: number;
        mcqCorrect: number;
        tfTotal: number;
        tfCorrect: number;
        caseSubTotal: number;
        caseSubCorrect: number;
      }
    >();

    for (const q of questions) {
      let bucket = qBuckets.get(q.lesson_stt);
      if (!bucket) {
        bucket = {
          mcqTotal: 0,
          mcqCorrect: 0,
          tfTotal: 0,
          tfCorrect: 0,
          caseSubTotal: 0,
          caseSubCorrect: 0,
        };
        qBuckets.set(q.lesson_stt, bucket);
      }
      if (q.type === 'MCQ_SINGLE') {
        bucket.mcqTotal += 1;
        const p = progress[q.id];
        if (p && (p.correct_count > 0 || p.last_is_correct === true)) {
          bucket.mcqCorrect += 1;
        }
      } else if (q.type === 'TRUE_FALSE_GROUP') {
        bucket.tfTotal += 1;
        const p = progress[q.id];
        if (p && (p.correct_count > 0 || p.last_is_correct === true)) {
          bucket.tfCorrect += 1;
        }
      } else if (q.type === 'CLINICAL_CASE') {
        const subs = q.payload?.sub_questions || [];
        for (const sq of subs) {
          bucket.caseSubTotal += 1;
          const p = progress[`${q.id}::${sq.id}`];
          if (p && (p.correct_count > 0 || p.last_is_correct === true)) {
            bucket.caseSubCorrect += 1;
          }
        }
      }
    }

    const map = new Map<string, number>();
    for (const l of lessons) {
      const b = qBuckets.get(l.stt);
      const theoryDone =
        l.status === 'completed' ||
        Boolean(l.checklist?.theory) ||
        (l.theory_read_count || 0) > 0;
      const theoryScore = theoryDone ? 25 : 0;

      const mcqScore =
        b && b.mcqTotal > 0
          ? (b.mcqCorrect / b.mcqTotal) * 25
          : l.checklist?.mcq || l.status === 'completed'
            ? 25
            : 0;

      const tfScore =
        b && b.tfTotal > 0
          ? (b.tfCorrect / b.tfTotal) * 25
          : l.checklist?.tf || l.status === 'completed'
            ? 25
            : 0;

      const caseScore =
        b && b.caseSubTotal > 0
          ? (b.caseSubCorrect / b.caseSubTotal) * 25
          : l.checklist?.cases || l.status === 'completed'
            ? 25
            : 0;

      const total = Math.min(100, Math.max(0, Math.round(theoryScore + mcqScore + tfScore + caseScore)));
      map.set(l.stt, total);
    }
    return map;
  }, [lessons, questions, progress]);

  const value = useMemo<AppContextValue>(
    () => ({
      lessons,
      questions,
      progress,
      examSessions,
      settings,
      studyActivity,
      questionReports,
      hydrated,
      isAdmin,
      plan,
      isPro,
      canUseNotebookLmSources,
      aiQuotaLimit,
      aiQuotaUsed,
      aiQuotaRemaining,
      consumeAiQuota,
      isLessonUnlocked,
      currentDeviceId,
      devices,
      deviceLimitBlocked,
      removeDevice,
      paymentOrders,
      createPaymentOrder,
      confirmOrderPaidLocally,
      securityLogs,
      logSecurityEvent,
      leaderboard,
      submitLeaderboardScore,
      lessonMap,
      questionCountByLesson,
      lessonProgressByStt,
      hiddenQuestionIdSet,
      supabaseConfigured: isSupabaseConfigured,
      authLoading,
      user,
      syncState,
      syncError,
      lastSyncedAt,
      cloudQuestionCount,
      clearSecondaryLocalCache,
      getLocalStorageUsageMb,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      unsyncedCount,
      signOut,
      forceCloudSync,
      updateLessonPatch,
      updateLessonTheory,
      updateLessonNotes,
      updateLessonStatus,
      incrementTheoryReadCount,
      incrementMcqCompletedCount,
      incrementCaseCompletedCount,
      toggleLessonUncertain,
      toggleLessonChecklist,
      addCustomLesson,
      deleteCustomLesson,
      upsertQuestions,
      deleteQuestion,
      deleteQuestionsBatch,
      recordAnswer,
      rateAnkiCard,
      toggleBookmark,
      toggleHideQuestion,
      saveExamSession,
      submitQuestionReport,
      updateQuestionReport,
      applyReportFix,
      resolveQuestionReport,
      addAiFeedbackRule,
      removeAiFeedbackRule,
      coreCatalogMeta,
      publishingCore,
      publishCoreCatalog,
      isCoreQuestion,
      updateSettings,
      geminiApiKey,
      setGeminiApiKey,
      exportFullBackup,
      exportFullBackupWithCloud,
      restoreFullBackup,
      theme,
      toggleTheme,
      zenMode,
      setZenMode,
      labValuesOpen,
      setLabValuesOpen,
      upgradeModalOpen,
      setUpgradeModalOpen,
      guideOpen,
      setGuideOpen,
      guideHighlight,
      triggerGuideHighlight,
      clearGuideHighlight,
      tutorOpen,
      tutorContext,
      openAiTutor,
      closeAiTutor,
      showToast,
    }),
    [
      lessons,
      questions,
      progress,
      examSessions,
      settings,
      studyActivity,
      questionReports,
      hydrated,
      isAdmin,
      plan,
      isPro,
      canUseNotebookLmSources,
      aiQuotaLimit,
      aiQuotaUsed,
      aiQuotaRemaining,
      consumeAiQuota,
      isLessonUnlocked,
      currentDeviceId,
      devices,
      deviceLimitBlocked,
      removeDevice,
      paymentOrders,
      createPaymentOrder,
      confirmOrderPaidLocally,
      securityLogs,
      logSecurityEvent,
      leaderboard,
      submitLeaderboardScore,
      lessonMap,
      questionCountByLesson,
      lessonProgressByStt,
      hiddenQuestionIdSet,
      authLoading,
      user,
      syncState,
      syncError,
      lastSyncedAt,
      cloudQuestionCount,
      clearSecondaryLocalCache,
      getLocalStorageUsageMb,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      unsyncedCount,
      signOut,
      forceCloudSync,
      updateLessonPatch,
      updateLessonTheory,
      updateLessonNotes,
      updateLessonStatus,
      incrementTheoryReadCount,
      incrementMcqCompletedCount,
      incrementCaseCompletedCount,
      toggleLessonUncertain,
      toggleLessonChecklist,
      addCustomLesson,
      deleteCustomLesson,
      upsertQuestions,
      deleteQuestion,
      deleteQuestionsBatch,
      recordAnswer,
      rateAnkiCard,
      toggleBookmark,
      toggleHideQuestion,
      saveExamSession,
      submitQuestionReport,
      updateQuestionReport,
      applyReportFix,
      resolveQuestionReport,
      addAiFeedbackRule,
      removeAiFeedbackRule,
      coreCatalogMeta,
      publishingCore,
      publishCoreCatalog,
      isCoreQuestion,
      updateSettings,
      geminiApiKey,
      setGeminiApiKey,
      exportFullBackup,
      exportFullBackupWithCloud,
      restoreFullBackup,
      theme,
      toggleTheme,
      zenMode,
      labValuesOpen,
      upgradeModalOpen,
      guideOpen,
      guideHighlight,
      triggerGuideHighlight,
      clearGuideHighlight,
      tutorOpen,
      tutorContext,
      openAiTutor,
      closeAiTutor,
      showToast,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      <ToastContext.Provider value={toasts}>{children}</ToastContext.Provider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
