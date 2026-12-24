# HMU Residency Prep — Hệ thống Ôn thi Nội trú Y Hà Nội

Ứng dụng web (PWA) ôn thi Bác sĩ Nội trú Đại học Y Hà Nội chạy mượt trên iPhone, iPad, Windows và Mac, hỗ trợ Dark Mode, cài đặt ra màn hình chính, đồng bộ thời gian thực qua Supabase và tích hợp AI Tutor (Gemini API).

## Tính năng nổi bật
- **Danh mục 321 bài học gốc (STT `001` → `321`)**: Giữ nguyên `STT`, `Mã bài (Mxx.yy)`, `Mã Block`, `Tên bài`; tìm kiếm tức thì không dấu và lọc theo trạng thái học tập.
- **Chi tiết 3 Tab mỗi bài**:
  1. *Lý thuyết & Sơ đồ*: Render Markdown y khoa, mục lục tự động (TOC), callout ghi nhớ, bảng so sánh, ảnh sơ đồ phóng to (Lightbox), trình chỉnh sửa / dán bài từ ChatGPT + tải ảnh lên Supabase Storage, nút AI Tự soạn lý thuyết, và ghi chú cá nhân tự lưu lên Cloud.
  2. *Trắc nghiệm (MCQ & Đúng/Sai)*: Hỗ trợ song song `MCQ_SINGLE` (4 lựa chọn A–D) và `TRUE_FALSE_GROUP` (4 mệnh đề a–d chuẩn Y Hà Nội), giải thích phân tích từng phương án nhiễu, Bookmark và nút **Hỏi AI câu này**.
  3. *Case Lâm Sàng*: Chia 2 cột trên máy tính (khung bệnh án ghim gọn trên điện thoại) + chùm 3–5 câu hỏi liên hoàn.
- **Import Center (0 Token App)**: Nhập lý thuyết `.md`/`.txt`, Bulk JSON Import kèm JSON Validator + xem trước + Copy Prompt mẫu cho ChatGPT/Gemini, Export/Restore Backup JSON toàn hệ thống.
- **3 Chế độ luyện thi thông minh**: Phòng Thi Thử bấm giờ, Sổ Tay Câu Sai & Lặp lại ngắt quãng (SM-2 / Leitner Box: 1 → 3 → 7 ngày, đúng 3 lần liên tiếp mới gỡ), và Dashboard Thống Kê (Recharts) + Đếm ngược ngày thi.

## Khởi chạy cục bộ
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Kích hoạt Đồng bộ Cloud Supabase (iPhone ↔ iPad ↔ Máy tính)
1. Tạo project miễn phí tại [supabase.com](https://supabase.com).
2. Vào **SQL Editor**, dán và chạy toàn bộ nội dung file [`supabase/schema.sql`](./supabase/schema.sql) (tạo 5 bảng, Row Level Security, Storage bucket `medical-images` và Realtime).
3. Trong Supabase **Authentication → Providers**, bật **Email** (và tùy chọn **Google OAuth**).
4. Sao chép `Project URL` và `anon public key` vào `.env.local` (hoặc cấu hình Environment Variables trên Vercel):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```
5. Khởi chạy lại app, vào trang **Cài đặt** để đăng nhập — toàn bộ 321 bài học và dữ liệu sẽ tự động khởi tạo và đồng bộ theo thời gian thực.
