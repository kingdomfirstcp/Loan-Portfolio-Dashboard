import { PortfolioDataset } from '../types/portfolio';

const DB_NAME = 'kfc_portfolio_cache_v1';
const STORE_NAME = 'datasets';
const ACTIVE_UPLOAD_KEY = 'active_upload';
const WORKSPACE_CLEARED_SESSION_KEY = 'kfc_workspace_cleared_v1';

export interface CachedPortfolioEntry {
  dataset: PortfolioDataset;
  cachedAt: string;
}

function openCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open portfolio cache.'));
  });
}

export async function saveUploadedDatasetToCache(dataset: PortfolioDataset): Promise<CachedPortfolioEntry> {
  const entry: CachedPortfolioEntry = {
    dataset,
    cachedAt: new Date().toISOString(),
  };

  const db = await openCacheDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(entry, ACTIVE_UPLOAD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to write dataset to browser cache.'));
      tx.onabort = () => reject(tx.error ?? new Error('Cache write transaction aborted.'));
    });
  } finally {
    db.close();
  }

  return entry;
}

export async function loadUploadedDatasetFromCache(): Promise<CachedPortfolioEntry | null> {
  try {
    const db = await openCacheDb();
    try {
      const result = await new Promise<CachedPortfolioEntry | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(ACTIVE_UPLOAD_KEY);
        req.onsuccess = () => resolve((req.result as CachedPortfolioEntry | undefined) ?? null);
        req.onerror = () => reject(req.error ?? new Error('Failed to read dataset from browser cache.'));
      });

      if (!result || !result.dataset || !Array.isArray(result.dataset.filesLoaded) || result.dataset.filesLoaded.length === 0) {
        return null;
      }
      return result;
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function clearUploadedDatasetCache(): Promise<void> {
  try {
    const db = await openCacheDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(ACTIVE_UPLOAD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to clear browser cache.'));
      });
    } finally {
      db.close();
    }
  } catch {
    // Ignore IndexedDB cleanup errors if storage is blocked
  }

  // Also release any Cache Storage entries if present
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // Ignore Cache API errors in restricted contexts
  }
}

export function isWorkspaceCleared(): boolean {
  try {
    return window.sessionStorage.getItem(WORKSPACE_CLEARED_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function setWorkspaceCleared(cleared: boolean): void {
  try {
    if (cleared) {
      window.sessionStorage.setItem(WORKSPACE_CLEARED_SESSION_KEY, '1');
    } else {
      window.sessionStorage.removeItem(WORKSPACE_CLEARED_SESSION_KEY);
    }
  } catch {
    // Ignore sessionStorage errors
  }
}
