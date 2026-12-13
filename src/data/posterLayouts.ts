import {
  PosterColorPresetId,
  PosterConfig,
  PosterCustomColors,
} from '../types/tournament';
import { findBackdropPresetById } from './posterPresets';
import { resolveThemePalette, TrihitsThemePalette } from './trihitsAssets';

export type PosterLayoutCategory =
  | 'all'
  | 'featured'
  | 'esports'
  | 'hud'
  | 'editorial'
  | 'minimal';

export interface PosterLayoutCategoryMeta {
  id: PosterLayoutCategory;
  label: string;
}

export const POSTER_LAYOUT_CATEGORIES: PosterLayoutCategoryMeta[] = [
  { id: 'all', label: 'All 60' },
  { id: 'featured', label: 'Thematic & Framed' },
  { id: 'esports', label: 'Esports Broadcast' },
  { id: 'hud', label: 'Futuristic HUD' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'minimal', label: 'Minimal & Clean' },
];

export type PosterStructureKind =
  | 'standard'
  | 'spider-web'
  | 'manga-panel'
  | 'slanted-broadcast'
  | 'split-grid'
  | 'chamfer-hud'
  | 'magazine-hero'
  | 'glass-pro'
  | 'broadcast-tv'
  | 'podium-top3'
  | 'diagonal-slash'
  | 'matrix-16'
  | 'side-ribbon'
  | 'floating-pills'
  | 'rivalry-vs'
  | 'bottom-cinema'
  | 'bento-swiss'
  | 'brutalist'
  | 'newspaper'
  | 'polaroid-cards'
  | 'mono-line'
  | 'trophy-tower'
  | 'ribbon-cascade'
  | 'led-matrix';

export type PosterLayoutIconKey =
  | 'snowflake'
  | 'zap'
  | 'skull'
  | 'anchor'
  | 'columns'
  | 'cpu'
  | 'layout'
  | 'sparkles'
  | 'tv'
  | 'trophy'
  | 'slash'
  | 'flame'
  | 'crown'
  | 'grid'
  | 'bookmark'
  | 'layers'
  | 'hexagon'
  | 'swords'
  | 'film'
  | 'award'
  | 'shield'
  | 'circuit'
  | 'sun'
  | 'bot'
  | 'waves'
  | 'mountain'
  | 'gem'
  | 'scroll'
  | 'cloud-lightning'
  | 'pyramid'
  | 'terminal'
  | 'biohazard'
  | 'cog'
  | 'feather'
  | 'spray'
  | 'orbit'
  | 'leaf'
  | 'moon'
  | 'diamond'
  | 'box'
  | 'bold'
  | 'aperture'
  | 'newspaper'
  | 'camera'
  | 'minus'
  | 'medal'
  | 'flag'
  | 'monitor'
  | 'sliders'
  | 'compass';

export interface PosterLayoutDefinition {
  id: string;
  number: number;
  name: string;
  category: Exclude<PosterLayoutCategory, 'all'>;
  structure: PosterStructureKind;
  icon: PosterLayoutIconKey;
  subtitleTag: string;
}

export const DEFAULT_POSTER_LAYOUT_ID = 'esports-broadcast-tv';

const RAW_POSTER_LAYOUTS: PosterLayoutDefinition[] = [
  {
    id: 'spider-web-arachnid',
    number: 1,
    name: 'Spider-Web Arachnid',
    category: 'featured',
    structure: 'spider-web',
    icon: 'hexagon',
    subtitleTag: 'Corner spiderwebs, hanging crest & web dividers',
  },
  {
    id: 'anime-manga-impact',
    number: 2,
    name: 'Anime Manga Impact',
    category: 'featured',
    structure: 'manga-panel',
    icon: 'zap',
    subtitleTag: 'Angled manga panels, katakana & speed lines',
  },
  {
    id: 'pro-broadcast-slanted',
    number: 3,
    name: 'Pro Broadcast Slanted Bars',
    category: 'esports',
    structure: 'slanted-broadcast',
    icon: 'slash',
    subtitleTag: 'Slanted parallelogram RANK | TEAM | WIN | POINT | KILLS | TOTAL bars',
  },
  {
    id: 'christmas-frost-holly',
    number: 4,
    name: 'Christmas Frost & Holly',
    category: 'featured',
    structure: 'standard',
    icon: 'snowflake',
    subtitleTag: 'Snow-capped bars, holly & candy-cane #1 row',
  },
  {
    id: 'boomboom-explosive',
    number: 5,
    name: 'BoomBoom Comic Book',
    category: 'featured',
    structure: 'brutalist',
    icon: 'flame',
    subtitleTag: 'Black ink borders, starburst # & hard shadows',
  },
  {
    id: 'graveyard-gothic',
    number: 6,
    name: 'Graveyard Gothic',
    category: 'featured',
    structure: 'standard',
    icon: 'skull',
    subtitleTag: 'Arched tombstone top-3 cards & iron fence',
  },
  {
    id: 'sea-ship-pirate-armada',
    number: 7,
    name: 'Sea Ship / Pirate Armada',
    category: 'featured',
    structure: 'standard',
    icon: 'anchor',
    subtitleTag: 'Nautical rope border, ship helm & anchor badges',
  },
  {
    id: 'classic-split-grid',
    number: 5,
    name: 'Classic Split Grid',
    category: 'esports',
    structure: 'split-grid',
    icon: 'columns',
    subtitleTag: '2-column leaderboard (#1–6 / #7–12)',
  },
  {
    id: 'cyber-hud-chamfered',
    number: 6,
    name: 'Cyber HUD Chamfered',
    category: 'hud',
    structure: 'chamfer-hud',
    icon: 'cpu',
    subtitleTag: 'Clip-path cut corners & telemetry grid',
  },
  {
    id: 'magazine-hero-split',
    number: 7,
    name: 'Magazine Hero Split',
    category: 'editorial',
    structure: 'magazine-hero',
    icon: 'layout',
    subtitleTag: '40/60 champion crest showcase & table',
  },
  {
    id: 'minimalist-glass-pro',
    number: 8,
    name: 'Minimalist Glass Pro',
    category: 'minimal',
    structure: 'glass-pro',
    icon: 'sparkles',
    subtitleTag: 'Frosted translucent glass over backdrop',
  },
  {
    id: 'esports-broadcast-tv',
    number: 9,
    name: 'Esports Broadcast TV',
    category: 'esports',
    structure: 'broadcast-tv',
    icon: 'tv',
    subtitleTag: 'Lower-third scoreboard & live ticker',
  },
  {
    id: 'podium-spotlight-top3',
    number: 10,
    name: 'Podium Spotlight Top-3',
    category: 'featured',
    structure: 'podium-top3',
    icon: 'trophy',
    subtitleTag: 'Elevated Top-3 stage cards + standings',
  },
  {
    id: 'diagonal-slash-arena',
    number: 11,
    name: 'Diagonal Slash Arena',
    category: 'esports',
    structure: 'diagonal-slash',
    icon: 'slash',
    subtitleTag: 'Slanted kinetic race bars & speed stripes',
  },
  {
    id: 'neon-street-valorant',
    number: 12,
    name: 'Neon Street / Valorant',
    category: 'esports',
    structure: 'chamfer-hud',
    icon: 'flame',
    subtitleTag: 'Tactical agent slash blocks & neon bars',
  },
  {
    id: 'royal-championship-gold',
    number: 13,
    name: 'Royal Championship Gold',
    category: 'esports',
    structure: 'podium-top3',
    icon: 'crown',
    subtitleTag: 'Laurel wreath sovereign championship frame',
  },
  {
    id: 'compact-16-team-matrix',
    number: 14,
    name: 'Compact 16-Team Matrix',
    category: 'esports',
    structure: 'matrix-16',
    icon: 'grid',
    subtitleTag: 'Multi-tile compact matrix grid',
  },
  {
    id: 'side-ribbon-vertical',
    number: 15,
    name: 'Side-Ribbon Vertical',
    category: 'esports',
    structure: 'side-ribbon',
    icon: 'bookmark',
    subtitleTag: 'Vertical tournament spine banner + table',
  },
  {
    id: 'stacked-floating-pills',
    number: 16,
    name: 'Stacked Floating Pills',
    category: 'minimal',
    structure: 'floating-pills',
    icon: 'layers',
    subtitleTag: 'Capsule row pills floating in depth',
  },
  {
    id: 'hexagon-tactical-ops',
    number: 17,
    name: 'Hexagon Tactical Ops',
    category: 'hud',
    structure: 'chamfer-hud',
    icon: 'hexagon',
    subtitleTag: 'Honeycomb hex badges & stealth reticle',
  },
  {
    id: 'split-vs-rivalry-header',
    number: 18,
    name: 'Split VS Rivalry Header',
    category: 'esports',
    structure: 'rivalry-vs',
    icon: 'swords',
    subtitleTag: 'Head-to-head #1 vs #2 top duel header',
  },
  {
    id: 'bottom-heavy-cinema',
    number: 19,
    name: 'Bottom-Heavy Cinema',
    category: 'editorial',
    structure: 'bottom-cinema',
    icon: 'film',
    subtitleTag: 'Open top artwork window + lower deck',
  },
  {
    id: 'trophy-crest-watermark',
    number: 20,
    name: 'Trophy Crest Watermark',
    category: 'esports',
    structure: 'standard',
    icon: 'award',
    subtitleTag: 'Centered oversized trophy emblem overlay',
  },
  {
    id: 'dragon-scale-martial',
    number: 21,
    name: 'Dragon Scale / Martial',
    category: 'featured',
    structure: 'diagonal-slash',
    icon: 'shield',
    subtitleTag: 'Crimson dragon scale pattern & claw corners',
  },
  {
    id: 'circuit-board-tech',
    number: 22,
    name: 'Circuit Board Tech',
    category: 'hud',
    structure: 'chamfer-hud',
    icon: 'circuit',
    subtitleTag: 'PCB copper traces & microchip rank nodes',
  },
  {
    id: 'stadium-floodlight',
    number: 23,
    name: 'Stadium Floodlight',
    category: 'esports',
    structure: 'broadcast-tv',
    icon: 'sun',
    subtitleTag: 'Twin overhead arena beams & pitch glow',
  },
  {
    id: 'mecha-armor-plate',
    number: 24,
    name: 'Mecha Armor Plate',
    category: 'hud',
    structure: 'chamfer-hud',
    icon: 'bot',
    subtitleTag: 'Riveted steel armor panels & hazard trim',
  },
  {
    id: 'laser-grid-horizon',
    number: 25,
    name: 'Laser Grid Horizon',
    category: 'hud',
    structure: 'chamfer-hud',
    icon: 'waves',
    subtitleTag: 'Synthwave perspective horizon & neon beams',
  },
  {
    id: 'lava-magma-cracks',
    number: 26,
    name: 'Lava Magma Cracks',
    category: 'featured',
    structure: 'standard',
    icon: 'mountain',
    subtitleTag: 'Volcanic fissure veins & molten ember glow',
  },
  {
    id: 'arctic-glacier-shard',
    number: 27,
    name: 'Arctic Glacier Shard',
    category: 'featured',
    structure: 'diagonal-slash',
    icon: 'gem',
    subtitleTag: 'Crystalline ice facets & frost prism edges',
  },
  {
    id: 'samurai-bushido-scroll',
    number: 28,
    name: 'Samurai Bushido Scroll',
    category: 'featured',
    structure: 'side-ribbon',
    icon: 'scroll',
    subtitleTag: 'Vertical parchment spine & hanko stamp',
  },
  {
    id: 'lightning-storm-bolt',
    number: 29,
    name: 'Lightning Storm Bolt',
    category: 'featured',
    structure: 'diagonal-slash',
    icon: 'cloud-lightning',
    subtitleTag: 'High-voltage arc strikes & storm contrast',
  },
  {
    id: 'desert-dune-pharaoh',
    number: 30,
    name: 'Desert Dune / Pharaoh',
    category: 'featured',
    structure: 'standard',
    icon: 'pyramid',
    subtitleTag: 'Pyramid geometry & ancient gold scarab trim',
  },
  {
    id: 'cyberpunk-glitch',
    number: 31,
    name: 'Cyberpunk Glitch',
    category: 'hud',
    structure: 'chamfer-hud',
    icon: 'terminal',
    subtitleTag: 'Chromatic RGB offset & CRT scanlines',
  },
  {
    id: 'venom-biohazard',
    number: 32,
    name: 'Venom Biohazard',
    category: 'hud',
    structure: 'chamfer-hud',
    icon: 'biohazard',
    subtitleTag: 'Toxic honeycomb mesh & containment stripes',
  },
  {
    id: 'steampunk-brass',
    number: 33,
    name: 'Steampunk Brass',
    category: 'featured',
    structure: 'standard',
    icon: 'cog',
    subtitleTag: 'Clockwork gears, brass rivets & copper border',
  },
  {
    id: 'inferno-wings',
    number: 34,
    name: 'Inferno Wings',
    category: 'featured',
    structure: 'podium-top3',
    icon: 'feather',
    subtitleTag: 'Phoenix wing crest flanking #1 leader',
  },
  {
    id: 'royal-crown-jewel',
    number: 35,
    name: 'Royal Crown Jewel',
    category: 'esports',
    structure: 'podium-top3',
    icon: 'crown',
    subtitleTag: 'Faceted gemstone bezel & velvet sovereign tint',
  },
  {
    id: 'street-graffiti-tag',
    number: 36,
    name: 'Street Graffiti Tag',
    category: 'featured',
    structure: 'brutalist',
    icon: 'spray',
    subtitleTag: 'Urban stencil splatter & marker tape frames',
  },
  {
    id: 'space-orbit-galaxy',
    number: 37,
    name: 'Space Orbit / Galaxy',
    category: 'hud',
    structure: 'glass-pro',
    icon: 'orbit',
    subtitleTag: 'Orbital rings, starfield & nebula aura',
  },
  {
    id: 'jungle-temple-relic',
    number: 38,
    name: 'Jungle Temple Relic',
    category: 'featured',
    structure: 'standard',
    icon: 'leaf',
    subtitleTag: 'Carved stone temple glyphs & emerald vines',
  },
  {
    id: 'blood-moon-eclipse',
    number: 39,
    name: 'Blood Moon Eclipse',
    category: 'featured',
    structure: 'bottom-cinema',
    icon: 'moon',
    subtitleTag: 'Solar corona ring & crimson night vignette',
  },
  {
    id: 'diamond-royale-prism',
    number: 40,
    name: 'Diamond Royale Prism',
    category: 'esports',
    structure: 'podium-top3',
    icon: 'diamond',
    subtitleTag: 'Refractive crystal shards & prestige diamond',
  },
  {
    id: 'clean-swiss-bento-grid',
    number: 41,
    name: 'Clean Swiss Bento Grid',
    category: 'editorial',
    structure: 'bento-swiss',
    icon: 'box',
    subtitleTag: 'Modular Swiss Bento KPI blocks + grid',
  },
  {
    id: 'brutalist-heavy-impact',
    number: 42,
    name: 'Brutalist Heavy Impact',
    category: 'editorial',
    structure: 'brutalist',
    icon: 'bold',
    subtitleTag: 'Zero-radius raw blocks & offset hard shadows',
  },
  {
    id: 'dark-vignette-spotlight',
    number: 43,
    name: 'Dark Vignette Spotlight',
    category: 'minimal',
    structure: 'glass-pro',
    icon: 'aperture',
    subtitleTag: 'Radial center spotlight & moody edge fade',
  },
  {
    id: 'newspaper-sports-page',
    number: 44,
    name: 'Newspaper Sports Page',
    category: 'editorial',
    structure: 'newspaper',
    icon: 'newspaper',
    subtitleTag: 'Editorial broadsheet masthead & box score',
  },
  {
    id: 'polaroid-squad-cards',
    number: 45,
    name: 'Polaroid Squad Cards',
    category: 'editorial',
    structure: 'polaroid-cards',
    icon: 'camera',
    subtitleTag: 'Top-3 taped Polaroid snapshots + table',
  },
  {
    id: 'minimalist-mono-line',
    number: 46,
    name: 'Minimalist Mono Line',
    category: 'minimal',
    structure: 'mono-line',
    icon: 'minus',
    subtitleTag: 'Ultra-thin 1px hairline tabular discipline',
  },
  {
    id: 'dual-column-trophy-tower',
    number: 47,
    name: 'Dual-Column Trophy Tower',
    category: 'editorial',
    structure: 'trophy-tower',
    icon: 'medal',
    subtitleTag: 'Twin championship columns with crown bar',
  },
  {
    id: 'ribbon-banner-cascade',
    number: 48,
    name: 'Ribbon Banner Cascade',
    category: 'editorial',
    structure: 'ribbon-cascade',
    icon: 'flag',
    subtitleTag: 'Folded championship ribbons & stepped badges',
  },
  {
    id: 'scoreboard-led-matrix',
    number: 49,
    name: 'Scoreboard LED Matrix',
    category: 'hud',
    structure: 'led-matrix',
    icon: 'monitor',
    subtitleTag: 'Arena LED dot-matrix digital scoreboard',
  },
  {
    id: 'samurai-ink-brush',
    number: 51,
    name: 'Samurai Ink Brush',
    category: 'featured',
    structure: 'side-ribbon',
    icon: 'scroll',
    subtitleTag: 'Katana slash dividers, ink splatters & torii crest',
  },
  {
    id: 'aviation-radar-hud',
    number: 52,
    name: 'Aviation Radar HUD',
    category: 'hud',
    structure: 'chamfer-hud',
    icon: 'compass',
    subtitleTag: 'Flight telemetry reticle, sonar rings & wingman grid',
  },
  {
    id: 'grand-prix-checkered',
    number: 53,
    name: 'Grand Prix Checkered',
    category: 'esports',
    structure: 'diagonal-slash',
    icon: 'flag',
    subtitleTag: 'Checkered racing flags, lap stripes & carbon grid',
  },
  {
    id: 'wild-west-wanted',
    number: 54,
    name: 'Wild West Wanted',
    category: 'featured',
    structure: 'newspaper',
    icon: 'award',
    subtitleTag: 'Sheriff star badge, rope trim & frontier bounty header',
  },
  {
    id: 'sakura-petal-frame',
    number: 55,
    name: 'Sakura Petal Frame',
    category: 'featured',
    structure: 'ribbon-cascade',
    icon: 'sparkles',
    subtitleTag: 'Drifting sakura blossoms & Kyoto lantern header',
  },
  {
    id: 'vampire-cathedral-arch',
    number: 56,
    name: 'Vampire Cathedral Arch',
    category: 'featured',
    structure: 'standard',
    icon: 'moon',
    subtitleTag: 'Gothic stained-glass spires & crimson rose crest',
  },
  {
    id: 'deep-ocean-trident',
    number: 57,
    name: 'Deep Ocean Trident',
    category: 'featured',
    structure: 'standard',
    icon: 'anchor',
    subtitleTag: 'Atlantis trident crest, sonar waves & abyssal border',
  },
  {
    id: 'solar-corona-halo',
    number: 58,
    name: 'Solar Corona Halo',
    category: 'featured',
    structure: 'bottom-cinema',
    icon: 'sun',
    subtitleTag: 'Eclipse corona halo ring & celestial plasma frame',
  },
  {
    id: 'viking-rune-shield',
    number: 59,
    name: 'Viking Rune Shield',
    category: 'featured',
    structure: 'standard',
    icon: 'shield',
    subtitleTag: 'Nordic runic ring border & forged iron shield crest',
  },
  {
    id: 'grand-finals-double-crest',
    number: 60,
    name: 'Grand Finals Double Crest',
    category: 'esports',
    structure: 'podium-top3',
    icon: 'trophy',
    subtitleTag: 'Dual championship laurel wreath & gold stage pedestal',
  },
];

// Trim aliased duplicates to maintain an exact 60-layout library
const ALIASED_DEPRECATED_IDS = new Set([
  'blood-moon-eclipse',
  'ribbon-banner-cascade',
  'pro-league-minimal-dark',
]);

const LEGACY_LAYOUT_ALIASES: Record<string, string> = {
  'blood-moon-eclipse': 'solar-corona-halo',
  'ribbon-banner-cascade': 'sakura-petal-frame',
  'pro-league-minimal-dark': 'dark-vignette-spotlight',
};

export const POSTER_LAYOUTS: PosterLayoutDefinition[] = RAW_POSTER_LAYOUTS.filter(
  (layout) => !ALIASED_DEPRECATED_IDS.has(layout.id)
).map((layout, index) => ({
  ...layout,
  number: index + 1,
}));

export function resolvePosterLayout(layoutId?: string): PosterLayoutDefinition {
  if (layoutId) {
    const resolvedId = LEGACY_LAYOUT_ALIASES[layoutId] ?? layoutId;
    const found = POSTER_LAYOUTS.find((l) => l.id === resolvedId);
    if (found) return found;
  }
  return (
    POSTER_LAYOUTS.find((l) => l.id === DEFAULT_POSTER_LAYOUT_ID) ??
    POSTER_LAYOUTS[0]
  );
}

export interface PosterColorPreset {
  id: PosterColorPresetId;
  label: string;
  primaryAccent: string;
  secondaryGlow: string;
  cardSurfaceTint: string;
  defaultOpacity: number;
}

export const POSTER_COLOR_PRESETS: PosterColorPreset[] = [
  {
    id: 'auto',
    label: 'Theme Auto',
    primaryAccent: '#f59e0b',
    secondaryGlow: '#fb923c',
    cardSurfaceTint: '#111827',
    defaultOpacity: 82,
  },
  {
    id: 'gold',
    label: 'Championship Gold',
    primaryAccent: '#f59e0b',
    secondaryGlow: '#fde047',
    cardSurfaceTint: '#17140d',
    defaultOpacity: 84,
  },
  {
    id: 'crimson',
    label: 'Crimson Red',
    primaryAccent: '#ef4444',
    secondaryGlow: '#fb7185',
    cardSurfaceTint: '#1f0b10',
    defaultOpacity: 82,
  },
  {
    id: 'cyan',
    label: 'Neon Cyan',
    primaryAccent: '#06b6d4',
    secondaryGlow: '#22d3ee',
    cardSurfaceTint: '#081826',
    defaultOpacity: 80,
  },
  {
    id: 'venom',
    label: 'Venom Green',
    primaryAccent: '#84cc16',
    secondaryGlow: '#4ade80',
    cardSurfaceTint: '#0b180d',
    defaultOpacity: 84,
  },
  {
    id: 'purple',
    label: 'Royal Purple',
    primaryAccent: '#a855f7',
    secondaryGlow: '#e879f9',
    cardSurfaceTint: '#170d29',
    defaultOpacity: 82,
  },
  {
    id: 'ice',
    label: 'Ice Blue',
    primaryAccent: '#38bdf8',
    secondaryGlow: '#bae6fd',
    cardSurfaceTint: '#0c1d33',
    defaultOpacity: 78,
  },
  {
    id: 'sunset',
    label: 'Sunset Orange',
    primaryAccent: '#f97316',
    secondaryGlow: '#facc15',
    cardSurfaceTint: '#211008',
    defaultOpacity: 82,
  },
  {
    id: 'pink',
    label: 'Hot Pink',
    primaryAccent: '#ec4899',
    secondaryGlow: '#f472b6',
    cardSurfaceTint: '#210c1c',
    defaultOpacity: 80,
  },
  {
    id: 'obsidian',
    label: 'Pure White/Obsidian',
    primaryAccent: '#f8fafc',
    secondaryGlow: '#94a3b8',
    cardSurfaceTint: '#0b0d14',
    defaultOpacity: 86,
  },
];

export const DEFAULT_CUSTOM_COLORS: PosterCustomColors = {
  presetId: 'auto',
  primaryAccent: '#f59e0b',
  secondaryGlow: '#fb923c',
  cardSurfaceTint: '#111827',
  cardOpacity: 82,
};

export function clampCardOpacity(val: number | undefined): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 82;
  return Math.max(40, Math.min(95, Math.round(val)));
}

export function parseColorToRgb(input: string): [number, number, number] {
  const trimmed = input.trim();
  const hexMatch = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(trimmed);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((ch) => ch + ch)
        .join('');
    }
    const intVal = parseInt(hex, 16);
    return [(intVal >> 16) & 255, (intVal >> 8) & 255, intVal & 255];
  }
  const rgbMatch = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(trimmed);
  if (rgbMatch) {
    return [
      Math.max(0, Math.min(255, parseInt(rgbMatch[1], 10))),
      Math.max(0, Math.min(255, parseInt(rgbMatch[2], 10))),
      Math.max(0, Math.min(255, parseInt(rgbMatch[3], 10))),
    ];
  }
  return [17, 24, 39];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function normalizeHexColor(input: string, fallback = '#f59e0b'): string {
  const trimmed = (input || '').trim();
  if (/^#[a-f\d]{6}$/i.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[a-f\d]{3}$/i.test(trimmed)) {
    const [, a, b, c] = trimmed;
    return `#${a}${a}${b}${b}${c}${c}`.toLowerCase();
  }
  if (/^rgba?\(/i.test(trimmed)) {
    const [r, g, b] = parseColorToRgb(trimmed);
    return rgbToHex(r, g, b);
  }
  return fallback;
}

export function hexWithAlpha(color: string, alpha: number): string {
  const [r, g, b] = parseColorToRgb(color);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped.toFixed(2)})`;
}

export function getRelativeLuminance(color: string): number {
  const [r, g, b] = parseColorToRgb(color).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastTextColor(bgColor: string): string {
  return getRelativeLuminance(bgColor) > 0.42 ? '#0b0f19' : '#f8fafc';
}

export function deriveThemeDefaultSwatches(
  palette: TrihitsThemePalette
): PosterCustomColors {
  const primaryAccent = normalizeHexColor(palette.pa, '#f59e0b');
  const secondaryGlow = normalizeHexColor(
    palette.glowColor || palette.tot || palette.pa,
    primaryAccent
  );
  const cardSurfaceTint = normalizeHexColor(
    palette.row || palette.bgStart,
    '#111827'
  );
  return {
    presetId: 'auto',
    primaryAccent,
    secondaryGlow,
    cardSurfaceTint,
    cardOpacity: 82,
  };
}

export interface EffectivePosterColors {
  presetId: PosterColorPresetId;
  primary: string;
  primaryContrast: string;
  secondary: string;
  secondaryGlowRgba: string;
  surfaceHex: string;
  cardOpacity: number;
  rowBg: string;
  rowAltBg: string;
  headerBg: string;
  headerText: string;
  r1Bg: string;
  r1Text: string;
  totalBg: string;
  totalText: string;
  borderColor: string;
  subtleBorder: string;
  headlineColor: string;
  textColor: string;
  mutedText: string;
}

export function resolveEffectivePosterColors(
  poster: PosterConfig,
  basePalette?: TrihitsThemePalette
): EffectivePosterColors {
  const backdropPreset = poster.backdropId
    ? findBackdropPresetById(poster.backdropId)
    : undefined;
  const palette =
    basePalette ??
    resolveThemePalette(backdropPreset?.id || poster.theme);
  const themeSwatches = deriveThemeDefaultSwatches(palette);
  const custom = poster.customColors;
  const presetId: PosterColorPresetId = custom?.presetId ?? 'auto';
  const cardOpacity = clampCardOpacity(
    custom?.cardOpacity ?? backdropPreset?.defaultOpacity ?? 82
  );
  const alpha = cardOpacity / 100;

  const isAuto = presetId === 'auto';
  const useDarkInk = Boolean(
    poster.autoContrastDarkText ?? backdropPreset?.lightSurface
  );
  const primary = isAuto
    ? backdropPreset?.primary || themeSwatches.primaryAccent
    : normalizeHexColor(custom?.primaryAccent || '', themeSwatches.primaryAccent);
  const secondary = isAuto
    ? backdropPreset?.secondary || themeSwatches.secondaryGlow
    : normalizeHexColor(custom?.secondaryGlow || '', themeSwatches.secondaryGlow);
  const surfaceHex = isAuto
    ? useDarkInk
      ? '#f5f0e6'
      : backdropPreset?.surfaceTint || themeSwatches.cardSurfaceTint
    : normalizeHexColor(custom?.cardSurfaceTint || '', themeSwatches.cardSurfaceTint);

  const [sr, sg, sb] = parseColorToRgb(surfaceHex);
  const surfaceLuminance = getRelativeLuminance(surfaceHex);
  const isLightSurface =
    (isAuto && useDarkInk) || (!isAuto && surfaceLuminance > 0.45) || surfaceLuminance > 0.45;

  const altShift = isLightSurface ? -14 : 10;
  const altHex = rgbToHex(sr + altShift, sg + altShift, sb + altShift);

  const rowBg = hexWithAlpha(surfaceHex, alpha);
  const rowAltBg = hexWithAlpha(altHex, Math.min(0.96, alpha + 0.03));
  const headerBg = isAuto
    ? useDarkInk
      ? hexWithAlpha(primary, 0.16)
      : palette.th.startsWith('#')
        ? hexWithAlpha(palette.th, Math.min(0.95, alpha + 0.08))
        : palette.th
    : hexWithAlpha(primary, 0.24);

  const headerText = isAuto
    ? useDarkInk
      ? '#0f172a'
      : palette.thc
    : isLightSurface
      ? '#0f172a'
      : primary;

  const textColor = isAuto
    ? useDarkInk
      ? '#0f172a'
      : palette.pt
    : isLightSurface
      ? '#0f172a'
      : '#f8fafc';
  const mutedText = isLightSurface
    ? 'rgba(15, 23, 42, 0.72)'
    : 'rgba(248, 250, 252, 0.72)';

  const r1Bg = isAuto ? (useDarkInk ? primary : palette.r1) : primary;
  const r1Text = isAuto
    ? useDarkInk
      ? '#ffffff'
      : palette.r1c
    : getContrastTextColor(primary);
  const totalBg = isAuto ? (useDarkInk ? primary : palette.tot) : primary;
  const totalText = isAuto
    ? useDarkInk
      ? '#ffffff'
      : palette.totc
    : getContrastTextColor(primary);

  const headlineColor = useDarkInk
    ? '#0f172a'
    : isAuto
      ? palette.h1
      : '#ffffff';

  return {
    presetId,
    primary,
    primaryContrast: getContrastTextColor(primary),
    secondary,
    secondaryGlowRgba: hexWithAlpha(secondary, 0.36),
    surfaceHex,
    cardOpacity,
    rowBg,
    rowAltBg,
    headerBg,
    headerText,
    r1Bg,
    r1Text,
    totalBg,
    totalText,
    borderColor: hexWithAlpha(primary, 0.46),
    subtleBorder: isLightSurface
      ? 'rgba(15, 23, 42, 0.16)'
      : 'rgba(255, 255, 255, 0.14)',
    headlineColor,
    textColor,
    mutedText,
  };
}

export interface StoredPosterStudioStyle {
  backdropId?: string;
  layoutId?: string;
  autoMatchDesign?: boolean;
  autoContrastDarkText?: boolean;
  posterMode?: PosterConfig['posterMode'];
  customColors?: PosterCustomColors;
  customStudio?: PosterConfig['customStudio'];
}

const POSTER_STYLE_STORAGE_KEY = 'dag_poster_studio_style_v1';

export function loadSavedPosterStyle(
  tournamentId?: string
): StoredPosterStudioStyle | null {
  if (!tournamentId) return null;
  try {
    const raw = localStorage.getItem(POSTER_STYLE_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, StoredPosterStudioStyle>;
    return map[tournamentId] ?? null;
  } catch {
    return null;
  }
}

export function savePosterStyle(
  tournamentId: string,
  style: StoredPosterStudioStyle
): void {
  if (!tournamentId) return;
  try {
    const raw = localStorage.getItem(POSTER_STYLE_STORAGE_KEY);
    const map: Record<string, StoredPosterStudioStyle> = raw
      ? (JSON.parse(raw) as Record<string, StoredPosterStudioStyle>)
      : {};
    map[tournamentId] = {
      ...(map[tournamentId] ?? {}),
      ...style,
    };
    localStorage.setItem(POSTER_STYLE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}
