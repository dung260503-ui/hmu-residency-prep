import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  CoreCatalogMeta,
  CoreCatalogSnapshot,
  CoreLessonEntry,
  Lesson,
  Question,
} from '@/types';

const CORE_BUCKET = 'medical-images';
const CORE_FILE_PREFIX = 'hmu-core-master-';
const CORE_LOCAL_KEY = 'hmu_prep_core_catalog_v1';

export function buildCoreCatalogSnapshot(
  lessons: Lesson[],
  questions: Question[],
  ownerEmail: string
): CoreCatalogSnapshot {
  const nowIso = new Date().toISOString();
  // Strip all personal learning state (user_notes, status, checklist, counters, uncertain flag)
  // so every Student starts fresh on Admin's authoritative Core content!
  const coreLessons: CoreLessonEntry[] = lessons
    .filter((l) => Boolean(l.theory_markdown?.trim() || l.clinical_pearls?.trim() || l.is_custom))
    .map((l) => ({
      stt: l.stt,
      lesson_code: l.lesson_code,
      block_code: l.block_code,
      title: l.title,
      theory_markdown: l.theory_markdown || '',
      clinical_pearls: l.clinical_pearls || '',
      is_custom: Boolean(l.is_custom),
      custom_module_name: l.custom_module_name,
      updated_at: l.updated_at || nowIso,
    }));

  const coreQuestions: Question[] = questions.map((q) => ({
    ...q,
    is_core: true,
  }));

  return {
    version: nowIso,
    published_at: nowIso,
    owner_email: ownerEmail,
    lessons: coreLessons,
    questions: coreQuestions,
  };
}

export function extractCoreMeta(snapshot: CoreCatalogSnapshot | null): CoreCatalogMeta | null {
  if (!snapshot) return null;
  return {
    version: snapshot.version,
    published_at: snapshot.published_at,
    owner_email: snapshot.owner_email,
    lesson_count: snapshot.lessons.length,
    theory_count: snapshot.lessons.filter((l) => Boolean(l.theory_markdown?.trim())).length,
    question_count: snapshot.questions.length,
  };
}

export function saveLocalCoreSnapshot(snapshot: CoreCatalogSnapshot): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(CORE_LOCAL_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // ignore storage quota errors on very large catalogs
  }
}

export function readLocalCoreSnapshot(): CoreCatalogSnapshot | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(CORE_LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CoreCatalogSnapshot;
    if (!parsed || !Array.isArray(parsed.lessons) || !Array.isArray(parsed.questions)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Admin publishes the immutable Core Master Catalog to Supabase Storage (`medical-images` public bucket)
 * under Admin's own UID folder so ANY Student account (including another Gmail on another device)
 * automatically inherits Admin's authoritative lessons & questions as Read-Only Core!
 */
export async function publishCoreCatalogToCloud(
  client: SupabaseClient,
  adminUserId: string,
  snapshot: CoreCatalogSnapshot
): Promise<{ ok: boolean; error?: string; publicUrl?: string }> {
  saveLocalCoreSnapshot(snapshot);

  const ts = Date.now();
  const filePath = `${adminUserId}/${CORE_FILE_PREFIX}${ts}.json`;
  const jsonText = JSON.stringify(snapshot);
  const blob = new Blob([jsonText], { type: 'application/json' });

  // Upload with application/json first; fallback to text/plain if bucket enforces MIME restrictions
  let uploadErr: { message?: string } | null = null;
  const firstAttempt = await client.storage.from(CORE_BUCKET).upload(filePath, blob, {
    contentType: 'application/json',
    cacheControl: '60',
    upsert: false,
  });
  if (firstAttempt.error) {
    const fallbackBlob = new Blob([jsonText], { type: 'text/plain' });
    const secondAttempt = await client.storage.from(CORE_BUCKET).upload(filePath, fallbackBlob, {
      contentType: 'text/plain',
      cacheControl: '60',
      upsert: false,
    });
    if (secondAttempt.error) {
      uploadErr = secondAttempt.error;
    }
  }

  if (uploadErr) {
    return {
      ok: false,
      error: uploadErr.message || 'Không thể tải Bản cứng Core lên Supabase Storage.',
    };
  }

  // Clean up previous core snapshot files in Admin's folder to keep storage tidy
  try {
    const { data: existingFiles } = await client.storage
      .from(CORE_BUCKET)
      .list(adminUserId, { limit: 100 });
    if (Array.isArray(existingFiles)) {
      const oldCorePaths = existingFiles
        .filter(
          (f) =>
            f.name.startsWith(CORE_FILE_PREFIX) &&
            f.name.endsWith('.json') &&
            `${adminUserId}/${f.name}` !== filePath
        )
        .map((f) => `${adminUserId}/${f.name}`);
      if (oldCorePaths.length > 0) {
        await client.storage.from(CORE_BUCKET).remove(oldCorePaths);
      }
    }
  } catch {
    // non-fatal cleanup
  }

  const { data: urlData } = client.storage.from(CORE_BUCKET).getPublicUrl(filePath);
  return { ok: true, publicUrl: urlData?.publicUrl };
}

/**
 * Fetches the newest Admin-published Core Master Catalog from Supabase Storage (`medical-images`),
 * falling back to local cache if offline.
 */
export async function fetchLatestCoreCatalog(
  client: SupabaseClient | null
): Promise<CoreCatalogSnapshot | null> {
  if (!client) {
    return readLocalCoreSnapshot();
  }

  try {
    const { data: topEntries, error: rootErr } = await client.storage
      .from(CORE_BUCKET)
      .list('', { limit: 50 });

    if (rootErr || !Array.isArray(topEntries)) {
      return readLocalCoreSnapshot();
    }

    const candidates: Array<{ path: string; ts: number }> = [];

    // Check root-level files too just in case
    for (const entry of topEntries) {
      if (entry.name.startsWith(CORE_FILE_PREFIX) && entry.name.endsWith('.json')) {
        const tsMatch = entry.name.match(/(\d+)\.json$/);
        candidates.push({
          path: entry.name,
          ts: tsMatch ? Number(tsMatch[1]) : 0,
        });
      }
    }

    // List user folders (Admin's UID folder contains hmu-core-master-<ts>.json)
    const folders = topEntries.filter((e) => !e.id && e.name && !e.name.includes('.'));
    await Promise.all(
      folders.map(async (folder) => {
        const { data: files } = await client.storage
          .from(CORE_BUCKET)
          .list(folder.name, { limit: 50 });
        if (!Array.isArray(files)) return;
        for (const f of files) {
          if (f.name.startsWith(CORE_FILE_PREFIX) && f.name.endsWith('.json')) {
            const tsMatch = f.name.match(/(\d+)\.json$/);
            candidates.push({
              path: `${folder.name}/${f.name}`,
              ts: tsMatch ? Number(tsMatch[1]) : 0,
            });
          }
        }
      })
    );

    if (candidates.length === 0) {
      return readLocalCoreSnapshot();
    }

    candidates.sort((a, b) => b.ts - a.ts);
    const latest = candidates[0];
    const { data: urlData } = client.storage.from(CORE_BUCKET).getPublicUrl(latest.path);
    if (!urlData?.publicUrl) return readLocalCoreSnapshot();

    const res = await fetch(`${urlData.publicUrl}?v=${latest.ts}`, { cache: 'no-store' });
    if (!res.ok) return readLocalCoreSnapshot();
    const parsed = (await res.json()) as CoreCatalogSnapshot;
    if (!parsed || !Array.isArray(parsed.lessons) || !Array.isArray(parsed.questions)) {
      return readLocalCoreSnapshot();
    }

    // Mark every Core question explicitly as is_core: true
    const normalized: CoreCatalogSnapshot = {
      ...parsed,
      questions: parsed.questions.map((q) => ({ ...q, is_core: true })),
    };
    saveLocalCoreSnapshot(normalized);
    return normalized;
  } catch {
    return readLocalCoreSnapshot();
  }
}
