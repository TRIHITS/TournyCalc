import React, { useId } from 'react';
import { HeartPulse } from 'lucide-react';

export type AliveTrackerShape = 'heart' | 'diamond' | 'shield' | 'helmet';
export type PlayerAliveState = 'alive' | 'knocked' | 'eliminated';

export const ALIVE_SHAPE_STORAGE_KEY = 'tournycalc_alive_shape_v1';

export const ALIVE_SHAPE_OPTIONS: {
  id: AliveTrackerShape;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'heart', label: '3D Pixel Hearts', shortLabel: 'Hearts' },
  { id: 'diamond', label: '3D FF Diamonds', shortLabel: 'Diamonds' },
  { id: 'shield', label: '3D Cyber Shields', shortLabel: 'Shields' },
  { id: 'helmet', label: '3D Esports Helmets', shortLabel: 'Helmets' },
];

export function loadSavedAliveShape(): AliveTrackerShape {
  try {
    const raw = localStorage.getItem(ALIVE_SHAPE_STORAGE_KEY);
    if (
      raw === 'heart' ||
      raw === 'diamond' ||
      raw === 'shield' ||
      raw === 'helmet'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'heart';
}

export function saveAliveShape(shape: AliveTrackerShape): void {
  try {
    localStorage.setItem(ALIVE_SHAPE_STORAGE_KEY, shape);
  } catch {
    // Ignore storage errors
  }
}

export function nextPlayerAliveState(
  current: PlayerAliveState
): PlayerAliveState {
  if (current === 'alive') return 'knocked';
  if (current === 'knocked') return 'eliminated';
  return 'alive';
}

interface AliveIndicatorSvgProps {
  shape: AliveTrackerShape;
  state: PlayerAliveState;
  className?: string;
  sweepDelayMs?: number;
}

interface ShapeStatePalette {
  spec: string;
  hi: string;
  mid: string;
  deep: string;
  outline: string;
  rim: string;
  visorTop: string;
  visorBot: string;
  glintOpacity: number;
}

const ELIMINATED_PALETTE: ShapeStatePalette = {
  spec: '#2B3140',
  hi: '#1B1F28',
  mid: '#111318',
  deep: '#07080C',
  outline: '#242936',
  rim: '#282E3B',
  visorTop: '#090B10',
  visorBot: '#040507',
  glintOpacity: 0.16,
};

const SHAPE_PALETTES: Record<
  AliveTrackerShape,
  Record<PlayerAliveState, ShapeStatePalette>
> = {
  heart: {
    alive: {
      spec: '#FFE4E6',
      hi: '#FF6B7E',
      mid: '#EF4444',
      deep: '#991B1B',
      outline: '#450A0A',
      rim: '#FCA5A5',
      visorTop: '#1F1016',
      visorBot: '#0B0408',
      glintOpacity: 0.96,
    },
    knocked: {
      spec: '#DCFCE7',
      hi: '#86EFAC',
      mid: '#22C55E',
      deep: '#15803D',
      outline: '#052E16',
      rim: '#BBF7D0',
      visorTop: '#0D2115',
      visorBot: '#040D07',
      glintOpacity: 0.96,
    },
    eliminated: ELIMINATED_PALETTE,
  },
  diamond: {
    alive: {
      spec: '#E0F9FF',
      hi: '#00E5FF',
      mid: '#3B82F6',
      deep: '#1D4ED8',
      outline: '#0F2557',
      rim: '#7DD3FC',
      visorTop: '#0B1836',
      visorBot: '#050B1A',
      glintOpacity: 0.98,
    },
    knocked: {
      spec: '#F3E8FF',
      hi: '#D8B4FE',
      mid: '#A855F7',
      deep: '#6B21A8',
      outline: '#3B0764',
      rim: '#E9D5FF',
      visorTop: '#1D0936',
      visorBot: '#0D041A',
      glintOpacity: 0.96,
    },
    eliminated: ELIMINATED_PALETTE,
  },
  shield: {
    alive: {
      spec: '#FFFFFF',
      hi: '#E2E8F0',
      mid: '#94A3B8',
      deep: '#475569',
      outline: '#1E293B',
      rim: '#F8FAFC',
      visorTop: '#1E293B',
      visorBot: '#0F172A',
      glintOpacity: 1,
    },
    knocked: {
      spec: '#FDE68A',
      hi: '#D97706',
      mid: '#B45309',
      deep: '#78350F',
      outline: '#451A03',
      rim: '#F59E0B',
      visorTop: '#241205',
      visorBot: '#0E0602',
      glintOpacity: 0.94,
    },
    eliminated: ELIMINATED_PALETTE,
  },
  helmet: {
    alive: {
      spec: '#FFEDD5',
      hi: '#FB923C',
      mid: '#F97316',
      deep: '#C2410C',
      outline: '#431407',
      rim: '#FDBA74',
      visorTop: '#1F110A',
      visorBot: '#090402',
      glintOpacity: 0.96,
    },
    knocked: {
      spec: '#FCE7F3',
      hi: '#F472B6',
      mid: '#EC4899',
      deep: '#9D174D',
      outline: '#500724',
      rim: '#F9A8D4',
      visorTop: '#240919',
      visorBot: '#0B0207',
      glintOpacity: 0.96,
    },
    eliminated: ELIMINATED_PALETTE,
  },
};

export const AliveIndicatorSvg: React.FC<AliveIndicatorSvgProps> = ({
  shape,
  state,
  className = 'h-5 w-5',
  sweepDelayMs = 0,
}) => {
  const uid = useId().replace(/:/g, '');
  const p = SHAPE_PALETTES[shape][state];
  const isElim = state === 'eliminated';
  const sweepStyle =
    sweepDelayMs > 0 ? { animationDelay: `${sweepDelayMs}ms` } : undefined;

  if (shape === 'heart') {
    const clipId = `hrt-clip-${uid}`;
    return (
      <svg
        viewBox="0 0 15 14"
        shapeRendering="crispEdges"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M2 2h3v1h1v1h1v1h1V4h1V3h1V2h3v1h1v4h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v-1H6v-1H5v-1H4V9H3V8H2V7H1V3h1V2z" />
          </clipPath>
        </defs>
        {/* Crisp 8-bit 3D Pixel Heart Outline */}
        <path
          fill={p.outline}
          d="M2 1h3v1h1v1h1v1h1V3h1V2h1V1h3v1h1v1h1v4h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v-1H6v-1H5v-1H4V9H3V8H2V7H1V3h1V2h0z"
        />
        {/* Base Mid-Tone Pixel Body */}
        <path
          fill={p.mid}
          d="M2 2h3v1h1v1h1v1h1V4h1V3h1V2h3v1h1v4h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v-1H6v-1H5v-1H4V9H3V8H2V7H1V3h1V2z"
        />
        {/* 3D Top-Left Highlight Zone */}
        <path
          fill={p.hi}
          d="M2 2h3v1h1v2H5v2H3v1H2V7H1V3h1V2zm8 0h3v1h-1v1h-2V2z"
        />
        {/* Deep Pixel Drop-Shadow Bevel (Bottom & Right Edge) */}
        <path
          fill={p.deep}
          d="M13 3h1v4h-1V3zm-1 4h1v1h-1V7zm-1 1h1v1h-1V8zm-1 1h1v1h-1V9zm-1 1h1v1H9v-1zm-1 1h1v1H8v-1zm-1 1h1v1H7v-1zM2 7h1v1H2V7zm1 1h1v1H3V8zm1 1h1v1H4V9zm1 1h1v1H5v-1zm1 1h1v1H6v-1z"
        />
        {/* Bright Top-Left Specular Pixel Shine */}
        <rect x="2" y="3" width="2" height="1" fill={p.spec} />
        <rect x="2" y="4" width="1" height="1" fill={p.spec} />
        <rect x="10" y="3" width="1" height="1" fill={p.hi} />
        {!isElim && (
          <g clipPath={`url(#${clipId})`}>
            <polygon
              points="-4,0 0,0 -4,14 -8,14"
              fill="#FFFFFF"
              opacity="0.34"
              className="tc-alive-svg-sweep"
              style={sweepStyle}
            />
          </g>
        )}
      </svg>
    );
  }

  if (shape === 'diamond') {
    const gradMain = `dia-main-${uid}`;
    const gradRight = `dia-right-${uid}`;
    const gradBottom = `dia-bot-${uid}`;
    const clipId = `dia-clip-${uid}`;
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={gradMain} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.hi} />
            <stop offset="55%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.deep} />
          </linearGradient>
          <linearGradient id={gradRight} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.deep} />
          </linearGradient>
          <linearGradient id={gradBottom} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor={p.hi} />
            <stop offset="45%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.deep} />
          </linearGradient>
          <clipPath id={clipId}>
            <polygon points="6.5,3 17.5,3 22,9 12,21.5 2,9" />
          </clipPath>
        </defs>
        {/* Outer Diamond Shadow Silhouette */}
        <polygon
          points="6.5,3 17.5,3 22,9 12,21.5 2,9"
          fill={p.outline}
          stroke={p.outline}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Crown Left Facet (Lit) */}
        <polygon points="6.5,3 10.5,3 8,9 2,9" fill={p.hi} />
        {/* Crown Top Table Facet */}
        <polygon
          points="10.5,3 13.5,3 16,9 8,9"
          fill={p.spec}
          opacity={isElim ? 0.45 : 0.82}
        />
        {/* Crown Right Facet */}
        <polygon points="13.5,3 17.5,3 22,9 16,9" fill={p.mid} />
        {/* Lower Left Pavilion Facet */}
        <polygon points="2,9 8,9 12,21.5" fill={`url(#${gradMain})`} />
        {/* Center Pavilion Facet */}
        <polygon points="8,9 16,9 12,21.5" fill={`url(#${gradBottom})`} />
        {/* Lower Right Pavilion Facet (Deep Shadow) */}
        <polygon points="16,9 22,9 12,21.5" fill={`url(#${gradRight})`} />
        {/* Crisp Facet Edge Highlights */}
        <polyline
          points="2,9 8,9 10.5,3 13.5,3 16,9 22,9"
          fill="none"
          stroke={p.rim}
          strokeWidth="0.75"
          strokeOpacity={isElim ? 0.25 : 0.9}
        />
        <line
          x1="8"
          y1="9"
          x2="12"
          y2="21.5"
          stroke={p.rim}
          strokeWidth="0.65"
          strokeOpacity={isElim ? 0.16 : 0.58}
        />
        <line
          x1="16"
          y1="9"
          x2="12"
          y2="21.5"
          stroke={p.outline}
          strokeWidth="0.7"
          strokeOpacity="0.65"
        />
        {!isElim && (
          <g clipPath={`url(#${clipId})`}>
            <polygon
              points="-6,0 1,0 -6,24 -13,24"
              fill="#FFFFFF"
              opacity="0.34"
              className="tc-alive-svg-sweep"
              style={sweepStyle}
            />
          </g>
        )}
        {/* Crisp Corner Glint Star */}
        <path
          d="M7 4.2 L7.5 5.6 L8.9 6.1 L7.5 6.6 L7 8 L6.5 6.6 L5.1 6.1 L6.5 5.6 Z"
          fill="#FFFFFF"
          opacity={p.glintOpacity}
        />
      </svg>
    );
  }

  if (shape === 'shield') {
    const gradLeft = `shd-l-${uid}`;
    const gradRight = `shd-r-${uid}`;
    const clipId = `shd-clip-${uid}`;
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={gradLeft} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.spec} stopOpacity="0.96" />
            <stop offset="32%" stopColor={p.hi} />
            <stop offset="100%" stopColor={p.mid} />
          </linearGradient>
          <linearGradient id={gradRight} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.deep} />
          </linearGradient>
          <clipPath id={clipId}>
            <polygon points="12,1.8 20.5,5.2 19.6,14.2 12,22.2 4.4,14.2 3.5,5.2" />
          </clipPath>
        </defs>
        {/* Outer Hexagonal Cyber Armor Shield Frame */}
        <polygon
          points="12,1.8 20.5,5.2 19.6,14.2 12,22.2 4.4,14.2 3.5,5.2"
          fill={p.outline}
          stroke={p.rim}
          strokeWidth="1.15"
          strokeOpacity={isElim ? 0.4 : 0.92}
          strokeLinejoin="round"
        />
        {/* Inner 3D Beveled Shield Left Half */}
        <polygon
          points="12,3.4 12,20.4 5.9,13.6 5.2,6.2"
          fill={`url(#${gradLeft})`}
        />
        {/* Inner 3D Beveled Shield Right Half */}
        <polygon
          points="12,3.4 18.8,6.2 18.1,13.6 12,20.4"
          fill={`url(#${gradRight})`}
        />
        {/* Inner Tactical Bevel Hex Cutout */}
        <polygon
          points="12,6.2 16.2,7.9 15.7,12.8 12,17.2 8.3,12.8 7.8,7.9"
          fill="none"
          stroke={p.rim}
          strokeWidth="0.8"
          strokeOpacity={isElim ? 0.25 : 0.78}
        />
        {/* Center Tactical Ridge + Top Specular Rim */}
        <line
          x1="12"
          y1="3.6"
          x2="12"
          y2="20.1"
          stroke={p.spec}
          strokeWidth="0.75"
          strokeOpacity={isElim ? 0.18 : 0.75}
        />
        <polyline
          points="5.2,6.2 12,3.4 18.8,6.2"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="0.9"
          strokeOpacity={p.glintOpacity * 0.9}
        />
        {!isElim && (
          <g clipPath={`url(#${clipId})`}>
            <polygon
              points="-6,0 1,0 -6,24 -13,24"
              fill="#FFFFFF"
              opacity="0.38"
              className="tc-alive-svg-sweep"
              style={sweepStyle}
            />
          </g>
        )}
      </svg>
    );
  }

  // 3D Esports Helmet
  const gradDome = `hlm-d-${uid}`;
  const gradVisor = `hlm-v-${uid}`;
  const clipId = `hlm-clip-${uid}`;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradDome} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={p.spec} />
          <stop offset="28%" stopColor={p.hi} />
          <stop offset="68%" stopColor={p.mid} />
          <stop offset="100%" stopColor={p.deep} />
        </linearGradient>
        <linearGradient id={gradVisor} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.visorTop} />
          <stop offset="100%" stopColor={p.visorBot} />
        </linearGradient>
        <clipPath id={clipId}>
          <path d="M12 2.2 C6.6 2.2 3.2 6.1 3.2 11.4 L3.2 15.8 L6.2 19.8 L9.2 19.8 L9.2 17.2 L14.8 17.2 L14.8 19.8 L17.8 19.8 L20.8 15.8 L20.8 11.4 C20.8 6.1 17.4 2.2 12 2.2 Z" />
        </clipPath>
      </defs>
      {/* Helmet Crown Shell */}
      <path
        d="M12 2.2 C6.6 2.2 3.2 6.1 3.2 11.4 L3.2 15.8 L6.2 19.8 L9.2 19.8 L9.2 17.2 L14.8 17.2 L14.8 19.8 L17.8 19.8 L20.8 15.8 L20.8 11.4 C20.8 6.1 17.4 2.2 12 2.2 Z"
        fill={`url(#${gradDome})`}
        stroke={p.outline}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      {/* Metallic Crown Center Crest */}
      <path
        d="M10.4 2.6 L13.6 2.6 L13.1 8.8 L10.9 8.8 Z"
        fill={p.spec}
        opacity={isElim ? 0.22 : 0.78}
      />
      {/* Shaded 3D Tactical Visor */}
      <path
        d="M5.4 10.2 L10.4 11.5 L13.6 11.5 L18.6 10.2 L17.7 15.2 L14.2 16.2 L9.8 16.2 L6.3 15.2 Z"
        fill={`url(#${gradVisor})`}
        stroke={p.rim}
        strokeWidth="0.75"
        strokeOpacity={isElim ? 0.28 : 0.88}
        strokeLinejoin="round"
      />
      {/* Glossy Visor Reflection Streak */}
      <polygon
        points="6.7,11.1 9.5,11.8 8.2,14.8 6.6,14.3"
        fill="#FFFFFF"
        opacity={isElim ? 0.14 : 0.7}
      />
      {/* Side Ear Armor Bevels */}
      <rect
        x="2.4"
        y="11.2"
        width="2.1"
        height="4.4"
        rx="0.7"
        fill={p.hi}
        stroke={p.outline}
        strokeWidth="0.7"
      />
      <rect
        x="19.5"
        y="11.2"
        width="2.1"
        height="4.4"
        rx="0.7"
        fill={p.deep}
        stroke={p.outline}
        strokeWidth="0.7"
      />
      {/* Crown Specular Highlight Arc */}
      <path
        d="M6.4 5.4 C7.9 3.9 9.7 3.3 11.4 3.2"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1"
        strokeLinecap="round"
        opacity={p.glintOpacity * 0.85}
      />
      {!isElim && (
        <g clipPath={`url(#${clipId})`}>
          <polygon
            points="-6,0 1,0 -6,24 -13,24"
            fill="#FFFFFF"
            opacity="0.32"
            className="tc-alive-svg-sweep"
            style={sweepStyle}
          />
        </g>
      )}
    </svg>
  );
};

interface AliveShapeSelectorBarProps {
  shape: AliveTrackerShape;
  onChange: (shape: AliveTrackerShape) => void;
}

export const AliveShapeSelectorBar: React.FC<AliveShapeSelectorBarProps> = ({
  shape,
  onChange,
}) => {
  return (
    <div
      className="flex items-center justify-between gap-1.5 rounded-xl border border-white/[0.08] bg-[#121722] p-1"
      role="group"
      aria-label="Squad alive tracker indicator shape"
    >
      <div className="grid w-full grid-cols-2 gap-1 min-[410px]:grid-cols-4">
        {ALIVE_SHAPE_OPTIONS.map((opt) => {
          const active = shape === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-alive-3d={active ? 'true' : undefined}
              onClick={() => onChange(opt.id)}
              title={opt.label}
              aria-pressed={active}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
                active
                  ? 'bg-gradient-to-b from-amber-400/25 to-amber-500/10 text-amber-200 border border-amber-400/55 shadow-[0_0_12px_rgba(245,158,11,0.28)]'
                  : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              <AliveIndicatorSvg
                shape={opt.id}
                state="alive"
                className={`h-3.5 w-3.5 shrink-0 transition-opacity ${
                  active ? 'opacity-100' : 'opacity-70'
                }`}
              />
              <span>{opt.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface SquadAliveTrackerRowProps {
  teamName: string;
  players: string[];
  states: [
    PlayerAliveState,
    PlayerAliveState,
    PlayerAliveState,
    PlayerAliveState,
  ];
  shape: AliveTrackerShape;
  readOnly?: boolean;
  onTapSlot: (slotIndex: 0 | 1 | 2 | 3) => void;
  onReviveAllKnocked: () => void;
}

export const SquadAliveTrackerRow: React.FC<SquadAliveTrackerRowProps> = ({
  teamName,
  players,
  states,
  shape,
  readOnly = false,
  onTapSlot,
  onReviveAllKnocked,
}) => {
  const aliveCount = states.filter((s) => s === 'alive').length;
  const knockedCount = states.filter((s) => s === 'knocked').length;
  const isWiped = aliveCount === 0 && knockedCount === 0;

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
      {/* Left: 4 Unboxed Floating Volumetric 3D Status Icons (1-to-1 with P1..P4) */}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        {([0, 1, 2, 3] as const).map((idx) => {
          const st = states[idx];
          const pName = players[idx]?.trim() || `Player ${idx + 1}`;
          const stateLabel =
            st === 'alive'
              ? 'Alive'
              : st === 'knocked'
                ? 'Knocked'
                : 'Eliminated';
          const hasAura = st === 'alive' || st === 'knocked';

          return (
            <button
              key={idx}
              type="button"
              data-alive-3d="true"
              disabled={readOnly}
              onClick={() => onTapSlot(idx)}
              aria-label={`${teamName} P${idx + 1} ${pName}: ${stateLabel}. Tap to cycle status.`}
              title={`P${idx + 1}: ${pName} (${stateLabel})`}
              className={`tc-alive-btn tc-alive-shape-${shape} tc-alive-state-${st} relative flex h-8 w-8 items-center justify-center border-0 bg-transparent p-0 select-none focus:outline-none ${
                readOnly ? 'cursor-default' : 'cursor-pointer'
              }`}
            >
              {hasAura && (
                <span
                  data-alive-3d="true"
                  aria-hidden="true"
                  className="tc-alive-aura pointer-events-none absolute -inset-0.5 rounded-full"
                  style={{ animationDelay: `${idx * 180}ms` }}
                />
              )}
              <AliveIndicatorSvg
                shape={shape}
                state={st}
                sweepDelayMs={idx * 220}
                className="tc-alive-svg relative z-10 h-6 w-6"
              />
            </button>
          );
        })}

        {/* Quick Revive Micro-Button (Shown whenever >=1 slot is Knocked) */}
        {!readOnly && knockedCount > 0 && (
          <button
            type="button"
            data-alive-3d="true"
            onClick={onReviveAllKnocked}
            title="Revive all knocked players back to Alive"
            className="tc-revive-btn inline-flex items-center gap-1 rounded-md border border-emerald-400/60 bg-gradient-to-b from-emerald-500/30 to-emerald-700/25 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200 shadow-[0_0_12px_rgba(34,197,94,0.35)] hover:from-emerald-400/40 hover:text-white active:scale-95 transition-all whitespace-nowrap"
          >
            <HeartPulse className="h-3 w-3 text-emerald-300 shrink-0" />
            <span>Revive</span>
          </button>
        )}
      </div>

      {/* Right: Compact Live Squad Status Pill */}
      <div className="flex flex-wrap items-center gap-1 shrink-0 font-mono-num">
        {isWiped ? (
          <span className="rounded border border-white/10 bg-[#090B10] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 shadow-inner whitespace-nowrap">
            Wiped
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
            {aliveCount > 0 && (
              <span className="rounded border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-rose-300 whitespace-nowrap">
                {aliveCount} Alive
              </span>
            )}
            {knockedCount > 0 && (
              <span className="rounded border border-emerald-500/45 bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300 whitespace-nowrap">
                {knockedCount} Knock
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
