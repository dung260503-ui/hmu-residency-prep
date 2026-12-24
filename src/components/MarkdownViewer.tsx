'use client';

import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  AlertTriangle,
  Award,
  ChevronRight,
  Compass,
  Info,
  Lightbulb,
  ListTree,
  Pill,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MermaidDiagram } from '@/components/MermaidDiagram';

/**
 * Pure read-only pre-render helper (NEVER modifies stored user data):
 * - Normalizes \[...\] and \(...\) into $$...$$ and $...$ outside code blocks
 * - Wraps Vietnamese diacritics / multi-word subscripts like V_{sọ} or V_{dịch não tủy (DNT)}
 *   into V_{\text{...}} so KaTeX preserves Vietnamese spaces and crisp diacritics
 * - Keeps fenced code blocks (including ```mermaid) and inline backticks 100% untouched
 */
function normalizeMathInner(expr: string): string {
  // 1. Escape unescaped % inside math (otherwise LaTeX treats % as a comment!)
  const safePercent = expr.replace(/(?<!\\)%/g, '\\%');
  // 2. Wrap subscripts/superscripts containing Vietnamese non-ASCII letters or spaces into \text{...}
  // unless they already contain LaTeX commands (\) or nested braces
  return safePercent.replace(/([_^])\{([^{}\\]+)\}/g, (full, op: string, inner: string) => {
    const hasVietnameseOrSpace = /[^\x00-\x7F]|\s/.test(inner);
    if (!hasVietnameseOrSpace) return full;
    return `${op}{\\text{${inner}}}`;
  });
}

function normalizeMathForRender(markdown: string): string {
  if (!markdown) return '';
  // Split out fenced code blocks (```...```) and inline code (`...`) so they are untouched
  const segments = markdown.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((seg, idx) => {
      // Odd indices are captured code segments
      if (idx % 2 === 1) return seg;

      let out = seg;
      // 1. Convert \[ ... \] display math to $$ ... $$
      out = out.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner: string) => {
        return `\n\n$$\n${normalizeMathInner(inner.trim())}\n$$\n\n`;
      });

      // 2. Convert \( ... \) inline math to $ ... $
      out = out.replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner: string) => {
        return `$${normalizeMathInner(inner.trim())}$`;
      });

      // 3. Process line-by-line for single-line $$...$$ so:
      //    - Inside Markdown tables (|...|) or blockquotes (>...) -> keep inline $...$ so table/callout never breaks
      //    - On normal paragraph/bullet lines -> elevate $$...$$ to a proper display equation block with clean scrollbox!
      out = out
        .split('\n')
        .map((line) => {
          if (!line.includes('$$')) return line;
          const trimmed = line.trim();
          // Standalone $$ fence line (multi-line display block) -> leave untouched for step 4
          if (trimmed === '$$') return line;
          // Inside table row or blockquote -> render inline KaTeX safely without breaking structure
          if (trimmed.startsWith('|') || trimmed.startsWith('>')) {
            return line.replace(/\$\$([^$\n]+?)\$\$/g, (_m, inner: string) => {
              return `$${normalizeMathInner(inner.trim())}$`;
            });
          }
          // List item indentation preservation (e.g. "- " or "  - " or "1. ")
          const listMatch = line.match(/^(\s*)(?:[-*+]|\d+\.)\s+/);
          const indent = listMatch ? `${listMatch[1]}  ` : '';
          return line.replace(/\$\$([^$\n]+?)\$\$/g, (_m, inner: string) => {
            const clean = normalizeMathInner(inner.trim());
            return `\n\n${indent}$$\n${indent}${clean}\n${indent}$$\n\n${indent}`;
          });
        })
        .join('\n');

      // 4. Normalize multi-line $$ ... $$ blocks
      out = out.replace(/\$\$([\s\S]*?)\$\$/g, (_m, inner: string) => {
        return `$$${normalizeMathInner(inner)}$$`;
      });

      // 5. Normalize inline $ ... $ (non-empty, single-line, not currency like $100)
      out = out.replace(/(?<!\$)\$(?!\$)([^\n$]+?)(?<!\$)\$(?!\$)/g, (full, inner: string) => {
        // Leave bare currency numbers alone (e.g. $50 or $100)
        if (/^\s*\d+(?:[.,]\d+)?\s*$/.test(inner)) return full;
        return `$${normalizeMathInner(inner.trim())}$`;
      });

      return out;
    })
    .join('');
}

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

function slugifyHeading(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function extractHeadings(markdown: string): TocHeading[] {
  const headings: TocHeading[] = [];
  const lines = markdown.split('\n');
  let inFence = false;
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(#{2,3})\s+(.+)$/);
    if (m) {
      const level = m[1].length as 2 | 3;
      const text = m[2].replace(/[*_`]/g, '').trim();
      headings.push({ id: slugifyHeading(text), text, level });
    }
  }
  return headings;
}

function extractPlainText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractPlainText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractPlainText(node.props.children);
  }
  return '';
}

interface HastLikeNode {
  tagName?: string;
  children?: HastLikeNode[];
}

function countHastTableColumns(node?: HastLikeNode): number {
  if (!node || !Array.isArray(node.children)) return 0;
  let count = 0;
  const walk = (n: HastLikeNode) => {
    if (count > 0) return;
    if (n.tagName === 'tr' && Array.isArray(n.children)) {
      const cells = n.children.filter((c) => c.tagName === 'th' || c.tagName === 'td');
      if (cells.length > 0) {
        count = cells.length;
        return;
      }
    }
    if (Array.isArray(n.children)) {
      for (const child of n.children) walk(child);
    }
  };
  walk(node);
  return count;
}

function cleanFirstMarker(nodes: React.ReactNode): React.ReactNode {
  if (typeof nodes === 'string') {
    return nodes.replace(/^\[!(IMPORTANT|WARNING|CAUTION|NOTE|TIP)\]\s*/i, '');
  }
  if (Array.isArray(nodes)) {
    let replaced = false;
    return nodes.map((child, idx) => {
      if (!replaced) {
        const updated = cleanFirstMarker(child);
        if (updated !== child) replaced = true;
        return <React.Fragment key={idx}>{updated}</React.Fragment>;
      }
      return child;
    });
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(nodes)) {
    return React.cloneElement(nodes, {
      children: cleanFirstMarker(nodes.props.children),
    });
  }
  return nodes;
}

function stripDuplicateLeadingH1(markdown: string, duplicateTitle?: string): string {
  if (!markdown || !duplicateTitle) return markdown;
  const match = markdown.match(/^\s*#\s+([^\n]+)(?:\r?\n|$)/);
  if (!match) return markdown;
  const normalizeCmp = (s: string) =>
    s
      .replace(/\([^)]*M\d{2}\.\d{2}[^)]*\)/gi, '')
      .replace(/\bM\d{2}\.\d{2}\b/gi, '')
      .replace(/^stt\s*\d+\s*[:\-–|·]?\s*/i, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const h1Norm = normalizeCmp(match[1]);
  const titleNorm = normalizeCmp(duplicateTitle);
  if (!h1Norm || !titleNorm) return markdown;
  if (h1Norm === titleNorm || h1Norm.includes(titleNorm) || titleNorm.includes(h1Norm)) {
    return markdown.slice(match[0].length).replace(/^\s+/, '');
  }
  return markdown;
}

interface MarkdownViewerProps {
  content: string;
  showToc?: boolean;
  className?: string;
  hideDuplicateH1Title?: string;
}

export const MarkdownViewer = React.memo(function MarkdownViewer({
  content,
  showToc = true,
  className,
  hideDuplicateH1Title,
}: MarkdownViewerProps) {
  const [zoomedImg, setZoomedImg] = useState<{ src: string; alt: string } | null>(null);
  const [tocCollapsed, setTocCollapsed] = useState(false);
  const dedupedContent = useMemo(
    () => stripDuplicateLeadingH1(content, hideDuplicateH1Title),
    [content, hideDuplicateH1Title]
  );
  const headings = useMemo(
    () => (showToc ? extractHeadings(dedupedContent) : []),
    [dedupedContent, showToc]
  );
  const preparedContent = useMemo(() => normalizeMathForRender(dedupedContent), [dedupedContent]);

  const hasTocPanel = showToc && headings.length >= 2;

  return (
    <div className={cn('relative w-full min-w-0 max-w-full', className)}>
      <div
        className={cn(
          'w-full min-w-0',
          hasTocPanel && !tocCollapsed
            ? '2xl:grid 2xl:grid-cols-[minmax(0,1fr)_225px] 2xl:gap-8 items-start'
            : ''
        )}
      >
        {/* Main Medical Prose */}
        <article className="medical-prose w-full min-w-0 max-w-full mx-auto 2xl:mx-0">
          <ReactMarkdown
            remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }]]}
            rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false }]]}
            components={{
              h2({ children }) {
                const text = extractPlainText(children);
                return <h2 id={slugifyHeading(text)}>{children}</h2>;
              },
              h3({ children }) {
                const text = extractPlainText(children);
                return <h3 id={slugifyHeading(text)}>{children}</h3>;
              },
              pre({ children }) {
                const childArr = React.Children.toArray(children);
                if (
                  childArr.length === 1 &&
                  React.isValidElement<{ className?: string; children?: React.ReactNode }>(childArr[0])
                ) {
                  const codeClass = String(childArr[0].props.className || '');
                  if (/language-mermaid\b/i.test(codeClass)) {
                    const mermaidCode = extractPlainText(childArr[0].props.children);
                    return <MermaidDiagram code={mermaidCode} />;
                  }
                }
                return (
                  <pre className="my-5 p-4 rounded-xl bg-slate-900 text-slate-100 text-xs overflow-x-auto max-w-full font-mono leading-relaxed">
                    {children}
                  </pre>
                );
              },
              table({ node, children }) {
                const cols = countHastTableColumns(node as unknown as HastLikeNode);
                const isWide = cols >= 5;
                return (
                  <div className="my-5 max-w-full">
                    {isWide && (
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5 px-1">
                        <span className="font-semibold text-teal-700 dark:text-teal-300">
                          {cols >= 8 ? `Bảng thuốc chi tiết (${cols} cột · Ghim cột 1)` : `Bảng tổng hợp (${cols} cột · Ghim cột 1)`}
                        </span>
                        <span>Vuốt / cuộn ngang để xem đủ bảng →</span>
                      </div>
                    )}
                    <div className="max-w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 shadow-xs">
                      <table
                        className={cn(
                          'w-full text-left text-sm border-collapse tabular-nums',
                          isWide &&
                            'min-w-[860px] [&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:z-20 [&_th:first-child]:bg-teal-50 dark:[&_th:first-child]:bg-slate-800 [&_th:first-child]:shadow-[2px_0_6px_-2px_rgba(15,23,42,0.14)] [&_td:first-child]:sticky [&_td:first-child]:left-0 [&_td:first-child]:z-10 [&_td:first-child]:bg-white dark:[&_td:first-child]:bg-slate-900 [&_tr:nth-child(even)>td:first-child]:bg-slate-50 dark:[&_tr:nth-child(even)>td:first-child]:bg-slate-800/95 [&_td:first-child]:font-semibold [&_td:first-child]:text-slate-900 dark:[&_td:first-child]:text-slate-100 [&_td:first-child]:min-w-[160px] [&_td:first-child]:max-w-[220px] [&_td:first-child]:shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] [&_td:first-child]:border-r [&_td:first-child]:border-slate-200/80 dark:[&_td:first-child]:border-slate-700/80'
                        )}
                      >
                        {children}
                      </table>
                    </div>
                  </div>
                );
              },
              thead({ children }) {
                return (
                  <thead className="sticky top-0 z-10 bg-teal-50/95 dark:bg-slate-800/95 text-slate-800 dark:text-slate-100 text-xs font-semibold uppercase tracking-wide">
                    {children}
                  </thead>
                );
              },
              tbody({ children }) {
                return (
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 [&>tr:nth-child(even)]:bg-slate-50/70 dark:[&>tr:nth-child(even)]:bg-slate-800/35">
                    {children}
                  </tbody>
                );
              },
              th({ children }) {
                return (
                  <th className="px-3.5 py-3 font-semibold border-b border-slate-200 dark:border-slate-700 whitespace-nowrap">
                    {children}
                  </th>
                );
              },
              td({ children }) {
                return (
                  <td className="px-3.5 py-3 align-top text-slate-700 dark:text-slate-200 leading-relaxed min-w-[120px]">
                    {children}
                  </td>
                );
              },
              blockquote({ children }) {
                const raw = extractPlainText(children).trim();
                const lower = raw.toLowerCase();

                let kind: 'warning' | 'gold' | 'protocol' | 'pearl' | 'decision' | 'important' | 'note' = 'note';
                if (
                  raw.startsWith('[!WARNING]') ||
                  raw.startsWith('[!CAUTION]') ||
                  /chống chỉ định|bẫy trắc nghiệm|cảnh báo đỏ|red flag|tuyệt đối không/.test(lower)
                ) {
                  kind = 'warning';
                } else if (/clinical pearl|điểm tinh túy|take-home|clinical take-home/.test(lower)) {
                  kind = 'pearl';
                } else if (/điểm quyết định|clinical decision|quyết định lâm sàng/.test(lower)) {
                  kind = 'decision';
                } else if (/tiêu chuẩn vàng|gold standard/.test(lower)) {
                  kind = 'gold';
                } else if (/phác đồ ưu tiên|đầu tay|first-line|xử trí cấp cứu/.test(lower)) {
                  kind = 'protocol';
                } else if (raw.startsWith('[!IMPORTANT]') || raw.startsWith('[!TIP]')) {
                  kind = 'important';
                }

                const cleaned = cleanFirstMarker(children);

                if (kind === 'warning') {
                  return (
                    <div className="my-5 rounded-xl border border-rose-200/80 dark:border-rose-800/70 border-l-4 border-l-rose-600 dark:border-l-rose-500 bg-[#FFF1F2] dark:bg-rose-950/35 p-4 flex gap-3 shadow-2xs">
                      <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <div className="text-sm leading-relaxed text-rose-950 dark:text-rose-100 [&>p:last-child]:mb-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 mb-1">
                          Red Flag · Chống chỉ định · Bẫy lâm sàng
                        </div>
                        {cleaned}
                      </div>
                    </div>
                  );
                }

                if (kind === 'pearl') {
                  return (
                    <div className="my-5 rounded-xl border border-indigo-200/90 dark:border-indigo-800/70 border-l-4 border-l-indigo-600 dark:border-l-indigo-400 bg-indigo-50/75 dark:bg-indigo-950/35 p-4 flex gap-3 shadow-2xs">
                      <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                      <div className="text-sm leading-relaxed text-indigo-950 dark:text-indigo-100 [&>p:last-child]:mb-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-1">
                          Clinical Pearl · Tinh túy lâm sàng
                        </div>
                        {cleaned}
                      </div>
                    </div>
                  );
                }

                if (kind === 'decision') {
                  return (
                    <div className="my-5 rounded-xl border border-emerald-200/90 dark:border-emerald-800/70 border-l-4 border-l-emerald-600 dark:border-l-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 flex gap-3 shadow-2xs">
                      <Compass className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="text-sm leading-relaxed text-emerald-950 dark:text-emerald-100 [&>p:last-child]:mb-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-1">
                          Clinical Decision Point · Điểm quyết định
                        </div>
                        {cleaned}
                      </div>
                    </div>
                  );
                }

                if (kind === 'gold') {
                  return (
                    <div className="my-5 rounded-xl border border-amber-200/90 dark:border-amber-800/70 border-l-4 border-l-amber-500 bg-amber-50/75 dark:bg-amber-950/30 p-4 flex gap-3 shadow-2xs">
                      <Award className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="text-sm leading-relaxed text-amber-950 dark:text-amber-100 [&>p:last-child]:mb-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1">
                          Tiêu chuẩn vàng
                        </div>
                        {cleaned}
                      </div>
                    </div>
                  );
                }

                if (kind === 'protocol') {
                  return (
                    <div className="my-5 rounded-xl border border-sky-200/90 dark:border-sky-800/70 border-l-4 border-l-sky-600 dark:border-l-sky-500 bg-sky-50/70 dark:bg-sky-950/30 p-4 flex gap-3 shadow-2xs">
                      <Pill className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                      <div className="text-sm leading-relaxed text-sky-950 dark:text-sky-100 [&>p:last-child]:mb-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300 mb-1">
                          Phác đồ ưu tiên
                        </div>
                        {cleaned}
                      </div>
                    </div>
                  );
                }

                if (kind === 'important') {
                  return (
                    <div className="my-5 rounded-xl border border-teal-200/90 dark:border-teal-800/70 border-l-4 border-l-teal-600 dark:border-l-teal-500 bg-teal-50/70 dark:bg-teal-950/35 p-4 flex gap-3 shadow-2xs">
                      <Lightbulb className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                      <div className="text-sm leading-relaxed text-teal-950 dark:text-teal-100 [&>p:last-child]:mb-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300 mb-1">
                          Điểm trọng tâm thi Nội trú
                        </div>
                        {cleaned}
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="my-5 rounded-xl border border-slate-200 dark:border-slate-700 border-l-4 border-l-teal-500 bg-slate-50/80 dark:bg-slate-800/50 p-4 flex gap-3">
                    <Info className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-1" />
                    <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 [&>p:last-child]:mb-0">
                      {cleaned}
                    </div>
                  </div>
                );
              },
              img({ src, alt }) {
                const imgSrc = typeof src === 'string' ? src : '';
                if (!imgSrc) return null;
                return (
                  <figure className="my-6 flex flex-col items-center">
                    <button
                      type="button"
                      onClick={() => setZoomedImg({ src: imgSrc, alt: alt || 'Hình minh họa y khoa' })}
                      className="group relative block w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-2 cursor-zoom-in shadow-xs"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imgSrc}
                        alt={alt || 'Hình minh họa y khoa'}
                        className="w-full max-h-[440px] object-contain mx-auto rounded-xl transition-transform duration-300 group-hover:scale-[1.01]"
                      />
                      <span className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-xs font-medium backdrop-blur-xs">
                        <ZoomIn className="w-3.5 h-3.5" />
                        Phóng to sơ đồ
                      </span>
                    </button>
                    {alt && (
                      <figcaption className="mt-2.5 text-center text-xs italic text-slate-500 dark:text-slate-400">
                        {alt}
                      </figcaption>
                    )}
                  </figure>
                );
              },
            }}
          >
            {preparedContent}
          </ReactMarkdown>
        </article>

        {/* Collapsible Floating Table of Contents (Desktop 2XL) */}
        {hasTocPanel && (
          <aside className="hidden 2xl:block">
            {tocCollapsed ? (
              <button
                type="button"
                onClick={() => setTocCollapsed(false)}
                title="Mở Mục lục bài học"
                className="fixed right-5 bottom-24 z-30 inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-md text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500 cursor-pointer"
              >
                <ListTree className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                Mục lục
              </button>
            ) : (
              <div className="sticky top-6 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/70 p-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <ListTree className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    Mục lục bài học
                  </div>
                  <button
                    type="button"
                    onClick={() => setTocCollapsed(true)}
                    title="Thu gọn mục lục"
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <ul className="space-y-1.5 text-xs max-h-[65vh] overflow-y-auto pr-1">
                  {headings.map((h) => (
                    <li key={h.id} className={h.level === 3 ? 'pl-3' : ''}>
                      <a
                        href={`#${h.id}`}
                        className="block py-1 px-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-teal-50/60 dark:hover:bg-teal-950/40 transition-colors leading-snug"
                      >
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Lightbox Image Zoom Modal (portaled to document.body) */}
      {zoomedImg &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-4"
            onClick={() => setZoomedImg(null)}
          >
            <button
              type="button"
              onClick={() => setZoomedImg(null)}
              aria-label="Đóng ảnh phóng to"
              className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div
              className="max-w-5xl max-h-[85vh] overflow-auto rounded-2xl bg-white p-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={zoomedImg.src} alt={zoomedImg.alt} className="max-w-full h-auto object-contain" />
            </div>
            {zoomedImg.alt && <p className="mt-3 text-sm italic text-slate-200">{zoomedImg.alt}</p>}
          </div>,
          document.body
        )}
    </div>
  );
});
