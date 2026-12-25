/**
 * Zero-dependency, SSR-safe, timeout-safe IndexedDB key-value cache for heavy app data
 * (lessons, questions, progress, exam sessions, study activity).
 * Escapes iOS Safari's ~5 MB localStorage ceiling without blocking Cloud-First writes.
 */

const DB_NAME = 'hmu_prep_cache_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const IDB_TIMEOUT_MS = 3000;

let dbPromise: Promise<IDBDatabase | null> | null = null;
let persistRequested = false;

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function requestPersistentStorageOnce(): void {
  if (persistRequested || typeof navigator === 'undefined') return;
  persistRequested = true;
  try {
    const storageApi = navigator.storage;
    if (storageApi && typeof storageApi.persist === 'function') {
      storageApi.persist().catch(() => false);
    }
  } catch {
    // Ignore unsupported environments (e.g. Private Browsing)
  }
}

function withTimeout<T>(promise: Promise<T>, fallback: T, ms = IDB_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);

    promise
      .then((val) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  requestPersistentStorageOnce();

  if (dbPromise) return dbPromise;

  const rawOpen = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        } catch {
          // Ignore upgrade error; handled by onerror
        }
      };

      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          dbPromise = null;
        };
        db.onversionchange = () => {
          try {
            db.close();
          } catch {}
          dbPromise = null;
        };
        resolve(db);
      };

      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  dbPromise = withTimeout(rawOpen, null, IDB_TIMEOUT_MS).then((db) => {
    if (!db) dbPromise = null;
    return db;
  });

  return dbPromise;
}

export async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openCacheDb();
    if (!db) return null;

    const op = new Promise<T | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          const res = req.result as T | undefined;
          resolve(res === undefined ? null : res);
        };
        req.onerror = () => resolve(null);
        tx.onabort = () => resolve(null);
      } catch {
        dbPromise = null;
        resolve(null);
      }
    });

    return await withTimeout(op, null, IDB_TIMEOUT_MS);
  } catch {
    return null;
  }
}

export async function idbSet(key: string, value: unknown): Promise<boolean> {
  try {
    const db = await openCacheDb();
    if (!db) return false;

    const op = new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        dbPromise = null;
        resolve(false);
      }
    });

    return await withTimeout(op, false, IDB_TIMEOUT_MS);
  } catch {
    return false;
  }
}

export async function idbRemove(key: string): Promise<boolean> {
  try {
    const db = await openCacheDb();
    if (!db) return false;

    const op = new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        dbPromise = null;
        resolve(false);
      }
    });

    return await withTimeout(op, false, IDB_TIMEOUT_MS);
  } catch {
    return false;
  }
}

export async function idbEstimateMb(): Promise<number | null> {
  if (typeof navigator === 'undefined') return null;
  try {
    const storageApi = navigator.storage;
    if (!storageApi || typeof storageApi.estimate !== 'function') return null;
    const est = await withTimeout(storageApi.estimate(), null, IDB_TIMEOUT_MS);
    if (!est || typeof est.usage !== 'number') return null;
    return Number((est.usage / (1024 * 1024)).toFixed(2));
  } catch {
    return null;
  }
}
