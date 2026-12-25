'use client';

import React, { use, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Crown,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Flag,
  HelpCircle,
  ImagePlus,
  List,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Play,
  Plus,
  RotateCcw,
  Save,
  Shuffle,
  Stethoscope,
  StickyNote,
  Strikethrough,
  Trash2,
  Type,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, generateId, seededShuffle, validateBulkQuestionsJson } from '@/lib/utils';
import { buildSafeApiHeaders } from '@/lib/clinicalFetch';
import { uploadMedicalImage } from '@/lib/supabase';
import {
  LESSON_BATCH_ANGLES,
  buildCompressedBlacklist,
  filterDuplicateCandidates,
  findDuplicateQuestionIds,
} from '@/lib/questionDedup';
import {
  getMainTabTitle,
  getVisibleUserTabs,
  isMainTabDeleted,
  recordTabDeletionInDocs,
  upsertMainMetaInDocs,
} from '@/lib/theoryDocsSync';
import { MarkdownViewer } from '@/components/MarkdownViewer';
import { QuestionPracticeCard } from '@/components/QuestionPracticeCard';
import { ClinicalCaseView } from '@/components/ClinicalCaseView';
import { QuickLessonSwitcher } from '@/components/QuickLessonSwitcher';
import { ContentProtection } from '@/components/ContentProtection';
import {
  LessonHighlightToolbar,
  LessonHighlightsDrawer,
  loadLessonClozes,
  loadLessonHighlights,
  saveLessonClozes,
  saveLessonHighlights,
  type LessonClozeItem,
  type LessonHighlightItem,
  type SelectionPayload,
} from '@/components/LessonHighlightBar';
import { MedicalVisualAtlas } from '@/components/MedicalVisualAtlas';
import { isCchn128Lesson, getModuleCodeFromLessonCode, MODULE_MAP } from '@/data/curriculum_meta';
import type {
  ClinicalCaseQuestion,
  Lesson,
  LessonChecklist,
  LessonStatus,
  McqQuestion,
  TheoryDocTab,
  TrueFalseQuestion,
} from '@/types';

type DetailTab = 'theory' | 'quiz' | 'cases';
type AiActionMode = 'mcq_5' | 'tf_1' | 'case_1' | 'questions';
type PracticeSubset = 'all' | 'wrong';

function extractHighYieldMarkdown(md: string): string {
  const lines = md.split('\n');
  const kept: string[] = [];
  let inRefSection = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^##\s+(?:Phần\s*7[\.:]?\s*)?Tài liệu tham khảo/i.test(trimmed)) {
      inRefSection = true;
      continue;
    }
    if (inRefSection) continue;

    if (
      trimmed === '' ||
      /^#{1,4}\s+/.test(trimmed) ||
      trimmed.startsWith('>') ||
      trimmed.startsWith('|') ||
      trimmed.startsWith('![') ||
      /\*\*[^*]+\*\*/.test(trimmed)
    ) {
      kept.push(line);
    }
  }

  const collapsed = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return collapsed || md;
}

const DEFAULT_LESSON_001_PEARL = `**Kinh nghiệm đi buồng & Bẫy thi BSNT HMU:**
- **Gãy 1/3 giữa xương cánh tay:** Bắt buộc khám **vận động duỗi cổ tay – ngón tay** và cảm giác kẽ ngón I–II mu tay (TK quay) *trước và sau* khi nẹp bột.
- **Gãy cổ phẫu thuật xương cánh tay / Trật khớp vai:** Khám cảm giác **vùng cơ Delta** (TK nách) — rất hay bị bỏ sót khi chỉ hỏi "có tê ngón tay không".
- **Gãy xương thuyền:** Đau hố lào giải phẫu sau ngã chống bàn tay duỗi quá mức nhưng X-quang ban đầu bình thường → **vẫn phải bất động nẹp ngón cái và chụp lại sau 10–14 ngày hoặc MRI**, không bao giờ chẩn đoán "bong gân cổ tay" rồi cho về tay không.`;

export default function LessonDetailPage({ params }: { params: Promise<{ stt: string }> }) {
  const { stt } = use(params);
  const router = useRouter();
  const paddedStt = stt.padStart(3, '0');
  const {
    lessons,
    lessonMap,
    questions,
    progress,
    hiddenQuestionIdSet,
    user,
    syncState,
    syncError,
    unsyncedCount,
    forceCloudSync,
    exportFullBackupWithCloud,
    settings,
    geminiApiKey,
    isAdmin,
    zenMode,
    setZenMode,
    consumeAiQuota,
    isLessonUnlocked,
    updateLessonPatch,
    updateLessonTheory,
    updateLessonNotes,
    updateLessonStatus,
    incrementTheoryReadCount,
    incrementMcqCompletedCount,
    incrementCaseCompletedCount,
    toggleLessonUncertain,
    toggleLessonChecklist,
    deleteCustomLesson,
    upsertQuestions,
    deleteQuestionsBatch,
    updateSettings,
    openAiTutor,
    showToast,
  } = useApp();

  const lesson = lessonMap.get(paddedStt);
  const [activeTab, setActiveTab] = useState<DetailTab>('theory');
  const [highYieldMode, setHighYieldMode] = useState(false);
  const [quizFilter, setQuizFilter] = useState<'all' | 'MCQ_SINGLE' | 'TRUE_FALSE_GROUP'>('all');
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);

  // AMBOSS 3-Pane & Collapsible Controls
  const [switcherCollapsed, setSwitcherCollapsed] = useState(false);
  const [mobileSwitcherOpen, setMobileSwitcherOpen] = useState(false);
  const [statsCollapsed, setStatsCollapsed] = useState(true);

  // Multi-Tab Markdown Documents ("main" or tab id)
  const [activeDocTabId, setActiveDocTabId] = useState<string>('main');
  const [addingDocTab, setAddingDocTab] = useState(false);
  const [newDocTabTitle, setNewDocTabTitle] = useState('');
  const [newDocTabContent, setNewDocTabContent] = useState('');
  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);

  // Exclusive Clinical Pearls Editor (Admin)
  const [editingPearls, setEditingPearls] = useState(false);
  const [pearlsDraft, setPearlsDraft] = useState('');

  // Custom question counts & personalized focus topic for AI generation
  const [mcqAddCount, setMcqAddCount] = useState<number>(5);
  const [tfAddCount, setTfAddCount] = useState<number>(1);
  const [caseAddCount, setCaseAddCount] = useState<number>(1);
  const [questionFocusTopic, setQuestionFocusTopic] = useState<string>('');
  const [quizCreatorOpen, setQuizCreatorOpen] = useState(false);
  const [caseCreatorOpen, setCaseCreatorOpen] = useState(false);
  const [uworldTipDismissed, setUworldTipDismissed] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  // Reading UX: Font scale, Highlights, Selection-based Cloze Active Recall & Top Progress bar
  const [readingFontScale, setReadingFontScale] = useState<'sm' | 'md' | 'lg' | 'xl'>('md');
  const [readingProgressPct, setReadingProgressPct] = useState(0);
  const [highlights, setHighlights] = useState<LessonHighlightItem[]>([]);
  const [clozes, setClozes] = useState<LessonClozeItem[]>([]);
  const [clozeRevealTick, setClozeRevealTick] = useState<{ mode: 'reveal' | 'hide'; seq: number } | null>(null);
  const [moreToolsOpen, setMoreToolsOpen] = useState(false);
  const moreToolsRef = useRef<HTMLDivElement | null>(null);
  const theoryProseRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem('hmu_dismiss_uworld_tip_v1') === '1') {
        setUworldTipDismissed(true);
      }
      const savedScale = localStorage.getItem('hmu_reading_font_scale_v1');
      if (savedScale === 'sm' || savedScale === 'md' || savedScale === 'lg' || savedScale === 'xl') {
        setReadingFontScale(savedScale);
      }
      setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
    } catch {}
  }, []);

  useEffect(() => {
    if (!moreToolsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (moreToolsRef.current && !moreToolsRef.current.contains(e.target as Node)) {
        setMoreToolsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [moreToolsOpen]);

  const selectReadingFontScale = (next: 'sm' | 'md' | 'lg' | 'xl') => {
    setReadingFontScale(next);
    try {
      localStorage.setItem('hmu_reading_font_scale_v1', next);
    } catch {}
  };

  const dismissUworldTip = () => {
    setUworldTipDismissed(true);
    try {
      localStorage.setItem('hmu_dismiss_uworld_tip_v1', '1');
    } catch {}
  };

  // Practice control states
  const [shuffleActive, setShuffleActive] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [resetVersion, setResetVersion] = useState(0);
  const [practiceSubset, setPracticeSubset] = useState<'all' | 'wrong'>('all');
  const [showHiddenQuestions, setShowHiddenQuestions] = useState(false);
  const [sessionWrongIds, setSessionWrongIds] = useState<string[]>([]);

  // Inline Verbatim Markdown Editor state
  const [markdownEditorOpen, setMarkdownEditorOpen] = useState(false);
  const [draftTheory, setDraftTheory] = useState('');
  const [editorPreview, setEditorPreview] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const markdownEditorRef = useRef<HTMLDivElement | null>(null);

  // Auto-save Notes state
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSaveState, setNotesSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const notesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // AI generation state (Tab 2/3 questions & cases)
  const [aiLoading, setAiLoading] = useState<AiActionMode | null>(null);
  const [genProgress, setGenProgress] = useState<{ done: number; total: number } | null>(null);
  // Bulk Select & Delete state for Tab 2
  const [bulkSelectMode, setBulkSelectMode] = useState(false);
  const [selectedQIds, setSelectedQIds] = useState<Set<string>>(() => new Set());
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [cloudWriteBannerError, setCloudWriteBannerError] = useState<string | null>(null);

  // Per-lesson reading position memory (remembers exact scrollY, tab, doc tab, and case across visits)
  const LESSON_READING_POS_KEY = 'hmu_lesson_reading_pos_v1';
  const readingHydratedSttRef = useRef<string | null>(null);
  const pendingScrollYRef = useRef<number | null>(null);
  const [readingRestoreTick, setReadingRestoreTick] = useState(0);

  const readLessonReadingPos = (targetStt: string): {
    activeTab?: DetailTab;
    activeDocTabId?: string;
    activeCaseIdx?: number;
    scrollByTab?: Partial<Record<DetailTab, number>>;
  } | null => {
    try {
      const raw = localStorage.getItem(LESSON_READING_POS_KEY);
      if (!raw) return null;
      const map = JSON.parse(raw) as Record<string, {
        activeTab?: DetailTab;
        activeDocTabId?: string;
        activeCaseIdx?: number;
        scrollByTab?: Partial<Record<DetailTab, number>>;
      }>;
      return map?.[targetStt] || null;
    } catch {
      return null;
    }
  };

  const saveLessonReadingPos = (
    targetStt: string,
    tab: DetailTab,
    docTabId: string,
    caseIdx: number,
    scrollY: number
  ) => {
    try {
      const raw = localStorage.getItem(LESSON_READING_POS_KEY);
      const map = (raw ? JSON.parse(raw) : {}) as Record<string, {
        activeTab: DetailTab;
        activeDocTabId: string;
        activeCaseIdx: number;
        scrollByTab: Partial<Record<DetailTab, number>>;
        updatedAt: number;
      }>;
      const prev = map[targetStt];
      const nextScrollByTab: Partial<Record<DetailTab, number>> = {
        ...(prev?.scrollByTab || {}),
        [tab]: Math.max(0, Math.round(scrollY)),
      };
      map[targetStt] = {
        activeTab: tab,
        activeDocTabId: docTabId,
        activeCaseIdx: caseIdx,
        scrollByTab: nextScrollByTab,
        updatedAt: Date.now(),
      };
      localStorage.setItem(LESSON_READING_POS_KEY, JSON.stringify(map));
    } catch {}
  };

  const handleSelectDetailTab = (nextTab: DetailTab) => {
    if (!lesson || nextTab === activeTab) return;
    // Save current tab's exact scroll before switching
    saveLessonReadingPos(lesson.stt, activeTab, activeDocTabId, activeCaseIdx, window.scrollY);
    const saved = readLessonReadingPos(lesson.stt);
    const targetScroll = saved?.scrollByTab?.[nextTab] ?? 0;
    pendingScrollYRef.current = targetScroll;
    setActiveTab(nextTab);
    setReadingRestoreTick((t) => t + 1);
  };

  // Reset & hydrate per-lesson states when switching lesson
  useEffect(() => {
    if (lesson) {
      setNotesDraft(lesson.user_notes || '');
      setDraftTheory(lesson.theory_markdown || '');
      setMarkdownEditorOpen(false);
      setEditorPreview(false);
      setNotesSaveState('idle');
      setHighYieldMode(false);
      setEditingPearls(false);
      setQuizCreatorOpen(false);
      setCaseCreatorOpen(false);
      setShuffleActive(false);
      setShuffleSeed(0);
      setResetVersion(0);
      setPracticeSubset('all');
      setShowHiddenQuestions(false);
      setQuestionFocusTopic('');
      setSessionWrongIds([]);
      setMoreToolsOpen(false);
      const localHl = loadLessonHighlights(lesson.stt);
      const cloudHl = settings.lesson_highlights?.[lesson.stt] || [];
      const mergedHlMap = new Map<string, LessonHighlightItem>();
      for (const item of [...cloudHl, ...localHl]) {
        if (item?.id) mergedHlMap.set(item.id, item);
      }
      const mergedHl = Array.from(mergedHlMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setHighlights(mergedHl);

      const localClz = loadLessonClozes(lesson.stt);
      const cloudClz = settings.lesson_clozes?.[lesson.stt] || [];
      const mergedClzMap = new Map<string, LessonClozeItem>();
      for (const item of [...cloudClz, ...localClz]) {
        if (item?.id) mergedClzMap.set(item.id, item);
      }
      const mergedClz = Array.from(mergedClzMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setClozes(mergedClz);
      setReadingProgressPct(0);

      // Restore saved reading position (tab, doc tab, case index, exact scrollY) for THIS lesson
      const saved = readLessonReadingPos(lesson.stt);
      const restoredTab: DetailTab =
        saved?.activeTab === 'theory' || saved?.activeTab === 'quiz' || saved?.activeTab === 'cases'
          ? saved.activeTab
          : 'theory';
      const validDocIds = new Set(['main', ...(lesson.theory_docs || []).map((d) => d.id)]);
      const restoredDocTab =
        saved?.activeDocTabId && validDocIds.has(saved.activeDocTabId) ? saved.activeDocTabId : 'main';
      const restoredCaseIdx =
        typeof saved?.activeCaseIdx === 'number' && saved.activeCaseIdx >= 0 ? saved.activeCaseIdx : 0;
      const savedScrollY = saved?.scrollByTab?.[restoredTab] ?? 0;

      setActiveTab(restoredTab);
      setActiveDocTabId(restoredDocTab);
      setActiveCaseIdx(restoredCaseIdx);

      pendingScrollYRef.current = savedScrollY > 20 ? savedScrollY : null;
      readingHydratedSttRef.current = lesson.stt;
      setReadingRestoreTick((t) => t + 1);

      // Keep saved catalog state pointed at the current lesson so pressing Back lands right on it!
      try {
        const key = 'hmu_catalog_ui_state_v2';
        const raw = sessionStorage.getItem(key) || localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            const updated = JSON.stringify({ ...parsed, lastLessonStt: lesson.stt });
            sessionStorage.setItem(key, updated);
            localStorage.setItem(key, updated);
          }
        }
      } catch {}
    }
  }, [lesson?.stt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Restore exact reading scrollY after tab/markdown/case DOM commits (cancelled immediately on manual user touch/wheel)
  useEffect(() => {
    if (!lesson || readingHydratedSttRef.current !== lesson.stt) return;
    const targetY = pendingScrollYRef.current;
    if (targetY === null) return;

    let cancelled = false;
    const cancelRestore = () => {
      cancelled = true;
      pendingScrollYRef.current = null;
    };

    window.addEventListener('touchstart', cancelRestore, { passive: true, once: true });
    window.addEventListener('wheel', cancelRestore, { passive: true, once: true });
    window.addEventListener('keydown', cancelRestore, { passive: true, once: true });

    const applyScroll = () => {
      if (cancelled) return;
      window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
    };

    const raf = requestAnimationFrame(applyScroll);
    const t1 = setTimeout(applyScroll, 120);
    const t2 = setTimeout(() => {
      applyScroll();
      pendingScrollYRef.current = null;
    }, 340);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('touchstart', cancelRestore);
      window.removeEventListener('wheel', cancelRestore);
      window.removeEventListener('keydown', cancelRestore);
    };
  }, [lesson?.stt, activeTab, activeDocTabId, readingRestoreTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Continuously persist reading position on scroll, tab change, visibilitychange, pagehide & unmount
  useEffect(() => {
    if (!lesson) return;
    const currentStt = lesson.stt;

    const persistNow = () => {
      if (readingHydratedSttRef.current !== currentStt) return;
      if (pendingScrollYRef.current !== null) return;
      saveLessonReadingPos(currentStt, activeTab, activeDocTabId, activeCaseIdx, window.scrollY);
    };

    let timer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      setReadingProgressPct(Math.min(100, Math.max(0, Math.round((window.scrollY / maxScroll) * 100))));
      if (pendingScrollYRef.current !== null) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(persistNow, 150);
    };
    const onVisibilityOrHide = () => {
      if (document.visibilityState === 'hidden') {
        persistNow();
      }
    };

    // Persist metadata (tab/case) once settled
    const metaTimer = setTimeout(persistNow, 380);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityOrHide);
    window.addEventListener('pagehide', persistNow);

    return () => {
      clearTimeout(metaTimer);
      if (timer) clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityOrHide);
      window.removeEventListener('pagehide', persistNow);
      persistNow();
    };
  }, [lesson?.stt, activeTab, activeDocTabId, activeCaseIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcuts for Zen Mode: 'F' to toggle, 'Escape' to exit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (e.key === 'Escape' && zenMode) {
        setZenMode(false);
      } else if (
        !isInput &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'f'
      ) {
        e.preventDefault();
        setZenMode(!zenMode);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zenMode, setZenMode]);

  // Turn off Zen Mode when navigating away from lesson page
  useEffect(() => {
    return () => setZenMode(false);
  }, [setZenMode]);

  const lessonQuestions = useMemo(
    () => questions.filter((q) => q.lesson_stt === paddedStt),
    [questions, paddedStt]
  );

  const mcqQuestions = useMemo(
    () => lessonQuestions.filter((q): q is McqQuestion => q.type === 'MCQ_SINGLE'),
    [lessonQuestions]
  );

  const tfQuestions = useMemo(
    () => lessonQuestions.filter((q): q is TrueFalseQuestion => q.type === 'TRUE_FALSE_GROUP'),
    [lessonQuestions]
  );

  const clinicalCases = useMemo(
    () => lessonQuestions.filter((q): q is ClinicalCaseQuestion => q.type === 'CLINICAL_CASE'),
    [lessonQuestions]
  );

  const allQuizQuestions = useMemo<Array<McqQuestion | TrueFalseQuestion>>(
    () => [...mcqQuestions, ...tfQuestions],
    [mcqQuestions, tfQuestions]
  );

  // Detailed per-lesson statistics (MCQ/TF attempts, correct, wrong, Case attempts)
  const detailedStats = useMemo(() => {
    let quizAttempted = 0;
    let quizCorrectTotal = 0;
    let quizWrongTotal = 0;
    for (const q of allQuizQuestions) {
      const p = progress[q.id];
      if (p && p.attempts > 0) {
        quizAttempted += 1;
        quizCorrectTotal += p.correct_count;
        quizWrongTotal += p.wrong_count;
      }
    }

    let casesAttempted = 0;
    for (const c of clinicalCases) {
      const anySubDone = c.payload.sub_questions.some((sq) => {
        const p = progress[`${c.id}::${sq.id}`];
        return Boolean(p && p.attempts > 0);
      });
      if (anySubDone) casesAttempted += 1;
    }

    return {
      quizAttempted,
      quizTotal: allQuizQuestions.length,
      quizCorrectTotal,
      quizWrongTotal,
      casesAttempted,
      casesTotal: clinicalCases.length,
    };
  }, [allQuizQuestions, clinicalCases, progress]);

  const wrongQuizIdSet = useMemo(() => {
    const set = new Set<string>(sessionWrongIds);
    for (const q of allQuizQuestions) {
      const p = progress[q.id];
      if (p && (p.needs_review || p.last_is_correct === false)) {
        set.add(q.id);
      }
    }
    return set;
  }, [allQuizQuestions, progress, sessionWrongIds]);

  const hiddenCountInLesson = useMemo(
    () => allQuizQuestions.filter((q) => hiddenQuestionIdSet.has(q.id)).length,
    [allQuizQuestions, hiddenQuestionIdSet]
  );

  const originalQuizIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    mcqQuestions.forEach((q, idx) => map.set(q.id, idx));
    tfQuestions.forEach((q, idx) => map.set(q.id, mcqQuestions.length + idx));
    return map;
  }, [mcqQuestions, tfQuestions]);

  const originalTfIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    tfQuestions.forEach((q, idx) => map.set(q.id, idx));
    return map;
  }, [tfQuestions]);

  const visibleMcqQuestions = useMemo(
    () =>
      showHiddenQuestions
        ? mcqQuestions
        : mcqQuestions.filter((q) => !hiddenQuestionIdSet.has(q.id)),
    [mcqQuestions, showHiddenQuestions, hiddenQuestionIdSet]
  );

  const visibleTfQuestions = useMemo(
    () =>
      showHiddenQuestions
        ? tfQuestions
        : tfQuestions.filter((q) => !hiddenQuestionIdSet.has(q.id)),
    [tfQuestions, showHiddenQuestions, hiddenQuestionIdSet]
  );

  const focusedQuizQuestions = useMemo<Array<McqQuestion | TrueFalseQuestion>>(() => {
    let base = allQuizQuestions;
    if (quizFilter === 'MCQ_SINGLE') base = mcqQuestions;
    else if (quizFilter === 'TRUE_FALSE_GROUP') base = tfQuestions;

    if (!showHiddenQuestions) {
      base = base.filter((q) => !hiddenQuestionIdSet.has(q.id));
    }

    if (practiceSubset === 'wrong') {
      base = base.filter((q) => wrongQuizIdSet.has(q.id));
    }

    if (shuffleActive) {
      return seededShuffle(base, `${paddedStt}-quiz-${shuffleSeed}`);
    }
    return base;
  }, [
    allQuizQuestions,
    mcqQuestions,
    tfQuestions,
    quizFilter,
    showHiddenQuestions,
    hiddenQuestionIdSet,
    practiceSubset,
    wrongQuizIdSet,
    shuffleActive,
    paddedStt,
    shuffleSeed,
  ]);

  const existingQuestionSummaries = useMemo(() => {
    const summaries: string[] = [];
    for (const q of lessonQuestions) {
      if (q.type === 'MCQ_SINGLE') {
        summaries.push(`[MCQ] ${q.stem.slice(0, 220)}`);
      } else if (q.type === 'TRUE_FALSE_GROUP') {
        const stPreview = q.payload.statements.map((s) => `${s.key}) ${s.text.slice(0, 80)}`).join(' | ');
        summaries.push(`[Đúng/Sai] ${q.stem.slice(0, 140)} (${stPreview})`);
      } else if (q.type === 'CLINICAL_CASE') {
        const subPreview = q.payload.sub_questions.map((sq) => sq.stem.slice(0, 70)).join(' ; ');
        summaries.push(`[Case] ${q.stem.slice(0, 120)} — ${q.payload.patient_summary.slice(0, 100)} (${subPreview})`);
      }
    }
    return summaries;
  }, [lessonQuestions]);

  // Multi-tab Markdown content
  const theoryDocs: TheoryDocTab[] = lesson?.theory_docs || [];
  // All theory tabs are 100% equal (add, edit, rename, delete) with shared tombstones synced via theory_docs.
  const visibleDocs = useMemo(() => getVisibleUserTabs(theoryDocs), [theoryDocs]);
  const mainHidden = useMemo(() => isMainTabDeleted(theoryDocs), [theoryDocs]);
  const mainTitle = useMemo(() => getMainTabTitle(theoryDocs), [theoryDocs]);
  const pageCount = visibleDocs.length + (mainHidden ? 0 : 1);
  const activeDocContent = useMemo(() => {
    if (!lesson || pageCount === 0) return '';
    if (activeDocTabId === 'main') return mainHidden ? '' : lesson.theory_markdown;
    return visibleDocs.find((d) => d.id === activeDocTabId)?.content || '';
  }, [lesson, pageCount, activeDocTabId, mainHidden, visibleDocs]);

  const displayedMarkdown = activeDocContent;

  const highYieldMarkdown = useMemo(
    () => (displayedMarkdown ? extractHighYieldMarkdown(displayedMarkdown) : ''),
    [displayedMarkdown]
  );

  useEffect(() => {
    if (!lesson) return;
    if (pageCount === 0) {
      if (activeDocTabId !== '') setActiveDocTabId('');
      return;
    }
    if (activeDocTabId === '' || (activeDocTabId === 'main' && mainHidden)) {
      setActiveDocTabId(visibleDocs.length > 0 ? visibleDocs[0].id : 'main');
    } else if (activeDocTabId !== 'main' && !visibleDocs.some((d) => d.id === activeDocTabId)) {
      setActiveDocTabId(!mainHidden ? 'main' : visibleDocs[0]?.id || '');
    }
  }, [lesson, pageCount, activeDocTabId, mainHidden, visibleDocs]);

  useEffect(() => {
    if (activeTab !== 'quiz' && bulkSelectMode) {
      setBulkSelectMode(false);
      setSelectedQIds(new Set());
      setBulkConfirmOpen(false);
    }
  }, [activeTab, bulkSelectMode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (bulkSelectMode && activeTab === 'quiz') {
      document.body.dataset.bulkSelect = 'true';
    } else {
      delete document.body.dataset.bulkSelect;
    }
    window.dispatchEvent(new Event('hmu-bulk-select-change'));
    return () => {
      delete document.body.dataset.bulkSelect;
      window.dispatchEvent(new Event('hmu-bulk-select-change'));
    };
  }, [bulkSelectMode, activeTab]);

  // Currently displayed questions in Tab 2 (respects active filter/subset/hidden toggle)
  const displayedTab2Questions = useMemo(() => {
    if (shuffleActive || practiceSubset === 'wrong') return focusedQuizQuestions;
    if (quizFilter === 'MCQ_SINGLE') return visibleMcqQuestions;
    if (quizFilter === 'TRUE_FALSE_GROUP') return visibleTfQuestions;
    return [...visibleMcqQuestions, ...visibleTfQuestions];
  }, [shuffleActive, practiceSubset, focusedQuizQuestions, quizFilter, visibleMcqQuestions, visibleTfQuestions]);

  if (!lesson) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
        <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Không tìm thấy bài học STT {paddedStt}
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh mục bài học
        </Link>
      </div>
    );
  }

  const unlocked = isLessonUnlocked(lesson.stt);
  const modCode = getModuleCodeFromLessonCode(lesson.lesson_code);
  const modInfo = MODULE_MAP.get(modCode);
  const isCchn = isCchn128Lesson(lesson.stt);
  const checklist: LessonChecklist = lesson.checklist || {
    theory: false,
    mcq: false,
    tf: false,
    cases: false,
  };
  const displayPearls =
    lesson.clinical_pearls?.trim() || (lesson.stt === '001' ? DEFAULT_LESSON_001_PEARL : '');

  if (!unlocked) {
    return (
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-teal-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh mục 321 bài
        </Link>
        <div className="rounded-3xl border border-amber-200 dark:border-amber-800/80 bg-white dark:bg-slate-900 p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-amber-700 dark:text-amber-300">
              STT {lesson.stt} · {lesson.lesson_code}
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{lesson.title}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Gói Miễn phí đang mở sẵn <strong>15 bài đầu (001–015)</strong>. Nâng cấp{' '}
              <strong>PLUS / PRO / ULTRA</strong> để mở khóa trọn bộ 321 bài chuẩn BSNT HMU &amp; 128 CCHN Quốc gia.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm"
            >
              <Crown className="w-4 h-4" />
              Xem Bảng giá &amp; VietQR tự động
            </Link>
            <Link
              href="/lessons/001"
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              Học thử Bài 001
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const lessonIdx = lessons.findIndex((l) => l.stt === lesson.stt);
  const prevStt = lessonIdx > 0 ? lessons[lessonIdx - 1].stt : null;
  const nextStt = lessonIdx >= 0 && lessonIdx < lessons.length - 1 ? lessons[lessonIdx + 1].stt : null;
  const hasTheory = displayedMarkdown.trim().length > 0;
  const totalQuizCount = mcqQuestions.length + tfQuestions.length;

  const theoryWordCount = hasTheory
    ? displayedMarkdown.replace(/```[\s\S]*?```/g, '').trim().split(/\s+/).filter(Boolean).length
    : 0;
  const estimatedTotalMinutes = Math.max(1, Math.round(theoryWordCount / 220));
  const remainingMinutes = Math.max(
    1,
    Math.round(estimatedTotalMinutes * (1 - readingProgressPct / 100))
  );

  const handleAddHighlight = (payload: SelectionPayload) => {
    const clean = payload.text.trim();
    if (clean.length < 2) return;
    if (highlights.some((h) => h.text === clean)) {
      showToast('Đoạn này đã được tô vàng sẵn rồi.', 'info');
      return;
    }
    const next: LessonHighlightItem[] = [
      {
        id: generateId('hl'),
        text: clean,
        context: payload.context,
        sectionTitle: payload.sectionTitle,
        createdAt: Date.now(),
      },
      ...highlights,
    ];
    setHighlights(next);
    saveLessonHighlights(lesson.stt, next);
    void updateSettings({
      lesson_highlights: { ...(settings.lesson_highlights || {}), [lesson.stt]: next },
    });
    showToast('Đã tô vàng điểm nhấn & đồng bộ Cloud!', 'success');
  };

  const handleDeleteHighlight = (id: string) => {
    const next = highlights.filter((h) => h.id !== id);
    setHighlights(next);
    saveLessonHighlights(lesson.stt, next);
    void updateSettings({
      lesson_highlights: { ...(settings.lesson_highlights || {}), [lesson.stt]: next },
    });
  };

  const handleAddCloze = (payload: SelectionPayload) => {
    const clean = payload.text.trim();
    if (clean.length < 2) return;
    if (clozes.some((c) => c.text === clean)) {
      showToast('Đoạn này đã được Che Cloze sẵn rồi!', 'info');
      return;
    }
    const next: LessonClozeItem[] = [
      {
        id: generateId('clz'),
        text: clean,
        context: payload.context,
        sectionTitle: payload.sectionTitle,
        createdAt: Date.now(),
      },
      ...clozes,
    ];
    setClozes(next);
    saveLessonClozes(lesson.stt, next);
    void updateSettings({
      lesson_clozes: { ...(settings.lesson_clozes || {}), [lesson.stt]: next },
    });
    showToast('Đã Che Cloze & đồng bộ Cloud — chạm vào ô che để lật xem khi tự ôn!', 'success');
  };

  const handleDeleteCloze = (id: string) => {
    const next = clozes.filter((c) => c.id !== id);
    setClozes(next);
    saveLessonClozes(lesson.stt, next);
    void updateSettings({
      lesson_clozes: { ...(settings.lesson_clozes || {}), [lesson.stt]: next },
    });
    showToast('Đã gỡ đoạn Che Cloze.', 'info');
  };

  const handleAskAiHighlight = (text: string) => {
    openAiTutor({
      lesson,
      initialPrompt: `Hãy giải thích thật dễ hiểu cơ chế sinh lý bệnh / ứng dụng lâm sàng và bẫy thi BSNT liên quan đến đoạn kiến thức sau trong bài "${lesson.title}":\n\n"${text}"`,
    });
  };

  const handleQuestionAnswered = (id: string, isCorrect: boolean) => {
    setSessionWrongIds((prev) => {
      if (isCorrect) return prev.filter((x) => x !== id);
      return prev.includes(id) ? prev : [...prev, id];
    });
  };

  const handleToggleShuffle = () => {
    setShuffleActive((prev) => {
      const next = !prev;
      if (next) {
        setShuffleSeed((s) => s + 1);
        setResetVersion((v) => v + 1);
        showToast('Đã bật chế độ Đảo câu & Đảo đáp án chống nhớ đề!', 'info');
      } else {
        showToast('Đã tắt chế độ đảo đề, quay về thứ tự gốc.', 'info');
      }
      return next;
    });
  };

  const handleReshuffle = () => {
    setShuffleActive(true);
    setShuffleSeed((s) => s + 1);
    setResetVersion((v) => v + 1);
    showToast('Đã trộn lại thứ tự câu hỏi và đáp án A/B/C/D mới!', 'info');
  };

  const handleResetAll = () => {
    setPracticeSubset('all');
    setSessionWrongIds([]);
    setResetVersion((v) => v + 1);
    showToast('Đã reset toàn bộ câu trả lời trong bài này để làm lại từ đầu.', 'info');
  };

  const handleRedoWrong = () => {
    if (wrongQuizIdSet.size === 0) {
      showToast('Hiện chưa có câu sai nào trong bài này!', 'info');
      return;
    }
    setQuizFilter('all');
    setPracticeSubset((prev) => (prev === 'wrong' ? 'all' : 'wrong'));
    setResetVersion((v) => v + 1);
    showToast(
      practiceSubset === 'wrong'
        ? 'Đã quay về danh sách câu hỏi đang ôn.'
        : `Đang lọc ${wrongQuizIdSet.size} câu sai để làm lại.`,
      'info'
    );
  };

  const handleToggleShowHidden = () => {
    setShowHiddenQuestions((prev) => {
      const next = !prev;
      showToast(
        next
          ? 'Đang hiện toàn bộ đề (bao gồm các câu dễ đã ẩn) — bấm nút mắt trên thẻ để bỏ ẩn.'
          : 'Đã ẩn lại các câu dễ khỏi danh sách ôn.',
        'info'
      );
      return next;
    });
  };

  const handleNotesChange = (value: string) => {
    setNotesDraft(value);
    setNotesSaveState('saving');
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
    notesTimerRef.current = setTimeout(async () => {
      await updateLessonNotes(lesson.stt, value);
      setNotesSaveState('saved');
    }, 650);
  };

  // All theory tabs are equal — no read-only lock on any tab
  const isCoreReadOnlyMain = false;

  const openInlineMarkdownEditor = () => {
    setDraftTheory(activeDocContent);
    setEditorPreview(false);
    setMarkdownEditorOpen(true);
    setTimeout(() => {
      markdownEditorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  // Saves Markdown 100% verbatim without adding, stripping, or altering a single character
  const handleSaveTheory = async () => {
    if (isCoreReadOnlyMain) {
      const personalTabId = `personal-md-${lesson.stt}`;
      const existingPersonal = theoryDocs.find((d) => d.id === personalTabId);
      const nextDocs: TheoryDocTab[] = existingPersonal
        ? theoryDocs.map((d) =>
            d.id === personalTabId
              ? { ...d, content: draftTheory, updated_at: new Date().toISOString() }
              : d
          )
        : [
            ...theoryDocs,
            {
              id: personalTabId,
              title: 'Bản riêng của tôi',
              content: draftTheory,
              updated_at: new Date().toISOString(),
            },
          ];
      await updateLessonPatch(lesson.stt, { theory_docs: nextDocs });
      setActiveDocTabId(personalTabId);
      setMarkdownEditorOpen(false);
      setEditorPreview(false);
      showToast('Đã lưu nguyên bản 100% vào tab "Bản riêng của tôi"!', 'success');
      return;
    }

    if (activeDocTabId === 'main') {
      await updateLessonTheory(lesson.stt, draftTheory);
    } else {
      const nextDocs = theoryDocs.map((d) =>
        d.id === activeDocTabId ? { ...d, content: draftTheory, updated_at: new Date().toISOString() } : d
      );
      await updateLessonPatch(lesson.stt, { theory_docs: nextDocs });
    }
    setMarkdownEditorOpen(false);
    setEditorPreview(false);
    showToast('Đã lưu bài giảng Markdown nguyên bản 100%!', 'success');
  };

  const handleAddDocTab = async () => {
    const title = newDocTabTitle.trim() || `Trang ${pageCount + 1}`;
    if (renamingDocId === 'main') {
      await updateLessonPatch(lesson.stt, { theory_docs: upsertMainMetaInDocs(theoryDocs, { title }) });
      setRenamingDocId(null);
      setNewDocTabTitle('');
      setAddingDocTab(false);
      showToast(`Đã đổi tên trang thành "${title}".`, 'success');
      return;
    }
    if (renamingDocId) {
      const nextDocs = theoryDocs.map((d) =>
        d.id === renamingDocId ? { ...d, title, updated_at: new Date().toISOString() } : d
      );
      await updateLessonPatch(lesson.stt, { theory_docs: nextDocs });
      setRenamingDocId(null);
      setNewDocTabTitle('');
      setAddingDocTab(false);
      showToast(`Đã đổi tên trang thành "${title}".`, 'success');
      return;
    }
    const newTab: TheoryDocTab = {
      id: generateId('doc'),
      title,
      content: newDocTabContent,
      updated_at: new Date().toISOString(),
    };
    await updateLessonPatch(lesson.stt, { theory_docs: [...theoryDocs, newTab] });
    setActiveDocTabId(newTab.id);
    setDraftTheory(newTab.content);
    setNewDocTabTitle('');
    setNewDocTabContent('');
    setAddingDocTab(false);
    showToast(`Đã tạo trang "${title}".`, 'success');
  };

  const openRenameDocDialog = () => {
    if (activeDocTabId === 'main') {
      setRenamingDocId('main');
      setNewDocTabTitle(mainTitle);
      setAddingDocTab(true);
      return;
    }
    const doc = visibleDocs.find((d) => d.id === activeDocTabId);
    if (!doc) return;
    setRenamingDocId(doc.id);
    setNewDocTabTitle(doc.title);
    setAddingDocTab(true);
  };

  const handleDeleteDocTab = async (tabId: string) => {
    const nextDocs = recordTabDeletionInDocs(theoryDocs, tabId);
    const patch: Partial<Lesson> =
      tabId === 'main' ? { theory_markdown: '', theory_docs: nextDocs } : { theory_docs: nextDocs };
    await updateLessonPatch(lesson.stt, patch);
    if (activeDocTabId === tabId) {
      const remaining = visibleDocs.filter((d) => d.id !== tabId);
      if (tabId !== 'main' && !mainHidden) {
        setActiveDocTabId('main');
        setDraftTheory(lesson.theory_markdown || '');
      } else if (remaining.length > 0) {
        setActiveDocTabId(remaining[0].id);
        setDraftTheory(remaining[0].content || '');
      } else {
        setActiveDocTabId('');
        setDraftTheory('');
      }
      setMarkdownEditorOpen(false);
    }
    showToast('Đã xóa trang.', 'info');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadMedicalImage(file, user?.id);
      const snippet = `\n\n![${file.name.replace(/\.[^.]+$/, '')}](${url})\n`;
      setDraftTheory((prev) => prev + snippet);
      showToast('Đã chèn hình ảnh vào khung Markdown!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải ảnh lên.', 'error');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const toggleSelectQuestion = (questionId: string) => {
    setSelectedQIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const handleSelectAllDisplayed = () => {
    setSelectedQIds(new Set(displayedTab2Questions.map((q) => q.id)));
  };

  const handleSelectDuplicateQuestions = () => {
    const dupIds = findDuplicateQuestionIds(displayedTab2Questions, progress);
    if (dupIds.length === 0) {
      showToast('Không phát hiện câu trùng lặp nào trong danh sách hiện tại.', 'info');
      return;
    }
    setSelectedQIds(new Set(dupIds));
    showToast(
      `Đã tích sẵn ${dupIds.length} bản trùng (giữ lại bản gốc). Hãy rà lại rồi bấm Xóa!`,
      'info'
    );
  };

  const handleConfirmBulkDelete = async () => {
    const ids = Array.from(selectedQIds);
    if (ids.length === 0) return;
    setBulkDeleting(true);
    try {
      const res = await deleteQuestionsBatch(ids);
      setSessionWrongIds((prev) => prev.filter((id) => !selectedQIds.has(id)));
      setSelectedQIds(new Set());
      setBulkConfirmOpen(false);
      setBulkSelectMode(false);
      if (res.syncedToCloud) {
        showToast(`Đã xóa ${res.deletedCount} câu hỏi`, 'success');
      } else {
        showToast(`Đã xóa ${res.deletedCount} câu hỏi trên máy (sẽ tự đồng bộ Cloud sau).`, 'info');
      }
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleQuestionDeleted = (deletedId: string) => {
    setSessionWrongIds((prev) => prev.filter((id) => id !== deletedId));
    setActiveCaseIdx((idx) => Math.max(0, Math.min(idx, Math.max(0, clinicalCases.length - 2))));
  };

  const handleGenerateTargeted = async (mode: 'mcq_5' | 'tf_1' | 'case_1') => {
    if (aiLoading !== null) return;
    if (!consumeAiQuota()) return;

    const requestedCount =
      mode === 'mcq_5'
        ? Math.max(1, Math.min(50, Math.floor(mcqAddCount) || 1))
        : mode === 'tf_1'
          ? Math.max(1, Math.min(50, Math.floor(tfAddCount) || 1))
          : Math.max(1, Math.min(5, Math.floor(caseAddCount) || 1));

    // Tier 1: Split into sequential batches of ~10-15 questions, each assigned a distinct medical exam angle
    const batchSizes: number[] = [];
    if (mode === 'case_1') {
      batchSizes.push(requestedCount);
    } else {
      const batches = Math.ceil(requestedCount / 15);
      const base = Math.floor(requestedCount / batches);
      let rest = requestedCount - base * batches;
      for (let i = 0; i < batches; i++) {
        batchSizes.push(base + (rest > 0 ? 1 : 0));
        if (rest > 0) rest--;
      }
    }

    const expectedType =
      mode === 'mcq_5' ? 'MCQ_SINGLE' : mode === 'tf_1' ? 'TRUE_FALSE_GROUP' : 'CLINICAL_CASE';

    // Use currently selected theory tab; fallback to first non-empty tab; empty string is also allowed.
    const firstNonEmptyTab =
      (!mainHidden && (lesson.theory_markdown || '').trim()) ||
      visibleDocs.find((d) => (d.content || '').trim().length > 0)?.content?.trim() ||
      '';
    const theoryForAi = (activeDocContent || '').trim() || firstNonEmptyTab;
    const useGrounding = settings.enable_google_search_grounding === true;

    // Extract markdown section headings from theory (if any) to pair with distinct angles per batch
    const theoryHeadings = theoryForAi
      .split('\n')
      .filter((line) => /^#{1,3}\s+/.test(line.trim()))
      .map((line) => line.replace(/^#{1,3}\s+/, '').trim())
      .filter(Boolean);

    // Running pool of ALL existing + newly accepted questions in this lesson for Tier 1 blacklist & Tier 2 code filter
    const runningPool = [...lessonQuestions];
    const allRejectedHints: string[] = [];
    let savedTotal = 0;
    let cloudConfirmedTotal = 0;
    let latestCloudTotal: number | null = null;
    let cloudWriteErr: string | null = null;
    let blockedDupTotal = 0;
    let aiShortfallCount = 0;
    setCloudWriteBannerError(null);

    setAiLoading(mode);
    if (mode !== 'case_1') setGenProgress({ done: 0, total: requestedCount });

    const runSingleBatch = async (
      batchCount: number,
      batchAngle: string,
      extraRejectedHints: string[]
    ) => {
      const blacklist = buildCompressedBlacklist(runningPool, 70);
      const requestOnce = async () => {
        const safeHeaders = await buildSafeApiHeaders(geminiApiKey);
        const res = await fetch('/api/ai/generate', {
          method: 'POST',
          headers: safeHeaders,
          body: JSON.stringify({
            mode,
            count: batchCount,
            focus_topic: questionFocusTopic.trim(),
            batch_angle: batchAngle,
            lesson: {
              stt: lesson.stt,
              lesson_code: lesson.lesson_code,
              block_code: lesson.block_code,
              title: lesson.title,
              theory_markdown: theoryForAi,
            },
            existing_blacklist: blacklist,
            rejected_hints: extraRejectedHints.slice(-30),
            ai_feedback_rules: settings.ai_feedback_rules || [],
            model: settings.gemini_model,
            use_grounding: useGrounding,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const err = new Error(data.error || `Gemini API báo lỗi (HTTP ${res.status})`) as Error & { status?: number };
          err.status = res.status;
          throw err;
        }
        const validated = validateBulkQuestionsJson(data.raw_json || '', lesson.stt);
        if (!validated.valid) {
          throw new Error(validated.errors[0] || 'Dữ liệu AI sinh ra chưa đúng cấu trúc chuẩn.');
        }
        return validated;
      };

      let validated;
      try {
        validated = await requestOnce();
      } catch (firstErr) {
        const status = (firstErr as { status?: number })?.status;
        const msg = firstErr instanceof Error ? firstErr.message : '';
        const isFatal =
          status === 400 ||
          status === 401 ||
          status === 403 ||
          status === 429 ||
          /API_KEY|hạn mức|không hợp lệ|thu hồi|Billing/i.test(msg);
        if (isFatal) throw firstErr;
        await new Promise((r) => setTimeout(r, 700));
        validated = await requestOnce();
      }

      const matching = validated.questions.filter((q) => q.type === expectedType);
      const candidates = matching.length > 0 ? matching : validated.questions;
      if (candidates.length < batchCount) {
        aiShortfallCount += batchCount - candidates.length;
      }

      // Tier 2: Deterministic code deduplication before saving to state/DB
      const { accepted, rejected, rejectedHints } = filterDuplicateCandidates(candidates, runningPool);
      const toSave = accepted.slice(0, Math.max(0, requestedCount - savedTotal));

      blockedDupTotal += rejected.length;
      if (rejectedHints.length > 0) {
        allRejectedHints.push(...rejectedHints);
      }

      if (toSave.length > 0) {
        const writeRes = await upsertQuestions(toSave);
        runningPool.push(...toSave);
        savedTotal += toSave.length;
        cloudConfirmedTotal += writeRes.savedCount;
        if (writeRes.cloudTotal !== null) latestCloudTotal = writeRes.cloudTotal;
        if (!writeRes.ok && writeRes.error && !cloudWriteErr) {
          cloudWriteErr = writeRes.error;
        }
      }
      if (mode !== 'case_1') {
        setGenProgress({ done: Math.min(savedTotal, requestedCount), total: requestedCount });
      }
    };

    try {
      // Sequential batches with distinct angles
      for (let bIdx = 0; bIdx < batchSizes.length; bIdx++) {
        const batchCount = batchSizes[bIdx];
        const baseAngle = LESSON_BATCH_ANGLES[(bIdx + lessonQuestions.length) % LESSON_BATCH_ANGLES.length];
        const sectionHint =
          theoryHeadings.length > 0
            ? ` | Ưu tiên mục lý thuyết: "${theoryHeadings[bIdx % theoryHeadings.length]}"`
            : '';
        await runSingleBatch(batchCount, `${baseAngle}${sectionHint}`, allRejectedHints);
        if (batchSizes.length > 1 && bIdx < batchSizes.length - 1) {
          await new Promise((r) => setTimeout(r, 400));
        }
      }

      // Tier 3: Up to 2 controlled refill passes whenever savedTotal < requestedCount
      // (covers both dedup rejections AND cases where AI returned fewer questions than requested)
      if (mode !== 'case_1') {
        for (let pass = 1; pass <= 2; pass++) {
          const missingCount = requestedCount - savedTotal;
          if (missingCount <= 0) break;
          const refillCount = Math.min(missingCount, 15);
          const angleIdx = (lessonQuestions.length + batchSizes.length + pass) % LESSON_BATCH_ANGLES.length;
          const refillAngle = `Lượt bù ${pass} (${refillCount} câu): ${LESSON_BATCH_ANGLES[angleIdx]} — bắt buộc trả đủ đúng ${refillCount} câu mới, được phép hỏi lại cùng bệnh/thuốc miễn đổi góc hỏi hoặc tình huống lâm sàng.`;
          await new Promise((r) => setTimeout(r, 400));
          await runSingleBatch(refillCount, refillAngle, allRejectedHints);
        }
      }

      const reasonParts: string[] = [];
      if (blockedDupTotal > 0) reasonParts.push(`đã chặn ${blockedDupTotal} câu trùng`);
      if (savedTotal < requestedCount && aiShortfallCount > 0) {
        reasonParts.push('AI trả về ít hơn yêu cầu');
      }
      const dupSuffix = reasonParts.length > 0 ? ` (${reasonParts.join(', ')})` : '';
      if (mode === 'mcq_5') {
        if (quizFilter === 'TRUE_FALSE_GROUP') setQuizFilter('all');
        setQuizCreatorOpen(false);
      } else if (mode === 'tf_1') {
        if (quizFilter === 'MCQ_SINGLE') setQuizFilter('all');
        setQuizCreatorOpen(false);
      } else {
        setActiveCaseIdx(clinicalCases.length);
        setCaseCreatorOpen(false);
      }

      if (cloudWriteErr || (user && cloudConfirmedTotal < savedTotal)) {
        const errMsg = cloudWriteErr || `[upsert:questions] Chỉ xác nhận ${cloudConfirmedTotal}/${savedTotal} câu lên Supabase Cloud.`;
        setCloudWriteBannerError(errMsg);
        showToast(`CHƯA LƯU ĐƯỢC LÊN CLOUD: ${errMsg}`, 'error');
      } else if (user) {
        const totalText = latestCloudTotal !== null ? ` · Tổng Cloud: ${latestCloudTotal} câu` : '';
        showToast(
          `Đã lưu vĩnh viễn lên Cloud (+${cloudConfirmedTotal} câu${totalText})${dupSuffix}`,
          savedTotal < requestedCount ? 'info' : 'success'
        );
      } else {
        showToast(`Đã tạo ${savedTotal}/${requestedCount} câu (chưa đăng nhập Cloud)${dupSuffix}`, 'info');
      }
    } catch (err) {
      const base = err instanceof Error ? err.message : 'Không thể sinh câu hỏi bằng AI.';
      showToast(
        savedTotal > 0 ? `${base} (Đã lưu ${savedTotal}/${requestedCount} câu trước khi dừng.)` : base,
        'error'
      );
    } finally {
      setAiLoading(null);
      setGenProgress(null);
    }
  };

  const statusOptions: Array<{
    value: LessonStatus;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { value: 'not_started', label: 'Chưa học', icon: Circle },
    { value: 'in_progress', label: 'Đang học', icon: Clock },
    { value: 'completed', label: 'Đã xong', icon: CheckCircle2 },
  ];

  const segmentedTabs = [
    { id: 'theory' as DetailTab, label: 'Lý thuyết', icon: BookOpen, badge: hasTheory ? '✓' : undefined },
    { id: 'quiz' as DetailTab, label: 'Trắc nghiệm', icon: HelpCircle, badge: String(totalQuizCount) },
    { id: 'cases' as DetailTab, label: 'Case LS', icon: Stethoscope, badge: String(clinicalCases.length) },
  ];

  return (
    <div className={cn('flex items-start gap-5', zenMode && 'block')}>
      {/* Top 2.5px Reading Progress Hairline (non-intrusive, Readwise-style) */}
      {activeTab === 'theory' && hasTheory && readingProgressPct > 0 && (
        <div
          aria-hidden="true"
          className="fixed top-0 inset-x-0 z-50 h-[2.5px] bg-slate-200/40 dark:bg-slate-800/40 pointer-events-none"
        >
          <div
            className="h-full bg-gradient-to-r from-[#0f3d82] via-[#1d5fc4] to-[#b91c1c] transition-[width] duration-150 ease-out"
            style={{ width: `${readingProgressPct}%` }}
          />
        </div>
      )}

      {/* Left Collapsible 321-Lesson Quick Switcher (Hidden in Zen Mode) */}
      {!zenMode && (
        <QuickLessonSwitcher
          currentStt={lesson.stt}
          collapsed={switcherCollapsed}
          onToggleCollapse={() => setSwitcherCollapsed((v) => !v)}
          mobileOpen={mobileSwitcherOpen}
          onCloseMobile={() => setMobileSwitcherOpen(false)}
        />
      )}

      {/* Main Center Workspace */}
      <div className={cn('flex-1 min-w-0 space-y-4', zenMode && 'max-w-5xl mx-auto')}>
        {/* ZEN MODE SLIM TOP BAR */}
        {zenMode ? (
          <div className="sticky top-2 z-30 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-md">
            <div className="flex items-center gap-2 min-w-0">
              <button
                id="btn-exit-zen"
                type="button"
                onClick={() => setZenMode(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold cursor-pointer shrink-0"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Thoát (Esc)
              </button>
              <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400 shrink-0">
                {lesson.stt} · {lesson.lesson_code}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                {lesson.title}
              </span>
            </div>

            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 shrink-0">
              {segmentedTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectDetailTab(t.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                    activeTab === t.id
                      ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Top Navigation Bar: Back + Mobile 321 Drawer + Prev/Next + Zen Mode */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link
                  href="/"
                  scroll={false}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Danh mục</span>
                </Link>

                {/* Mobile Quick 321 Switcher Button */}
                <button
                  id="btn-mobile-lesson-switcher"
                  type="button"
                  onClick={() => setMobileSwitcherOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 text-xs font-semibold cursor-pointer"
                >
                  <List className="w-3.5 h-3.5" />
                  Danh sách bài (001–321)
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {prevStt && (
                  <Link
                    href={`/lessons/${prevStt}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-600 dark:text-slate-300 hover:border-teal-500"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Bài trước</span> ({prevStt})
                  </Link>
                )}
                {nextStt && (
                  <Link
                    href={`/lessons/${nextStt}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-600 dark:text-slate-300 hover:border-teal-500"
                  >
                    ({nextStt}) <span className="hidden sm:inline">Bài sau</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
                <button
                  id="guide-zen-toggle"
                  type="button"
                  onClick={() => setZenMode(true)}
                  title="Chế độ Toàn màn hình (Phím tắt F)"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-500 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span className="hidden sm:inline">Toàn màn hình</span>
                </button>
              </div>
            </div>

            {/* Streamlined Editorial Lesson Header (Minimal chrome — Lecture & Question 1 appear immediately!) */}
            <div className="space-y-3 pb-1 border-b border-slate-200/80 dark:border-slate-800">
              {/* Metadata + Editorial Serif Title */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] font-mono text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-[#0f3d82] dark:text-[#93c5fd] tabular-nums">
                    {lesson.stt}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">/</span>
                  <span className="font-bold text-[#b91c1c] dark:text-rose-400">
                    {lesson.lesson_code}
                  </span>
                  {(modInfo?.shortName || lesson.custom_module_name) && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-sans font-medium text-slate-600 dark:text-slate-300">
                        {modInfo?.shortName || lesson.custom_module_name}
                      </span>
                    </>
                  )}
                  {isCchn && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-sans font-semibold text-sky-700 dark:text-sky-400">
                        CCHN 128
                      </span>
                    </>
                  )}
                  {lesson.is_custom && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-sans font-semibold text-[#0f3d82] dark:text-[#93c5fd]">
                        Bài tự thêm
                      </span>
                    </>
                  )}
                  {hasTheory && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-sans text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {readingProgressPct > 8 && readingProgressPct < 96
                          ? `còn ~${remainingMinutes} phút (${readingProgressPct}%)`
                          : `~${estimatedTotalMinutes} phút đọc`}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-start justify-between gap-2">
                  <h1 className="font-editorial text-2xl sm:text-[28px] font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    {lesson.title}
                  </h1>
                  {lesson.is_custom && (isAdmin || !lesson.is_core) && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm(`Bạn có chắc muốn xóa bài tự thêm "${lesson.title}" (STT ${lesson.stt})?`)) {
                          await deleteCustomLesson(lesson.stt);
                          router.push('/');
                        }
                      }}
                      title="Xóa bài tự thêm này"
                      className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0 mt-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Single Compact Control Row: Status Pills + Uncertain Flag + Checklist Toggle */}
              <div
                id="guide-lesson-counters"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
              >
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-0.5 shrink-0">
                  {statusOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = lesson.status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateLessonStatus(lesson.stt, opt.value)}
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
                          active
                            ? opt.value === 'completed'
                              ? 'bg-emerald-600 text-white'
                              : opt.value === 'in_progress'
                                ? 'bg-amber-600 text-white'
                                : 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        )}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  id="btn-toggle-uncertain"
                  type="button"
                  onClick={() => toggleLessonUncertain(lesson.stt)}
                  className={cn(
                    'inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0',
                    lesson.is_uncertain
                      ? 'bg-amber-500 border-amber-500 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-amber-400'
                  )}
                >
                  <Flag className={cn('w-3 h-3', lesson.is_uncertain && 'fill-current')} />
                  <span>{lesson.is_uncertain ? 'Cần ôn' : 'Chưa chắc'}</span>
                </button>

                {user && (
                  syncState === 'syncing' ? (
                    <span className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-[#0f3d82] dark:text-sky-300 text-[11px] font-semibold whitespace-nowrap shrink-0">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Đang lưu...
                    </span>
                  ) : syncState === 'error' || unsyncedCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => void forceCloudSync()}
                      title={syncError || 'Có thay đổi chưa lưu lên Cloud — bấm để thử lưu lại'}
                      className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-[#b91c1c] dark:text-rose-300 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Chưa lưu Cloud ({Math.max(unsyncedCount, 1)})
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Cloud OK
                    </span>
                  )
                )}

                <button
                  type="button"
                  onClick={() => setStatsCollapsed((v) => !v)}
                  className={cn(
                    'inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ml-auto',
                    !statsCollapsed
                      ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-[#0f3d82]'
                  )}
                >
                  <span>
                    Checklist {[checklist.theory, checklist.mcq, checklist.tf, checklist.cases].filter(Boolean).length}/4
                  </span>
                  {(lesson.theory_read_count || 0) > 0 && (
                    <span className="font-mono text-[10px] opacity-85">· ×{lesson.theory_read_count}</span>
                  )}
                  {statsCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                </button>
              </div>

              {/* Expandable Counters & 4-Step Checklist (only when user taps Checklist ▾) */}
              {!statsCollapsed && (
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2.5">
                  <div className="grid sm:grid-cols-3 gap-2">
                    <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Lý thuyết</div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          Đã đọc {lesson.theory_read_count || 0} lần
                        </div>
                      </div>
                      <button
                        id="btn-inc-theory-read"
                        type="button"
                        onClick={() => incrementTheoryReadCount(lesson.stt)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-[11px] font-bold cursor-pointer shrink-0 transition-colors"
                      >
                        +1 Đọc xong
                      </button>
                    </div>

                    <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Trắc nghiệm ({detailedStats.quizAttempted}/{detailedStats.quizTotal})
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          <span className="text-emerald-600 dark:text-emerald-400">
                            Đúng {detailedStats.quizCorrectTotal}
                          </span>{' '}
                          ·{' '}
                          <span className="text-rose-600 dark:text-rose-400">
                            Sai {detailedStats.quizWrongTotal}
                          </span>{' '}
                          · {lesson.mcq_completed_count || 0} lượt
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => incrementMcqCompletedCount(lesson.stt)}
                        className="px-2 py-1.5 rounded-lg border border-[#0f3d82]/25 bg-[#f0f5ff] dark:bg-slate-800 text-[#0f3d82] dark:text-[#93c5fd] text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        +1 Lượt
                      </button>
                    </div>

                    <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Case LS ({detailedStats.casesAttempted}/{detailedStats.casesTotal})
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          Hoàn thành {lesson.case_completed_count || 0} lượt
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => incrementCaseCompletedCount(lesson.stt)}
                        className="px-2 py-1.5 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        +1 Lượt
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { key: 'theory', label: '1. Lý thuyết' },
                        { key: 'mcq', label: '2. MCQ' },
                        { key: 'tf', label: '3. Đúng/Sai' },
                        { key: 'cases', label: '4. Case LS' },
                      ] as const
                    ).map((step) => {
                      const done = Boolean(checklist[step.key]);
                      return (
                        <button
                          key={step.key}
                          type="button"
                          onClick={() => toggleLessonChecklist(lesson.stt, step.key)}
                          className={cn(
                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer',
                            done
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0f3d82]'
                          )}
                        >
                          <span
                            className={cn(
                              'w-3.5 h-3.5 rounded flex items-center justify-center border',
                              done
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            )}
                          >
                            {done && <Check className="w-2.5 h-2.5" />}
                          </span>
                          {step.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Crisp Zero-Truncation 3-Tab Switcher (Full labels on ALL iPhone widths — zero `Trắc ng...`!) */}
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 p-1">
                {segmentedTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSelectDetailTab(tab.id)}
                      className={cn(
                        'relative inline-flex items-center justify-center gap-1 py-2 px-1 sm:px-2.5 rounded-lg text-[12px] sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap',
                        active
                          ? 'bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] shadow-2xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      )}
                    >
                      <Icon
                        className={cn(
                          'hidden sm:inline-block w-4 h-4 shrink-0',
                          active && 'text-[#b91c1c] dark:text-rose-400'
                        )}
                      />
                      <span>{tab.label}</span>
                      {tab.badge && tab.id !== 'theory' && (
                        <span
                          className={cn(
                            'px-1.5 py-0.2 rounded-md font-mono text-[10px] font-bold shrink-0',
                            active
                              ? 'bg-[#0f3d82]/10 dark:bg-blue-950 text-[#0f3d82] dark:text-[#93c5fd]'
                              : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          )}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ============================================================ */}
        {/* TAB 1: CONTENT-FIRST READING LAYOUT (Bài học lên đầu ngay!)   */}
        {/* ============================================================ */}
        {activeTab === 'theory' && (
          <div className="space-y-4">
            {/* Slim 1-Row Reading Action Toolbar */}
            <div className="flex items-center justify-between gap-1.5 pb-0.5 relative">
              {/* Multi-page sub-tab bar: Bản chính + extra pages + "+ Thêm trang" */}
              <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
                {!mainHidden && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveDocTabId('main');
                    setDraftTheory(lesson.theory_markdown || '');
                    setEditorPreview(false);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                    activeDocTabId === 'main'
                      ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  )}
                >
                  <FileText className="w-3.5 h-3.5" />
                  {mainTitle}
                </button>
                )}
                {visibleDocs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      setActiveDocTabId(doc.id);
                      setDraftTheory(doc.content || '');
                      setEditorPreview(false);
                    }}
                    className={cn(
                      'inline-flex items-center h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                      activeDocTabId === doc.id
                        ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    {doc.title}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setRenamingDocId(null);
                    setNewDocTabTitle('');
                    setNewDocTabContent('');
                    setAddingDocTab(true);
                  }}
                  className="inline-flex items-center gap-1 h-8 px-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[#0f3d82] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm trang
                </button>
              </div>

              {/* Clean Right Controls: Nhập / Sửa Markdown + compact '⋯' Reading Options */}
              <div className="flex items-center gap-1.5 shrink-0">
                {!zenMode && hasTheory && (
                  <button
                    id="btn-toggle-markdown-editor"
                    type="button"
                    onClick={() => {
                      if (markdownEditorOpen) {
                        setMarkdownEditorOpen(false);
                      } else {
                        openInlineMarkdownEditor();
                      }
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer',
                      markdownEditorOpen
                        ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#0f3d82]'
                    )}
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#0f3d82] dark:text-[#93c5fd]" />
                    <span>{isCoreReadOnlyMain ? 'Thêm bản riêng' : 'Nhập / Sửa Markdown'}</span>
                  </button>
                )}

                <div ref={moreToolsRef} className="relative">
                  <button
                    id="btn-more-reading-tools"
                    type="button"
                    onClick={() => setMoreToolsOpen((v) => !v)}
                    aria-label="Tùy chọn đọc bài (Cỡ chữ, Cấp tốc, Chỉnh sửa)"
                    className={cn(
                      'inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer',
                      moreToolsOpen || highYieldMode
                        ? 'border-[#0f3d82] bg-[#f0f5ff] dark:bg-blue-950/50 text-[#0f3d82] dark:text-[#93c5fd]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-[#0f3d82]'
                    )}
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {moreToolsOpen && (
                    <div className="absolute right-0 top-10 z-40 w-60 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 space-y-1.5">
                      {hasTheory && (
                        <div className="px-2 py-1.5 space-y-1.5 border-b border-slate-100 dark:border-slate-800">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            <Type className="w-3.5 h-3.5" />
                            Cỡ chữ đọc bài
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {(
                              [
                                { id: 'sm', label: 'A-' },
                                { id: 'md', label: 'A' },
                                { id: 'lg', label: 'A+' },
                                { id: 'xl', label: 'A++' },
                              ] as const
                            ).map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => selectReadingFontScale(s.id)}
                                className={cn(
                                  'h-7 rounded-lg font-mono text-xs font-bold cursor-pointer transition-colors',
                                  readingFontScale === s.id
                                    ? 'bg-[#0f3d82] text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                )}
                              >
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {hasTheory && (
                        <button
                          type="button"
                          onClick={() => {
                            setHighYieldMode((v) => !v);
                            setMoreToolsOpen(false);
                          }}
                          className={cn(
                            'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors',
                            highYieldMode
                              ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          )}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Zap className="w-3.5 h-3.5 text-amber-500" />
                            Chế độ Cấp tốc (High-Yield)
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                            {highYieldMode ? 'BẬT' : 'TẮT'}
                          </span>
                        </button>
                      )}

                      {pageCount > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setMoreToolsOpen(false);
                              openInlineMarkdownEditor();
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#0f3d82] dark:text-teal-400" />
                            Sửa nội dung trang này
                          </button>
                          <div className="border-t border-slate-100 dark:border-slate-800 pt-1 mt-1 space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setMoreToolsOpen(false);
                                openRenameDocDialog();
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#0f3d82] dark:text-teal-400" />
                              Đổi tên trang
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMoreToolsOpen(false);
                                if (!activeDocTabId) return;
                                if (window.confirm('Xóa trang lý thuyết này? Thao tác sẽ đồng bộ xóa trên mọi thiết bị.')) {
                                  void handleDeleteDocTab(activeDocTabId);
                                }
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#b91c1c] dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Xóa trang
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {addingDocTab && (
              <div
                className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/50 p-3"
                role="dialog"
                aria-modal="true"
              >
                <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0f3d82] dark:text-[#93c5fd]">
                      {renamingDocId ? 'Đổi tên trang' : 'Thêm trang lý thuyết'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingDocTab(false);
                        setRenamingDocId(null);
                      }}
                      aria-label="Đóng"
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newDocTabTitle}
                    onChange={(e) => setNewDocTabTitle(e.target.value)}
                    placeholder="Tên trang (vd: ChatGPT, Gemini...)"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-[#0f3d82]"
                  />
                  {!renamingDocId && (
                    <textarea
                      value={newDocTabContent}
                      onChange={(e) => setNewDocTabContent(e.target.value)}
                      placeholder="Dán nội dung Markdown vào đây..."
                      rows={10}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#0f3d82]"
                    />
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAddingDocTab(false);
                        setRenamingDocId(null);
                      }}
                      className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAddDocTab()}
                      className="h-9 px-4 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-semibold cursor-pointer"
                    >
                      Lưu
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Active Recall Cloze Control Strip (for user-selected Custom Clozes created by highlighting text) */}
            {hasTheory && clozes.length > 0 && (
              <div className="rounded-xl border border-[#0f3d82]/20 dark:border-blue-800/70 bg-[#f5f8ff] dark:bg-blue-950/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                  <EyeOff className="w-3.5 h-3.5 text-[#b91c1c] dark:text-rose-400 shrink-0" />
                  <span>
                    <strong>Tự truy hồi Cloze:</strong> Đang che {clozes.length} đoạn bạn tự chọn · Chạm vào từng ô che để lật đáp án (hoặc bôi đen đoạn mới → <strong>Che Cloze</strong>).
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setClozeRevealTick((prev) => ({ mode: 'reveal', seq: (prev?.seq || 0) + 1 }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    Lật hết
                  </button>
                  <button
                    type="button"
                    onClick={() => setClozeRevealTick((prev) => ({ mode: 'hide', seq: (prev?.seq || 0) + 1 }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Che lại hết
                  </button>
                </div>
              </div>
            )}

            {/* Existing Saved Illustrations Gallery Strip (only renders if lesson already has saved visuals) */}
            <MedicalVisualAtlas
              lesson={lesson}
              studioOpen={false}
              onCloseStudio={() => {}}
              canEditContent={!isCoreReadOnlyMain}
            />

            {/* Empty State when user deleted all theory tabs */}
            {pageCount === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-[#f0f5ff] dark:bg-slate-800 text-[#0f3d82] dark:text-[#93c5fd] flex items-center justify-center mx-auto">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Chưa có trang lý thuyết nào
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Bấm nút bên dưới để thêm trang lý thuyết mới (Markdown, giáo trình, ChatGPT, Gemini...).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingDocId(null);
                    setNewDocTabTitle('');
                    setNewDocTabContent('');
                    setAddingDocTab(true);
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Thêm trang
                </button>
              </div>
            )}

            {/* MAIN CONTENT: Protected Verbatim Theory Content Card */}
            {pageCount > 0 && hasTheory && (
              <ContentProtection
                label={`Lý thuyết STT ${lesson.stt}`}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8 shadow-xs"
              >
                <div ref={theoryProseRef} className={`reading-scale-${readingFontScale}`}>
                  <MarkdownViewer
                    content={highYieldMode ? highYieldMarkdown : displayedMarkdown}
                    showToc={!highYieldMode && !zenMode}
                  />
                  <LessonHighlightToolbar
                    containerRef={theoryProseRef}
                    highlights={highlights}
                    clozes={clozes}
                    autoClozeActive={false}
                    clozeRevealTick={clozeRevealTick}
                    onAddHighlight={handleAddHighlight}
                    onAddCloze={handleAddCloze}
                    onAskAiSelection={handleAskAiHighlight}
                  />
                </div>
              </ContentProtection>
            )}

            {/* Saved Custom Clozes & Yellow Highlights Drawer */}
            <LessonHighlightsDrawer
              highlights={highlights}
              clozes={clozes}
              onDeleteHighlight={handleDeleteHighlight}
              onDeleteCloze={handleDeleteCloze}
              onAskAi={handleAskAiHighlight}
            />

            {/* Clean Inline Verbatim Markdown Lecture Input / Editor Frame */}
            {!zenMode && pageCount > 0 && (
              <section
                id="guide-markdown-editor"
                ref={markdownEditorRef}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden"
              >
                {hasTheory && !markdownEditorOpen ? (
                  <button
                    type="button"
                    onClick={openInlineMarkdownEditor}
                    className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-[#f0f5ff] dark:bg-slate-800 text-[#0f3d82] dark:text-[#93c5fd] flex items-center justify-center shrink-0">
                        <Edit3 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                          {isCoreReadOnlyMain
                            ? 'Nhập / Lưu bản bài giảng Markdown riêng'
                            : 'Nhập / Sửa bài giảng Markdown'}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          Dán nội dung Markdown từ bên ngoài vào và bấm Lưu — hiển thị đúng nguyên bản 100%, không tự thêm bớt.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0f3d82] dark:text-[#93c5fd] shrink-0">
                      Mở khung sửa
                      <ChevronDown className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ) : (
                  <div className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-[#f0f5ff] dark:bg-slate-800 text-[#0f3d82] dark:text-[#93c5fd] flex items-center justify-center shrink-0 mt-0.5">
                          <Edit3 className="w-4 h-4" />
                        </div>
                        <div>
                          <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                            {isCoreReadOnlyMain
                              ? `Nhập bản bài giảng Markdown riêng · STT ${lesson.stt} (${lesson.lesson_code})`
                              : `Nhập / Sửa bài giảng Markdown · STT ${lesson.stt} (${lesson.lesson_code})`}
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Dán nội dung từ bên ngoài vào bấm Lưu là hiển thị đúng nguyên bản 100%, không tự thêm bớt.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                          <button
                            type="button"
                            onClick={() => setEditorPreview(false)}
                            className={cn(
                              'px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer',
                              !editorPreview
                                ? 'bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] shadow-2xs'
                                : 'text-slate-600 dark:text-slate-300'
                            )}
                          >
                            Soạn thảo
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditorPreview(true)}
                            className={cn(
                              'px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer',
                              editorPreview
                                ? 'bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] shadow-2xs'
                                : 'text-slate-600 dark:text-slate-300'
                            )}
                          >
                            Xem trước
                          </button>
                        </div>

                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:border-[#0f3d82]">
                          {uploadingImg ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3.5 h-3.5 text-[#0f3d82] dark:text-[#93c5fd]" />
                          )}
                          <span>{uploadingImg ? 'Đang tải...' : 'Chèn ảnh'}</span>
                          <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                        </label>
                      </div>
                    </div>

                    {editorPreview ? (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-950/30 p-4 sm:p-6 min-h-[260px]">
                        {draftTheory.trim() ? (
                          <MarkdownViewer content={draftTheory} showToc={false} />
                        ) : (
                          <p className="text-xs text-slate-400">Chưa có nội dung Markdown để xem trước.</p>
                        )}
                      </div>
                    ) : (
                      <textarea
                        value={draftTheory}
                        onChange={(e) => setDraftTheory(e.target.value)}
                        rows={14}
                        placeholder="Dán nguyên bản bài giảng Markdown (hỗ trợ bảng GFM, công thức LaTeX $...$ / $$...$$, sơ đồ ```mermaid) vào đây..."
                        className="w-full min-h-[280px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 sm:p-4 font-mono text-xs sm:text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f3d82]/30 focus:border-[#0f3d82]"
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {draftTheory.length.toLocaleString('vi-VN')} ký tự
                      </span>
                      <div className="flex items-center gap-2">
                        {hasTheory && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftTheory(activeDocContent);
                              setEditorPreview(false);
                              setMarkdownEditorOpen(false);
                            }}
                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            Đóng
                          </button>
                        )}
                        <button
                          id="btn-save-markdown-theory"
                          type="button"
                          onClick={handleSaveTheory}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-2xs"
                        >
                          <Save className="w-4 h-4" />
                          Lưu bài giảng
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Post-Reading Section: Exclusive Clinical Pearls */}
            {(displayPearls || isAdmin) && !zenMode && (
              displayPearls || editingPearls ? (
                <div className="rounded-2xl border border-amber-200/90 dark:border-amber-800/70 bg-gradient-to-br from-amber-50/80 via-white to-teal-50/40 dark:from-amber-950/30 dark:via-slate-900 dark:to-teal-950/20 p-4 sm:p-5 space-y-2.5 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wider shadow-2xs">
                        <Award className="w-3 h-3" />
                        Đã thẩm định bởi Top BSNT HMU
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                        Góc nhìn Nội trú &amp; Bẫy lâm sàng thực chiến
                      </span>
                    </div>
                    {isAdmin && !editingPearls && (
                      <button
                        type="button"
                        onClick={() => {
                          setPearlsDraft(displayPearls);
                          setEditingPearls(true);
                        }}
                        className="text-xs font-semibold text-[#0f3d82] dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        Chỉnh sửa góc nhìn
                      </button>
                    )}
                  </div>

                  {editingPearls ? (
                    <div className="space-y-2">
                      <textarea
                        rows={4}
                        value={pearlsDraft}
                        onChange={(e) => setPearlsDraft(e.target.value)}
                        placeholder="Đúc kết kinh nghiệm đi buồng, mẹo nhớ nhanh và bẫy mất điểm kinh điển của bài này..."
                        className="w-full rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPearls(false)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateLessonPatch(lesson.stt, { clinical_pearls: pearlsDraft });
                            setEditingPearls(false);
                            showToast('Đã lưu Góc nhìn Nội trú thực chiến!', 'success');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Lưu điểm nhấn độc quyền
                        </button>
                      </div>
                    </div>
                  ) : (
                    <MarkdownViewer content={displayPearls} showToc={false} />
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-amber-300/80 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 px-4 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
                    <Award className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="font-semibold">Góc nhìn Nội trú &amp; Bẫy lâm sàng</span>
                    <span className="hidden sm:inline text-amber-700/80 dark:text-amber-300/70">(Chưa có đúc kết riêng)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPearlsDraft('');
                      setEditingPearls(true);
                    }}
                    className="text-xs font-bold text-[#0f3d82] dark:text-teal-300 hover:underline cursor-pointer shrink-0"
                  >
                    + Thêm đúc kết
                  </button>
                </div>
              )
            )}

            {/* Personal Cloud-Synced Notes Box */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="lesson-user-notes"
                  className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  Ghi chú cá nhân (đồng bộ Cloud)
                </label>
                <span className="text-xs font-medium text-slate-400 flex items-center gap-1">
                  {notesSaveState === 'saving' && (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Đang lưu...
                    </>
                  )}
                  {notesSaveState === 'saved' && (
                    <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Đã lưu
                    </span>
                  )}
                </span>
              </div>
              <textarea
                id="lesson-user-notes"
                rows={4}
                value={notesDraft}
                onChange={(e) => handleNotesChange(e.target.value)}
                placeholder="Ghi lại điểm hay nhầm, công thức, liều thuốc hoặc kinh nghiệm đi lâm sàng cho bài này..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f3d82]/30 focus:border-[#0f3d82]"
              />
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: LUYỆN TẬP TRẮC NGHIỆM (MCQ & ĐÚNG/SAI)                */}
        {/* ============================================================ */}
        {activeTab === 'quiz' && (
          <ContentProtection label={`Trắc nghiệm STT ${lesson.stt}`} className="space-y-4">
            {(cloudWriteBannerError || (syncState === 'error' && syncError)) && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-3.5 space-y-2 text-xs text-rose-900 dark:text-rose-200"
              >
                <div className="font-bold text-[#b91c1c] dark:text-rose-300">
                  Cảnh báo: Chưa xác nhận lưu lên Supabase Cloud!
                </div>
                <div className="font-mono text-[11px] break-all">
                  {cloudWriteBannerError || syncError}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await forceCloudSync();
                      setCloudWriteBannerError(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white font-semibold cursor-pointer"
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
                      showToast(`Đã tải file Backup JSON (${payload.questions.length} câu hỏi)!`, 'success');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white font-semibold cursor-pointer"
                  >
                    Tải file Backup JSON ngay
                  </button>
                </div>
              </div>
            )}
            {/* Compact Top Row: Filter pills + single '+ Tạo / Nhập đề' drawer toggle */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
                  {[
                    { id: 'all' as const, label: `Tất cả (${totalQuizCount})` },
                    { id: 'MCQ_SINGLE' as const, label: `MCQ (${mcqQuestions.length})` },
                    { id: 'TRUE_FALSE_GROUP' as const, label: `Đ/S (${tfQuestions.length})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setQuizFilter(f.id)}
                      className={cn(
                        'px-2 sm:px-2.5 py-1.5 rounded-lg text-[11.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                        quizFilter === f.id
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {totalQuizCount > 0 && (
                  <button
                    id="btn-toggle-bulk-select"
                    type="button"
                    onClick={() => {
                      setBulkSelectMode((prev) => {
                        if (prev) setSelectedQIds(new Set());
                        return !prev;
                      });
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-[11.5px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                      bulkSelectMode
                        ? 'bg-[#b91c1c] border-[#b91c1c] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#0f3d82]'
                    )}
                  >
                    <span>{bulkSelectMode ? 'Hủy chọn' : 'Chọn nhiều'}</span>
                  </button>
                )}

                <button
                  id="btn-toggle-quiz-creator"
                  type="button"
                  onClick={() => setQuizCreatorOpen((v) => !v)}
                  className={cn(
                    'inline-flex items-center gap-1 h-8 px-2.5 sm:px-3 rounded-lg border text-[11.5px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    quizCreatorOpen || totalQuizCount === 0
                      ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                      : 'border-[#0f3d82]/25 dark:border-teal-800 bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-teal-300 hover:bg-[#f0f5ff] dark:hover:bg-teal-950/40'
                  )}
                >
                  {aiLoading === 'mcq_5' || aiLoading === 'tf_1' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>Tạo đề</span>
                  {quizCreatorOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Collapsible Creation & Import Drawer (collapsed by default when questions exist!) */}
              {(quizCreatorOpen || totalQuizCount === 0) && (
                <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3 shadow-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center h-9 rounded-lg border border-[#0f3d82]/30 dark:border-teal-700 bg-[#f0f5ff] dark:bg-teal-950/40 overflow-hidden">
                      <input
                        id="input-mcq-count"
                        type="number"
                        min={1}
                        max={50}
                        value={mcqAddCount}
                        onChange={(e) => setMcqAddCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                        aria-label="Số câu MCQ muốn tạo thêm"
                        className="w-10 px-1 bg-transparent text-center font-mono text-xs font-bold text-[#0f3d82] dark:text-teal-200 focus:outline-none"
                      />
                      <button
                        id="btn-generate-5-mcq"
                        type="button"
                        disabled={aiLoading !== null}
                        onClick={() => handleGenerateTargeted('mcq_5')}
                        className="inline-flex items-center gap-1 h-full px-3 bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                      >
                        {aiLoading === 'mcq_5' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        Thêm MCQ
                      </button>
                    </div>

                    <div className="inline-flex items-center h-9 rounded-lg border border-[#b91c1c]/30 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/40 overflow-hidden">
                      <input
                        id="input-tf-count"
                        type="number"
                        min={1}
                        max={50}
                        value={tfAddCount}
                        onChange={(e) => setTfAddCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                        aria-label="Số câu Đúng/Sai muốn tạo thêm"
                        className="w-10 px-1 bg-transparent text-center font-mono text-xs font-bold text-[#b91c1c] dark:text-rose-200 focus:outline-none"
                      />
                      <button
                        id="btn-generate-1-tf"
                        type="button"
                        disabled={aiLoading !== null}
                        onClick={() => handleGenerateTargeted('tf_1')}
                        className="inline-flex items-center gap-1 h-full px-3 bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                      >
                        {aiLoading === 'tf_1' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        Thêm Đ/S
                      </button>
                    </div>

                    {isAdmin && (
                      <Link
                        href={`/import?stt=${lesson.stt}&tab=json`}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        Import JSON
                      </Link>
                    )}
                  </div>

                  {genProgress && (
                    <div className="space-y-1" role="status" aria-live="polite">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#0f3d82] dark:text-teal-300">
                        <span>
                          Đang tạo {Math.min(genProgress.done + 1, genProgress.total)}/{genProgress.total}...
                        </span>
                        <span className="font-mono">Đã lưu {genProgress.done}/{genProgress.total}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0f3d82] transition-all duration-300"
                          style={{ width: `${Math.round((genProgress.done / genProgress.total) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Personalized Focus Topic Input */}
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <label
                        htmlFor="input-question-focus"
                        className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0"
                      >
                        Trọng tâm tạo câu hỏi (tùy chọn):
                      </label>
                      <div className="relative flex-1">
                        <input
                          id="input-question-focus"
                          type="text"
                          value={questionFocusTopic}
                          onChange={(e) => setQuestionFocusTopic(e.target.value)}
                          placeholder="VD: Chỉ tập trung vào phân độ, liều thuốc & chống chỉ định, hoặc phần khó nhớ..."
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 pl-3 pr-8 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f3d82]/25 focus:border-[#0f3d82]"
                        />
                        {questionFocusTopic && (
                          <button
                            type="button"
                            onClick={() => setQuestionFocusTopic('')}
                            aria-label="Xóa trọng tâm"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        'Cơ chế bệnh sinh',
                        'Chẩn đoán phân biệt',
                        'Liều thuốc & Chống chỉ định',
                        'Xử trí cấp cứu',
                        'Bẫy thi dễ nhầm',
                      ].map((chip) => {
                        const active = questionFocusTopic.toLowerCase().includes(chip.toLowerCase());
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() =>
                              setQuestionFocusTopic((prev) => {
                                const cur = prev.trim();
                                if (!cur) return chip;
                                if (cur.toLowerCase().includes(chip.toLowerCase())) return cur;
                                return `${cur}, ${chip}`;
                              })
                            }
                            className={cn(
                              'px-2 py-0.5 rounded-full text-[10.5px] font-medium border transition-colors cursor-pointer',
                              active
                                ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0f3d82]'
                            )}
                          >
                            + {chip}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Slim Single-Row Horizontal Scrollable Practice Bar */}
              {totalQuizCount > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    id="btn-toggle-shuffle"
                    type="button"
                    onClick={handleToggleShuffle}
                    className={cn(
                      'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                      shuffleActive
                        ? 'bg-teal-600 border-teal-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-teal-500'
                    )}
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    {shuffleActive ? 'Đang đảo' : 'Đảo câu'}
                  </button>

                  {shuffleActive && (
                    <button
                      id="btn-reshuffle"
                      type="button"
                      onClick={handleReshuffle}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Trộn lại
                    </button>
                  )}

                  <button
                    id="btn-reset-all"
                    type="button"
                    onClick={handleResetAll}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>

                  <button
                    id="btn-redo-wrong"
                    type="button"
                    onClick={handleRedoWrong}
                    disabled={wrongQuizIdSet.size === 0}
                    className={cn(
                      'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40',
                      practiceSubset === 'wrong'
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                    )}
                  >
                    Câu sai ({wrongQuizIdSet.size})
                  </button>

                  <button
                    id="btn-toggle-hidden-questions"
                    type="button"
                    role="switch"
                    aria-checked={showHiddenQuestions}
                    onClick={handleToggleShowHidden}
                    title={
                      showHiddenQuestions
                        ? 'Đang bật xem lại toàn bộ đề (bấm để ẩn lại các câu dễ)'
                        : 'Bật để hiện lại toàn bộ câu hỏi đã ẩn và bỏ ẩn khi cần'
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                      showHiddenQuestions
                        ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-[#0f3d82]'
                    )}
                  >
                    {showHiddenQuestions ? (
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>Đã ẩn ({hiddenCountInLesson})</span>
                    <span
                      className={cn(
                        'w-6 h-3.5 rounded-full p-0.5 flex items-center transition-colors',
                        showHiddenQuestions
                          ? 'bg-white/30 justify-end'
                          : 'bg-slate-200 dark:bg-slate-700 justify-start'
                      )}
                    >
                      <span
                        className={cn(
                          'w-2.5 h-2.5 rounded-full transition-colors',
                          showHiddenQuestions ? 'bg-white' : 'bg-slate-500 dark:bg-slate-300'
                        )}
                      />
                    </span>
                  </button>

                  {practiceSubset !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setPracticeSubset('all')}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Tất cả ({totalQuizCount})
                    </button>
                  )}

                  <Link
                    href={`/exam?stt=${lesson.stt}`}
                    className="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Thi thử nhanh
                  </Link>
                </div>
              )}

              {/* One-Time Dismissible UWorld Strikethrough Tip */}
              {!uworldTipDismissed && mcqQuestions.length > 0 && (quizFilter === 'all' || quizFilter === 'MCQ_SINGLE') && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-3 py-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Strikethrough className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">
                      {isTouchDevice
                        ? 'Mẹo: Bấm nút gạch ngang cạnh mỗi phương án để loại trừ đáp án nhiễu.'
                        : 'Mẹo: Bấm nút gạch ngang (hoặc chuột phải) để loại trừ đáp án nhiễu.'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={dismissUworldTip}
                    aria-label="Đóng mẹo"
                    className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {shuffleActive || practiceSubset !== 'all' ? (
              <section className="space-y-4">
                <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-900 dark:text-teal-200">
                  <span>
                    {practiceSubset === 'wrong' && <strong>Đang làm lại {focusedQuizQuestions.length} câu sai</strong>}
                    {practiceSubset === 'all' && shuffleActive && (
                      <strong>Đang bật chế độ Đảo câu &amp; Đảo đáp án ({focusedQuizQuestions.length} câu)</strong>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPracticeSubset('all');
                      setShuffleActive(false);
                    }}
                    className="underline font-semibold cursor-pointer"
                  >
                    Về danh sách gốc
                  </button>
                </div>

                {focusedQuizQuestions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 py-10 px-4 text-center space-y-2 text-xs text-slate-500">
                    <p>Không còn câu hỏi nào hiển thị trong bộ lọc hiện tại.</p>
                    {hiddenCountInLesson > 0 && !showHiddenQuestions && (
                      <button
                        type="button"
                        onClick={handleToggleShowHidden}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f3d82] text-white font-semibold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Hiện lại {hiddenCountInLesson} câu đã ẩn
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {focusedQuizQuestions.map((q, idx) => (
                      <QuestionPracticeCard
                        key={q.id}
                        question={q}
                        index={shuffleActive ? idx : (originalQuizIndexMap.get(q.id) ?? idx)}
                        lesson={lesson}
                        shuffleOptions={shuffleActive}
                        shuffleSeed={shuffleSeed}
                        resetVersion={resetVersion}
                        onAnswered={(isCorrect) => handleQuestionAnswered(q.id, isCorrect)}
                        onDeleted={handleQuestionDeleted}
                        selectMode={bulkSelectMode}
                        selected={selectedQIds.has(q.id)}
                        onToggleSelect={toggleSelectQuestion}
                      />
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <>
                {(quizFilter === 'all' || quizFilter === 'MCQ_SINGLE') && (
                  <section className="space-y-3">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2 px-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                      Trắc nghiệm 1 đáp án (MCQ · {mcqQuestions.length} câu)
                    </h2>
                    {mcqQuestions.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 py-10 px-4 text-center text-xs text-slate-500">
                        Chưa có câu hỏi MCQ cho bài này.
                      </div>
                    ) : visibleMcqQuestions.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 py-8 px-4 text-center space-y-2 text-xs text-slate-500">
                        <p>Toàn bộ {mcqQuestions.length} câu MCQ của bài này đang được ẩn (câu dễ).</p>
                        <button
                          type="button"
                          onClick={handleToggleShowHidden}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f3d82] text-white font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Hiện lại full đề ({hiddenCountInLesson} câu đã ẩn)
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {visibleMcqQuestions.map((q, idx) => (
                          <QuestionPracticeCard
                            key={q.id}
                            question={q}
                            index={originalQuizIndexMap.get(q.id) ?? idx}
                            lesson={lesson}
                            shuffleOptions={false}
                            shuffleSeed={shuffleSeed}
                            resetVersion={resetVersion}
                            onAnswered={(isCorrect) => handleQuestionAnswered(q.id, isCorrect)}
                            onDeleted={handleQuestionDeleted}
                            selectMode={bulkSelectMode}
                            selected={selectedQIds.has(q.id)}
                            onToggleSelect={toggleSelectQuestion}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {(quizFilter === 'all' || quizFilter === 'TRUE_FALSE_GROUP') && (
                  <section className="space-y-3 pt-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2 px-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      Đúng / Sai 4 ý chuẩn HMU ({tfQuestions.length} câu)
                    </h2>
                    {tfQuestions.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 py-10 px-4 text-center text-xs text-slate-500">
                        Chưa có câu hỏi Đúng/Sai 4 ý cho bài này.
                      </div>
                    ) : visibleTfQuestions.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 py-8 px-4 text-center space-y-2 text-xs text-slate-500">
                        <p>Toàn bộ {tfQuestions.length} câu Đúng/Sai của bài này đang được ẩn.</p>
                        <button
                          type="button"
                          onClick={handleToggleShowHidden}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f3d82] text-white font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Hiện lại full đề ({hiddenCountInLesson} câu đã ẩn)
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {visibleTfQuestions.map((q, idx) => (
                          <QuestionPracticeCard
                            key={q.id}
                            question={q}
                            index={
                              quizFilter === 'all'
                                ? (originalQuizIndexMap.get(q.id) ?? mcqQuestions.length + idx)
                                : (originalTfIndexMap.get(q.id) ?? idx)
                            }
                            lesson={lesson}
                            shuffleOptions={false}
                            shuffleSeed={shuffleSeed}
                            resetVersion={resetVersion}
                            onAnswered={(isCorrect) => handleQuestionAnswered(q.id, isCorrect)}
                            onDeleted={handleQuestionDeleted}
                            selectMode={bulkSelectMode}
                            selected={selectedQIds.has(q.id)}
                            onToggleSelect={toggleSelectQuestion}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </>
            )}

            {/* Floating Bulk Delete Action Bar (positioned cleanly above iOS bottom nav + safe-area) */}
            {bulkSelectMode && (
              <div
                className={cn(
                  'fixed inset-x-0 z-40 px-3 pointer-events-none transition-all',
                  !zenMode && 'lg:pl-64',
                  !zenMode
                    ? 'bottom-[calc(4.35rem+env(safe-area-inset-bottom))] lg:bottom-4'
                    : 'bottom-[max(0.75rem,env(safe-area-inset-bottom))]'
                )}
              >
                <div className="pointer-events-auto max-w-2xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-[#0f3d82] dark:text-[#93c5fd] font-mono tabular-nums px-2 py-1 rounded-lg bg-[#f0f5ff] dark:bg-blue-950/60">
                      Đã chọn {selectedQIds.size}
                    </span>
                    <button
                      type="button"
                      onClick={handleSelectAllDisplayed}
                      className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0f3d82] cursor-pointer"
                    >
                      Chọn tất cả
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedQIds(new Set())}
                      disabled={selectedQIds.size === 0}
                      className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                    >
                      Bỏ chọn
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectDuplicateQuestions}
                      className="h-7 px-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer"
                    >
                      Chọn bản trùng
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={selectedQIds.size === 0 || bulkDeleting}
                    onClick={() => setBulkConfirmOpen(true)}
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-40 text-white text-xs font-bold cursor-pointer shadow-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Xóa ({selectedQIds.size})
                  </button>
                </div>
              </div>
            )}

            {/* Bulk Delete Confirmation Modal */}
            {bulkConfirmOpen && (
              <div
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
                onClick={() => !bulkDeleting && setBulkConfirmOpen(false)}
              >
                <div
                  className="w-full max-w-md rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-5 space-y-3.5 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="space-y-1">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      Xác nhận xóa {selectedQIds.size} câu hỏi?
                    </h3>
                    <p className="text-xs text-rose-700 dark:text-rose-300">
                      Các câu đã chọn sẽ bị xóa vĩnh viễn và đồng bộ xóa trên mọi thiết bị.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1.5 max-h-44 overflow-y-auto">
                    {displayedTab2Questions
                      .filter((q) => selectedQIds.has(q.id))
                      .slice(0, 5)
                      .map((q, i) => (
                        <div key={q.id} className="text-xs text-slate-700 dark:text-slate-300 line-clamp-1">
                          <span className="font-mono font-bold text-slate-500 mr-1.5">{i + 1}.</span>
                          {q.stem}
                        </div>
                      ))}
                    {selectedQIds.size > 5 && (
                      <div className="text-[11px] font-semibold text-slate-500 pt-0.5">
                        … và {selectedQIds.size - 5} câu hỏi khác
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={bulkDeleting}
                      onClick={() => setBulkConfirmOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      disabled={bulkDeleting}
                      onClick={() => void handleConfirmBulkDelete()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {bulkDeleting ? 'Đang xóa...' : `Xóa vĩnh viễn ${selectedQIds.size} câu`}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </ContentProtection>
        )}

        {/* ============================================================ */}
        {/* TAB 3: CASE LÂM SÀNG                                         */}
        {/* ============================================================ */}
        {activeTab === 'cases' && (
          <ContentProtection label={`Case lâm sàng STT ${lesson.stt}`} className="space-y-4">
            {/* Compact Top Row: Smooth horizontal-scroll Case selector + '+ Tạo / Nhập Case' toggle */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 min-w-0">
                {clinicalCases.length > 0 ? (
                  <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x pr-1">
                    {clinicalCases.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveCaseIdx(idx)}
                        className={cn(
                          'shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors',
                          activeCaseIdx === idx
                            ? 'bg-[#0f3d82] text-white'
                            : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
                        )}
                      >
                        Case #{idx + 1} ({c.payload.sub_questions.length} câu)
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 dark:text-slate-400 min-w-0 truncate">
                    Case lâm sàng 4 bước tuần tự chuẩn bệnh phòng
                  </div>
                )}

                <button
                  id="btn-toggle-case-creator"
                  type="button"
                  onClick={() => setCaseCreatorOpen((v) => !v)}
                  className={cn(
                    'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    caseCreatorOpen || clinicalCases.length === 0
                      ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                      : 'border-[#0f3d82]/25 dark:border-teal-800 bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-teal-300 hover:bg-[#f0f5ff] dark:hover:bg-teal-950/40'
                  )}
                >
                  {aiLoading === 'case_1' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>Tạo / Nhập Case</span>
                  {caseCreatorOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Collapsible Case Creation Drawer (collapsed by default when cases exist!) */}
              {(caseCreatorOpen || clinicalCases.length === 0) && (
                <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3 shadow-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center h-9 rounded-lg border border-[#0f3d82]/30 dark:border-teal-700 bg-[#f0f5ff] dark:bg-teal-950/40 overflow-hidden">
                      <input
                        id="input-case-count"
                        type="number"
                        min={1}
                        max={5}
                        value={caseAddCount}
                        onChange={(e) => setCaseAddCount(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
                        aria-label="Số Case lâm sàng muốn tạo thêm"
                        className="w-10 px-1 bg-transparent text-center font-mono text-xs font-bold text-[#0f3d82] dark:text-teal-200 focus:outline-none"
                      />
                      <button
                        id="btn-generate-1-case"
                        type="button"
                        disabled={aiLoading !== null}
                        onClick={() => handleGenerateTargeted('case_1')}
                        className="inline-flex items-center gap-1 h-full px-3 bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                      >
                        {aiLoading === 'case_1' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        Thêm Case (4 câu)
                      </button>
                    </div>
                    {isAdmin && (
                      <Link
                        href={`/import?stt=${lesson.stt}&tab=json`}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        Import JSON
                      </Link>
                    )}
                  </div>

                  {/* Personalized Focus Topic Input for Targeted Case Creation */}
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2">
                    <label
                      htmlFor="input-case-focus"
                      className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0"
                    >
                      Trọng tâm tạo Case (tùy chọn):
                    </label>
                    <div className="relative flex-1">
                      <input
                        id="input-case-focus"
                        type="text"
                        value={questionFocusTopic}
                        onChange={(e) => setQuestionFocusTopic(e.target.value)}
                        placeholder="VD: Ca bệnh biến chứng nặng, chẩn đoán phân biệt khó, hoặc tình huống chống chỉ định..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 pl-3 pr-8 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f3d82]/25 focus:border-[#0f3d82]"
                      />
                      {questionFocusTopic && (
                        <button
                          type="button"
                          onClick={() => setQuestionFocusTopic('')}
                          aria-label="Xóa trọng tâm Case"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {clinicalCases.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 px-4 text-center space-y-3">
                <Stethoscope className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Chưa có Case lâm sàng cho bài này
                </p>
              </div>
            ) : (
              <ClinicalCaseView
                key={clinicalCases[Math.min(activeCaseIdx, clinicalCases.length - 1)].id}
                clinicalCase={clinicalCases[Math.min(activeCaseIdx, clinicalCases.length - 1)]}
                lesson={lesson}
                shuffleOptions={shuffleActive}
                shuffleSeed={shuffleSeed}
                resetVersion={resetVersion}
                onDeleted={handleQuestionDeleted}
              />
            )}
          </ContentProtection>
        )}
      </div>
    </div>
  );
}
