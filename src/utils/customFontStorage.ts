export interface CustomFontRecord {
  id: string;
  family: string;
  fileName: string;
  dataUrl: string;
  createdAt: string;
}

const DB_NAME = 'tournycalc_custom_fonts_db';
const STORE_NAME = 'fonts';
const DB_VERSION = 1;
const loadedFamilies = new Set<string>();

function openFontDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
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

function sanitizeFontFamilyName(fileName: string): string {
  const base = fileName
    .replace(/\.(ttf|otf|woff2?)$/i, '')
    .replace(/[^a-zA-Z0-9\s_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (base || 'Custom Esports Font').slice(0, 36);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer | null {
  try {
    const comma = dataUrl.indexOf(',');
    if (comma === -1) return null;
    const b64 = dataUrl.slice(comma + 1);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  } catch {
    return null;
  }
}

export async function registerCustomFontFace(
  record: CustomFontRecord
): Promise<boolean> {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined') {
    return false;
  }
  if (loadedFamilies.has(record.family)) {
    return true;
  }
  try {
    const buf = dataUrlToArrayBuffer(record.dataUrl);
    if (!buf) return false;
    const face = new FontFace(record.family, buf, {
      weight: '100 900',
      style: 'normal',
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
    loadedFamilies.add(record.family);
    return true;
  } catch {
    return false;
  }
}

export async function loadCustomFontsFromIdb(): Promise<CustomFontRecord[]> {
  const db = await openFontDb();
  if (!db) return [];
  try {
    const records = await new Promise<CustomFontRecord[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        resolve(
          list.filter(
            (r): r is CustomFontRecord =>
              Boolean(r) &&
              typeof r.id === 'string' &&
              typeof r.family === 'string' &&
              typeof r.dataUrl === 'string'
          )
        );
      };
      req.onerror = () => resolve([]);
    });

    await Promise.allSettled(records.map((rec) => registerCustomFontFace(rec)));
    return records.sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  } finally {
    db.close();
  }
}

export async function importCustomFontFile(
  file: File
): Promise<{ record: CustomFontRecord; list: CustomFontRecord[] }> {
  if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) {
    throw new Error('Please upload a .ttf, .otf, or .woff font file.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Font file exceeds 8MB size limit.');
  }

  const buffer = await file.arrayBuffer();
  const family = sanitizeFontFamilyName(file.name);
  const b64 = arrayBufferToBase64(buffer);
  const mime = file.name.toLowerCase().endsWith('.otf')
    ? 'font/otf'
    : 'font/ttf';
  const dataUrl = `data:${mime};base64,${b64}`;

  const record: CustomFontRecord = {
    id: `font-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    family,
    fileName: file.name,
    dataUrl,
    createdAt: new Date().toISOString(),
  };

  const ok = await registerCustomFontFace(record);
  if (!ok) {
    throw new Error('Browser could not parse this font file.');
  }

  const db = await openFontDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }

  const list = await loadCustomFontsFromIdb();
  return { record, list };
}

export async function deleteCustomFontFromIdb(
  id: string
): Promise<CustomFontRecord[]> {
  const db = await openFontDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } finally {
      db.close();
    }
  }
  return loadCustomFontsFromIdb();
}
