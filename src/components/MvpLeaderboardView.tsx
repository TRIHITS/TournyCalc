import React, { useMemo, useState } from 'react';
import { useViewportMode } from './ViewportModeContext';
import {
  Award,
  Check,
  Copy,
  Crosshair,
  Download,
  Flame,
  Image as ImageIcon,
  Share2,
  X,
} from 'lucide-react';
import { PlayerEsportsRole, Tournament } from '../types/tournament';
import {
  copyTextToClipboard,
  downloadDataUrl,
  getDeviceCapabilities,
  shareDataUrlFile,
} from '../utils/platform';
import { generateMvpPosterPngDataUrl } from '../utils/posterRenderer';
import { calculateMvpLeaderboard, formatMvpText } from '../utils/scoring';
import { SquadLogoBadge } from './SquadLogoBadge';

export const ESPORTS_ROLES: PlayerEsportsRole[] = [
  'Rusher',
  'Sniper',
  'IGL',
  'Bomber',
  'Support',
];

export const ROLE_BADGE_STYLES: Record<PlayerEsportsRole, string> = {
  Rusher: 'border-rose-400/60 bg-rose-500/20 text-rose-200',
  Sniper: 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200',
  IGL: 'border-amber-400/65 bg-amber-500/20 text-amber-200',
  Bomber: 'border-orange-400/60 bg-orange-500/20 text-orange-200',
  Support: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
};

interface MvpLeaderboardViewProps {
  tournament: Tournament;
  readOnly?: boolean;
  onUpdatePlayerRole?: (
    teamId: string,
    playerName: string,
    role: PlayerEsportsRole | undefined
  ) => void;
}

export const MvpLeaderboardView: React.FC<MvpLeaderboardViewProps> = ({
  tournament,
  readOnly = false,
  onUpdatePlayerRole,
}) => {
  const { isMobileMode } = useViewportMode();
  const [copied, setCopied] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [previewPngUrl, setPreviewPngUrl] = useState<string | null>(null);

  const mvpRows = useMemo(
    () => calculateMvpLeaderboard(tournament),
    [tournament]
  );

  const leader = mvpRows[0];

  const handleCopyMvpText = async () => {
    const ok = await copyTextToClipboard(formatMvpText(tournament, mvpRows));
    setCopied(ok);
    if (ok) {
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportMvpPoster = async () => {
    if (mvpRows.length === 0) return;
    setExportingPng(true);
    try {
      const url = await generateMvpPosterPngDataUrl(
        tournament,
        mvpRows,
        tournament.poster
      );
      setPreviewPngUrl(url);
    } finally {
      setExportingPng(false);
    }
  };

  const downloadFilename = `${tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'mvp'}-top-fraggers.png`;

  return (
    <div className="flex flex-1 min-h-0 w-full flex-col overflow-hidden gap-2">
      {/* Pinned Top MVP Highlight Card */}
      <div
        className={`tc-cyber-stat shrink-0 flex flex-col gap-2.5 rounded-xl border border-amber-500/30 bg-[#121722] p-3 ${
          isMobileMode
            ? ''
            : 'md:flex-row md:items-center md:justify-between md:px-4'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {leader ? (
            <SquadLogoBadge
              name={leader.team.name}
              tag={leader.team.tag}
              slot={leader.team.slot}
              logoDataUrl={leader.team.logoDataUrl}
              size="md"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Award className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Award className="h-3 w-3 shrink-0" />
                <span className="truncate">Tournament MVP Leader</span>
              </span>
              <span aria-hidden="true" className="tc-cyber-telemetry">
                MVP.TRACK // LIVE
              </span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="font-display text-base font-bold text-slate-50 truncate">
                {leader ? leader.playerName : 'Awaiting Player Frags'}
              </h2>
              {leader?.role && (
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${ROLE_BADGE_STYLES[leader.role]}`}
                >
                  {leader.role}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate font-mono-num">
              {leader
                ? `${leader.team.tag ? `[${leader.team.tag}] ` : ''}${leader.team.name} · ${leader.totalKills}K · ${leader.avgKills.toFixed(2)} KPM · ${leader.teamKillSharePct.toFixed(1)}% Share`
                : 'Assign MVP kills in Match Calculator to rank top fraggers.'}
            </p>
          </div>
        </div>

        <div
          className={`grid grid-cols-2 gap-2 ${
            isMobileMode ? '' : 'md:flex md:shrink-0 md:items-center'
          }`}
        >
          <button
            type="button"
            onClick={handleCopyMvpText}
            disabled={mvpRows.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.05] disabled:opacity-40 whitespace-nowrap"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span>{copied ? 'Copied MVP' : 'Copy MVP Text'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportMvpPoster}
            disabled={mvpRows.length === 0 || exportingPng}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{exportingPng ? 'Rendering...' : 'Export MVP PNG'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Top Fraggers List — ZERO Horizontal Scrolling */}
      <div className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#121722]">
        <div
          className={`sticky top-0 z-10 grid grid-cols-[2.1rem_minmax(0,1fr)_4.6rem_3.4rem] items-center gap-1.5 border-b border-white/[0.08] bg-[#0F131C] px-2.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 ${
            isMobileMode
              ? ''
              : 'md:grid-cols-[3rem_minmax(0,1fr)_9rem_5rem] md:gap-3 md:px-4 md:py-2.5 md:text-[11px]'
          }`}
        >
          <div className="font-mono-num">#</div>
          <div className="truncate">Player IGN · Role · Squad</div>
          <div className="text-right font-mono-num">KPM / Share</div>
          <div className="text-right font-mono-num text-amber-400">Kills</div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden divide-y divide-white/[0.06]">
          {mvpRows.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-400">
              No player elimination records yet. Open Match Calculator and expand
              &ldquo;MVP&rdquo; on any squad card.
            </div>
          ) : (
            mvpRows.map((row) => (
              <div
                key={`${row.team.id}-${row.playerName}`}
                className={`grid grid-cols-[2.1rem_minmax(0,1fr)_4.6rem_3.4rem] items-center gap-1.5 px-2.5 py-2.5 hover:bg-white/[0.02] ${
                  isMobileMode
                    ? ''
                    : 'md:grid-cols-[3rem_minmax(0,1fr)_9rem_5rem] md:gap-3 md:px-4'
                } ${
                  row.rank === 1
                    ? 'tc-rank-row-1 bg-amber-500/[0.05]'
                    : row.rank === 2
                      ? 'tc-rank-row-2'
                      : row.rank === 3
                        ? 'tc-rank-row-3'
                        : ''
                }`}
              >
                <div className="font-mono-num">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded text-[11px] font-bold ${
                      row.rank === 1
                        ? 'bg-amber-500 text-slate-950'
                        : row.rank === 2
                          ? 'bg-slate-200 text-slate-950'
                          : row.rank === 3
                            ? 'bg-amber-700/80 text-amber-100'
                            : 'text-slate-300'
                    }`}
                  >
                    {String(row.rank).padStart(2, '0')}
                  </span>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    <span className="tc-cyber-squad-name truncate text-xs font-semibold text-slate-100">
                      {row.playerName}
                    </span>
                    {row.rank === 1 && (
                      <Flame className="h-3 w-3 shrink-0 text-amber-400" />
                    )}
                    {!readOnly && onUpdatePlayerRole ? (
                      <select
                        aria-label={`Esports role for ${row.playerName}`}
                        value={row.role ?? ''}
                        onChange={(e) => {
                          const val = e.target.value as PlayerEsportsRole | '';
                          onUpdatePlayerRole(
                            row.team.id,
                            row.playerName,
                            val || undefined
                          );
                        }}
                        className={`rounded border px-1 py-0.5 text-[9px] font-extrabold uppercase tracking-wider focus:outline-none ${
                          row.role
                            ? ROLE_BADGE_STYLES[row.role]
                            : 'border-white/15 bg-[#0B0E14] text-slate-400'
                        }`}
                      >
                        <option value="">+ Role</option>
                        {ESPORTS_ROLES.map((roleOpt) => (
                          <option key={roleOpt} value={roleOpt}>
                            {roleOpt}
                          </option>
                        ))}
                      </select>
                    ) : row.role ? (
                      <span
                        className={`rounded border px-1 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${ROLE_BADGE_STYLES[row.role]}`}
                      >
                        {row.role}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                    <SquadLogoBadge
                      name={row.team.name}
                      tag={row.team.tag}
                      slot={row.team.slot}
                      logoDataUrl={row.team.logoDataUrl}
                      size="xs"
                    />
                    <span className="truncate text-[11px] text-slate-400">
                      {row.team.tag ? `[${row.team.tag}] ` : ''}
                      {row.team.name}
                    </span>
                  </div>
                </div>

                <div className="text-right font-mono-num text-[11px] text-slate-300">
                  <div className="font-semibold">
                    {row.avgKills.toFixed(2)} KPM
                  </div>
                  <div className="text-[10px] text-purple-300">
                    {row.teamKillSharePct.toFixed(1)}% · {row.matchesPlayed}M
                  </div>
                </div>

                <div className="text-right font-mono-num">
                  <div className="tc-score-badge inline-flex items-center justify-end gap-0.5 text-sm font-bold text-amber-400">
                    <Crosshair className="h-3 w-3" />
                    <span>{row.totalKills}</span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Best {row.bestMatchKills}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* MVP Poster PNG Export Preview Modal */}
      {previewPngUrl && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center gap-4 overflow-auto bg-black/90 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          onClick={() => setPreviewPngUrl(null)}
        >
          <div
            className="flex flex-wrap items-center justify-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs text-slate-300">
              Press and hold the image to save on mobile, or click Save Image.
            </p>
            <button
              type="button"
              onClick={() => downloadDataUrl(previewPngUrl, downloadFilename)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Download className="h-4 w-4" />
              <span>Save Image</span>
            </button>
            {getDeviceCapabilities().supportsNativeShare && (
              <button
                type="button"
                onClick={() =>
                  void shareDataUrlFile(
                    previewPngUrl,
                    downloadFilename,
                    `${tournament.name} MVP Top Fraggers`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <Share2 className="h-4 w-4" />
                <span>Share</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPreviewPngUrl(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121722] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
              <span>Close</span>
            </button>
          </div>

          <img
            data-poster-preserve="true"
            src={previewPngUrl}
            alt="Generated MVP Top Fraggers PNG preview"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full rounded-xl border border-white/15 shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
