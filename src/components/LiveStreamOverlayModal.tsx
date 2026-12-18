import React, { useMemo, useState } from 'react';
import {
  Backpack,
  Crown,
  Eye,
  EyeOff,
  Radio,
  Shield,
  Sparkles,
  Trophy,
  Tv,
  X,
  Zap,
} from 'lucide-react';
import {
  findPlayerLoadoutInTeam,
  getFfSkillImageUrl,
  getPlayerLoadout,
} from '../data/ffSkills';
import {
  EliminationBroadcastAlert,
  PlayerMvpStanding,
  TeamStanding,
  Tournament,
} from '../types/tournament';
import {
  calculateMvpLeaderboard,
  computePosterRows,
} from '../utils/scoring';
import { SquadEliminatedToast } from './SquadEliminatedToast';

interface LiveStreamOverlayModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: Tournament;
  standings: TeamStanding[];
  eliminationAlert?: EliminationBroadcastAlert | null;
}

type OverlayBgMode = 'transparent' | 'green';
type OverlayWidgetMode = 'mvp_lower_third' | 'mini_standings';

export const LiveStreamOverlayModal: React.FC<LiveStreamOverlayModalProps> = ({
  isOpen,
  onClose,
  tournament,
  standings,
  eliminationAlert = null,
}) => {
  const [bgMode, setBgMode] = useState<OverlayBgMode>('green');
  const [widget, setWidget] = useState<OverlayWidgetMode>('mvp_lower_third');
  const [hideHud, setHideHud] = useState(false);
  const [selectedMvpIndex, setSelectedMvpIndex] = useState(0);
  const [standingsLimit, setStandingsLimit] = useState<4 | 6 | 8>(6);

  const mvpRows = useMemo(
    () => calculateMvpLeaderboard(tournament),
    [tournament]
  );

  const posterRows = useMemo(
    () => computePosterRows(tournament, standings),
    [tournament, standings]
  );

  if (!isOpen) return null;

  const fallbackTeam = posterRows[0]?.team ?? tournament.teams[0];
  const activeMvp: PlayerMvpStanding | null =
    mvpRows[Math.min(selectedMvpIndex, Math.max(0, mvpRows.length - 1))] ??
    (fallbackTeam
      ? {
          rank: 1,
          playerName: fallbackTeam.players?.[0]?.trim() || 'Player 1',
          team: fallbackTeam,
          matchesPlayed: 0,
          totalKills: 0,
          avgKills: 0,
          teamKillSharePct: 0,
          bestMatchKills: 0,
          booyahs: 0,
          csMvps: 0,
          mvpScore: 0,
        }
      : null);

  const activeLoadout = activeMvp
    ? mvpRows.length > 0
      ? findPlayerLoadoutInTeam(activeMvp.team, activeMvp.playerName)
      : getPlayerLoadout(activeMvp.team, 0)
    : { activeSkill: '', passiveSkills: [], pet: '', loadout: '' };

  const visibleStandings = posterRows.slice(0, standingsLimit);
  const isChroma = bgMode === 'green';

  return (
    <div
      data-broadcast-dark="true"
      className={`fixed inset-0 z-[120] flex flex-col justify-between overflow-hidden transition-colors duration-200 ${
        isChroma ? 'bg-[#00FF00]' : 'bg-[#07080D]/80 backdrop-blur-sm'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Live Stream Broadcast Overlay"
    >
      <SquadEliminatedToast alert={eliminationAlert} placement="overlay" />
      {/* Top Broadcast Controls (Hideable for Clean OBS / Prism / Turnip Capture) */}
      <div className="relative z-20 flex w-full items-start justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        {hideHud ? (
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHideHud(false)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/25 bg-[#090B12]/75 px-3 py-1 text-[11px] font-bold text-slate-100 shadow-lg hover:bg-[#090B12]"
            >
              <Eye className="h-3.5 w-3.5 text-amber-400" />
              <span>Show Controls</span>
            </button>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#090B12]/95 px-3 py-2 shadow-2xl">
            {/* Title + Mode Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 pr-1">
                <Tv className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-100 whitespace-nowrap">
                  Stream Overlay
                </span>
              </div>

              {/* Background Switcher */}
              <div className="inline-flex rounded-lg border border-white/10 bg-[#121622] p-0.5">
                <button
                  type="button"
                  onClick={() => setBgMode('transparent')}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                    bgMode === 'transparent'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Transparent
                </button>
                <button
                  type="button"
                  onClick={() => setBgMode('green')}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                    bgMode === 'green'
                      ? 'bg-[#00FF00] text-slate-950'
                      : 'text-emerald-300 hover:text-white'
                  }`}
                >
                  Green #00FF00
                </button>
              </div>

              {/* Widget Switcher */}
              <div className="inline-flex rounded-lg border border-white/10 bg-[#121622] p-0.5">
                <button
                  type="button"
                  onClick={() => setWidget('mvp_lower_third')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                    widget === 'mvp_lower_third'
                      ? 'bg-purple-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Crown className="h-3 w-3" />
                  <span>MVP Lower-Third</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWidget('mini_standings')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                    widget === 'mini_standings'
                      ? 'bg-purple-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Trophy className="h-3 w-3" />
                  <span>Mini Standings</span>
                </button>
              </div>
            </div>

            {/* Secondary selector + Capture Hide & Exit */}
            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              {widget === 'mvp_lower_third' && mvpRows.length > 1 && (
                <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121622] px-1.5 py-0.5">
                  {mvpRows.slice(0, 4).map((m, idx) => (
                    <button
                      key={`${m.team.id}-${m.playerName}-${idx}`}
                      type="button"
                      onClick={() => setSelectedMvpIndex(idx)}
                      className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                        selectedMvpIndex === idx
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      #{idx + 1} {m.playerName.slice(0, 8)}
                    </button>
                  ))}
                </div>
              )}

              {widget === 'mini_standings' && (
                <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121622] px-1.5 py-0.5">
                  {([4, 6, 8] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setStandingsLimit(cnt)}
                      className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                        standingsLimit === cnt
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Top {cnt}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setHideHud(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
              >
                <EyeOff className="h-3 w-3" />
                <span>Hide HUD</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Live Stream Overlay"
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25 whitespace-nowrap"
              >
                <X className="h-3 w-3" />
                <span>Exit</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Broadcast Overlay Canvas */}
      <div className="relative z-10 w-full px-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
        {widget === 'mvp_lower_third' && activeMvp && (
          <div
            className={`mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border-2 border-amber-400/80 shadow-2xl ${
              isChroma ? 'bg-[#090B12]' : 'bg-[#090B12]/95 backdrop-blur-xl'
            }`}
          >
            {/* Top accent gradient ribbon */}
            <div className="flex items-center justify-between gap-2 border-b border-amber-400/25 bg-gradient-to-r from-amber-500/25 via-purple-600/20 to-[#0d101b] px-4 py-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <Radio className="h-3.5 w-3.5 text-amber-400 animate-pulse shrink-0" />
                <span className="truncate font-display text-[11px] font-bold uppercase tracking-widest text-amber-200">
                  {tournament.name} · {tournament.stage}
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                <Crown className="h-3 w-3" />
                <span>#{activeMvp.rank} MVP SPOTLIGHT</span>
              </span>
            </div>

            {/* Lower-Third Main Row */}
            <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              {/* Player Identity & Squad Badge */}
              <div className="flex items-center gap-3 min-w-0">
                {activeMvp.team.logoDataUrl ? (
                  <img
                    src={activeMvp.team.logoDataUrl}
                    alt={activeMvp.team.name}
                    className="h-14 w-14 shrink-0 rounded-xl border border-amber-400/50 bg-[#121624] object-contain p-1"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-[#141826] font-display text-sm font-extrabold uppercase text-amber-300">
                    {(activeMvp.team.tag || activeMvp.team.name)
                      .slice(0, 4)
                      .toUpperCase()}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="truncate font-display text-xl font-extrabold uppercase tracking-wide text-white">
                      {activeMvp.playerName}
                    </span>
                    {activeMvp.role && (
                      <span className="rounded border border-amber-400/70 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                        {activeMvp.role}
                      </span>
                    )}
                    <span className="rounded border border-purple-400/50 bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-purple-200">
                      {activeMvp.team.tag
                        ? `[${activeMvp.team.tag}] ${activeMvp.team.name}`
                        : activeMvp.team.name}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-2 font-mono-num tabular-nums">
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-xs font-extrabold text-amber-300">
                      {activeMvp.totalKills} KILLS
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#121622] px-2 py-0.5 text-xs font-semibold text-slate-200">
                      AVG {activeMvp.avgKills.toFixed(1)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#121622] px-2 py-0.5 text-xs font-semibold text-slate-300">
                      {activeMvp.matchesPlayed}M
                    </span>
                  </div>
                </div>
              </div>

              {/* Pro Skill Loadout Cluster (Active + 3 Passives + Pet + Loadout) */}
              <div className="flex flex-col gap-1.5 sm:items-end">
                <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                  {(() => {
                    const actImg = getFfSkillImageUrl(activeLoadout.activeSkill);
                    return (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/75 bg-amber-500/25 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                        {actImg ? (
                          <img
                            src={actImg}
                            alt={activeLoadout.activeSkill}
                            className="h-4 w-4 rounded-sm object-cover object-top shrink-0 border border-amber-300/50"
                          />
                        ) : (
                          <Zap className="h-3 w-3 text-amber-400 shrink-0" />
                        )}
                        <span>
                          ACT: {activeLoadout.activeSkill || 'UNSET'}
                        </span>
                      </span>
                    );
                  })()}

                  {[0, 1, 2].map((pi) => {
                    const passiveName = activeLoadout.passiveSkills[pi];
                    const passiveImg = getFfSkillImageUrl(passiveName);
                    return (
                      <span
                        key={pi}
                        className="inline-flex items-center gap-1 rounded-md border border-purple-400/60 bg-purple-500/25 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-purple-100"
                      >
                        {passiveImg ? (
                          <img
                            src={passiveImg}
                            alt={passiveName}
                            className="h-4 w-4 rounded-sm object-cover object-top shrink-0 border border-purple-300/40"
                          />
                        ) : (
                          <Shield className="h-2.5 w-2.5 text-purple-300 shrink-0" />
                        )}
                        <span>{passiveName || `P${pi + 1} —`}</span>
                      </span>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/45 bg-[#17120a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                    <Sparkles className="h-2.5 w-2.5 text-amber-400 shrink-0" />
                    <span>PET: {activeLoadout.pet || '—'}</span>
                  </span>
                  {(() => {
                    const loadoutImg = getFfSkillImageUrl(activeLoadout.loadout);
                    return (
                      <span className="inline-flex items-center gap-1 rounded-md border border-purple-400/45 bg-[#161024] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-purple-200">
                        {loadoutImg ? (
                          <img
                            src={loadoutImg}
                            alt={activeLoadout.loadout}
                            className="h-3.5 w-3.5 rounded-sm object-cover shrink-0 border border-purple-300/40"
                          />
                        ) : (
                          <Backpack className="h-2.5 w-2.5 text-purple-300 shrink-0" />
                        )}
                        <span>LOADOUT: {activeLoadout.loadout || '—'}</span>
                      </span>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {widget === 'mini_standings' && (
          <div
            className={`mx-auto w-full max-w-md overflow-hidden rounded-2xl border-2 border-amber-400/75 shadow-2xl ${
              isChroma ? 'bg-[#090B12]' : 'bg-[#090B12]/95 backdrop-blur-xl'
            }`}
          >
            {/* Broadcast Ticker Header */}
            <div className="flex items-center justify-between gap-2 border-b border-amber-400/30 bg-gradient-to-r from-amber-500/25 via-purple-600/20 to-[#0d101b] px-3.5 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span className="truncate font-display text-xs font-extrabold uppercase tracking-wider text-white">
                  {tournament.name} · LIVE TOP {visibleStandings.length}
                </span>
              </div>
              <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-950">
                STANDINGS
              </span>
            </div>

            {/* Column Header */}
            <div className="grid grid-cols-[2.2rem_1fr_2.4rem_2.6rem_3.2rem] items-center gap-1 border-b border-white/10 bg-[#101420] px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
              <span>#</span>
              <span>Squad</span>
              <span className="text-right">W</span>
              <span className="text-right">K</span>
              <span className="text-right text-amber-400">PTS</span>
            </div>

            {/* Compact Live Rows */}
            <div className="divide-y divide-white/[0.06]">
              {visibleStandings.map((row) => {
                const isFirst = row.rank === 1;
                return (
                  <div
                    key={row.team.id}
                    className={`grid grid-cols-[2.2rem_1fr_2.4rem_2.6rem_3.2rem] items-center gap-1 px-3 py-2 ${
                      isFirst
                        ? 'bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-l-4 border-l-amber-400'
                        : 'bg-transparent'
                    }`}
                  >
                    <span
                      className={`font-mono-num text-xs font-extrabold tabular-nums ${
                        isFirst ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {String(row.rank).padStart(2, '0')}
                    </span>

                    <div className="flex items-center gap-2 min-w-0">
                      {row.team.logoDataUrl ? (
                        <img
                          src={row.team.logoDataUrl}
                          alt=""
                          className="h-5 w-5 shrink-0 rounded bg-[#141826] object-contain"
                        />
                      ) : (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/15 bg-[#141826] font-mono-num text-[9px] font-bold text-slate-300">
                          {row.team.tag?.slice(0, 2) || row.team.slot}
                        </span>
                      )}
                      <span
                        className={`truncate text-xs font-bold uppercase ${
                          isFirst ? 'text-white' : 'text-slate-100'
                        }`}
                      >
                        {row.displayName}
                      </span>
                    </div>

                    <span className="text-right font-mono-num text-xs font-semibold tabular-nums text-slate-300">
                      {row.booyah}
                    </span>
                    <span className="text-right font-mono-num text-xs font-semibold tabular-nums text-slate-200">
                      {row.kills}
                    </span>
                    <span
                      className={`text-right font-mono-num text-sm font-extrabold tabular-nums ${
                        isFirst ? 'text-amber-300' : 'text-amber-400'
                      }`}
                    >
                      {row.total}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
