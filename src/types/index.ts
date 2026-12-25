export type LessonStatus = 'not_started' | 'in_progress' | 'completed';

export type LessonSourceKind = 'pdf' | 'docx' | 'text' | 'image' | 'youtube';

export interface ImageOcclusionBox {
  id: string;
  x: number; // Normalized 0..100% left
  y: number; // Normalized 0..100% top
  w: number; // Normalized 0..100% width
  h: number; // Normalized 0..100% height
  label?: string; // Optional hint/label shown when revealed
}

export interface LessonSource {
  id: string;
  kind: LessonSourceKind;
  title: string;
  content?: string; // Extracted text, pasted markdown, or YouTube transcript
  data_url?: string; // Base64 Data URL for images / PDFs sent to Gemini inlineData
  mime_type?: string;
  url?: string; // Original YouTube URL or Storage URL
  size_bytes?: number;
  occlusions?: ImageOcclusionBox[]; // Interactive Image Occlusion boxes for Anatomy / CT / X-ray active recall
  created_at: string;
}

export interface TheoryDocTab {
  id: string;
  title: string;
  content: string;
  updated_at: string;
}

export interface LessonChecklist {
  theory: boolean;
  mcq: boolean;
  tf: boolean;
  cases: boolean;
}

export interface Lesson {
  stt: string; // "001" -> "321"
  lesson_code: string; // "M01.01"
  block_code: string; // Kept internally for schema compatibility, hidden in UI
  title: string;
  theory_markdown: string;
  user_notes: string;
  status: LessonStatus;
  // v2.0 NotebookLM + Study Counters + Clinical Pearls + Review Flag
  sources?: LessonSource[];
  custom_prompt?: string;
  use_custom_prompt?: boolean;
  theory_docs?: TheoryDocTab[];
  clinical_pearls?: string;
  theory_read_count?: number;
  mcq_completed_count?: number;
  case_completed_count?: number;
  is_uncertain?: boolean;
  checklist?: LessonChecklist;
  // v3.0 Custom lessons & Prompt/Source change tracking (never auto-overwrites until user clicks)
  is_custom?: boolean;
  custom_module_name?: string;
  last_generated_prompt_hash?: string;
  last_generated_sources_sig?: string;
  // v4.1 Immutable Admin Core Master markers (Students read-only on core, append-only personal additions)
  is_core?: boolean;
  core_locked?: boolean;
  updated_at?: string;
}

export type QuestionType = 'MCQ_SINGLE' | 'TRUE_FALSE_GROUP' | 'CLINICAL_CASE';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';

export interface McqOption {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
  distractor_analysis?: string;
}

export interface McqPayload {
  options: McqOption[];
  correct_key: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface TrueFalseStatement {
  key: 'a' | 'b' | 'c' | 'd';
  text: string;
  is_true: boolean;
  explanation: string;
}

export interface TrueFalsePayload {
  statements: TrueFalseStatement[];
  summary_explanation: string;
}

export interface ClinicalCaseSubQuestion {
  id: string;
  order: number;
  stage_label: string; // e.g. "Bước 1: Chẩn đoán sơ bộ"
  stem: string;
  options: McqOption[];
  correct_key: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  reference?: string;
}

export interface ClinicalCaseVitals {
  label: string;
  value: string;
  abnormal?: boolean;
}

export interface ClinicalCasePayload {
  patient_summary: string;
  vignette_markdown: string;
  vitals?: ClinicalCaseVitals[];
  labs?: ClinicalCaseVitals[];
  imaging?: string;
  image_url?: string;
  sub_questions: ClinicalCaseSubQuestion[];
}

export interface QuestionBase {
  id: string;
  lesson_stt: string;
  type: QuestionType;
  stem: string;
  reference?: string;
  source_citation?: string;
  difficulty?: QuestionDifficulty;
  is_core?: boolean; // True = Admin Master Core question (Students cannot edit or delete)
  tested_concept?: string; // Optional 4-10 word concept summary for anti-duplicate filtering
  section_ref?: string; // Optional theory section heading reference
  created_at?: string;
  updated_at?: string;
}

export interface McqQuestion extends QuestionBase {
  type: 'MCQ_SINGLE';
  payload: McqPayload;
}

export interface TrueFalseQuestion extends QuestionBase {
  type: 'TRUE_FALSE_GROUP';
  payload: TrueFalsePayload;
}

export interface ClinicalCaseQuestion extends QuestionBase {
  type: 'CLINICAL_CASE';
  payload: ClinicalCasePayload;
}

export type Question = McqQuestion | TrueFalseQuestion | ClinicalCaseQuestion;

export interface CoreLessonEntry {
  stt: string;
  lesson_code: string;
  block_code: string;
  title: string;
  theory_markdown: string;
  theory_docs?: TheoryDocTab[];
  clinical_pearls?: string;
  is_custom?: boolean;
  custom_module_name?: string;
  updated_at?: string;
}

export interface CoreCatalogSnapshot {
  version: string;
  published_at: string;
  owner_email: string;
  lessons: CoreLessonEntry[];
  questions: Question[];
}

export interface CoreCatalogMeta {
  version: string;
  published_at: string;
  owner_email: string;
  lesson_count: number;
  theory_count: number;
  question_count: number;
}

export interface UserQuestionProgress {
  question_id: string;
  lesson_stt: string;
  attempts: number;
  correct_count: number;
  wrong_count: number;
  consecutive_correct: number;
  leitner_box: number;
  ease_factor: number;
  interval_days: number;
  next_review_at: string | null;
  last_answered_at: string | null;
  last_is_correct: boolean | null;
  is_bookmarked: boolean;
  needs_review: boolean;
}

export interface ExamSessionDetailItem {
  question_id: string;
  lesson_stt: string;
  is_correct: boolean;
  user_answer: unknown;
}

export interface ExamSession {
  id: string;
  title: string;
  lesson_stts: string[];
  total_questions: number;
  correct_questions: number;
  score_percent: number;
  duration_seconds: number;
  details: ExamSessionDetailItem[];
  completed_at: string;
}

export type AnkiRating = 'again' | 'hard' | 'good' | 'easy';

export type UserRole = 'admin' | 'student';
export type SubscriptionPlan = 'free' | 'plus' | 'pro' | 'ultra';

export interface StudyPlanConfig {
  track: 'bsnt2026' | 'cchn128' | 'all321';
  daily_lessons: number;
  auto_pace: boolean;
}

export type AiCritiqueVerdict = 'user_correct' | 'question_correct' | 'needs_clarification';
export type AiCritiqueRuleCategory = 'medical_fact' | 'exam_craft' | 'rejected';

export interface QuestionReport {
  id: string;
  question_id: string;
  lesson_stt: string;
  reason: string;
  status: 'open' | 'resolved';
  reporter_email?: string;
  created_at: string;
  // AI Clinical Peer-Review & Self-Learning metadata
  question_stem?: string;
  sub_question_id?: string;
  ai_verdict?: AiCritiqueVerdict;
  critique_accepted?: boolean;
  rule_category?: AiCritiqueRuleCategory;
  ai_headline?: string;
  ai_analysis?: string;
  ai_reference?: string;
  changes_summary?: string;
  proposed_question?: Question | null;
  lesson_learned_rule?: string;
  applied_fix?: boolean;
  resolved_at?: string;
}

export interface UserDevice {
  device_id: string;
  device_name: string;
  last_seen_at: string;
  created_at: string;
  is_current?: boolean;
}

export interface PaymentOrder {
  order_code: string;
  user_email: string;
  plan: Exclude<SubscriptionPlan, 'free'>;
  duration_months: 3 | 6 | 12;
  amount_vnd: number;
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED';
  created_at: string;
  paid_at?: string;
}

export interface SecurityLogEntry {
  id: string;
  user_email: string;
  event_type: 'PRINT_SCREEN' | 'COPY_BLOCKED' | 'SESSION_KICKED' | 'DEVICE_LIMIT' | 'TAB_SWITCH_RAPID';
  detail: string;
  created_at: string;
}

export interface LeaderboardEntry {
  id: string;
  display_name: string;
  school_cohort: string;
  exam_title: string;
  score_percent: number;
  total_questions: number;
  duration_seconds: number;
  created_at: string;
}

export interface VietQrConfig {
  bankShortName: string;
  accountNo: string;
  accountName: string;
  customQrUrl?: string;
  supportContact?: string;
}

export interface LessonHighlightItem {
  id: string;
  text: string;
  context?: string;
  sectionTitle?: string;
  createdAt: number;
}

export interface LessonClozeItem {
  id: string;
  text: string;
  context?: string;
  sectionTitle?: string;
  createdAt: number;
}

export interface UserSettings {
  exam_date: string; // YYYY-MM-DD
  daily_goal: number;
  gemini_model: string;
  theory_model?: string; // Dedicated high-reasoning/fast model for Tab 1 long-form lectures
  role?: UserRole;
  plan?: SubscriptionPlan;
  global_master_prompt?: string;
  global_master_prompt_version?: string;
  auto_sync_enabled?: boolean;
  study_plan?: StudyPlanConfig;
  ai_used_this_month?: number;
  ai_quota_month?: string; // YYYY-MM
  device_swap_last_at?: string | null;
  display_name?: string;
  school_cohort?: string;
  // Per-user personalization (Avatar & Custom Wallpaper)
  avatar_url?: string;
  bg_preset?: 'hmu-clean' | 'warm-paper' | 'soft-blue' | 'academic-grid' | 'custom-image';
  bg_image_url?: string;
  bg_opacity?: number; // 65..96 scrim opacity for crisp text readability
  // Self-learning AI anti-error rules curated from user critiques
  ai_feedback_rules?: string[];
  // Pre-Launch Commercial Overhaul: Legal Consent, Admin VietQR Config, Cloud-synced Highlights & Clozes
  legal_consent_at?: string;
  vietqr_config?: VietQrConfig;
  lesson_highlights?: Record<string, LessonHighlightItem[]>;
  lesson_clozes?: Record<string, LessonClozeItem[]>;
  hidden_question_ids?: string[];
  deleted_question_ids?: Record<string, string>;
  enable_google_search_grounding?: boolean;
}

export interface AiTutorContext {
  lesson?: Lesson;
  question?: Question;
  subQuestion?: ClinicalCaseSubQuestion;
  initialPrompt?: string;
}

export interface GuideHighlightState {
  targetId: string;
  label: string;
  expiresAt: number;
}

export interface FullBackupPayload {
  version: string;
  exported_at: string;
  lessons: Lesson[];
  questions: Question[];
  progress: Record<string, UserQuestionProgress>;
  exam_sessions: ExamSession[];
  settings: UserSettings;
  study_activity?: Record<string, number>;
  question_reports?: QuestionReport[];
}
