import React, { useMemo, useState } from 'react';
import { useViewportMode } from './ViewportModeContext';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Layers,
  Plus,
  RefreshCw,
  Shuffle,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  buildMultiGroupSchedule,
  clampGroupTeamLimit,
  clampLobbyCap,
  createEmptyMatch,
  getMultiGroupConditionMode,
  getMultiGroupLobbyCap,
  getMultiGroupTeamLimit,
} from '../data/presets';
import {
  MultiGroupConditionMode,
  StageGroup,
  Tournament,
} from '../types/tournament';
import {
  calculateOverallSeedOrder,
  calculateStandings,
  getMultiGroupStageOptions,
  hasAbcMultiGroups,
} from '../utils/scoring';
import { SquadLogoBadge } from './SquadLogoBadge';

interface MultiGroupViewProps {
  tournament: Tournament;
  onUpdateTournament: (updater: (prev: Tournament) => Tournament) => void;
  onNavigateStandings: () => void;
  onNavigateMatches?: (groupId: string) => void;
}

const QUALIFIER_IDS = ['group-a', 'group-b', 'group-c', 'group-d'] as const;

export const MultiGroupView: React.FC<MultiGroupViewProps> = ({
  tournament,
  onUpdateTournament,
  onNavigateStandings,
  onNavigateMatches,
}) => {
  const { isMobileMode } = useViewportMode();
  const [newGroupName, setNewGroupName] = useState('');
  const [advancedNotice, setAdvancedNotice] = useState<string | null>(null);

  const isMultiStructure = hasAbcMultiGroups(tournament);
  const conditionMode = getMultiGroupConditionMode(tournament.groups);
  const globalGroupLimit = getMultiGroupTeamLimit(tournament.groups);
  const lobbyCap = getMultiGroupLobbyCap(tournament.groups);

  const qualifierGroups = tournament.groups.filter((g) => !g.isFinals);
  const activeQualifierGroups =
    isMultiStructure && conditionMode === '3-group'
      ? qualifierGroups.filter((g) => g.id !== 'group-d')
      : qualifierGroups;
  const finalsGroup = tournament.groups.find((g) => g.isFinals);

  const standingsByGroup = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateStandings>>();
    for (const grp of tournament.groups) {
      map.set(grp.id, calculateStandings(tournament, grp.id));
    }
    return map;
  }, [tournament]);

  const showNotice = (msg: string) => {
    setAdvancedNotice(msg);
    setTimeout(() => setAdvancedNotice(null), 3000);
  };

  const applyScheduleRebuild = (
    nextMode: MultiGroupConditionMode,
    nextLimit: number,
    nextCap: number,
    opts: {
      preserveAssignments: boolean;
      autoExpandTeams: boolean;
      seedingMode?: 'sequential' | 'snake';
    },
    noticeMsg: string
  ) => {
    onUpdateTournament((prev) => {
      const hasScores = prev.matches.some((m) =>
        Object.values(m.entries).some((e) => e.rank !== null || e.kills > 0)
      );
      const orderedTeamIds =
        opts.seedingMode === 'snake' && hasScores
          ? calculateOverallSeedOrder(prev)
          : undefined;
      const built = buildMultiGroupSchedule(prev.teams, {
        conditionMode: nextMode,
        teamLimit: nextLimit,
        lobbyCap: nextCap,
        existingGroups: prev.groups,
        existingMatches: prev.matches,
        preserveAssignments: opts.preserveAssignments,
        autoExpandTeams: opts.autoExpandTeams,
        seedingMode: opts.seedingMode,
        orderedTeamIds,
      });
      return {
        ...prev,
        teams: built.teams,
        groups: built.groups,
        matches: built.matches,
        activeGroupId: built.activeGroupId,
      };
    });
    showNotice(noticeMsg);
  };

  const handleSelectConditionMode = (nextMode: MultiGroupConditionMode) => {
    applyScheduleRebuild(
      nextMode,
      globalGroupLimit,
      lobbyCap,
      { preserveAssignments: false, autoExpandTeams: true },
      nextMode === '3-group'
        ? 'Switched to 3-Group Rotation (AB, BC, CA). Group D ignored; generated 3 combined lobbies.'
        : 'Switched to 4-Group Cross (AB, BC, CD, DA). Using Groups A–D; generated 4 combined lobbies.'
    );
  };

  const handleChangeGlobalLimit = (nextLimitRaw: number) => {
    const nextLimit = clampGroupTeamLimit(nextLimitRaw);
    const nextCap = nextLimit > 6 && lobbyCap === 12 ? nextLimit * 2 : lobbyCap;
    applyScheduleRebuild(
      conditionMode,
      nextLimit,
      nextCap,
      { preserveAssignments: false, autoExpandTeams: true },
      `Set per-group team limit to ${nextLimit} (6–12) and rebuilt ${conditionMode === '4-group' ? '4' : '3'} combined lobbies.`
    );
  };

  const handleChangeLobbyCap = (nextCapRaw: number) => {
    const nextCap = clampLobbyCap(nextCapRaw);
    applyScheduleRebuild(
      conditionMode,
      globalGroupLimit,
      nextCap,
      { preserveAssignments: true, autoExpandTeams: false },
      `Updated combined lobby max limit to ${nextCap} teams.`
    );
  };

  const handleChangePerGroupLimit = (groupId: string, nextLimitRaw: number) => {
    const nextLimit = clampGroupTeamLimit(nextLimitRaw);
    onUpdateTournament((prev) => {
      const updatedGroups = prev.groups.map((g) =>
        g.id === groupId
          ? { ...g, teamLimit: nextLimit, teamIds: g.teamIds.slice(0, nextLimit) }
          : g
      );
      const built = buildMultiGroupSchedule(prev.teams, {
        conditionMode,
        lobbyCap,
        existingGroups: updatedGroups,
        existingMatches: prev.matches,
        preserveAssignments: true,
        autoExpandTeams: false,
      });
      return {
        ...prev,
        groups: built.groups,
        matches: built.matches,
      };
    });
  };

  const handleToggleTeamInGroup = (groupId: string, teamId: string) => {
    onUpdateTournament((prev) => {
      const targetGroup = prev.groups.find((g) => g.id === groupId);
      if (!targetGroup) return prev;
      const limit = clampGroupTeamLimit(targetGroup.teamLimit ?? globalGroupLimit);
      const exists = targetGroup.teamIds.includes(teamId);

      if (!exists && !targetGroup.isFinals && targetGroup.teamIds.length >= limit) {
        return prev;
      }

      const nextGroups = prev.groups.map((g) => {
        if (g.id !== groupId) return g;
        return {
          ...g,
          teamIds: exists
            ? g.teamIds.filter((id) => id !== teamId)
            : [...g.teamIds, teamId],
        };
      });

      if (isMultiStructure && !targetGroup.isFinals) {
        const built = buildMultiGroupSchedule(prev.teams, {
          conditionMode,
          lobbyCap,
          existingGroups: nextGroups,
          existingMatches: prev.matches,
          preserveAssignments: true,
          autoExpandTeams: false,
        });
        return {
          ...prev,
          groups: built.groups,
          matches: built.matches,
        };
      }

      const nextMatches = !exists
        ? prev.matches.map((m) =>
            m.groupId === groupId && !m.entries[teamId]
              ? {
                  ...m,
                  entries: {
                    ...m.entries,
                    [teamId]: { teamId, rank: null, kills: 0, playerKills: {} },
                  },
                }
              : m
          )
        : prev.matches;
      return { ...prev, groups: nextGroups, matches: nextMatches };
    });
  };

  const handleAutoSplitGroups = () => {
    applyScheduleRebuild(
      conditionMode,
      globalGroupLimit,
      lobbyCap,
      { preserveAssignments: false, autoExpandTeams: true, seedingMode: 'sequential' },
      conditionMode === '3-group'
        ? `Distributed ${globalGroupLimit} teams each to A, B, C and generated 3 combined lobbies (AB, BC, CA).`
        : `Distributed ${globalGroupLimit} teams each to A, B, C, D and generated 4 combined lobbies (AB, BC, CD, DA).`
    );
  };

  const handleSnakeSeedGroups = () => {
    applyScheduleRebuild(
      conditionMode,
      globalGroupLimit,
      lobbyCap,
      { preserveAssignments: false, autoExpandTeams: true, seedingMode: 'snake' },
      conditionMode === '3-group'
        ? `Snake-seeded ${globalGroupLimit} teams each into Groups A–C (1→A, 2→B, 3→C, 4→C…) and rebuilt AB·BC·CA lobbies.`
        : `Snake-seeded ${globalGroupLimit} teams each into Groups A–D (1→A, 2→B, 3→C, 4→D, 5→D…) and rebuilt AB·BC·CD·DA lobbies.`
    );
  };

  const handleGenerateFromCurrentGroups = () => {
    applyScheduleRebuild(
      conditionMode,
      globalGroupLimit,
      lobbyCap,
      { preserveAssignments: true, autoExpandTeams: false },
      conditionMode === '3-group'
        ? 'Generated 3 combined match lobbies (A+B, B+C, C+A); Group D ignored.'
        : 'Generated 4 combined match lobbies (A+B, B+C, C+D, D+A) from Groups A–D.'
    );
  };

  const handleDeleteGroup = (groupId: string) => {
    if (qualifierGroups.length <= 1) return;
    onUpdateTournament((prev) => {
      const remainingGroups = prev.groups.filter((g) => g.id !== groupId);
      return {
        ...prev,
        activeGroupId:
          prev.activeGroupId === groupId
            ? remainingGroups[0]?.id ?? 'main'
            : prev.activeGroupId,
        groups: remainingGroups,
        matches: prev.matches.filter((m) => m.groupId !== groupId),
      };
    });
  };

  const handleUpdateAdvanceCount = (groupId: string, count: number) => {
    onUpdateTournament((prev) => ({
      ...prev,
      groups: prev.groups.map((g) =>
        g.id === groupId
          ? { ...g, advanceCount: Math.max(1, Math.min(24, count)) }
          : g
      ),
    }));
  };

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    onUpdateTournament((prev) => {
      const id = `group-${Date.now().toString(36)}`;
      const newGroup: StageGroup = {
        id,
        name: trimmed,
        teamIds: [],
        advanceCount: 4,
        isFinals: false,
        teamLimit: globalGroupLimit,
      };
      const finalsIdx = prev.groups.findIndex((g) => g.isFinals);
      const nextGroups = [...prev.groups];
      if (finalsIdx >= 0) {
        nextGroups.splice(finalsIdx, 0, newGroup);
      } else {
        nextGroups.push(newGroup);
      }
      return {
        ...prev,
        groups: nextGroups,
        matches: [...prev.matches, createEmptyMatch(1, [], 'Bermuda', id)],
      };
    });
    setNewGroupName('');
  };

  const handleAdvanceToFinals = () => {
    const qualifiedIds: string[] = [];
    for (const grp of activeQualifierGroups) {
      const grpStandings = standingsByGroup.get(grp.id) ?? [];
      grpStandings.slice(0, grp.advanceCount).forEach((row) => {
        if (!qualifiedIds.includes(row.team.id)) {
          qualifiedIds.push(row.team.id);
        }
      });
    }
    if (qualifiedIds.length === 0) return;

    onUpdateTournament((prev) => {
      const targetFinalsId = finalsGroup?.id ?? 'finals';
      const qualifiedTeams = prev.teams.filter((t) =>
        qualifiedIds.includes(t.id)
      );
      const nextGroups = finalsGroup
        ? prev.groups.map((g) =>
            g.id === targetFinalsId ? { ...g, teamIds: qualifiedIds } : g
          )
        : [
            ...prev.groups,
            {
              id: targetFinalsId,
              name: 'Grand Finals',
              teamIds: qualifiedIds,
              advanceCount: 1,
              isFinals: true,
            },
          ];

      const hasFinalsMatch = prev.matches.some(
        (m) => m.groupId === targetFinalsId
      );
      const nextMatches = hasFinalsMatch
        ? prev.matches
        : [
            ...prev.matches,
            createEmptyMatch(1, qualifiedTeams, 'Bermuda', targetFinalsId),
          ];

      return {
        ...prev,
        activeGroupId: targetFinalsId,
        groups: nextGroups,
        matches: nextMatches,
      };
    });

    showNotice(`Seeded ${qualifiedIds.length} qualified squads into Grand Finals.`);
  };

  const matchLobbyOptions = getMultiGroupStageOptions(tournament, 'matches').filter(
    (opt) => opt.id.startsWith('lobby-')
  );

  return (
    <div className="flex flex-1 min-h-0 w-full flex-col overflow-hidden gap-2">
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-3 pr-0.5">
      {/* Condition Mode & Group Limit Generator Panel */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-amber-400" />
              <h2 className="font-display text-base font-semibold text-slate-100">
                Multi-Group Lobby Generator &amp; Condition Mode
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Configure 6–12 teams per group (A–D) and generate combined match lobbies strictly based on your selected Condition Mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoSplitGroups}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 whitespace-nowrap"
            >
              <Shuffle className="h-3.5 w-3.5 text-amber-400" />
              <span>Auto-Fill &amp; Split A–{conditionMode === '4-group' ? 'D' : 'C'}</span>
            </button>

            <button
              type="button"
              onClick={handleSnakeSeedGroups}
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/45 bg-purple-500/15 px-3 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5 text-amber-300" />
              <span>Snake Seed Balance</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateFromCurrentGroups}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Generate {conditionMode === '4-group' ? '4' : '3'} Combined Lobbies</span>
            </button>

            <button
              type="button"
              onClick={handleAdvanceToFinals}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Advance Top N to Finals</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Condition Mode + Limits */}
        <div className="grid grid-cols-1 gap-3 pt-3 border-t border-white/[0.08]">
          {/* Condition Mode Cards */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-400">
              Selected Mode (Condition Mode)
            </span>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleSelectConditionMode('3-group')}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  conditionMode === '3-group'
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-white/[0.08] bg-[#0B0E14] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      conditionMode === '3-group' ? 'text-amber-300' : 'text-slate-100'
                    }`}
                  >
                    3-Group Rotation (AB, BC, CA)
                  </span>
                  {conditionMode === '3-group' && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                      Active
                    </span>
                  )}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  Ignores Group D. Generates 3 lobbies: Match 1 (A+B), Match 2 (B+C), Match 3 (C+A).
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectConditionMode('4-group')}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  conditionMode === '4-group'
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-white/[0.08] bg-[#0B0E14] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      conditionMode === '4-group' ? 'text-amber-300' : 'text-slate-100'
                    }`}
                  >
                    4-Group Cross (AB, BC, CD, DA)
                  </span>
                  {conditionMode === '4-group' && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                      Active
                    </span>
                  )}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  Uses all 4 groups (A–D). Generates 4 lobbies: Match 1 (A+B), Match 2 (B+C), Match 3 (C+D), Match 4 (D+A).
                </div>
              </button>
            </div>
          </div>

          {/* Per-Group Limit (6-12) & Lobby Cap (12-24) */}
          <div
            className={
              isMobileMode
                ? 'grid grid-cols-1 gap-2.5'
                : 'grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-4'
            }
          >
            <div className="rounded-lg border border-white/[0.08] bg-[#0B0E14] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Teams / Group Limit
                </span>
                <span className="font-mono-num text-xs font-bold text-amber-400">
                  {globalGroupLimit} (6–12)
                </span>
              </div>
              <input
                type="range"
                aria-label="Teams per group limit"
                min={6}
                max={12}
                step={1}
                value={globalGroupLimit}
                onChange={(e) => handleChangeGlobalLimit(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <div className="flex items-center gap-1">
                {[6, 8, 10, 12].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleChangeGlobalLimit(val)}
                    className={`flex-1 rounded py-1 font-mono-num text-[11px] font-semibold transition-colors ${
                      globalGroupLimit === val
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#121722] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#0B0E14] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Combined Lobby Cap
                </span>
                <span className="font-mono-num text-xs font-bold text-amber-400">
                  Max {lobbyCap}
                </span>
              </div>
              <input
                type="range"
                aria-label="Max teams per combined lobby"
                min={12}
                max={24}
                step={2}
                value={lobbyCap}
                onChange={(e) => handleChangeLobbyCap(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <div className="flex items-center gap-1">
                {[
                  { val: 12, label: '12 (BR)' },
                  { val: 16, label: '16' },
                  { val: 20, label: '20' },
                  { val: 24, label: '24' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => handleChangeLobbyCap(opt.val)}
                    className={`flex-1 rounded py-1 font-mono-num text-[11px] font-semibold transition-colors ${
                      lobbyCap === opt.val
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#121722] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Generated Combined Match Lobbies */}
      {isMultiStructure && (
        <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                {conditionMode === '3-group'
                  ? 'Generated 3-Group Rotation Lobbies (AB · BC · CA)'
                  : 'Generated 4-Group Cross Lobbies (AB · BC · CD · DA)'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {conditionMode === '3-group'
                  ? 'Group D is ignored. Combined teams from Group A+B, B+C, and C+A feed directly into each match lobby.'
                  : 'All 4 groups (A, B, C, D) are active across 4 cross lobbies: A+B, B+C, C+D, and D+A.'}
              </p>
            </div>
          </div>

          <div
            className={
              isMobileMode
                ? 'grid grid-cols-1 gap-2.5'
                : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 lg:gap-4'
            }
          >
            {matchLobbyOptions.map((lobby, idx) => {
              const lobbyMatch = tournament.matches.find(
                (m) => m.groupId === lobby.id
              );
              const lobbyMatchesCount = tournament.matches.filter(
                (m) => m.groupId === lobby.id
              ).length;
              const lobbyTeams = lobbyMatch
                ? Object.keys(lobbyMatch.entries)
                    .map((tid) => tournament.teams.find((t) => t.id === tid))
                    .filter((t): t is NonNullable<typeof t> => Boolean(t))
                : [];
              return (
                <div
                  key={lobby.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0B0E14] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                        Match {idx + 1} Lobby
                      </div>
                      <div className="text-sm font-semibold text-slate-100 mt-0.5">
                        {lobby.label.replace(/^Match \d+ · /, 'Group ')}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {lobby.count} teams · {lobbyMatch?.map || 'Bermuda'} ·{' '}
                        {lobbyMatchesCount} {lobbyMatchesCount === 1 ? 'map' : 'maps'}
                      </div>
                    </div>
                    {onNavigateMatches && (
                      <button
                        type="button"
                        onClick={() => onNavigateMatches(lobby.id)}
                        className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0"
                      >
                        Score Match
                      </button>
                    )}
                  </div>

                  {lobbyTeams.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-2 border-t border-white/[0.06]">
                      {lobbyTeams.slice(0, 12).map((t) => (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1 rounded bg-[#121722] px-1.5 py-0.5 text-[10px] font-mono-num text-slate-300"
                        >
                          <span className="text-slate-500">#{t.slot}</span>
                          <span>{t.tag || t.name}</span>
                        </span>
                      ))}
                      {lobbyTeams.length > 12 && (
                        <span className="text-[10px] text-slate-500 px-1 py-0.5">
                          +{lobbyTeams.length - 12} more
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {advancedNotice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4" />
            {advancedNotice}
          </span>
          <button
            type="button"
            onClick={onNavigateStandings}
            className="underline hover:text-emerald-200"
          >
            View Standings
          </button>
        </div>
      )}

      {/* Optional Custom Extra Group Creator */}
      {!isMultiStructure && (
        <form onSubmit={handleAddGroup} className="flex items-center gap-2">
          <input
            type="text"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder="New group name (e.g. Group D)"
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#121722] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Group</span>
          </button>
        </form>
      )}

      {/* Group Cards (Groups A, B, C, D + Grand Finals) */}
      <div
        className={
          isMobileMode
            ? 'grid grid-cols-1 gap-4'
            : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'
        }
      >
        {tournament.groups.map((grp) => {
          const grpStandings = standingsByGroup.get(grp.id) ?? [];
          const isIgnoredGroupD =
            isMultiStructure &&
            conditionMode === '3-group' &&
            grp.id === 'group-d';
          const groupLimit = clampGroupTeamLimit(grp.teamLimit ?? globalGroupLimit);
          const isStandardQualifier = (
            QUALIFIER_IDS as readonly string[]
          ).includes(grp.id);
          const belowMinCount =
            !grp.isFinals &&
            !isIgnoredGroupD &&
            grp.teamIds.length > 0 &&
            grp.teamIds.length < 6;

          return (
            <div
              key={grp.id}
              className={`rounded-xl border p-4 space-y-4 transition-opacity ${
                isIgnoredGroupD
                  ? 'border-white/[0.05] bg-[#10141D] opacity-65'
                  : 'border-white/[0.08] bg-[#121722]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <Users
                    className={`h-4 w-4 ${
                      isIgnoredGroupD ? 'text-slate-500' : 'text-amber-400'
                    }`}
                  />
                  <h3 className="font-display text-base font-semibold text-slate-100">
                    {grp.name}
                  </h3>
                  <span className="font-mono-num text-xs text-slate-400">
                    ({grp.teamIds.length}
                    {!grp.isFinals ? ` / ${groupLimit}` : ' squads'})
                  </span>
                  {isIgnoredGroupD && (
                    <span className="rounded border border-slate-600/50 bg-slate-800/70 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                      Ignored in 3-Group Mode
                    </span>
                  )}
                </div>

                {!grp.isFinals && (
                  <div className="flex flex-wrap items-center gap-2">
                    {isStandardQualifier && (
                      <label className="flex items-center gap-1.5 text-xs text-slate-400">
                        <span>Limit</span>
                        <select
                          aria-label={`Team limit for ${grp.name}`}
                          value={groupLimit}
                          onChange={(e) =>
                            handleChangePerGroupLimit(
                              grp.id,
                              Number(e.target.value)
                            )
                          }
                          className="rounded border border-white/10 bg-[#0B0E14] px-2 py-1 font-mono-num text-xs font-semibold text-amber-400 focus:border-amber-500 focus:outline-none"
                        >
                          {[6, 7, 8, 9, 10, 11, 12].map((n) => (
                            <option key={n} value={n}>
                              {n} teams
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <label className="flex items-center gap-1.5 text-xs text-slate-400">
                      <span>Advance</span>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={grp.advanceCount}
                        onChange={(e) =>
                          handleUpdateAdvanceCount(
                            grp.id,
                            parseInt(e.target.value || '1', 10)
                          )
                        }
                        className="w-12 rounded border border-white/10 bg-[#0B0E14] py-1 text-center font-mono-num text-xs font-semibold text-amber-400 focus:border-amber-500 focus:outline-none"
                      />
                    </label>

                    {!isStandardQualifier && qualifierGroups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(grp.id)}
                        title={`Delete ${grp.name}`}
                        aria-label={`Delete ${grp.name}`}
                        className="rounded border border-white/10 bg-[#0B0E14] p-1 text-slate-500 hover:text-rose-400 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {belowMinCount && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>
                    {grp.name} has {grp.teamIds.length} teams (recommended 6–{groupLimit}). Toggle more squads below or click Auto-Fill.
                  </span>
                </div>
              )}

              {/* Quick Squad Assignment Chips with Logos */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-400">
                  <span>
                    Assign Squads to {grp.name}
                    {!grp.isFinals ? ` (max ${groupLimit})` : ''}
                  </span>
                  {!grp.isFinals && grp.teamIds.length >= groupLimit && (
                    <span className="text-[11px] text-amber-400">
                      Group limit reached ({groupLimit})
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
                  {tournament.teams.map((team) => {
                    const included = grp.teamIds.includes(team.id);
                    const disabledAdd =
                      !included && !grp.isFinals && grp.teamIds.length >= groupLimit;
                    return (
                      <button
                        key={team.id}
                        type="button"
                        disabled={disabledAdd}
                        onClick={() => handleToggleTeamInGroup(grp.id, team.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs transition-colors ${
                          included
                            ? 'border-amber-500/60 bg-amber-500/15 text-slate-100'
                            : disabledAdd
                              ? 'border-white/[0.04] bg-[#0B0E14]/50 text-slate-600 cursor-not-allowed'
                              : 'border-white/10 bg-[#0B0E14] text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        <SquadLogoBadge
                          name={team.name}
                          tag={team.tag}
                          slot={team.slot}
                          logoDataUrl={team.logoDataUrl}
                          size="xs"
                        />
                        <span className="font-mono-num text-[11px]">
                          #{team.slot}
                        </span>
                        <span className="max-w-24 truncate">
                          {team.tag || team.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Group Mini Standings (Zero Horizontal Scroll) */}
              <div className="w-full overflow-hidden rounded-lg border border-white/[0.08] bg-[#0B0E14]">
                <div className="grid grid-cols-[1.75rem_minmax(0,1fr)_2.5rem_2.5rem] items-center gap-1 border-b border-white/[0.08] px-2.5 py-1.5 text-[10px] font-medium text-slate-500">
                  <span className="font-mono-num">#</span>
                  <span>Squad</span>
                  <span className="text-right font-mono-num">Kills</span>
                  <span className="text-right font-mono-num text-amber-400">Pts</span>
                </div>
                <div className="divide-y divide-white/[0.05] text-xs">
                  {isIgnoredGroupD ? (
                    <div className="py-4 px-3 text-center text-[11px] text-slate-500">
                      Group D is ignored in 3-Group Rotation (AB, BC, CA). Switch to 4-Group Cross above to include Group D.
                    </div>
                  ) : grpStandings.length === 0 ? (
                    <div className="py-4 px-3 text-center text-[11px] text-slate-500">
                      Select squads above or advance qualifiers.
                    </div>
                  ) : (
                    grpStandings.map((row) => {
                      const qualifies =
                        !grp.isFinals && row.rank <= grp.advanceCount;
                      return (
                        <div
                          key={row.team.id}
                          className={`grid grid-cols-[1.75rem_minmax(0,1fr)_2.5rem_2.5rem] items-center gap-1 px-2.5 py-1.5 ${
                            qualifies ? 'bg-emerald-500/[0.05]' : ''
                          }`}
                        >
                          <span className="font-mono-num font-semibold text-slate-300">
                            {row.rank}
                          </span>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <SquadLogoBadge
                              name={row.team.name}
                              tag={row.team.tag}
                              slot={row.team.slot}
                              logoDataUrl={row.team.logoDataUrl}
                              size="xs"
                            />
                            <span className="truncate font-medium text-slate-100">
                              {row.team.name}
                            </span>
                            {qualifies && (
                              <span className="font-mono-num text-[10px] font-semibold text-emerald-400 shrink-0">
                                Q
                              </span>
                            )}
                          </div>
                          <span className="text-right font-mono-num text-slate-400">
                            {row.totalKills}
                          </span>
                          <span className="text-right font-mono-num font-bold text-slate-100">
                            {row.totalPts}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
};
