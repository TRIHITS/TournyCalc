import React from 'react';
import { Palette, RotateCcw } from 'lucide-react';
import {
  clampCardOpacity,
  deriveThemeDefaultSwatches,
  POSTER_COLOR_PRESETS,
  PosterColorPreset,
} from '../data/posterLayouts';
import { resolveThemePalette } from '../data/trihitsAssets';
import { PosterColorPresetId, PosterCustomColors } from '../types/tournament';

interface PosterColorCustomizerProps {
  themeId: string;
  customColors?: PosterCustomColors;
  onChange: (next: PosterCustomColors) => void;
}

export const PosterColorCustomizer: React.FC<PosterColorCustomizerProps> = ({
  themeId,
  customColors,
  onChange,
}) => {
  const palette = resolveThemePalette(themeId);
  const autoDefaults = deriveThemeDefaultSwatches(palette);

  const activePresetId: PosterColorPresetId =
    customColors?.presetId ?? 'auto';
  const isAuto = activePresetId === 'auto';

  const currentPrimary = isAuto
    ? autoDefaults.primaryAccent
    : customColors?.primaryAccent || autoDefaults.primaryAccent;
  const currentSecondary = isAuto
    ? autoDefaults.secondaryGlow
    : customColors?.secondaryGlow || autoDefaults.secondaryGlow;
  const currentSurface = isAuto
    ? autoDefaults.cardSurfaceTint
    : customColors?.cardSurfaceTint || autoDefaults.cardSurfaceTint;
  const currentOpacity = clampCardOpacity(
    customColors?.cardOpacity ?? autoDefaults.cardOpacity
  );

  const isModified =
    activePresetId !== 'auto' || currentOpacity !== autoDefaults.cardOpacity;

  const handleSelectPreset = (preset: PosterColorPreset) => {
    if (preset.id === 'auto') {
      onChange({
        presetId: 'auto',
        primaryAccent: autoDefaults.primaryAccent,
        secondaryGlow: autoDefaults.secondaryGlow,
        cardSurfaceTint: autoDefaults.cardSurfaceTint,
        cardOpacity: currentOpacity,
      });
      return;
    }
    onChange({
      presetId: preset.id,
      primaryAccent: preset.primaryAccent,
      secondaryGlow: preset.secondaryGlow,
      cardSurfaceTint: preset.cardSurfaceTint,
      cardOpacity: preset.defaultOpacity,
    });
  };

  const handleColorSwatchChange = (
    key: 'primaryAccent' | 'secondaryGlow' | 'cardSurfaceTint',
    value: string
  ) => {
    onChange({
      presetId: activePresetId === 'auto' ? 'gold' : activePresetId,
      primaryAccent: key === 'primaryAccent' ? value : currentPrimary,
      secondaryGlow: key === 'secondaryGlow' ? value : currentSecondary,
      cardSurfaceTint: key === 'cardSurfaceTint' ? value : currentSurface,
      cardOpacity: currentOpacity,
    });
  };

  const handleOpacityChange = (opacity: number) => {
    onChange({
      presetId: activePresetId,
      primaryAccent: currentPrimary,
      secondaryGlow: currentSecondary,
      cardSurfaceTint: currentSurface,
      cardOpacity: clampCardOpacity(opacity),
    });
  };

  const handleReset = () => {
    onChange({
      presetId: 'auto',
      primaryAccent: autoDefaults.primaryAccent,
      secondaryGlow: autoDefaults.secondaryGlow,
      cardSurfaceTint: autoDefaults.cardSurfaceTint,
      cardOpacity: autoDefaults.cardOpacity,
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0f111a] p-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Palette className="h-3.5 w-3.5 text-[#f59e0b]" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#f59e0b]">
            Poster Color Customizer
          </span>
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={!isModified}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#161924] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-[#f59e0b]/60 hover:text-amber-300 disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset to Theme Default</span>
        </button>
      </div>

      {/* Quick Color Presets (Horizontal Scroll) */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
          <span>Quick Color Presets</span>
          <span className="font-mono-num text-[10px] text-slate-500">
            Scroll →
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1.5 no-scrollbar">
          {POSTER_COLOR_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            const dotPrimary =
              preset.id === 'auto'
                ? autoDefaults.primaryAccent
                : preset.primaryAccent;
            const dotSecondary =
              preset.id === 'auto'
                ? autoDefaults.secondaryGlow
                : preset.secondaryGlow;

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-slate-100'
                    : 'border-white/10 bg-[#161924] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <span className="relative flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                  <span
                    className="h-3 w-3 rounded-full border border-white/25"
                    style={{
                      background: `linear-gradient(135deg, ${dotPrimary} 55%, ${dotSecondary} 100%)`,
                    }}
                  />
                </span>
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3 Compact Custom Color Swatch Pickers */}
      <div className="grid grid-cols-3 gap-2">
        <ColorSwatchButton
          label="Primary Accent"
          hint="Borders & #1"
          value={currentPrimary}
          onChange={(val) => handleColorSwatchChange('primaryAccent', val)}
        />
        <ColorSwatchButton
          label="Secondary Glow"
          hint="Glow & Sub"
          value={currentSecondary}
          onChange={(val) => handleColorSwatchChange('secondaryGlow', val)}
        />
        <ColorSwatchButton
          label="Card Surface Tint"
          hint="Row Fill"
          value={currentSurface}
          onChange={(val) => handleColorSwatchChange('cardSurfaceTint', val)}
        />
      </div>

      {/* Opacity Slider (40% to 95%) */}
      <label className="block rounded-lg border border-white/[0.06] bg-[#161924] px-3 py-2">
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-300">
            Card Surface Opacity
          </span>
          <span className="font-mono-num font-semibold text-[#f59e0b]">
            {currentOpacity}%
          </span>
        </div>
        <input
          type="range"
          min={40}
          max={95}
          step={1}
          value={currentOpacity}
          onChange={(e) => handleOpacityChange(Number(e.target.value))}
          className="w-full accent-[#f59e0b] cursor-pointer"
        />
        <div className="mt-0.5 flex justify-between text-[10px] text-slate-500">
          <span>40% Glass (Shows Backdrop)</span>
          <span>95% Solid</span>
        </div>
      </label>
    </div>
  );
};

interface ColorSwatchButtonProps {
  label: string;
  hint: string;
  value: string;
  onChange: (hex: string) => void;
}

const ColorSwatchButton: React.FC<ColorSwatchButtonProps> = ({
  label,
  hint,
  value,
  onChange,
}) => (
  <label className="group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-lg border border-white/10 bg-[#161924] p-2 hover:border-[#f59e0b]/60 transition-colors">
    <div className="flex items-center gap-2">
      <span
        className="h-6 w-6 shrink-0 rounded-md border border-white/25 shadow-inner transition-transform group-hover:scale-105"
        style={{ backgroundColor: value }}
      />
      <span className="min-w-0 truncate font-mono-num text-[10px] uppercase text-slate-300">
        {value}
      </span>
    </div>
    <div className="min-w-0">
      <span className="block truncate text-[11px] font-semibold text-slate-100 leading-tight">
        {label}
      </span>
      <span className="block truncate text-[10px] text-slate-400 leading-tight">
        {hint}
      </span>
    </div>
    <input
      type="color"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="sr-only"
      aria-label={label}
    />
  </label>
);
