# HMU Residency Prep — Project Context

Nền tảng ôn thi Bác sĩ Nội trú Đại học Y Hà Nội & 128 CCHN Quốc gia (321 bài học tích hợp, Lâm sàng & Dược thư, Trắc nghiệm/Case lâm sàng, Anki FSRS, AI Tutor, PWA & đồng bộ Cloud Realtime).

## 1. Tech Stack
- **Core**: Next.js `16.5.2` (App Router), React `19.3.1`, TypeScript `5`.
- **Styling & UI**: Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), `lucide-react`, `clsx`, `tailwind-merge`, `recharts`.
- **Backend & Cloud Sync**: Supabase (`@supabase/supabase-js` `^2.120.1`) — Auth, Realtime Sync, RLS, giới hạn tối đa 2 thiết bị/tài khoản, Offline-first fallback (`localStorage`).
- **AI & Y văn**: Route Handlers kết nối Gemini (`src/lib/geminiModels.ts` cho Tab 2/3, Lâm sàng & AI Tutor), tra cứu PubMed, OpenFDA/Dược thư & Bedside Workup.
- **Nội dung học thuật & PWA**: `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, `katex`, `mermaid`, Service Worker (`public/sw.js`, `public/manifest.json`).

## 2. Design System Hiện Tại (`HMU Heritage`)
### Bảng màu (Nền sáng/kem y khoa · Navy HMU · Đỏ đô · Dark Mode)
- **Nền sáng & Preset giấy ấm**: Canvas `--bg-canvas: #F7F9FC`, Surface `--bg-surface: #FFFFFF`, Subtle `--bg-subtle: #F1F5FA`, Border `#E2E8F0`, Text `#0C1829` / `#475569`; hỗ trợ preset nền giấy ấm `warm-paper` (`#EEF4FC` → `#F7FAFF` → `#FDF4F4`).
- **Xanh Navy Y Hà Nội (Primary)**: `--hmu-blue: #0F3D82`, Deep `--hmu-blue-deep: #0B2F66`, Soft `#EEF4FF` (toàn bộ thang `--color-teal-*` được ánh xạ sang HMU Royal Navy).
- **Đỏ đô / Đỏ son HMU (Accent & Alert)**: `--hmu-red: #B91C1C`, Deep `--hmu-red-deep: #991B1B`, Soft `#FEF2F2`; thanh nhấn thương hiệu `.hmu-heritage-bar` chuyển sắc Navy → Đỏ đô.
- **Dark Mode (`.dark`)**: Canvas `#09101F`, Surface `#10192D`, Subtle `#16223B`, Border `#1F2F4D`, Text `#F1F5F9` / `#94A3B8`, Primary `#60A5FA` (`#3B82F6`), Alert `#F87171` (`#EF4444`).
- **Micro-interaction & Điều hướng**: Hiệu ứng lún nút chuẩn iOS Safari (`:active` + `[data-ios-pressed="true"]` trong `globals.css` & `AppShell.tsx`); cụm cuộn nhanh mảnh `↑ Đầu trang` / `↓ Cuối trang` căn giữa đáy, tự ẩn khi focus ô nhập liệu và không che nút gạch loại trừ MCQ hay nút `90p` Phòng Thi.

### 3 Tầng Typography (`next/font/google`)
1. **Serif (`--font-serif` / `.font-editorial`)**: `Newsreader` — tiêu đề biên tập học thuật, trích dẫn y văn.
2. **Sans & Reading (`--font-sans` / `--font-reading`)**: `Be Vietnam Pro` cho giao diện/tiêu đề kết hợp `Inter` cho `.medical-prose` (đọc dài `74ch`, line-height `1.78–1.9`, 4 mức cỡ chữ `sm/md/lg/xl`).
3. **Mono (`--font-mono`)**: `JetBrains Mono` (`tabular-nums`) — chỉ số cận lâm sàng, liều thuốc, đồng hồ phòng thi, badge số thẻ Anki.

### Mobile Bottom Bar — 5 Mục Chính (`AppShell.tsx`)
1. **Học** (`/`) — Danh mục & đọc 321 bài học (`BookOpen`).
2. **Lâm sàng** (`/clinical`) — Bedside Workup, Thang điểm, Pha thuốc & PubMed Radar (`Stethoscope`).
3. **Anki** (`/review`) — Ôn tập lặp lại ngắt quãng FSRS + badge đỏ đô số thẻ đến hạn (`RotateCcw`).
4. **Thi thử** (`/exam`) — Phòng thi bấm giờ & trộn đề đa chuyên khoa (`Timer`).
5. **Tiến độ** (`/dashboard`) — Kế hoạch ôn tập, thống kê & bảng xếp hạng (`BarChart3`).
*(Tự động ẩn khi cuộn xuống đọc bài tại `/lessons/[stt]`; mục `/settings` truy cập từ Header/Sidebar).*

## 3. Đường Dẫn Các File Chính
- **Layout & Theme**:
  - `src/app/layout.tsx` — Khai báo font 3 tầng, metadata PWA, `AppProvider` & `AppShell`.
  - `src/app/globals.css` — Token màu Light/Dark, `.hmu-surface`, `.medical-prose`, hiệu ứng lún nút iOS, Cloze/Highlight.
  - `src/components/AppShell.tsx` — Header, Sidebar desktop, Bottom Bar 5 mục, cụm `↑ Đầu trang / ↓ Cuối trang`, Sync status, Modals.
  - `src/context/AppContext.tsx` — State trung tâm, công thức năng lượng tiến độ 4×25% (`lessonProgressByStt`), ẩn câu dễ đồng bộ Cloud (`hidden_question_ids`), Supabase Realtime, Auth, Theme, Zen Mode.
- **Routes giao diện (`src/app/`)**:
  - `page.tsx` (Danh mục 321 bài học + thanh năng lượng tiến độ `5px` 0–100% 5 mức màu kèm `%` Mono dưới badge `LT | X câu`), `lessons/[stt]/page.tsx` (Tab 1 đọc & nhập/sửa Markdown nguyên bản 100% + bôi đen Che Cloze/Tô vàng; Tab 2 MCQ/Đ-S header 1 hàng tối giản + `Ẩn câu dễ` & gạt `Đã ẩn (X)`; Tab 3 Case LS vuốt ngang mượt).
  - `clinical/page.tsx` (Bộ công cụ lâm sàng), `review/page.tsx` (Anki FSRS), `exam/page.tsx` (Phòng thi).
  - `dashboard/page.tsx` (Tiến độ), `import/page.tsx` (Nhập học liệu), `settings/page.tsx` (Cloud Sync, Gemini API Key & Model Tab 2/3/Lâm sàng/Tutor, 2 thiết bị, Cá nhân hóa), `pricing/page.tsx`, `admin/page.tsx`, `legal/page.tsx`.
- **API Routes (`src/app/api/`)**:
  - `ai/` (`generate/`, `generate/stream/`, `generate-visual/`, `review-question/`, `tutor/`).
  - `clinical/` (`workup/`, `drug/`, `pubmed/`), `sources/` (`medical-images/`, `youtube/`), `payment/webhook/`, `version/`.
- **Dữ liệu & Thư viện lõi**:
  - `src/data/` — `seed_lessons.ts`, `curriculum_meta.ts`, `exam_curricula.ts`, `benchmark_lectures.ts`, `lab_values.ts`, `clinicalCalculators.ts`, `clinicalWorkupTemplates.ts`, `offlineDrugDb.ts`, `offlineDrugInteractions.ts`.
  - `src/lib/` — `supabase.ts`, `spacedRepetition.ts`, `geminiModels.ts`, `lectureValidator.ts`, `apiSecurity.ts`, `saasConfig.ts`, `coreCatalog.ts`.
  - `src/types/index.ts` — Định nghĩa TypeScript toàn dự án.
  - `supabase/` — `schema.sql`, `schema_saas_upgrade.sql`, `schema_security_hardening.sql`.

## Cập nhật gần nhất (Tab 2 batching, Model động, Lý thuyết đa trang)
- **Model Gemini**: bỏ list cứng `gemini-2.5-*`; mặc định `gemini-3.8-flash` (`src/lib/geminiModels.ts`). Cài đặt có nút "Tải danh sách model từ Gemini API" (`/api/ai/models`, dùng key đã lưu) + ô nhập model tùy chỉnh + công tắc Google Search Grounding (chỉ chạy khi model hỗ trợ, tự fallback nếu lỗi).
- **Tab 2**: bỏ nút gói mặc định 5-1-1; `+ Thêm MCQ`/`+ Thêm Đ/S` tối đa 50 câu/lần, client tự chia đợt 10–15 câu tuần tự, lưu từng đợt, gửi kèm tóm tắt câu đã có + câu vừa sinh để chống trùng; thanh tiến độ `Đang tạo X/N`.
- **Prompt** (`api/ai/generate`): danh mục nguồn khóa cứng (cấm bịa nguồn/số trang), bám Lý thuyết `Bản chính` (hoặc trang đang chọn) và thống nhất ngưỡng/phác đồ.
- **Tab 1 đa trang**: thanh sub-tab `Bản chính` + `theory_docs` + `+ Thêm trang` (cho mọi người dùng); menu `...` có Sửa nội dung / Đổi tên / Xóa trang (Bản chính luôn còn). `theory_docs` đồng bộ Supabase (cloud thắng khi pull, xóa trang không sống lại).
- **Markdown**: KaTeX (`remark-math`+`rehype-katex`) và bảng bọc `overflow-x-auto` đã có sẵn trong `MarkdownViewer.tsx`; không đổi `package.json`.
- **Nút xóa từng câu test (Tab 2)**: thêm nút Xóa (icon thùng rác) cùng hàng với Bookmark / Ẩn / AI trên mọi thẻ MCQ & Đúng/Sai (`QuestionPracticeCard.tsx`), xác nhận ngắn, ghi tombstone `deleted_question_ids` (`questionId -> deletedAt`) trong `user_settings.study_plan._ui_profile` để đồng bộ xóa chéo thiết bị và không bị sống lại.
- **Tab Lý thuyết bình đẳng (Tab 1)**: gỡ khóa `Bản chính`; mọi tab đều thêm/sửa/đổi tên/xóa bình đẳng qua menu `...` (kể cả xóa hết về 0 tab, hiện trạng thái trống + nút `+ Thêm trang`). Merge & tombstone theo từng tab dùng `src/lib/theoryDocsSync.ts` (`__tab_tombstones__` trong `theory_docs`). AI tạo đề ưu tiên bám tab lý thuyết đang chọn (fallback tab đầu tiên có nội dung, trống vẫn tạo bình thường).
- **Giữ phiên đăng nhập & Đồng bộ thực chất**: bỏ tự động `signOut()` theo `active_session_id` trong Realtime; thêm `authLoading`, `startAutoRefresh`/`stopAutoRefresh` theo `visibilitychange`, không xóa session khi lỗi mạng; thêm hàng đợi ghi chưa đồng bộ (`flushPendingSync`) xả khi `pagehide`/`hidden` và tự đồng bộ khi `visible`/`focus`/`online`; merge theo `updated_at` + tombstone; hiển thị trạng thái đồng bộ trung thực (`Đã đồng bộ lúc HH:mm` / `Lỗi đồng bộ · Thử lại`).
- **Khóa bảo vệ dữ liệu & Safe SignOut**: hàng đợi ghi bền vững qua `localStorage` (`hmu_prep_pending_sync_v1`), Union Merge cộng dồn cho câu hỏi & bài `SEED_LESSONS` đã sửa cục bộ, tự tạo backup theo UID (`hmu_prep_backup_${uid}`); `signOut` mặc định giữ nguyên dữ liệu máy (chỉ xóa khi chọn đổi tài khoản + xác nhận cảnh báo kèm nút Xuất Backup JSON).
- **Chống trùng 3 tầng & Xóa hàng loạt (Bulk Delete Tab 2)**: `src/lib/questionDedup.ts` (phân vùng góc hỏi + `existing_blacklist` nén gọn + lọc code 4 ngưỡng cho MCQ/Đ-S + tối đa 2 lượt bù thiếu); `deleteQuestionsBatch(ids)` nguyên tử (1 lần cập nhật state/tombstone + xóa theo lô `.in('id', chunk)`), UI `Chọn nhiều` / `Chọn bản trùng` / thanh thao tác nổi trên iOS & modal xác nhận.
- **Cloud-First Write-Through & Chống cache cũ iOS**: mọi thao tác tạo/sửa/xóa câu hỏi & bài học khi đăng nhập đều kiểm tra JWT (`ensureFreshJwt`), ghi thẳng lên Supabase (không bị `auto_sync_enabled` chặn), chia lô 50 câu xác nhận `.select('id')`, đếm `cloudQuestionCount` chính xác từ Postgres, hiện banner lỗi đỏ kèm nút thử lại & tải Backup JSON (phân trang `.range()`); `next.config.ts` chặn cache `/sw.js` & `public/sw.js` nâng lên `v4`; Settings hiển thị `Cloud / Máy / Chờ đẩy / Cache cài đặt (localStorage) / Dữ liệu chính: IndexedDB / Build SHA` + nút dọn cache thừa; trang bài học có nhãn `Cloud OK / Đang lưu... / Chưa lưu Cloud`.
- **Thoát trần 5 MB iOS bằng IndexedDB (`src/lib/localCacheDb.ts`)**: chuyển toàn bộ dữ liệu nặng (`LESSONS`, `QUESTIONS`, `PROGRESS`, `EXAMS`, `ACTIVITY`) sang IndexedDB gốc (`hmu_prep_cache_v1`, timeout 3s, tự migrate 1 chiều từ `localStorage` an toàn), bỏ lưu `hmu_prep_core_catalog_v1` & `hmu_prep_backup_*` vào `localStorage`, và tự dọn key thừa khi `Chờ đẩy = 0`.
- AppShell tăng `padding-bottom` và cụm cuộn nhanh `↑ Đầu trang / ↓ Cuối trang` (`z-30`) tự ẩn khi bật chế độ `Chọn nhiều`.
