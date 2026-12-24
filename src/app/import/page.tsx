'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCopy,
  CloudUpload,
  Database,
  Download,
  FileCode2,
  FileText,
  FileUp,
  Flag,
  ImagePlus,
  Loader2,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, normalizeVietnamese, validateBulkQuestionsJson } from '@/lib/utils';
import { uploadMedicalImage } from '@/lib/supabase';
import { MarkdownViewer } from '@/components/MarkdownViewer';
import { BatchLectureGenerator } from '@/components/BatchLectureGenerator';
import { DEFAULT_GLOBAL_MASTER_PROMPT } from '@/lib/saasConfig';
import type { FullBackupPayload } from '@/types';

const SAMPLE_BULK_JSON = `[
  {
    "lesson_stt": "002",
    "type": "MCQ_SINGLE",
    "difficulty": "medium",
    "reference": "Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội; Bệnh học Ngoại khoa CTCH – BV Hữu nghị Việt Đức",
    "stem": "Gãy nội khớp cổ xương đùi ở người cao tuổi dễ gây hoại tử vô mạch chỏm xương đùi do tổn thương nguồn cấp máu chính nào?",
    "payload": {
      "options": [
        { "key": "A", "text": "Động mạch dây chằng chỏm đùi", "distractor_analysis": "Sai: Chỉ cấp máu cho vùng rất nhỏ quanh hố chỏm ở người lớn." },
        { "key": "B", "text": "Động mạch mũ đùi trong", "distractor_analysis": "Đúng: ĐM mũ đùi trong cung cấp ~80% máu nuôi chỏm xương đùi qua các nhánh quặt ngược bám sát cổ xương đùi." },
        { "key": "C", "text": "Động mạch mũ đùi ngoài", "distractor_analysis": "Sai: Đóng góp tỷ lệ nhỏ hơn nhiều so với ĐM mũ đùi trong." },
        { "key": "D", "text": "Động mạch mông trên", "distractor_analysis": "Sai: Chủ yếu cấp máu cho cơ mông nhỡ và cơ mông bé." }
      ],
      "correct_key": "B",
      "explanation": "Động mạch mũ đùi trong cho các nhánh quặt ngược chạy sát màng xương cổ xương đùi (trong bao khớp). Khi gãy nội khớp cổ xương đùi di lệch, các nhánh này bị xé rách dẫn đến hoại tử vô mạch chỏm."
    }
  },
  {
    "lesson_stt": "002",
    "type": "TRUE_FALSE_GROUP",
    "difficulty": "hard",
    "reference": "Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội; Moore's Clinically Oriented Anatomy (9th Ed.)",
    "stem": "Đánh giá Đúng/Sai về cấu trúc giải phẫu khớp gối và xương chi dưới:",
    "payload": {
      "statements": [
        { "key": "a", "text": "Dây chằng chéo trước bám từ diện gian lồi cầu trước xương chày đi lên trên, ra sau và ra ngoài tới mặt trong lồi cầu ngoài xương đùi.", "is_true": true, "explanation": "Đúng: Nhờ hướng đi này, dây chằng chéo trước chống trượt mâm chày ra trước." },
        { "key": "b", "text": "Sụn chêm ngoài có hình chữ C mở rộng và dính chặt vào dây chằng bên mác nên dễ rách hơn sụn chêm trong.", "is_true": false, "explanation": "Sai: Sụn chêm TRONG mới có hình chữ C và dính chặt vào dây chằng bên chày (tam chứng bất hạnh O'Donoghue)." },
        { "key": "c", "text": "Thần kinh mác chung vòng sát cổ xương mác nên rất dễ tổn thương khi gãy cổ xương mác, gây bàn chân rủ.", "is_true": true, "explanation": "Đúng: Tổn thương thần kinh mác chung làm liệt nhóm cơ cẳng chân trước và ngoài (mất gấp mu bàn chân)." },
        { "key": "d", "text": "Xương bánh chè là xương vừng lớn nhất cơ thể nằm trong gân cơ tứ đầu đùi.", "is_true": true, "explanation": "Đúng." }
      ],
      "summary_explanation": "Ghi nhớ: Sụn chêm TRONG (chữ C, dính dây chằng bên chày -> hay rách hơn), sụn chêm NGOÀI (hình chữ O, linh động hơn)."
    }
  }
]`;

function buildTheoryExternalPrompt(
  lesson: { stt: string; lesson_code: string; block_code: string; title: string } | undefined
): string {
  const header = lesson
    ? `STT ${lesson.stt} · Mã bài ${lesson.lesson_code} · Tên bài: ${lesson.title}`
    : 'STT 001 · Mã bài M01.01 · Tên bài: Xương khớp chi trên';

  return `Biên soạn bài giảng Tab 1 cho bài: ${header}\n\n${DEFAULT_GLOBAL_MASTER_PROMPT}`;
}

function buildHmuExternalPrompt(
  lesson: { stt: string; lesson_code: string; block_code: string; title: string } | undefined,
  kind: 'bundle' | 'mcq_5' | 'tf_1' | 'case_1' | 'mau_b'
): string {
  const stt = lesson?.stt || '001';
  const code = lesson?.lesson_code || 'M01.01';
  const header = lesson
    ? `STT ${lesson.stt} | Mã bài ${lesson.lesson_code} – ${lesson.title}`
    : 'STT 001 | M01.01 – Xương khớp chi trên';

  const citationRules = `QUY TẮC TRÍCH DẪN NGUỒN BẮT BUỘC (3 TẦNG + CHỐNG BỊA NGUỒN):
- Mọi câu hỏi bắt buộc có trường "reference" ghi rõ nguồn uy tín có thật khớp chuyên ngành theo thứ tự: (1) Giáo trình Đại học Y Hà Nội; (2) Hướng dẫn Bộ Y tế / Phác đồ BV Bạch Mai, Việt Đức, Phụ sản TW, Nhi TW, Viện Tim mạch QG, BV K; (3) WHO & Guideline quốc tế (ESC/AHA/ACC, GOLD/GINA, ADA/KDIGO, ACG/AASLD/EASL, Surviving Sepsis, FIGO/ACOG, Nelson/AAP, Harrison's, Sabiston).
- TUYỆT ĐỐI KHÔNG tự bịa số quyết định hành chính giả hoặc số trang sách.`;

  if (kind === 'mau_b') {
    return `Tạo bộ câu hỏi ôn thi Bác sĩ Nội trú Y Hà Nội cho bài: ${header}, gồm: 10 câu MCQ chọn 1 đáp án đúng, 3 câu Đúng/Sai nhiều ý (4 ý a,b,c,d), và 2 Case lâm sàng (mỗi case 4 câu hỏi đi tuần tự: Tiếp cận hội chứng -> Cận lâm sàng -> Chẩn đoán xác định/biến chứng -> Xử trí/chống chỉ định).

Yêu cầu chất lượng đề CHUẨN THI THẬT HMU:
- ≥70% câu hỏi bậc Vận dụng – Phân tích (kèm đơn vị SI/Việt Nam chuẩn).
- ĐÁP ÁN NGẮN GỌN, TRỰC DIỆN ("1 LÀ BIẾT, 2 LÀ KHÔNG BIẾT"): Mỗi phương án A, B, C, D chỉ dài 2–12 từ (tối đa ~65 ký tự), nêu thẳng chẩn đoán / thuốc / xét nghiệm / xử trí; CẤM viết câu giải thích dài hay chú thích "(vì..., do...)" bên trong đáp án; độ dài 4 phương án gần như BẰNG NHAU (chênh lệch ≤2–3 từ / ≤15%); cấm "Tất cả đều đúng"; câu sau trong Case không lộ đáp án câu trước.
- ${citationRules}

Trả về DUY NHẤT một khối mã JSON hợp lệ theo schema sau:
{
  "lesson_code": "${code}",
  "mcq_single": [
    {
      "question": "Nội dung câu hỏi...",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "correct_index": 0,
      "explanation": "Phân tích rõ vì sao A đúng và tại sao B, C, D sai...",
      "reference": "Giáo trình Nội khoa - ĐH Y Hà Nội; Hướng dẫn chẩn đoán và điều trị Bộ Y tế / ESC Guidelines"
    }
  ],
  "true_false_group": [
    {
      "stem": "Thân câu hỏi chung...",
      "statements": [
        { "text": "Ý a...", "is_true": true, "explanation": "Giải thích ý a..." },
        { "text": "Ý b...", "is_true": false, "explanation": "Giải thích ý b..." },
        { "text": "Ý c...", "is_true": true, "explanation": "Giải thích ý c..." },
        { "text": "Ý d...", "is_true": false, "explanation": "Giải thích ý d..." }
      ],
      "reference": "Nguồn trích dẫn uy tín..."
    }
  ],
  "clinical_cases": [
    {
      "scenario": "Bệnh án lâm sàng đầy đủ...",
      "questions": [
        {
          "question": "Câu 1...",
          "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
          "correct_index": 1,
          "explanation": "Giải thích 2 chiều...",
          "reference": "Nguồn trích dẫn uy tín..."
        }
      ]
    }
  ]
}`;
  }

  const rules = `TIÊU CHUẨN BẮT BUỘC CHUẨN THI BÁC SĨ NỘI TRÚ ĐẠI HỌC Y HÀ NỘI (HMU):
1. ≥70% câu hỏi ở bậc Vận dụng & Phân tích: lồng ghép tình huống lâm sàng ngắn (tuổi, giới, triệu chứng, cận lâm sàng có ĐẦY ĐỦ đơn vị SI/Việt Nam như mmHg, lần/phút, g/L, mmol/L, µmol/L, U/L) và sinh hiệu nhất quán logic với bệnh cảnh.
2. ĐÁP ÁN NGẮN GỌN, TRỰC DIỆN ("1 LÀ BIẾT, 2 LÀ KHÔNG BIẾT"): Mỗi phương án A, B, C, D chỉ dài 2–12 từ (≤65 ký tự), nêu thẳng thực thể trả lời, CẤM viết lời giải thích hay ngoặc đơn "(vì..., do...)" trong phần text đáp án; 4 phương án đồng nhất cấu trúc & cùng nhóm thực thể, độ dài gần như BẰNG NHAU (chênh lệch ≤2–3 từ / ≤15%); CẤM "Tất cả đều đúng", "Cả A và B" hoặc từ tuyệt đối lộ liễu; phân bố đều đáp án đúng ở A, B, C, D.
3. Câu Đúng/Sai 4 ý (TRUE_FALSE_GROUP): 4 mệnh đề a, b, c, d ĐỘC LẬP nhau (không phủ định trực tiếp lẫn nhau), mỗi mệnh đề đơn trị rõ ràng Đúng hoặc Sai (cấm nửa đúng nửa sai), có explanation riêng cho từng ý.
4. Case lâm sàng (CLINICAL_CASE): Bệnh án đầy đủ + CHÍNH XÁC 4 câu hỏi nhỏ đi tuần tự: Bước 1 (Tiếp cận hội chứng/Chẩn đoán sơ bộ) → Bước 2 (Cận lâm sàng ưu tiên/Tiêu chuẩn vàng) → Bước 3 (Chẩn đoán xác định/Phân giai đoạn/Biến chứng kèm dữ kiện mới) → Bước 4 (Xử trí cấp cứu/Phác đồ đặc hiệu/Chống chỉ định). TUYỆT ĐỐI KHÔNG để câu sau làm lộ đáp án câu trước.
5. Giải thích 2 chiều: Mọi phương án A, B, C, D đều có \`distractor_analysis\` + \`explanation\` tổng hợp cơ chế/phác đồ.
6. ${citationRules}`;

  const taskLine =
    kind === 'mcq_5'
      ? `Hãy tạo ĐÚNG 5 câu MCQ_SINGLE mới cho bài: ${header}.`
      : kind === 'tf_1'
        ? `Hãy tạo ĐÚNG 1 câu TRUE_FALSE_GROUP (4 ý a, b, c, d chuẩn HMU) mới cho bài: ${header}.`
        : kind === 'case_1'
          ? `Hãy tạo ĐÚNG 1 câu CLINICAL_CASE (bệnh án hoàn chỉnh + CHÍNH XÁC 4 câu hỏi con tuần tự Bước 1 → Bước 4) mới cho bài: ${header}.`
          : `Hãy tạo bộ đề chuẩn HMU gồm: 5 câu MCQ_SINGLE + 1 câu TRUE_FALSE_GROUP (4 ý a, b, c, d) + 1 câu CLINICAL_CASE (4 câu hỏi con tuần tự) cho bài: ${header}.`;

  return `${taskLine}

${rules}

BẮT BUỘC trả về DUY NHẤT 1 mảng JSON hợp lệ (không thêm chữ giải thích bên ngoài) theo đúng schema sau:
[
  {
    "lesson_stt": "${stt}",
    "type": "MCQ_SINGLE",
    "difficulty": "hard",
    "reference": "Giáo trình ĐH Y Hà Nội; Hướng dẫn Bộ Y tế / Guideline quốc tế phù hợp",
    "stem": "Tình huống lâm sàng ngắn + câu hỏi...",
    "payload": {
      "options": [
        { "key": "A", "text": "...", "distractor_analysis": "Sai/Đúng: phân tích cơ chế..." },
        { "key": "B", "text": "...", "distractor_analysis": "..." },
        { "key": "C", "text": "...", "distractor_analysis": "..." },
        { "key": "D", "text": "...", "distractor_analysis": "..." }
      ],
      "correct_key": "A",
      "explanation": "Phân tích 2 chiều: cơ chế đáp án đúng + bác bỏ các phương án nhiễu..."
    }
  },
  {
    "lesson_stt": "${stt}",
    "type": "TRUE_FALSE_GROUP",
    "difficulty": "hard",
    "reference": "Giáo trình ĐH Y Hà Nội; Phác đồ Bộ Y tế / Guideline quốc tế",
    "stem": "Đánh giá Đúng/Sai cho từng nhận định sau:",
    "payload": {
      "statements": [
        { "key": "a", "text": "...", "is_true": true, "explanation": "ĐÚNG. ..." },
        { "key": "b", "text": "...", "is_true": false, "explanation": "SAI. ..." },
        { "key": "c", "text": "...", "is_true": true, "explanation": "ĐÚNG. ..." },
        { "key": "d", "text": "...", "is_true": false, "explanation": "SAI. ..." }
      ],
      "summary_explanation": "Tổng kết bẫy đề..."
    }
  },
  {
    "lesson_stt": "${stt}",
    "type": "CLINICAL_CASE",
    "difficulty": "hard",
    "reference": "Giáo trình ĐH Y Hà Nội; Phác đồ BV tuyến cuối / Guideline quốc tế",
    "stem": "Ca lâm sàng: [Triệu chứng vào viện, không lộ chẩn đoán]",
    "payload": {
      "patient_summary": "Nam/Nữ, XX tuổi · Lý do vào viện...",
      "vignette_markdown": "Bệnh sử, tiền sử, khám thực thể...",
      "vitals": [{ "label": "Huyết áp", "value": "90/60 mmHg", "abnormal": true }],
      "labs": [{ "label": "Creatinin", "value": "150 µmol/L", "abnormal": true }],
      "imaging": "Mô tả CĐHA...",
      "sub_questions": [
        { "id": "sub-1", "order": 1, "stage_label": "Bước 1 · Tiếp cận hội chứng / Chẩn đoán sơ bộ", "stem": "...", "options": [{ "key": "A", "text": "...", "distractor_analysis": "..." }, { "key": "B", "text": "...", "distractor_analysis": "..." }, { "key": "C", "text": "...", "distractor_analysis": "..." }, { "key": "D", "text": "...", "distractor_analysis": "..." }], "correct_key": "A", "explanation": "...", "reference": "Nguồn Bước 1..." },
        { "id": "sub-2", "order": 2, "stage_label": "Bước 2 · Cận lâm sàng ưu tiên / Tiêu chuẩn vàng", "stem": "...", "options": [], "correct_key": "B", "explanation": "...", "reference": "Nguồn Bước 2..." },
        { "id": "sub-3", "order": 3, "stage_label": "Bước 3 · Chẩn đoán xác định / Phân giai đoạn / Biến chứng", "stem": "...", "options": [], "correct_key": "C", "explanation": "...", "reference": "Nguồn Bước 3..." },
        { "id": "sub-4", "order": 4, "stage_label": "Bước 4 · Xử trí cấp cứu / Phác đồ ưu tiên", "stem": "...", "options": [], "correct_key": "D", "explanation": "...", "reference": "Nguồn Bước 4..." }
      ]
    }
  }
]`;
}

function ImportCenterInner() {
  const searchParams = useSearchParams();
  const initialStt = searchParams.get('stt')?.padStart(3, '0') || '001';
  const initialTab =
    searchParams.get('tab') === 'batch'
      ? 'batch'
      : searchParams.get('tab') === 'json'
        ? 'json'
        : searchParams.get('tab') === 'backup'
          ? 'backup'
          : searchParams.get('tab') === 'reports'
            ? 'reports'
            : 'theory';

  const {
    lessons,
    questions,
    user,
    isAdmin,
    questionReports,
    applyReportFix,
    resolveQuestionReport,
    updateLessonTheory,
    upsertQuestions,
    exportFullBackup,
    restoreFullBackup,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'batch' | 'theory' | 'json' | 'backup' | 'reports'>(initialTab);
  const openReportCount = questionReports.filter((r) => r.status === 'open').length;

  // Tab 1: Theory import
  const [lessonSearch, setLessonSearch] = useState('');
  const [selectedStt, setSelectedStt] = useState(initialStt);
  const [theoryText, setTheoryText] = useState('');
  const [theoryPreview, setTheoryPreview] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Tab 2: Bulk JSON import
  const [defaultJsonStt, setDefaultJsonStt] = useState(initialStt);
  const [rawJson, setRawJson] = useState('');
  const [savingJson, setSavingJson] = useState(false);

  // Tab 3: Restore backup
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const filteredLessons = useMemo(() => {
    const q = normalizeVietnamese(lessonSearch);
    if (!q) return lessons;
    return lessons.filter((l) =>
      normalizeVietnamese(`${l.stt} ${l.lesson_code} ${l.title}`).includes(q)
    );
  }, [lessons, lessonSearch]);

  const currentLesson = useMemo(
    () => lessons.find((l) => l.stt === selectedStt),
    [lessons, selectedStt]
  );

  const validation = useMemo(
    () => (rawJson.trim() ? validateBulkQuestionsJson(rawJson, defaultJsonStt) : null),
    [rawJson, defaultJsonStt]
  );

  const handleUploadMdFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setTheoryText(String(reader.result || ''));
      showToast(`Đã nạp nội dung từ file ${file.name}`, 'info');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleUploadTheoryImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadMedicalImage(file, user?.id);
      setTheoryText((prev) => `${prev}\n\n![${file.name.replace(/\.[^.]+$/, '')}](${url})\n`);
      showToast('Đã tải ảnh và chèn link Markdown!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải ảnh.', 'error');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSaveTheoryImport = async () => {
    if (!selectedStt || !theoryText.trim()) return;
    await updateLessonTheory(selectedStt, theoryText);
    showToast(`Đã lưu lý thuyết cho bài STT ${selectedStt} lên hệ thống!`, 'success');
  };

  const handleSaveBulkJson = async () => {
    if (!validation || !validation.valid) return;
    setSavingJson(true);
    try {
      await upsertQuestions(validation.questions);
      showToast(`Đã lưu thành công ${validation.questions.length} mục câu hỏi lên Cloud!`, 'success');
      setRawJson('');
    } finally {
      setSavingJson(false);
    }
  };

  const handleDownloadBackup = () => {
    const backup = exportFullBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hmu-residency-prep-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file JSON sao lưu toàn bộ bài học & ngân hàng câu hỏi.', 'success');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FullBackupPayload;
      if (!Array.isArray(parsed.lessons)) {
        throw new Error('File không đúng định dạng backup của HMU Residency Prep (thiếu trường lessons).');
      }
      await restoreFullBackup(parsed);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Lỗi đọc file backup JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {!isAdmin && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 p-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          <span className="inline-flex items-center gap-2 font-medium">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            Bạn đang xem ở chế độ Học viên. Trang Import Center này chỉ hiển thị cho tài khoản Admin (Chủ app).
          </span>
          <Link href="/settings" className="underline font-bold">
            Chuyển lại Admin →
          </Link>
        </div>
      )}

      {/* Header */}
      <div>
        <p className="text-xs font-mono font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-1">
          Admin &amp; Data Pipeline · AI Batch Streaming + Import thủ công
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Quản lý &amp; Nhập dữ liệu (Import Center)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Biên soạn hàng loạt 321 bài bằng AI v3.0, nạp nhanh bài lý thuyết Markdown, câu hỏi JSON và sao lưu dữ liệu.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'batch' as const, label: 'AI Soạn hàng loạt (321 bài)', icon: Sparkles },
          { id: 'theory' as const, label: 'Import Lý thuyết', icon: FileText },
          { id: 'json' as const, label: 'Bulk JSON Import', icon: FileCode2 },
          { id: 'backup' as const, label: 'Backup & Restore', icon: Database },
          {
            id: 'reports' as const,
            label: `Báo lỗi học viên (${openReportCount})`,
            icon: Flag,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              id={`tab-import-${item.id}`}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer',
                active
                  ? 'bg-teal-700 dark:bg-teal-600 text-white shadow-2xs'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              )}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 0: AI BATCH LECTURE GENERATOR */}
      {tab === 'batch' && <BatchLectureGenerator />}

      {/* TAB 1: THEORY IMPORT */}
      {tab === 'theory' && (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-5 items-start">
          {/* Lesson Selector */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              1. Chọn bài học đích (STT / Mxx.yy)
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={lessonSearch}
                onChange={(e) => setLessonSearch(e.target.value)}
                placeholder="Tìm STT, Mxx.yy, tên bài..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/35"
              />
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
              {filteredLessons.slice(0, 80).map((l) => (
                <button
                  key={l.stt}
                  type="button"
                  onClick={() => {
                    setSelectedStt(l.stt);
                    setTheoryText(l.theory_markdown || '');
                  }}
                  className={cn(
                    'w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer flex items-start gap-2',
                    selectedStt === l.stt
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 font-semibold'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                  )}
                >
                  <span className="font-mono font-bold shrink-0">{l.stt}</span>
                  <span className="font-mono text-[11px] text-teal-700 dark:text-teal-400 shrink-0">
                    {l.lesson_code}
                  </span>
                  <span className="truncate">{l.title}</span>
                </button>
              ))}
            </div>
            {filteredLessons.length > 80 && (
              <p className="text-[11px] text-slate-400">
                Gõ STT hoặc mã bài để lọc nhanh trong 321 bài.
              </p>
            )}
          </div>

          {/* Markdown Input & Preview */}
          <div className="min-w-0 max-w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-mono text-teal-700 dark:text-teal-400 font-semibold">
                  Đang chọn: STT {currentLesson?.stt} · {currentLesson?.lesson_code}
                </div>
                <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  {currentLesson?.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(buildTheoryExternalPrompt(currentLesson));
                    showToast(
                      `Đã copy Prompt Mẫu A (Lý thuyết chuẩn trích dẫn) cho bài ${currentLesson?.stt || selectedStt}!`,
                      'success'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 hover:bg-teal-100/70 text-xs font-semibold cursor-pointer"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  Copy Prompt Mẫu A
                </button>

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Tải file .md / .txt
                  <input type="file" accept=".md,.txt,text/markdown,text/plain" className="hidden" onChange={handleUploadMdFile} />
                </label>

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {uploadingImg ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  )}
                  Chèn ảnh sơ đồ
                  <input type="file" accept="image/*" className="hidden" onChange={handleUploadTheoryImage} />
                </label>

                <button
                  type="button"
                  onClick={() => setTheoryPreview((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {theoryPreview ? 'Quay lại soạn thảo' : 'Xem trước Markdown'}
                </button>
              </div>
            </div>

            {theoryPreview ? (
              <div className="min-w-0 max-w-full overflow-x-hidden min-h-[340px] rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 bg-slate-50/40 dark:bg-slate-950/40">
                <MarkdownViewer content={theoryText || '*Chưa có nội dung để xem trước*'} showToc={false} />
              </div>
            ) : (
              <textarea
                rows={16}
                value={theoryText}
                onChange={(e) => setTheoryText(e.target.value)}
                placeholder="Dán trực tiếp nội dung lý thuyết Markdown (từ ChatGPT, Gemini, Notion...) hoặc bấm 'Tải file .md / .txt' ở trên..."
                className="w-full font-mono text-xs sm:text-sm leading-relaxed rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/35"
              />
            )}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={!theoryText.trim()}
                onClick={handleSaveTheoryImport}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                <CloudUpload className="w-4 h-4" />
                Lưu lý thuyết vào bài {selectedStt}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BULK JSON IMPORT */}
      {tab === 'json' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="default-stt-select" className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Bài mặc định (nếu JSON không ghi `lesson_stt`):
                </label>
                <select
                  id="default-stt-select"
                  value={defaultJsonStt}
                  onChange={(e) => setDefaultJsonStt(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                >
                  {lessons.map((l) => (
                    <option key={l.stt} value={l.stt}>
                      {l.stt} · {l.lesson_code} · {l.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { kind: 'mau_b' as const, label: 'Copy Prompt Mẫu B (JSON)' },
                    { kind: 'mcq_5' as const, label: 'Prompt 5 MCQ' },
                    { kind: 'tf_1' as const, label: 'Prompt Đúng/Sai' },
                    { kind: 'case_1' as const, label: 'Prompt Case 4 câu' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.kind}
                    type="button"
                    onClick={() => {
                      const target = lessons.find((l) => l.stt === defaultJsonStt);
                      navigator.clipboard.writeText(buildHmuExternalPrompt(target, p.kind));
                      showToast(
                        `Đã copy ${p.label} cho bài ${target?.stt || defaultJsonStt} (kèm quy tắc trích dẫn 3 tầng)!`,
                        'success'
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 hover:bg-teal-100/70 dark:hover:bg-teal-900/50 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    {p.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setRawJson(SAMPLE_BULK_JSON)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  JSON mẫu
                </button>
              </div>
            </div>

            <textarea
              rows={14}
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              placeholder='Dán mảng JSON chuẩn hoặc JSON theo Mẫu B ({ lesson_code, mcq_single, true_false_group, clinical_cases }) tại đây...'
              className="w-full font-mono text-xs leading-relaxed rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/35"
            />

            {/* JSON Validator Output */}
            {validation && (
              <div className="space-y-3">
                {validation.errors.length > 0 ? (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                      <AlertCircle className="w-4 h-4" />
                      Phát hiện {validation.errors.length} lỗi cần sửa trước khi lưu:
                    </div>
                    <ul className="list-disc pl-5 text-xs text-rose-800 dark:text-rose-200 space-y-1">
                      {validation.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      JSON hợp lệ! Đã phân tích thành công {validation.questions.length} mục câu hỏi sẵn sàng lưu lên Cloud.
                    </div>
                    <button
                      type="button"
                      disabled={savingJson}
                      onClick={handleSaveBulkJson}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer shadow-xs"
                    >
                      {savingJson ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CloudUpload className="w-4 h-4" />
                      )}
                      Lưu lên Cloud ({validation.questions.length})
                    </button>
                  </div>
                )}

                {/* Preview Parsed Questions */}
                {validation.questions.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Xem trước dữ liệu ({validation.questions.length} mục)
                    </h3>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      {validation.questions.map((q, idx) => (
                        <div key={q.id} className="p-3.5 bg-slate-50/50 dark:bg-slate-800/30 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                            <span className="font-bold text-slate-900 dark:text-slate-100">#{idx + 1}</span>
                            <span className="px-2 py-0.5 rounded bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-semibold">
                              STT {q.lesson_stt}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                              {q.type}
                            </span>
                            {q.type === 'MCQ_SINGLE' && (
                              <span className="text-emerald-700 dark:text-emerald-400">
                                Đáp án: {q.payload.correct_key}
                              </span>
                            )}
                            {q.type === 'CLINICAL_CASE' && (
                              <span className="text-teal-700 dark:text-teal-400">
                                {q.payload.sub_questions.length} câu hỏi con
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 line-clamp-2">
                            {q.stem}
                          </p>
                          {(q.reference || q.source_citation) && (
                            <p className="text-[11px] text-sky-700 dark:text-sky-300 bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-800/60 rounded-lg px-2.5 py-1 inline-block">
                              Nguồn tham khảo: {q.reference || q.source_citation}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EXPORT / BACKUP & RESTORE */}
      {tab === 'backup' && (
        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950 flex items-center justify-center text-teal-700 dark:text-teal-400">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Xuất toàn bộ dữ liệu dự phòng (JSON)
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Tải xuống bản sao lưu gồm toàn bộ <strong>321 bài học</strong> (lý thuyết, ghi chú cá nhân, trạng thái),{' '}
                <strong>{questions.length} mục câu hỏi</strong>, lịch sử thi thử và tiến độ SM-2.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Tải file Backup JSON
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950 flex items-center justify-center text-amber-700 dark:text-amber-400">
              <FileUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Khôi phục từ file Backup JSON
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Khôi phục toàn bộ nội dung bài học, ngân hàng câu hỏi và tiến độ từ file backup trước đó (tự động đồng bộ lên Cloud nếu đang đăng nhập).
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold cursor-pointer">
              <Upload className="w-4 h-4" />
              Chọn file .json để khôi phục
              <input type="file" accept=".json,application/json" className="hidden" onChange={handleRestoreFile} />
            </label>
            {restoreError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{restoreError}</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: STUDENT QUESTION REPORTS INBOX */}
      {tab === 'reports' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Hộp thư Phản biện &amp; Báo lỗi Câu hỏi từ Học viên
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mọi phản biện, thẩm định AI và đề xuất sửa câu hỏi được gom tập trung tại đây (đồng bộ trực tiếp với trang Admin Dashboard).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                {openReportCount} chưa xử lý · {questionReports.length} tổng
              </span>
              <Link
                href="/admin"
                className="px-3 py-1 rounded-lg bg-[#0f3d82] text-white text-xs font-semibold hover:bg-[#0b2f66]"
              >
                Mở Trung tâm Admin
              </Link>
            </div>
          </div>

          {questionReports.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <Flag className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Chưa có phản biện hoặc báo lỗi nào từ học viên
              </p>
              <p className="text-xs">
                Học viên có thể bấm nút Phản biện AI ở góc mỗi câu hỏi hoặc ngay trong khung AI Tutor.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              {questionReports.map((rep) => {
                const lessonMeta = lessons.find((l) => l.stt === rep.lesson_stt);
                return (
                  <div
                    key={rep.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-white dark:bg-slate-900"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md font-semibold',
                            rep.applied_fix
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              : rep.status === 'open'
                                ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                                : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          )}
                        >
                          {rep.applied_fix
                            ? '✓ Đã tự sửa'
                            : rep.status === 'open'
                              ? 'Chưa xử lý'
                              : 'Đã xử lý'}
                        </span>
                        {rep.ai_verdict && (
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-md text-[11px] font-bold',
                              rep.ai_verdict === 'user_correct'
                                ? 'bg-emerald-600 text-white'
                                : rep.ai_verdict === 'needs_clarification'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-sky-600 text-white'
                            )}
                          >
                            {rep.ai_verdict === 'user_correct'
                              ? 'AI: Phản biện ĐÚNG'
                              : rep.ai_verdict === 'needs_clarification'
                                ? 'AI: Cần làm rõ'
                                : 'AI: Đề gốc đúng'}
                          </span>
                        )}
                        <Link
                          href={`/lessons/${rep.lesson_stt}`}
                          className="font-mono font-bold text-[#0f3d82] dark:text-[#93c5fd] hover:underline"
                        >
                          STT {rep.lesson_stt} {lessonMeta ? `· ${lessonMeta.lesson_code} · ${lessonMeta.title}` : ''}
                        </Link>
                      </div>
                      <p className="text-sm text-slate-800 dark:text-slate-200">{rep.reason}</p>
                      {rep.changes_summary && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-lg px-2.5 py-1.5 border border-emerald-200/70 dark:border-emerald-800/60">
                          <strong>Đề xuất sửa của AI:</strong> {rep.changes_summary}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-400">
                        {rep.reporter_email || 'local-user'} · Gửi lúc {new Date(rep.created_at).toLocaleString('vi-VN')}
                      </p>
                    </div>

                    <div className="flex flex-wrap sm:flex-col items-stretch gap-1.5 shrink-0">
                      {rep.proposed_question && !rep.applied_fix && (
                        <button
                          type="button"
                          onClick={() => applyReportFix(rep.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Duyệt &amp; Tự sửa câu
                        </button>
                      )}
                      {rep.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => resolveQuestionReport(rep.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          Đánh dấu xong
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ImportPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Đang tải Import Center...</div>}>
      <ImportCenterInner />
    </Suspense>
  );
}
