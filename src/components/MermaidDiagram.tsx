'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  Check,
  Code2,
  Copy,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
  Workflow,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

interface MermaidDiagramProps {
  code: string;
}

/**
 * Remove any orphan error containers Mermaid v11/v12 may inject directly into document.body.
 */
function cleanupMermaidOrphans() {
  if (typeof document === 'undefined') return;
  try {
    document
      .querySelectorAll('body > [id^="dmermaid"], body > [id^="dmmd_"], body > [id^="mmd_"], body > .mermaid-error')
      .forEach((el) => el.remove());
  } catch {}
}

/**
 * Normalize smart quotes, stray markdown fences, and multiline quoted labels
 * that commonly cause Mermaid v12 "Parse error ... Expecting 'SQE' ... got '1'".
 */
function lightCleanMermaid(raw: string): string {
  let s = raw
    .replace(/\r\n/g, '\n')
    .replace(/^```(?:mermaid)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .trim();

  // Collapse literal newlines inside double-quoted strings into <br/>
  s = s.replace(/"([^"]*)"/g, (_, inner: string) => {
    const fixed = inner
      .replace(/\n+/g, '<br/>')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return `"${fixed}"`;
  });

  // Ensure a valid diagram header exists if Gemini omitted it
  if (!/^(flowchart|graph|sequenceDiagram|stateDiagram|classDiagram|erDiagram|mindmap|timeline)\b/i.test(s)) {
    s = `flowchart TD\n${s}`;
  }

  return s;
}

/**
 * Aggressive auto-repair for Gemini-generated Vietnamese clinical flowcharts:
 * - Quotes unquoted labels containing (), :, /, %, ≥, ≤, →, Vietnamese punctuation
 * - Escapes inner double quotes inside labels
 * - Fixes numbered list prefixes inside node text (e.g. "1. ..." which triggers Mermaid list/markdown parser!)
 * - Fixes `-- "Label" -->` and `-->|Label|` edge labels
 */
function sanitizeMermaidCode(raw: string): string {
  const base = lightCleanMermaid(raw);
  const lines = base.split('\n');
  const out: string[] = [];

  const cleanLabelText = (inner: string): string => {
    let t = inner.trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      t = t.slice(1, -1);
    }
    // Replace internal double quotes with single quotes, normalize <br> tags,
    // and escape leading numbered patterns like "1. " which Mermaid v12 markdown parser misparses
    t = t
      .replace(/"/g, "'")
      .replace(/<br\s*\/?>/gi, '<br/>')
      .replace(/;\s*$/g, '')
      .replace(/^(\d+)\.\s+/g, '$1) ')
      .replace(/<br\/>(\d+)\.\s+/g, '<br/>$1) ')
      .replace(/[{}[\]]/g, (ch) => (ch === '[' || ch === '{' ? '(' : ')'));
    return `"${t.trim()}"`;
  };

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trimEnd();
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Keep header, comments, subgraph/end, classDef/style lines intact
    if (
      i === 0 ||
      trimmed.startsWith('%%') ||
      /^(subgraph|end|classDef|class|style|linkStyle|direction)\b/i.test(trimmed)
    ) {
      if (/^subgraph\s+/i.test(trimmed) && !/^subgraph\s+\S+\s*\[/.test(trimmed)) {
        // Ensure subgraph title with special characters is safely quoted
        const rest = trimmed.replace(/^subgraph\s+/i, '').trim();
        if (rest && !rest.startsWith('"') && /[():/,-]/.test(rest)) {
          line = `subgraph "${rest.replace(/"/g, "'")}"`;
        }
      }
      out.push(line);
      continue;
    }

    // Normalize edge labels `-- "Text" -->` or `--> |Text|`
    line = line.replace(/--\s*"([^"]+)"\s*-->/g, (_, lbl: string) => `-->|"${lbl.replace(/"/g, "'")}"|`);
    line = line.replace(/-->\s*\|([^|]+)\|/g, (_, lbl: string) => {
      const cleaned = lbl.trim().replace(/^["']|["']$/g, '').replace(/"/g, "'");
      return `-->|"${cleaned}"|`;
    });

    // Repair diamond decision nodes: ID{...} (not double {{...}})
    line = line.replace(
      /\b([A-Za-z][A-Za-z0-9_]*)\{(?!\{)([^}]+)\}/g,
      (_, id: string, inner: string) => `${id}{${cleanLabelText(inner)}}`
    );

    // Repair square rectangle nodes: ID[...] (not [[...]] or [(...)])
    line = line.replace(
      /\b([A-Za-z][A-Za-z0-9_]*)\[(?![[(])([^\]]+)\]/g,
      (_, id: string, inner: string) => `${id}[${cleanLabelText(inner)}]`
    );

    // Repair stadium/rounded nodes: ID(...) when not already ((...))
    line = line.replace(
      /\b([A-Za-z][A-Za-z0-9_]*)\((?!\()([^)]+)\)/g,
      (_, id: string, inner: string) => `${id}(${cleanLabelText(inner)})`
    );

    out.push(line);
  }

  return out.join('\n');
}

interface FallbackFlowStep {
  id: string;
  label: string;
  outgoing: Array<{ condition?: string; targetId: string; targetLabel: string }>;
}

/**
 * If a Mermaid diagram is still unparseable even after auto-repair, extract nodes and edges
 * into clean structured clinical algorithm steps so the user ALWAYS gets a readable visual diagram!
 */
function parseFallbackSteps(raw: string): FallbackFlowStep[] {
  const cleaned = lightCleanMermaid(raw);
  const nodeLabels = new Map<string, string>();
  const edges: Array<{ from: string; to: string; condition?: string }> = [];

  const registerNode = (id: string, label: string) => {
    const clean = label
      .replace(/^["']|["']$/g, '')
      .replace(/<br\s*\/?>/gi, ' · ')
      .replace(/\s+/g, ' ')
      .trim();
    if (id && clean && !nodeLabels.has(id)) {
      nodeLabels.set(id, clean);
    }
  };

  // Extract inline node definitions: A["Label"], B{"Label"}, C("Label")
  const nodeRe = /\b([A-Za-z][A-Za-z0-9_]*)\s*(?:\[\s*"?([^"\]]+)"?\s*\]|\{\s*"?([^"}]+)"?\s*\}|\(\s*"?([^")]+)"?\s*\))/g;
  let m: RegExpExecArray | null;
  while ((m = nodeRe.exec(cleaned)) !== null) {
    registerNode(m[1], m[2] || m[3] || m[4] || m[1]);
  }

  // Extract edges: A --> B, A -->|cond| B, A -- "cond" --> B
  for (const line of cleaned.split('\n')) {
    const edgeMatch = line.match(
      /\b([A-Za-z][A-Za-z0-9_]*)(?:\s*[[{(][^\]})]*[\]})])?\s*(?:--\s*"?([^"\n-]+?)"?\s*-->|-->\s*\|([^|]+)\||-->|==>)\s*([A-Za-z][A-Za-z0-9_]*)/
    );
    if (edgeMatch) {
      const from = edgeMatch[1];
      const cond = (edgeMatch[2] || edgeMatch[3] || '').replace(/^["']|["']$/g, '').trim() || undefined;
      const to = edgeMatch[4];
      if (!nodeLabels.has(from)) nodeLabels.set(from, from);
      if (!nodeLabels.has(to)) nodeLabels.set(to, to);
      edges.push({ from, to, condition: cond });
    }
  }

  if (nodeLabels.size === 0) return [];

  const steps: FallbackFlowStep[] = [];
  for (const [id, label] of nodeLabels.entries()) {
    const outgoing = edges
      .filter((e) => e.from === id)
      .map((e) => ({
        condition: e.condition,
        targetId: e.to,
        targetLabel: nodeLabels.get(e.to) || e.to,
      }));
    steps.push({ id, label, outgoing });
  }
  return steps;
}

export const MermaidDiagram = React.memo(function MermaidDiagram({ code }: MermaidDiagramProps) {
  const { theme } = useApp();
  const rawId = useId();
  const safeUid = rawId.replace(/[^a-zA-Z0-9]/g, '');

  const [svg, setSvg] = useState<string>('');
  const [renderFailed, setRenderFailed] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);

  const trimmedCode = code.trim();
  const fallbackSteps = useMemo(
    () => (renderFailed ? parseFallbackSteps(trimmedCode) : []),
    [renderFailed, trimmedCode]
  );

  useEffect(() => {
    let cancelled = false;
    if (!trimmedCode) return;

    const renderDiagram = async () => {
      try {
        const mermaidMod = await import('mermaid');
        const mermaid = mermaidMod.default;
        const isDark = theme === 'dark';

        mermaid.initialize({
          startOnLoad: false,
          suppressErrorRendering: true,
          securityLevel: 'strict',
          theme: isDark ? 'dark' : 'base',
          fontFamily: 'var(--font-be-vietnam-pro), var(--font-inter), system-ui, sans-serif',
          flowchart: {
            useMaxWidth: true,
            htmlLabels: true,
            curve: 'basis',
          },
          themeVariables: isDark
            ? {
                primaryColor: '#101d36',
                primaryTextColor: '#f1f5f9',
                primaryBorderColor: '#60a5fa',
                lineColor: '#94a3b8',
                secondaryColor: '#162440',
                tertiaryColor: '#09101f',
                edgeLabelBackground: '#10192d',
              }
            : {
                primaryColor: '#f0f5ff',
                primaryTextColor: '#0c1829',
                primaryBorderColor: '#0f3d82',
                lineColor: '#334155',
                secondaryColor: '#fef2f2',
                tertiaryColor: '#ffffff',
                edgeLabelBackground: '#ffffff',
              },
        });

        const candidates = [lightCleanMermaid(trimmedCode), sanitizeMermaidCode(trimmedCode)];
        let renderedSvg = '';

        for (let attempt = 0; attempt < candidates.length; attempt++) {
          const candidate = candidates[attempt];
          try {
            const valid = await mermaid.parse(candidate, { suppressErrors: true });
            if (!valid) continue;
            const renderId = `mmd_${safeUid}_${theme}_${attempt}_${Date.now().toString(36)}`;
            const res = await mermaid.render(renderId, candidate);
            if (res?.svg && !res.svg.includes('Syntax error in text')) {
              renderedSvg = res.svg;
              break;
            }
          } catch {
            // Try next sanitized candidate cleanly
          } finally {
            cleanupMermaidOrphans();
          }
        }

        if (!cancelled) {
          if (renderedSvg) {
            setSvg(renderedSvg);
            setRenderFailed(false);
          } else {
            setSvg('');
            setRenderFailed(true);
          }
        }
      } catch {
        cleanupMermaidOrphans();
        if (!cancelled) {
          setSvg('');
          setRenderFailed(true);
        }
      }
    };

    renderDiagram();
    return () => {
      cancelled = true;
      cleanupMermaidOrphans();
    };
  }, [trimmedCode, theme, safeUid]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trimmedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="my-6 rounded-2xl border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-slate-900/80 shadow-xs overflow-hidden max-w-full">
      {/* Diagram Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0f3d82] dark:text-teal-300">
          <Workflow className="w-3.5 h-3.5 text-[#b91c1c] dark:text-rose-400" />
          Sơ đồ tư duy lâm sàng
        </div>
        <div className="flex items-center gap-1.5">
          {svg && (
            <button
              type="button"
              onClick={() => {
                setZoomScale(1.15);
                setLightboxOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#0f3d82] hover:text-[#0f3d82] dark:hover:text-teal-300 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              Phóng to
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCode((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400 transition-colors cursor-pointer"
          >
            <Code2 className="w-3 h-3" />
            {showCode ? 'Ẩn mã' : 'Mã nguồn'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Đã chép' : 'Chép'}
          </button>
        </div>
      </div>

      {/* Rendered SVG or Clean Visual Step Flowchart Fallback (ZERO bomb errors!) */}
      {svg ? (
        <div
          onClick={() => {
            setZoomScale(1.15);
            setLightboxOpen(true);
          }}
          title="Bấm để phóng to sơ đồ"
          className="p-4 overflow-x-auto max-w-full cursor-zoom-in flex justify-center bg-white dark:bg-slate-950/40 [&>svg]:max-w-full [&>svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : renderFailed ? (
        <div className="p-4 bg-[#f8fafd] dark:bg-slate-950/50 space-y-3">
          {fallbackSteps.length > 0 ? (
            <div className="space-y-2.5">
              {fallbackSteps.map((step, idx) => (
                <div
                  key={`${step.id}-${idx}`}
                  className="rounded-xl border border-[#0f3d82]/20 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-2xs space-y-2"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#0f3d82] text-white font-mono text-[11px] font-bold shrink-0">
                      {idx + 1}
                    </span>
                    <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {step.label}
                    </div>
                  </div>
                  {step.outgoing.length > 0 && (
                    <div className="pl-7 space-y-1.5 border-l-2 border-[#b91c1c]/30 ml-2.5">
                      {step.outgoing.map((edge, eIdx) => (
                        <div key={eIdx} className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <ArrowDown className="w-3 h-3 text-[#b91c1c] shrink-0" />
                          {edge.condition && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-[#b91c1c] dark:text-rose-300 font-semibold text-[11px]">
                              {edge.condition}
                            </span>
                          )}
                          <span>→</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">{edge.targetLabel}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-xs overflow-x-auto font-mono leading-relaxed whitespace-pre-wrap break-words">
              <code className="!bg-transparent !text-slate-100 !border-0 !p-0">{trimmedCode}</code>
            </pre>
          )}
        </div>
      ) : (
        <div className="p-6 text-center text-xs text-slate-400">Đang dựng sơ đồ tư duy lâm sàng...</div>
      )}

      {showCode && (
        <div className="border-t border-slate-200 dark:border-slate-800 p-3.5 bg-slate-950 text-slate-100 overflow-x-auto">
          <pre className="text-xs font-mono leading-relaxed m-0 whitespace-pre-wrap break-words">
            <code className="!bg-transparent !text-slate-100 !border-0 !p-0">{trimmedCode}</code>
          </pre>
        </div>
      )}

      {/* Fullscreen Zoom Lightbox (portaled to document.body to overlay sidebar cleanly) */}
      {lightboxOpen &&
        svg &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-xs flex flex-col p-4"
            onClick={() => setLightboxOpen(false)}
          >
            <div
              className="flex items-center justify-between gap-2 pb-3 max-w-6xl w-full mx-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Workflow className="w-4 h-4 text-rose-400" />
                Sơ đồ tư duy lâm sàng · Zoom {Math.round(zoomScale * 100)}%
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomScale((s) => Math.max(0.6, +(s - 0.2).toFixed(2)))}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  title="Thu nhỏ"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(1)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  100%
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale((s) => Math.min(2.4, +(s + 0.2).toFixed(2)))}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  title="Phóng to"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Đóng sơ đồ phóng to"
                  className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white ml-2 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              className="flex-1 max-w-6xl w-full mx-auto overflow-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  transform: `scale(${zoomScale})`,
                  transformOrigin: 'top left',
                  width: zoomScale > 1 ? `${Math.round(zoomScale * 100)}%` : '100%',
                }}
                className="transition-transform duration-150"
                dangerouslySetInnerHTML={{ __html: svg }}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
});
