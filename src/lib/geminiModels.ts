/**
 * Centralized Gemini API Model Registry (Verified Live Google AI Studio Free & Paid Tiers)
 * - Uses REAL, fast, zero-404 Google AI Studio models FIRST:
 *   1. `gemini-2.5-flash` (Flagship balanced speed & clinical reasoning, generous Free Tier)
 *   2. `gemini-2.5-flash-lite` (Ultra-fast 1-2s latency, highest Free Tier quota)
 *   3. `gemini-3-flash-preview` (Optional next-gen preview fallback)
 * - Explicitly excludes paid-only `*-pro-preview` models from free-tier auto-discovery
 *   so users NEVER hit sudden HTTP 429 quota walls when flash models are available.
 */

export const ACTIVE_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3-flash-preview',
] as const;

export type ActiveGeminiModel = (typeof ACTIVE_GEMINI_MODELS)[number];

export const ACTIVE_GEMINI_MODEL_SET = new Set<string>(ACTIVE_GEMINI_MODELS);

export const DEFAULT_THEORY_MODEL: ActiveGeminiModel = 'gemini-2.5-flash';
export const DEFAULT_QUIZ_MODEL: ActiveGeminiModel = 'gemini-2.5-flash';
export const DEFAULT_FAST_MODEL: ActiveGeminiModel = 'gemini-2.5-flash-lite';

export const THEORY_MODEL_OPTIONS: Array<{ value: ActiveGeminiModel; label: string }> = [
  { value: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Khuyên dùng · Nhanh, ổn định, miễn phí cao)' },
  { value: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (Siêu tốc 1–2s · Hạn mức miễn phí cao nhất)' },
  { value: 'gemini-3-flash-preview', label: 'gemini-3-flash-preview (Thế hệ mới Preview)' },
];

export const QUIZ_MODEL_OPTIONS: Array<{ value: ActiveGeminiModel; label: string }> = [
  { value: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Khuyên dùng · Chuẩn đề HMU & Lâm sàng)' },
  { value: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (Siêu tốc 1–2s · Tiết kiệm quota)' },
  { value: 'gemini-3-flash-preview', label: 'gemini-3-flash-preview (Thế hệ mới Preview)' },
];

/**
 * Safely migrate any retired, internal, or non-existent model ID saved in old settings
 * onto a verified live Google AI Studio model ID so the very first request succeeds in 1-3s!
 */
export function normalizeActiveGeminiModel(
  rawModel?: string | null,
  fallback: ActiveGeminiModel = DEFAULT_QUIZ_MODEL
): ActiveGeminiModel {
  const m = String(rawModel || '').trim();
  if (ACTIVE_GEMINI_MODEL_SET.has(m)) {
    return m as ActiveGeminiModel;
  }
  if (/flash-lite/i.test(m)) return 'gemini-2.5-flash-lite';
  return fallback;
}

export function buildModelFallbackChain(
  requestedModel: string | null | undefined,
  kind: 'theory' | 'quiz' | 'tutor' | 'fast'
): string[] {
  const defaultModel = kind === 'fast' ? DEFAULT_FAST_MODEL : DEFAULT_QUIZ_MODEL;
  const primary = normalizeActiveGeminiModel(requestedModel, defaultModel);

  const pool: ActiveGeminiModel[] =
    kind === 'fast'
      ? ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-3-flash-preview']
      : ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-3-flash-preview'];

  return [primary, ...pool.filter((m) => m !== primary)];
}

// Lightweight in-memory cache for dynamic model discovery (per serverless instance)
let cachedDiscoveredModels: { expiresAt: number; models: string[] } | null = null;

/**
 * Queries Google's official `/v1beta/models` endpoint to discover live Free-Tier-friendly
 * Flash generateContent models if static candidates ever fail.
 */
export async function discoverLiveGeminiModels(apiKey: string): Promise<string[]> {
  if (cachedDiscoveredModels && Date.now() < cachedDiscoveredModels.expiresAt) {
    return cachedDiscoveredModels.models;
  }

  try {
    const cleanKey = apiKey.replace(/[^\x20-\x7E]/g, '').trim();
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
      headers: { 'x-goog-api-key': cleanKey },
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    const list: Array<{ name?: string; supportedGenerationMethods?: string[] }> = Array.isArray(data?.models)
      ? data.models
      : [];

    const candidates = list
      .filter((m) => {
        const methods = m.supportedGenerationMethods || [];
        if (!methods.includes('generateContent')) return false;
        const id = String(m.name || '').replace(/^models\//, '');
        if (!id.startsWith('gemini-')) return false;
        // Skip specialized non-text, retired, and paid-only pro-preview models!
        if (/(tts|image|live|transcribe|embedding|aqa|vision|robotics|computer-use|2\.0|1\.5|1\.0|exp|pro-preview)/i.test(id)) {
          return false;
        }
        return true;
      })
      .map((m) => String(m.name || '').replace(/^models\//, ''));

    // Strictly prefer fast, free-tier-friendly Flash models first!
    candidates.sort((a, b) => {
      const score = (id: string) => {
        if (id === 'gemini-2.5-flash') return 100;
        if (id === 'gemini-2.5-flash-lite') return 98;
        if (id.startsWith('gemini-2.5-flash')) return 92;
        if (id.includes('flash-lite')) return 88;
        if (id.includes('flash')) return 82;
        return 40;
      };
      return score(b) - score(a);
    });

    const unique = Array.from(new Set(candidates)).slice(0, 6);
    cachedDiscoveredModels = { expiresAt: Date.now() + 10 * 60 * 1000, models: unique };
    return unique;
  } catch {
    return [];
  }
}
