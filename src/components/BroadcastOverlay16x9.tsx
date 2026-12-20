import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, MapPin, Radio, Trophy, Users } from 'lucide-react';
import {
  BroadcastOverlayState,
  TeamStanding,
  Tournament,
} from '../types/tournament';
import {
  BroadcastStandingRow12,
  computeOverlayStandings12,
  countTeamsAlive,
  resolveActiveOverlayMatch,
} from '../utils/broadcastOverlay';
import { BroadcastPixelFxLayers } from './BroadcastPixelFxLayers';
import { AliveIndicatorSvg } from './SquadAliveTracker';

interface BroadcastOverlay16x9Props {
  tournament: Tournament;
  standings: TeamStanding[];
  overlayState: BroadcastOverlayState;
  /** True when rendered in standalone OBS/Prism ?mode=overlay URL (keeps cutouts strictly pure transparent). */
  standalone?: boolean;
  /** Optional subtle visual guide label inside transparent cutouts during in-app preview only (hidden in HUD-hidden / standalone). */
  showCutoutLabels?: boolean;
}

const CANVAS_W = 1920;
const CANVAS_H = 1080;

const TeamLogoCell: React.FC<{
  row: BroadcastStandingRow12;
  sizeClass: string;
}> = ({ row, sizeClass }) => {
  if (row.team.logoDataUrl) {
    return (
      <img
        src={row.team.logoDataUrl}
        alt={row.team.name}
        className={`${sizeClass} shrink-0 rounded bg-[#0c1018] object-contain p-[2px] border border-white/15`}
      />
    );
  }
  return (
    <span
      className={`${sizeClass} shrink-0 flex items-center justify-center rounded border border-amber-400/40 bg-gradient-to-br from-[#1f2937] to-[#0b0f18] font-mono-num text-[11px] font-black text-amber-300`}
    >
      {row.tag.slice(0, 2)}
    </span>
  );
};

const StandingsTable12: React.FC<{
  rows: BroadcastStandingRow12[];
  shape: BroadcastOverlayState['aliveShape'];
  auraColor: string;
  variant: 'compact' | 'tall' | 'floating';
  isChroma: boolean;
}> = ({ rows, shape, auraColor, variant, isChroma }) => {
  const isTall = variant === 'tall';
  const isFloating = variant === 'floating';
  const panelBg = isChroma
    ? 'bg-[#070a12]'
    : isFloating
      ? 'bg-[#070a12]/88 backdrop-blur-md'
      : 'bg-[#070a12]/94';

  const rowText = isTall ? 'text-[16px]' : 'text-[14px]';
  const logoSize = isTall ? 'h-[34px] w-[34px]' : 'h-[25px] w-[25px]';
  const iconSize = isTall ? 'h-[22px] w-[22px]' : 'h-[18px] w-[18px]';
  const colsClass = isTall
    ? 'grid-cols-[44px_1fr_54px_62px_108px]'
    : 'grid-cols-[36px_1fr_42px_48px_86px]';

  return (
    <div
      data-broadcast-dark="true"
      className={`flex h-full w-full flex-col rounded-xl border-2 ${panelBg}`}
      style={{
        borderColor: auraColor,
        boxShadow: `0 0 18px ${auraColor}44, inset 0 1px 0 rgba(255,255,255,0.2)`,
      }}
    >
      {/* Header ribbon */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 rounded-t-[10px] border-b px-3.5 py-2"
        style={{
          borderBottomColor: `${auraColor}66`,
          background: `linear-gradient(90deg, ${auraColor}30 0%, rgba(15,23,42,0.95) 60%, rgba(251,191,36,0.18) 100%)`,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Trophy className="h-[18px] w-[18px] shrink-0 text-amber-400" />
          <span
            className={`truncate font-display font-black uppercase tracking-wider text-white ${
              isTall ? 'text-[17px]' : 'text-[14px]'
            }`}
          >
            LIVE 12-TEAM STANDINGS
          </span>
        </div>
        <span className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 font-mono-num text-[11px] font-black text-slate-950">
          TOP {rows.length}
        </span>
      </div>

      {/* Column header */}
      <div
        className={`grid ${colsClass} shrink-0 items-center gap-1.5 border-b border-white/15 bg-[#0c111d] px-3 py-1.5 font-mono-num text-[11px] font-bold uppercase tracking-wider text-slate-300`}
      >
        <span>#</span>
        <span>TEAM</span>
        <span className="text-right">K</span>
        <span className="text-right text-amber-300">PTS</span>
        <span className="text-center">ALIVE</span>
      </div>

      {/* 12 team rows */}
      <div className="flex flex-1 min-h-0 flex-col divide-y divide-white/[0.07]">
        {rows.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-4 text-center text-[15px] font-semibold text-slate-400">
            Waiting for squads...
          </div>
        ) : (
          rows.map((row) => {
            const isFirst = row.rank === 1;
            return (
              <div
                key={row.team.id}
                className={`grid ${colsClass} flex-1 min-h-0 items-center gap-1.5 px-3 transition-colors ${
                  row.isWiped
                    ? 'bg-black/45 opacity-60'
                    : isFirst
                      ? 'bg-gradient-to-r from-amber-500/20 via-amber-500/8 to-transparent border-l-4 border-l-amber-400'
                      : row.rank % 2 === 0
                        ? 'bg-white/[0.025]'
                        : 'bg-transparent'
                }`}
              >
                <span
                  className={`font-mono-num font-black tabular-nums ${
                    isTall ? 'text-[17px]' : 'text-[14px]'
                  } ${
                    row.isWiped
                      ? 'text-slate-500'
                      : isFirst
                        ? 'text-amber-300'
                        : 'text-slate-200'
                  }`}
                >
                  #{row.rank}
                </span>

                <div className="flex items-center gap-2 min-w-0">
                  <TeamLogoCell row={row} sizeClass={logoSize} />
                  <span
                    className={`truncate font-display font-black uppercase tracking-wide ${rowText} ${
                      row.isWiped
                        ? 'text-slate-400 line-through decoration-rose-500/70'
                        : 'text-white'
                    }`}
                  >
                    {row.tag}
                  </span>
                </div>

                <span
                  className={`text-right font-mono-num font-bold tabular-nums ${rowText} ${
                    row.isWiped ? 'text-slate-500' : 'text-sky-200'
                  }`}
                >
                  {row.liveKills > 0 ? row.liveKills : row.totalKills}
                </span>

                <span
                  className={`text-right font-mono-num font-black tabular-nums ${
                    isTall ? 'text-[18px]' : 'text-[15px]'
                  } ${
                    row.isWiped
                      ? 'text-slate-500'
                      : isFirst
                        ? 'text-amber-300'
                        : 'text-amber-400'
                  }`}
                >
                  {row.totalPoints}
                </span>

                <div
                  className="grid grid-cols-4 items-center justify-items-center gap-[2px]"
                  aria-label={`${row.tag} player alive status P1 to P4`}
                >
                  {row.playerStatuses.map((slotState, idx) => {
                    const isElim = slotState === 'eliminated';
                    const isKnocked = slotState === 'knocked';
                    const playerIgn = row.playerNames[idx] || `Player ${idx + 1}`;
                    const statusText = isElim
                      ? 'OUT'
                      : isKnocked
                        ? 'KNOCKED'
                        : 'ALIVE';
                    const tooltipText = `P${idx + 1}: ${playerIgn} — ${statusText}`;
                    return (
                      <span
                        key={idx}
                        data-alive-3d="true"
                        title={tooltipText}
                        aria-label={tooltipText}
                        className="group relative inline-flex h-[24px] w-[24px] items-center justify-center"
                      >
                        <span
                          className={`inline-flex items-center justify-center transition-all ${
                            isElim
                              ? 'opacity-28 grayscale brightness-50 scale-90'
                              : isKnocked
                                ? 'animate-pulse drop-shadow-[0_0_6px_rgba(34,197,94,0.9)]'
                                : 'drop-shadow-[0_0_5px_rgba(255,255,255,0.45)]'
                          }`}
                        >
                          <AliveIndicatorSvg
                            shape={shape}
                            state={slotState}
                            className={iconSize}
                          />
                        </span>
                        <span
                          role="tooltip"
                          className={`pointer-events-none absolute bottom-full z-40 mb-1.5 hidden whitespace-nowrap rounded-md border border-amber-400/60 bg-[#070a12] px-2 py-0.5 font-mono-num text-[11px] font-bold text-white shadow-xl group-hover:block ${
                            idx >= 2 ? 'right-0' : 'left-0'
                          }`}
                        >
                          P{idx + 1}: {playerIgn}
                          <span
                            className={`ml-1.5 text-[10px] ${
                              isElim
                                ? 'text-rose-400'
                                : isKnocked
                                  ? 'text-emerald-300'
                                  : 'text-amber-300'
                            }`}
                          >
                            {statusText}
                          </span>
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

const CutoutFrame: React.FC<{
  className?: string;
  auraColor: string;
  isChroma: boolean;
  label?: string;
  showLabel?: boolean;
  children?: React.ReactNode;
}> = ({
  className = '',
  auraColor,
  isChroma,
  label,
  showLabel = false,
  children,
}) => {
  return (
    <div
      className={`relative overflow-hidden rounded-xl ${className}`}
      style={{
        backgroundColor: isChroma ? '#00FF00' : 'transparent',
        border: `3px solid ${auraColor}`,
        boxShadow: `0 0 18px ${auraColor}55, inset 0 0 0 2px rgba(253, 224, 71, 0.32)`,
      }}
    >
      {/* Crisp beveled corner accents */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-[18px] w-[18px] border-l-[4px] border-t-[4px] border-amber-300"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-[18px] w-[18px] border-r-[4px] border-t-[4px] border-amber-300"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-[18px] w-[18px] border-b-[4px] border-l-[4px] border-amber-300"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-[18px] w-[18px] border-b-[4px] border-r-[4px] border-amber-300"
      />

      {showLabel && label && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rounded-lg border border-dashed border-white/40 bg-black/35 px-4 py-2 font-mono-num text-[14px] font-bold uppercase tracking-widest text-white/80">
            {label}
          </span>
        </div>
      )}
      {children}
    </div>
  );
};

export const BroadcastOverlay16x9: React.FC<BroadcastOverlay16x9Props> = ({
  tournament,
  standings,
  overlayState,
  standalone = false,
  showCutoutLabels = false,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const sx = rect.width / CANVAS_W;
      const sy = rect.height / CANVAS_H;
      setScale(Math.min(sx, sy));
    };

    updateScale();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateScale);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const activeMatch = useMemo(
    () => resolveActiveOverlayMatch(tournament, overlayState.activeMatchId),
    [tournament, overlayState.activeMatchId]
  );

  const rows12 = useMemo(
    () =>
      computeOverlayStandings12(
        tournament,
        standings,
        overlayState.activeMatchId,
        overlayState.aliveByTeam
      ),
    [tournament, standings, overlayState.activeMatchId, overlayState.aliveByTeam]
  );

  const teamsAlive = useMemo(() => countTeamsAlive(rows12), [rows12]);
  const playersAlive = useMemo(
    () =>
      rows12.reduce(
        (sum, r) =>
          sum + r.playerStatuses.filter((s) => s !== 'eliminated').length,
        0
      ),
    [rows12]
  );
  const totalPlayers = rows12.length * 4 || 48;
  const isChroma = overlayState.bgMode === 'green';
  const auraColor = overlayState.auraColor || '#10b981';

  return (
    <div
      ref={wrapperRef}
      data-broadcast-dark="true"
      className="relative flex w-full items-center justify-center overflow-hidden"
      style={{
        aspectRatio: '16 / 9',
        maxHeight: '100%',
        maxWidth: '100%',
        backgroundColor: isChroma ? '#00FF00' : 'transparent',
      }}
    >
      {/* Fixed 1920x1080 Logical Coordinate Frame */}
      <div
        className="relative shrink-0 overflow-hidden"
        style={{
          width: `${CANVAS_W}px`,
          height: `${CANVAS_H}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          backgroundColor: isChroma ? '#00FF00' : 'transparent',
        }}
      >
        {/* Outer Border FX Layers (Vines + Glowing Petals, Dual Celestial Dragons, Cyberpunk HUD, Retro Scanlines) */}
        <BroadcastPixelFxLayers
          fxVines={overlayState.fxVines}
          fxDragon={overlayState.fxDragon}
          fxCyber={overlayState.fxCyber}
          fxRetro={overlayState.fxRetro}
          auraColor={auraColor}
          petalTint={overlayState.petalTint || '#ff6b9d'}
        />

        {/* Top Broadcast Bar (Safely positioned clear of Top-Left Dragon breath) */}
        <header
          className={`pointer-events-none absolute top-[18px] z-10 flex h-[50px] items-center justify-between gap-4 rounded-xl border px-5 ${
            overlayState.fxDragon ? 'left-[485px] right-[44px]' : 'left-[44px] right-[44px]'
          } ${isChroma ? 'bg-[#070a12]' : 'bg-[#070a12]/90 backdrop-blur-md'}`}
          style={{
            borderColor: `${auraColor}99`,
            boxShadow: `0 4px 18px rgba(0,0,0,0.55), 0 0 12px ${auraColor}33`,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-rose-600 px-2.5 py-1 font-mono-num text-[13px] font-black uppercase tracking-wider text-white shadow-[0_0_12px_rgba(225,29,72,0.65)]">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              LIVE
            </span>
            <h1 className="truncate font-display text-[22px] font-black uppercase tracking-wider text-white">
              {tournament.name}
            </h1>
            {tournament.stage && (
              <span className="shrink-0 rounded border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 font-mono-num text-[13px] font-bold uppercase text-amber-300">
                {tournament.stage}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div
              className="pointer-events-auto flex items-center gap-2 rounded-lg border px-3 py-1 font-mono-num text-[13px] font-black uppercase tracking-wider text-white"
              style={{
                borderColor: `${auraColor}99`,
                backgroundColor: `${auraColor}24`,
              }}
              title="Live Teams & Players Alive"
            >
              <Users className="h-3.5 w-3.5 shrink-0" style={{ color: auraColor }} />
              <span>
                {teamsAlive}/{rows12.length || 12} TEAMS
              </span>
              <span className="text-white/40">•</span>
              <span className="text-amber-200">
                {playersAlive}/{totalPlayers} ALIVE
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-1">
              <Flame className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="font-mono-num text-[14px] font-black uppercase tracking-widest text-amber-200 whitespace-nowrap">
                {overlayState.socialText || 'FOLLOW NOW FB / YT / IG'}
              </span>
            </div>
          </div>
        </header>

        {/* Main Content Canvas Zone (Between Header and Footer) */}
        <main className="absolute bottom-[78px] left-[36px] right-[36px] top-[80px] z-10">
          {/* LAYOUT 1 — Caster Facecam + Landscape Gameplay (68%) + Live 12-Team Table (28%) */}
          {overlayState.layout === 1 && (
            <div className="flex h-full w-full items-stretch justify-between gap-[24px]">
              {/* Left Main Gameplay Window — 68% width, 16:9 landscape aspect */}
              <div className="flex w-[68%] items-center justify-center">
                <CutoutFrame
                  className="w-full"
                  auraColor={auraColor}
                  isChroma={isChroma}
                  showLabel={showCutoutLabels && !standalone}
                  label="16:9 GAMEPLAY CUTOUT (TRANSPARENT)"
                >
                  <div style={{ aspectRatio: '16 / 9' }} className="w-full" />
                </CutoutFrame>
              </div>

              {/* Right Column — 28% width: Top Facecam + Bottom 12-Team Table */}
              <div className="flex w-[28%] flex-1 flex-col gap-[16px] min-h-0">
                {/* Top-Right Caster Facecam (16:9 aspect) */}
                <div className="relative shrink-0">
                  <CutoutFrame
                    className="w-full"
                    auraColor={auraColor}
                    isChroma={isChroma}
                    showLabel={showCutoutLabels && !standalone}
                    label="CASTER FACECAM (16:9)"
                  >
                    <div style={{ aspectRatio: '16 / 9' }} className="w-full" />
                  </CutoutFrame>
                  {/* Editable Bottom Nameplate Pill */}
                  <div className="pointer-events-none absolute -bottom-[10px] left-1/2 z-20 -translate-x-1/2">
                    <div
                      className="rounded-full border-2 bg-[#070a12] px-5 py-1 shadow-[0_6px_16px_rgba(0,0,0,0.85)]"
                      style={{ borderColor: '#fbbf24' }}
                    >
                      <span className="font-display text-[14px] font-black uppercase tracking-widest text-amber-200 whitespace-nowrap">
                        {overlayState.casterName || 'CASTER / HOST'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom-Right Compact 12-Team Standings */}
                <div className="flex-1 min-h-0 pt-[6px]">
                  <StandingsTable12
                    rows={rows12}
                    shape={overlayState.aliveShape}
                    auraColor={auraColor}
                    variant="compact"
                    isChroma={isChroma}
                  />
                </div>
              </div>
            </div>
          )}

          {/* LAYOUT 2 — Landscape Gameplay (73%) + Full-Height 12-Team Points Table (24%, No Facecam) */}
          {overlayState.layout === 2 && (
            <div className="flex h-full w-full items-stretch justify-between gap-[24px]">
              {/* Left Main Gameplay Window — 73% width */}
              <div className="flex w-[73%] items-center justify-center">
                <CutoutFrame
                  className="w-full"
                  auraColor={auraColor}
                  isChroma={isChroma}
                  showLabel={showCutoutLabels && !standalone}
                  label="16:9 GAMEPLAY CUTOUT (73% WIDE)"
                >
                  <div style={{ aspectRatio: '16 / 9' }} className="w-full" />
                </CutoutFrame>
              </div>

              {/* Right Full-Height 12-Team Standings Panel — 24% width */}
              <div className="w-[24%] flex-1 min-h-0">
                <StandingsTable12
                  rows={rows12}
                  shape={overlayState.aliveShape}
                  auraColor={auraColor}
                  variant="tall"
                  isChroma={isChroma}
                />
              </div>
            </div>
          )}

          {/* LAYOUT 3 — Full-Screen 16:9 Gameplay + Floating Right Corner HUD */}
          {overlayState.layout === 3 && (
            <div className="relative h-full w-full">
              {/* Outer Framed Full-Screen Transparent Gameplay Window */}
              <CutoutFrame
                className="h-full w-full"
                auraColor={auraColor}
                isChroma={isChroma}
                showLabel={showCutoutLabels && !standalone}
                label="FULL 1920x1080 GAMEPLAY CUTOUT"
              />

              {/* Compact Floating 12-Team Live Standings Widget tucked cleanly along right edge */}
              <div className="absolute bottom-[16px] right-[16px] top-[16px] z-20 w-[405px]">
                <StandingsTable12
                  rows={rows12}
                  shape={overlayState.aliveShape}
                  auraColor={auraColor}
                  variant="floating"
                  isChroma={isChroma}
                />
              </div>
            </div>
          )}
        </main>

        {/* Bottom Broadcast Bar (Safely clear of Bottom-Right Dragon breath) */}
        <footer
          className={`pointer-events-none absolute bottom-[18px] z-10 flex h-[48px] items-center justify-between gap-4 rounded-xl border px-5 ${
            overlayState.fxDragon ? 'left-[44px] right-[485px]' : 'left-[44px] right-[44px]'
          } ${isChroma ? 'bg-[#070a12]' : 'bg-[#070a12]/90 backdrop-blur-md'}`}
          style={{
            borderColor: `${auraColor}99`,
            boxShadow: `0 -4px 18px rgba(0,0,0,0.55), 0 0 12px ${auraColor}33`,
          }}
        >
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2 font-mono-num text-[17px] font-black uppercase text-white">
              <span className="rounded border border-amber-400/60 bg-amber-500/20 px-2.5 py-0.5 text-amber-300">
                MATCH #{activeMatch?.number ?? 1}
              </span>
            </div>

            <div className="flex items-center gap-2 font-display text-[17px] font-bold uppercase tracking-wider text-slate-100">
              <MapPin className="h-[18px] w-[18px] text-emerald-400" />
              <span>{activeMatch?.map || 'BERMUDA'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-2 rounded-lg border px-3.5 py-1 font-mono-num text-[16px] font-black uppercase tracking-wider text-white"
              style={{
                borderColor: `${auraColor}aa`,
                backgroundColor: `${auraColor}24`,
              }}
            >
              <Users className="h-[18px] w-[18px]" style={{ color: auraColor }} />
              <span>
                {teamsAlive}/{rows12.length || 12} TEAMS ALIVE
              </span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
