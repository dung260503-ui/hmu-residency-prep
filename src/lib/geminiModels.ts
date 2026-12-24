/**
 * Centralized Gemini API Model Registry (Verified Live Google AI Studio Free & Paid Tiers — Late 2026)
 * - Removes retired `gemini-2.5-*` hardcoded list and defaults to active Gemini 3.x models:
 *   1. `gemini-3.8-flash` (Current flagship Flash workhorse, strong clinical reasoning, Free & Paid Tier)
 *   2. `gemini-3.5-flash-lite` (Official replacement for gemini-2.5-flash, fast & highest Free Tier quota)
 *   3. `gemini-3.6-flash` (Stable high-throughput Flash model)
 *   4. `gemini-3.1-flash-lite` (Ultra-lightweight Free Tier fallback)
 * - Also preserves any valid custom `gemini-*` model ID entered or dynamically discovered by the user!
 */

export const ACTIVE_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
] as const;

export type ActiveGeminiModel = (typeof ACTIVE_GEMINI_MODELS)[number];

export const ACTIVE_GEMINI_MODEL_SET = new Set<string>(ACTIVE_GEMINI_MODELS);

export const DEFAULT_THEORY_MODEL: string = 'gemini-3.8-flash';
export const DEFAULT_QUIZ_MODEL: string = 'gemini-3.8-flash';
export const DEFAULT_FAST_MODEL: string = 'gemini-3.5-flash-lite';

export interface GeminiModelOption {
  value: string;
  label: string;
  supportsGrounding?: boolean;
}

export const THEORY_MODEL_OPTIONS: GeminiModelOption[] = [
  {
    value: 'gemini-3.8-flash',
    label: 'gemini-3.8-flash (Mặc định · Cân bằng tốc độ & tư duy lâm sàng)',
    supportsGrounding: true,
  },
  {
    value: 'gemini-3.5-flash-lite',
    label: 'gemini-3.5-flash-lite (Siêu tốc · Hạn mức Free Tier cao)',
    supportsGrounding: true,
  },
  {
    value: 'gemini-3.6-flash',
    label: 'gemini-3.6-flash (Ổn định · Đa phương thức & JSON chuẩn)',
    supportsGrounding: true,
  },
  {
    value: 'gemini-3.1-flash-lite',
    label: 'gemini-3.1-flash-lite (Nhẹ · Tiết kiệm quota tối đa)',
    supportsGrounding: false,
  },
];

export const QUIZ_MODEL_OPTIONS: GeminiModelOption[] = [
  {
    value: 'gemini-3.8-flash',
    label: 'gemini-3.8-flash (Mặc định · Chuẩn đề BSNT HMU & Lâm sàng)',
    supportsGrounding: true,
  },
  {
    value: 'gemini-3.5-flash-lite',
    label: 'gemini-3.5-flash-lite (Siêu tốc · Tối ưu tạo đề theo đợt)',
    supportsGrounding: true,
  },
  {
    value: 'gemini-3.6-flash',
    label: 'gemini-3.6-flash (Ổn định · Chuẩn JSON Schema)',
    supportsGrounding: true,
  },
  {
    value: 'gemini-3.1-flash-lite',
    label: 'gemini-3.1-flash-lite (Nhẹ · Tiết kiệm quota)',
    supportsGrounding: false,
  },
];

const RETIRED_MODEL_RE =
  /^gemini-(?:1\.0|1\.5|2\.0|2\.5)(?:$|[-_])/i;

const NON_TEXT_OR_UNSUPPORTED_MODEL_RE =
  /(?:tts|image|imagen|veo|lyria|audio|live|duplex|transcribe|embedding|aqa|vision|robotics|computer-use|decision|nano-banana|genie)/i;

/**
 * Checks whether a model ID is a valid text/JSON generation model (custom or built-in)
 * and NOT one of the retired 1.x / 2.0 / 2.5 IDs or non-text specialized endpoints.
 */
export function isValidCustomTextGeminiModel(modelId?: string | null): boolean {
  const m = String(modelId || '').trim().replace(/^models\//i, '');
  if (!m || m.length < 5 || m.length > 90) return false;
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(m)) return false;
  if (RETIRED_MODEL_RE.test(m)) return false;
  if (NON_TEXT_OR_UNSUPPORTED_MODEL_RE.test(m)) return false;
  return true;
}

/**
 * Checks whether a model supports Google Search Grounding (`tools: [{ google_search: {} }]`)
 * in `generateContent`. Excludes Gemma, ultra-lite/legacy, and specialized non-search models.
 */
export function modelSupportsGoogleSearchGrounding(modelId?: string | null): boolean {
  const m = String(modelId || '').trim().replace(/^models\//i, '').toLowerCase();
  if (!m.startsWith('gemini-')) return false;
  if (NON_TEXT_OR_UNSUPPORTED_MODEL_RE.test(m)) return false;
  if (/(?:gemma|1\.0|1\.5|2\.0|flash-8b)/i.test(m)) return false;
  return true;
}

/**
 * Safely migrates any retired `gemini-2.5-*` / `2.0` / `1.5` model saved in old settings
 * onto an active Gemini model while preserving any valid custom or API-loaded model ID!
 */
export function normalizeActiveGeminiModel(
  rawModel?: string | null,
  fallback: string = DEFAULT_QUIZ_MODEL
): string {
  const m = String(rawModel || '').trim().replace(/^models\//i, '');
  if (!m) return fallback;

  if (ACTIVE_GEMINI_MODEL_SET.has(m)) {
    return m;
  }

  // Migrate retired gemini-2.5-* / 2.0-* / 1.5-* automatically
  if (RETIRED_MODEL_RE.test(m)) {
    if (/flash-lite/i.test(m)) return DEFAULT_FAST_MODEL;
    return DEFAULT_QUIZ_MODEL;
  }

  // Preserve user's custom or API-discovered text/JSON model ID!
  if (isValidCustomTextGeminiModel(m)) {
    return m;
  }

  return fallback;
}

export function buildModelFallbackChain(
  requestedModel: string | null | undefined,
  kind: 'theory' | 'quiz' | 'tutor' | 'fast'
): string[] {
  const defaultModel = kind === 'fast' ? DEFAULT_FAST_MODEL : DEFAULT_QUIZ_MODEL;
  const primary = normalizeActiveGeminiModel(requestedModel, defaultModel);

  const pool: string[] =
    kind === 'fast'
      ? ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.1-flash-lite']
      : ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'];

  return [primary, ...pool.filter((m) => m !== primary)];
}

export interface DiscoveredGeminiModelInfo {
  id: string;
  displayName: string;
  description?: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  supportsGrounding: boolean;
}

// Lightweight in-memory cache keyed by short key fingerprint (per serverless instance)
const cachedModelsByKey = new Map<string, { expiresAt: number; items: DiscoveredGeminiModelInfo[] }>();

function scoreTextGeminiModel(id: string): number {
  const lower = id.toLowerCase();
  if (lower === 'gemini-3.8-flash') return 120;
  if (lower === 'gemini-3.5-flash-lite') return 116;
  if (lower === 'gemini-3.6-flash') return 112;
  if (lower === 'gemini-helium') return 110;
  if (lower === 'gemini-3.1-flash-lite') return 106;
  if (lower.startsWith('gemini-4-') && lower.includes('flash')) return 105;
  if (lower.startsWith('gemini-3.') && lower.includes('flash-lite')) return 100;
  if (lower.startsWith('gemini-3.') && lower.includes('flash')) return 98;
  if (lower.startsWith('gemini-4-')) return 92;
  if (lower.startsWith('gemini-3')) return 88;
  if (lower.includes('flash')) return 80;
  return 50;
}

/**
 * Fetches all live text/JSON-capable models directly from Google Gemini API (`/v1beta/models`)
 * using the user's saved `GEMINI_API_KEY`. Strictly filters to models supporting `generateContent`
 * for text/JSON and excludes retired `gemini-2.5-*` / `2.0` / `1.5` and non-text models.
 */
export async function fetchAvailableTextGeminiModels(
  apiKey: string,
  opts?: { bypassCache?: boolean }
): Promise<{ ok: boolean; models: DiscoveredGeminiModelInfo[]; status?: number; error?: string }> {
  const cleanKey = apiKey.replace(/[^\x20-\x7E]/g, '').trim();
  if (!cleanKey) {
    return { ok: false, models: [], status: 400, error: 'Thiếu GEMINI_API_KEY.' };
  }

  const cacheKey = `${cleanKey.slice(0, 6)}:${cleanKey.slice(-4)}:${cleanKey.length}`;
  if (!opts?.bypassCache) {
    const hit = cachedModelsByKey.get(cacheKey);
    if (hit && Date.now() < hit.expiresAt) {
      return { ok: true, models: hit.items };
    }
  }

  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
      headers: { 'x-goog-api-key': cleanKey },
      cache: 'no-store',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const rawMsg = String(data?.error?.message || `Google Gemini API trả về HTTP ${res.status}`);
      return { ok: false, models: [], status: res.status, error: rawMsg };
    }

    const rawList: Array<{
      name?: string;
      displayName?: string;
      description?: string;
      inputTokenLimit?: number;
      outputTokenLimit?: number;
      supportedGenerationMethods?: string[];
    }> = Array.isArray(data?.models) ? data.models : [];

    const byId = new Map<string, DiscoveredGeminiModelInfo>();

    for (const item of rawList) {
      const methods = Array.isArray(item.supportedGenerationMethods)
        ? item.supportedGenerationMethods
        : [];
      if (!methods.includes('generateContent')) continue;

      const id = String(item.name || '').replace(/^models\//i, '').trim();
      if (!id.startsWith('gemini-')) continue;
      if (RETIRED_MODEL_RE.test(id)) continue;
      if (NON_TEXT_OR_UNSUPPORTED_MODEL_RE.test(id)) continue;
      if (/(?:customtools|cyber)/i.test(id)) continue;
      // Require reasonable output token capacity for structured JSON / medical responses
      if (typeof item.outputTokenLimit === 'number' && item.outputTokenLimit < 2048) continue;

      if (!byId.has(id)) {
        byId.set(id, {
          id,
          displayName: String(item.displayName || id).trim(),
          description: item.description ? String(item.description).trim() : undefined,
          inputTokenLimit: typeof item.inputTokenLimit === 'number' ? item.inputTokenLimit : undefined,
          outputTokenLimit: typeof item.outputTokenLimit === 'number' ? item.outputTokenLimit : undefined,
          supportsGrounding: modelSupportsGoogleSearchGrounding(id),
        });
      }
    }

    const sorted = Array.from(byId.values()).sort(
      (a, b) => scoreTextGeminiModel(b.id) - scoreTextGeminiModel(a.id) || a.id.localeCompare(b.id)
    );

    cachedModelsByKey.set(cacheKey, {
      expiresAt: Date.now() + 10 * 60 * 1000,
      items: sorted,
    });

    return { ok: true, models: sorted };
  } catch (err) {
    return {
      ok: false,
      models: [],
      status: 502,
      error: err instanceof Error ? err.message : 'Không thể kết nối Google Gemini API.',
    };
  }
}

/**
 * Queries Google's `/v1beta/models` endpoint for automatic runtime fallback when static candidates fail.
 */
export async function discoverLiveGeminiModels(apiKey: string): Promise<string[]> {
  const res = await fetchAvailableTextGeminiModels(apiKey);
  if (!res.ok || res.models.length === 0) return [];
  // Prefer Flash / Flash-Lite models first for fast automatic failover
  const flashFirst = [
    ...res.models.filter((m) => /flash|helium/i.test(m.id)),
    ...res.models.filter((m) => !/flash|helium/i.test(m.id)),
  ];
  return flashFirst.map((m) => m.id).slice(0, 8);
}
