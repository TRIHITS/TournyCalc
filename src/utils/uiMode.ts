export type TournyUiMode =
  | 'battery'
  | 'liquid'
  | 'cyber'
  | 'amoled'
  | 'daylight';

export interface UiModeOption {
  id: TournyUiMode;
  label: string;
}

export const UI_MODE_STORAGE_KEY = 'dag_ui_mode_v1';

export const UI_MODE_OPTIONS: UiModeOption[] = [
  { id: 'battery', label: 'Battery Saver' },
  { id: 'liquid', label: 'Ambient Mode' },
  { id: 'cyber', label: 'Cyber HUD' },
  { id: 'amoled', label: 'AMOLED Black' },
  { id: 'daylight', label: 'Daylight' },
];

export function isValidUiMode(value: unknown): value is TournyUiMode {
  return (
    value === 'battery' ||
    value === 'liquid' ||
    value === 'cyber' ||
    value === 'amoled' ||
    value === 'daylight'
  );
}

export function loadSavedUiMode(): TournyUiMode {
  if (typeof window === 'undefined') return 'battery';
  try {
    const saved = window.localStorage.getItem(UI_MODE_STORAGE_KEY);
    if (isValidUiMode(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'battery';
}

export function saveUiMode(mode: TournyUiMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UI_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
}

export function applyUiModeToDocument(mode: TournyUiMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-ui-mode', mode);
  root.removeAttribute('data-liquid-glow');
  root.style.colorScheme = mode === 'daylight' ? 'light' : 'dark';
}
