'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Compass,
  HelpCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

interface GuideTopic {
  id: string;
  title: string;
  keywords: string[];
  category: string;
  steps: string[];
  actionLabel: string;
  route: string;
  targetId: string;
}

const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'sync-2-devices',
    title: 'Cách bật đồng bộ Realtime 24/7 giữa điện thoại & máy tính',
    keywords: ['đồng bộ', 'sync', '2 thiết bị', 'điện thoại', 'máy tính', 'iphone', 'cloud', 'realtime', 'email'],
    category: 'Đồng bộ Cloud',
    steps: [
      'Mở trang Tài khoản & Cài đặt và đăng nhập cùng 1 email Supabase trên cả 2 thiết bị.',
      'Kiểm tra nút gạt "Tự động đồng bộ Realtime 24/7" đang ở trạng thái BẬT (màu xanh ngọc).',
      'Khi bạn tick hoàn thành bài, lưu ghi chú hoặc làm trắc nghiệm trên iPhone, máy tính sẽ tự cập nhật ngay lập tức.',
    ],
    actionLabel: 'Đi tới mục Đồng bộ Cloud →',
    route: '/settings',
    targetId: 'guide-cloud-sync',
  },
  {
    id: 'notebooklm-sources',
    title: 'Cách nạp file PDF, ảnh slide, link YouTube để AI soạn bài chuẩn',
    keywords: ['pdf', 'docx', 'youtube', 'nguồn', 'notebooklm', 'soạn bài', 'file', 'ảnh', 'slide'],
    category: 'Soạn bài NotebookLM',
    steps: [
      'Mở bất kỳ bài học nào (ví dụ Bài 001 - Xương khớp chi trên) ở Tab 1 (Lý thuyết).',
      'Mở khung "Nguồn tài liệu chuẩn của bài (NotebookLM)" ngay phía trên nội dung bài học.',
      'Tải lên file PDF/DOCX/ảnh sơ đồ, dán link YouTube công khai hoặc dán văn bản → bấm "Soạn bài chuẩn từ nguồn đã nạp".',
    ],
    actionLabel: 'Đi tới Kho Nguồn Bài 001 →',
    route: '/lessons/001',
    targetId: 'guide-notebook-sources',
  },
  {
    id: 'custom-prompt',
    title: 'Cách chỉnh Prompt Toàn cục (Global) hoặc Prompt Riêng từng bài',
    keywords: ['prompt', 'toàn cục', 'global', 'riêng', 'tùy chỉnh', 'cấu trúc 7 mục'],
    category: 'AI & Prompt',
    steps: [
      'Prompt Toàn cục: Vào Cài đặt → khung "Prompt Toàn cục (Global Master Prompt)" để áp dụng mặc định cho cả 321 bài.',
      'Prompt Riêng từng bài: Mở bài học đó → bật "Dùng Prompt Riêng" và ghi yêu cầu trọng tâm (vd: chỉ định phẫu thuật, phân độ CT).',
    ],
    actionLabel: 'Đi tới Prompt Toàn cục →',
    route: '/settings',
    targetId: 'guide-global-prompt',
  },
  {
    id: 'zen-mode',
    title: 'Cách bật Chế độ Toàn màn hình (Zen Mode) & chuyển nhanh giữa 321 bài',
    keywords: ['toàn màn hình', 'zen', 'focus', 'thu gọn', 'chuyển bài', '321', 'phím tắt'],
    category: 'Trải nghiệm đọc',
    steps: [
      'Trong màn hình học bài, bấm nút "Toàn màn hình (F)" hoặc nhấn phím F trên bàn phím để ẩn mọi thanh điều hướng xung quanh.',
      'Nhấn phím Esc hoặc nút "Thoát toàn màn hình" ở góc màn hình để quay lại.',
      'Dùng thanh "Danh sách 321 bài" bên trái (hoặc nút Danh sách bài trên iPhone) để nhảy thẳng từ bài 100 sang bài 200.',
    ],
    actionLabel: 'Thử ngay tại Bài 001 →',
    route: '/lessons/001',
    targetId: 'guide-zen-toggle',
  },
  {
    id: 'review-flag-counters',
    title: 'Cách đếm số lần đọc lý thuyết & gắn cờ "Chưa chắc chắn"',
    keywords: ['đếm', 'số lần đọc', 'chưa chắc chắn', 'cờ', 'flag', 'tick', 'hoàn thành', 'checklist'],
    category: 'Theo dõi tiến độ',
    steps: [
      'Ngay đầu mỗi bài học có nút "+1 Lần đọc xong" giúp cộng dồn số lượt bạn đã ôn lại lý thuyết (1 lần, 2 lần, 3 lần...).',
      'Bấm nút cờ cam "Chưa chắc chắn" nếu bài đã học nhưng còn lơ mơ; sau đó lọc riêng mục "Chưa chắc chắn" ở trang chủ để cày lại.',
    ],
    actionLabel: 'Đi tới Thanh Thống kê Bài 001 →',
    route: '/lessons/001',
    targetId: 'guide-lesson-counters',
  },
  {
    id: 'study-plan',
    title: 'Cách lập Kế hoạch học tập hàng ngày theo ngày thi BSNT / CCHN',
    keywords: ['kế hoạch', 'lịch học', 'study plan', 'lộ trình', 'mục tiêu', 'ngày thi'],
    category: 'Kế hoạch học tập',
    steps: [
      'Vào trang Tiến độ & Kế hoạch (/dashboard) hoặc xem thẻ "Kế hoạch hôm nay" ngay trên trang chủ.',
      'Chọn lộ trình (BSNT HMU 2026 / 128 CCHN / 321 bài) và ngày thi mục tiêu; hệ thống tự tính số bài cần hoàn thành mỗi ngày.',
    ],
    actionLabel: 'Đi tới Kế hoạch học tập →',
    route: '/dashboard',
    targetId: 'guide-study-plan',
  },
  {
    id: 'mock-exam-mix',
    title: 'Cách trộn đề nhiều bài, đảo đáp án A/B/C/D & ôn chấm ngay',
    keywords: ['thi thử', 'trộn đề', 'đảo đáp án', 'tutor', 'ngẫu nhiên', 'làm lại câu sai'],
    category: 'Phòng Thi & Ôn Trộn',
    steps: [
      'Vào Phòng Thi Thử (/exam), chọn chế độ "Thi thử bấm giờ" hoặc "Ôn trộn chấm ngay (Tutor Mode)".',
      'Chọn phạm vi (BSNT 2026, 128 CCHN, 18 Module, Chọn từng bài hoặc Toàn bộ 321 bài) và bật sẵn "Đảo câu & đảo đáp án A/B/C/D".',
    ],
    actionLabel: 'Đi tới Phòng Thi & Ôn Trộn →',
    route: '/exam',
    targetId: 'mode-tutor',
  },
  {
    id: 'change-password-security',
    title: 'Cách đổi mật khẩu, quản lý 2 thiết bị & nâng cấp gói dịch vụ',
    keywords: ['mật khẩu', 'password', 'đổi mật khẩu', 'thiết bị', 'device', 'gói', 'nâng cấp', 'vietqr', 'plus', 'pro', 'ultra'],
    category: 'Tài khoản & Gói dịch vụ',
    steps: [
      'Vào Tài khoản & Cài đặt (/settings) để đổi mật khẩu Supabase, kiểm tra tối đa 2 thiết bị đăng nhập hoặc gỡ thiết bị cũ.',
      'Để nâng cấp gói PLUS / PRO / ULTRA tự động bằng VietQR, mở trang Bảng giá (/pricing).',
    ],
    actionLabel: 'Đi tới Tài khoản & Bảo mật →',
    route: '/settings',
    targetId: 'guide-security-devices',
  },
];

export function InteractiveGuideModal() {
  const router = useRouter();
  const { guideOpen, setGuideOpen, guideHighlight, triggerGuideHighlight, clearGuideHighlight } = useApp();
  const [query, setQuery] = useState('');

  // Apply pulsing `.guide-spotlight` class dynamically to target DOM element
  useEffect(() => {
    if (!guideHighlight) return;
    const applyHighlight = () => {
      const el =
        document.getElementById(guideHighlight.targetId) ||
        document.querySelector(`[data-guide-target="${guideHighlight.targetId}"]`);
      if (el) {
        el.classList.add('guide-spotlight');
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return el;
      }
      return null;
    };

    let highlightedEl = applyHighlight();
    const retryTimer = setTimeout(() => {
      if (!highlightedEl) highlightedEl = applyHighlight();
    }, 500);

    return () => {
      clearTimeout(retryTimer);
      if (highlightedEl) highlightedEl.classList.remove('guide-spotlight');
      const fallback =
        document.getElementById(guideHighlight.targetId) ||
        document.querySelector(`[data-guide-target="${guideHighlight.targetId}"]`);
      if (fallback) fallback.classList.remove('guide-spotlight');
    };
  }, [guideHighlight]);

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GUIDE_TOPICS;
    return GUIDE_TOPICS.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.keywords.some((kw) => kw.includes(q)) ||
        t.steps.some((s) => s.toLowerCase().includes(q))
    );
  }, [query]);

  const handleJumpTo = (topic: GuideTopic) => {
    setGuideOpen(false);
    router.push(topic.route);
    triggerGuideHighlight(topic.targetId, topic.title);
  };

  return (
    <>
      {/* Floating Spotlight Arrow Banner when a target is highlighted */}
      {guideHighlight && (
        <div className="fixed top-16 lg:top-4 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92vw] rounded-2xl border border-teal-500 bg-teal-900/95 text-white px-4 py-3 shadow-2xl flex items-center justify-between gap-3 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-full bg-teal-500/30 flex items-center justify-center shrink-0 animate-bounce">
              <Compass className="w-4 h-4 text-teal-200" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider text-teal-300 font-bold">
                Chỉ dẫn trực quan
              </div>
              <div className="text-xs font-semibold truncate">{guideHighlight.label}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={clearGuideHighlight}
            className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold shrink-0 cursor-pointer"
          >
            Đã hiểu
          </button>
        </div>
      )}

      {/* Interactive App Guide Modal */}
      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[86vh] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                    Trợ lý Hướng dẫn Sử dụng App Tương tác
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Hỏi bất kỳ thao tác nào — bấm nút để tự động cuộn và làm nổi bật đúng nút cần bấm
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="input-guide-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='Hỏi nhanh: "nạp file PDF", "đồng bộ 2 thiết bị", "đổi mật khẩu", "toàn màn hình"...'
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {filteredTopics.length === 0 ? (
                <div className="py-10 text-center space-y-2 text-sm text-slate-500">
                  <Sparkles className="w-6 h-6 mx-auto text-teal-600" />
                  <p>Chưa thấy mục khớp từ khóa &ldquo;{query}&rdquo;. Hãy thử tìm &ldquo;PDF&rdquo;, &ldquo;đồng bộ&rdquo;, &ldquo;mật khẩu&rdquo; hoặc &ldquo;toàn màn hình&rdquo;.</p>
                </div>
              ) : (
                filteredTopics.map((topic) => (
                  <div
                    key={topic.id}
                    className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2.5 hover:border-teal-300 dark:hover:border-teal-700 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300">
                        {topic.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleJumpTo(topic)}
                        className={cn(
                          'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer transition-colors'
                        )}
                      >
                        {topic.actionLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                      {topic.title}
                    </h3>
                    <ol className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
                      {topic.steps.map((st, idx) => (
                        <li key={idx}>{st}</li>
                      ))}
                    </ol>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
