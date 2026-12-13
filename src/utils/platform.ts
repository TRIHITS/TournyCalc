/**
 * Cross-platform browser utilities supporting Android 7+, iOS 13+, Windows 7+, macOS, and Linux.
 */

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy for older browsers / restricted contexts
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.readAsText(file);
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const isBase64 = header.includes(';base64');

    if (isBase64) {
      const binary = atob(body);
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    }
    return new Blob([decodeURIComponent(body)], { type: mime });
  } catch {
    return null;
  }
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const blob = dataUrlToBlob(dataUrl);
  if (blob) {
    downloadBlob(blob, filename);
    return;
  }
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export interface DeviceCapabilities {
  tier: 'modern' | 'compat';
  supportsNativeShare: boolean;
  supportsClipboardApi: boolean;
  supportsModernViewport: boolean;
  supportsBackdropBlur: boolean;
  supportsServiceWorker: boolean;
}

export function getDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      tier: 'modern',
      supportsNativeShare: false,
      supportsClipboardApi: false,
      supportsModernViewport: true,
      supportsBackdropBlur: true,
      supportsServiceWorker: false,
    };
  }

  const cssSupports =
    typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
      ? CSS.supports.bind(CSS)
      : () => false;

  const supportsModernViewport = cssSupports('height', '100dvh');
  const supportsBackdropBlur =
    cssSupports('backdrop-filter', 'blur(8px)') ||
    cssSupports('-webkit-backdrop-filter', 'blur(8px)');
  const supportsClipboardApi =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.clipboard && typeof navigator.clipboard.writeText === 'function');
  const supportsNativeShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';
  const supportsServiceWorker =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    window.location.protocol !== 'file:' &&
    window.isSecureContext !== false &&
    !isOfflineReviewBuild();

  const cores =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 4;
  const hasModernPromises = typeof Promise !== 'undefined' && 'allSettled' in Promise;

  const isModern =
    supportsModernViewport &&
    supportsBackdropBlur &&
    hasModernPromises &&
    cores >= 2;

  return {
    tier: isModern ? 'modern' : 'compat',
    supportsNativeShare,
    supportsClipboardApi,
    supportsModernViewport,
    supportsBackdropBlur,
    supportsServiceWorker,
  };
}

export async function shareDataUrlFile(
  dataUrl: string,
  filename: string,
  title: string
): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }
  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return false;
  try {
    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    if (!navigator.canShare({ files: [file] })) {
      return false;
    }
    await navigator.share({ title, files: [file] });
    return true;
  } catch {
    return false;
  }
}

export function isOfflineReviewBuild(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { __DAG_OFFLINE_REVIEW_BUILD__?: boolean })
        .__DAG_OFFLINE_REVIEW_BUILD__
    )
  );
}

export function isStaticBundle(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { __DAG_STATIC_BUNDLE__?: boolean })
        .__DAG_STATIC_BUNDLE__
    )
  );
}

