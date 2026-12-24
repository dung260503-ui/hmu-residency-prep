'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Eye,
  EyeOff,
  Pencil,
  RotateCcw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { cn, generateId } from '@/lib/utils';
import type { ImageOcclusionBox, LessonSource } from '@/types';

interface ImageOcclusionLightboxProps {
  item: LessonSource;
  boxes: ImageOcclusionBox[];
  onSaveBoxes: (nextBoxes: ImageOcclusionBox[]) => void;
  onClose: () => void;
}

export function ImageOcclusionLightbox({
  item,
  boxes,
  onSaveBoxes,
  onClose,
}: ImageOcclusionLightboxProps) {
  // Default to study mode if boxes exist, otherwise still start in view/study mode with prominent "Vẽ ô che" toggle
  const [mode, setMode] = useState<'study' | 'draw'>(boxes.length > 0 ? 'study' : 'study');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);

  // Drag-to-draw state (normalized 0..100%)
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const [draftRect, setDraftRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toPct = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    const x = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'draw') return;
    // Ignore clicks on existing box controls
    if ((e.target as HTMLElement).closest('[data-occ-control="1"]')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toPct(e.clientX, e.clientY);
    dragStartRef.current = pt;
    setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'draw' || !dragStartRef.current) return;
    const pt = toPct(e.clientX, e.clientY);
    const start = dragStartRef.current;
    setDraftRect({
      x: Math.min(start.x, pt.x),
      y: Math.min(start.y, pt.y),
      w: Math.abs(pt.x - start.x),
      h: Math.abs(pt.y - start.y),
    });
  };

  const handlePointerUp = () => {
    if (mode !== 'draw' || !dragStartRef.current) return;
    const current = draftRect;
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setDraftRect(null);

    if (!current) return;

    // If user just tapped without dragging far, drop a convenient label-sized box centered on the tap (great for iPhone!)
    let finalBox: ImageOcclusionBox;
    if (current.w < 2.5 && current.h < 2.5) {
      const defW = 18;
      const defH = 7;
      finalBox = {
        id: generateId('occ'),
        x: Math.min(100 - defW, Math.max(0, Number((start.x - defW / 2).toFixed(2)))),
        y: Math.min(100 - defH, Math.max(0, Number((start.y - defH / 2).toFixed(2)))),
        w: defW,
        h: defH,
      };
    } else {
      finalBox = {
        id: generateId('occ'),
        x: Number(current.x.toFixed(2)),
        y: Number(current.y.toFixed(2)),
        w: Number(Math.max(3, current.w).toFixed(2)),
        h: Number(Math.max(2.5, current.h).toFixed(2)),
      };
    }

    onSaveBoxes([...boxes, finalBox]);
    setSelectedBoxId(finalBox.id);
  };

  const handleDeleteBox = (id: string) => {
    onSaveBoxes(boxes.filter((b) => b.id !== id));
    if (selectedBoxId === id) setSelectedBoxId(null);
  };

  const handleUpdateBoxLabel = (id: string, label: string) => {
    onSaveBoxes(boxes.map((b) => (b.id === id ? { ...b, label } : b)));
  };

  const handleRevealAll = () => {
    const next: Record<string, boolean> = {};
    boxes.forEach((b) => {
      next[b.id] = true;
    });
    setRevealedIds(next);
  };

  const handleHideAll = () => {
    setRevealedIds({});
  };

  const selectedBox = boxes.find((b) => b.id === selectedBoxId) || null;
  const revealedCount = boxes.filter((b) => revealedIds[b.id]).length;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[110] bg-slate-950/92 backdrop-blur-xs flex flex-col items-center justify-between p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      {/* Top Interactive Occlusion Control Bar */}
      <div
        className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-2 pb-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Mode Switcher */}
          <div className="inline-flex rounded-xl bg-slate-900/90 border border-slate-700/80 p-0.5">
            <button
              type="button"
              onClick={() => setMode('study')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors',
                mode === 'study'
                  ? 'bg-[#0f3d82] text-white'
                  : 'text-slate-300 hover:text-white'
              )}
            >
              <EyeOff className="w-3.5 h-3.5" />
              Ôn tập Che nhãn {boxes.length > 0 ? `(${boxes.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setMode('draw')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors',
                mode === 'draw'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              )}
            >
              <Pencil className="w-3.5 h-3.5" />
              Vẽ ô che mới
            </button>
          </div>

          {/* Study Mode Quick Actions */}
          {mode === 'study' && boxes.length > 0 && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handleRevealAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Lật hết
              </button>
              <button
                type="button"
                onClick={handleHideAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer border border-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Che lại ({revealedCount}/{boxes.length})
              </button>
            </div>
          )}

          {/* Draw Mode Quick Actions */}
          {mode === 'draw' && boxes.length > 0 && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSaveBoxes(boxes.slice(0, -1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer border border-slate-700"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Hoàn tác
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Xóa toàn bộ các ô che nhãn trên hình này?')) {
                    onSaveBoxes([]);
                    setSelectedBoxId(null);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600/85 hover:bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa hết
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng ảnh"
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Center Image + Interactive Occlusion Canvas */}
      <div
        className="flex-1 flex flex-col items-center justify-center w-full max-w-5xl gap-2.5 my-1"
        onClick={(e) => e.stopPropagation()}
      >
        {mode === 'draw' && (
          <div className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11.5px] font-medium text-center">
            Kéo tay / chuột khoanh trực tiếp lên tên nhãn giải phẫu để che — hoặc chạm nhẹ 1 cái để thả nhanh ô che!
          </div>
        )}

        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={cn(
            'relative inline-block max-w-full rounded-xl bg-white p-1.5 shadow-2xl select-none',
            mode === 'draw' ? 'cursor-crosshair touch-none' : ''
          )}
        >
          <img
            src={item.url || item.data_url || ''}
            alt={item.title}
            draggable={false}
            className="block max-h-[65vh] max-w-full object-contain rounded-lg pointer-events-none select-none"
          />

          {/* Saved Occlusion Boxes */}
          {boxes.map((box, index) => {
            const isRevealed = mode === 'study' && Boolean(revealedIds[box.id]);
            const isSelected = mode === 'draw' && selectedBoxId === box.id;
            return (
              <div
                key={box.id}
                data-occ-control="1"
                onClick={(e) => {
                  e.stopPropagation();
                  if (mode === 'study') {
                    setRevealedIds((prev) => ({ ...prev, [box.id]: !prev[box.id] }));
                  } else {
                    setSelectedBoxId(box.id);
                  }
                }}
                style={{
                  left: `${box.x}%`,
                  top: `${box.y}%`,
                  width: `${box.w}%`,
                  height: `${box.h}%`,
                }}
                title={
                  mode === 'study'
                    ? isRevealed
                      ? 'Chạm để che lại'
                      : 'Chạm để lật xem nhãn'
                    : 'Chạm để chọn / thêm ghi chú'
                }
                className={cn(
                  'absolute rounded-md flex items-center justify-center transition-all cursor-pointer',
                  mode === 'study'
                    ? isRevealed
                      ? 'bg-emerald-500/10 border-2 border-emerald-500/90'
                      : 'bg-[#0f3d82] hover:bg-[#1a52a8] border-2 border-amber-300 shadow-md'
                    : isSelected
                      ? 'bg-amber-400/75 border-2 border-rose-600 shadow-md'
                      : 'bg-amber-400/60 hover:bg-amber-400/75 border-2 border-amber-600'
                )}
              >
                {!isRevealed && (
                  <span className="font-mono text-[10px] sm:text-[11px] font-extrabold text-white drop-shadow-xs px-1 leading-none">
                    #{index + 1}
                  </span>
                )}

                {isRevealed && box.label && (
                  <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10.5px] font-semibold shadow-md z-10 pointer-events-none">
                    {box.label}
                  </span>
                )}

                {mode === 'draw' && (
                  <button
                    type="button"
                    data-occ-control="1"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteBox(box.id);
                    }}
                    aria-label="Xóa ô che này"
                    className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-sm cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Live Drag Preview Box */}
          {draftRect && draftRect.w > 0.5 && draftRect.h > 0.5 && (
            <div
              style={{
                left: `${draftRect.x}%`,
                top: `${draftRect.y}%`,
                width: `${draftRect.w}%`,
                height: `${draftRect.h}%`,
              }}
              className="absolute rounded-md bg-amber-400/45 border-2 border-dashed border-amber-600 pointer-events-none"
            />
          )}
        </div>

        {/* Optional Label Input for Selected Box in Draw Mode */}
        {mode === 'draw' && selectedBox && (
          <div className="w-full max-w-md flex items-center gap-2 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2">
            <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
              Ô #{boxes.findIndex((b) => b.id === selectedBox.id) + 1}
            </span>
            <input
              type="text"
              value={selectedBox.label || ''}
              onChange={(e) => handleUpdateBoxLabel(selectedBox.id, e.target.value)}
              placeholder="Ghi chú tên chi tiết (không bắt buộc, hiện khi lật)..."
              className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Caption Footer */}
      <div
        className="w-full max-w-2xl text-center space-y-0.5 text-white pt-1"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-xs sm:text-sm font-bold">{item.title}</div>
        {item.content && (
          <p className="text-[11px] text-slate-300 leading-relaxed line-clamp-2">{item.content}</p>
        )}
      </div>
    </div>,
    document.body
  );
}
