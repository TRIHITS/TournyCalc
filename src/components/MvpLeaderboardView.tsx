import React, { useMemo, useState } from 'react';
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
import { Tournament } from '../types/tournament';
import {
  copyTextToClipboard,
  downloadDataUrl,
  getDeviceCapabilities,
  shareDataUrlFile,
} from '../utils/platform';
import { generateMvpPosterPngDataUrl } from '../utils/posterRenderer';
import { calculateMvpLeaderboard, formatMvpText } from '../utils/scoring';
import { SquadLogoBadge } from './SquadLogoBadge';

interface MvpLeaderboardViewProps {
  tournament: Tournament;
}

export const MvpLeaderboardView: React.FC<MvpLeaderboardViewProps> = ({
  tournament,
}) => {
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
      <div className="shrink-0 flex flex-col gap-2.5 rounded-xl border border-amber-500/30 bg-[#121722] p-3">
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
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
              <Award className="h-3 w-3 shrink-0" />
              <span>Tournament MVP Leader</span>
            </div>
            <h2 className="font-display text-base font-bold text-slate-50 truncate">
              {leader ? leader.playerName : 'Awaiting Player Frags'}
            </h2>
            <p className="text-[11px] text-slate-400 truncate">
              {leader
                ? `${leader.team.tag ? `[${leader.team.tag}] ` : ''}${leader.team.name} · ${leader.totalKills} kills (${leader.avgKills.toFixed(1)} avg)`
                : 'Assign MVP kills in Match Calculator to rank top fraggers.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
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
        <div className="sticky top-0 z-10 grid grid-cols-[2.25rem_minmax(0,1fr)_3.75rem_3.25rem] items-center gap-1.5 border-b border-white/[0.08] bg-[#0F131C] px-2.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <div className="font-mono-num">#</div>
          <div className="truncate">Player IGN &amp; Squad</div>
          <div className="text-right font-mono-num">M / Avg</div>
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
                className={`grid grid-cols-[2.25rem_minmax(0,1fr)_3.75rem_3.25rem] items-center gap-1.5 px-2.5 py-2.5 hover:bg-white/[0.02] ${
                  row.rank === 1 ? 'bg-amber-500/[0.05]' : ''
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
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {row.playerName}
                    </span>
                    {row.rank === 1 && (
                      <Flame className="h-3 w-3 shrink-0 text-amber-400" />
                    )}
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

                <div className="text-right font-mono-num text-[11px] text-slate-400">
                  <div>{row.matchesPlayed}M</div>
                  <div className="text-[10px] text-slate-500">
                    {row.avgKills.toFixed(1)}/m
                  </div>
                </div>

                <div className="text-right font-mono-num">
                  <div className="inline-flex items-center justify-end gap-0.5 text-sm font-bold text-amber-400">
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
