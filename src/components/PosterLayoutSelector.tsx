import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Aperture,
  Award,
  Biohazard,
  Bold,
  Bookmark,
  Bot,
  Box,
  Camera,
  CloudLightning,
  Cog,
  Columns2,
  Compass,
  Cpu,
  Crown,
  Diamond,
  Feather,
  Film,
  Flag,
  Flame,
  Gem,
  Grid2x2,
  Hexagon,
  Layers,
  LayoutGrid,
  Leaf,
  Medal,
  Minus,
  Monitor,
  Moon,
  Mountain,
  Newspaper,
  Orbit,
  Pyramid,
  ScrollText,
  Search,
  Shield,
  Skull,
  Slash,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  SprayCan,
  Sun,
  Swords,
  Terminal,
  Trophy,
  Tv,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import {
  POSTER_LAYOUT_CATEGORIES,
  POSTER_LAYOUTS,
  PosterLayoutCategory,
  PosterLayoutIconKey,
  resolvePosterLayout,
} from '../data/posterLayouts';

interface PosterLayoutSelectorProps {
  selectedLayoutId?: string;
  onSelectLayout: (layoutId: string) => void;
}

const LAYOUT_ICON_MAP: Record<
  PosterLayoutIconKey,
  React.ComponentType<{ className?: string }>
> = {
  snowflake: Snowflake,
  zap: Zap,
  skull: Skull,
  anchor: Anchor,
  columns: Columns2,
  cpu: Cpu,
  layout: LayoutGrid,
  sparkles: Sparkles,
  tv: Tv,
  trophy: Trophy,
  slash: Slash,
  flame: Flame,
  crown: Crown,
  grid: Grid2x2,
  bookmark: Bookmark,
  layers: Layers,
  hexagon: Hexagon,
  swords: Swords,
  film: Film,
  award: Award,
  shield: Shield,
  circuit: Cpu,
  sun: Sun,
  bot: Bot,
  waves: Waves,
  mountain: Mountain,
  gem: Gem,
  scroll: ScrollText,
  'cloud-lightning': CloudLightning,
  pyramid: Pyramid,
  terminal: Terminal,
  biohazard: Biohazard,
  cog: Cog,
  feather: Feather,
  spray: SprayCan,
  orbit: Orbit,
  leaf: Leaf,
  moon: Moon,
  diamond: Diamond,
  box: Box,
  bold: Bold,
  aperture: Aperture,
  newspaper: Newspaper,
  camera: Camera,
  minus: Minus,
  medal: Medal,
  flag: Flag,
  monitor: Monitor,
  sliders: SlidersHorizontal,
  compass: Compass,
};

export const PosterLayoutSelector: React.FC<PosterLayoutSelectorProps> = ({
  selectedLayoutId,
  onSelectLayout,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<PosterLayoutCategory>('all');

  const activeLayout = useMemo(
    () => resolvePosterLayout(selectedLayoutId),
    [selectedLayoutId]
  );

  const filteredLayouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return POSTER_LAYOUTS.filter((layout) => {
      if (category !== 'all' && layout.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        layout.name.toLowerCase().includes(q) ||
        layout.subtitleTag.toLowerCase().includes(q) ||
        String(layout.number).includes(q)
      );
    });
  }, [category, searchQuery]);

  return (
    <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0f111a] p-3.5">
      {/* Header + Active Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[#f59e0b]">
          60 Design Layouts
        </span>
        <span className="max-w-full truncate rounded-md border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-amber-300">
          #{String(activeLayout.number).padStart(2, '0')} · {activeLayout.name}
        </span>
      </div>

      {/* Quick Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search 60 layouts (e.g. Slanted, Spider, Samurai, Trophy...)"
          className="w-full rounded-lg border border-white/10 bg-[#161924] py-1.5 pr-8 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#f59e0b] focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear layout search"
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {POSTER_LAYOUT_CATEGORIES.map((tab) => {
          const isActive = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-amber-300'
                  : 'border-white/10 bg-[#161924] text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 2-Column Scrollable Grid */}
      {filteredLayouts.length === 0 ? (
        <div className="rounded-lg border border-white/[0.06] bg-[#161924] px-3 py-5 text-center text-xs text-slate-400">
          No layouts matched "{searchQuery}".
        </div>
      ) : (
        <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1">
          {filteredLayouts.map((layout) => {
            const isSelected = activeLayout.id === layout.id;
            const IconComp = LAYOUT_ICON_MAP[layout.icon] ?? LayoutGrid;
            return (
              <button
                key={layout.id}
                type="button"
                onClick={() => onSelectLayout(layout.id)}
                className={`group flex min-w-0 items-center gap-2 rounded-lg border p-2 text-left transition-colors ${
                  isSelected
                    ? 'border-[#f59e0b] bg-[#f59e0b]/12 text-white shadow-[0_0_12px_rgba(245,158,11,0.18)]'
                    : 'border-white/10 bg-[#161924] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    isSelected
                      ? 'border-[#f59e0b]/60 bg-[#f59e0b]/20 text-[#f59e0b]'
                      : 'border-white/10 bg-[#0f111a] text-slate-400 group-hover:text-slate-200'
                  }`}
                >
                  <IconComp className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-[10px] font-mono-num text-slate-400">
                    <span>#{String(layout.number).padStart(2, '0')}</span>
                  </span>
                  <span className="block truncate text-[11px] font-semibold leading-tight">
                    {layout.name}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
