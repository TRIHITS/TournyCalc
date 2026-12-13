import {
  CustomPosterStudioDoc,
  PosterAspectRatio,
  PosterCanvasBlock,
} from '../types/tournament';
import { downloadBlob, readFileAsText } from './platform';

export interface SavedBackdrop {
  id: string;
  name?: string;
  label: string;
  dataUrl: string;
  createdAt: string;
}

export interface TournyCalcBackdropLayoutConfig {
  aspectRatio: PosterAspectRatio;
  blocks: PosterCanvasBlock[];
  backdropBrightness: number;
  backdropVignette: number;
}

export interface TournyCalcBackdropPack {
  type: 'tournycalc-backdrop';
  name: string;
  dataUrl: string;
  layoutConfig?: TournyCalcBackdropLayoutConfig;
}

const SAVED_BACKDROPS_KEY = 'dag_esports_saved_backdrops_v1';
const IDB_DB_NAME = 'tournycalc_poster_backdrops_db';
const IDB_STORE_NAME = 'backdrops';
const IDB_VERSION = 1;

function isSafeBackdropImageSrc(src: unknown): src is string {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed || trimmed.length > 8_000_000) return false;
  if (
    /^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)
  ) {
    return true;
  }
  if (/^https?:\/\/[^\s"'<>]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}

function normalizeBackdropRecord(item: unknown): SavedBackdrop | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Partial<SavedBackdrop>;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (!isSafeBackdropImageSrc(raw.dataUrl)) return null;
  const displayName =
    (typeof raw.name === 'string' && raw.name.trim()) ||
    (typeof raw.label === 'string' && raw.label.trim()) ||
    'Saved Backdrop';
  return {
    id: raw.id,
    name: displayName.slice(0, 60),
    label: displayName.slice(0, 60),
    dataUrl: raw.dataUrl,
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt
        ? raw.createdAt
        : new Date().toISOString(),
  };
}

export function loadSavedBackdrops(): SavedBackdrop[] {
  try {
    const raw = localStorage.getItem(SAVED_BACKDROPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeBackdropRecord)
      .filter((item): item is SavedBackdrop => item !== null);
  } catch {
    return [];
  }
}

export function persistSavedBackdrops(list: SavedBackdrop[]): {
  ok: boolean;
  error?: string;
} {
  try {
    localStorage.setItem(SAVED_BACKDROPS_KEY, JSON.stringify(list));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'App storage is full. Remove an older saved backdrop to save a new one.',
    };
  }
}

function openBackdropDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_DB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function sortBackdropsNewestFirst(list: SavedBackdrop[]): SavedBackdrop[] {
  return [...list].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
}

export async function loadSavedBackdropsFromIdb(): Promise<SavedBackdrop[]> {
  const db = await openBackdropDb();
  if (!db) {
    return sortBackdropsNewestFirst(loadSavedBackdrops());
  }

  try {
    const records = await new Promise<SavedBackdrop[]>((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rawList = Array.isArray(req.result) ? req.result : [];
        resolve(
          rawList
            .map(normalizeBackdropRecord)
            .filter((item): item is SavedBackdrop => item !== null)
        );
      };
      req.onerror = () => resolve([]);
    });

    if (records.length === 0) {
      const legacy = loadSavedBackdrops();
      if (legacy.length > 0) {
        await new Promise<void>((resolve) => {
          const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
          const store = tx.objectStore(IDB_STORE_NAME);
          for (const item of legacy) {
            store.put(item);
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
        return sortBackdropsNewestFirst(legacy);
      }
    }

    return sortBackdropsNewestFirst(records);
  } finally {
    db.close();
  }
}

export async function saveBackdropToIdb(
  entry: SavedBackdrop
): Promise<SavedBackdrop[]> {
  const clean = normalizeBackdropRecord(entry);
  if (!clean) {
    return loadSavedBackdropsFromIdb();
  }

  const db = await openBackdropDb();
  if (!db) {
    const existing = loadSavedBackdrops().filter((item) => item.id !== clean.id);
    const next = sortBackdropsNewestFirst([clean, ...existing]);
    persistSavedBackdrops(next);
    return next;
  }

  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      store.put(clean);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }

  return loadSavedBackdropsFromIdb();
}

export async function deleteBackdropFromIdb(
  id: string
): Promise<SavedBackdrop[]> {
  const db = await openBackdropDb();
  if (!db) {
    const next = loadSavedBackdrops().filter((item) => item.id !== id);
    persistSavedBackdrops(next);
    return sortBackdropsNewestFirst(next);
  }

  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } finally {
    db.close();
  }

  return loadSavedBackdropsFromIdb();
}

export function formatBackdropLabel(filename?: string, fallbackIndex = 1): string {
  if (filename) {
    const base = filename
      .replace(/\.tourny\.json$/i, '')
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    if (base) {
      return base.slice(0, 32);
    }
  }
  return `Custom BG ${fallbackIndex}`;
}

export function extractLayoutConfig(
  doc: CustomPosterStudioDoc
): TournyCalcBackdropLayoutConfig {
  return {
    aspectRatio: doc.aspectRatio,
    blocks: doc.blocks,
    backdropBrightness: doc.backdropBrightness,
    backdropVignette: doc.backdropVignette,
  };
}

export async function shareBackdropPack(
  backdrop: SavedBackdrop,
  layoutConfig?: TournyCalcBackdropLayoutConfig
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const displayName = (backdrop.name || backdrop.label || 'TournyCalc Backdrop').trim();
  const pack: TournyCalcBackdropPack = {
    type: 'tournycalc-backdrop',
    name: displayName,
    dataUrl: backdrop.dataUrl,
    ...(layoutConfig ? { layoutConfig } : {}),
  };

  const slug =
    displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'tournycalc-backdrop';
  const filename = `${slug}.tourny.json`;
  const jsonText = JSON.stringify(pack);
  const blob = new Blob([jsonText], { type: 'application/json' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined'
  ) {
    try {
      const file = new File([blob], filename, { type: 'application/json' });
      const canShareFiles =
        typeof navigator.canShare !== 'function' ||
        navigator.canShare({ files: [file] });
      if (canShareFiles) {
        await navigator.share({
          files: [file],
          title: displayName,
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to file download if native file share is unsupported
    }
  }

  downloadBlob(blob, filename);
  return 'downloaded';
}

export async function parseSharedBackdropFile(
  file: File
): Promise<TournyCalcBackdropPack> {
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Shared backdrop file exceeds 12MB limit.');
  }
  const text = await readFileAsText(file);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Invalid file format. Please choose a valid .tourny.json backdrop file.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backdrop package.');
  }

  const raw = parsed as Partial<TournyCalcBackdropPack>;
  if (raw.type !== 'tournycalc-backdrop') {
    throw new Error('This file is not a TournyCalc backdrop package.');
  }

  if (!isSafeBackdropImageSrc(raw.dataUrl)) {
    throw new Error('Backdrop image data is missing or unsupported.');
  }

  const cleanName =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 60)
      : formatBackdropLabel(file.name, 1);

  let cleanLayout: TournyCalcBackdropLayoutConfig | undefined;
  if (raw.layoutConfig && typeof raw.layoutConfig === 'object') {
    const lc = raw.layoutConfig as Partial<TournyCalcBackdropLayoutConfig>;
    if (
      (lc.aspectRatio === '1:1' ||
        lc.aspectRatio === '9:16' ||
        lc.aspectRatio === '16:9') &&
      Array.isArray(lc.blocks)
    ) {
      cleanLayout = {
        aspectRatio: lc.aspectRatio,
        blocks: lc.blocks,
        backdropBrightness:
          typeof lc.backdropBrightness === 'number' &&
          Number.isFinite(lc.backdropBrightness)
            ? lc.backdropBrightness
            : 100,
        backdropVignette:
          typeof lc.backdropVignette === 'number' &&
          Number.isFinite(lc.backdropVignette)
            ? lc.backdropVignette
            : 48,
      };
    }
  }

  return {
    type: 'tournycalc-backdrop',
    name: cleanName,
    dataUrl: raw.dataUrl,
    ...(cleanLayout ? { layoutConfig: cleanLayout } : {}),
  };
}
