import {
  findBackdropPresetById,
  findThemePresetById,
  getBackdropDataUrl,
  themePresetToTrihitsPalette,
} from './posterPresets';
import { TrihitsBackdrop, TRIHITS_BACKDROPS } from './trihitsMedia';

export const DAG_LOGO = './assets/aistudio/100249-cleaned_c372c4be.png';

export type PresetEmblemId = 'none' | 'dag' | 'shield' | 'flame' | 'skull' | 'crown' | 'bolt';

export interface PresetEmblem {
  id: Exclude<PresetEmblemId, 'none'>;
  label: string;
  dataUrl: string;
}

const makeSvgDataUrl = (bg: string, body: string): string =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="18" fill="${bg}"/>${body}</svg>`
  );

export const PRESET_EMBLEMS: PresetEmblem[] = [
  {
    id: 'dag',
    label: 'D.A.G Crest',
    dataUrl: DAG_LOGO,
  },
  {
    id: 'shield',
    label: 'Gold Shield',
    dataUrl: makeSvgDataUrl(
      '#1e293b',
      "<path d='M50 15 L80 28 V52 C80 72 50 86 50 86 C50 86 20 72 20 52 V28 Z' fill='#f59e0b'/>"
    ),
  },
  {
    id: 'flame',
    label: 'Fire Squad',
    dataUrl: makeSvgDataUrl(
      '#291515',
      "<path d='M52 15 C65 35 78 45 72 68 C68 82 55 88 45 88 C30 88 22 74 26 58 C29 46 38 40 40 30 C44 38 48 40 52 15 Z' fill='#ef4444'/>"
    ),
  },
  {
    id: 'skull',
    label: 'Reaper Skull',
    dataUrl: makeSvgDataUrl(
      '#18181b',
      "<circle cx='50' cy='45' r='26' fill='#e2e8f0'/><rect x='38' y='62' width='24' height='18' rx='4' fill='#e2e8f0'/><circle cx='40' cy='45' r='6' fill='#090d16'/><circle cx='60' cy='45' r='6' fill='#090d16'/>"
    ),
  },
  {
    id: 'crown',
    label: 'Royal Crown',
    dataUrl: makeSvgDataUrl(
      '#1e1b4b',
      "<path d='M20 70 L25 32 L42 50 L50 25 L58 50 L75 32 L80 70 Z' fill='#facc15'/>"
    ),
  },
  {
    id: 'bolt',
    label: 'Thunder Bolt',
    dataUrl: makeSvgDataUrl(
      '#0f2a3d',
      "<path d='M56 12 L28 54 H48 L42 88 L72 44 H52 Z' fill='#38bdf8'/>"
    ),
  },
];

export const EMBLEM_BY_ID: Record<Exclude<PresetEmblemId, 'none'>, string> = {
  dag: PRESET_EMBLEMS[0].dataUrl,
  shield: PRESET_EMBLEMS[1].dataUrl,
  flame: PRESET_EMBLEMS[2].dataUrl,
  skull: PRESET_EMBLEMS[3].dataUrl,
  crown: PRESET_EMBLEMS[4].dataUrl,
  bolt: PRESET_EMBLEMS[5].dataUrl,
};

export interface TrihitsThemePalette {
  id: string;
  label: string;
  swatch: string;
  bgStart: string;
  bgMid?: string;
  bgEnd: string;
  glowColor?: string;
  glowPos?: 'top-left' | 'top-right' | 'top-center' | 'bottom-center';
  pattern?: 'dots' | 'snow' | 'stripes' | 'diagonal' | 'mountains' | 'pines' | 'pumpkins' | 'graves';
  pa: string; // accent / border
  pt: string; // primary text
  row: string;
  rowAlt: string;
  th: string;
  thc: string;
  tot: string;
  totc: string;
  bd: string;
  h1: string;
  r1: string;
  r1c: string;
  cssBackground: string;
}

export const TRIHITS_THEMES: TrihitsThemePalette[] = [
  {
    id: 'inferno',
    label: 'Bermuda Inferno',
    swatch: '#e11d2a',
    bgStart: '#4a0707',
    bgMid: '#1a0306',
    bgEnd: '#7a4a06',
    glowColor: 'rgba(230,57,70,0.45)',
    glowPos: 'top-left',
    pa: '#fbbf24',
    pt: '#ffffff',
    row: 'rgba(130,16,24,0.78)',
    rowAlt: 'rgba(95,12,20,0.78)',
    th: '#fbbf24',
    thc: '#4a0707',
    tot: '#f59e0b',
    totc: '#1a0306',
    bd: 'rgba(255,255,255,0.12)',
    h1: '#ffffff',
    r1: '#fbbf24',
    r1c: '#2a0505',
    cssBackground:
      'radial-gradient(circle at 15% 0,#c1121f,transparent 50%),radial-gradient(circle at 100% 20%,#e63946,transparent 40%),linear-gradient(180deg,#4a0707,#1a0306 75%,#7a4a06)',
  },
  {
    id: 'alpine',
    label: 'Alpine Frost',
    swatch: '#8b7fd1',
    bgStart: '#f1eefb',
    bgMid: '#dce6f9',
    bgEnd: '#e9dff5',
    pa: '#8b7fd1',
    pt: '#15131f',
    row: 'rgba(255,255,255,0.82)',
    rowAlt: 'rgba(241,238,251,0.82)',
    th: 'rgba(139,127,209,0.22)',
    thc: '#3b3754',
    tot: '#7ee8d8',
    totc: '#0f1a2b',
    bd: 'rgba(120,110,180,0.22)',
    h1: '#15131f',
    r1: '#14121f',
    r1c: '#ffffff',
    cssBackground: 'linear-gradient(160deg,#f1eefb,#dce6f9 60%,#e9dff5)',
  },
  {
    id: 'purgatory',
    label: 'Purgatory Night',
    swatch: '#3d2a6b',
    bgStart: '#2b1a52',
    bgMid: '#3d2a6b',
    bgEnd: '#1a0f33',
    glowColor: 'rgba(240,138,36,0.45)',
    glowPos: 'top-right',
    pa: '#c99a4a',
    pt: '#f5ecd6',
    row: '#3a2a63',
    rowAlt: '#312257',
    th: 'rgba(201,154,74,0.25)',
    thc: '#f4c56a',
    tot: '#e59a2a',
    totc: '#1d1033',
    bd: '#8a6a3a',
    h1: '#f5ecd6',
    r1: '#4c3585',
    r1c: '#ffd98a',
    cssBackground:
      'radial-gradient(circle at 85% 8%,#f08a24 0,#c2611a 6%,transparent 14%),linear-gradient(180deg,#2b1a52,#3d2a6b 55%,#1a0f33)',
  },
  {
    id: 'kalahari',
    label: 'Kalahari Dusk',
    swatch: '#d9822b',
    bgStart: '#f6c177',
    bgMid: '#d9822b',
    bgEnd: '#7a3b0f',
    pa: '#fff1cc',
    pt: '#2a1405',
    row: 'rgba(255,241,204,0.85)',
    rowAlt: 'rgba(250,230,185,0.85)',
    th: 'rgba(42,20,5,0.88)',
    thc: '#ffd98a',
    tot: '#2a1405',
    totc: '#ffd98a',
    bd: 'rgba(42,20,5,0.2)',
    h1: '#2a1405',
    r1: '#2a1405',
    r1c: '#ffd98a',
    cssBackground: 'linear-gradient(170deg,#f6c177,#d9822b 55%,#7a3b0f)',
  },
  {
    id: 'nexterra',
    label: 'Nexterra Neon',
    swatch: '#22d3ee',
    bgStart: '#07142b',
    bgEnd: '#0a0f1f',
    glowColor: 'rgba(14,165,183,0.35)',
    glowPos: 'top-right',
    pa: '#22d3ee',
    pt: '#e6faff',
    row: 'rgba(14,40,70,0.85)',
    rowAlt: 'rgba(11,31,56,0.85)',
    th: 'rgba(34,211,238,0.18)',
    thc: '#22d3ee',
    tot: '#22d3ee',
    totc: '#04101f',
    bd: 'rgba(34,211,238,0.25)',
    h1: '#e6faff',
    r1: '#0e7490',
    r1c: '#ffffff',
    cssBackground:
      'radial-gradient(circle at 80% 0,#0ea5b7,transparent 45%),linear-gradient(180deg,#07142b,#0a0f1f)',
  },
  {
    id: 'sunset',
    label: 'Bermuda Sunset',
    swatch: '#c2417b',
    bgStart: '#2a0f3d',
    bgMid: '#c2417b',
    bgEnd: '#ff9e4a',
    pattern: 'mountains',
    pa: '#ffb36b',
    pt: '#ffffff',
    row: 'rgba(20,8,34,0.75)',
    rowAlt: 'rgba(28,12,46,0.75)',
    th: 'rgba(255,179,107,0.28)',
    thc: '#ffd9b0',
    tot: '#ff9e4a',
    totc: '#2a0f3d',
    bd: 'rgba(255,255,255,0.15)',
    h1: '#ffffff',
    r1: '#ff9e4a',
    r1c: '#2a0f3d',
    cssBackground:
      `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 30' preserveAspectRatio='none'><path d='M0 30V18L15 8L28 20L45 4L62 22L78 10L100 24V30Z' fill='%23140822'/></svg>") bottom/100% 30% no-repeat,linear-gradient(180deg,#2a0f3d,#c2417b 50%,#ff9e4a 90%)`,
  },
  {
    id: 'pines',
    label: 'Alpine Pines',
    swatch: '#0f3d33',
    bgStart: '#0b2a2a',
    bgMid: '#0f3d33',
    bgEnd: '#07140f',
    pattern: 'pines',
    pa: '#7cffb2',
    pt: '#eafff4',
    row: 'rgba(5,26,20,0.8)',
    rowAlt: 'rgba(7,34,26,0.8)',
    th: 'rgba(124,255,178,0.2)',
    thc: '#7cffb2',
    tot: '#2dd4bf',
    totc: '#04140f',
    bd: 'rgba(124,255,178,0.25)',
    h1: '#eafff4',
    r1: '#0f766e',
    r1c: '#ffffff',
    cssBackground:
      `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 20' preserveAspectRatio='none'><path d='M0 20L6 4L12 20L18 7L25 20L32 3L40 20L48 8L55 20L63 2L71 20L78 6L86 20L93 5L100 20Z' fill='%23051a14'/></svg>") bottom/100% 22% no-repeat,linear-gradient(180deg,#0b2a2a,#0f3d33 60%,#07140f)`,
  },
  {
    id: 'gold',
    label: 'Booyah Gold',
    swatch: '#fbbf24',
    bgStart: '#1a1a1a',
    bgEnd: '#000000',
    pattern: 'diagonal',
    pa: '#fbbf24',
    pt: '#ffffff',
    row: 'rgba(30,30,30,0.9)',
    rowAlt: 'rgba(22,22,22,0.9)',
    th: '#fbbf24',
    thc: '#111111',
    tot: '#f59e0b',
    totc: '#111111',
    bd: 'rgba(251,191,36,0.3)',
    h1: '#fbbf24',
    r1: '#f59e0b',
    r1c: '#111111',
    cssBackground:
      'repeating-linear-gradient(135deg,rgba(251,191,36,0.09) 0 14px,transparent 14px 28px),linear-gradient(180deg,#1a1a1a,#000)',
  },
  {
    id: 'venom',
    label: 'Cobra Venom',
    swatch: '#a3e635',
    bgStart: '#050a05',
    bgEnd: '#050a05',
    glowColor: 'rgba(31,74,18,0.8)',
    glowPos: 'top-center',
    pattern: 'dots',
    pa: '#a3e635',
    pt: '#f0ffd9',
    row: 'rgba(10,24,8,0.88)',
    rowAlt: 'rgba(15,32,12,0.88)',
    th: 'rgba(163,230,53,0.2)',
    thc: '#a3e635',
    tot: '#84cc16',
    totc: '#061204',
    bd: 'rgba(163,230,53,0.25)',
    h1: '#a3e635',
    r1: '#65a30d',
    r1c: '#ffffff',
    cssBackground:
      'radial-gradient(circle,rgba(163,230,53,0.2) 1.5px,transparent 2px) 0 0/22px 22px,radial-gradient(circle at 50% 0,#1f4a12,transparent 60%),#050a05',
  },
  {
    id: 'arctic',
    label: 'Arctic Ice',
    swatch: '#8ec9f5',
    bgStart: '#dff3ff',
    bgMid: '#8ec9f5',
    bgEnd: '#3b7fc4',
    pattern: 'snow',
    pa: '#072a4a',
    pt: '#072a4a',
    row: 'rgba(255,255,255,0.82)',
    rowAlt: 'rgba(232,246,255,0.82)',
    th: 'rgba(7,42,74,0.88)',
    thc: '#bfe6ff',
    tot: '#072a4a',
    totc: '#bfe6ff',
    bd: 'rgba(7,42,74,0.2)',
    h1: '#072a4a',
    r1: '#072a4a',
    r1c: '#ffffff',
    cssBackground:
      'radial-gradient(circle,rgba(255,255,255,0.7) 1.5px,transparent 2.5px) 0 0/34px 34px,linear-gradient(160deg,#dff3ff,#8ec9f5 60%,#3b7fc4)',
  },
  {
    id: 'magma',
    label: 'Magma Core',
    swatch: '#ff6a00',
    bgStart: '#0d0202',
    bgEnd: '#1a0402',
    glowColor: 'rgba(255,106,0,0.45)',
    glowPos: 'bottom-center',
    pa: '#ff8a3d',
    pt: '#fff1e6',
    row: 'rgba(30,5,5,0.82)',
    rowAlt: 'rgba(42,8,8,0.82)',
    th: 'rgba(255,138,61,0.25)',
    thc: '#ffb37a',
    tot: '#ff6a00',
    totc: '#1a0202',
    bd: 'rgba(255,138,61,0.3)',
    h1: '#ffb37a',
    r1: '#ff6a00',
    r1c: '#ffffff',
    cssBackground:
      'radial-gradient(circle at 50% 110%,#ff6a00,#b3130f 35%,transparent 65%),#0d0202',
  },
  {
    id: 'xmas',
    label: 'Christmas Eve',
    swatch: '#14532d',
    bgStart: '#0b2f1e',
    bgMid: '#14532d',
    bgEnd: '#7f1d1d',
    pattern: 'snow',
    pa: '#fcd34d',
    pt: '#ffffff',
    row: 'rgba(5,46,22,0.84)',
    rowAlt: 'rgba(8,60,30,0.84)',
    th: 'rgba(220,38,38,0.45)',
    thc: '#fecaca',
    tot: '#dc2626',
    totc: '#ffffff',
    bd: 'rgba(252,211,77,0.3)',
    h1: '#ffffff',
    r1: '#f59e0b',
    r1c: '#3b0a0a',
    cssBackground:
      `radial-gradient(circle,rgba(255,255,255,0.55) 1.5px,transparent 2.5px) 0 0/30px 30px,url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 20' preserveAspectRatio='none'><path d='M0 20L8 6L16 20L24 4L32 20L40 8L48 20L58 3L68 20L76 7L84 20L92 5L100 20Z' fill='%23052e16'/></svg>") bottom/100% 22% no-repeat,linear-gradient(180deg,#0b2f1e,#14532d 60%,#7f1d1d)`,
  },
  {
    id: 'santa',
    label: 'Santa Red',
    swatch: '#b91c1c',
    bgStart: '#b91c1c',
    bgEnd: '#7f1d1d',
    pattern: 'snow',
    pa: '#ffffff',
    pt: '#ffffff',
    row: 'rgba(110,15,15,0.86)',
    rowAlt: 'rgba(92,12,12,0.86)',
    th: '#166534',
    thc: '#ffffff',
    tot: '#22c55e',
    totc: '#ffffff',
    bd: 'rgba(255,255,255,0.25)',
    h1: '#ffffff',
    r1: '#ffffff',
    r1c: '#b91c1c',
    cssBackground:
      'radial-gradient(circle,rgba(255,255,255,0.6) 1.5px,transparent 2.5px) 0 0/28px 28px,linear-gradient(180deg,#b91c1c,#7f1d1d)',
  },
  {
    id: 'pumpkin',
    label: 'Pumpkin Patch',
    swatch: '#f97316',
    bgStart: '#0f0a1e',
    bgMid: '#2a1442',
    bgEnd: '#1a0a0a',
    glowColor: 'rgba(251,191,36,0.35)',
    glowPos: 'top-right',
    pattern: 'pumpkins',
    pa: '#f97316',
    pt: '#fff7ed',
    row: 'rgba(15,10,30,0.82)',
    rowAlt: 'rgba(25,16,44,0.82)',
    th: 'rgba(249,115,22,0.25)',
    thc: '#fdba74',
    tot: '#f97316',
    totc: '#1a0a05',
    bd: 'rgba(249,115,22,0.3)',
    h1: '#fb923c',
    r1: '#f97316',
    r1c: '#1a0a05',
    cssBackground:
      `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 14' preserveAspectRatio='none'><ellipse cx='15' cy='10' rx='9' ry='6' fill='%23f97316'/><ellipse cx='45' cy='11' rx='11' ry='7' fill='%23ea580c'/><ellipse cx='80' cy='10' rx='10' ry='6.5' fill='%23f97316'/></svg>") bottom/100% 14% no-repeat,radial-gradient(circle at 85% 8%,#fde68a 0,#fbbf24 5%,transparent 10%),linear-gradient(180deg,#0f0a1e,#2a1442 70%,#1a0a0a)`,
  },
  {
    id: 'grave',
    label: 'Graveyard Fog',
    swatch: '#3a4152',
    bgStart: '#1b1f2e',
    bgMid: '#3a4152',
    bgEnd: '#12141c',
    glowColor: 'rgba(229,231,235,0.25)',
    glowPos: 'top-right',
    pattern: 'graves',
    pa: '#9ae6b4',
    pt: '#f1f5f9',
    row: 'rgba(10,10,18,0.8)',
    rowAlt: 'rgba(18,18,28,0.8)',
    th: 'rgba(154,230,180,0.2)',
    thc: '#9ae6b4',
    tot: '#34d399',
    totc: '#07110b',
    bd: 'rgba(154,230,180,0.25)',
    h1: '#e2e8f0',
    r1: '#10b981',
    r1c: '#04130c',
    cssBackground:
      `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 20' preserveAspectRatio='none'><path d='M6 20V8Q6 3 11 3Q16 3 16 8V20ZM40 20V10Q40 6 44 6Q48 6 48 10V20ZM74 20V7Q74 2 79 2Q84 2 84 7V20Z' fill='%230a0a12'/></svg>") bottom/100% 22% no-repeat,radial-gradient(circle at 80% 8%,#e5e7eb 0,#cbd5e1 4%,transparent 9%),linear-gradient(180deg,#1b1f2e,#3a4152 70%,#12141c)`,
  },
  {
    id: 'booyah',
    label: 'Booyah Orange',
    swatch: '#ff7a00',
    bgStart: '#ff9a1f',
    bgMid: '#ff5a00',
    bgEnd: '#b83200',
    pattern: 'stripes',
    pa: '#ffffff',
    pt: '#ffffff',
    row: 'rgba(60,15,0,0.75)',
    rowAlt: 'rgba(46,12,0,0.75)',
    th: 'rgba(255,255,255,0.92)',
    thc: '#b83200',
    tot: '#ffffff',
    totc: '#b83200',
    bd: 'rgba(255,255,255,0.25)',
    h1: '#ffffff',
    r1: '#1a0800',
    r1c: '#ffb347',
    cssBackground:
      'linear-gradient(135deg,rgba(255,255,255,0.1) 25%,transparent 25% 50%,rgba(255,255,255,0.1) 50% 75%,transparent 75%) 0 0/40px 40px,linear-gradient(160deg,#ff9a1f,#ff5a00 55%,#b83200)',
  },
  {
    id: 'diamond',
    label: 'Diamond Royale',
    swatch: '#38bdf8',
    bgStart: '#0a1230',
    bgEnd: '#050816',
    glowColor: 'rgba(14,165,233,0.35)',
    glowPos: 'top-left',
    pa: '#38bdf8',
    pt: '#eaf6ff',
    row: 'rgba(10,20,60,0.82)',
    rowAlt: 'rgba(8,16,48,0.82)',
    th: 'rgba(56,189,248,0.2)',
    thc: '#7dd3fc',
    tot: '#38bdf8',
    totc: '#050816',
    bd: 'rgba(56,189,248,0.28)',
    h1: '#7dd3fc',
    r1: '#0ea5e9',
    r1c: '#ffffff',
    cssBackground:
      'radial-gradient(circle at 20% 0,#0ea5e9,transparent 45%),radial-gradient(circle at 100% 60%,#7c3aed,transparent 45%),linear-gradient(180deg,#0a1230,#050816)',
  },
  {
    id: 'elite',
    label: 'Elite Pass',
    swatch: '#8b2fe0',
    bgStart: '#2a0a52',
    bgEnd: '#12042b',
    glowColor: 'rgba(139,47,224,0.45)',
    glowPos: 'top-center',
    pa: '#fbbf24',
    pt: '#ffffff',
    row: 'rgba(30,10,60,0.86)',
    rowAlt: 'rgba(22,7,48,0.86)',
    th: '#fbbf24',
    thc: '#2a0a52',
    tot: '#f59e0b',
    totc: '#2a0a52',
    bd: 'rgba(251,191,36,0.3)',
    h1: '#fbbf24',
    r1: '#fbbf24',
    r1c: '#2a0a52',
    cssBackground:
      'radial-gradient(circle at 50% 0,#8b2fe0,transparent 55%),linear-gradient(180deg,#2a0a52,#12042b)',
  },
];

export const PHOTO_BACKDROP_THEME_BASE: Omit<TrihitsThemePalette, 'id' | 'label' | 'swatch'> = {
  bgStart: '#0b0f1a',
  bgEnd: '#050810',
  pa: '#fbbf24',
  pt: '#ffffff',
  row: 'rgba(11,15,26,0.72)',
  rowAlt: 'rgba(17,24,39,0.72)',
  th: 'rgba(11,15,26,0.82)',
  thc: '#fbbf24',
  tot: '#f59e0b',
  totc: '#1a0306',
  bd: 'rgba(255,255,255,0.16)',
  h1: '#ffffff',
  r1: '#f59e0b',
  r1c: '#1a0306',
  cssBackground: '#0b0f1a',
};

export function resolveBackdrop(themeId?: string): TrihitsBackdrop | undefined {
  if (!themeId) return undefined;
  const preset = findBackdropPresetById(themeId);
  if (preset) {
    return {
      id: preset.id,
      label: preset.label,
      dataUrl: getBackdropDataUrl(preset),
    };
  }
  return TRIHITS_BACKDROPS.find((b) => b.id === themeId);
}

export function resolveThemePalette(themeId: string): TrihitsThemePalette {
  const legacyFound = TRIHITS_THEMES.find((t) => t.id === themeId);
  if (legacyFound) return legacyFound;
  const presetTheme = findThemePresetById(themeId);
  if (presetTheme) {
    return themePresetToTrihitsPalette(presetTheme);
  }
  const backdropPreset = findBackdropPresetById(themeId);
  if (backdropPreset) {
    const isLight = Boolean(backdropPreset.lightSurface);
    return {
      id: backdropPreset.id,
      label: backdropPreset.label,
      swatch: backdropPreset.primary,
      bgStart: backdropPreset.bgStart,
      bgEnd: backdropPreset.bgEnd,
      glowColor: backdropPreset.glow,
      glowPos: 'top-center',
      pa: backdropPreset.primary,
      pt: isLight ? '#0f172a' : '#f8fafc',
      row: backdropPreset.surfaceTint,
      rowAlt: backdropPreset.surfaceTint,
      th: backdropPreset.surfaceTint,
      thc: isLight ? '#0f172a' : backdropPreset.primary,
      tot: backdropPreset.primary,
      totc: isLight ? '#ffffff' : '#0b0f19',
      bd: `${backdropPreset.primary}44`,
      h1: isLight ? '#0f172a' : '#ffffff',
      r1: backdropPreset.primary,
      r1c: isLight ? '#ffffff' : '#0b0f19',
      cssBackground: `linear-gradient(180deg, ${backdropPreset.bgStart}, ${backdropPreset.bgEnd})`,
    };
  }
  const img = resolveBackdrop(themeId);
  return {
    id: themeId,
    label: img?.label ?? 'Custom Backdrop',
    swatch: '#f59e0b',
    ...PHOTO_BACKDROP_THEME_BASE,
  };
}

export { TRIHITS_BACKDROPS };
export type { TrihitsBackdrop };
