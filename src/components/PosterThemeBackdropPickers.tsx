import React, { useMemo, useState } from 'react';
import {
  Box,
  Image as ImageIcon,
  Layers,
  Link2,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BACKDROP_CATEGORIES,
  BackdropCategory,
  getBackdropDataUrl,
  POSTER_BACKDROPS_60,
  PosterBackdropPreset,
} from '../data/posterPresets';
import { SavedBackdrop } from '../utils/backdropStorage';

interface PosterThemeBackdropPickersProps {
  autoMatchDesign: boolean;
  onToggleAutoMatch: (next: boolean) => void;
  activeThemeId: string;
  activeBackdropId?: string;
  customBgDataUrl?: string;
  customGlbUrl?: string;
  savedBackdrops: SavedBackdrop[];
  onSelectBackdrop: (backdrop: PosterBackdropPreset) => void;
  onSelectSavedBackdrop: (dataUrl: string) => void;
  onDeleteSavedBackdrop: (id: string) => void;
  onClearBackdrop: () => void;
  onTriggerGalleryUpload: () => void;
  onTriggerGlbUpload: () => void;
  onApplyImageUrl: (url: string) => void;
}

export const PosterThemeBackdropPickers: React.FC<
  PosterThemeBackdropPickersProps
> = ({
  autoMatchDesign,
  onToggleAutoMatch,
  activeThemeId,
  activeBackdropId,
  customBgDataUrl,
  customGlbUrl,
  savedBackdrops,
  onSelectBackdrop,
  onSelectSavedBackdrop,
  onDeleteSavedBackdrop,
  onClearBackdrop,
  onTriggerGalleryUpload,
  onTriggerGlbUpload,
  onApplyImageUrl,
}) => {
  const [backdropSearch, setBackdropSearch] = useState('');
  const [backdropCat, setBackdropCat] = useState<BackdropCategory>('all');
  const [urlInput, setUrlInput] = useState('');

  const filteredBackdrops = useMemo(() => {
    const q = backdropSearch.trim().toLowerCase();
    return POSTER_BACKDROPS_60.filter((b) => {
      if (backdropCat !== 'all' && b.category !== backdropCat) return false;
      if (!q) return true;
      return (
        b.label.toLowerCase().includes(q) ||
        b.signatureFrameLabel.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        String(b.number).includes(q)
      );
    });
  }, [backdropCat, backdropSearch]);

  const effectiveActiveBackdropId =
    !customBgDataUrl && activeBackdropId
      ? activeBackdropId
      : !customBgDataUrl
        ? activeThemeId
        : '';

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    onApplyImageUrl(trimmed);
  };

  return (
    <div className="space-y-4">
      {/* 1. Smart Auto-Match Toggle */}
      <div className="rounded-xl border border-[#f59e0b]/30 bg-[#161924] p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/40">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 leading-snug">
                Auto-Match Layout & Colors with Backdrop
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                {autoMatchDesign
                  ? 'ON — Selecting any 3D or Illustrated Backdrop applies its signature layout & accent palette.'
                  : 'OFF — Mix any Backdrop, Layout, and Color palette freely.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoMatchDesign}
            onClick={() => onToggleAutoMatch(!autoMatchDesign)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
              autoMatchDesign
                ? 'border-[#f59e0b] bg-[#f59e0b]'
                : 'border-white/20 bg-[#0f111a]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                autoMatchDesign ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
            <span className="sr-only">
              Auto-Match Layout & Colors with Backdrop
            </span>
          </button>
        </div>
      </div>

      {/* 2. 60 Free 3D & Illustrated Backdrops + Gallery / URL / .GLB Uploads */}
      <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0f111a] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ImageIcon className="h-3.5 w-3.5 text-[#f59e0b]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#f59e0b]">
              60 Free 3D & Illustrated Backdrops
            </span>
          </div>
          {(customBgDataUrl || customGlbUrl || activeBackdropId) && (
            <button
              type="button"
              onClick={onClearBackdrop}
              className="text-[11px] font-medium text-rose-400 hover:underline"
            >
              Clear Backdrop
            </button>
          )}
        </div>

        {/* Upload From Gallery + Upload Free .GLB 3D Model */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onTriggerGalleryUpload}
            className="flex min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[#f59e0b]/40 bg-[#161924] px-2.5 py-2 text-[11px] font-semibold text-amber-300 hover:border-[#f59e0b] hover:bg-[#f59e0b]/12 transition-colors"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Upload From Phone Gallery</span>
          </button>

          <button
            type="button"
            onClick={onTriggerGlbUpload}
            className="flex min-w-0 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#161924] px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:border-[#f59e0b]/50 hover:text-amber-300 transition-colors"
          >
            <Box className="h-3.5 w-3.5 shrink-0 text-[#f59e0b]" />
            <span className="truncate">Upload Free .GLB 3D Model</span>
          </button>
        </div>

        {/* Paste Image Link */}
        <form onSubmit={handleSubmitUrl} className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Link2 className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste Image Link (https://...)"
              className="w-full rounded-lg border border-white/10 bg-[#161924] py-1.5 pr-7 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#f59e0b] focus:outline-none"
            />
            {urlInput && (
              <button
                type="button"
                onClick={() => setUrlInput('')}
                aria-label="Clear image URL"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="shrink-0 rounded-lg border border-[#f59e0b]/50 bg-[#f59e0b]/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-[#f59e0b]/25 whitespace-nowrap"
          >
            Apply
          </button>
        </form>

        {customGlbUrl && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Box className="h-3.5 w-3.5 shrink-0 text-[#f59e0b]" />
              <span className="truncate">Custom .GLB 3D model active</span>
            </span>
            <button
              type="button"
              onClick={onClearBackdrop}
              className="shrink-0 text-[10px] font-semibold text-rose-300 hover:underline"
            >
              Remove
            </button>
          </div>
        )}

        {/* User Saved Custom Backdrops */}
        {savedBackdrops.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3 w-3 text-[#f59e0b]" />
                Saved Custom Wallpapers
              </span>
              <span className="font-mono-num text-[10px] text-amber-400">
                {savedBackdrops.length} saved
              </span>
            </div>
            <div className="grid max-h-28 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
              {savedBackdrops.map((item) => {
                const active = customBgDataUrl === item.dataUrl;
                return (
                  <div
                    key={item.id}
                    className={`flex min-w-0 items-center gap-1 rounded-lg border pr-1 transition-colors ${
                      active
                        ? 'border-[#f59e0b] bg-[#f59e0b]/12 text-slate-100'
                        : 'border-white/10 bg-[#161924] text-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSavedBackdrop(item.dataUrl)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1.5 text-left text-[11px] font-medium"
                    >
                      <img
                        src={item.dataUrl}
                        alt=""
                        className="h-5 w-5 shrink-0 rounded object-cover"
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSavedBackdrop(item.id)}
                      title="Delete saved backdrop"
                      aria-label={`Delete saved backdrop ${item.label}`}
                      className="shrink-0 rounded p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Search Backdrops */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={backdropSearch}
            onChange={(e) => setBackdropSearch(e.target.value)}
            placeholder="Search 60 backdrops (e.g. Trophy, Katana, Spider, BoomBoom...)"
            className="w-full rounded-lg border border-white/10 bg-[#161924] py-1.5 pr-8 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#f59e0b] focus:outline-none"
          />
          {backdropSearch && (
            <button
              type="button"
              onClick={() => setBackdropSearch('')}
              aria-label="Clear backdrop search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {BACKDROP_CATEGORIES.map((tab) => {
            const active = backdropCat === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBackdropCat(tab.id)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-amber-300'
                    : 'border-white/10 bg-[#161924] text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {filteredBackdrops.length === 0 ? (
          <div className="rounded-lg border border-white/[0.06] bg-[#161924] py-4 text-center text-xs text-slate-400">
            No backdrops matched "{backdropSearch}".
          </div>
        ) : (
          <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1">
            {filteredBackdrops.map((bd) => {
              const active = effectiveActiveBackdropId === bd.id;
              const thumbSrc = getBackdropDataUrl(bd);
              return (
                <button
                  key={bd.id}
                  type="button"
                  onClick={() => onSelectBackdrop(bd)}
                  className={`flex min-w-0 items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors ${
                    active
                      ? 'border-[#f59e0b] bg-[#f59e0b]/12 text-slate-100'
                      : 'border-white/10 bg-[#161924] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <img
                    src={thumbSrc}
                    alt=""
                    loading="lazy"
                    className="h-8 w-6 shrink-0 rounded object-cover border border-white/15"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-1 font-mono-num text-[9px] text-slate-400 leading-none">
                      <span>#{String(bd.number).padStart(2, '0')}</span>
                      {bd.is3D && (
                        <span className="rounded-xs border border-[#f59e0b]/45 bg-[#f59e0b]/15 px-1 py-0.2 text-[8px] font-bold text-amber-300">
                          3D
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] font-semibold leading-tight">
                      {bd.label}
                    </span>
                    <span className="block truncate text-[9px] text-slate-400 leading-tight">
                      {bd.signatureFrameLabel}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
