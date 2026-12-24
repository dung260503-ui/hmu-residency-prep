'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  EyeOff,
  FilePlus2,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, generateId } from '@/lib/utils';
import { safeClinicalPost } from '@/lib/clinicalFetch';
import { uploadMedicalImage } from '@/lib/supabase';
import { ImageOcclusionLightbox } from '@/components/ImageOcclusionLightbox';
import type { ImageOcclusionBox, Lesson, LessonSource } from '@/types';

const LOCAL_OCCLUSION_KEY = 'hmu_image_occlusions_v1';

interface MedicalAtlasCandidate {
  id: string;
  title: string;
  url: string;
  thumbUrl: string;
  caption: string;
  source: 'Wikimedia Commons' | 'NIH Open-i';
  license: string;
}

interface MedicalVisualAtlasProps {
  lesson: Lesson;
  studioOpen: boolean;
  onCloseStudio: () => void;
  onInsertMarkdownImage?: (markdownSnippet: string) => void;
  canEditContent: boolean;
}

export function isVisualAtlasSource(src: LessonSource): boolean {
  return src.id.startsWith('vis_');
}

export function MedicalVisualAtlas({
  lesson,
  studioOpen,
  onCloseStudio,
  onInsertMarkdownImage,
  canEditContent,
}: MedicalVisualAtlasProps) {
  const { geminiApiKey, settings, updateLessonPatch, showToast } = useApp();

  const visuals = useMemo(
    () => (lesson.sources || []).filter(isVisualAtlasSource),
    [lesson.sources]
  );

  const [studioTab, setStudioTab] = useState<'atlas' | 'ai' | 'upload'>('atlas');
  const [atlasQuery, setAtlasQuery] = useState(lesson.title);
  const [atlasLoading, setAtlasLoading] = useState(false);
  const [atlasResults, setAtlasResults] = useState<MedicalAtlasCandidate[]>([]);
  const [atlasSearched, setAtlasSearched] = useState(false);

  const [aiVisualMode, setAiVisualMode] = useState<'svg_diagram' | 'ai_illustration'>('svg_diagram');
  const [aiFocus, setAiFocus] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);

  const [uploadCaption, setUploadCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const [lightboxVisualId, setLightboxVisualId] = useState<string | null>(null);
  const [localOccMap, setLocalOccMap] = useState<Record<string, ImageOcclusionBox[]>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCAL_OCCLUSION_KEY);
      if (raw) setLocalOccMap(JSON.parse(raw));
    } catch {}
  }, [lesson.stt]);

  const lightboxItem = useMemo(
    () => visuals.find((v) => v.id === lightboxVisualId) || null,
    [visuals, lightboxVisualId]
  );

  const getBoxesForVisual = (v: LessonSource): ImageOcclusionBox[] => {
    const key = `${lesson.stt}::${v.id}`;
    if (Array.isArray(localOccMap[key])) return localOccMap[key];
    return Array.isArray(v.occlusions) ? v.occlusions : [];
  };

  const handleSaveOcclusions = async (visualId: string, nextBoxes: ImageOcclusionBox[]) => {
    const key = `${lesson.stt}::${visualId}`;
    const nextLocal = { ...localOccMap, [key]: nextBoxes };
    setLocalOccMap(nextLocal);
    try {
      localStorage.setItem(LOCAL_OCCLUSION_KEY, JSON.stringify(nextLocal));
    } catch {}

    // Persist directly to Cloud lesson.sources when user can edit this lesson
    if (canEditContent) {
      const nextSources = (lesson.sources || []).map((s) =>
        s.id === visualId ? { ...s, occlusions: nextBoxes } : s
      );
      await updateLessonPatch(lesson.stt, { sources: nextSources });
    }
  };

  const saveVisualItem = async (newItem: LessonSource) => {
    const existing = lesson.sources || [];
    await updateLessonPatch(lesson.stt, {
      sources: [...existing, newItem],
    });
  };

  const handleDeleteVisual = async (id: string) => {
    const next = (lesson.sources || []).filter((s) => s.id !== id);
    await updateLessonPatch(lesson.stt, { sources: next });
    showToast('Đã gỡ hình minh họa khỏi bài.', 'info');
  };

  const handleSearchAtlas = async () => {
    const q = atlasQuery.trim() || lesson.title;
    setAtlasLoading(true);
    setAtlasSearched(true);
    try {
      const data = await safeClinicalPost<{ images?: MedicalAtlasCandidate[] }>(
        '/api/sources/medical-images',
        { query: q, lesson_title: lesson.title }
      );
      setAtlasResults(Array.isArray(data.images) ? data.images : []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tìm kho ảnh y khoa.', 'error');
    } finally {
      setAtlasLoading(false);
    }
  };

  const handleAddAtlasImage = async (cand: MedicalAtlasCandidate) => {
    const item: LessonSource = {
      id: `vis_${generateId('atl')}`,
      kind: 'image',
      title: cand.title,
      content: `${cand.caption}${cand.source ? ` (Nguồn: ${cand.source} · ${cand.license})` : ''}`,
      url: cand.url,
      mime_type: 'image/jpeg',
      created_at: new Date().toISOString(),
    };
    await saveVisualItem(item);
    showToast('Đã thêm hình Atlas vào thư viện minh họa của bài!', 'success');
  };

  const handleGenerateAiVisual = async () => {
    setAiGenerating(true);
    try {
      const data = await safeClinicalPost<{
        data_url?: string;
        title?: string;
        caption?: string;
        mime_type?: string;
      }>(
        '/api/ai/generate-visual',
        {
          mode: aiVisualMode,
          lesson_title: lesson.title,
          lesson_code: lesson.lesson_code,
          focus: aiFocus.trim(),
          theory_snippet: (lesson.theory_markdown || '').slice(0, 3000),
          model: settings.gemini_model,
        },
        geminiApiKey
      );

      let finalUrl: string | undefined;
      let finalDataUrl: string | undefined = data.data_url;

      // Upload raster PNG/JPEG to Supabase Storage if available to keep localStorage lightweight
      if (
        aiVisualMode === 'ai_illustration' &&
        typeof data.data_url === 'string' &&
        data.data_url.startsWith('data:image/')
      ) {
        try {
          const blob = await (await fetch(data.data_url)).blob();
          const file = new File([blob], `ai-visual-${lesson.stt}-${Date.now()}.png`, {
            type: blob.type || 'image/png',
          });
          const uploaded = await uploadMedicalImage(file, lesson.stt);
          if (uploaded) {
            finalUrl = uploaded;
            finalDataUrl = undefined;
          }
        } catch {}
      }

      const item: LessonSource = {
        id: `vis_${generateId('ai')}`,
        kind: 'image',
        title: String(data.title || `Minh họa: ${lesson.title}`),
        content: String(data.caption || ''),
        url: finalUrl,
        data_url: finalDataUrl,
        mime_type: String(data.mime_type || 'image/svg+xml'),
        created_at: new Date().toISOString(),
      };
      await saveVisualItem(item);
      setAiFocus('');
      showToast('Đã tạo & lưu hình minh họa y khoa vào bài học!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tạo hình minh họa.', 'error');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      let url = await uploadMedicalImage(file, lesson.stt);
      let dataUrl: string | undefined;
      if (!url) {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Không thể đọc file ảnh'));
          reader.readAsDataURL(file);
        });
      }
      const item: LessonSource = {
        id: `vis_${generateId('up')}`,
        kind: 'image',
        title: uploadCaption.trim() || file.name.replace(/\.[^.]+$/, ''),
        content: uploadCaption.trim() || `Ảnh minh họa tải lên cho bài ${lesson.title}`,
        url: url || undefined,
        data_url: dataUrl,
        mime_type: file.type || 'image/png',
        size_bytes: file.size,
        created_at: new Date().toISOString(),
      };
      await saveVisualItem(item);
      setUploadCaption('');
      showToast('Đã tải ảnh minh họa lên bài học!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải ảnh.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <>
      {/* Clean Horizontal Visual Atlas Gallery Strip (ONLY renders when the lesson has illustrations!) */}
      {visuals.length > 0 && (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f3d82] dark:text-[#93c5fd]">
              <ImageIcon className="w-3.5 h-3.5 text-[#b91c1c] dark:text-rose-400" />
              <span>Hình ảnh &amp; Sơ đồ minh họa ({visuals.length})</span>
            </div>
            <span className="text-[11px] text-slate-400">Chạm ảnh để phóng to / Che nhãn</span>
          </div>

          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {visuals.map((v) => {
              const imgSrc = v.url || v.data_url || '';
              if (!imgSrc) return null;
              const occCount = getBoxesForVisual(v).length;
              return (
                <div
                  key={v.id}
                  className="w-56 sm:w-64 shrink-0 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 overflow-hidden flex flex-col group"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxVisualId(v.id)}
                    className="relative h-36 sm:h-40 w-full bg-white dark:bg-slate-950 flex items-center justify-center overflow-hidden cursor-zoom-in"
                  >
                    <img
                      src={imgSrc}
                      alt={v.title}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain p-1 group-hover:scale-[1.03] transition-transform"
                    />
                    {occCount > 0 && (
                      <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#0f3d82]/90 text-white text-[10px] font-bold shadow-xs">
                        <EyeOff className="w-2.5 h-2.5 text-amber-300" />
                        {occCount} ô che
                      </span>
                    )}
                    <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-slate-900/70 text-white opacity-80">
                      <ZoomIn className="w-3 h-3" />
                    </span>
                  </button>
                  <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                        {v.title}
                      </div>
                      {v.content && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                          {v.content}
                        </p>
                      )}
                    </div>
                    {canEditContent && (
                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                        {onInsertMarkdownImage && v.url && (
                          <button
                            type="button"
                            onClick={() =>
                              onInsertMarkdownImage(`\n\n![${v.title}](${v.url})\n*${v.content || v.title}*\n`)
                            }
                            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#0f3d82] dark:text-[#93c5fd] hover:underline cursor-pointer"
                          >
                            <FilePlus2 className="w-3 h-3" />
                            Chèn vào bài
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteVisual(v.id)}
                          aria-label="Xóa ảnh minh họa"
                          className="ml-auto p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsible On-Demand Medical Visual Studio Drawer (opens ONLY when user clicks 'Hình ảnh') */}
      {studioOpen && (
        <div className="rounded-2xl border border-[#0f3d82]/25 dark:border-blue-800/80 bg-white dark:bg-slate-900 p-4 space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#0f3d82] dark:text-[#93c5fd]" />
                Thêm Hình ảnh &amp; Sơ đồ Minh họa (Không ảnh hưởng bài chữ hiện có)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Chọn ảnh thật từ thư viện Y khoa quốc tế (0 token), dùng AI vẽ sơ đồ tiếng Việt sắc nét, hoặc tải ảnh sách/CT của riêng bạn.
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseStudio}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3 Studio Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
            {[
              { id: 'atlas' as const, label: 'Kho Atlas (0 token)', icon: Globe },
              { id: 'ai' as const, label: 'AI Vẽ sơ đồ', icon: Sparkles },
              { id: 'upload' as const, label: 'Tải ảnh lên', icon: ImagePlus },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStudioTab(t.id)}
                  className={cn(
                    'py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap',
                    studioTab === t.id
                      ? 'bg-white dark:bg-slate-900 text-[#0f3d82] dark:text-[#93c5fd] shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  )}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB A: Free Wikimedia Commons + NIH Open-i Medical Atlas Search */}
          {studioTab === 'atlas' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={atlasQuery}
                  onChange={(e) => setAtlasQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearchAtlas()}
                  placeholder="Nhập tên bệnh, cấu trúc giải phẫu hoặc X-quang/CT..."
                  className="flex-1 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0f3d82]"
                />
                <button
                  type="button"
                  disabled={atlasLoading}
                  onClick={handleSearchAtlas}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  {atlasLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  Tìm Atlas
                </button>
              </div>

              {atlasSearched && !atlasLoading && atlasResults.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-4">
                  Không tìm thấy ảnh phù hợp. Thử gõ ngắn gọn hơn bằng tiếng Anh y khoa (vd: <em>epidural hematoma CT</em>, <em>humerus anatomy</em>).
                </p>
              )}

              {atlasResults.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
                  {atlasResults.map((cand) => (
                    <div
                      key={cand.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 overflow-hidden flex flex-col"
                    >
                      <div className="h-28 bg-white dark:bg-slate-950 flex items-center justify-center p-1">
                        <img
                          src={cand.thumbUrl}
                          alt={cand.title}
                          loading="lazy"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="p-2 flex-1 flex flex-col justify-between gap-1.5">
                        <div>
                          <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 line-clamp-2 leading-snug">
                            {cand.title}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{cand.source}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddAtlasImage(cand)}
                          className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#0f3d82] hover:bg-[#0b2f66] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Thêm vào bài
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB B: AI Medical Diagram (Crisp Vietnamese SVG) or Textbook Illustration */}
          {studioTab === 'ai' && (
            <div className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAiVisualMode('svg_diagram')}
                  className={cn(
                    'text-left p-3 rounded-xl border text-xs cursor-pointer transition-colors',
                    aiVisualMode === 'svg_diagram'
                      ? 'border-[#0f3d82] bg-[#f0f5ff] dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700'
                  )}
                >
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Sơ đồ Vector Tiếng Việt (Khuyên dùng)
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    100% chữ tiếng Việt sắc nét không lỗi dấu, phóng to vô hạn, dùng được ngay với Free Tier.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setAiVisualMode('ai_illustration')}
                  className={cn(
                    'text-left p-3 rounded-xl border text-xs cursor-pointer transition-colors',
                    aiVisualMode === 'ai_illustration'
                      ? 'border-[#0f3d82] bg-[#f0f5ff] dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700'
                  )}
                >
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Tranh Minh Họa Giải Phẫu (Gemini Image)
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Vẽ hình minh họa kiểu Atlas Netter / AMBOSS trực quan (cần API key hỗ trợ model vẽ ảnh).
                  </p>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiFocus}
                  onChange={(e) => setAiFocus(e.target.value)}
                  placeholder="Muốn vẽ cụ thể phần nào? (bỏ trống AI tự chọn sơ đồ trọng tâm nhất của bài)"
                  className="flex-1 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0f3d82]"
                />
                <button
                  type="button"
                  disabled={aiGenerating}
                  onClick={handleGenerateAiVisual}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#0f3d82] hover:bg-[#0b2f66] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  {aiGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {aiGenerating ? 'Đang vẽ...' : 'AI Vẽ hình ngay'}
                </button>
              </div>
            </div>
          )}

          {/* TAB C: Direct Upload from iPhone / Computer */}
          {studioTab === 'upload' && (
            <div className="space-y-2.5">
              <input
                type="text"
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder="Chú thích ngắn cho ảnh (vd: Hình CT tụ máu ngoài màng cứng hình thấu kính 2 mặt lồi)..."
                className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0f3d82]"
              />
              <label className="flex items-center justify-center gap-2 py-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0f3d82] text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer transition-colors">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4 text-[#0f3d82]" />}
                <span>{uploading ? 'Đang tải ảnh lên Cloud...' : 'Chọn ảnh từ điện thoại / máy tính (PNG, JPG, WebP)'}</span>
                <input type="file" accept="image/*" onChange={handleUploadFile} className="hidden" />
              </label>
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Interactive Image Occlusion Lightbox (Anatomy / CT / X-ray active recall!) */}
      {lightboxItem && (
        <ImageOcclusionLightbox
          item={lightboxItem}
          boxes={getBoxesForVisual(lightboxItem)}
          onSaveBoxes={(nextBoxes) => handleSaveOcclusions(lightboxItem.id, nextBoxes)}
          onClose={() => setLightboxVisualId(null)}
        />
      )}
    </>
  );
}
