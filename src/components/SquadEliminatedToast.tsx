import React, { useEffect, useState } from 'react';
import { Flame, Shield, Skull, Swords, Zap } from 'lucide-react';
import { EliminationBroadcastAlert } from '../types/tournament';

interface SquadEliminatedToastProps {
  alert: EliminationBroadcastAlert | null;
  placement?: 'app' | 'overlay';
}

const FALLBACK_COLORS = [
  'from-rose-700 via-red-800 to-amber-900 text-amber-200',
  'from-amber-600 via-orange-800 to-rose-950 text-amber-100',
  'from-purple-700 via-fuchsia-900 to-slate-950 text-purple-100',
  'from-cyan-700 via-blue-900 to-slate-950 text-cyan-100',
  'from-emerald-700 via-teal-900 to-slate-950 text-emerald-100',
  'from-red-700 via-rose-900 to-slate-950 text-rose-100',
];

export const SquadEliminatedToast: React.FC<SquadEliminatedToastProps> = ({
  alert,
  placement = 'app',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [alert?.id, alert?.logoDataUrl]);

  if (!alert) return null;

  const rankLabel = alert.rank !== null ? `#${alert.rank}` : '#--';
  const squadName = alert.teamName.trim() || alert.teamTag.trim() || 'SQUAD';
  const rawTag = (alert.teamTag || alert.teamName || `S${alert.teamSlot || 1}`)
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 3)
    .toUpperCase();
  const hasLogo = Boolean(alert.logoDataUrl) && !imgFailed;
  const colorIdx = Math.max(0, (alert.teamSlot || 1) - 1) % FALLBACK_COLORS.length;
  const FallbackIcon =
    colorIdx % 4 === 0
      ? Shield
      : colorIdx % 4 === 1
        ? Flame
        : colorIdx % 4 === 2
          ? Swords
          : Zap;

  return (
    <div
      key={alert.id}
      aria-live="assertive"
      className={`pointer-events-none fixed left-1/2 z-[140] w-[min(94vw,440px)] -translate-x-1/2 px-1 ${
        placement === 'overlay'
          ? 'top-[max(4.75rem,calc(env(safe-area-inset-top)+4rem))]'
          : 'top-[max(0.65rem,env(safe-area-inset-top))]'
      }`}
    >
      <div
        data-alive-3d="true"
        data-broadcast-dark="true"
        className="tc-elim-toast-card relative overflow-hidden rounded-xl px-3 py-2"
      >
        <div
          data-alive-3d="true"
          aria-hidden="true"
          className="tc-elim-toast-sheen pointer-events-none absolute inset-y-0 left-0"
        />
        <div className="tc-elim-toast-unskew relative flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* 44px x 44px Angled/Rounded Team Logo Frame with Crimson-Gold Border */}
            <div
              data-alive-3d="true"
              className={`relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-amber-400/90 shadow-[0_0_14px_rgba(239,68,68,0.7),0_0_8px_rgba(245,158,11,0.45)] -skew-x-3 ${
                hasLogo
                  ? 'bg-[#11080c]'
                  : `bg-gradient-to-br ${FALLBACK_COLORS[colorIdx]}`
              }`}
            >
              {hasLogo ? (
                <img
                  src={alert.logoDataUrl}
                  alt={`${squadName} logo`}
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-contain p-0.5 skew-x-3"
                />
              ) : (
                <div className="flex flex-col items-center justify-center leading-none skew-x-3">
                  <FallbackIcon className="h-3.5 w-3.5 opacity-85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
                  <span className="mt-0.5 font-mono-num text-[10px] font-black tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    {rawTag || 'SQD'}
                  </span>
                </div>
              )}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-tl-md bg-rose-600 border-t border-l border-amber-300/80"
              >
                <Skull className="h-2.5 w-2.5 text-amber-200" />
              </span>
            </div>

            <div className="min-w-0">
              <div className="truncate font-display text-[11px] font-black uppercase tracking-[0.09em] text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                SQUAD ELIMINATED // {rankLabel} {squadName} • {alert.matchPts} PTS
              </div>
              <div className="mt-0.5 flex items-center gap-2 font-mono-num text-[10px] font-bold uppercase tracking-wider text-rose-100/90">
                <span>RANK {rankLabel}</span>
                <span className="text-amber-300/70">•</span>
                <span>{alert.kills} KILLS</span>
                {alert.teamTag && (
                  <>
                    <span className="text-amber-300/70">•</span>
                    <span className="text-amber-200">{alert.teamTag}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <span
            data-alive-3d="true"
            className="shrink-0 rounded border border-amber-300/45 bg-black/45 px-1.5 py-0.5 font-mono-num text-[10px] font-black text-amber-300"
          >
            {alert.matchPts} PTS
          </span>
        </div>
      </div>
    </div>
  );
};
