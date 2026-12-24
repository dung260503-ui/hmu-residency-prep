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
  CheckSquare,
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
  Headphones,
  HelpCircle,
  Image as ImageIcon,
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
  ShieldCheck,
  Shuffle,
  Sparkles,
  Square,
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
import { MarkdownViewer } from '@/components/MarkdownViewer';
import { QuestionPracticeCard } from '@/components/QuestionPracticeCard';
import { ClinicalCaseView } from '@/components/ClinicalCaseView';
import { QuickLessonSwitcher } from '@/components/QuickLessonSwitcher';
import { NotebookSourcesPanel } from '@/components/NotebookSourcesPanel';
import { LectureQualityPanel } from '@/components/LectureQualityPanel';
import { ContentProtection } from '@/components/ContentProtection';
import { LessonAudioPlayer } from '@/components/LessonAudioPlayer';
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
import { MedicalVisualAtlas, isVisualAtlasSource } from '@/components/MedicalVisualAtlas';
import { isCchn128Lesson, getModuleCodeFromLessonCode, MODULE_MAP } from '@/data/curriculum_meta';
import { buildLessonMetadataContext, formatMetadataPromptBlock } from '@/lib/lessonMetadata';
import { validateLectureQuality, type LectureValidationCheck } from '@/lib/lectureValidator';
import {
  DEFAULT_GLOBAL_MASTER_PROMPT,
  computeShortHash,
  computeSourcesSignature,
} from '@/lib/saasConfig';
import type {
  ClinicalCaseQuestion,
  LessonChecklist,
  LessonStatus,
  McqQuestion,
  TheoryDocTab,
  TrueFalseQuestion,
} from '@/types';

type DetailTab = 'theory' | 'quiz' | 'cases';
type AiActionMode =
  | 'theory'
  | 'deep_theory'
  | 'synthesize_sources'
  | 'merge_theory'
  | 'resume_theory'
  | 'improve_quality'
  | 'mcq_5'
  | 'tf_1'
  | 'case_1'
  | 'questions';
type PracticeSubset = 'all' | 'wrong' | 'selected';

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
    user,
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
  const [toolsTopOpen, setToolsTopOpen] = useState(false);

  // Multi-Tab Markdown Documents ("main" or tab id)
  const [activeDocTabId, setActiveDocTabId] = useState<string>('main');
  const [addingDocTab, setAddingDocTab] = useState(false);
  const [newDocTabTitle, setNewDocTabTitle] = useState('');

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

  // Reading UX upgrades: Font scale, Audio study mode, Visual Atlas studio, Highlights, Cloze Active Recall & Top Progress bar
  const [readingFontScale, setReadingFontScale] = useState<'sm' | 'md' | 'lg' | 'xl'>('md');
  const [audioPlayerOpen, setAudioPlayerOpen] = useState(false);
  const [visualStudioOpen, setVisualStudioOpen] = useState(false);
  const [readingProgressPct, setReadingProgressPct] = useState(0);
  const [highlights, setHighlights] = useState<LessonHighlightItem[]>([]);
  const [clozes, setClozes] = useState<LessonClozeItem[]>([]);
  const [autoClozeActive, setAutoClozeActive] = useState(false);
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
  const [practiceSubset, setPracticeSubset] = useState<PracticeSubset>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sessionWrongIds, setSessionWrongIds] = useState<string[]>([]);

  // Theory Editor Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [draftTheory, setDraftTheory] = useState('');
  const [editorPreview, setEditorPreview] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Auto-save Notes state
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSaveState, setNotesSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const notesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // AI generation & SSE Streaming state
  const [aiLoading, setAiLoading] = useState<AiActionMode | null>(null);
  const [streamingMarkdown, setStreamingMarkdown] = useState<string | null>(null);
  const [streamingModel, setStreamingModel] = useState<string | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);

  // Per-lesson reading position memory (remembers exact scrollY, tab, doc tab, and case across visits)
  const LESSON_READING_POS_KEY = 'hmu_lesson_reading_pos_v1';
  const readingHydratedSttRef = useRef<string | null>(null);
  const pendingScrollYRef = useRef<number | null>(null);
  const [readingRestoreTick, setReadingRestoreTick] = useState(0);
  const [showScrollTopBtn, setShowScrollTopBtn] = useState(false);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(true);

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
      setNotesSaveState('idle');
      setHighYieldMode(false);
      setEditingPearls(false);
      setToolsTopOpen(false);
      setQuizCreatorOpen(false);
      setCaseCreatorOpen(false);
      setShuffleActive(false);
      setShuffleSeed(0);
      setResetVersion(0);
      setPracticeSubset('all');
      setSelectedIds([]);
      setQuestionFocusTopic('');
      setSessionWrongIds([]);
      setAudioPlayerOpen(false);
      setVisualStudioOpen(false);
      setAutoClozeActive(false);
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
      const remaining = docEl.scrollHeight - (window.scrollY + window.innerHeight);
      const isLongPage = docEl.scrollHeight > window.innerHeight + 320;
      setShowScrollTopBtn(window.scrollY > 260);
      setShowScrollBottomBtn(isLongPage && remaining > 260);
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

  const focusedQuizQuestions = useMemo<Array<McqQuestion | TrueFalseQuestion>>(() => {
    let base = allQuizQuestions;
    if (quizFilter === 'MCQ_SINGLE') base = mcqQuestions;
    else if (quizFilter === 'TRUE_FALSE_GROUP') base = tfQuestions;

    if (practiceSubset === 'wrong') {
      base = base.filter((q) => wrongQuizIdSet.has(q.id));
    } else if (practiceSubset === 'selected') {
      const selSet = new Set(selectedIds);
      base = base.filter((q) => selSet.has(q.id));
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
    practiceSubset,
    wrongQuizIdSet,
    selectedIds,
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
  const activeDocContent = useMemo(() => {
    if (!lesson) return '';
    if (activeDocTabId === 'main') return lesson.theory_markdown;
    return theoryDocs.find((d) => d.id === activeDocTabId)?.content || '';
  }, [lesson, activeDocTabId, theoryDocs]);

  const validLessonCodes = useMemo(
    () => new Set(lessons.map((l) => l.lesson_code)),
    [lessons]
  );

  const displayedMarkdown = streamingMarkdown !== null ? streamingMarkdown : activeDocContent;

  const highYieldMarkdown = useMemo(
    () => (displayedMarkdown ? extractHighYieldMarkdown(displayedMarkdown) : ''),
    [displayedMarkdown]
  );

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
  const refSources = (lesson.sources || []).filter((s) => !isVisualAtlasSource(s));
  const visualCount = (lesson.sources || []).length - refSources.length;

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

  // Explicit Prompt/Source Change Guard (NEVER auto-overwrites existing lecture!)
  const effectivePromptText = (
    lesson.use_custom_prompt
      ? lesson.custom_prompt || settings.global_master_prompt || DEFAULT_GLOBAL_MASTER_PROMPT
      : settings.global_master_prompt || DEFAULT_GLOBAL_MASTER_PROMPT
  ).trim();
  const currentPromptHash = computeShortHash(effectivePromptText);
  const currentSourcesSig = computeSourcesSignature(refSources);
  // Only trigger Prompt/Source changed notice when the lesson actually has a recorded baseline hash/signature that differs!
  const hasPromptOrSourceChanged =
    activeDocTabId === 'main' &&
    lesson.theory_markdown.trim().length > 0 &&
    ((Boolean(lesson.last_generated_prompt_hash) &&
      lesson.last_generated_prompt_hash !== currentPromptHash) ||
      (lesson.last_generated_sources_sig !== undefined &&
        lesson.last_generated_sources_sig !== currentSourcesSig));

  const toggleSelectForRedo = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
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
    setPracticeSubset('wrong');
    setResetVersion((v) => v + 1);
    showToast(`Đang lọc ${wrongQuizIdSet.size} câu sai để làm lại.`, 'info');
  };

  const handleRedoSelected = () => {
    if (selectedIds.length === 0) {
      showToast('Hãy tick vào ô chọn ở góc trên trái các câu bạn muốn làm lại trước.', 'info');
      return;
    }
    setQuizFilter('all');
    setPracticeSubset('selected');
    setResetVersion((v) => v + 1);
    showToast(`Đang lọc ${selectedIds.length} câu bạn đã chọn để làm lại.`, 'info');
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

  const handleSaveTheory = async () => {
    if (activeDocTabId === 'main') {
      await updateLessonTheory(lesson.stt, draftTheory);
    } else {
      const nextDocs = theoryDocs.map((d) =>
        d.id === activeDocTabId ? { ...d, content: draftTheory, updated_at: new Date().toISOString() } : d
      );
      await updateLessonPatch(lesson.stt, { theory_docs: nextDocs });
    }
    setEditorOpen(false);
    showToast('Đã lưu nội dung tài liệu Markdown.', 'success');
  };

  const handleAddDocTab = async () => {
    const title = newDocTabTitle.trim() || `Tài liệu #${theoryDocs.length + 2}`;
    const newTab: TheoryDocTab = {
      id: generateId('doc'),
      title,
      content: `# ${title}\n\n`,
      updated_at: new Date().toISOString(),
    };
    await updateLessonPatch(lesson.stt, { theory_docs: [...theoryDocs, newTab] });
    setActiveDocTabId(newTab.id);
    setNewDocTabTitle('');
    setAddingDocTab(false);
    showToast(`Đã tạo tab tài liệu "${title}".`, 'success');
  };

  const handleDeleteDocTab = async (tabId: string) => {
    const nextDocs = theoryDocs.filter((d) => d.id !== tabId);
    await updateLessonPatch(lesson.stt, { theory_docs: nextDocs });
    if (activeDocTabId === tabId) setActiveDocTabId('main');
    showToast('Đã xóa tab tài liệu phụ.', 'info');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadMedicalImage(file, user?.id);
      const snippet = `\n\n![${file.name.replace(/\.[^.]+$/, '')}](${url})\n`;
      setDraftTheory((prev) => prev + snippet);
      showToast('Đã chèn hình ảnh vào bài lý thuyết!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải ảnh lên.', 'error');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleCancelTheoryStream = () => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
  };

  const isCoreReadOnlyMain =
    !isAdmin &&
    activeDocTabId === 'main' &&
    (Boolean(lesson.is_core) || Boolean(lesson.core_locked) || !lesson.is_custom);

  const persistTabMarkdown = async (
    markdown: string,
    stampPromptHash: boolean
  ) => {
    if (isCoreReadOnlyMain) {
      // Append-only for Students: never overwrite Admin's Core main lecture; save into Student's own personal tab!
      const personalTabId = `personal-ai-${lesson.stt}`;
      const existingPersonal = theoryDocs.find((d) => d.id === personalTabId);
      const nextDocs: TheoryDocTab[] = existingPersonal
        ? theoryDocs.map((d) =>
            d.id === personalTabId
              ? { ...d, content: markdown, updated_at: new Date().toISOString() }
              : d
          )
        : [
            ...theoryDocs,
            {
              id: personalTabId,
              title: 'Tài liệu bổ sung của tôi',
              content: markdown,
              updated_at: new Date().toISOString(),
            },
          ];
      await updateLessonPatch(lesson.stt, { theory_docs: nextDocs });
      setActiveDocTabId(personalTabId);
      return;
    }

    if (activeDocTabId === 'main') {
      await updateLessonPatch(lesson.stt, {
        theory_markdown: markdown,
        ...(stampPromptHash
          ? {
              last_generated_prompt_hash: currentPromptHash,
              last_generated_sources_sig: currentSourcesSig,
            }
          : {}),
      });
    } else {
      const nextDocs = theoryDocs.map((d) =>
        d.id === activeDocTabId ? { ...d, content: markdown, updated_at: new Date().toISOString() } : d
      );
      await updateLessonPatch(lesson.stt, { theory_docs: nextDocs });
    }
  };

  const handleAiTheorySynthesis = async (
    mode: 'synthesize_sources' | 'deep_theory' | 'merge_theory' | 'resume_theory',
    mergeDraft?: string
  ) => {
    if (aiLoading !== null) return;
    if (!consumeAiQuota()) return;

    const abortController = new AbortController();
    streamAbortRef.current = abortController;
    setAiLoading(mode);

    const basePrefix = mode === 'resume_theory' ? activeDocContent.trimEnd() + '\n\n' : '';
    let accumulated = basePrefix;
    let lastAutosaveAt = Date.now();
    let finishReason = 'STOP';
    let receivedAnyDelta = false;
    const MAX_AUTO_PASSES = 3;

    setStreamingMarkdown(basePrefix);
    setStreamingModel(settings.theory_model || 'gemini-2.5-flash');

    const streamOnePass = async (
      passMode: 'synthesize_sources' | 'deep_theory' | 'merge_theory' | 'resume_theory',
      resumeText: string
    ): Promise<{ gotDelta: boolean; passFinishReason: string }> => {
      const metadataBlock = formatMetadataPromptBlock(
        buildLessonMetadataContext(lesson, lessons)
      );

      const safeHeaders = await buildSafeApiHeaders(geminiApiKey);
      const res = await fetch('/api/ai/generate/stream', {
        method: 'POST',
        headers: safeHeaders,
        body: JSON.stringify({
          mode: passMode,
          lesson: {
            stt: lesson.stt,
            lesson_code: lesson.lesson_code,
            block_code: lesson.block_code,
            title: lesson.title,
            theory_markdown: passMode === 'resume_theory' ? resumeText : activeDocContent,
          },
          metadata_block: metadataBlock,
          sources: refSources,
          active_prompt: effectivePromptText,
          merge_draft: passMode === 'merge_theory' ? mergeDraft || '' : '',
          resume_from: passMode === 'resume_theory' ? resumeText : '',
          model: settings.theory_model || 'gemini-2.5-flash',
        }),
        signal: abortController.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(errData.error || 'Gemini API báo lỗi khi mở luồng Streaming.');
      }

      if (!res.body) {
        throw new Error('Trình duyệt không nhận được luồng stream từ server.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';
      let passGotDelta = false;
      let passFinishReason = 'STOP';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });

        const frames = sseBuffer.split('\n\n');
        sseBuffer = frames.pop() ?? '';

        for (const frame of frames) {
          const line = frame
            .split('\n')
            .find((l) => l.trim().startsWith('data:'));
          if (!line) continue;
          const rawJson = line.trim().slice(5).trim();
          if (!rawJson) continue;

          try {
            const evt = JSON.parse(rawJson);
            if (evt.meta?.model) {
              setStreamingModel(String(evt.meta.model));
            }
            if (evt.error) {
              throw new Error(String(evt.error));
            }
            if (typeof evt.delta === 'string' && evt.delta.length > 0) {
              passGotDelta = true;
              receivedAnyDelta = true;
              accumulated += evt.delta;
              setStreamingMarkdown(accumulated);

              // Continuous autosave every ~2s so partial work is never lost
              if (Date.now() - lastAutosaveAt > 2000) {
                lastAutosaveAt = Date.now();
                persistTabMarkdown(accumulated, false).catch(() => {});
              }
            }
            if (evt.done) {
              passFinishReason = String(evt.finishReason || 'STOP');
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message && !parseErr.message.includes('JSON')) {
              throw parseErr;
            }
          }
        }
      }

      return { gotDelta: passGotDelta, passFinishReason };
    };

    try {
      let transientRetries = 0;
      for (let pass = 1; pass <= MAX_AUTO_PASSES; pass++) {
        const passMode = pass === 1 && !receivedAnyDelta ? mode : 'resume_theory';
        if (pass > 1) {
          setStreamingModel(`${settings.theory_model || 'gemini-2.5-flash'} · Tự nối tiếp chặng ${pass}/${MAX_AUTO_PASSES}`);
          accumulated = accumulated.trimEnd() + '\n\n';
        }

        let gotDelta = false;
        let passFinishReason = 'STOP';
        try {
          const result = await streamOnePass(passMode, accumulated);
          gotDelta = result.gotDelta;
          passFinishReason = result.passFinishReason;
        } catch (passErr) {
          const msg = passErr instanceof Error ? passErr.message : '';
          const isFatal =
            (passErr instanceof Error && passErr.name === 'AbortError') ||
            /API_KEY|hạn mức|không hợp lệ|thu hồi|Billing/i.test(msg);
          if (isFatal || transientRetries >= 2) {
            throw passErr;
          }
          transientRetries += 1;
          setStreamingModel(`Tự kết nối lại (${transientRetries}/2)...`);
          await new Promise((r) => setTimeout(r, 900));
          pass -= 1;
          continue;
        }
        finishReason = passFinishReason;

        if (!gotDelta || abortController.signal.aborted) break;

        const trimmedAcc = accumulated.trim();
        const fenceCount = (trimmedAcc.match(/```/g) || []).length;
        const hasUnclosedFence = fenceCount % 2 !== 0;
        const hasRefSection = /#{1,3}\s*(phần\s*7|tài liệu tham khảo)/i.test(trimmedAcc);
        const endsCleanly = /[.!?。)\]"'”*`|:]$/.test(trimmedAcc);
        const needsAutoContinue =
          passFinishReason === 'MAX_TOKENS' ||
          hasUnclosedFence ||
          (!hasRefSection && !endsCleanly && trimmedAcc.length > 1000);

        if (!needsAutoContinue) break;
      }

      if (receivedAnyDelta) {
        const cleaned = accumulated
          .replace(/^```(?:markdown)?\s*/i, '')
          .replace(/\s*```$/, '')
          .trim();
        await persistTabMarkdown(cleaned, true);
        setDraftTheory(cleaned);

        if (finishReason === 'MAX_TOKENS') {
          showToast(
            'Bài giảng rất dài và đã tự động nối tiếp 3 chặng — đã lưu toàn bộ nội dung!',
            'info'
          );
        } else {
          showToast(
            mode === 'resume_theory'
              ? 'Đã viết nối tiếp hoàn chỉnh 100% bài giảng!'
              : mode === 'synthesize_sources'
                ? 'AI đã tổng hợp trọn bộ bài giảng từ kho nguồn trong 1 chạm!'
                : mode === 'merge_theory'
                  ? 'AI đã cập nhật & gộp kiến thức mới thành công!'
                  : 'AI đã biên soạn trọn vẹn 100% bài giảng trong 1 chạm!',
            'success'
          );
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        if (receivedAnyDelta && accumulated.trim()) {
          await persistTabMarkdown(accumulated.trim(), true);
          setDraftTheory(accumulated.trim());
        }
        showToast('Đã dừng stream và giữ nguyên phần bài giảng đã viết.', 'info');
      } else {
        if (receivedAnyDelta && accumulated.trim()) {
          await persistTabMarkdown(accumulated.trim(), false);
          setDraftTheory(accumulated.trim());
          showToast(
            `Mất kết nối giữa chừng (${err instanceof Error ? err.message : 'lỗi mạng'}). Đã tự lưu phần đã viết!`,
            'error'
          );
        } else {
          showToast(err instanceof Error ? err.message : 'Không thể tạo lý thuyết bằng AI.', 'error');
        }
      }
    } finally {
      streamAbortRef.current = null;
      setStreamingMarkdown(null);
      setStreamingModel(null);
      setAiLoading(null);
    }
  };

  // Surgical 1-click improvement to 100%: preserves 100% of existing lecture, fixes metadata deterministically first,
  // then asks AI to write ONLY the exact missing/failing criteria and cleanly splices them before Part 7 References!
  const handleImproveTo100 = async (issues: LectureValidationCheck[]) => {
    if (aiLoading !== null || issues.length === 0) return;

    // Phase 1: Instant 0-token deterministic fixes (Block mentions, fabricated Mxx.yy codes, missing STT/Mxx.yy header)
    let baseMd = activeDocContent;
    let deterministicFixed = false;

    const metaIssue = issues.find((i) => i.id === 'metadata-fidelity');
    if (metaIssue) {
      // Remove stray Block code lines/phrases in the opening section
      const head = baseMd.slice(0, 1800);
      const tail = baseMd.slice(1800);
      const cleanedHead = head
        .replace(/[^\n]*\b(mã\s*block|block\s*\d{2}\.\d{2})\b[^\n]*\n?/gi, '')
        .replace(/\n{3,}/g, '\n\n');
      if (cleanedHead !== head) {
        baseMd = cleanedHead + tail;
        deterministicFixed = true;
      }

      // Neutralize fabricated Mxx.yy codes not in the real 321-lesson DB
      const replacedFabricated = baseMd.replace(/\bM\d{2}\.\d{2}\b/gi, (match) => {
        const up = match.toUpperCase();
        if (validLessonCodes.has(up) || up === lesson.lesson_code.toUpperCase()) return match;
        deterministicFixed = true;
        return '(chuyên đề liên quan)';
      });
      baseMd = replacedFabricated;

      // Ensure STT and Mxx.yy appear cleanly near the top if missing
      const hasStt = baseMd.includes(lesson.stt) || baseMd.includes(String(parseInt(lesson.stt, 10)));
      const hasCode = baseMd.toUpperCase().includes(lesson.lesson_code.toUpperCase());
      if (!hasStt || !hasCode) {
        const badgeLine = `> **Định vị chương trình:** STT **${lesson.stt}** · Mã bài **${lesson.lesson_code}** — ${lesson.title}\n\n`;
        baseMd = baseMd.startsWith('# ')
          ? baseMd.replace(/^(# [^\n]+\n+)/, `$1${badgeLine}`)
          : `${badgeLine}${baseMd}`;
        deterministicFixed = true;
      }
    }

    const postPhase1Report = validateLectureQuality(baseMd, lesson, validLessonCodes);
    const remainingIssues = postPhase1Report.checks.filter(
      (c) => c.status === 'fail' || c.status === 'warning'
    );

    if (remainingIssues.length === 0) {
      await persistTabMarkdown(baseMd, true);
      setDraftTheory(baseMd);
      showToast('Đã tự chuẩn hóa bài giảng lên Đạt chuẩn 100% (tốn 0 token AI)!', 'success');
      return;
    }

    if (deterministicFixed) {
      await persistTabMarkdown(baseMd, false);
      setDraftTheory(baseMd);
    }

    // Phase 2: Stream ONLY the exact missing/failing items from AI and splice seamlessly into baseMd!
    if (!consumeAiQuota()) return;

    const abortController = new AbortController();
    streamAbortRef.current = abortController;
    setAiLoading('improve_quality');
    setStreamingModel(`${settings.theory_model || 'gemini-2.5-flash'} · Bổ sung ${remainingIssues.length} mục đạt 100%`);

    const spliceSupplement = (original: string, supplement: string): string => {
      const cleanSup = supplement
        .replace(/^```(?:markdown)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
      if (!cleanSup) return original;

      const supAddsRefsOnly =
        /^#{1,3}\s*(phần\s*7|tài liệu tham khảo)/i.test(cleanSup) &&
        !/^#{1,3}\s*(phần\s*[1-6]|chẩn đoán phân biệt|[a-h]\.)/im.test(cleanSup);

      const refMatch = original.match(/\n(#{1,3}\s*(?:phần\s*7|7\.\s*tài liệu tham khảo|tài liệu tham khảo)[^\n]*)/i);
      if (refMatch && refMatch.index !== undefined && !supAddsRefsOnly) {
        const beforeRef = original.slice(0, refMatch.index).trimEnd();
        const refAndAfter = original.slice(refMatch.index).trimStart();
        return `${beforeRef}\n\n---\n\n${cleanSup}\n\n---\n\n${refAndAfter}`;
      }
      return `${original.trimEnd()}\n\n---\n\n${cleanSup}`;
    };

    let supplementAcc = '';
    setStreamingMarkdown(baseMd + '\n\n---\n\n*Đang AI bổ sung các tiêu chí còn thiếu...*');

    try {
      const metadataBlock = formatMetadataPromptBlock(
        buildLessonMetadataContext(lesson, lessons)
      );
      const safeHeaders = await buildSafeApiHeaders(geminiApiKey);
      const res = await fetch('/api/ai/generate/stream', {
        method: 'POST',
        headers: safeHeaders,
        body: JSON.stringify({
          mode: 'improve_quality',
          lesson: {
            stt: lesson.stt,
            lesson_code: lesson.lesson_code,
            block_code: lesson.block_code,
            title: lesson.title,
            theory_markdown: baseMd,
          },
          metadata_block: metadataBlock,
          sources: refSources,
          active_prompt: effectivePromptText,
          issues_to_fix: remainingIssues.map(
            (chk) => `[${chk.category}] ${chk.label}: ${chk.detail}`
          ),
          model: settings.theory_model || 'gemini-2.5-flash',
        }),
        signal: abortController.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(errData.error || 'Gemini API báo lỗi khi bổ sung bài giảng.');
      }
      if (!res.body) throw new Error('Không nhận được luồng stream từ server.');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const frames = sseBuffer.split('\n\n');
        sseBuffer = frames.pop() ?? '';

        for (const frame of frames) {
          const line = frame
            .split('\n')
            .find((l) => l.trim().startsWith('data:'));
          if (!line) continue;
          const rawJson = line.trim().slice(5).trim();
          if (!rawJson) continue;
          try {
            const evt = JSON.parse(rawJson);
            if (evt.meta?.model) {
              setStreamingModel(`${String(evt.meta.model)} · Bổ sung đạt 100%`);
            }
            if (evt.error) throw new Error(String(evt.error));
            if (typeof evt.delta === 'string' && evt.delta.length > 0) {
              supplementAcc += evt.delta;
              setStreamingMarkdown(spliceSupplement(baseMd, supplementAcc));
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message && !parseErr.message.includes('JSON')) {
              throw parseErr;
            }
          }
        }
      }

      if (supplementAcc.trim()) {
        const finalMerged = spliceSupplement(baseMd, supplementAcc);
        await persistTabMarkdown(finalMerged, true);
        setDraftTheory(finalMerged);
        const finalReport = validateLectureQuality(finalMerged, lesson, validLessonCodes);
        showToast(
          finalReport.score >= 100
            ? 'Hoàn hảo! AI đã bổ sung đúng mục thiếu — bài giảng Đạt chuẩn 100%!'
            : `Đã bổ sung xong các mục thiếu — điểm kiểm định tăng lên ${finalReport.score}%!`,
          'success'
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        showToast('Đã dừng bổ sung — bài giảng gốc vẫn giữ nguyên 100%.', 'info');
      } else {
        showToast(
          err instanceof Error ? err.message : 'Không thể bổ sung tự động lúc này.',
          'error'
        );
      }
    } finally {
      streamAbortRef.current = null;
      setStreamingMarkdown(null);
      setStreamingModel(null);
      setAiLoading(null);
    }
  };

  const handleQuestionDeleted = (deletedId: string) => {
    setSelectedIds((prev) => prev.filter((id) => id !== deletedId));
    setSessionWrongIds((prev) => prev.filter((id) => id !== deletedId));
    setActiveCaseIdx((idx) => Math.max(0, Math.min(idx, Math.max(0, clinicalCases.length - 2))));
  };

  const handleGenerateTargeted = async (mode: 'mcq_5' | 'tf_1' | 'case_1' | 'questions') => {
    if (aiLoading !== null) return;
    if (!consumeAiQuota()) return;

    const requestedCount =
      mode === 'mcq_5'
        ? Math.max(1, Math.min(20, Math.floor(mcqAddCount) || 1))
        : mode === 'tf_1'
          ? Math.max(1, Math.min(10, Math.floor(tfAddCount) || 1))
          : mode === 'case_1'
            ? Math.max(1, Math.min(5, Math.floor(caseAddCount) || 1))
            : undefined;

    setAiLoading(mode);
    try {
      const requestOnce = async () => {
        const safeHeaders = await buildSafeApiHeaders(geminiApiKey);
        const res = await fetch('/api/ai/generate', {
          method: 'POST',
          headers: safeHeaders,
          body: JSON.stringify({
            mode,
            count: requestedCount,
            focus_topic: questionFocusTopic.trim(),
            lesson: {
              stt: lesson.stt,
              lesson_code: lesson.lesson_code,
              block_code: lesson.block_code,
              title: lesson.title,
              theory_markdown: lesson.theory_markdown,
            },
            existing_questions: existingQuestionSummaries,
            ai_feedback_rules: settings.ai_feedback_rules || [],
            model: settings.gemini_model,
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
        // Seamless 2nd pass on transient error or malformed payload
        await new Promise((r) => setTimeout(r, 700));
        validated = await requestOnce();
      }

      if (mode === 'questions') {
        await upsertQuestions(validated.questions);
        setQuizCreatorOpen(false);
        setCaseCreatorOpen(false);
        const mcqN = validated.questions.filter((q) => q.type === 'MCQ_SINGLE').length;
        const tfN = validated.questions.filter((q) => q.type === 'TRUE_FALSE_GROUP').length;
        const caseN = validated.questions.filter((q) => q.type === 'CLINICAL_CASE').length;
        showToast(
          `Đã tạo trọn gói mặc định (${mcqN} MCQ + ${tfN} Đúng/Sai + ${caseN} Case lâm sàng)!`,
          'success'
        );
        return;
      }

      const expectedType =
        mode === 'mcq_5' ? 'MCQ_SINGLE' : mode === 'tf_1' ? 'TRUE_FALSE_GROUP' : 'CLINICAL_CASE';
      const matching = validated.questions.filter((q) => q.type === expectedType);
      const toSave = matching.length > 0 ? matching : validated.questions;

      await upsertQuestions(toSave);

      if (mode === 'mcq_5') {
        if (quizFilter === 'TRUE_FALSE_GROUP') setQuizFilter('all');
        setQuizCreatorOpen(false);
        showToast(`Đã tạo và lưu thêm ${toSave.length} câu MCQ chuẩn Nội trú HMU!`, 'success');
      } else if (mode === 'tf_1') {
        if (quizFilter === 'MCQ_SINGLE') setQuizFilter('all');
        setQuizCreatorOpen(false);
        showToast(`Đã tạo và lưu thêm ${toSave.length} câu Đúng/Sai (4 ý HMU)!`, 'success');
      } else {
        setActiveCaseIdx(clinicalCases.length);
        setCaseCreatorOpen(false);
        showToast(`Đã tạo và lưu thêm ${toSave.length} Case lâm sàng (4 câu/case)!`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể sinh câu hỏi bằng AI.', 'error');
    } finally {
      setAiLoading(null);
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
        {activeTab === 'theory' && (() => {
          const showToolsAtTop = !hasTheory || toolsTopOpen || hasPromptOrSourceChanged;
          const renderAiAndQualityTools = () => (
            <div className="space-y-3">
              {!zenMode && (
                <NotebookSourcesPanel
                  lesson={lesson}
                  aiLoading={aiLoading}
                  hasPromptOrSourceChanged={hasPromptOrSourceChanged}
                  onCancelStream={handleCancelTheoryStream}
                  onRunSynthesis={handleAiTheorySynthesis}
                />
              )}
              {hasTheory && !zenMode && streamingMarkdown === null && (
                <LectureQualityPanel
                  markdown={activeDocContent}
                  lesson={lesson}
                  validLessonCodes={validLessonCodes}
                  isStreaming={false}
                  onResume={() => handleAiTheorySynthesis('resume_theory')}
                  onImproveTo100={handleImproveTo100}
                />
              )}
            </div>
          );

          return (
          <div className="space-y-4">
            {/* Live Streaming Progress Banner (always visible at top while AI is actively writing) */}
            {streamingMarkdown !== null && (
              <div className="rounded-2xl border border-[#0f3d82]/30 dark:border-teal-800 bg-[#f0f5ff] dark:bg-teal-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0f3d82] dark:text-teal-200">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0f3d82] dark:text-teal-400" />
                  <span>
                    Đang stream bài giảng Clinical Reasoning ({streamingModel || 'gemini-2.5-flash'}) ·{' '}
                    <strong className="font-mono tabular-nums">
                      {streamingMarkdown.trim() ? streamingMarkdown.trim().split(/\s+/).length.toLocaleString('vi-VN') : 0} từ
                    </strong>{' '}
                    · Tự động lưu Cloud liên tục
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCancelTheoryStream}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-bold cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Dừng (giữ phần đã viết)
                </button>
              </div>
            )}

            {/* Slim 1-Row Reading Action Toolbar (keeps lecture immediately visible on Screen 1!) */}
            <div className="flex items-center justify-between gap-1.5 pb-0.5 relative">
              {/* Multi-Tab Document Tabs (only show 'Bài chính' pill when extra tabs exist!) */}
              <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
                {theoryDocs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveDocTabId('main')}
                    className={cn(
                      'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors',
                      activeDocTabId === 'main'
                        ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Bài chính
                  </button>
                )}
                {theoryDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className={cn(
                      'inline-flex items-center rounded-lg border h-8 overflow-hidden shrink-0',
                      activeDocTabId === doc.id
                        ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveDocTabId(doc.id)}
                      className="px-2.5 h-full text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {doc.title}
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteDocTab(doc.id)}
                        aria-label={`Xóa tab ${doc.title}`}
                        className="px-1.5 h-full opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
                {(isAdmin || lesson.is_custom) && (
                  addingDocTab ? (
                    <div className="inline-flex items-center gap-1 h-8 rounded-lg border border-[#0f3d82] bg-white dark:bg-slate-900 px-2 shrink-0">
                      <input
                        type="text"
                        value={newDocTabTitle}
                        onChange={(e) => setNewDocTabTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddDocTab()}
                        placeholder="Tên tab..."
                        className="w-24 text-xs bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddDocTab}
                        className="text-xs font-bold text-[#0f3d82] dark:text-teal-400 cursor-pointer"
                      >
                        Lưu
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingDocTab(false)}
                        className="text-slate-400 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingDocTab(true)}
                      className="inline-flex items-center gap-1 h-8 px-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[#0f3d82] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tab
                    </button>
                  )
                )}
              </div>

              {/* Decluttered Right Action Pills: Hình, Nghe, Che chữ, AI + compact '⋯' Menu */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  id="btn-toggle-visual-studio"
                  type="button"
                  onClick={() => setVisualStudioOpen((v) => !v)}
                  title="Hình minh họa y khoa (Atlas 0 token / AI Vẽ sơ đồ / Che nhãn giải phẫu)"
                  className={cn(
                    'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer',
                    visualStudioOpen
                      ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                      : 'border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 hover:border-sky-400'
                  )}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Hình</span>
                  {visualCount > 0 && (
                    <span
                      className={cn(
                        'font-mono text-[10px] px-1 rounded',
                        visualStudioOpen
                          ? 'bg-white/20 text-white'
                          : 'bg-sky-200/80 dark:bg-sky-900 text-sky-900 dark:text-sky-200'
                      )}
                    >
                      {visualCount}
                    </span>
                  )}
                </button>

                {hasTheory && (
                  <button
                    id="btn-toggle-audio-player"
                    type="button"
                    onClick={() => setAudioPlayerOpen((v) => !v)}
                    title="Nghe giảng Audio (0 token AI, có chế độ Tóm tắt trọng tâm)"
                    className={cn(
                      'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer',
                      audioPlayerOpen
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:border-emerald-400'
                    )}
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Nghe</span>
                  </button>
                )}

                {hasTheory && (
                  <button
                    id="btn-toggle-auto-cloze"
                    type="button"
                    onClick={() => setAutoClozeActive((v) => !v)}
                    title="Chế độ Che chữ Tự truy hồi (che toàn bộ từ khóa in đậm; cũng có thể bôi đen bất kỳ đoạn nào để chọn Che Cloze riêng)"
                    className={cn(
                      'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer',
                      autoClozeActive
                        ? 'bg-[#b91c1c] border-[#b91c1c] text-white'
                        : 'border-rose-200 dark:border-rose-900/70 bg-rose-50/60 dark:bg-rose-950/35 text-[#b91c1c] dark:text-rose-300 hover:border-rose-400'
                    )}
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Che chữ</span>
                    {clozes.length > 0 && (
                      <span
                        className={cn(
                          'font-mono text-[10px] px-1 rounded',
                          autoClozeActive
                            ? 'bg-white/20 text-white'
                            : 'bg-rose-200/80 dark:bg-rose-900 text-rose-900 dark:text-rose-200'
                        )}
                      >
                        {clozes.length}
                      </span>
                    )}
                  </button>
                )}

                {hasTheory && !zenMode && (
                  <button
                    id="btn-toggle-top-ai-tools"
                    type="button"
                    onClick={() => setToolsTopOpen((v) => !v)}
                    className={cn(
                      'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer',
                      toolsTopOpen
                        ? 'bg-[#0f3d82] border-[#0f3d82] text-white'
                        : 'border-[#0f3d82]/25 dark:border-teal-800 bg-[#f0f5ff] dark:bg-teal-950/50 text-[#0f3d82] dark:text-teal-200 hover:bg-[#e1ecfe]'
                    )}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Công cụ AI</span>
                    <span className="sm:hidden">AI</span>
                  </button>
                )}

                {/* Compact '⋯' Secondary Reading Options Popover (Cỡ chữ, Cấp tốc High-Yield, Sửa Markdown) */}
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

                      {isCoreReadOnlyMain ? (
                        <div className="px-2.5 py-2 rounded-xl bg-[#0f3d82]/5 dark:bg-[#0f3d82]/20 text-[11px] font-semibold text-[#0f3d82] dark:text-[#93c5fd]">
                          🔒 Bản cứng Chuẩn HMU (bấm + Tab để viết thêm bản riêng)
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDraftTheory(activeDocContent || '');
                            setEditorPreview(false);
                            setEditorOpen(true);
                            setMoreToolsOpen(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#0f3d82] dark:text-teal-400" />
                          Chỉnh sửa Markdown / Dán bài
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Active Recall Cloze Control Strip (visible whenever Auto-Cloze is ON or user has Custom Clozes) */}
            {hasTheory && (autoClozeActive || clozes.length > 0) && (
              <div className="rounded-xl border border-[#0f3d82]/20 dark:border-blue-800/70 bg-[#f5f8ff] dark:bg-blue-950/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                  <EyeOff className="w-3.5 h-3.5 text-[#b91c1c] dark:text-rose-400 shrink-0" />
                  <span>
                    <strong>Tự truy hồi Cloze:</strong>{' '}
                    {autoClozeActive
                      ? 'Đang che toàn bộ từ khóa in đậm'
                      : `Đang che ${clozes.length} đoạn bạn tự chọn`}
                    {' · '}Chạm vào từng ô che để lật đáp án (hoặc bôi đen đoạn mới → <strong>Che Cloze</strong>).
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

            {/* Audio Study Mode Player (0-token Vietnamese Web Speech API) */}
            {hasTheory && (
              <LessonAudioPlayer
                open={audioPlayerOpen}
                onClose={() => setAudioPlayerOpen(false)}
                title={`${lesson.stt} · ${lesson.title}`}
                markdown={highYieldMode ? highYieldMarkdown : displayedMarkdown}
              />
            )}

            {/* AMBOSS-Style Medical Visual Atlas Strip + 3-Tab Studio Drawer (Zero disruption to existing lectures/prompts!) */}
            <MedicalVisualAtlas
              lesson={lesson}
              studioOpen={visualStudioOpen}
              onCloseStudio={() => setVisualStudioOpen(false)}
              canEditContent={!isCoreReadOnlyMain}
              onInsertMarkdownImage={
                !isCoreReadOnlyMain
                  ? async (snippet) => {
                      const nextMd = `${(activeDocContent || '').trimEnd()}${snippet}`;
                      await persistTabMarkdown(nextMd, false);
                    }
                  : undefined
              }
            />

            {/* On-Demand Top Tools Drawer (only opens at top if user clicks "AI & Công cụ", or lesson is empty, or prompt changed!) */}
            {showToolsAtTop && renderAiAndQualityTools()}

            {/* MAIN CONTENT FIRST: Protected Theory Content Card */}
            <ContentProtection
              label={`Lý thuyết STT ${lesson.stt}`}
              className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8 shadow-xs"
            >
              {hasTheory ? (
                <div
                  ref={theoryProseRef}
                  className={cn(
                    `reading-scale-${readingFontScale}`,
                    autoClozeActive && 'hmu-auto-cloze-active'
                  )}
                >
                  <MarkdownViewer
                    content={highYieldMode ? highYieldMarkdown : displayedMarkdown}
                    showToc={!highYieldMode && !zenMode && streamingMarkdown === null}
                    hideDuplicateH1Title={lesson.title}
                  />
                  {streamingMarkdown === null && (
                    <LessonHighlightToolbar
                      containerRef={theoryProseRef}
                      highlights={highlights}
                      clozes={clozes}
                      autoClozeActive={autoClozeActive}
                      clozeRevealTick={clozeRevealTick}
                      onAddHighlight={handleAddHighlight}
                      onAddCloze={handleAddCloze}
                      onAskAiSelection={handleAskAiHighlight}
                    />
                  )}
                </div>
              ) : (
                <div className="py-12 text-center space-y-4 max-w-md mx-auto">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Bài học này chưa có nội dung lý thuyết
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Bấm <strong>AI Tự soạn 7 phần Clinical Reasoning</strong> ngay (không cần tải nguồn trước), hoặc mở khung <strong>Nguồn tài liệu chuẩn</strong> để nạp PDF/slide/YouTube.
                    </p>
                  </div>
                  {(isAdmin || lesson.is_custom) && (
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftTheory(`# ${lesson.title} (${lesson.lesson_code})\n\n## Phần 1. Định vị bài học\n- \n`);
                          setEditorOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                        Dán bài Markdown ngay
                      </button>
                      <button
                        type="button"
                        disabled={aiLoading !== null}
                        onClick={() => handleAiTheorySynthesis('deep_theory')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#0f3d82]/30 dark:border-teal-800 text-[#0f3d82] dark:text-teal-300 text-xs sm:text-sm font-semibold hover:bg-[#f0f5ff] dark:hover:bg-teal-950/40 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        AI Tự soạn 7 phần Clinical Reasoning
                      </button>
                    </div>
                  )}
                </div>
              )}
            </ContentProtection>

            {/* Saved Custom Clozes & Yellow Highlights Drawer (with full sentence + heading context!) */}
            <LessonHighlightsDrawer
              highlights={highlights}
              clozes={clozes}
              onDeleteHighlight={handleDeleteHighlight}
              onDeleteCloze={handleDeleteCloze}
              onAskAi={handleAskAiHighlight}
            />

            {/* Post-Reading Section 1: Exclusive Clinical Pearls (placed cleanly AFTER the main lecture!) */}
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

            {/* Post-Reading Section 2: AI Sources + Lecture Quality Validator (neatly tucked at bottom when not opened at top!) */}
            {!showToolsAtTop && renderAiAndQualityTools()}

            {/* Post-Reading Section 3: Personal Cloud-Synced Notes Box */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="lesson-user-notes"
                  className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  Ghi chú cá nhân (đồng bộ Cloud Realtime 24/7)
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
          );
        })()}

        {/* ============================================================ */}
        {/* TAB 2: LUYỆN TẬP TRẮC NGHIỆM (MCQ & ĐÚNG/SAI)                */}
        {/* ============================================================ */}
        {activeTab === 'quiz' && (
          <ContentProtection label={`Trắc nghiệm STT ${lesson.stt}`} className="space-y-4">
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
                  {aiLoading === 'mcq_5' || aiLoading === 'tf_1' || aiLoading === 'questions' ? (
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
                    {lessonQuestions.length === 0 && (
                      <button
                        id="btn-generate-starter-pack"
                        type="button"
                        disabled={aiLoading !== null}
                        onClick={() => handleGenerateTargeted('questions')}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                      >
                        {aiLoading === 'questions' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        AI Tạo gói mặc định (5-1-1)
                      </button>
                    )}

                    <div className="inline-flex items-center h-9 rounded-lg border border-[#0f3d82]/30 dark:border-teal-700 bg-[#f0f5ff] dark:bg-teal-950/40 overflow-hidden">
                      <input
                        id="input-mcq-count"
                        type="number"
                        min={1}
                        max={20}
                        value={mcqAddCount}
                        onChange={(e) => setMcqAddCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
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
                        max={10}
                        value={tfAddCount}
                        onChange={(e) => setTfAddCount(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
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
                    id="btn-redo-selected"
                    type="button"
                    onClick={handleRedoSelected}
                    disabled={selectedIds.length === 0}
                    className={cn(
                      'inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40',
                      practiceSubset === 'selected'
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                    )}
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    Đã chọn ({selectedIds.length})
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
                    {practiceSubset === 'selected' && <strong>Đang làm lại {focusedQuizQuestions.length} câu đã chọn</strong>}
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

                <div className="space-y-4">
                  {focusedQuizQuestions.map((q, idx) => (
                    <QuestionPracticeCard
                      key={q.id}
                      question={q}
                      index={idx}
                      lesson={lesson}
                      shuffleOptions={shuffleActive}
                      shuffleSeed={shuffleSeed}
                      resetVersion={resetVersion}
                      selectedForRedo={selectedIds.includes(q.id)}
                      onToggleSelectForRedo={() => toggleSelectForRedo(q.id)}
                      onAnswered={(isCorrect) => handleQuestionAnswered(q.id, isCorrect)}
                      onDeleted={handleQuestionDeleted}
                    />
                  ))}
                </div>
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
                    ) : (
                      <div className="space-y-4">
                        {mcqQuestions.map((q, idx) => (
                          <QuestionPracticeCard
                            key={q.id}
                            question={q}
                            index={idx}
                            lesson={lesson}
                            shuffleOptions={false}
                            shuffleSeed={shuffleSeed}
                            resetVersion={resetVersion}
                            selectedForRedo={selectedIds.includes(q.id)}
                            onToggleSelectForRedo={() => toggleSelectForRedo(q.id)}
                            onAnswered={(isCorrect) => handleQuestionAnswered(q.id, isCorrect)}
                            onDeleted={handleQuestionDeleted}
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
                    ) : (
                      <div className="space-y-4">
                        {tfQuestions.map((q, idx) => (
                          <QuestionPracticeCard
                            key={q.id}
                            question={q}
                            index={quizFilter === 'all' ? mcqQuestions.length + idx : idx}
                            lesson={lesson}
                            shuffleOptions={false}
                            shuffleSeed={shuffleSeed}
                            resetVersion={resetVersion}
                            selectedForRedo={selectedIds.includes(q.id)}
                            onToggleSelectForRedo={() => toggleSelectForRedo(q.id)}
                            onAnswered={(isCorrect) => handleQuestionAnswered(q.id, isCorrect)}
                            onDeleted={handleQuestionDeleted}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </>
            )}
          </ContentProtection>
        )}

        {/* ============================================================ */}
        {/* TAB 3: CASE LÂM SÀNG                                         */}
        {/* ============================================================ */}
        {activeTab === 'cases' && (
          <ContentProtection label={`Case lâm sàng STT ${lesson.stt}`} className="space-y-4">
            {/* Compact Top Row: Case selector + single '+ Tạo / Nhập Case' toggle */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                {clinicalCases.length > 0 ? (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {clinicalCases.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveCaseIdx(idx)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors',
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
                  <div className="text-xs text-slate-500 dark:text-slate-400">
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

      {/* Markdown Theory Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                  Biên tập tài liệu Markdown · STT {lesson.stt} ({lesson.lesson_code})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hỗ trợ dán trực tiếp từ ChatGPT/Claude, bảng Markdown và tải ảnh sơ đồ y khoa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditorPreview(false)}
                  className={cn(
                    'px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer',
                    !editorPreview
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300'
                  )}
                >
                  Soạn thảo
                </button>
                <button
                  type="button"
                  onClick={() => setEditorPreview(true)}
                  className={cn(
                    'px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer',
                    editorPreview
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300'
                  )}
                >
                  Xem trước
                </button>
              </div>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:border-teal-500">
                {uploadingImg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5 text-teal-600" />}
                {uploadingImg ? 'Đang tải ảnh...' : 'Tải ảnh sơ đồ lên'}
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {editorPreview ? (
                <MarkdownViewer content={draftTheory} showToc={false} />
              ) : (
                <textarea
                  value={draftTheory}
                  onChange={(e) => setDraftTheory(e.target.value)}
                  rows={18}
                  placeholder="# Tên bài học..."
                  className="w-full h-full min-h-[380px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-4 font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/35"
                />
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveTheory}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Lưu lên Cloud
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
