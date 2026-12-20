export type ViewportMode = 'desktop' | 'mobile';

export interface ViewportModeOption {
  id: ViewportMode;
  label: string;
}

export const VIEWPORT_MODE_STORAGE_KEY = 'dag_viewport_mode_v1';

export const VIEWPORT_MODE_OPTIONS: ViewportModeOption[] = [
  { id: 'desktop', label: 'Desktop' },
  { id: 'mobile', label: 'Mobile' },
];

export function isValidViewportMode(value: unknown): value is ViewportMode {
  return value === 'desktop' || value === 'mobile';
}

export function loadSavedViewportMode(): ViewportMode {
  if (typeof window === 'undefined') return 'desktop';
  try {
    const saved = window.localStorage.getItem(VIEWPORT_MODE_STORAGE_KEY);
    if (isValidViewportMode(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'desktop';
}

export function saveViewportMode(mode: ViewportMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VIEWPORT_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
}

export function applyViewportModeToDocument(mode: ViewportMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-viewport-mode', mode);
}
