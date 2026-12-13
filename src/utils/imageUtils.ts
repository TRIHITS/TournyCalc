export const DAG_LOGO_PATH = './assets/aistudio/100249-cleaned_c372c4be.png';
export const DAG_LOGO_SENTINEL = '__DAG_LOGO__';

export function resolvePosterLogoSrc(value?: string): string | null {
  if (!value) return null;
  if (value === DAG_LOGO_SENTINEL) return DAG_LOGO_PATH;
  return value;
}

/**
 * Fits and resizes a squad logo into a 270x270 PNG/WebP for crisp badges & large posters.
 */
export function compressTeamLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read logo image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const size = 270;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        if (natW > 0 && natH > 0) {
          const pad = 6;
          const maxBox = size - pad * 2;
          const scale = Math.min(maxBox / natW, maxBox / natH);
          const drawW = Math.max(1, Math.round(natW * scale));
          const drawH = Math.max(1, Math.round(natH * scale));
          const dx = Math.round((size - drawW) / 2);
          const dy = Math.round((size - drawH) / 2);
          ctx.drawImage(img, dx, dy, drawW, drawH);
        } else {
          ctx.drawImage(img, 6, 6, size - 12, size - 12);
        }
        const png = canvas.toDataURL('image/png');
        // Fallback to WebP if PNG exceeds 36KB to keep Firestore docs compact
        if (png.length > 36000) {
          resolve(canvas.toDataURL('image/webp', 0.82));
        } else {
          resolve(png);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Resizes an organizer / poster crest logo proportionally to fit within 300x300.
 */
export function compressPosterLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read poster logo file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const maxDim = 300;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const png = canvas.toDataURL('image/png');
        if (png.length > 180000) {
          resolve(canvas.toDataURL('image/webp', 0.85));
        } else {
          resolve(png);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Resizes custom poster backgrounds to max 1000px width JPEG (0.75 quality) to keep Firestore documents well under 1MB.
 */
export function compressPosterBackground(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read background image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid background image format.'));
      img.onload = () => {
        const maxWidth = 1000;
        const scale = Math.min(1, maxWidth / img.width);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.75);
        if (dataUrl.length > 480000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.58);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Resizes an uploaded transparent character cutout PNG/WebP proportionally (max 640px) while preserving alpha channel.
 */
export function compressCharacterCutout(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read character PNG file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid character image format.'));
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const png = canvas.toDataURL('image/png');
        if (png.length > 420000) {
          resolve(canvas.toDataURL('image/webp', 0.88));
        } else {
          resolve(png);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

