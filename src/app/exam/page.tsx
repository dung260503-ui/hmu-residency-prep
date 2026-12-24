'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Flag,
  FlaskConical,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Send,
  Shuffle,
  Sparkles,
  Strikethrough,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { buildShuffledOptions, cn, formatDuration, generateId, seededShuffle } from '@/lib/utils';
import { calculateProgressiveTrueFalseScore } from '@/lib/spacedRepetition';
import {
  BSNT_2026_SECTIONS,
  CCHN_128_SECTIONS,
  getSttSetForSections,
} from '@/data/exam_curricula';
import { MODULES_18, getModuleCodeFromLessonCode } from '@/data/curriculum_meta';
import { ReferenceBadge } from '@/components/ReferenceBadge';
import { MarkdownViewer } from '@/components/MarkdownViewer';
import { ContentProtection } from '@/components/ContentProtection';
import type {
  ClinicalCaseQuestion,
  ClinicalCaseSubQuestion,
  ExamSessionDetailItem,
  McqQuestion,
  TrueFalseQuestion,
} from '@/types';

type ExamItem =
  | {
      uid: string;
      progressId: string;
      lesson_stt: string;
      kind: 'MCQ_SINGLE';
      question: McqQuestion;
    }
  | {
      uid: string;
      progressId: string;
      lesson_stt: string;
      kind: 'TRUE_FALSE_GROUP';
      question: TrueFalseQuestion;
    }
  | {
      uid: string;
      progressId: string;
      lesson_stt: string;
      kind: 'CASE_SUB';
      parentCase: ClinicalCaseQuestion;
      sub: ClinicalCaseSubQuestion;
    };

type Phase = 'setup' | 'running' | 'review';
type ExamStyle = 'timed' | 'tutor';
type ScopeMode = 'bsnt' | 'cchn' | 'module' | 'custom' | 'range' | 'all';
type PoolStatusFilter = 'all' | 'unused' | 'incorrect' | 'bookmarked';

const TF_DISPLAY_KEYS: Array<'a' | 'b' | 'c' | 'd'> = ['a', 'b', 'c', 'd'];

function MockExamInner() {
  const searchParams = useSearchParams();
  const {
    lessons,
    questions,
    progress,
    lessonMap,
    settings,
    isAdmin,
    recordAnswer,
    saveExamSession,
    submitLeaderboardScore,
    openAiTutor,
    setLabValuesOpen,
    showToast,
  } = useApp();

  const [phase, setPhase] = useState<Phase>('setup');
  const [examStyle, setExamStyle] = useState<ExamStyle>('timed');
  const [scopeMode, setScopeMode] = useState<ScopeMode>('bsnt');
  const [selectedBsntIds, setSelectedBsntIds] = useState<string[]>(BSNT_2026_SECTIONS.map((s) => s.id));
  const [selectedCchnIds, setSelectedCchnIds] = useState<string[]>(CCHN_128_SECTIONS.map((s) => s.id));
  const [selectedModuleCodes, setSelectedModuleCodes] = useState<string[]>(MODULES_18.map((m) => m.code));
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(321);
  const [customStts, setCustomStts] = useState<string[]>(['001']);
  const [customSearch, setCustomSearch] = useState('');
  const [showAllCustomLessons, setShowAllCustomLessons] = useState(false);
  const [poolStatus, setPoolStatus] = useState<PoolStatusFilter>('all');
  const [progressiveTfScoring, setProgressiveTfScoring] = useState(true);
  const [shuffleEnabled, setShuffleEnabled] = useState(true);
  // targetCount = 0 means "Tất cả câu khả dụng"
  const [targetCount, setTargetCount] = useState<number>(20);
  const [durationMinutes, setDurationMinutes] = useState<number>(30);

  // Active exam state
  const [examItems, setExamItems] = useState<ExamItem[]>([]);
  const [sessionSeed, setSessionSeed] = useState<number>(1);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [tutorChecked, setTutorChecked] = useState<Record<string, boolean>>({});
  const [tutorRecorded, setTutorRecorded] = useState<Record<string, boolean>>({});
  const [struckByItem, setStruckByItem] = useState<Record<string, Record<string, boolean>>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  // Review state
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'flagged'>('all');

  // Crash-Proof In-Progress Mock Exam Resume state
  const ACTIVE_EXAM_STORAGE_KEY = 'hmu_active_exam_session_v1';
  interface SavedActiveExam {
    itemUids: string[];
    sessionSeed: number;
    currentIdx: number;
    answers: Record<string, unknown>;
    tutorChecked: Record<string, boolean>;
    tutorRecorded: Record<string, boolean>;
    struckByItem: Record<string, Record<string, boolean>>;
    flags: Record<string, boolean>;
    secondsLeft: number;
    elapsedSeconds: number;
    examStyle: ExamStyle;
    scopeMode: ScopeMode;
    shuffleEnabled: boolean;
    progressiveTfScoring: boolean;
    savedAt: number;
  }
  const [savedDraftExam, setSavedDraftExam] = useState<SavedActiveExam | null>(null);

  const clearSavedExamDraft = useCallback(() => {
    setSavedDraftExam(null);
    try {
      localStorage.removeItem(ACTIVE_EXAM_STORAGE_KEY);
    } catch {}
  }, []);

  // Deep link support: /exam?stt=001
  useEffect(() => {
    const paramStt = searchParams.get('stt');
    if (paramStt) {
      const padded = paramStt.padStart(3, '0');
      if (lessonMap.has(padded)) {
        setScopeMode('custom');
        setCustomStts([padded]);
        setTargetCount(0); // All questions in that lesson
      }
    }
  }, [searchParams, lessonMap]);

  const toggleExamStrike = (uid: string, key: string) => {
    setStruckByItem((prev) => ({
      ...prev,
      [uid]: { ...(prev[uid] || {}), [key]: !(prev[uid]?.[key]) },
    }));
  };

  // Flatten all available questions into atomic exam items
  const allAtomicItems = useMemo<ExamItem[]>(() => {
    const out: ExamItem[] = [];
    for (const q of questions) {
      if (q.type === 'MCQ_SINGLE') {
        out.push({ uid: q.id, progressId: q.id, lesson_stt: q.lesson_stt, kind: 'MCQ_SINGLE', question: q });
      } else if (q.type === 'TRUE_FALSE_GROUP') {
        out.push({
          uid: q.id,
          progressId: q.id,
          lesson_stt: q.lesson_stt,
          kind: 'TRUE_FALSE_GROUP',
          question: q,
        });
      } else if (q.type === 'CLINICAL_CASE') {
        for (const sub of q.payload.sub_questions) {
          out.push({
            uid: `${q.id}::${sub.id}`,
            progressId: `${q.id}::${sub.id}`,
            lesson_stt: q.lesson_stt,
            kind: 'CASE_SUB',
            parentCase: q,
            sub,
          });
        }
      }
    }
    return out;
  }, [questions]);

  const atomicCountByStt = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of allAtomicItems) {
      map.set(it.lesson_stt, (map.get(it.lesson_stt) || 0) + 1);
    }
    return map;
  }, [allAtomicItems]);

  const lessonsWithQuestions = useMemo(
    () => lessons.filter((l) => (atomicCountByStt.get(l.stt) || 0) > 0),
    [lessons, atomicCountByStt]
  );

  const filteredCustomLessons = useMemo(() => {
    const base = showAllCustomLessons ? lessons : lessonsWithQuestions;
    const q = customSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (l) =>
        l.stt.includes(q) ||
        l.lesson_code.toLowerCase().includes(q) ||
        l.title.toLowerCase().includes(q)
    );
  }, [showAllCustomLessons, lessons, lessonsWithQuestions, customSearch]);

  const bsntSttSet = useMemo(
    () => getSttSetForSections(BSNT_2026_SECTIONS, selectedBsntIds),
    [selectedBsntIds]
  );

  const cchnSttSet = useMemo(
    () => getSttSetForSections(CCHN_128_SECTIONS, selectedCchnIds),
    [selectedCchnIds]
  );

  const moduleSttSet = useMemo(() => {
    const codeSet = new Set(selectedModuleCodes);
    const out = new Set<string>();
    for (const l of lessons) {
      if (codeSet.has(getModuleCodeFromLessonCode(l.lesson_code))) {
        out.add(l.stt);
      }
    }
    return out;
  }, [lessons, selectedModuleCodes]);

  const eligiblePool = useMemo(() => {
    return allAtomicItems.filter((item) => {
      // 1. Scope filter
      if (scopeMode === 'bsnt') {
        if (!bsntSttSet.has(item.lesson_stt)) return false;
      } else if (scopeMode === 'cchn') {
        if (!cchnSttSet.has(item.lesson_stt)) return false;
      } else if (scopeMode === 'module') {
        if (!moduleSttSet.has(item.lesson_stt)) return false;
      } else if (scopeMode === 'range') {
        const n = parseInt(item.lesson_stt, 10);
        if (n < Math.min(rangeStart, rangeEnd) || n > Math.max(rangeStart, rangeEnd)) return false;
      } else if (scopeMode === 'custom') {
        if (!customStts.includes(item.lesson_stt)) return false;
      }
      // scopeMode === 'all' accepts every lesson

      // 2. UWorld status pool filter
      const p = progress[item.progressId];
      if (poolStatus === 'unused') return !p || p.attempts === 0;
      if (poolStatus === 'incorrect') return Boolean(p && (p.needs_review || p.last_is_correct === false));
      if (poolStatus === 'bookmarked') return Boolean(p?.is_bookmarked);
      return true;
    });
  }, [
    allAtomicItems,
    scopeMode,
    bsntSttSet,
    cchnSttSet,
    moduleSttSet,
    rangeStart,
    rangeEnd,
    customStts,
    poolStatus,
    progress,
  ]);

  const isItemAnswered = useCallback(
    (item: ExamItem) => {
      const ans = answers[item.uid];
      if (item.kind === 'TRUE_FALSE_GROUP') {
        if (!ans || typeof ans !== 'object') return false;
        const rec = ans as Record<string, boolean>;
        return item.question.payload.statements.every((s) => typeof rec[s.key] === 'boolean');
      }
      return typeof ans === 'string' && ans.length > 0;
    },
    [answers]
  );

  const getItemScore = useCallback(
    (item: ExamItem): { points: number; isFullCorrect: boolean; tfMatched?: number } => {
      const ans = answers[item.uid];
      if (item.kind === 'MCQ_SINGLE') {
        const ok = ans === item.question.payload.correct_key;
        return { points: ok ? 1 : 0, isFullCorrect: ok };
      }
      if (item.kind === 'CASE_SUB') {
        const ok = ans === item.sub.correct_key;
        return { points: ok ? 1 : 0, isFullCorrect: ok };
      }
      if (item.kind === 'TRUE_FALSE_GROUP') {
        const rec = (ans && typeof ans === 'object' ? ans : {}) as Record<string, boolean>;
        const totalSt = item.question.payload.statements.length;
        const matched = item.question.payload.statements.filter((s) => rec[s.key] === s.is_true).length;
        const full = matched === totalSt;
        const pts = progressiveTfScoring
          ? calculateProgressiveTrueFalseScore(matched, totalSt)
          : full
            ? 1
            : 0;
        return { points: pts, isFullCorrect: full, tfMatched: matched };
      }
      return { points: 0, isFullCorrect: false };
    },
    [answers, progressiveTfScoring]
  );

  const getShuffledOptionsForItem = useCallback(
    (item: ExamItem) => {
      if (item.kind === 'MCQ_SINGLE') {
        return buildShuffledOptions(
          item.question.payload.options,
          shuffleEnabled,
          `${sessionSeed}-${item.uid}`
        );
      }
      if (item.kind === 'CASE_SUB') {
        return buildShuffledOptions(item.sub.options, shuffleEnabled, `${sessionSeed}-${item.uid}`);
      }
      return [];
    },
    [shuffleEnabled, sessionSeed]
  );

  const getShuffledStatementsForItem = useCallback(
    (item: ExamItem) => {
      if (item.kind !== 'TRUE_FALSE_GROUP') return [];
      const base = item.question.payload.statements;
      const ordered = shuffleEnabled ? seededShuffle(base, `${sessionSeed}-${item.uid}-tf`) : base;
      return ordered.map((st, idx) => ({
        displayKey: TF_DISPLAY_KEYS[idx] || st.key,
        statement: st,
      }));
    },
    [shuffleEnabled, sessionSeed]
  );

  const launchWithItems = useCallback(
    (items: ExamItem[], styleOverride?: ExamStyle) => {
      const styleToUse = styleOverride || examStyle;
      const newSeed = Date.now();
      const finalItems = shuffleEnabled
        ? seededShuffle(items, `order-${newSeed}`)
        : [...items];

      setSessionSeed(newSeed);
      setExamItems(finalItems);
      setCurrentIdx(0);
      setAnswers({});
      setTutorChecked({});
      setTutorRecorded({});
      setStruckByItem({});
      setFlags({});
      setSecondsLeft(styleToUse === 'timed' ? durationMinutes * 60 : 0);
      setElapsedSeconds(0);
      setReviewFilter('all');
      setPhase('running');
    },
    [examStyle, shuffleEnabled, durationMinutes]
  );

  const quickLaunchedRef = React.useRef(false);
  useEffect(() => {
    const quickParam = searchParams.get('quick');
    if (!quickParam || quickLaunchedRef.current || phase !== 'setup' || allAtomicItems.length === 0) {
      return;
    }
    const desired = Math.max(5, Math.min(50, parseInt(quickParam, 10) || 10));
    quickLaunchedRef.current = true;

    // Smart priority: Wrong/Needs Review first → Unused second → Remaining shuffled
    const wrongOrDue = allAtomicItems.filter((it) => {
      const p = progress[it.progressId];
      return Boolean(p && (p.needs_review || p.last_is_correct === false));
    });
    const unused = allAtomicItems.filter((it) => {
      const p = progress[it.progressId];
      return !p || p.attempts === 0;
    });
    const seenOthers = allAtomicItems.filter((it) => {
      const p = progress[it.progressId];
      return Boolean(p && p.attempts > 0 && !p.needs_review && p.last_is_correct !== false);
    });

    const seed = `quick-${Date.now()}`;
    const ordered = [
      ...seededShuffle(wrongOrDue, `${seed}-w`),
      ...seededShuffle(unused, `${seed}-u`),
      ...seededShuffle(seenOthers, `${seed}-o`),
    ];
    const picked = ordered.slice(0, Math.min(desired, ordered.length));
    setExamStyle('tutor');
    setTargetCount(picked.length);
    launchWithItems(picked, 'tutor');
  }, [searchParams, phase, allAtomicItems, progress, launchWithItems]);

  const startExam = () => {
    if (eligiblePool.length === 0) {
      showToast('Phạm vi & bộ lọc hiện chưa có câu hỏi nào. Hãy mở rộng phạm vi hoặc đổi trạng thái lọc.', 'error');
      return;
    }
    const ordered = shuffleEnabled
      ? seededShuffle(eligiblePool, `pick-${Date.now()}`)
      : [...eligiblePool];
    const limit = targetCount <= 0 ? ordered.length : Math.min(targetCount, ordered.length);
    const picked = ordered.slice(0, limit);
    launchWithItems(picked);
  };

  const finalizeExam = useCallback(async () => {
    setConfirmSubmitOpen(false);
    setPhase('review');

    const details: ExamSessionDetailItem[] = [];
    let totalPoints = 0;
    let fullCorrectCount = 0;

    for (const item of examItems) {
      const { points, isFullCorrect } = getItemScore(item);
      totalPoints += points;
      if (isFullCorrect) fullCorrectCount += 1;
      details.push({
        question_id: item.progressId,
        lesson_stt: item.lesson_stt,
        is_correct: isFullCorrect,
        user_answer: answers[item.uid] ?? null,
      });
      // Avoid double-recording if already checked in Tutor Mode
      if (!tutorRecorded[item.uid]) {
        await recordAnswer(item.progressId, item.lesson_stt, isFullCorrect);
      }
    }

    const total = examItems.length;
    const roundedPoints = Number(totalPoints.toFixed(2));
    const scorePercent = total > 0 ? Math.round((roundedPoints / total) * 1000) / 10 : 0;
    const uniqueStts = Array.from(new Set(examItems.map((i) => i.lesson_stt)));

    const modePrefix = examStyle === 'tutor' ? 'Ôn trộn' : 'Thi thử';
    const title =
      scopeMode === 'all'
        ? `${modePrefix} ngẫu nhiên toàn kho 321 bài`
        : scopeMode === 'bsnt'
          ? `${modePrefix} BSNT HMU (${selectedBsntIds.length}/5 phần)`
          : scopeMode === 'cchn'
            ? `${modePrefix} 128 CCHN QG (${selectedCchnIds.length}/17 đề mục)`
            : scopeMode === 'module'
              ? `${modePrefix} theo Module (${selectedModuleCodes.length}/18)`
              : scopeMode === 'range'
                ? `${modePrefix} STT ${String(rangeStart).padStart(3, '0')}–${String(rangeEnd).padStart(3, '0')}`
                : `${modePrefix} tùy chọn (${uniqueStts.length} bài)`;

    await saveExamSession({
      id: generateId('exam'),
      title,
      lesson_stts: uniqueStts,
      total_questions: total,
      correct_questions: fullCorrectCount,
      score_percent: scorePercent,
      duration_seconds: elapsedSeconds,
      details,
      completed_at: new Date().toISOString(),
    });
    clearSavedExamDraft();

    showToast(
      `Đã hoàn thành! Điểm: ${roundedPoints}/${total} (${scorePercent}%) · Đúng trọn vẹn ${fullCorrectCount}/${total} câu.`,
      'success'
    );
  }, [
    examItems,
    getItemScore,
    answers,
    tutorRecorded,
    recordAnswer,
    saveExamSession,
    clearSavedExamDraft,
    examStyle,
    scopeMode,
    selectedBsntIds,
    selectedCchnIds,
    selectedModuleCodes,
    rangeStart,
    rangeEnd,
    elapsedSeconds,
    showToast,
  ]);

  // Detect unfinished Mock Exam saved in localStorage (survives phone reboot / dead battery / tab close)
  useEffect(() => {
    if (phase !== 'setup' || allAtomicItems.length === 0) return;
    try {
      const raw = localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SavedActiveExam;
      const freshEnough = typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt < 48 * 60 * 60 * 1000;
      if (!freshEnough || !Array.isArray(parsed.itemUids) || parsed.itemUids.length === 0) {
        localStorage.removeItem(ACTIVE_EXAM_STORAGE_KEY);
        return;
      }
      const byUid = new Map(allAtomicItems.map((it) => [it.uid, it]));
      const validCount = parsed.itemUids.filter((id) => byUid.has(id)).length;
      if (validCount > 0) {
        setSavedDraftExam(parsed);
      }
    } catch {}
  }, [phase, allAtomicItems]);

  // Auto-save active Mock Exam continuously while running (on answer/flag/nav/pagehide/visibilitychange)
  useEffect(() => {
    if (phase !== 'running' || examItems.length === 0) return;
    const persistDraft = () => {
      try {
        const snapshot: SavedActiveExam = {
          itemUids: examItems.map((it) => it.uid),
          sessionSeed,
          currentIdx,
          answers,
          tutorChecked,
          tutorRecorded,
          struckByItem,
          flags,
          secondsLeft,
          elapsedSeconds,
          examStyle,
          scopeMode,
          shuffleEnabled,
          progressiveTfScoring,
          savedAt: Date.now(),
        };
        localStorage.setItem(ACTIVE_EXAM_STORAGE_KEY, JSON.stringify(snapshot));
      } catch {}
    };

    persistDraft();
    const onVis = () => {
      if (document.visibilityState === 'hidden') persistDraft();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', persistDraft);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', persistDraft);
    };
  }, [
    phase,
    examItems,
    sessionSeed,
    currentIdx,
    answers,
    tutorChecked,
    tutorRecorded,
    struckByItem,
    flags,
    secondsLeft,
    elapsedSeconds,
    examStyle,
    scopeMode,
    shuffleEnabled,
    progressiveTfScoring,
  ]);

  const handleResumeSavedExam = () => {
    if (!savedDraftExam) return;
    const byUid = new Map(allAtomicItems.map((it) => [it.uid, it]));
    const restoredItems = savedDraftExam.itemUids
      .map((uid) => byUid.get(uid))
      .filter((it): it is ExamItem => Boolean(it));
    if (restoredItems.length === 0) {
      clearSavedExamDraft();
      showToast('Không còn câu hỏi tương ứng của bài thi cũ.', 'error');
      return;
    }
    setExamStyle(savedDraftExam.examStyle);
    setScopeMode(savedDraftExam.scopeMode);
    setShuffleEnabled(savedDraftExam.shuffleEnabled);
    setProgressiveTfScoring(savedDraftExam.progressiveTfScoring);
    setSessionSeed(savedDraftExam.sessionSeed);
    setExamItems(restoredItems);
    setCurrentIdx(Math.min(savedDraftExam.currentIdx || 0, restoredItems.length - 1));
    setAnswers(savedDraftExam.answers || {});
    setTutorChecked(savedDraftExam.tutorChecked || {});
    setTutorRecorded(savedDraftExam.tutorRecorded || {});
    setStruckByItem(savedDraftExam.struckByItem || {});
    setFlags(savedDraftExam.flags || {});
    setSecondsLeft(savedDraftExam.secondsLeft || 0);
    setElapsedSeconds(savedDraftExam.elapsedSeconds || 0);
    setReviewFilter('all');
    setSavedDraftExam(null);
    setPhase('running');
    showToast(`Đã khôi phục bài thi đang làm dở (Câu ${(savedDraftExam.currentIdx || 0) + 1}/${restoredItems.length})!`, 'success');
  };

  // Live timer during active exam
  useEffect(() => {
    if (phase !== 'running') return;
    const timer = setInterval(() => {
      setElapsedSeconds((e) => e + 1);
      if (examStyle === 'timed') {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            finalizeExam();
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, examStyle, finalizeExam]);

  const handleTutorCheckCurrent = async (item: ExamItem) => {
    if (!isItemAnswered(item)) return;
    const { isFullCorrect } = getItemScore(item);
    setTutorChecked((prev) => ({ ...prev, [item.uid]: true }));
    if (!tutorRecorded[item.uid]) {
      setTutorRecorded((prev) => ({ ...prev, [item.uid]: true }));
      await recordAnswer(item.progressId, item.lesson_stt, isFullCorrect);
    }
  };

  const handleTutorRetryCurrent = (item: ExamItem) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[item.uid];
      return next;
    });
    setTutorChecked((prev) => {
      const next = { ...prev };
      delete next[item.uid];
      return next;
    });
    setStruckByItem((prev) => {
      const next = { ...prev };
      delete next[item.uid];
      return next;
    });
  };

  const effectiveTargetCount =
    targetCount <= 0 ? eligiblePool.length : Math.min(targetCount, eligiblePool.length);

  // ==========================================
  // SETUP SCREEN
  // ==========================================
  if (phase === 'setup') {
    const draftAnsweredCount = savedDraftExam ? Object.keys(savedDraftExam.answers || {}).length : 0;
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-mono font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-1">
            Ôn Trộn &amp; Thi Thử Linh Hoạt · Đảo câu &amp; Đảo đáp án · 0 Token AI
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
            Phòng Thi &amp; Ôn Trộn Đề
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tự do chọn ôn 1 bài, nhiều bài, 1 phần (Nội/Ngoại/Sản/Nhi/Cơ sở), 18 Module, 128 CCHN hoặc trộn ngẫu nhiên toàn bộ kho 321 bài.
          </p>
        </div>

        {/* Crash-Proof Resume Banner when an unfinished Mock Exam exists */}
        {savedDraftExam && (
          <div className="rounded-2xl border border-[#0f3d82]/30 dark:border-blue-800 bg-[#f0f5ff] dark:bg-blue-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0f3d82] dark:text-[#93c5fd]">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Phát hiện bài thi đang làm dở — Chưa bị mất dữ liệu!</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Đang dừng tại <strong>Câu {(savedDraftExam.currentIdx || 0) + 1}/{savedDraftExam.itemUids.length}</strong> · Đã trả lời{' '}
                <strong>{draftAnsweredCount}</strong> câu
                {savedDraftExam.examStyle === 'timed' && savedDraftExam.secondsLeft > 0
                  ? ` · Còn lại ${formatDuration(savedDraftExam.secondsLeft)}`
                  : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={clearSavedExamDraft}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Bỏ bài dở
              </button>
              <button
                id="btn-resume-saved-exam"
                type="button"
                onClick={handleResumeSavedExam}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-xs font-bold cursor-pointer shadow-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Tiếp tục làm bài
              </button>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-[minmax(0,1fr)_330px] gap-6 items-start">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6">
            {/* 0. Mode Selection: Timed Mock Exam vs Instant Tutor Practice */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                1. Chọn chế độ học / thi
              </label>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <button
                  id="mode-timed"
                  type="button"
                  onClick={() => setExamStyle('timed')}
                  className={cn(
                    'text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1',
                    examStyle === 'timed'
                      ? 'bg-teal-50/80 dark:bg-teal-950/50 border-teal-600 ring-1 ring-teal-600/20'
                      : 'border-slate-200 dark:border-slate-700 hover:border-teal-400'
                  )}
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    Thi thử bấm giờ (Mock Exam)
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Đếm ngược thời gian, ẩn đáp án đến khi nộp bài, chấm điểm lũy tiến HMU như phòng thi thật.
                  </p>
                </button>

                <button
                  id="mode-tutor"
                  type="button"
                  onClick={() => setExamStyle('tutor')}
                  className={cn(
                    'text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1',
                    examStyle === 'tutor'
                      ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-indigo-600 ring-1 ring-indigo-600/20'
                      : 'border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  )}
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <BookOpenCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    Ôn trộn chấm ngay (Tutor Mode)
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Không áp lực đồng hồ, bấm kiểm tra thấy đáp án &amp; giải thích 2 chiều ngay từng câu.
                  </p>
                </button>
              </div>
            </div>

            {/* 2. Scope Selection (6 Flexible Scopes) */}
            <div className="space-y-3">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                2. Chọn phạm vi bài học muốn trộn
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { id: 'bsnt' as ScopeMode, label: 'BSNT HMU' },
                  { id: 'cchn' as ScopeMode, label: '128 CCHN QG' },
                  { id: 'module' as ScopeMode, label: '18 Module (M01–18)' },
                  { id: 'custom' as ScopeMode, label: 'Chọn 1 / nhiều bài' },
                  { id: 'range' as ScopeMode, label: 'Dải STT (001–321)' },
                  { id: 'all' as ScopeMode, label: 'Toàn bộ 321 bài' },
                ].map((m) => (
                  <button
                    key={m.id}
                    id={`scope-${m.id}`}
                    type="button"
                    onClick={() => setScopeMode(m.id)}
                    className={cn(
                      'px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors',
                      scopeMode === m.id
                        ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-500 text-teal-800 dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-300'
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {scopeMode === 'bsnt' && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Chọn phần thi BSNT HMU ({selectedBsntIds.length}/5 phần):</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedBsntIds(
                          selectedBsntIds.length === BSNT_2026_SECTIONS.length
                            ? [BSNT_2026_SECTIONS[0].id]
                            : BSNT_2026_SECTIONS.map((s) => s.id)
                        )
                      }
                      className="text-teal-700 dark:text-teal-400 font-semibold hover:underline cursor-pointer"
                    >
                      {selectedBsntIds.length === BSNT_2026_SECTIONS.length ? 'Chỉ chọn 1 phần' : 'Chọn cả 5 phần'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {BSNT_2026_SECTIONS.map((sec) => {
                      const active = selectedBsntIds.includes(sec.id);
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() =>
                            setSelectedBsntIds((prev) =>
                              prev.includes(sec.id)
                                ? prev.length > 1
                                  ? prev.filter((x) => x !== sec.id)
                                  : prev
                                : [...prev, sec.id]
                            )
                          }
                          className={cn(
                            'px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors',
                            active
                              ? 'bg-teal-700 border-teal-700 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-400'
                          )}
                        >
                          {sec.shortTitle} ({sec.entries.length})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {scopeMode === 'cchn' && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Chọn đề mục 128 CCHN Quốc gia ({selectedCchnIds.length}/17 mục):</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedCchnIds(
                          selectedCchnIds.length === CCHN_128_SECTIONS.length
                            ? [CCHN_128_SECTIONS[0].id]
                            : CCHN_128_SECTIONS.map((s) => s.id)
                        )
                      }
                      className="text-teal-700 dark:text-teal-400 font-semibold hover:underline cursor-pointer"
                    >
                      {selectedCchnIds.length === CCHN_128_SECTIONS.length ? 'Chỉ chọn 1 mục' : 'Chọn cả 17 mục'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CCHN_128_SECTIONS.map((sec) => {
                      const active = selectedCchnIds.includes(sec.id);
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() =>
                            setSelectedCchnIds((prev) =>
                              prev.includes(sec.id)
                                ? prev.length > 1
                                  ? prev.filter((x) => x !== sec.id)
                                  : prev
                                : [...prev, sec.id]
                            )
                          }
                          className={cn(
                            'px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors',
                            active
                              ? 'bg-amber-600 border-amber-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400'
                          )}
                        >
                          {sec.shortTitle} <span className="opacity-80">({sec.weight})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {scopeMode === 'module' && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Chọn chuyên khoa / Module ({selectedModuleCodes.length}/18 module):</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedModuleCodes(
                          selectedModuleCodes.length === MODULES_18.length
                            ? [MODULES_18[0].code]
                            : MODULES_18.map((m) => m.code)
                        )
                      }
                      className="text-teal-700 dark:text-teal-400 font-semibold hover:underline cursor-pointer"
                    >
                      {selectedModuleCodes.length === MODULES_18.length ? 'Chỉ chọn M01' : 'Chọn cả 18 Module'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MODULES_18.map((mod) => {
                      const active = selectedModuleCodes.includes(mod.code);
                      return (
                        <button
                          key={mod.code}
                          type="button"
                          onClick={() =>
                            setSelectedModuleCodes((prev) =>
                              prev.includes(mod.code)
                                ? prev.length > 1
                                  ? prev.filter((x) => x !== mod.code)
                                  : prev
                                : [...prev, mod.code]
                            )
                          }
                          className={cn(
                            'px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors',
                            active
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                          )}
                        >
                          <span className="font-mono font-bold">{mod.code}</span> · {mod.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {scopeMode === 'range' && (
                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Từ STT</label>
                    <input
                      type="number"
                      min={1}
                      max={321}
                      value={rangeStart}
                      onChange={(e) => setRangeStart(Math.max(1, Math.min(321, Number(e.target.value) || 1)))}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Đến STT</label>
                    <input
                      type="number"
                      min={1}
                      max={321}
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(Math.max(1, Math.min(321, Number(e.target.value) || 321)))}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              {scopeMode === 'custom' && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={customSearch}
                        onChange={(e) => setCustomSearch(e.target.value)}
                        placeholder="Tìm theo STT (001), mã M01.01 hoặc tên bài..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAllCustomLessons((v) => !v)}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      {showAllCustomLessons ? 'Chỉ bài có câu hỏi' : `Hiện cả 321 bài`}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomStts(
                          customStts.length === lessonsWithQuestions.length
                            ? []
                            : lessonsWithQuestions.map((l) => l.stt)
                        )
                      }
                      className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-teal-700 dark:text-teal-400 cursor-pointer"
                    >
                      {customStts.length === lessonsWithQuestions.length ? 'Bỏ chọn hết' : 'Chọn tất cả bài có đề'}
                    </button>
                  </div>

                  <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCustomLessons.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500">Không tìm thấy bài học phù hợp.</p>
                    ) : (
                      filteredCustomLessons.map((l) => {
                        const checked = customStts.includes(l.stt);
                        const qCount = atomicCountByStt.get(l.stt) || 0;
                        return (
                          <label
                            key={l.stt}
                            className="flex items-center gap-3 px-3.5 py-2.5 text-xs sm:text-sm cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setCustomStts((prev) =>
                                  prev.includes(l.stt) ? prev.filter((x) => x !== l.stt) : [...prev, l.stt]
                                )
                              }
                              className="rounded text-teal-600 focus:ring-teal-500"
                            />
                            <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{l.stt}</span>
                            <span className="font-mono text-teal-700 dark:text-teal-400">{l.lesson_code}</span>
                            <span className="truncate flex-1 text-slate-800 dark:text-slate-200">{l.title}</span>
                            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                              {qCount} câu
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {scopeMode === 'all' && (
                <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/30 p-3 text-xs text-teal-900 dark:text-teal-200">
                  Trộn ngẫu nhiên câu hỏi từ <strong>toàn bộ kho 321 bài học</strong> ({lessonsWithQuestions.length} bài hiện đã có câu hỏi).
                </div>
              )}
            </div>

            {/* 3. UWorld Status Pool Filter */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                3. Lọc trạng thái câu hỏi (kiểu UWorld)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'all' as PoolStatusFilter, label: 'Tất cả' },
                  { id: 'unused' as PoolStatusFilter, label: 'Chưa làm' },
                  { id: 'incorrect' as PoolStatusFilter, label: 'Từng làm sai' },
                  { id: 'bookmarked' as PoolStatusFilter, label: 'Đã Bookmark' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setPoolStatus(st.id)}
                    className={cn(
                      'py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors',
                      poolStatus === st.id
                        ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Question Count (Presets + "Tất cả" + Custom Input) */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                4. Số lượng câu hỏi
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {[10, 20, 40, 60, 100, 0].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setTargetCount(num)}
                    className={cn(
                      'px-3.5 py-2 rounded-xl border font-mono text-xs sm:text-sm font-bold cursor-pointer transition-colors',
                      targetCount === num
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-teal-400'
                    )}
                  >
                    {num === 0 ? 'Tất cả' : `${num} câu`}
                  </button>
                ))}
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5">
                  <span className="text-[11px] text-slate-500">Tự nhập:</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={targetCount === 0 ? '' : targetCount}
                    placeholder="VD: 25"
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setTargetCount(val > 0 ? Math.min(500, Math.floor(val)) : 0);
                    }}
                    className="w-14 bg-transparent font-mono text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 5. Anti-memorization Shuffle, Timer & HMU Progressive True/False Scoring */}
            <div className="grid sm:grid-cols-2 gap-4">
              {examStyle === 'timed' ? (
                <div className="space-y-2.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    5. Thời gian (phút)
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[15, 30, 45, 60, 90].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDurationMinutes(m)}
                        className={cn(
                          'py-2 rounded-xl border font-mono text-xs font-semibold cursor-pointer transition-colors',
                          durationMinutes === m
                            ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        )}
                      >
                        {m}p
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    5. Chế độ thời gian
                  </label>
                  <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-2.5 text-xs text-indigo-900 dark:text-indigo-200">
                    <strong>Ôn trộn Tutor Mode:</strong> Không giới hạn thời gian — tự do kiểm tra từng câu và đọc giải thích ngay lập tức.
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  6. Chống nhớ đề &amp; Thang điểm HMU
                </label>
                <label className="flex items-start gap-2.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/30 p-2.5 cursor-pointer">
                  <input
                    id="chk-shuffle-exam"
                    type="checkbox"
                    checked={shuffleEnabled}
                    onChange={(e) => setShuffleEnabled(e.target.checked)}
                    className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-200 leading-snug">
                    <strong>Đảo thứ tự câu &amp; đảo đáp án A/B/C/D</strong> (chống nhớ vẹt vị trí)
                  </span>
                </label>
                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={progressiveTfScoring}
                    onChange={(e) => setProgressiveTfScoring(e.target.checked)}
                    className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-200 leading-snug">
                    <strong>Lũy tiến Đúng/Sai HMU:</strong> 1 ý = 0.1đ · 2 ý = 0.25đ · 3 ý = 0.5đ · 4 ý = 1.0đ
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Exam Launch Summary Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">Tóm tắt phiên làm bài</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Chế độ</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {examStyle === 'timed' ? 'Thi thử bấm giờ' : 'Ôn trộn chấm ngay'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Nguồn khả dụng</span>
                <span className="font-mono font-bold text-teal-700 dark:text-teal-400">
                  {eligiblePool.length} câu
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Số câu sẽ làm</span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                  {effectiveTargetCount} câu
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Đảo câu &amp; Đáp án</span>
                <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">
                  {shuffleEnabled ? 'BẬT (chống nhớ đề)' : 'TẮT (thứ tự gốc)'}
                </span>
              </div>
              {examStyle === 'timed' && (
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Thời gian</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    {durationMinutes} phút
                  </span>
                </div>
              )}
            </div>

            {eligiblePool.length > 0 && targetCount > 0 && eligiblePool.length < targetCount && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
                Phạm vi hiện có {eligiblePool.length} câu hỏi. Hệ thống sẽ lấy toàn bộ {eligiblePool.length} câu khả dụng.
                {isAdmin && (
                  <>
                    {' '}Nạp thêm câu hỏi tại{' '}
                    <Link href="/import?tab=json" className="underline font-semibold">
                      Import Center
                    </Link>
                    .
                  </>
                )}
              </p>
            )}

            <button
              id="btn-start-exam"
              type="button"
              disabled={eligiblePool.length === 0}
              onClick={startExam}
              className={cn(
                'w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl disabled:opacity-40 text-white text-sm font-bold transition-colors cursor-pointer shadow-sm',
                examStyle === 'tutor'
                  ? 'bg-indigo-600 hover:bg-indigo-700'
                  : 'bg-teal-700 hover:bg-teal-800'
              )}
            >
              <Play className="w-4 h-4" />
              {examStyle === 'tutor' ? 'Bắt đầu Ôn trộn ngay' : 'Bắt đầu làm bài thi'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // RUNNING SCREEN (Timed Mock Exam OR Instant Tutor Mode)
  // ==========================================
  if (phase === 'running') {
    const item = examItems[currentIdx];
    const answeredTotal = examItems.filter((it) => isItemAnswered(it)).length;
    const isFlagged = Boolean(flags[item.uid]);
    const lessonMeta = lessonMap.get(item.lesson_stt);
    const isTutorChecked = examStyle === 'tutor' && Boolean(tutorChecked[item.uid]);
    const currentScore = isTutorChecked ? getItemScore(item) : null;
    const displayOptions = getShuffledOptionsForItem(item);
    const displayStatements = getShuffledStatementsForItem(item);

    return (
      <div className="space-y-4">
        {/* Sticky Top Bar */}
        <div className="sticky top-14 lg:top-0 z-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            {examStyle === 'timed' ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-sm font-bold tabular-nums',
                  secondsLeft < 180
                    ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                )}
              >
                <Clock className="w-4 h-4" />
                {formatDuration(secondsLeft)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                <BookOpenCheck className="w-4 h-4" />
                Ôn trộn · {formatDuration(elapsedSeconds)}
              </span>
            )}
            <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
              Đã làm <strong className="font-mono text-teal-700 dark:text-teal-400">{answeredTotal}</strong>/
              {examItems.length}
            </span>
            {shuffleEnabled && (
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-1 rounded-lg">
                <Shuffle className="w-3 h-3" />
                Đang đảo câu &amp; đáp án
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLabValuesOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span className="hidden sm:inline">Trị số XN</span>
            </button>
            <button
              id="btn-submit-exam"
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {examStyle === 'tutor' ? 'Tổng kết phiên' : 'Nộp bài'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_270px] gap-5 items-start">
          {/* Active Question Panel */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900">
                  Câu {currentIdx + 1} / {examItems.length}
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {lessonMeta ? `${lessonMeta.stt} · ${lessonMeta.lesson_code}` : `STT ${item.lesson_stt}`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFlags((prev) => ({ ...prev, [item.uid]: !prev[item.uid] }))}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors',
                  isFlagged
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                )}
              >
                <Flag className={cn('w-3.5 h-3.5', isFlagged && 'fill-current')} />
                {isFlagged ? 'Đã cắm cờ' : 'Cắm cờ xem lại'}
              </button>
            </div>

            {/* Case Vignette Snippet if CASE_SUB */}
            {item.kind === 'CASE_SUB' && (
              <div className="rounded-xl border border-teal-200/80 dark:border-teal-800/70 bg-teal-50/40 dark:bg-teal-950/30 p-4 text-xs sm:text-sm space-y-2 text-slate-700 dark:text-slate-200">
                <div className="font-bold text-teal-800 dark:text-teal-300">
                  Tình huống lâm sàng · {item.sub.stage_label}
                </div>
                <p className="font-medium whitespace-pre-line">{item.parentCase.payload.patient_summary}</p>
                {item.parentCase.payload.vignette_markdown && (
                  <MarkdownViewer
                    content={item.parentCase.payload.vignette_markdown}
                    showToc={false}
                    className="[&_.medical-prose]:text-xs sm:[&_.medical-prose]:text-sm [&_.medical-prose_p]:mb-1.5"
                  />
                )}
                {item.parentCase.payload.imaging && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <strong>CĐHA:</strong> {item.parentCase.payload.imaging}
                  </p>
                )}
              </div>
            )}

            {/* Question Stem */}
            <p className="text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
              {item.kind === 'CASE_SUB' ? item.sub.stem : item.question.stem}
            </p>

            {/* MCQ / CASE_SUB Choices (Shuffled displayKey, originalKey stored in state) */}
            {(item.kind === 'MCQ_SINGLE' || item.kind === 'CASE_SUB') && (
              <div className="space-y-2.5">
                {displayOptions.map(({ displayKey, originalKey, option }) => {
                  const selected = answers[item.uid] === originalKey;
                  const struck = Boolean(struckByItem[item.uid]?.[originalKey]);
                  const correctKey =
                    item.kind === 'MCQ_SINGLE' ? item.question.payload.correct_key : item.sub.correct_key;
                  const isCorrectOpt = originalKey === correctKey;

                  let style =
                    'border-slate-200 dark:border-slate-700/80 hover:border-teal-400';
                  if (isTutorChecked) {
                    if (isCorrectOpt) {
                      style =
                        'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 ring-1 ring-emerald-500/30';
                    } else if (selected && !isCorrectOpt) {
                      style =
                        'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 ring-1 ring-rose-500/30';
                    } else {
                      style = 'border-slate-200 dark:border-slate-800 opacity-60';
                    }
                  } else if (selected) {
                    style =
                      'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 ring-1 ring-teal-600/30';
                  }

                  return (
                    <div key={originalKey} className="flex items-stretch gap-1.5">
                      <button
                        type="button"
                        disabled={isTutorChecked}
                        onClick={() => setAnswers((prev) => ({ ...prev, [item.uid]: originalKey }))}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          if (!isTutorChecked) toggleExamStrike(item.uid, originalKey);
                        }}
                        className={cn(
                          'flex-1 text-left p-3.5 rounded-xl border transition-all flex items-start gap-3',
                          !isTutorChecked && 'cursor-pointer',
                          struck && !isTutorChecked && 'opacity-50',
                          style
                        )}
                      >
                        <span
                          className={cn(
                            'w-6 h-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5',
                            isTutorChecked && isCorrectOpt
                              ? 'bg-emerald-600 text-white'
                              : isTutorChecked && selected && !isCorrectOpt
                                ? 'bg-rose-600 text-white'
                                : selected
                                  ? 'bg-teal-700 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          )}
                        >
                          {displayKey}
                        </span>
                        <span
                          className={cn(
                            'text-sm leading-relaxed text-slate-800 dark:text-slate-100',
                            struck && !isTutorChecked && 'line-through text-slate-400 dark:text-slate-500'
                          )}
                        >
                          {option.text}
                        </span>
                      </button>
                      {!isTutorChecked && (
                        <button
                          type="button"
                          onClick={() => toggleExamStrike(item.uid, originalKey)}
                          title={struck ? 'Bỏ gạch loại trừ' : 'Gạch bỏ phương án nhiễu'}
                          className={cn(
                            'px-2 rounded-xl border transition-colors cursor-pointer shrink-0 flex items-center justify-center',
                            struck
                              ? 'border-slate-400 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                              : 'border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-700'
                          )}
                        >
                          <Strikethrough className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* TRUE_FALSE_GROUP Statements (Shuffled if enabled) */}
            {item.kind === 'TRUE_FALSE_GROUP' && (
              <div className="space-y-3">
                {displayStatements.map(({ displayKey, statement: st }) => {
                  const rec = (answers[item.uid] as Record<string, boolean> | undefined) || {};
                  const val = rec[st.key];
                  const isMatch = val === st.is_true;
                  return (
                    <div
                      key={st.key}
                      className={cn(
                        'rounded-xl border p-3.5 space-y-2',
                        isTutorChecked
                          ? isMatch
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/25'
                            : 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/25'
                          : 'border-slate-200 dark:border-slate-700/80'
                      )}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 flex-1">
                          <span className="font-mono text-xs font-bold uppercase w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                            {displayKey}
                          </span>
                          <span className="text-sm text-slate-800 dark:text-slate-100">{st.text}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                          {[
                            { label: 'Đúng', v: true },
                            { label: 'Sai', v: false },
                          ].map((ch) => (
                            <button
                              key={ch.label}
                              type="button"
                              disabled={isTutorChecked}
                              onClick={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [item.uid]: {
                                    ...((prev[item.uid] as Record<string, boolean> | undefined) || {}),
                                    [st.key]: ch.v,
                                  },
                                }))
                              }
                              className={cn(
                                'px-3 py-1.5 rounded-lg border text-xs font-semibold',
                                !isTutorChecked && 'cursor-pointer',
                                val === ch.v
                                  ? 'bg-teal-700 border-teal-700 text-white'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              )}
                            >
                              {ch.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {isTutorChecked && (
                        <div className="pl-8 text-xs text-slate-600 dark:text-slate-300">
                          <strong className={isMatch ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                            Đáp án: {st.is_true ? 'ĐÚNG' : 'SAI'}
                          </strong>
                          {st.explanation && ` — ${st.explanation}`}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tutor Mode Instant Check & Explanation */}
            {examStyle === 'tutor' && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  {!isTutorChecked ? (
                    <button
                      id="btn-tutor-check"
                      type="button"
                      disabled={!isItemAnswered(item)}
                      onClick={() => handleTutorCheckCurrent(item)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Kiểm tra câu này
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleTutorRetryCurrent(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Làm lại câu này
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openAiTutor({
                            lesson: lessonMeta,
                            question: item.kind === 'CASE_SUB' ? item.parentCase : item.question,
                            subQuestion: item.kind === 'CASE_SUB' ? item.sub : undefined,
                            initialPrompt: 'Giải thích sâu cơ chế và phân tích bẫy đáp án của câu này.',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 text-xs font-semibold cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Hỏi AI câu này
                      </button>
                    </>
                  )}
                </div>

                {isTutorChecked && currentScore && (
                  <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/35 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      {currentScore.isFullCorrect ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-4 h-4" />
                          Chính xác! (+{currentScore.points}đ)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400">
                          <XCircle className="w-4 h-4" />
                          Chưa chính xác (+{currentScore.points}đ · đã đẩy vào Sổ ôn Anki)
                        </span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">
                      {item.kind === 'MCQ_SINGLE'
                        ? item.question.payload.explanation
                        : item.kind === 'CASE_SUB'
                          ? item.sub.explanation
                          : item.question.payload.summary_explanation}
                    </p>
                    <ReferenceBadge
                      reference={
                        item.kind === 'CASE_SUB'
                          ? item.sub.reference || item.parentCase.reference || item.parentCase.source_citation
                          : item.question.reference || item.question.source_citation
                      }
                    />
                  </div>
                )}
              </div>
            )}

            {/* Prev / Next */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs sm:text-sm font-medium cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Câu trước
              </button>
              <button
                type="button"
                disabled={currentIdx === examItems.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(examItems.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Câu tiếp
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Question Navigator Grid */}
          <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Bảng điều hướng câu hỏi
            </h2>
            <div className="grid grid-cols-5 gap-1.5">
              {examItems.map((it, idx) => {
                const done = isItemAnswered(it);
                const flagged = Boolean(flags[it.uid]);
                const active = idx === currentIdx;
                const checkedInTutor = examStyle === 'tutor' && Boolean(tutorChecked[it.uid]);
                const tutorOk = checkedInTutor && getItemScore(it).isFullCorrect;
                return (
                  <button
                    key={it.uid}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={cn(
                      'relative h-9 rounded-lg font-mono text-xs font-bold border transition-all cursor-pointer',
                      active
                        ? 'ring-2 ring-teal-500 border-teal-600 bg-teal-700 text-white'
                        : checkedInTutor
                          ? tutorOk
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/60 border-rose-400 text-rose-800 dark:text-rose-300'
                          : done
                            ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-800 text-teal-800 dark:text-teal-300'
                            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    )}
                  >
                    {idx + 1}
                    {flagged && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900" />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-teal-500" /> Đã làm
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-slate-300 dark:bg-slate-700" /> Chưa làm
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Cắm cờ
              </span>
            </div>
          </aside>
        </div>

        {/* Submit Confirmation Modal */}
        {confirmSubmitOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0" />
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                    {examStyle === 'tutor' ? 'Tổng kết phiên ôn trộn?' : 'Xác nhận nộp bài thi thử?'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Bạn đã hoàn thành <strong>{answeredTotal}/{examItems.length}</strong> câu hỏi. Các câu sai (kể cả câu con trong Case) sẽ tự động đưa vào mục Ôn Anki.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer"
                >
                  Tiếp tục làm
                </button>
                <button
                  id="btn-confirm-submit"
                  type="button"
                  onClick={finalizeExam}
                  className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Nộp bài &amp; Xem kết quả
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // REVIEW SCREEN
  // ==========================================
  const scoredItems = examItems.map((it) => ({ item: it, score: getItemScore(it) }));
  const totalPoints = Number(scoredItems.reduce((acc, s) => acc + s.score.points, 0).toFixed(2));
  const correctTotal = scoredItems.filter((s) => s.score.isFullCorrect).length;
  const wrongItems = scoredItems.filter((s) => !s.score.isFullCorrect).map((s) => s.item);
  const scorePercent = examItems.length > 0 ? Math.round((totalPoints / examItems.length) * 1000) / 10 : 0;
  const visibleReviewItems = scoredItems.filter(({ item, score }) => {
    if (reviewFilter === 'wrong') return !score.isFullCorrect;
    if (reviewFilter === 'flagged') return Boolean(flags[item.uid]);
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Score Hero */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950 flex items-center justify-center text-teal-700 dark:text-teal-400 shrink-0">
            <Trophy className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Kết quả {examStyle === 'tutor' ? 'Ôn Trộn' : 'Phòng Thi Thử'}{' '}
              {progressiveTfScoring ? '· Lũy tiến HMU' : ''}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {totalPoints}/{examItems.length} điểm ({scorePercent}%)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Đúng trọn vẹn {correctTotal}/{examItems.length} câu · Thời gian: {formatDuration(elapsedSeconds)} · Câu sai đã tự động đẩy vào Ôn Anki.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              submitLeaderboardScore({
                display_name: settings.display_name || 'BSNT Ứng viên',
                school_cohort: settings.school_cohort || 'ĐH Y Hà Nội',
                exam_title: `${examStyle === 'tutor' ? 'Ôn trộn' : 'Thi thử'} (${examItems.length} câu)`,
                score_percent: scorePercent,
                total_questions: examItems.length,
                duration_seconds: elapsedSeconds,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            Ghi danh BXH
          </button>
          {wrongItems.length > 0 && (
            <button
              id="btn-retry-wrong-exam"
              type="button"
              onClick={() => {
                launchWithItems(wrongItems);
                showToast(`Đã tạo đề làm lại ${wrongItems.length} câu sai với vị trí đáp án mới!`, 'info');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              Làm lại {wrongItems.length} câu sai
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              launchWithItems(examItems);
              showToast('Đã trộn lại toàn bộ đề này với thứ tự và đáp án mới!', 'info');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-teal-500 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Trộn lại đề này
          </button>
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Tạo đề mới
          </button>
        </div>
      </div>

      <ContentProtection label="Kết quả đề thi thử" className="space-y-6">

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all' as const, label: `Tất cả (${examItems.length})` },
          { id: 'wrong' as const, label: `Câu chưa đúng trọn (${wrongItems.length})` },
          {
            id: 'flagged' as const,
            label: `Câu cắm cờ (${examItems.filter((i) => flags[i.uid]).length})`,
          },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setReviewFilter(f.id)}
            className={cn(
              'px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer',
              reviewFilter === f.id
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Detailed Solutions */}
      <div className="space-y-4">
        {visibleReviewItems.map(({ item: it, score }) => {
          const idx = examItems.indexOf(it);
          const ok = score.isFullCorrect;
          const partial = !ok && score.points > 0;
          const ans = answers[it.uid];
          const lessonMeta = lessonMap.get(it.lesson_stt);
          const shuffledOpts = getShuffledOptionsForItem(it);
          const shuffledSts = getShuffledStatementsForItem(it);

          const chosenOpt = shuffledOpts.find((o) => o.originalKey === ans);
          const correctKey =
            it.kind === 'MCQ_SINGLE'
              ? it.question.payload.correct_key
              : it.kind === 'CASE_SUB'
                ? it.sub.correct_key
                : '';
          const correctOpt = shuffledOpts.find((o) => o.originalKey === correctKey);

          return (
            <div
              key={it.uid}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold',
                      ok
                        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                        : partial
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                          : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                    )}
                  >
                    {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    Câu {idx + 1}: +{score.points}đ
                    {it.kind === 'TRUE_FALSE_GROUP' && typeof score.tfMatched === 'number'
                      ? ` (${score.tfMatched}/${it.question.payload.statements.length} ý)`
                      : ''}
                  </span>
                  {lessonMeta && (
                    <Link
                      href={`/lessons/${lessonMeta.stt}`}
                      className="text-xs font-mono text-teal-700 dark:text-teal-400 hover:underline"
                    >
                      {lessonMeta.stt} · {lessonMeta.lesson_code} · {lessonMeta.title}
                    </Link>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    openAiTutor({
                      lesson: lessonMeta,
                      question: it.kind === 'CASE_SUB' ? it.parentCase : it.question,
                      subQuestion: it.kind === 'CASE_SUB' ? it.sub : undefined,
                      initialPrompt: 'Giải thích vì sao tôi chọn sai và phân tích đáp án đúng cho câu thi thử này.',
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-medium cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Hỏi AI
                </button>
              </div>

              <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100">
                {it.kind === 'CASE_SUB' ? it.sub.stem : it.question.stem}
              </p>

              {(it.kind === 'MCQ_SINGLE' || it.kind === 'CASE_SUB') && (
                <div className="text-xs sm:text-sm space-y-1.5">
                  <p>
                    <span className="text-slate-500">Bạn chọn: </span>
                    <strong className={ok ? 'text-emerald-600' : 'text-rose-600'}>
                      {chosenOpt ? `${chosenOpt.displayKey}. ${chosenOpt.option.text}` : 'Chưa trả lời'}
                    </strong>
                  </p>
                  <p>
                    <span className="text-slate-500">Đáp án đúng: </span>
                    <strong className="text-emerald-600">
                      {correctOpt ? `${correctOpt.displayKey}. ${correctOpt.option.text}` : correctKey}
                    </strong>
                  </p>
                  <div className="mt-2 rounded-xl bg-teal-50/60 dark:bg-teal-950/35 border border-teal-200/70 dark:border-teal-800/70 p-3.5 text-slate-700 dark:text-slate-200">
                    {it.kind === 'MCQ_SINGLE' ? it.question.payload.explanation : it.sub.explanation}
                  </div>
                </div>
              )}

              {it.kind === 'TRUE_FALSE_GROUP' && (
                <div className="space-y-2 text-xs sm:text-sm">
                  {shuffledSts.map(({ displayKey, statement: st }) => {
                    const userVal = (ans as Record<string, boolean> | undefined)?.[st.key];
                    return (
                      <div
                        key={st.key}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70"
                      >
                        <strong>{displayKey})</strong> {st.text}{' '}
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          [Đáp án: {st.is_true ? 'ĐÚNG' : 'SAI'}]
                        </span>{' '}
                        <span className="text-slate-500">
                          (Bạn chọn: {typeof userVal === 'boolean' ? (userVal ? 'Đúng' : 'Sai') : 'Trống'})
                        </span>
                        {st.explanation && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{st.explanation}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <ReferenceBadge
                reference={
                  it.kind === 'CASE_SUB'
                    ? it.sub.reference || it.parentCase.reference || it.parentCase.source_citation
                    : it.question.reference || it.question.source_citation
                }
              />
            </div>
          );
        })}
      </div>
      </ContentProtection>
    </div>
  );
}

export default function MockExamPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          Đang tải Phòng Thi &amp; Ôn Trộn...
        </div>
      }
    >
      <MockExamInner />
    </Suspense>
  );
}
