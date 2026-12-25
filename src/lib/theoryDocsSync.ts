import type { TheoryDocTab } from '@/types';

/**
 * Shared constants & tombstone-aware merge helpers for equal multi-tab theory pages.
 * Stored inside existing `lessons.theory_docs` JSONB array so no DB migration is required.
 */
export const MAIN_META_ID = '__main_meta__';
export const TAB_TOMBSTONES_ID = '__tab_tombstones__';

export type TabTombstoneMap = Record<string, string>; // tabId -> deletedAt ISO timestamp

function toMs(iso?: string | null): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}

export function isReservedMetaTabId(id: string): boolean {
  return id === MAIN_META_ID || id === TAB_TOMBSTONES_ID;
}

export function parseTabTombstones(docs?: TheoryDocTab[] | null): TabTombstoneMap {
  const result: TabTombstoneMap = {};
  if (!Array.isArray(docs)) return result;

  // Support legacy `__main_meta__` hidden flag as a tombstone for 'main'
  const mainMeta = docs.find((d) => d.id === MAIN_META_ID);
  if (mainMeta?.content === 'hidden') {
    result.main = mainMeta.updated_at || new Date(0).toISOString();
  }

  const raw = docs.find((d) => d.id === TAB_TOMBSTONES_ID);
  if (raw?.content) {
    try {
      const parsed = JSON.parse(raw.content) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) {
            const prev = result[k];
            if (!prev || toMs(v) >= toMs(prev)) {
              result[k] = v;
            }
          }
        }
      }
    } catch {
      // ignore malformed tombstone entry
    }
  }
  return result;
}

export function isMainTabDeleted(docs?: TheoryDocTab[] | null): boolean {
  const tombs = parseTabTombstones(docs);
  return Boolean(tombs.main);
}

export function getMainTabTitle(docs?: TheoryDocTab[] | null): string {
  if (!Array.isArray(docs)) return 'Bản chính';
  const meta = docs.find((d) => d.id === MAIN_META_ID);
  return meta?.title?.trim() || 'Bản chính';
}

export function getVisibleUserTabs(docs?: TheoryDocTab[] | null): TheoryDocTab[] {
  if (!Array.isArray(docs)) return [];
  const tombs = parseTabTombstones(docs);
  return docs.filter((d) => {
    if (!d || !d.id || isReservedMetaTabId(d.id)) return false;
    const deletedAt = tombs[d.id];
    if (deletedAt && toMs(deletedAt) >= toMs(d.updated_at)) return false;
    return true;
  });
}

export function upsertMainMetaInDocs(
  docs: TheoryDocTab[],
  patch: { title?: string; deletedAt?: string | null }
): TheoryDocTab[] {
  const now = new Date().toISOString();
  const prevMeta = docs.find((d) => d.id === MAIN_META_ID);
  const nextTitle = patch.title !== undefined ? patch.title : prevMeta?.title || 'Bản chính';
  const tombs = parseTabTombstones(docs);

  if (patch.deletedAt) {
    tombs.main = patch.deletedAt;
  } else if (patch.deletedAt === null) {
    delete tombs.main;
  }

  const nextMeta: TheoryDocTab = {
    id: MAIN_META_ID,
    title: nextTitle,
    content: tombs.main ? 'hidden' : '',
    updated_at: now,
  };

  const nextTombEntry: TheoryDocTab = {
    id: TAB_TOMBSTONES_ID,
    title: TAB_TOMBSTONES_ID,
    content: JSON.stringify(tombs),
    updated_at: now,
  };

  const filtered = docs.filter((d) => !isReservedMetaTabId(d.id));
  return [...filtered, nextMeta, nextTombEntry];
}

export function recordTabDeletionInDocs(docs: TheoryDocTab[], tabId: string): TheoryDocTab[] {
  const now = new Date().toISOString();
  if (tabId === 'main') {
    return upsertMainMetaInDocs(docs, { deletedAt: now });
  }
  const tombs = parseTabTombstones(docs);
  tombs[tabId] = now;
  const prevMeta = docs.find((d) => d.id === MAIN_META_ID);
  const kept = docs.filter((d) => d.id !== tabId && !isReservedMetaTabId(d.id));
  const out: TheoryDocTab[] = [...kept];
  if (prevMeta) out.push(prevMeta);
  out.push({
    id: TAB_TOMBSTONES_ID,
    title: TAB_TOMBSTONES_ID,
    content: JSON.stringify(tombs),
    updated_at: now,
  });
  return out;
}

/**
 * Merges local & cloud `theory_docs` by per-tab `updated_at` and tombstones so:
 * - Newer edits on either device win
 * - Deleted tabs (including `main`) stay deleted and never resurrect
 */
export function mergeTheoryDocsWithTombstones(
  localDocs?: TheoryDocTab[] | null,
  cloudDocs?: TheoryDocTab[] | null
): TheoryDocTab[] {
  const localArr = Array.isArray(localDocs) ? localDocs : [];
  const cloudArr = Array.isArray(cloudDocs) ? cloudDocs : [];
  if (localArr.length === 0 && cloudArr.length === 0) return [];

  // 1. Union tombstones keeping the latest deletedAt per tabId
  const localTombs = parseTabTombstones(localArr);
  const cloudTombs = parseTabTombstones(cloudArr);
  const mergedTombs: TabTombstoneMap = { ...localTombs };
  for (const [id, ts] of Object.entries(cloudTombs)) {
    if (!mergedTombs[id] || toMs(ts) >= toMs(mergedTombs[id])) {
      mergedTombs[id] = ts;
    }
  }

  // 2. Pick newer mainMeta
  const localMeta = localArr.find((d) => d.id === MAIN_META_ID);
  const cloudMeta = cloudArr.find((d) => d.id === MAIN_META_ID);
  let mergedMeta: TheoryDocTab | null = null;
  if (localMeta && cloudMeta) {
    mergedMeta = toMs(cloudMeta.updated_at) >= toMs(localMeta.updated_at) ? { ...cloudMeta } : { ...localMeta };
  } else if (cloudMeta) {
    mergedMeta = { ...cloudMeta };
  } else if (localMeta) {
    mergedMeta = { ...localMeta };
  }
  if (mergedTombs.main) {
    mergedMeta = {
      id: MAIN_META_ID,
      title: mergedMeta?.title || 'Bản chính',
      content: 'hidden',
      updated_at: mergedTombs.main,
    };
  }

  // 3. Merge regular tabs by id + updated_at, dropping any tombstoned tab
  const byId = new Map<string, TheoryDocTab>();
  for (const tab of [...localArr, ...cloudArr]) {
    if (!tab || !tab.id || isReservedMetaTabId(tab.id)) continue;
    const prev = byId.get(tab.id);
    if (!prev || toMs(tab.updated_at) >= toMs(prev.updated_at)) {
      byId.set(tab.id, tab);
    }
  }

  const result: TheoryDocTab[] = [];
  for (const [id, tab] of byId.entries()) {
    const deletedAt = mergedTombs[id];
    if (deletedAt && toMs(deletedAt) >= toMs(tab.updated_at)) continue;
    result.push(tab);
  }

  if (mergedMeta) result.push(mergedMeta);
  if (Object.keys(mergedTombs).length > 0) {
    const latestTombTs = Object.values(mergedTombs).reduce(
      (max, ts) => (toMs(ts) > toMs(max) ? ts : max),
      new Date(0).toISOString()
    );
    result.push({
      id: TAB_TOMBSTONES_ID,
      title: TAB_TOMBSTONES_ID,
      content: JSON.stringify(mergedTombs),
      updated_at: latestTombTs,
    });
  }

  return result;
}

export function mergeDeletedQuestionMaps(
  localMap?: Record<string, string> | null,
  cloudMap?: Record<string, string> | null
): Record<string, string> {
  const out: Record<string, string> = {};
  const add = (src?: Record<string, string> | null) => {
    if (!src || typeof src !== 'object') return;
    for (const [id, ts] of Object.entries(src)) {
      const key = String(id).trim();
      const val = typeof ts === 'string' && ts.trim() ? ts : new Date(0).toISOString();
      if (!key) continue;
      if (!out[key] || toMs(val) >= toMs(out[key])) {
        out[key] = val;
      }
    }
  };
  add(localMap);
  add(cloudMap);
  return out;
}
