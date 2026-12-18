import {
  CustomPosterStudioDoc,
  PosterAspectRatio,
  PosterBlockFont,
  PosterBlockType,
  PosterCanvasBlock,
  PosterConfig,
  PosterImageFilters,
  PosterSlotGridPreset,
  PosterTextEffect,
  SavedPosterTemplate,
  Tournament,
} from '../types/tournament';
import { TRIHITS_BACKDROPS } from '../data/trihitsMedia';
import { TRIHITS_THEMES, TrihitsThemePalette } from '../data/trihitsAssets';
import {
  findBackdropPresetById,
  getBackdropDataUrl,
  POSTER_BACKDROPS_60,
  POSTER_THEMES_60,
  themePresetToTrihitsPalette,
  type BackdropCategory,
} from '../data/posterPresets';

export const DEFAULT_IMAGE_FILTERS: PosterImageFilters = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
  sepia: false,
  removeBg: false,
  removeBgColor: '#ffffff',
  removeBgDistance: 16,
};

export function normalizeImageFilters(
  raw?: Partial<PosterImageFilters>,
  fallbackBrightness = 0
): PosterImageFilters {
  const b = Number(raw?.brightness);
  const c = Number(raw?.contrast);
  const s = Number(raw?.saturation);
  const bl = Number(raw?.blur);
  const dist = Number(raw?.removeBgDistance);
  return {
    brightness: Math.max(
      -100,
      Math.min(100, Number.isFinite(b) ? Math.round(b) : fallbackBrightness)
    ),
    contrast: Math.max(-100, Math.min(100, Number.isFinite(c) ? Math.round(c) : 0)),
    saturation: Math.max(-100, Math.min(100, Number.isFinite(s) ? Math.round(s) : 0)),
    blur: Math.max(0, Math.min(100, Number.isFinite(bl) ? Math.round(bl) : 0)),
    sepia: Boolean(raw?.sepia),
    removeBg: Boolean(raw?.removeBg),
    removeBgColor:
      typeof raw?.removeBgColor === 'string' && raw.removeBgColor.trim()
        ? raw.removeBgColor.trim()
        : '#ffffff',
    removeBgDistance: Math.max(
      1,
      Math.min(60, Number.isFinite(dist) ? Math.round(dist) : 16)
    ),
  };
}

export const STUDIO_CANVAS_DIMS: Record<
  PosterAspectRatio,
  { width: number; height: number; exportScale: number; label: string }
> = {
  '1:1': { width: 800, height: 800, exportScale: 1.5, label: '1:1 Square' },
  '9:16': { width: 600, height: 1066, exportScale: 1.8, label: '9:16 Story' },
  '16:9': { width: 1066, height: 600, exportScale: 1.8, label: '16:9 Wide' },
};

export interface SlotGridPresetMeta {
  id: PosterSlotGridPreset;
  cols: number;
  rows: number;
  maxSlots: number;
  label: string;
}

export const SLOT_GRID_PRESETS: SlotGridPresetMeta[] = [
  { id: '3x4', cols: 3, rows: 4, maxSlots: 12, label: '3x4 Grid (12 Teams)' },
  { id: '4x3', cols: 4, rows: 3, maxSlots: 12, label: '4x3 Grid (12 Teams)' },
  { id: '4x4', cols: 4, rows: 4, maxSlots: 16, label: '4x4 Grid (16 Teams)' },
  { id: '6x2', cols: 6, rows: 2, maxSlots: 12, label: '6x2 Grid (12 Teams)' },
  { id: '6x3', cols: 6, rows: 3, maxSlots: 18, label: '6x3 Grid (18 Teams)' },
  { id: '6x4', cols: 6, rows: 4, maxSlots: 24, label: '6x4 Grid (24 Teams)' },
];

export function getSlotGridConfig(
  preset?: PosterSlotGridPreset
): SlotGridPresetMeta {
  return (
    SLOT_GRID_PRESETS.find((p) => p.id === preset) ?? SLOT_GRID_PRESETS[0]
  );
}

export interface StudioFontOption {
  id: PosterBlockFont;
  label: string;
  group: 'Broadcast' | 'Sci-Fi' | 'Royal/Gothic' | 'Comic/Clean';
}

export const STUDIO_FONTS: StudioFontOption[] = [
  // Broadcast & Condensed (7)
  { id: 'Anton', label: 'Anton', group: 'Broadcast' },
  { id: 'Bebas Neue', label: 'Bebas Neue', group: 'Broadcast' },
  { id: 'Oswald', label: 'Oswald', group: 'Broadcast' },
  { id: 'Teko', label: 'Teko', group: 'Broadcast' },
  { id: 'Barlow Condensed', label: 'Barlow Condensed', group: 'Broadcast' },
  { id: 'Russo One', label: 'Russo One', group: 'Broadcast' },
  { id: 'Chakra Petch', label: 'Chakra Petch', group: 'Broadcast' },
  // Sci-Fi & Mecha HUD (5)
  { id: 'Orbitron', label: 'Orbitron', group: 'Sci-Fi' },
  { id: 'Rajdhani', label: 'Rajdhani', group: 'Sci-Fi' },
  { id: 'Exo 2', label: 'Exo 2', group: 'Sci-Fi' },
  { id: 'Audiowide', label: 'Audiowide', group: 'Sci-Fi' },
  { id: 'Share Tech Mono', label: 'Share Tech Mono', group: 'Sci-Fi' },
  // Royal, Gothic & Brush (5)
  { id: 'Cinzel', label: 'Cinzel', group: 'Royal/Gothic' },
  { id: 'Playfair Display', label: 'Playfair Display', group: 'Royal/Gothic' },
  { id: 'Metal Mania', label: 'Metal Mania', group: 'Royal/Gothic' },
  { id: 'Creepster', label: 'Creepster', group: 'Royal/Gothic' },
  { id: 'Yuji Syuku', label: 'Yuji Syuku', group: 'Royal/Gothic' },
  // Comic, Graffiti & Clean (3)
  { id: 'Bangers', label: 'Bangers', group: 'Comic/Clean' },
  { id: 'Permanent Marker', label: 'Permanent Marker', group: 'Comic/Clean' },
  { id: 'Montserrat', label: 'Montserrat', group: 'Comic/Clean' },
];

export const STUDIO_TEXT_EFFECTS: Array<{
  id: PosterTextEffect;
  label: string;
}> = [
  { id: 'flat', label: 'Clean Flat' },
  { id: 'drop-shadow', label: 'Pro Drop Shadow' },
  { id: 'comic-stroke', label: 'Comic Black Stroke' },
  { id: 'gold-metallic', label: '24K Gold Metallic' },
  { id: 'neon-glow', label: 'Neon Cyber Glow' },
  { id: 'extrude-3d', label: '3D Extrude Block' },
];

export const STUDIO_SWATCH_COLORS = [
  '#ffffff',
  '#f59e0b',
  '#b594ff',
  '#ef4444',
  '#22d3ee',
  '#10b981',
  '#ec4899',
  '#0f172a',
  '#090512',
];

export interface BuiltInStudioBackdrop {
  id: string;
  label: string;
  accent: string;
  lightSurface?: boolean;
  dataUrl: string;
  group?: 'photo' | 'pro' | 'theme' | 'illustrated';
  category?: Exclude<BackdropCategory, 'all'> | 'classic';
  is3D?: boolean;
  number?: number;
  signatureFrameLabel?: string;
}

function parseSvgColor(
  raw: string | undefined,
  fallbackHex = '#ffffff'
): { color: string; opacity?: string } {
  const val = (raw || '').trim();
  if (!val) return { color: fallbackHex };
  const rgbaMatch = val.match(
    /^rgba\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)$/i
  );
  if (rgbaMatch) {
    const r = Math.round(Number(rgbaMatch[1]));
    const g = Math.round(Number(rgbaMatch[2]));
    const b = Math.round(Number(rgbaMatch[3]));
    const a = Math.max(0, Math.min(1, Number(rgbaMatch[4])));
    return { color: `rgb(${r},${g},${b})`, opacity: a.toFixed(2) };
  }
  return { color: val };
}

function isBrightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6 && clean.length !== 3) return false;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return false;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.56;
}

const themeSvgDataUrlCache = new Map<string, string>();

export function getThemeBackdropDataUrl(palette: TrihitsThemePalette): string {
  const cached = themeSvgDataUrlCache.get(palette.id);
  if (cached) return cached;

  const stops: string[] = [
    `<stop offset="0%" stop-color="${palette.bgStart}"/>`,
    ...(palette.bgMid
      ? [`<stop offset="55%" stop-color="${palette.bgMid}"/>`]
      : []),
    `<stop offset="100%" stop-color="${palette.bgEnd}"/>`,
  ];

  let glowCx = '50%';
  let glowCy = '12%';
  if (palette.glowPos === 'top-left') {
    glowCx = '18%';
    glowCy = '8%';
  } else if (palette.glowPos === 'top-right') {
    glowCx = '85%';
    glowCy = '10%';
  } else if (palette.glowPos === 'bottom-center') {
    glowCx = '50%';
    glowCy = '96%';
  }

  const glowStop = palette.glowColor
    ? parseSvgColor(palette.glowColor, palette.pa)
    : null;
  const glowDef = glowStop
    ? `<radialGradient id="tg" cx="${glowCx}" cy="${glowCy}" r="58%">
        <stop offset="0%" stop-color="${glowStop.color}" stop-opacity="${glowStop.opacity ?? '0.52'}"/>
        <stop offset="100%" stop-color="${glowStop.color}" stop-opacity="0"/>
      </radialGradient>`
    : '';
  const glowRect = glowStop ? `<rect width="800" height="800" fill="url(#tg)"/>` : '';

  let patternDef = '';
  let patternOverlay = '';
  if (palette.pattern === 'dots' || palette.pattern === 'snow') {
    const isDots = palette.pattern === 'dots';
    const fill = isDots ? palette.pa || '#a3e635' : '#ffffff';
    const op = isDots ? '0.28' : '0.48';
    const size = isDots ? 24 : 34;
    patternDef = `<pattern id="tp" width="${size}" height="${size}" patternUnits="userSpaceOnUse">
      <circle cx="${size / 2}" cy="${size / 2}" r="2.1" fill="${fill}" opacity="${op}"/>
    </pattern>`;
    patternOverlay = `<rect width="800" height="800" fill="url(#tp)"/>`;
  } else if (palette.pattern === 'diagonal' || palette.pattern === 'stripes') {
    const isDiag = palette.pattern === 'diagonal';
    const stroke = isDiag ? palette.pa || '#fbbf24' : '#ffffff';
    const op = isDiag ? '0.12' : '0.11';
    patternDef = `<pattern id="tp" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="16" height="40" fill="${stroke}" opacity="${op}"/>
    </pattern>`;
    patternOverlay = `<rect width="800" height="800" fill="url(#tp)"/>`;
  } else if (palette.pattern === 'mountains') {
    patternOverlay = `<path d="M0 800 L0 656 L120 564 L224 660 L360 518 L496 680 L624 574 L800 694 L800 800 Z" fill="#140822" opacity="0.92"/>`;
  } else if (palette.pattern === 'pines') {
    const fill = palette.id === 'xmas' ? '#052e16' : '#051a14';
    patternOverlay = `<path d="M0 800 L48 644 L96 800 L144 664 L200 800 L256 632 L320 800 L384 670 L440 800 L504 624 L568 800 L624 654 L688 800 L744 648 L800 800 Z" fill="${fill}" opacity="0.92"/>`;
  } else if (palette.pattern === 'pumpkins') {
    patternOverlay = `<circle cx="680" cy="76" r="46" fill="#fde68a" opacity="0.9"/>
      <ellipse cx="120" cy="758" rx="74" ry="48" fill="#f97316" opacity="0.92"/>
      <ellipse cx="360" cy="766" rx="92" ry="54" fill="#ea580c" opacity="0.92"/>
      <ellipse cx="640" cy="756" rx="82" ry="50" fill="#f97316" opacity="0.92"/>`;
  } else if (palette.pattern === 'graves') {
    patternOverlay = `<circle cx="648" cy="78" r="38" fill="#e5e7eb" opacity="0.72"/>
      <path d="M48 800 V690 Q48 646 88 646 Q128 646 128 690 V800 Z M320 800 V712 Q320 676 352 676 Q384 676 384 712 V800 Z M592 800 V682 Q592 638 632 638 Q672 638 672 682 V800 Z" fill="#0a0a12" opacity="0.92"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" preserveAspectRatio="none">
    <defs>
      <linearGradient id="tb" x1="0" y1="0" x2="0" y2="1">${stops.join('')}</linearGradient>
      ${glowDef}
      ${patternDef}
    </defs>
    <rect width="800" height="800" fill="url(#tb)"/>
    ${glowRect}
    ${patternOverlay}
  </svg>`;

  const url = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  themeSvgDataUrlCache.set(palette.id, url);
  return url;
}

function buildProBackdropSvg(id: string): string {
  switch (id) {
    case 'studio-volcanic-gold':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
        <defs>
          <radialGradient id="vg" cx="50%" cy="22%" r="68%">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.55"/>
            <stop offset="45%" stop-color="#7c2d12" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#090406"/>
          </radialGradient>
        </defs>
        <rect width="800" height="800" fill="#090406"/>
        <rect width="800" height="800" fill="url(#vg)"/>
        <path d="M0 640 L180 510 L350 610 L520 470 L800 660 L800 800 L0 800 Z" fill="#160907" opacity="0.9"/>
        <path d="M90 120 L260 310 M680 90 L530 280 M400 20 L400 220" stroke="#fbbf24" stroke-width="3" opacity="0.22"/>
        <circle cx="160" cy="210" r="3" fill="#fde047" opacity="0.8"/>
        <circle cx="640" cy="180" r="4" fill="#fb923c" opacity="0.75"/>
        <circle cx="480" cy="110" r="2.5" fill="#fef08a" opacity="0.9"/>
      </svg>`;
    case 'studio-sepia-marble':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
        <defs>
          <linearGradient id="sm" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f5efe4"/>
            <stop offset="50%" stop-color="#e4d8c5"/>
            <stop offset="100%" stop-color="#cab99e"/>
          </linearGradient>
        </defs>
        <rect width="800" height="800" fill="url(#sm)"/>
        <path d="M0 140 Q240 210 480 90 T800 180" fill="none" stroke="#92400e" stroke-width="2.5" opacity="0.18"/>
        <path d="M0 460 Q290 380 540 520 T800 410" fill="none" stroke="#78350f" stroke-width="2" opacity="0.16"/>
        <path d="M340 80 L460 80 L440 185 Q400 220 360 185 Z" fill="#92400e" opacity="0.15"/>
        <rect x="368" y="210" width="64" height="16" rx="4" fill="#92400e" opacity="0.18"/>
      </svg>`;
    case 'studio-royal-stripes':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
        <defs>
          <linearGradient id="rb" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0f2557"/>
            <stop offset="55%" stop-color="#1d4ed8"/>
            <stop offset="100%" stop-color="#050b1f"/>
          </linearGradient>
        </defs>
        <rect width="800" height="800" fill="url(#rb)"/>
        <g transform="skewX(-18)" opacity="0.22">
          <rect x="80" y="-40" width="70" height="900" fill="#60a5fa"/>
          <rect x="260" y="-40" width="32" height="900" fill="#93c5fd"/>
          <rect x="520" y="-40" width="90" height="900" fill="#1e3a8a"/>
          <rect x="700" y="-40" width="44" height="900" fill="#38bdf8"/>
        </g>
      </svg>`;
    case 'studio-crimson-halftone':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
        <defs>
          <pattern id="ht" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="12" cy="12" r="4" fill="#ef4444" opacity="0.22"/>
          </pattern>
          <linearGradient id="ch" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#450a0a"/>
            <stop offset="60%" stop-color="#1c1917"/>
            <stop offset="100%" stop-color="#09090b"/>
          </linearGradient>
        </defs>
        <rect width="800" height="800" fill="url(#ch)"/>
        <rect width="800" height="440" fill="url(#ht)"/>
        <polygon points="0,0 800,0 800,150 0,270" fill="#dc2626" opacity="0.18"/>
      </svg>`;
    case 'studio-cyber-mecha':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
        <defs>
          <linearGradient id="cm" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#061830"/>
            <stop offset="50%" stop-color="#0b2e59"/>
            <stop offset="100%" stop-color="#040814"/>
          </linearGradient>
        </defs>
        <rect width="800" height="800" fill="url(#cm)"/>
        <circle cx="400" cy="210" r="150" fill="none" stroke="#22d3ee" stroke-width="2" opacity="0.35"/>
        <circle cx="400" cy="210" r="195" fill="none" stroke="#38bdf8" stroke-dasharray="18 10" stroke-width="2" opacity="0.25"/>
        <path d="M40 40 L180 40 L210 70 M760 40 L620 40 L590 70 M40 760 L190 760 M760 760 L610 760" stroke="#22d3ee" stroke-width="2.5" fill="none" opacity="0.45"/>
      </svg>`;
    case 'studio-emerald-tactical':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
        <defs>
          <pattern id="hx" width="56" height="48" patternUnits="userSpaceOnUse">
            <polygon points="28,2 54,14 54,36 28,46 2,36 2,14" fill="none" stroke="#10b981" stroke-width="1.2" opacity="0.22"/>
          </pattern>
        </defs>
        <rect width="800" height="800" fill="#04120c"/>
        <rect width="800" height="800" fill="url(#hx)"/>
        <radialGradient id="eg" cx="50%" cy="20%" r="60%">
          <stop offset="0%" stop-color="#10b981" stop-opacity="0.36"/>
          <stop offset="100%" stop-color="#04120c" stop-opacity="0"/>
        </radialGradient>
        <rect width="800" height="800" fill="url(#eg)"/>
      </svg>`;
    case 'studio-samurai-moon':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
        <rect width="800" height="800" fill="#0c0508"/>
        <circle cx="400" cy="230" r="165" fill="#dc2626" opacity="0.82"/>
        <path d="M120 560 L680 120" stroke="#fef08a" stroke-width="6" opacity="0.35"/>
        <path d="M680 560 L120 120" stroke="#f87171" stroke-width="4" opacity="0.3"/>
        <path d="M0 640 Q260 540 460 610 T800 560 L800 800 L0 800 Z" fill="#19080e"/>
      </svg>`;
    case 'studio-spider-midnight':
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
        <defs>
          <radialGradient id="sp" cx="50%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#1e1b4b"/>
            <stop offset="60%" stop-color="#0f0a24"/>
            <stop offset="100%" stop-color="#04030c"/>
          </radialGradient>
        </defs>
        <rect width="800" height="800" fill="url(#sp)"/>
        <g stroke="#38bdf8" stroke-width="1.5" fill="none" opacity="0.28">
          <line x1="0" y1="0" x2="260" y2="260"/><line x1="0" y1="140" x2="260" y2="260"/><line x1="140" y1="0" x2="260" y2="260"/>
          <path d="M60 0 Q45 45 0 60 M130 0 Q100 100 0 130 M210 0 Q160 160 0 210"/>
          <line x1="800" y1="0" x2="540" y2="260"/><line x1="800" y1="140" x2="540" y2="260"/><line x1="660" y1="0" x2="540" y2="260"/>
          <path d="M740 0 Q755 45 800 60 M670 0 Q700 100 800 130 M590 0 Q640 160 800 210"/>
        </g>
        <circle cx="400" cy="210" r="90" fill="none" stroke="#ef4444" stroke-width="2" opacity="0.25"/>
      </svg>`;
  }
}

export const STUDIO_BUILTIN_BACKDROPS: BuiltInStudioBackdrop[] = [
  {
    id: 'studio-volcanic-gold',
    label: 'Volcanic Gold Arena',
    accent: '#f59e0b',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(buildProBackdropSvg('studio-volcanic-gold')),
  },
  {
    id: 'studio-sepia-marble',
    label: 'Sepia Marble Trophy',
    accent: '#b45309',
    lightSurface: true,
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(buildProBackdropSvg('studio-sepia-marble')),
  },
  {
    id: 'studio-royal-stripes',
    label: 'Royal Blue Diagonal Stripes',
    accent: '#38bdf8',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(buildProBackdropSvg('studio-royal-stripes')),
  },
  {
    id: 'studio-crimson-halftone',
    label: 'Crimson Halftone & Concrete',
    accent: '#ef4444',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(buildProBackdropSvg('studio-crimson-halftone')),
  },
  {
    id: 'studio-cyber-mecha',
    label: 'Cyber Mecha Blue',
    accent: '#22d3ee',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(buildProBackdropSvg('studio-cyber-mecha')),
  },
  {
    id: 'studio-emerald-tactical',
    label: 'Emerald Tactical Scrims',
    accent: '#10b981',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(buildProBackdropSvg('studio-emerald-tactical')),
  },
  {
    id: 'studio-samurai-moon',
    label: 'Samurai Crimson Moon',
    accent: '#ef4444',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(buildProBackdropSvg('studio-samurai-moon')),
  },
  {
    id: 'studio-spider-midnight',
    label: 'Spider-Web Midnight',
    accent: '#ef4444',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(buildProBackdropSvg('studio-spider-midnight')),
  },
];

const PHOTO_BACKDROP_ACCENTS: Record<string, string> = {
  img1: '#ef4444',
  img2: '#22d3ee',
  img3: '#f59e0b',
  img4: '#38bdf8',
  img5: '#f97316',
  img6: '#14b8a6',
  img7: '#60a5fa',
  img8: '#a855f7',
  img9: '#ec4899',
  img10: '#67e8f9',
  img11: '#818cf8',
  img12: '#fb923c',
  img13: '#3b82f6',
  img14: '#eab308',
  img15: '#38bdf8',
};

export const STUDIO_PHOTO_BACKDROPS: BuiltInStudioBackdrop[] = TRIHITS_BACKDROPS.map(
  (b) => ({
    id: b.id,
    label: b.label,
    accent: PHOTO_BACKDROP_ACCENTS[b.id] ?? '#f59e0b',
    dataUrl: b.dataUrl,
    group: 'photo',
  })
);

const SEEN_THEME_IDS = new Set<string>(TRIHITS_THEMES.map((t) => t.id));

export const STUDIO_THEME_BACKDROPS: BuiltInStudioBackdrop[] = [
  ...TRIHITS_THEMES.map((t, idx) => ({
    id: t.id,
    label: t.label,
    accent: t.pa || t.swatch || '#f59e0b',
    lightSurface: isBrightHexColor(t.bgStart),
    dataUrl: getThemeBackdropDataUrl(t),
    group: 'theme' as const,
    category: 'classic' as const,
    number: idx + 1,
  })),
  ...POSTER_THEMES_60.filter((t) => !SEEN_THEME_IDS.has(t.id)).map((t) => {
    const palette = themePresetToTrihitsPalette(t);
    return {
      id: t.id,
      label: t.label,
      accent: t.primary,
      lightSurface: Boolean(t.lightSurface) || isBrightHexColor(t.bgStart),
      dataUrl: getThemeBackdropDataUrl(palette),
      group: 'theme' as const,
      number: t.number,
    };
  }),
];

export const STUDIO_ILLUSTRATED_BACKDROPS: BuiltInStudioBackdrop[] =
  POSTER_BACKDROPS_60.map((b) => ({
    id: b.id,
    label: b.label,
    accent: b.primary,
    lightSurface: Boolean(b.lightSurface),
    dataUrl: getBackdropDataUrl(b),
    group: 'illustrated' as const,
    category: b.category,
    is3D: Boolean(b.is3D),
    number: b.number,
    signatureFrameLabel: b.signatureFrameLabel,
  }));

export function findBuiltInStudioBackdrop(
  id?: string
): BuiltInStudioBackdrop | undefined {
  if (!id) return undefined;
  const direct =
    STUDIO_BUILTIN_BACKDROPS.find((b) => b.id === id) ??
    STUDIO_PHOTO_BACKDROPS.find((b) => b.id === id) ??
    STUDIO_THEME_BACKDROPS.find((b) => b.id === id) ??
    STUDIO_ILLUSTRATED_BACKDROPS.find((b) => b.id === id);
  if (direct) return direct;

  const aliased = findBackdropPresetById(id);
  if (aliased) {
    return STUDIO_ILLUSTRATED_BACKDROPS.find((b) => b.id === aliased.id);
  }
  return undefined;
}

const TEMPLATES_STORAGE_KEY = 'tournycalc_custom_poster_templates_v1';

export function hexToRgba(hex: string, opacityPct: number): string {
  const clean = hex.replace('#', '').trim();
  const alpha = Math.max(0, Math.min(1, opacityPct / 100));
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
    }
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
    }
  }
  return `rgba(15, 17, 26, ${alpha.toFixed(2)})`;
}

export function createBlockId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Normalizes any legacy 360px-based studio doc into the new 800x800 / 600x1066 / 1066x600 space.
 */
export function normalizeStudioDoc(
  doc: CustomPosterStudioDoc
): CustomPosterStudioDoc {
  const aspectRatio: PosterAspectRatio =
    doc.aspectRatio === '9:16' || doc.aspectRatio === '16:9'
      ? doc.aspectRatio
      : '1:1';
  const target = STUDIO_CANVAS_DIMS[aspectRatio];

  const safeBrightnessPct = Math.max(
    25,
    Math.min(175, Number.isFinite(doc.backdropBrightness) ? doc.backdropBrightness : 100)
  );
  const backdropFilters = normalizeImageFilters(
    doc.backdropFilters,
    safeBrightnessPct - 100
  );

  if (doc.coordVersion === 2) {
    return {
      ...doc,
      aspectRatio,
      backdropBrightness: Math.max(25, Math.min(175, 100 + backdropFilters.brightness)),
      backdropVignette: Math.max(
        0,
        Math.min(95, Number.isFinite(doc.backdropVignette) ? doc.backdropVignette : 48)
      ),
      backdropLocked: doc.backdropLocked ?? true,
      backdropFilters,
      blocks: (doc.blocks ?? []).map((b) => {
        const width = Math.max(40, Math.min(target.width, Math.round(b.width)));
        const height = Math.max(24, Math.min(target.height, Math.round(b.height)));
        const rot = Number(b.rotationDeg);
        return {
          ...b,
          x: Math.max(-Math.round(width * 0.4), Math.min(target.width - 24, Math.round(b.x))),
          y: Math.max(-Math.round(height * 0.4), Math.min(target.height - 24, Math.round(b.y))),
          width,
          height,
          rotationDeg: Number.isFinite(rot) ? Math.round(rot) : 0,
          locked: Boolean(b.locked),
          fontFamily: b.fontFamily || 'Rajdhani',
          logoSize: b.logoSize ?? (b.type === 'slot_grid' ? 68 : 28),
          logoFit: b.logoFit === 'cover' ? 'cover' : 'contain',
          textEffect: b.textEffect ?? 'drop-shadow',
          ...(b.type === 'image_layer'
            ? { imageFilters: normalizeImageFilters(b.imageFilters) }
            : {}),
        };
      }),
    };
  }

  const legacyDims: Record<PosterAspectRatio, { w: number; h: number }> = {
    '1:1': { w: 360, h: 360 },
    '9:16': { w: 360, h: 640 },
    '16:9': { w: 640, h: 360 },
  };
  const src = legacyDims[aspectRatio] ?? legacyDims['1:1'];
  const sx = target.width / src.w;
  const sy = target.height / src.h;
  return {
    ...doc,
    aspectRatio,
    coordVersion: 2,
    backdropBrightness: Math.max(25, Math.min(175, 100 + backdropFilters.brightness)),
    backdropLocked: doc.backdropLocked ?? true,
    backdropFilters,
    blocks: (doc.blocks ?? []).map((b) => ({
      ...b,
      x: Math.round(b.x * sx),
      y: Math.round(b.y * sy),
      width: Math.max(40, Math.round(b.width * sx)),
      height: Math.max(24, Math.round(b.height * sy)),
      rotationDeg: typeof b.rotationDeg === 'number' ? Math.round(b.rotationDeg) : 0,
      locked: Boolean(b.locked),
      fontSize: Math.round((b.fontSize ?? 12) * Math.min(sx, sy)),
      logoSize: b.logoSize ?? (b.type === 'slot_grid' ? 68 : 28),
      logoFit: b.logoFit === 'cover' ? 'cover' : 'contain',
      textEffect: b.textEffect ?? 'drop-shadow',
      ...(b.type === 'image_layer'
        ? { imageFilters: normalizeImageFilters(b.imageFilters) }
        : {}),
    })),
  };
}

export type StarterLayoutPresetId =
  | 'pro-slanted-14'
  | 'classic-straight'
  | 'slot-3x4-slanted'
  | 'slot-4x4-torn'
  | 'mvp-top3-spotlight'
  | 'champions-crest-finale'
  | 'booyah-team-skills'
  | 'head-to-head-vs'
  | 'tournament-mvp-showcase';

export const STUDIO_STARTER_LAYOUTS: Array<{
  id: StarterLayoutPresetId;
  label: string;
  desc: string;
}> = [
  {
    id: 'pro-slanted-14',
    label: 'Pro Slanted Bars (-14°)',
    desc: 'Slanted scoreboard + crest & title',
  },
  {
    id: 'classic-straight',
    label: 'Classic Straight Table',
    desc: 'Clean 0° pro broadcast standings',
  },
  {
    id: 'slot-3x4-slanted',
    label: '3x4 Slanted Slot Grid',
    desc: '12-team slanted slot roster cards',
  },
  {
    id: 'slot-4x4-torn',
    label: '4x4 Torn-Paper Slots',
    desc: '16-team high-contrast light cards',
  },
  {
    id: 'mvp-top3-spotlight',
    label: 'Top 3 MVP Spotlight',
    desc: 'Kill leaders spotlight showcase',
  },
  {
    id: 'champions-crest-finale',
    label: 'Champions Crest Finale',
    desc: 'Gold title + Top 6 + Top 3 MVP',
  },
  {
    id: 'booyah-team-skills',
    label: 'Booyah! Team Stats & Skills',
    desc: 'FFMIC winning squad 4-player skill cards & MVP badge',
  },
  {
    id: 'head-to-head-vs',
    label: 'Head-to-Head VS',
    desc: 'Squad A vs B split-screen FFMIC comparison',
  },
  {
    id: 'tournament-mvp-showcase',
    label: 'Tournament MVP Showcase',
    desc: '#1 MVP IGN, role, KPM, team kill share & FF skills',
  },
];

export function buildStarterLayoutBlocks(
  presetId: StarterLayoutPresetId,
  aspectRatio: PosterAspectRatio,
  poster: PosterConfig,
  tournament: Tournament
): PosterCanvasBlock[] {
  const dims = STUDIO_CANVAS_DIMS[aspectRatio];
  const accent = poster.customColors?.primaryAccent || '#f59e0b';
  const orgText = (poster.organizer || tournament.name || 'ESPORTS').toUpperCase();
  const titleText = (poster.title || tournament.name || 'OVERALL STANDINGS').toUpperCase();
  const subText = (poster.subtitle || tournament.stage || 'FINALS · OVERALL STANDINGS').toUpperCase();

  const headerPadX = Math.round(dims.width * 0.045);
  const fullW = dims.width - headerPadX * 2;
  const crestW = Math.min(440, Math.round(dims.width * 0.54));
  const crestH = Math.round(dims.height * 0.06);
  const titleH = Math.round(dims.height * 0.095);
  const subH = Math.round(dims.height * 0.055);
  const topY = Math.round(dims.height * 0.03);

  const crestBlock: PosterCanvasBlock = {
    id: createBlockId('crest'),
    type: 'organizer_crest',
    label: 'Organizer Crest',
    x: Math.round((dims.width - crestW) / 2),
    y: topY,
    width: crestW,
    height: crestH,
    fontFamily: 'Rajdhani',
    fontSize: 22,
    logoSize: 32,
    textEffect: 'drop-shadow',
    textColor: '#f8fafc',
    bgColor: '#120b20',
    bgOpacity: 72,
    skewDeg: -8,
    accentColor: accent,
    text: orgText,
  };

  const titleBlock: PosterCanvasBlock = {
    id: createBlockId('title'),
    type: 'event_title',
    label: 'Event Title',
    x: headerPadX,
    y: topY + crestH + 8,
    width: fullW,
    height: titleH,
    fontFamily: presetId === 'champions-crest-finale' ? 'Cinzel' : 'Anton',
    fontSize: aspectRatio === '16:9' ? 42 : 48,
    logoSize: 32,
    textEffect:
      presetId === 'champions-crest-finale' ? 'gold-metallic' : 'comic-stroke',
    textColor: '#ffffff',
    bgColor: '#090512',
    bgOpacity: 0,
    skewDeg: presetId === 'classic-straight' ? 0 : -4,
    accentColor: accent,
    text: titleText,
  };

  const subBlock: PosterCanvasBlock = {
    id: createBlockId('sub'),
    type: 'week_subtitle',
    label: 'Week/Day Subtitle',
    x: Math.round(dims.width * 0.14),
    y: titleBlock.y + titleH + 8,
    width: Math.round(dims.width * 0.72),
    height: subH,
    fontFamily: 'Rajdhani',
    fontSize: 22,
    logoSize: 28,
    textEffect: 'drop-shadow',
    textColor: accent,
    bgColor: '#170d26',
    bgOpacity: 82,
    skewDeg: presetId === 'classic-straight' ? 0 : -10,
    accentColor: accent,
    text: subText,
  };

  const bodyStartY = subBlock.y + subH + 14;
  const bodyH = Math.max(180, dims.height - bodyStartY - Math.round(dims.height * 0.03));

  switch (presetId) {
    case 'classic-straight':
      return [
        { ...crestBlock, skewDeg: 0 },
        titleBlock,
        subBlock,
        {
          id: createBlockId('table'),
          type: 'standings_table',
          label: 'Classic Standings',
          x: headerPadX,
          y: bodyStartY,
          width: fullW,
          height: bodyH,
          fontFamily: 'Teko',
          fontSize: 22,
          logoSize: 28,
          textEffect: 'drop-shadow',
          textColor: '#f8fafc',
          bgColor: '#0f1320',
          bgOpacity: 88,
          skewDeg: 0,
          accentColor: accent,
          maxRows: 12,
        },
      ];
    case 'slot-3x4-slanted':
      return [
        crestBlock,
        titleBlock,
        subBlock,
        {
          id: createBlockId('slots'),
          type: 'slot_grid',
          label: 'Slot Grid (3x4)',
          x: headerPadX,
          y: bodyStartY,
          width: fullW,
          height: bodyH,
          fontFamily: 'Chakra Petch',
          fontSize: 18,
          logoSize: 68,
          textEffect: 'drop-shadow',
          textColor: '#f8fafc',
          bgColor: '#121024',
          bgOpacity: 86,
          skewDeg: -6,
          accentColor: accent,
          slotGridPreset: '3x4',
        },
      ];
    case 'slot-4x4-torn':
      return [
        { ...crestBlock, bgColor: '#1e293b', skewDeg: 0 },
        { ...titleBlock, fontFamily: 'Bangers', textEffect: 'comic-stroke' },
        { ...subBlock, bgColor: '#0f172a', skewDeg: 0 },
        {
          id: createBlockId('slots'),
          type: 'slot_grid',
          label: 'Torn-Paper Slots (4x4)',
          x: headerPadX,
          y: bodyStartY,
          width: fullW,
          height: bodyH,
          fontFamily: 'Oswald',
          fontSize: 16,
          logoSize: 64,
          textEffect: 'flat',
          textColor: '#0f172a',
          bgColor: '#f8fafc',
          bgOpacity: 94,
          skewDeg: 0,
          accentColor: '#d97706',
          slotGridPreset: '4x4',
        },
      ];
    case 'mvp-top3-spotlight':
      return [
        crestBlock,
        { ...titleBlock, text: `${titleText} · MVP` },
        subBlock,
        {
          id: createBlockId('mvp'),
          type: 'mvp_cards',
          label: 'Top 3 MVP',
          x: headerPadX,
          y: bodyStartY + Math.round(bodyH * 0.08),
          width: fullW,
          height: Math.round(bodyH * 0.78),
          fontFamily: 'Orbitron',
          fontSize: 24,
          logoSize: 44,
          textEffect: 'neon-glow',
          textColor: '#ffffff',
          bgColor: '#160d26',
          bgOpacity: 90,
          skewDeg: -6,
          accentColor: accent,
          mvpCount: 3,
        },
      ];
    case 'champions-crest-finale': {
      const mvpH = Math.round(bodyH * 0.32);
      const tblH = Math.max(120, bodyH - mvpH - 14);
      return [
        crestBlock,
        titleBlock,
        subBlock,
        {
          id: createBlockId('table'),
          type: 'standings_table',
          label: 'Finals Top 6',
          x: headerPadX,
          y: bodyStartY,
          width: fullW,
          height: tblH,
          fontFamily: 'Rajdhani',
          fontSize: 22,
          logoSize: 28,
          textEffect: 'drop-shadow',
          textColor: '#f8fafc',
          bgColor: '#0f1320',
          bgOpacity: 88,
          skewDeg: -10,
          accentColor: '#fbbf24',
          maxRows: 6,
        },
        {
          id: createBlockId('mvp'),
          type: 'mvp_cards',
          label: 'Top 3 MVP',
          x: headerPadX,
          y: bodyStartY + tblH + 14,
          width: fullW,
          height: mvpH,
          fontFamily: 'Cinzel',
          fontSize: 20,
          logoSize: 32,
          textEffect: 'gold-metallic',
          textColor: '#ffffff',
          bgColor: '#170d26',
          bgOpacity: 90,
          skewDeg: -6,
          accentColor: '#fbbf24',
          mvpCount: 3,
        },
      ];
    }
    case 'booyah-team-skills':
      return [
        crestBlock,
        {
          ...titleBlock,
          text: 'BOOYAH! TEAM & MVP SPOTLIGHT',
          fontFamily: 'Anton',
          textEffect: 'gold-metallic',
        },
        {
          ...subBlock,
          text: subText,
        },
        {
          id: createBlockId('booyah'),
          type: 'booyah_spotlight',
          label: 'Booyah! Team Stats & Skills',
          x: headerPadX,
          y: bodyStartY,
          width: fullW,
          height: bodyH,
          fontFamily: 'Rajdhani',
          fontSize: 18,
          logoSize: 44,
          textEffect: 'drop-shadow',
          textColor: '#f8fafc',
          bgColor: '#0e0b1a',
          bgOpacity: 92,
          skewDeg: -4,
          accentColor: accent,
        },
      ];
    case 'head-to-head-vs': {
      const teamAId = tournament.teams[0]?.id;
      const teamBId = tournament.teams[1]?.id ?? tournament.teams[0]?.id;
      return [
        { ...crestBlock, accentColor: '#f59e0b' },
        {
          ...titleBlock,
          text: 'HEAD-TO-HEAD // SQUAD VS',
          fontFamily: 'Anton',
          textEffect: 'gold-metallic',
          accentColor: '#f59e0b',
        },
        {
          ...subBlock,
          text: subText,
          textColor: '#fde047',
          accentColor: '#f59e0b',
        },
        {
          id: createBlockId('vs'),
          type: 'head_to_head',
          label: 'Head-to-Head Squad VS',
          x: headerPadX,
          y: bodyStartY,
          width: fullW,
          height: bodyH,
          fontFamily: 'Rajdhani',
          fontSize: 18,
          logoSize: 52,
          textEffect: 'drop-shadow',
          textColor: '#f8fafc',
          bgColor: '#130824',
          bgOpacity: 94,
          skewDeg: -6,
          accentColor: '#f59e0b',
          vsTeamAId: teamAId,
          vsTeamBId: teamBId,
        },
      ];
    }
    case 'tournament-mvp-showcase':
      return [
        { ...crestBlock, accentColor: '#f59e0b' },
        {
          ...titleBlock,
          text: 'TOURNAMENT MVP SHOWCASE',
          fontFamily: 'Anton',
          textEffect: 'gold-metallic',
          accentColor: '#f59e0b',
        },
        {
          ...subBlock,
          text: subText,
          textColor: '#fde047',
          accentColor: '#f59e0b',
        },
        {
          id: createBlockId('mvpshow'),
          type: 'mvp_showcase',
          label: 'Tournament MVP Showcase',
          x: headerPadX,
          y: bodyStartY,
          width: fullW,
          height: bodyH,
          fontFamily: 'Rajdhani',
          fontSize: 20,
          logoSize: 58,
          textEffect: 'gold-metallic',
          textColor: '#f8fafc',
          bgColor: '#130824',
          bgOpacity: 94,
          skewDeg: -5,
          accentColor: '#f59e0b',
        },
      ];
    case 'pro-slanted-14':
    default:
      return [
        crestBlock,
        titleBlock,
        subBlock,
        {
          id: createBlockId('table'),
          type: 'standings_table',
          label: 'Pro Slant Table',
          x: headerPadX,
          y: bodyStartY,
          width: fullW,
          height: bodyH,
          fontFamily: 'Rajdhani',
          fontSize: 21,
          logoSize: 26,
          textEffect: 'drop-shadow',
          textColor: '#f8fafc',
          bgColor: '#0f1320',
          bgOpacity: 88,
          skewDeg: -14,
          accentColor: accent,
          maxRows: 12,
        },
      ];
  }
}

export function createDefaultStudioDoc(
  poster: PosterConfig,
  tournament: Tournament
): CustomPosterStudioDoc {
  const blocks = buildStarterLayoutBlocks('pro-slanted-14', '1:1', poster, tournament).map(
    (b, idx) => ({
      ...b,
      id: `default-${b.type}-${idx}`,
    })
  );
  return {
    coordVersion: 2,
    aspectRatio: '1:1',
    backdropBrightness: 100,
    backdropVignette: Math.max(30, Math.min(85, poster.customBgScrim ?? 48)),
    blocks,
  };
}

export function createPosterBlock(
  type: PosterBlockType,
  aspectRatio: PosterAspectRatio,
  options?: {
    skewDeg?: number;
    slotGridPreset?: PosterSlotGridPreset;
    mvpCount?: 3 | 4;
    organizerName?: string;
    eventTitle?: string;
    subtitle?: string;
    accentColor?: string;
    offsetIndex?: number;
    imageSource?: 'cutout' | 'sticker' | 'team_logo';
    imageDataUrl?: string;
    teamId?: string;
    vsTeamAId?: string;
    vsTeamBId?: string;
    label?: string;
  }
): PosterCanvasBlock {
  const dims = STUDIO_CANVAS_DIMS[aspectRatio];
  const accent = options?.accentColor || '#f59e0b';
  const cx = dims.width / 2;
  const cy = dims.height / 2;
  const shift = ((options?.offsetIndex ?? 0) % 4) * 18;

  switch (type) {
    case 'standings_table': {
      const w = Math.min(dims.width - 48, aspectRatio === '16:9' ? 760 : 728);
      const h = Math.min(dims.height - 90, aspectRatio === '9:16' ? 580 : 500);
      return {
        id: createBlockId('table'),
        type,
        label:
          options?.skewDeg === -14 ? 'Slanted Standings (-14°)' : 'Standings (0°)',
        x: Math.max(0, Math.min(dims.width - w, Math.round(cx - w / 2 + shift))),
        y: Math.max(0, Math.min(dims.height - h, Math.round(cy - h / 2 + 24 + shift))),
        width: w,
        height: h,
        fontFamily: 'Rajdhani',
        fontSize: 21,
        logoSize: 26,
        textEffect: 'drop-shadow',
        textColor: '#f8fafc',
        bgColor: '#0f1320',
        bgOpacity: 88,
        skewDeg: options?.skewDeg ?? -14,
        accentColor: accent,
        maxRows: 12,
      };
    }
    case 'slot_grid': {
      const preset = options?.slotGridPreset ?? '3x4';
      const cfg = getSlotGridConfig(preset);
      const maxWide = dims.width - 44;
      const w =
        aspectRatio === '16:9'
          ? Math.min(maxWide, cfg.cols >= 6 ? 980 : 880)
          : Math.min(maxWide, 740);
      const baseH =
        aspectRatio === '16:9'
          ? cfg.rows >= 4
            ? 430
            : cfg.rows === 3
              ? 390
              : 310
          : cfg.rows >= 4
            ? 510
            : cfg.rows === 3
              ? 430
              : 320;
      const h = Math.min(dims.height - 90, baseH);
      return {
        id: createBlockId('slots'),
        type,
        label: `Slot Grid (${preset})`,
        x: Math.max(0, Math.min(dims.width - w, Math.round(cx - w / 2 + shift))),
        y: Math.max(0, Math.min(dims.height - h, Math.round(cy - h / 2 + 24 + shift))),
        width: w,
        height: h,
        fontFamily: 'Chakra Petch',
        fontSize: cfg.cols >= 6 ? 15 : 18,
        logoSize: 68,
        textEffect: 'drop-shadow',
        textColor: '#f8fafc',
        bgColor: '#0d0f1d',
        bgOpacity: 88,
        skewDeg: 0,
        accentColor: accent,
        slotGridPreset: preset,
      };
    }
    case 'mvp_cards': {
      const count = options?.mvpCount ?? 3;
      const w = Math.min(dims.width - 48, aspectRatio === '16:9' ? 820 : 728);
      const h = 210;
      return {
        id: createBlockId('mvp'),
        type,
        label: `Top ${count} MVP`,
        x: Math.max(0, Math.min(dims.width - w, Math.round(cx - w / 2 + shift))),
        y: Math.max(0, Math.min(dims.height - h, Math.round(dims.height - h - 32 - shift))),
        width: w,
        height: h,
        fontFamily: 'Orbitron',
        fontSize: 22,
        logoSize: 36,
        textEffect: 'neon-glow',
        textColor: '#ffffff',
        bgColor: '#160d26',
        bgOpacity: 88,
        skewDeg: -8,
        accentColor: accent,
        mvpCount: count,
      };
    }
    case 'booyah_spotlight': {
      const w = Math.min(dims.width - 40, aspectRatio === '16:9' ? 960 : 740);
      const h =
        aspectRatio === '9:16'
          ? 640
          : aspectRatio === '16:9'
            ? 390
            : 500;
      return {
        id: createBlockId('booyah'),
        type,
        label: 'Booyah! Team Stats & Skills',
        x: Math.max(0, Math.min(dims.width - w, Math.round(cx - w / 2 + shift))),
        y: Math.max(0, Math.min(dims.height - h, Math.round(cy - h / 2 + 24 + shift))),
        width: w,
        height: h,
        fontFamily: 'Rajdhani',
        fontSize: 18,
        logoSize: 44,
        textEffect: 'drop-shadow',
        textColor: '#f8fafc',
        bgColor: '#0e0b1a',
        bgOpacity: 92,
        skewDeg: -4,
        accentColor: accent,
        teamId: options?.teamId,
      };
    }
    case 'head_to_head': {
      const w = Math.min(dims.width - 40, aspectRatio === '16:9' ? 960 : 740);
      const h =
        aspectRatio === '9:16'
          ? 620
          : aspectRatio === '16:9'
            ? 390
            : 500;
      return {
        id: createBlockId('vs'),
        type,
        label: 'Head-to-Head Squad VS',
        x: Math.max(0, Math.min(dims.width - w, Math.round(cx - w / 2 + shift))),
        y: Math.max(0, Math.min(dims.height - h, Math.round(cy - h / 2 + 24 + shift))),
        width: w,
        height: h,
        fontFamily: 'Rajdhani',
        fontSize: 18,
        logoSize: 52,
        textEffect: 'drop-shadow',
        textColor: '#f8fafc',
        bgColor: '#130824',
        bgOpacity: 94,
        skewDeg: -6,
        accentColor: options?.accentColor || '#f59e0b',
        vsTeamAId: options?.vsTeamAId,
        vsTeamBId: options?.vsTeamBId,
      };
    }
    case 'mvp_showcase': {
      const w = Math.min(dims.width - 40, aspectRatio === '16:9' ? 960 : 740);
      const h =
        aspectRatio === '9:16'
          ? 640
          : aspectRatio === '16:9'
            ? 390
            : 500;
      return {
        id: createBlockId('mvpshow'),
        type,
        label: 'Tournament MVP Showcase',
        x: Math.max(0, Math.min(dims.width - w, Math.round(cx - w / 2 + shift))),
        y: Math.max(0, Math.min(dims.height - h, Math.round(cy - h / 2 + 24 + shift))),
        width: w,
        height: h,
        fontFamily: 'Rajdhani',
        fontSize: 20,
        logoSize: 58,
        textEffect: 'gold-metallic',
        textColor: '#f8fafc',
        bgColor: '#130824',
        bgOpacity: 94,
        skewDeg: -5,
        accentColor: options?.accentColor || '#f59e0b',
        teamId: options?.teamId,
      };
    }
    case 'event_title': {
      const w = Math.min(dims.width - 48, 700);
      const h = 82;
      return {
        id: createBlockId('title'),
        type,
        label: 'Event Title',
        x: Math.round(cx - w / 2),
        y: Math.min(dims.height - h, 76 + shift),
        width: w,
        height: h,
        fontFamily: 'Anton',
        fontSize: 48,
        logoSize: 32,
        textEffect: 'comic-stroke',
        textColor: '#ffffff',
        bgColor: '#090512',
        bgOpacity: 0,
        skewDeg: -4,
        accentColor: accent,
        text: (options?.eventTitle || 'CHAMPIONSHIP FINALS').toUpperCase(),
      };
    }
    case 'week_subtitle': {
      const w = Math.min(dims.width - 64, 540);
      const h = 46;
      return {
        id: createBlockId('sub'),
        type,
        label: 'Week/Day Subtitle',
        x: Math.round(cx - w / 2),
        y: Math.min(dims.height - h, 166 + shift),
        width: w,
        height: h,
        fontFamily: 'Rajdhani',
        fontSize: 22,
        logoSize: 28,
        textEffect: 'drop-shadow',
        textColor: accent,
        bgColor: '#170d26',
        bgOpacity: 82,
        skewDeg: -10,
        accentColor: accent,
        text: (options?.subtitle || 'WEEK 01 · DAY 01').toUpperCase(),
      };
    }
    case 'organizer_crest': {
      const w = 420;
      const h = 50;
      return {
        id: createBlockId('crest'),
        type,
        label: 'Organizer Crest',
        x: Math.round(cx - w / 2),
        y: Math.min(dims.height - h, 22 + shift),
        width: w,
        height: h,
        fontFamily: 'Rajdhani',
        fontSize: 22,
        logoSize: 32,
        textEffect: 'drop-shadow',
        textColor: '#f8fafc',
        bgColor: '#120b20',
        bgOpacity: 72,
        skewDeg: -8,
        accentColor: accent,
        text: (options?.organizerName || 'ESPORTS ARENA').toUpperCase(),
      };
    }
    case 'image_layer': {
      const size = options?.imageSource === 'team_logo' ? 160 : 280;
      return {
        id: createBlockId('img'),
        type: 'image_layer',
        label:
          options?.label ||
          (options?.imageSource === 'cutout'
            ? 'Character Cutout'
            : options?.imageSource === 'team_logo'
              ? 'Team Logo Sticker'
              : 'Sticker Layer'),
        x: Math.round(cx - size / 2 + shift),
        y: Math.round(cy - size / 2 + shift),
        width: size,
        height: size,
        rotationDeg: 0,
        locked: false,
        fontFamily: 'Rajdhani',
        textColor: '#ffffff',
        bgColor: '#090512',
        bgOpacity: 100,
        skewDeg: 0,
        accentColor: accent,
        imageSource: options?.imageSource ?? 'sticker',
        imageDataUrl: options?.imageDataUrl,
        teamId: options?.teamId,
        imageFilters: normalizeImageFilters(),
      };
    }
    case 'custom_text':
    default: {
      const w = 460;
      const h = 62;
      return {
        id: createBlockId('text'),
        type: 'custom_text',
        label: 'Custom Text',
        x: Math.round(cx - w / 2),
        y: Math.round(cy - h / 2 + shift),
        width: w,
        height: h,
        fontFamily: 'Bangers',
        fontSize: 34,
        logoSize: 32,
        textEffect: 'comic-stroke',
        textColor: '#f59e0b',
        bgColor: '#0b0e14',
        bgOpacity: 60,
        skewDeg: -6,
        accentColor: accent,
        text: 'LIVE MATCHDAY ACTION',
      };
    }
  }
}

export function remapBlocksForAspect(
  blocks: PosterCanvasBlock[],
  fromAspect: PosterAspectRatio,
  toAspect: PosterAspectRatio
): PosterCanvasBlock[] {
  if (fromAspect === toAspect) return blocks;
  const fromDims = STUDIO_CANVAS_DIMS[fromAspect];
  const toDims = STUDIO_CANVAS_DIMS[toAspect];
  const scaleX = toDims.width / fromDims.width;
  const scaleY = toDims.height / fromDims.height;
  const padX = Math.round(toDims.width * 0.04);

  const isTextBanner = (t: PosterBlockType) =>
    t === 'event_title' ||
    t === 'week_subtitle' ||
    t === 'organizer_crest' ||
    t === 'custom_text';

  return blocks.map((b) => {
    const rawW = Math.round(b.width * scaleX);
    let newW = Math.max(110, Math.min(toDims.width - 16, rawW));

    let newH = Math.max(36, Math.min(toDims.height - 16, Math.round(b.height * scaleY)));
    if (isTextBanner(b.type)) {
      // Keep banner/header heights readable across 16:9 landscape and 9:16 portrait
      const minBannerH =
        b.type === 'event_title' ? 54 : b.type === 'custom_text' ? 44 : 38;
      const maxBannerH =
        b.type === 'event_title'
          ? toAspect === '9:16'
            ? 92
            : 84
          : 64;
      newH = Math.max(minBannerH, Math.min(maxBannerH, Math.round(b.height * (scaleY > 1 ? 1.08 : 0.85))));
    } else if (toAspect === '16:9' && b.type === 'standings_table') {
      newW = Math.max(newW, toDims.width - padX * 2);
      newH = Math.max(280, Math.min(toDims.height - 110, newH));
    } else if (
      b.type === 'booyah_spotlight' ||
      b.type === 'head_to_head' ||
      b.type === 'mvp_showcase'
    ) {
      newW = Math.max(newW, toDims.width - padX * 2);
      newH =
        toAspect === '9:16'
          ? Math.max(460, Math.min(toDims.height - 180, newH))
          : toAspect === '16:9'
            ? Math.max(300, Math.min(toDims.height - 120, newH))
            : Math.max(380, Math.min(toDims.height - 160, newH));
    }

    const centerRatioX = (b.x + b.width / 2) / fromDims.width;
    const centerRatioY = (b.y + b.height / 2) / fromDims.height;

    const newX = Math.max(
      0,
      Math.min(toDims.width - newW, Math.round(centerRatioX * toDims.width - newW / 2))
    );
    const newY = Math.max(
      0,
      Math.min(toDims.height - newH, Math.round(centerRatioY * toDims.height - newH / 2))
    );

    return {
      ...b,
      x: newX,
      y: newY,
      width: newW,
      height: newH,
    };
  });
}

export function loadSavedStudioTemplates(): SavedPosterTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedStudioTemplates(
  templates: SavedPosterTemplate[]
): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Storage full. Delete an older saved template or use a smaller backdrop.',
    };
  }
}
