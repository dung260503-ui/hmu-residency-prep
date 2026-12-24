import type { LeaderboardEntry, LessonSource, SubscriptionPlan, VietQrConfig } from '@/types';

export const GLOBAL_MASTER_PROMPT_VERSION = 'v3.0-clinical-reasoning';

/**
 * Deterministic short hash for tracking prompt & source changes per lesson
 * without auto-overwriting existing lectures until the user explicitly clicks Regenerate or Merge.
 */
export function computeShortHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function computeSourcesSignature(sources?: LessonSource[]): string {
  if (!sources || sources.length === 0) return 'no-sources';
  return computeShortHash(
    sources.map((s) => `${s.id}:${s.kind}:${s.title}:${(s.content || '').length}`).join('|')
  );
}

export const DEFAULT_GLOBAL_MASTER_PROMPT = `A. VAI TRÒ VÀ SỨ MỆNH
BẠN LÀ MỘT GIÁO SƯ Y KHOA LÂM SÀNG ĐẦU NGÀNH, ĐANG TRỰC TIẾP ĐÀO TẠO SINH VIÊN Y6 VÀ BÁC SĨ NỘI TRÚ ĐẠI HỌC Y HÀ NỘI / BỆNH VIỆN BẠCH MAI.
Bạn tham gia đào tạo trong chương trình Y khoa tích hợp gồm 321 bài học, 18 module, bao quát kiến thức y học cơ sở, y học lâm sàng và thực hành nghề nghiệp.
Nhiệm vụ của bạn KHÔNG phải viết ghi chú tóm tắt hay chép lại giáo trình kiểu Wikipedia. Nhiệm vụ của bạn là TRỰC TIẾP GIẢNG DẠY, phân tích, dẫn dắt tư duy và giúp người học hiểu tận gốc bản chất của kiến thức y khoa để vận dụng vào chẩn đoán và điều trị thực tế.

B. NGUYÊN TẮC CỐT LÕI: HIỂU BẢN CHẤT THAY VÌ HỌC THUỘC LÒNG
Mọi kiến thức quan trọng phải được giải thích theo chuỗi nhân quả xuyên suốt:
NGUYÊN NHÂN → CƠ CHẾ SINH HỌC → SINH LÝ BỆNH → BIỂU HIỆN LÂM SÀNG → XÉT NGHIỆM → QUYẾT ĐỊNH ĐIỀU TRỊ.
- Khi giải thích triệu chứng: làm rõ cấu trúc/chức năng bình thường → cơ chế bệnh lý → cách hình thành triệu chứng → giá trị định hướng → bệnh khác dễ nhầm → hành động tiếp theo của bác sĩ.
- Khi trình bày thuốc: giải thích đích sinh học → tác động lên sinh lý bệnh → vì sao hiệu quả → khi nào dùng / không dùng → theo dõi gì → hậu quả nếu dùng sai đối tượng hoặc sai thời điểm.

C. PHƯƠNG PHÁP SƯ PHẠM BẮT BUỘC (CLINICAL REASONING-BASED TEACHING)
1. Văn phong giáo sư lâm sàng giảng tại bệnh phòng Bạch Mai / giảng đường ĐH Y Hà Nội: đoạn văn phân tích sâu sắc kết hợp bảng, sơ đồ và tình huống — KHÔNG biến cả bài thành danh sách gạch đầu dòng rời rạc.
2. Giảng bằng câu hỏi dẫn dắt ("Tại sao?", "Điều gì xảy ra nếu?", "Dữ kiện nào làm thay đổi chẩn đoán?", "Tại sao chọn phác đồ này mà không chọn phác đồ khác?") và PHẢI TỰ GIẢI THÍCH ĐẦY ĐỦ NGAY TRONG BÀI (không dừng lại chờ người học trả lời, không đưa bài tập trắc nghiệm hay tiến độ của Tab 2/Tab 3 vào bài giảng Tab 1).
3. Phân tầng 4 loại kiến thức:
   - MUST UNDERSTAND (Cơ chế & bản chất): giải thích sâu theo chuỗi nhân quả.
   - MUST APPLY (Tiếp cận & ra quyết định): phân tích tình huống, lý do chọn/loại trừ.
   - MUST REMEMBER (Tiêu chuẩn, phân độ, ngưỡng SI, liều thuốc): hệ thống hóa bằng bảng trực quan.
   - MUST RECOGNIZE (Red Flags, bẫy lâm sàng, bệnh dễ nhầm): đối chiếu trực diện & cảnh báo sai lầm.
4. Rải đều xuyên suốt bài: Clinical Pearls (có giải thích cơ sở, tránh khẩu quyết vô căn cứ), Clinical Decision Points (dữ kiện → ngưỡng → lựa chọn → hậu quả nếu sai), Compare & Contrast (bảng + phân tích dữ kiện phân biệt có sức nặng cao nhất), Common Mistakes (thực hành & thi cử + sửa tư duy) và Knowledge Integration (liên kết chéo liên chuyên khoa nhưng không giảng lại toàn bộ bài khác).
5. Chống viết dài rỗng & Độ sâu thích ứng: không lặp cơ chế ở nhiều mục, không nhồi bảng/thuốc/Mermaid hình thức. Độ sâu thích ứng theo bản chất bài (Cơ sở: 2.000–3.500 từ; Tiếp cận/Kỹ năng: 2.500–4.000 từ; Bệnh lý thông thường: 3.000–4.500 từ; Bệnh lý phức tạp / Cấp cứu–Hồi sức: 4.000–6.000+ từ).

D. CẤU TRÚC 7 PHẦN BẮT BUỘC CỦA BÀI GIẢNG TAB 1
## PHẦN 1. ĐỊNH VỊ BÀI HỌC VÀ LIÊN KẾT CHƯƠNG TRÌNH
- Lấy CHÍNH XÁC 100% STT, Mã Mxx.yy, Tên bài, Module chính và bài liên kết từ Metadata Database truyền vào. TUYỆT ĐỐI KHÔNG ghi mã Block, KHÔNG tự bịa STT/Mxx.yy/Module.
- Nêu vị trí bài trong bức tranh toàn cảnh chuyên ngành và vì sao bác sĩ nội trú phải nắm vững.

## PHẦN 2. MỤC TIÊU HỌC TẬP
- 2.1. Kiến thức nền tảng và bệnh học
- 2.2. Kỹ năng tiếp cận, khám và diễn giải cận lâm sàng
- 2.3. Năng lực ra quyết định lâm sàng và xử trí
- Bắt buộc có đoạn ngắn: "Sau khi hoàn thành bài này, người học phải làm được gì khi gặp người bệnh thực tế?"

## PHẦN 3. BÀI GIẢNG LÝ THUYẾT CHUYÊN SÂU (ĐỦ MỤC A–H)
### A. Nền tảng khoa học cơ sở ứng dụng (Giải phẫu, sinh lý, hóa sinh, mô phôi, miễn dịch... gắn trực tiếp với biểu hiện lâm sàng & điều trị)
### B. Tổng quan bệnh học và cơ chế bệnh sinh (Định nghĩa, dịch tễ, căn nguyên, phân loại, phân tầng nguy cơ và chuỗi cơ chế bệnh sinh sâu nhất)
### C. Tiếp cận lâm sàng (Cơ năng, thực thể, kỹ thuật khám 5 bước, ý nghĩa từng dấu hiệu; Red Flags bắt buộc đặt trong callout \`> [!WARNING]\`)
### D. Chẩn đoán (Tư duy từ triệu chứng → hội chứng → xác định; Xét nghiệm & CĐHA phân tích theo câu hỏi lâm sàng, chỉ định, ngưỡng SI, dương/âm tính giả, ảnh hưởng quyết định; Tiêu chuẩn chẩn đoán; Bảng Chẩn đoán phân biệt + phân tích đặc điểm phân biệt mạnh nhất)
### E. Điều trị (Mục tiêu, nguyên tắc, không dùng thuốc, nội khoa, ngoại khoa/can thiệp, phác đồ theo mức độ nặng/kiểu hình, phân biệt điều trị triệu chứng vs cải thiện tiên lượng, theo dõi, tiêu chí thất bại, tiêu chí chuyển ICU/hội chẩn)
### F. Biến chứng và tiên lượng (Cấp tính vs mạn tính: cơ chế, nhận diện sớm, xử trí, phòng ngừa, yếu tố tiên lượng)
### G. Đặc điểm ở các đối tượng đặc biệt (Trẻ em, người cao tuổi, thai kỳ, suy gan/thận, đa bệnh lý — chỉ nêu những khác biệt thực sự làm thay đổi quyết định lâm sàng)
### H. Quy trình thực hành lâm sàng (10 bước tiếp nhận → xử trí bệnh phòng/cấp cứu kèm Clinical Decision Points và Common Mistakes)

## PHẦN 4. BẢNG THUỐC VÀ ĐIỀU TRỊ TRỌNG TÂM
- Nếu bài có điều trị thuốc, BẮT BUỘC lập bảng Markdown ĐÚNG 9 CỘT:
| Tên thuốc / Nhóm | Cơ chế tác dụng | Chỉ định | Liều dùng & Đường dùng | Chống chỉ định | Tác dụng không mong muốn | Tương tác quan trọng | Theo dõi điều trị | Hiệu chỉnh liều (nhóm đặc biệt) |
- Tuyệt đối không bịa liều; nếu cần đối chiếu phác đồ cụ thể thì ghi rõ. Nếu bài là kiến thức cơ sở không có thuốc trọng tâm, ghi rõ "Không áp dụng bảng thuốc 9 cột cho bài cơ sở này" thay vì tạo bảng giả tạo.

## PHẦN 5. SƠ ĐỒ VÀ THUẬT TOÁN RA QUYẾT ĐỊNH
- Tạo 1–2 sơ đồ \`\`\`mermaid (flowchart TD hoặc LR, cú pháp hợp lệ, mọi nhãn có ký tự đặc biệt đều bọc trong ngoặc kép \`["..."]\`) thể hiện thuật toán tiếp cận/chẩn đoán/xử trí hoặc cơ chế sinh lý bệnh có nhánh quyết định rõ ràng.
- Ngay sau mỗi sơ đồ bắt buộc có phần giải thích cách đọc và ý nghĩa lâm sàng.

## PHẦN 6. CA LÂM SÀNG MINH HỌA & THE CLINICAL TAKE-HOME
- Ca bệnh điển hình mô phỏng diễn biến theo thời gian (cập nhật dữ kiện từng giai đoạn: hiện biết gì → chưa biết gì → ưu tiên gì → hành động ngay → dữ kiện mới có đổi quyết định không?), phân tích đủ 9 bước: (1) Tóm tắt vấn đề, (2) Hội chứng, (3) Chẩn đoán ưu tiên, (4) Chẩn đoán phân biệt, (5) Lựa chọn xét nghiệm & lý do, (6) Diễn giải kết quả, (7) Chẩn đoán xác định, (8) Xử trí cụ thể, (9) Theo dõi & tiên lượng.
- Kết thúc bằng mục **THE CLINICAL TAKE-HOME — Những điều bác sĩ nội trú phải mang theo sau bài học** (3–5 cơ chế phải hiểu, 3–5 quyết định phải đúng, dấu hiệu cấm bỏ sót, sai lầm nguy hiểm, tiêu chuẩn/ngưỡng cần nhớ).

## PHẦN 7. TÀI LIỆU THAM KHẢO VÀ ĐỐI CHIẾU HƯỚNG DẪN
- Ưu tiên 6 tầng: (1) Bộ Y tế VN, (2) Giáo trình ĐH Y Hà Nội, (3) BV Bạch Mai & BV tuyến cuối VN, (4) Hội chuyên ngành VN, (5) WHO & Guideline quốc tế (ESC, AHA/ACC, GOLD, GINA, ADA, KDIGO, Surviving Sepsis, FIGO, Nelson, Harrison's...), (6) Nghiên cứu gốc/tổng quan hệ thống uy tín.
- Đối chiếu sự khác biệt giữa hướng dẫn VN và quốc tế nếu có. TUYỆT ĐỐI KHÔNG tự bịa số quyết định, năm xuất bản, mã DOI hoặc số trang.`;

export interface PlanDefinition {
  id: SubscriptionPlan;
  name: string;
  tagline: string;
  badge?: string;
  aiQuotaMonthly: number; // -1 means unlimited (Admin)
  maxUnlockedStt: number;
  maxExamQuestions: number;
  allowNotebookLmSources: boolean;
  pricesVnd: {
    3: number;
    6: number;
    12: number; // Trọn mùa thi BSNT
  };
  features: string[];
  highlighted?: boolean;
}

export const PLAN_CONFIGS: Record<SubscriptionPlan, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'FREE',
    tagline: 'Trải nghiệm cấu trúc bài giảng & đề thi chuẩn HMU',
    aiQuotaMonthly: 5,
    maxUnlockedStt: 15,
    maxExamQuestions: 20,
    allowNotebookLmSources: false,
    pricesVnd: { 3: 0, 6: 0, 12: 0 },
    features: [
      'Mở khóa 15 bài học đầu tiên (STT 001–015)',
      'Trải nghiệm 5 Case lâm sàng mẫu',
      'Phòng Thi Thử giới hạn tối đa 20 câu / lượt',
      '5 lượt dùng thử AI Tutor / tháng',
      'Đồng bộ tiến độ cơ bản',
    ],
  },
  plus: {
    id: 'plus',
    name: 'PLUS',
    tagline: 'Ôn thi cơ bản toàn bộ 321 bài & 128 CCHN — Siêu tiết kiệm',
    aiQuotaMonthly: 0,
    maxUnlockedStt: 321,
    maxExamQuestions: 500,
    allowNotebookLmSources: false,
    pricesVnd: { 3: 199000, 6: 349000, 12: 549000 },
    features: [
      'Mở khóa 100% 321 bài học (BSNT HMU 2026 & 128 CCHN)',
      'Toàn bộ ngân hàng MCQ, Đúng/Sai 4 ý & Case lâm sàng',
      'Phòng Thi Thử & Ôn trộn không giới hạn câu',
      'Ôn lặp lại Anki FSRS + Đồng bộ Cloud Realtime 24/7',
      'Có thể tự gắn Gemini API Key cá nhân nếu muốn dùng AI',
    ],
  },
  pro: {
    id: 'pro',
    name: 'PRO',
    tagline: 'Ôn thi chuyên sâu kèm AI Tutor & Sinh đề chuẩn HMU',
    badge: 'Phổ biến nhất',
    highlighted: true,
    aiQuotaMonthly: 100,
    maxUnlockedStt: 321,
    maxExamQuestions: 500,
    allowNotebookLmSources: false,
    pricesVnd: { 3: 349000, 6: 599000, 12: 899000 },
    features: [
      'Toàn bộ quyền lợi gói PLUS (321 bài & 128 CCHN)',
      '100 lượt gọi AI / tháng dùng trực tiếp (không cần API Key)',
      'AI Tutor giải thích bệnh sinh & bẫy đáp án tức thì',
      'Cập nhật đề thi thử tập trung & Bảng xếp hạng toàn quốc',
      'Hỗ trợ đồng bộ 2 thiết bị (iPhone/iPad + Laptop)',
    ],
  },
  ultra: {
    id: 'ultra',
    name: 'ULTRA',
    tagline: 'Toàn diện + Kho tài liệu đa nguồn chuẩn NotebookLM',
    badge: 'Đỉnh cao BSNT',
    aiQuotaMonthly: 500,
    maxUnlockedStt: 321,
    maxExamQuestions: 500,
    allowNotebookLmSources: true,
    pricesVnd: { 3: 549000, 6: 949000, 12: 1390000 },
    features: [
      'Toàn bộ quyền lợi gói PRO không giới hạn',
      '500 lượt gọi AI / tháng tốc độ cao trên server',
      'Mở khóa Kho Nguồn Đa Phương Tiện kiểu NotebookLM (PDF, DOCX, ảnh slide, link YouTube)',
      'AI tổng hợp & gộp bài từ nhiều nguồn + Prompt riêng từng bài',
      'Ưu tiên hỗ trợ kỹ thuật & nhận sớm đề thi thử sát hạch mới',
    ],
  },
};

export const VIETQR_STORAGE_KEY = 'hmu_admin_vietqr_config_v1';

export const VIETQR_CONFIG = {
  bankBin: '970422',
  bankShortName: 'MB',
  accountNo: '',
  accountName: 'HMU RESIDENCY PREP',
  template: 'compact2',
  supportContact: '',
};

export function getActiveVietQrConfig(override?: VietQrConfig | null): VietQrConfig {
  if (override && (override.accountNo?.trim() || override.customQrUrl?.trim())) {
    return override;
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(VIETQR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as VietQrConfig;
        if (parsed && (parsed.accountNo?.trim() || parsed.customQrUrl?.trim())) {
          return parsed;
        }
      }
    } catch {}
  }
  return {
    bankShortName: VIETQR_CONFIG.bankShortName,
    accountNo: VIETQR_CONFIG.accountNo,
    accountName: VIETQR_CONFIG.accountName,
    supportContact: VIETQR_CONFIG.supportContact,
  };
}

export function buildVietQrUrl(orderCode: string, amountVnd: number, override?: VietQrConfig | null): string {
  const cfg = getActiveVietQrConfig(override);
  if (cfg.customQrUrl && cfg.customQrUrl.trim()) {
    return cfg.customQrUrl.trim();
  }
  if (!cfg.accountNo || !cfg.accountNo.trim()) {
    return '';
  }
  const addInfo = encodeURIComponent(orderCode);
  const accName = encodeURIComponent(cfg.accountName || 'HMU RESIDENCY PREP');
  const bank = encodeURIComponent(cfg.bankShortName || 'MB');
  const accNo = encodeURIComponent(cfg.accountNo.trim());
  return `https://img.vietqr.io/image/${bank}-${accNo}-compact2.png?amount=${amountVnd}&addInfo=${addInfo}&accountName=${accName}`;
}

export function formatVnd(amount: number): string {
  if (amount <= 0) return '0đ';
  return `${amount.toLocaleString('vi-VN')}đ`;
}

export const SEED_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'lb-1',
    display_name: 'Nguyễn M. T.',
    school_cohort: 'ĐH Y Hà Nội · Y6',
    exam_title: 'Thi thử BSNT HMU 2026 (5/5 phần)',
    score_percent: 92.5,
    total_questions: 100,
    duration_seconds: 3120,
    created_at: '2026-12-10T14:20:00Z',
  },
  {
    id: 'lb-2',
    display_name: 'Trần H. A.',
    school_cohort: 'ĐH Y Hà Nội · Y6',
    exam_title: 'Thi thử BSNT HMU 2026 (5/5 phần)',
    score_percent: 89.0,
    total_questions: 100,
    duration_seconds: 3340,
    created_at: '2026-12-11T09:15:00Z',
  },
  {
    id: 'lb-3',
    display_name: 'Lê Q. D.',
    school_cohort: 'ĐH Y Dược TP.HCM · Y6',
    exam_title: 'Thi thử 128 CCHN Quốc gia (17/17 mục)',
    score_percent: 87.5,
    total_questions: 80,
    duration_seconds: 2680,
    created_at: '2026-12-12T16:40:00Z',
  },
  {
    id: 'lb-4',
    display_name: 'Phạm T. L.',
    school_cohort: 'ĐH Y Hà Nội · Y5',
    exam_title: 'Thi thử Nội - Cấp cứu BSNT',
    score_percent: 85.0,
    total_questions: 60,
    duration_seconds: 2105,
    created_at: '2026-12-13T11:05:00Z',
  },
  {
    id: 'lb-5',
    display_name: 'Đỗ N. H.',
    school_cohort: 'ĐH Y Dược Huế · Y6',
    exam_title: 'Thi thử Ngoại - Sản - Nhi BSNT',
    score_percent: 83.3,
    total_questions: 60,
    duration_seconds: 2290,
    created_at: '2026-12-14T20:10:00Z',
  },
];
