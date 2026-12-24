'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { BookOpenCheck, FileWarning, Scale, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

type LegalTab = 'terms' | 'copyright' | 'disclaimer';

function LegalInner() {
  const params = useSearchParams();
  const [tab, setTab] = useState<LegalTab>('terms');

  useEffect(() => {
    const q = params.get('tab');
    if (q === 'terms' || q === 'copyright' || q === 'disclaimer') {
      setTab(q);
    }
  }, [params]);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <p className="text-xs font-mono font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
          Minh bạch pháp lý &amp; Bản quyền Y khoa
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
          Điều khoản, Bản quyền &amp; Miễn trừ Trách nhiệm Y khoa
        </h1>
      </div>

      <div className="grid sm:grid-cols-3 gap-2">
        {[
          { id: 'terms' as LegalTab, label: 'Điều khoản & Chống chia sẻ', icon: ShieldCheck },
          { id: 'copyright' as LegalTab, label: 'Chính sách Bản quyền', icon: BookOpenCheck },
          { id: 'disclaimer' as LegalTab, label: 'Miễn trừ Trách nhiệm Y khoa', icon: FileWarning },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors',
                active
                  ? 'bg-teal-600 border-teal-600 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-teal-400'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {t.label}
            </button>
          );
        })}
      </div>

      <article className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs medical-prose max-w-none">
        {tab === 'terms' && (
          <>
            <h2>1. Điều khoản sử dụng &amp; Chính sách chống chia sẻ tài khoản</h2>
            <p>
              Khi đăng ký và sử dụng nền tảng <strong>HMU Residency Prep</strong>, người dùng cam kết tài khoản được cấp chỉ phục vụ mục đích ôn tập cá nhân của chính chủ tài khoản.
            </p>
            <ul>
              <li>
                <strong>Giới hạn tối đa 2 thiết bị cá nhân:</strong> Mỗi tài khoản được phép đăng nhập trên tối đa 02 thiết bị (ví dụ: 1 điện thoại/iPad và 1 máy tính cá nhân). Việc đổi thiết bị mới được giới hạn tối đa <strong>01 lần trong mỗi 30 ngày</strong>.
              </li>
              <li>
                <strong>Cơ chế đơn phiên đồng thời (Single-Session):</strong> Tại một thời điểm, hệ thống chỉ duy trì 01 phiên hoạt động trực tuyến. Nếu phát hiện đăng nhập đồng thời trên thiết bị thứ hai, phiên cũ sẽ tự động đăng xuất ngay lập tức.
              </li>
              <li>
                <strong>Nghiêm cấm sao chép, chụp màn hình hoặc phát tán:</strong> Toàn bộ nội dung bài giảng, câu hỏi và ca lâm sàng được gắn hình mờ định danh động (Dynamic Watermark chứa Email &amp; Mã tài khoản). Mọi hành vi tuồn tài liệu, bán lại hoặc chia sẻ tài khoản dùng chung nhóm sẽ bị khóa tài khoản vĩnh viễn mà không hoàn lại phí.
              </li>
              <li>
                <strong>Gói dịch vụ &amp; Quota AI:</strong> Các gói PLUS, PRO, ULTRA có thời hạn tương ứng theo chu kỳ đã thanh toán. Lượt gọi AI hàng tháng tự động làm mới vào đầu mỗi tháng dương lịch và không cộng dồn sang tháng sau.
              </li>
            </ul>
          </>
        )}

        {tab === 'copyright' && (
          <>
            <h2>2. Chính sách Bản quyền Nội dung Y khoa</h2>
            <p>
              <strong>HMU Residency Prep</strong> tôn trọng tuyệt đối quyền sở hữu trí tuệ của các tác giả, nhà xuất bản và các cơ quan chuyên môn y tế trong và ngoài nước.
            </p>
            <ul>
              <li>
                Các bài lý thuyết tóm tắt, bảng so sánh, câu hỏi trắc nghiệm tình huống và ca lâm sàng trên nền tảng được biên soạn theo hướng <strong>tổng hợp, hệ thống hóa kiến thức học thuật và ghi rõ nguồn trích dẫn</strong> (Giáo trình Đại học Y Hà Nội, Hướng dẫn chẩn đoán &amp; điều trị Bộ Y tế, WHO, ESC, ADA, GOLD, GINA, KDIGO, FIGO...) nhằm mục đích phục vụ học tập và ôn thi cá nhân.
              </li>
              <li>
                Nền tảng không sao chép nguyên văn sách giáo khoa có bản quyền và khuyến khích học viên đọc trực tiếp giáo trình chính thống của nhà trường song song với hệ thống câu hỏi luyện tập.
              </li>
              <li>
                Đối với các tài liệu PDF, slide, văn bản do người dùng tự tải lên kho nguồn riêng (tính năng NotebookLM), tài liệu chỉ lưu trữ riêng tư trong không gian tài khoản của chính người dùng đó (bảo vệ bởi Supabase Row Level Security) và người dùng tự chịu trách nhiệm về quyền sử dụng hợp pháp của tài liệu mình tải lên.
              </li>
            </ul>
          </>
        )}

        {tab === 'disclaimer' && (
          <>
            <h2>3. Miễn trừ Trách nhiệm Y khoa (Medical Disclaimer)</h2>
            <p>
              <strong>Cảnh báo quan trọng:</strong> Toàn bộ nội dung, bài tóm tắt, câu hỏi trắc nghiệm, ca lâm sàng giả lập và câu trả lời từ trợ lý AI Tutor trên <strong>HMU Residency Prep</strong> chỉ nhằm mục đích <strong>đào tạo, ôn thi học thuật và tham khảo kiến thức y khoa</strong> cho sinh viên y khoa và bác sĩ chuẩn bị kỳ thi Bác sĩ Nội trú / Chứng chỉ hành nghề.
            </p>
            <ul>
              <li>
                Ứng dụng <strong>KHÔNG</strong> phải là thiết bị y tế, không cung cấp tư vấn khám chữa bệnh và <strong>tuyệt đối không thay thế</strong> quyết định chuyên môn, chỉ định chẩn đoán, kê đơn hay phác đồ điều trị trực tiếp của bác sĩ điều trị trên người bệnh thực tế.
              </li>
              <li>
                Phác đồ điều trị, liều lượng thuốc và hướng dẫn chuyên môn có thể thay đổi theo cập nhật mới nhất của Bộ Y tế Việt Nam và các hiệp hội y khoa quốc tế. Người học cần luôn kiểm tra đối chiếu với văn bản hướng dẫn hiện hành trước khi áp dụng trong thực hành lâm sàng.
              </li>
              <li>
                Nhóm phát triển không chịu trách nhiệm pháp lý đối với bất kỳ tổn hại trực tiếp hoặc gián tiếp nào phát sinh từ việc sử dụng thông tin trên ứng dụng cho mục đích tự chẩn đoán hoặc điều trị y tế thực tế.
              </li>
            </ul>
          </>
        )}

        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500">
          <Scale className="w-4 h-4 text-teal-600" />
          Cập nhật lần cuối: Tháng 12/2026 · HMU Residency Prep Commercial Compliance
        </div>
      </article>
    </div>
  );
}

export default function LegalPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Đang tải...</div>}>
      <LegalInner />
    </Suspense>
  );
}
