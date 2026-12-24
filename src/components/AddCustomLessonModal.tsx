'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookPlus, Sparkles, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MODULES_18 } from '@/data/curriculum_meta';

interface AddCustomLessonModalProps {
  open: boolean;
  onClose: () => void;
}

export function AddCustomLessonModal({ open, onClose }: AddCustomLessonModalProps) {
  const router = useRouter();
  const { addCustomLesson } = useApp();

  const [title, setTitle] = useState('');
  const [moduleCode, setModuleCode] = useState('M03');
  const [customModuleName, setCustomModuleName] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const created = await addCustomLesson({
        title: title.trim(),
        moduleCode,
        customModuleName: moduleCode === 'MC' ? customModuleName.trim() : undefined,
        customPrompt: customPrompt.trim(),
      });
      setTitle('');
      setCustomModuleName('');
      setCustomPrompt('');
      onClose();
      router.push(`/lessons/${created.stt}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-400 flex items-center justify-center">
              <BookPlus className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Thêm bài học mới (Ngoài 321 bài gốc)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tự gán STT 322+ · Dùng ngay Global Master Prompt v3.0 kể cả khi chưa tải nguồn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="custom-lesson-title"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 block"
            >
              Tên bài học mới <span className="text-rose-500">*</span>
            </label>
            <input
              id="custom-lesson-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Bệnh cơ tim phì đại, Ngộ độc Paraquat, Hội chứng Guillain-Barré..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="custom-lesson-module"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 block"
            >
              Nhóm chuyên khoa / Module liên kết
            </label>
            <select
              id="custom-lesson-module"
              value={moduleCode}
              onChange={(e) => setModuleCode(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100"
            >
              {MODULES_18.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.code} — {m.name}
                </option>
              ))}
              <option value="MC">Chuyên đề tự do (Tự đặt tên chuyên khoa)</option>
            </select>
          </div>

          {moduleCode === 'MC' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                Tên chuyên khoa tự đặt
              </label>
              <input
                type="text"
                value={customModuleName}
                onChange={(e) => setCustomModuleName(e.target.value)}
                placeholder="VD: Da liễu chuyên sâu, Hồi sức chống độc..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="custom-lesson-prompt"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 block"
            >
              Yêu cầu Prompt riêng cho bài này (Tùy chọn)
            </label>
            <textarea
              id="custom-lesson-prompt"
              rows={3}
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Để trống để dùng mặc định Global Master Prompt v3.0 Clinical Reasoning của hệ thống. Hoặc nhập yêu cầu riêng nếu muốn AI nhấn mạnh 1 phần đặc thù..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>

          <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/35 border border-teal-200/80 dark:border-teal-800/70 p-3 flex items-start gap-2 text-[11px] text-teal-900 dark:text-teal-200">
            <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
            <span>
              Bài mới sẽ giữ nguyên danh mục 321 bài gốc không bị xáo trộn, được đồng bộ Cloud, hỗ trợ đầy đủ Tab 1 (AI soạn bài, tải nguồn PDF/YouTube), Tab 2 (Trắc nghiệm) và Tab 3 (Case lâm sàng).
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Hủy
            </button>
            <button
              id="btn-confirm-add-custom-lesson"
              type="submit"
              disabled={!title.trim() || saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-45 text-white text-xs font-bold cursor-pointer shadow-2xs"
            >
              <BookPlus className="w-4 h-4" />
              {saving ? 'Đang tạo...' : 'Tạo bài & Mở học ngay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
