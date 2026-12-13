import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import { FREE_FIRE_MAPS } from '../data/presets';
import { PRESET_EMBLEMS } from '../data/trihitsAssets';
import { MatchEntry, Team, Tournament } from '../types/tournament';
import { DiscordOrganizerAccount } from '../utils/discordAuth';
import {
  DISCORD_GROUP_SIZE,
  DiscordSyncSnapshot,
  getSubGroups,
  hasSubGroups,
  VerifiedDiscordTeam,
} from '../utils/discordSlotsSync';
import {
  calculateEntryScore,
  getMultiGroupStageOptions,
  getScopedTeamsAndMatches,
  validateMatch,
} from '../utils/scoring';
import { DiscordSlotsPanel } from './DiscordSlotsPanel';
import { SquadLogoBadge } from './SquadLogoBadge';

interface MatchEntryViewProps {
  tournament: Tournament;
  activeMatchId: string;
  readOnly?: boolean;
  discordAccount?: DiscordOrganizerAccount | null;
  discordSync?: DiscordSyncSnapshot | null;
  verifiedTeams?: VerifiedDiscordTeam[];
  teamsPerGroupLimit?: number;
  selectedDiscordGroupKey?: string | null;
  isSyncingDiscord?: boolean;
  discordSyncError?: string | null;
  discordSyncNotice?: string | null;
  onSyncDiscordSlots?: () => void;
  onSelectDiscordGroup?: (groupKey: string) => void;
  onOpenConnectBot?: () => void;
  onOpenQuickPaste?: () => void;
  onCreateSubGroup?: () => void;
  onAutoGenerateSubGroups?: () => void;
  onRequestCloudSignIn?: () => void;
  onSelectMatch: (matchId: string) => void;
  onSelectGroup?: (groupId: string) => void;
  onAddMatch: () => void;
  onDeleteMatch: (matchId: string) => void;
  onUpdateMatchMap: (matchId: string, map: string) => void;
  onUpdateEntry: (matchId: string, entry: MatchEntry) => void;
  onClearMatch: (matchId: string) => void;
  onQuickCreateTeam: (team: Team, entry: MatchEntry, matchId: string) => void;
}

export const MatchEntryView: React.FC<MatchEntryViewProps> = ({
  tournament,
  activeMatchId,
  readOnly = false,
  discordAccount = null,
  discordSync = null,
  verifiedTeams = [],
  teamsPerGroupLimit = DISCORD_GROUP_SIZE,
  selectedDiscordGroupKey = null,
  isSyncingDiscord = false,
  discordSyncError = null,
  discordSyncNotice = null,
  onSyncDiscordSlots,
  onSelectDiscordGroup,
  onOpenConnectBot,
  onOpenQuickPaste,
  onCreateSubGroup,
  onAutoGenerateSubGroups,
  onRequestCloudSignIn,
  onSelectMatch,
  onSelectGroup,
  onAddMatch,
  onDeleteMatch,
  onUpdateMatchMap,
  onUpdateEntry,
  onClearMatch,
  onQuickCreateTeam,
}) => {
  const scoped = useMemo(
    () => getScopedTeamsAndMatches(tournament),
    [tournament]
  );

  const activeMatch =
    scoped.matches.find((m) => m.id === activeMatchId) ?? scoped.matches[0];

  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedQuickTeamName, setSelectedQuickTeamName] = useState('');
  const [quickRank, setQuickRank] = useState<number>(1);
  const [quickKills, setQuickKills] = useState<number>(0);
  const [newTeamNameInput, setNewTeamNameInput] = useState('');
  const [expandedPlayerTeamId, setExpandedPlayerTeamId] = useState<
    string | null
  >(null);
  const [rowSort, setRowSort] = useState<'slot' | 'rank'>('slot');

  const validation = useMemo(() => {
    if (!activeMatch) return null;
    return validateMatch(activeMatch, scoped.teams);
  }, [activeMatch, scoped.teams]);

  const sortedTeams = useMemo(() => {
    const list = [...scoped.teams];
    if (rowSort === 'rank' && activeMatch) {
      list.sort((a, b) => {
        const ra = activeMatch.entries[a.id]?.rank ?? 999;
        const rb = activeMatch.entries[b.id]?.rank ?? 999;
        return ra - rb || a.slot - b.slot;
      });
    } else {
      list.sort((a, b) => a.slot - b.slot);
    }
    return list;
  }, [scoped.teams, rowSort, activeMatch]);

  if (!activeMatch || !validation) {
    return (
      <div className="flex flex-1 min-h-0 flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#121722] p-6 text-center">
        <p className="text-sm text-slate-400">
          No matches created for this stage yet.
        </p>
        {!readOnly && (
          <button
            type="button"
            onClick={onAddMatch}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" />
            <span>Add Match 1</span>
          </button>
        )}
      </div>
    );
  }

  const rankOptions = Array.from(
    { length: Math.max(12, scoped.teams.length) },
    (_, i) => i + 1
  );

  const usedRanks = new Set<number>();
  scoped.teams.forEach((team) => {
    const r = activeMatch.entries[team.id]?.rank;
    if (r !== null && r !== undefined) {
      usedRanks.add(r);
    }
  });

  const handleRankChange = (teamId: string, newRank: number | null) => {
    const current = activeMatch.entries[teamId] ?? {
      teamId,
      rank: null,
      kills: 0,
      playerKills: {},
    };
    onUpdateEntry(activeMatch.id, { ...current, rank: newRank });
  };

  const handleKillsChange = (teamId: string, newKills: number) => {
    const current = activeMatch.entries[teamId] ?? {
      teamId,
      rank: null,
      kills: 0,
      playerKills: {},
    };
    onUpdateEntry(activeMatch.id, {
      ...current,
      kills: Math.max(0, Math.min(99, newKills)),
    });
  };

  const handlePenaltyChange = (
    teamId: string,
    penaltyPts: number,
    penaltyNote?: string
  ) => {
    const current = activeMatch.entries[teamId] ?? {
      teamId,
      rank: null,
      kills: 0,
      playerKills: {},
    };
    const clamped = Math.max(
      -50,
      Math.min(50, Number.isFinite(penaltyPts) ? penaltyPts : 0)
    );
    onUpdateEntry(activeMatch.id, {
      ...current,
      penaltyPts: clamped,
      penaltyNote: penaltyNote ?? current.penaltyNote ?? '',
    });
  };

  const handleFillRemainingRanks = () => {
    const missing = [...validation.missingRanks];
    if (missing.length === 0) return;
    let idx = 0;
    for (const team of scoped.teams) {
      const current = activeMatch.entries[team.id] ?? {
        teamId: team.id,
        rank: null,
        kills: 0,
        playerKills: {},
      };
      if (current.rank === null && idx < missing.length) {
        onUpdateEntry(activeMatch.id, {
          ...current,
          rank: missing[idx],
        });
        idx += 1;
      }
    }
  };

  const handlePlayerKillsChange = (
    team: Team,
    playerName: string,
    kills: number
  ) => {
    const current = activeMatch.entries[team.id] ?? {
      teamId: team.id,
      rank: null,
      kills: 0,
      playerKills: {},
    };
    const nextMap = {
      ...(current.playerKills ?? {}),
      [playerName]: Math.max(0, Math.min(40, kills)),
    };
    const totalFromPlayers = Object.values(nextMap).reduce(
      (sum, val) => sum + (val || 0),
      0
    );
    onUpdateEntry(activeMatch.id, {
      ...current,
      playerKills: nextMap,
      kills: totalFromPlayers,
    });
  };

  const handleQuickAddScore = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = selectedQuickTeamName.trim();
    if (!trimmed) {
      setPickerOpen(true);
      return;
    }

    const existing = tournament.teams.find(
      (t) => t.name.toLowerCase() === trimmed.toLowerCase()
    );

    if (existing) {
      const current = activeMatch.entries[existing.id] ?? {
        teamId: existing.id,
        rank: null,
        kills: 0,
        playerKills: {},
      };
      onUpdateEntry(activeMatch.id, {
        ...current,
        rank: quickRank,
        kills: Math.max(0, quickKills),
      });
    } else {
      const nextSlot =
        tournament.teams.reduce((m, t) => Math.max(m, t.slot), 0) + 1;
      const newTeam: Team = {
        id: `team-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot: nextSlot,
        name: trimmed,
        tag:
          trimmed
            .replace(/[^A-Za-z0-9]/g, '')
            .slice(0, 4)
            .toUpperCase() || `S${nextSlot}`,
        igl: '',
        logoDataUrl:
          PRESET_EMBLEMS[(nextSlot - 1) % PRESET_EMBLEMS.length].dataUrl,
        players: [trimmed],
      };
      onQuickCreateTeam(
        newTeam,
        {
          teamId: newTeam.id,
          rank: quickRank,
          kills: Math.max(0, quickKills),
          playerKills: {},
        },
        activeMatch.id
      );
    }

    setSelectedQuickTeamName('');
    setQuickKills(0);
    setQuickModalOpen(false);
  };

  return (
    <div className="flex flex-1 min-h-0 w-full flex-col overflow-hidden gap-2">
      {/* Pinned Top Match Controls */}
      <div className="shrink-0 space-y-2">
        {!readOnly && onSyncDiscordSlots && onSelectDiscordGroup && (
          <DiscordSlotsPanel
            variant="compact"
            discordSync={discordSync}
            verifiedTeams={verifiedTeams}
            teamsPerGroupLimit={teamsPerGroupLimit}
            selectedGroupKey={selectedDiscordGroupKey}
            discordAccount={discordAccount}
            subGroups={hasSubGroups(tournament) ? getSubGroups(tournament) : []}
            activeSubGroupId={tournament.activeGroupId}
            isSyncing={isSyncingDiscord}
            syncError={discordSyncError}
            syncNotice={discordSyncNotice}
            onSyncDiscordSlots={onSyncDiscordSlots}
            onSelectDiscordGroup={onSelectDiscordGroup}
            onOpenConnectBot={onOpenConnectBot}
            onOpenQuickPaste={onOpenQuickPaste}
            onSelectSubGroup={onSelectGroup}
            onCreateSubGroup={onCreateSubGroup}
            onAutoGenerateSubGroups={onAutoGenerateSubGroups}
            onRequestSignIn={onRequestCloudSignIn}
          />
        )}
        {hasSubGroups(tournament) && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-amber-500/25 bg-[#121722] p-1">
            {getSubGroups(tournament).map((sg) => {
              const active = sg.id === scoped.group?.id;
              return (
                <button
                  key={sg.id}
                  type="button"
                  onClick={() => onSelectGroup?.(sg.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {sg.name} ({sg.teamIds.length})
                </button>
              );
            })}
          </div>
        )}
        {tournament.format === 'multi_group' && tournament.groups.length > 0 && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-white/[0.08] bg-[#121722] p-1">
            {getMultiGroupStageOptions(tournament, 'matches').map((opt) => {
              const active = opt.id === scoped.group?.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectGroup?.(opt.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {opt.label} ({opt.count})
                </button>
              );
            })}
          </div>
        )}

        {/* Match Selector Pills */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-white/[0.08] bg-[#121722] p-1">
          {scoped.matches.map((m) => {
            const isActive = m.id === activeMatch.id;
            const winnerTeam = scoped.teams.find(
              (t) => m.entries[t.id]?.rank === 1
            );
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMatch(m.id)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                }`}
              >
                M{m.number} · {m.map}
                {winnerTeam ? ` · ${winnerTeam.tag || winnerTeam.name}` : ''}
              </button>
            );
          })}
          {!readOnly && (
            <button
              type="button"
              onClick={onAddMatch}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-amber-400 hover:bg-amber-500/10 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          )}
        </div>

        {/* Map + Clear + Delete + Quick Add Modal Button */}
        {readOnly ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#121722] px-3 py-1.5 text-xs">
            <span className="font-semibold text-slate-200">
              Match {activeMatch.number} · {activeMatch.map}
            </span>
            <span className="text-[11px] font-medium text-emerald-300">
              Read-Only View
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Select match map"
              value={activeMatch.map}
              onChange={(e) => onUpdateMatchMap(activeMatch.id, e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#121722] px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-500 focus:outline-none"
            >
              {FREE_FIRE_MAPS.map((mapName) => (
                <option key={mapName} value={mapName}>
                  {mapName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setQuickModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Quick Add</span>
            </button>

            <button
              type="button"
              onClick={() => onClearMatch(activeMatch.id)}
              title="Clear all scores in this match"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
              <span>Clear</span>
            </button>

            {scoped.matches.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteMatch(activeMatch.id)}
                aria-label="Delete match"
                className="inline-flex items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Validation & Sort Strip */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/[0.08] bg-[#121722] px-2.5 py-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono-num text-slate-200 whitespace-nowrap">
              {validation.enteredCount}/{validation.totalTeams} placed ·{' '}
              {validation.totalKills}K
            </span>
            {validation.duplicateRanks.length > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium text-rose-400 truncate">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>Dup #{validation.duplicateRanks[0]}</span>
              </span>
            ) : validation.enteredCount === validation.totalTeams ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-400 whitespace-nowrap">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Valid</span>
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!readOnly &&
              validation.missingRanks.length > 0 &&
              validation.enteredCount > 0 && (
                <button
                  type="button"
                  onClick={handleFillRemainingRanks}
                  className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                >
                  Fill Missing
                </button>
              )}

            <div className="inline-flex items-center rounded-md border border-white/10 bg-[#0B0E14] p-0.5">
              <button
                type="button"
                onClick={() => setRowSort('slot')}
                className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                  rowSort === 'slot'
                    ? 'bg-white/10 text-slate-100'
                    : 'text-slate-400'
                }`}
              >
                Slot
              </button>
              <button
                type="button"
                onClick={() => setRowSort('rank')}
                className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                  rowSort === 'rank'
                    ? 'bg-white/10 text-slate-100'
                    : 'text-slate-400'
                }`}
              >
                Rank
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Mobile Squad Score Cards — ZERO Horizontal Scroll */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-2 pr-0.5">
        {sortedTeams.map((team) => {
          const entry = activeMatch.entries[team.id] ?? {
            teamId: team.id,
            rank: null,
            kills: 0,
            playerKills: {},
          };
          const score = calculateEntryScore(entry, tournament.rules);
          const isDuplicate =
            entry.rank !== null &&
            validation.duplicateRanks.includes(entry.rank);
          const isBooyah = entry.rank === 1;
          const playersOpen = expandedPlayerTeamId === team.id;

          return (
            <div
              key={team.id}
              className={`rounded-xl border p-2.5 transition-colors ${
                isBooyah
                  ? 'border-amber-500/45 bg-amber-500/[0.06]'
                  : 'border-white/[0.08] bg-[#121722]'
              }`}
            >
              {/* Line 1: Slot + Logo + Name + Live Match Score */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="font-mono-num text-[11px] font-semibold text-slate-500 shrink-0">
                    #{String(team.slot).padStart(2, '0')}
                  </span>
                  <SquadLogoBadge
                    name={team.name}
                    tag={team.tag}
                    slot={team.slot}
                    logoDataUrl={team.logoDataUrl}
                    size="xs"
                  />
                  <span className="truncate text-xs font-semibold text-slate-100">
                    {team.name}
                  </span>
                  {team.tag && (
                    <span className="shrink-0 font-mono-num text-[10px] font-semibold text-amber-400">
                      {team.tag}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                  <span className="text-[10px] text-slate-500">
                    {score.placementPts + score.booyahBonus}P+{score.killPts}K
                  </span>
                  <span className="rounded-md bg-[#0B0E14] border border-white/10 px-2 py-0.5 text-xs font-bold text-amber-400">
                    {score.totalPts} pts
                  </span>
                </div>
              </div>

              {/* Line 2: Rank Picker + 1st Button + Kills Stepper + MVP Toggle */}
              {readOnly ? (
                <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-1 font-mono-num text-[11px] font-semibold ${
                        isBooyah
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                          : 'border-white/10 bg-[#0B0E14] text-slate-300'
                      }`}
                    >
                      {entry.rank !== null
                        ? `#${entry.rank}${isBooyah ? ' Booyah' : ''}`
                        : 'Not Ranked'}
                    </span>
                    <span className="rounded-md border border-white/10 bg-[#0B0E14] px-2 py-1 font-mono-num text-[11px] font-semibold text-slate-200">
                      {entry.kills} Kills
                    </span>
                  </div>
                  {Object.values(entry.playerKills ?? {}).some((v) => v > 0) && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPlayerTeamId(playersOpen ? null : team.id)
                      }
                      className="inline-flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#0B0E14] px-2 py-1 text-[11px] font-medium text-slate-300"
                    >
                      {playersOpen ? (
                        <ChevronDown className="h-3 w-3" />
                      ) : (
                        <ChevronRight className="h-3 w-3" />
                      )}
                      <span>MVP</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-2 flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1 min-w-0">
                    <select
                      aria-label={`Placement for ${team.name}`}
                      value={entry.rank ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        handleRankChange(
                          team.id,
                          val === '' ? null : Number(val)
                        );
                      }}
                      className={`rounded-lg border px-2 py-1.5 font-mono-num text-xs font-medium focus:outline-none ${
                        isDuplicate
                          ? 'border-rose-500 bg-rose-500/10 text-rose-300'
                          : isBooyah
                            ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                            : 'border-white/10 bg-[#0B0E14] text-slate-100 focus:border-amber-500'
                      }`}
                    >
                      <option value="">Rank</option>
                      {rankOptions.map((r) => {
                        const alreadyUsed =
                          usedRanks.has(r) && entry.rank !== r;
                        return (
                          <option key={r} value={r}>
                            #{r}
                            {r === 1 ? ' Booyah' : ''}
                            {alreadyUsed ? ' (used)' : ''}
                          </option>
                        );
                      })}
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        handleRankChange(team.id, isBooyah ? null : 1)
                      }
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isBooyah
                          ? 'bg-amber-500 text-slate-950'
                          : 'border border-white/10 bg-[#0B0E14] text-slate-400 hover:border-amber-500/50 hover:text-amber-300'
                      }`}
                    >
                      1st
                    </button>
                  </div>

                  {/* Kills Stepper + MVP Breakdown Toggle */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#0B0E14]">
                      <button
                        type="button"
                        aria-label={`Decrease kills for ${team.name}`}
                        onClick={() =>
                          handleKillsChange(team.id, (entry.kills || 0) - 1)
                        }
                        className="px-2 py-1.5 text-slate-400 hover:bg-white/5 hover:text-slate-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        aria-label={`Kills for ${team.name}`}
                        value={entry.kills}
                        onChange={(e) =>
                          handleKillsChange(
                            team.id,
                            parseInt(e.target.value || '0', 10)
                          )
                        }
                        className="w-9 bg-transparent py-1 text-center font-mono-num text-xs font-bold text-slate-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={`Increase kills for ${team.name}`}
                        onClick={() =>
                          handleKillsChange(team.id, (entry.kills || 0) + 1)
                        }
                        className="px-2 py-1.5 text-slate-400 hover:bg-white/5 hover:text-slate-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPlayerTeamId(playersOpen ? null : team.id)
                      }
                      title="Assign per-player kills for MVP Leaderboard"
                      className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                        playersOpen
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                          : 'border-white/10 bg-[#0B0E14] text-slate-400 hover:text-amber-300'
                      }`}
                    >
                      {playersOpen ? (
                        <ChevronDown className="h-3 w-3" />
                      ) : (
                        <ChevronRight className="h-3 w-3" />
                      )}
                      <span>MVP</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Expandable Per-Player Kills & Penalty */}
              {playersOpen && (
                <div className="mt-2.5 border-t border-white/[0.06] pt-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Player Kills (auto-totals squad kills)</span>
                    <span className="font-mono-num text-amber-300">
                      {Object.values(entry.playerKills ?? {}).reduce(
                        (sum, v) => sum + (v || 0),
                        0
                      )}
                      /{entry.kills}K
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {(team.players?.filter(Boolean).length
                      ? team.players.filter(Boolean)
                      : [team.igl || `${team.tag} Player 1`]
                    ).map((playerName) => (
                      <label
                        key={playerName}
                        className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-medium text-slate-200 pr-1.5">
                          {playerName}
                        </span>
                        {readOnly ? (
                          <span className="font-mono-num text-xs font-semibold text-amber-400">
                            {entry.playerKills?.[playerName] ?? 0}
                          </span>
                        ) : (
                          <input
                            type="number"
                            min={0}
                            max={40}
                            value={entry.playerKills?.[playerName] ?? 0}
                            onChange={(e) =>
                              handlePlayerKillsChange(
                                team,
                                playerName,
                                parseInt(e.target.value || '0', 10)
                              )
                            }
                            className="w-10 rounded border border-white/10 bg-[#121722] py-0.5 text-center font-mono-num text-xs font-semibold text-amber-400 focus:border-amber-500 focus:outline-none"
                          />
                        )}
                      </label>
                    ))}
                  </div>

                  {!readOnly ? (
                    <div className="flex items-center gap-2 pt-1 text-[11px]">
                      <span className="text-slate-400 shrink-0">Adj/Penalty:</span>
                      <input
                        type="number"
                        min={-50}
                        max={50}
                        value={entry.penaltyPts ?? 0}
                        onChange={(e) =>
                          handlePenaltyChange(
                            team.id,
                            parseInt(e.target.value || '0', 10)
                          )
                        }
                        className="w-14 rounded border border-white/10 bg-[#0B0E14] py-1 text-center font-mono-num text-xs font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={60}
                        value={entry.penaltyNote ?? ''}
                        onChange={(e) =>
                          handlePenaltyChange(
                            team.id,
                            entry.penaltyPts ?? 0,
                            e.target.value
                          )
                        }
                        placeholder="Reason (optional)"
                        className="min-w-0 flex-1 rounded border border-white/10 bg-[#0B0E14] px-2 py-1 text-xs text-slate-200 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  ) : (entry.penaltyPts ?? 0) !== 0 ? (
                    <div className="text-[11px] text-amber-300">
                      Adjustment: {(entry.penaltyPts ?? 0) > 0 ? '+' : ''}
                      {entry.penaltyPts} pts
                      {entry.penaltyNote ? ` (${entry.penaltyNote})` : ''}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Quick Add Score Modal */}
      {quickModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-xs"
          onClick={() => setQuickModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick add match score"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl border-t border-white/15 bg-[#121722] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-3"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-white/20" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Quick Add Score (Match {activeMatch.number})
              </span>
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleQuickAddScore}
              className="grid grid-cols-2 gap-2.5 items-end"
            >
              <label className="col-span-2 block">
                <span className="block text-xs text-slate-400 mb-1">
                  Squad (tap to choose)
                </span>
                <input
                  type="text"
                  readOnly
                  value={selectedQuickTeamName}
                  onClick={() => setPickerOpen(true)}
                  placeholder="Tap to choose squad with logo..."
                  className="w-full cursor-pointer rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </label>

              <label className="col-span-1 block">
                <span className="block text-xs text-slate-400 mb-1">
                  Match Rank
                </span>
                <select
                  value={quickRank}
                  onChange={(e) => setQuickRank(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-2 font-mono-num text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {rankOptions.map((r) => (
                    <option key={r} value={r}>
                      #{r}
                      {r === 1 ? ' Booyah' : ''} (
                      {tournament.rules.placementPoints[r] ?? 0} pts)
                    </option>
                  ))}
                </select>
              </label>

              <label className="col-span-1 block">
                <span className="block text-xs text-slate-400 mb-1">Kills</span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={quickKills}
                  onChange={(e) =>
                    setQuickKills(
                      Math.max(0, parseInt(e.target.value || '0', 10))
                    )
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 font-mono-num text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </label>

              <div className="col-span-2 pt-1">
                <button
                  type="submit"
                  className="w-full rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  Apply Match Score
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Trihits Team Picker Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
          onClick={() => setPickerOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Choose a squad"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-xl border border-white/10 bg-[#121722] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h3 className="font-display text-base font-semibold text-amber-400">
                Choose a Squad
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close squad picker"
                className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-3 flex-1 space-y-2 overflow-y-auto pr-1">
              {scoped.teams.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => {
                    setSelectedQuickTeamName(team.name);
                    setPickerOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded-lg border border-white/[0.08] bg-[#0B0E14] px-3 py-2.5 text-left hover:border-amber-500/50 hover:bg-white/[0.04] transition-colors"
                >
                  <span className="font-mono-num text-xs font-semibold text-slate-500">
                    #{String(team.slot).padStart(2, '0')}
                  </span>
                  <SquadLogoBadge
                    name={team.name}
                    tag={team.tag}
                    slot={team.slot}
                    logoDataUrl={team.logoDataUrl}
                    size="sm"
                  />
                  <span className="truncate text-sm font-semibold text-slate-100">
                    {team.name}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-3 border-t border-white/[0.08]">
              <input
                type="text"
                value={newTeamNameInput}
                onChange={(e) => setNewTeamNameInput(e.target.value)}
                placeholder="Or type a new squad name..."
                className="flex-1 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const val = newTeamNameInput.trim();
                  if (!val) return;
                  setSelectedQuickTeamName(val);
                  setNewTeamNameInput('');
                  setPickerOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Use</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
