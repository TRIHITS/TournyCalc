import {
  BracketMatch,
  MatchBreakdown,
  MatchEntry,
  MatchRecord,
  MatchValidation,
  PlayerEsportsRole,
  PlayerMvpStanding,
  PosterStandingRow,
  ScoringRules,
  StageGroup,
  Team,
  TeamStanding,
  Tournament,
} from '../types/tournament';
import { downloadBlob } from './platform';

export function getPlacementPoints(
  rank: number | null,
  rules: ScoringRules
): number {
  if (rank === null || rank < 1) return 0;
  return rules.placementPoints[rank] ?? 0;
}

export function calculateEntryScore(
  entry: MatchEntry | undefined,
  rules: ScoringRules
): {
  placementPts: number;
  killPts: number;
  booyahBonus: number;
  firstBloodBonus: number;
  penaltyPts: number;
  totalPts: number;
} {
  if (!entry) {
    return {
      placementPts: 0,
      killPts: 0,
      booyahBonus: 0,
      firstBloodBonus: 0,
      penaltyPts: 0,
      totalPts: 0,
    };
  }
  const kills = Math.max(0, Number.isFinite(entry.kills) ? entry.kills : 0);
  const penaltyPts = Number.isFinite(entry.penaltyPts)
    ? Number(entry.penaltyPts)
    : 0;
  const firstBloodBonus =
    rules.firstBloodEnabled && entry.firstBlood ? 1 : 0;
  const hasPlayed =
    entry.rank !== null || kills > 0 || penaltyPts !== 0 || firstBloodBonus > 0;
  if (!hasPlayed) {
    return {
      placementPts: 0,
      killPts: 0,
      booyahBonus: 0,
      firstBloodBonus: 0,
      penaltyPts: 0,
      totalPts: 0,
    };
  }
  const placementPts = getPlacementPoints(entry.rank, rules);
  const killPts = kills * rules.killPoints;
  const booyahBonus = entry.rank === 1 ? rules.booyahBonus : 0;
  return {
    placementPts,
    killPts,
    booyahBonus,
    firstBloodBonus,
    penaltyPts,
    totalPts: placementPts + killPts + booyahBonus + firstBloodBonus + penaltyPts,
  };
}

export function isMatchActive(match: MatchRecord): boolean {
  return Object.values(match.entries).some(
    (entry) =>
      entry.rank !== null ||
      entry.kills > 0 ||
      Boolean(entry.firstBlood) ||
      Boolean(entry.penaltyPts && entry.penaltyPts !== 0)
  );
}

export interface MultiGroupStageOption {
  id: string;
  label: string;
  count: number;
  isMatchLobby: boolean;
}

export function hasAbcMultiGroups(tournament: Tournament): boolean {
  if (tournament.format !== 'multi_group') return false;
  const ids = new Set(tournament.groups.map((g) => g.id));
  return ids.has('group-a') && ids.has('group-b') && ids.has('group-c');
}

export function getActiveConditionMode(
  tournament: Tournament
): '3-group' | '4-group' {
  const flagged = tournament.groups.find((g) => g.conditionMode)?.conditionMode;
  if (flagged === '3-group' || flagged === '4-group') return flagged;
  const hasGroupD = tournament.groups.some((g) => g.id === 'group-d');
  return hasGroupD ? '4-group' : '3-group';
}

function getEffectiveLobbyCap(tournament: Tournament): number {
  const raw = tournament.groups.find((g) => typeof g.lobbyCap === 'number')
    ?.lobbyCap;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(12, Math.min(24, Math.round(raw)));
  }
  return 12;
}

function combineUniqueIds(idsFirst: string[], idsSecond: string[], cap: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of [...idsFirst, ...idsSecond]) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out.slice(0, cap);
}

export function getMultiGroupStageOptions(
  tournament: Tournament,
  purpose: 'matches' | 'standings'
): MultiGroupStageOption[] {
  if (tournament.format !== 'multi_group') return [];
  const grpA = tournament.groups.find((g) => g.id === 'group-a');
  const grpB = tournament.groups.find((g) => g.id === 'group-b');
  const grpC = tournament.groups.find((g) => g.id === 'group-c');
  const grpD = tournament.groups.find((g) => g.id === 'group-d');
  const finals = tournament.groups.find((g) => g.isFinals);

  if (grpA && grpB && grpC) {
    const mode = getActiveConditionMode(tournament);
    const cap = getEffectiveLobbyCap(tournament);
    const idsA = grpA.teamIds;
    const idsB = grpB.teamIds;
    const idsC = grpC.teamIds;
    const idsD = grpD?.teamIds ?? [];

    const abIds = combineUniqueIds(idsA, idsB, cap);
    const bcIds = combineUniqueIds(idsB, idsC, cap);

    const matchLobbies: MultiGroupStageOption[] =
      mode === '4-group' && grpD
        ? [
            {
              id: 'lobby-ab',
              label: 'Match 1 · A + B',
              count: abIds.length,
              isMatchLobby: true,
            },
            {
              id: 'lobby-bc',
              label: 'Match 2 · B + C',
              count: bcIds.length,
              isMatchLobby: true,
            },
            {
              id: 'lobby-cd',
              label: 'Match 3 · C + D',
              count: combineUniqueIds(idsC, idsD, cap).length,
              isMatchLobby: true,
            },
            {
              id: 'lobby-da',
              label: 'Match 4 · D + A',
              count: combineUniqueIds(idsD, idsA, cap).length,
              isMatchLobby: true,
            },
          ]
        : [
            {
              id: 'lobby-ab',
              label: 'Match 1 · A + B',
              count: abIds.length,
              isMatchLobby: true,
            },
            {
              id: 'lobby-bc',
              label: 'Match 2 · B + C',
              count: bcIds.length,
              isMatchLobby: true,
            },
            {
              id: 'lobby-ca',
              label: 'Match 3 · C + A',
              count: combineUniqueIds(idsC, idsA, cap).length,
              isMatchLobby: true,
            },
          ];

    if (finals) {
      matchLobbies.push({
        id: finals.id,
        label: finals.name,
        count: finals.teamIds.length,
        isMatchLobby: true,
      });
    }

    if (purpose === 'matches') {
      return matchLobbies;
    }

    const activeGroupList =
      mode === '4-group' && grpD ? [grpA, grpB, grpC, grpD] : [grpA, grpB, grpC];
    const qualifierLobbies = finals ? matchLobbies.slice(0, -1) : matchLobbies;

    return [
      ...qualifierLobbies,
      ...activeGroupList.map((g) => ({
        id: g.id,
        label: g.name,
        count: g.teamIds.length,
        isMatchLobby: false,
      })),
      ...(finals
        ? [
            {
              id: finals.id,
              label: finals.name,
              count: finals.teamIds.length,
              isMatchLobby: true,
            },
          ]
        : []),
    ];
  }

  return tournament.groups.map((g) => ({
    id: g.id,
    label: g.name,
    count: g.teamIds.length,
    isMatchLobby: true,
  }));
}

export function getActiveGroup(
  tournament: Tournament,
  groupId?: string
): StageGroup | undefined {
  const targetGroupId = groupId ?? tournament.activeGroupId;
  return (
    tournament.groups.find((g) => g.id === targetGroupId) ??
    tournament.groups[0]
  );
}

export function getScopedTeamsAndMatches(
  tournament: Tournament,
  groupId?: string
): { teams: Team[]; matches: MatchRecord[]; group?: StageGroup } {
  const targetId = groupId ?? tournament.activeGroupId;

  if (tournament.format === 'multi_group' && hasAbcMultiGroups(tournament)) {
    const grpA = tournament.groups.find((g) => g.id === 'group-a')!;
    const grpB = tournament.groups.find((g) => g.id === 'group-b')!;
    const grpC = tournament.groups.find((g) => g.id === 'group-c')!;
    const grpD = tournament.groups.find((g) => g.id === 'group-d');
    const finals = tournament.groups.find((g) => g.isFinals);
    const mode = getActiveConditionMode(tournament);
    const cap = getEffectiveLobbyCap(tournament);

    const filterTeams = (ids: string[]) => {
      const idOrder = new Map(ids.map((id, idx) => [id, idx]));
      return tournament.teams
        .filter((t) => idOrder.has(t.id))
        .sort((a, b) => (idOrder.get(a.id) ?? 0) - (idOrder.get(b.id) ?? 0));
    };

    const abIds = combineUniqueIds(grpA.teamIds, grpB.teamIds, cap);
    const bcIds = combineUniqueIds(grpB.teamIds, grpC.teamIds, cap);
    const caIds = combineUniqueIds(grpC.teamIds, grpA.teamIds, cap);
    const cdIds = combineUniqueIds(grpC.teamIds, grpD?.teamIds ?? [], cap);
    const daIds = combineUniqueIds(grpD?.teamIds ?? [], grpA.teamIds, cap);

    if (targetId === 'lobby-ab') {
      return {
        teams: filterTeams(abIds),
        matches: tournament.matches.filter((m) => m.groupId === 'lobby-ab'),
        group: {
          id: 'lobby-ab',
          name: 'Match 1 (Group A + Group B)',
          teamIds: abIds,
          advanceCount: grpA.advanceCount,
          isFinals: false,
        },
      };
    }

    if (targetId === 'lobby-bc') {
      return {
        teams: filterTeams(bcIds),
        matches: tournament.matches.filter((m) => m.groupId === 'lobby-bc'),
        group: {
          id: 'lobby-bc',
          name: 'Match 2 (Group B + Group C)',
          teamIds: bcIds,
          advanceCount: grpB.advanceCount,
          isFinals: false,
        },
      };
    }

    if (targetId === 'lobby-ca' && mode === '3-group') {
      return {
        teams: filterTeams(caIds),
        matches: tournament.matches.filter((m) => m.groupId === 'lobby-ca'),
        group: {
          id: 'lobby-ca',
          name: 'Match 3 (Group C + Group A)',
          teamIds: caIds,
          advanceCount: grpC.advanceCount,
          isFinals: false,
        },
      };
    }

    if (targetId === 'lobby-cd' && mode === '4-group' && grpD) {
      return {
        teams: filterTeams(cdIds),
        matches: tournament.matches.filter((m) => m.groupId === 'lobby-cd'),
        group: {
          id: 'lobby-cd',
          name: 'Match 3 (Group C + Group D)',
          teamIds: cdIds,
          advanceCount: grpC.advanceCount,
          isFinals: false,
        },
      };
    }

    if (targetId === 'lobby-da' && mode === '4-group' && grpD) {
      return {
        teams: filterTeams(daIds),
        matches: tournament.matches.filter((m) => m.groupId === 'lobby-da'),
        group: {
          id: 'lobby-da',
          name: 'Match 4 (Group D + Group A)',
          teamIds: daIds,
          advanceCount: grpD.advanceCount,
          isFinals: false,
        },
      };
    }


    if (targetId === 'group-a') {
      const lobbyIds =
        mode === '4-group'
          ? new Set(['lobby-ab', 'lobby-da', 'group-a'])
          : new Set(['lobby-ab', 'lobby-ca', 'group-a']);
      return {
        teams: filterTeams(grpA.teamIds),
        matches: tournament.matches.filter((m) => lobbyIds.has(m.groupId)),
        group: grpA,
      };
    }

    if (targetId === 'group-b') {
      const lobbyIds = new Set(['lobby-ab', 'lobby-bc', 'group-b']);
      return {
        teams: filterTeams(grpB.teamIds),
        matches: tournament.matches.filter((m) => lobbyIds.has(m.groupId)),
        group: grpB,
      };
    }

    if (targetId === 'group-c') {
      const lobbyIds =
        mode === '4-group'
          ? new Set(['lobby-bc', 'lobby-cd', 'group-c'])
          : new Set(['lobby-bc', 'lobby-ca', 'group-c']);
      return {
        teams: filterTeams(grpC.teamIds),
        matches: tournament.matches.filter((m) => lobbyIds.has(m.groupId)),
        group: grpC,
      };
    }

    if (targetId === 'group-d' && grpD) {
      const lobbyIds =
        mode === '4-group'
          ? new Set(['lobby-cd', 'lobby-da', 'group-d'])
          : new Set(['group-d']);
      return {
        teams: mode === '3-group' ? [] : filterTeams(grpD.teamIds),
        matches:
          mode === '3-group'
            ? []
            : tournament.matches.filter((m) => lobbyIds.has(m.groupId)),
        group: grpD,
      };
    }

    if (finals && targetId === finals.id) {
      return {
        teams: filterTeams(finals.teamIds),
        matches: tournament.matches.filter((m) => m.groupId === finals.id),
        group: finals,
      };
    }

    // Fallback default to Match 1 (Group A + Group B)
    return {
      teams: filterTeams(abIds),
      matches: tournament.matches.filter((m) => m.groupId === 'lobby-ab'),
      group: {
        id: 'lobby-ab',
        name: 'Match 1 (Group A + Group B)',
        teamIds: abIds,
        advanceCount: grpA.advanceCount,
        isFinals: false,
      },
    };
  }

  const group = getActiveGroup(tournament, groupId);
  const hasSubGroupScope =
    tournament.format !== 'multi_group' &&
    tournament.format !== 'clash_squad' &&
    Boolean(group && group.id.startsWith('subgroup-'));

  if ((tournament.format !== 'multi_group' && !hasSubGroupScope) || !group) {
    return {
      teams: tournament.teams,
      matches: tournament.matches,
      group,
    };
  }
  const idSet = new Set(group.teamIds);
  const scopedMatches = tournament.matches.filter((m) => m.groupId === group.id);
  return {
    teams: tournament.teams.filter((t) => idSet.has(t.id)),
    matches:
      scopedMatches.length > 0 || hasSubGroupScope
        ? scopedMatches
        : tournament.matches,
    group,
  };
}

function computeStandingsSubset(
  teams: Team[],
  matches: MatchRecord[],
  rules: ScoringRules,
  championRushTarget = 0
): Omit<TeamStanding, 'rankDelta'>[] {
  const activeMatches = matches
    .filter(isMatchActive)
    .sort((a, b) => a.number - b.number);

  let crownedTeamId: string | null = null;

  const rows: Omit<TeamStanding, 'rankDelta'>[] = teams.map((team) => {
    let matchesPlayed = 0;
    let booyahs = 0;
    let totalKills = 0;
    let placementPts = 0;
    let killPts = 0;
    let booyahBonusPts = 0;
    let firstBloodPts = 0;
    let penaltyPts = 0;
    let bestRank: number | null = null;
    let latestRank: number | null = null;
    let runningPts = 0;
    let reachedMatchPoint = false;
    let wonAfterMatchPoint = false;
    const breakdowns: MatchBreakdown[] = [];

    for (const match of activeMatches) {
      const entry = match.entries[team.id];
      const entryPenalty = Number(entry?.penaltyPts ?? 0);
      const score = calculateEntryScore(entry, rules);
      const hasResult =
        entry !== undefined &&
        (entry.rank !== null ||
          entry.kills > 0 ||
          entryPenalty !== 0 ||
          score.firstBloodBonus > 0);

      if (hasResult) {
        matchesPlayed += 1;
        const kills = Math.max(0, entry.kills || 0);
        totalKills += kills;
        placementPts += score.placementPts;
        killPts += score.killPts;
        booyahBonusPts += score.booyahBonus;
        firstBloodPts += score.firstBloodBonus;
        penaltyPts += score.penaltyPts;

        if (championRushTarget > 0 && reachedMatchPoint && entry.rank === 1) {
          wonAfterMatchPoint = true;
        }

        runningPts += score.totalPts;
        if (championRushTarget > 0 && runningPts >= championRushTarget) {
          reachedMatchPoint = true;
        }

        if (entry.rank === 1) {
          booyahs += 1;
        }
        if (entry.rank !== null) {
          if (bestRank === null || entry.rank < bestRank) {
            bestRank = entry.rank;
          }
          latestRank = entry.rank;
        }
      }

      breakdowns.push({
        matchId: match.id,
        matchNumber: match.number,
        map: match.map,
        rank: entry?.rank ?? null,
        kills: entry?.kills ?? 0,
        placementPts: score.placementPts,
        killPts: score.killPts,
        booyahBonus: score.booyahBonus,
        firstBloodBonus: score.firstBloodBonus,
        penaltyPts: score.penaltyPts,
        totalPts: score.totalPts,
      });
    }

    if (wonAfterMatchPoint && !crownedTeamId) {
      crownedTeamId = team.id;
    }

    const totalPts =
      placementPts + killPts + booyahBonusPts + firstBloodPts + penaltyPts;
    const eligible =
      championRushTarget > 0 && totalPts >= championRushTarget;

    return {
      rank: 0,
      team,
      matchesPlayed,
      booyahs,
      totalKills,
      placementPts,
      killPts,
      booyahBonusPts,
      firstBloodPts,
      penaltyPts,
      totalPts,
      bestRank,
      latestRank,
      championRushEligible: eligible,
      championRushWinner: wonAfterMatchPoint,
      breakdowns,
    };
  });

  // In Champion Rush, determine the first match where an eligible team secured a subsequent Booyah
  if (championRushTarget > 0) {
    const cumulativeByTeam = new Map<string, number>();
    const eligibleBeforeMatch = new Set<string>();
    let rushWinnerId: string | null = null;

    for (const match of activeMatches) {
      if (!rushWinnerId) {
        for (const team of teams) {
          const entry = match.entries[team.id];
          if (entry?.rank === 1 && eligibleBeforeMatch.has(team.id)) {
            rushWinnerId = team.id;
            break;
          }
        }
      }
      for (const team of teams) {
        const entry = match.entries[team.id];
        const score = calculateEntryScore(entry, rules);
        const nextTotal = (cumulativeByTeam.get(team.id) ?? 0) + score.totalPts;
        cumulativeByTeam.set(team.id, nextTotal);
        if (nextTotal >= championRushTarget) {
          eligibleBeforeMatch.add(team.id);
        }
      }
    }

    rows.forEach((r) => {
      r.championRushWinner = rushWinnerId !== null && r.team.id === rushWinnerId;
    });
  }

  // Official FFWS tiebreaker order:
  // 1. Champion Rush Winner (if active)
  // 2. Total Points
  // 3. Total Booyahs (1st places)
  // 4. Total Kill Points
  // 5. Total Placement Points
  // 6. Most recent match placement
  // 7. Slot order
  rows.sort((a, b) => {
    if (a.championRushWinner !== b.championRushWinner) {
      return a.championRushWinner ? -1 : 1;
    }
    if (b.totalPts !== a.totalPts) return b.totalPts - a.totalPts;
    if (b.booyahs !== a.booyahs) return b.booyahs - a.booyahs;
    if (b.killPts !== a.killPts) return b.killPts - a.killPts;
    if (b.placementPts !== a.placementPts) return b.placementPts - a.placementPts;
    const aLatest = a.latestRank ?? 999;
    const bLatest = b.latestRank ?? 999;
    if (aLatest !== bLatest) return aLatest - bLatest;
    return a.team.slot - b.team.slot;
  });

  rows.forEach((row, idx) => {
    row.rank = idx + 1;
  });

  return rows;
}

export function calculateStandings(
  tournament: Tournament,
  groupId?: string
): TeamStanding[] {
  if (tournament.format === 'clash_squad') {
    return calculateClashSquadStandings(tournament);
  }

  const { teams, matches, group } = getScopedTeamsAndMatches(
    tournament,
    groupId
  );
  const rushTarget = Math.max(0, group?.championRushTarget ?? 0);
  const activeMatches = matches.filter(isMatchActive);
  const current = computeStandingsSubset(
    teams,
    activeMatches,
    tournament.rules,
    rushTarget
  );

  let previousRankMap: Map<string, number> | null = null;
  if (activeMatches.length >= 2) {
    const previous = computeStandingsSubset(
      teams,
      activeMatches.slice(0, -1),
      tournament.rules,
      rushTarget
    );
    previousRankMap = new Map(previous.map((item) => [item.team.id, item.rank]));
  }

  return current.map((row) => {
    const prevRank = previousRankMap?.get(row.team.id);
    const rankDelta = prevRank !== undefined ? prevRank - row.rank : null;
    return {
      ...row,
      rankDelta,
    };
  });
}

/**
 * Ranks every team in `tournament.teams` across all active qualifier matches
 * (or all active matches if only finals exist) for snake-draft seeding.
 */
export function calculateOverallSeedOrder(tournament: Tournament): string[] {
  if (tournament.format === 'clash_squad') {
    return calculateClashSquadStandings(tournament).map((r) => r.team.id);
  }
  const activeQualMatches = tournament.matches.filter(
    (m) => m.groupId !== 'finals' && isMatchActive(m)
  );
  const matchesToScore =
    activeQualMatches.length > 0
      ? activeQualMatches
      : tournament.matches.filter(isMatchActive);
  if (matchesToScore.length === 0) {
    return tournament.teams.map((t) => t.id);
  }
  return computeStandingsSubset(
    tournament.teams,
    matchesToScore,
    tournament.rules,
    0
  ).map((r) => r.team.id);
}

function calculateClashSquadStandings(tournament: Tournament): TeamStanding[] {
  const stats = new Map<
    string,
    { wins: number; matches: number; roundDiff: number; roundsWon: number }
  >();
  for (const t of tournament.teams) {
    stats.set(t.id, { wins: 0, matches: 0, roundDiff: 0, roundsWon: 0 });
  }

  for (const m of tournament.bracket) {
    if (!m.teamAId || !m.teamBId) continue;
    const played = m.scoreA > 0 || m.scoreB > 0 || m.winnerId !== null;
    if (!played) continue;

    const sA = stats.get(m.teamAId);
    const sB = stats.get(m.teamBId);
    if (sA) {
      sA.matches += 1;
      sA.roundsWon += m.scoreA;
      sA.roundDiff += m.scoreA - m.scoreB;
      if (m.winnerId === m.teamAId) sA.wins += 1;
    }
    if (sB) {
      sB.matches += 1;
      sB.roundsWon += m.scoreB;
      sB.roundDiff += m.scoreB - m.scoreA;
      if (m.winnerId === m.teamBId) sB.wins += 1;
    }
  }

  const rows: TeamStanding[] = tournament.teams.map((team) => {
    const st = stats.get(team.id) ?? {
      wins: 0,
      matches: 0,
      roundDiff: 0,
      roundsWon: 0,
    };
    const pts = st.wins * 3 + Math.max(0, st.roundDiff);
    return {
      rank: 0,
      rankDelta: null,
      team,
      matchesPlayed: st.matches,
      booyahs: st.wins,
      totalKills: st.roundsWon,
      placementPts: st.wins * 3,
      killPts: Math.max(0, st.roundDiff),
      booyahBonusPts: 0,
      firstBloodPts: 0,
      penaltyPts: 0,
      totalPts: pts,
      bestRank: st.wins > 0 ? 1 : null,
      latestRank: null,
      championRushEligible: false,
      championRushWinner: false,
      breakdowns: [],
    };
  });

  rows.sort(
    (a, b) =>
      b.booyahs - a.booyahs ||
      b.totalPts - a.totalPts ||
      b.totalKills - a.totalKills ||
      a.team.slot - b.team.slot
  );
  rows.forEach((r, idx) => {
    r.rank = idx + 1;
  });
  return rows;
}

/**
 * Applies non-destructive poster display overrides on top of live standings
 * and re-sorts according to FFWS tie-breaker order.
 */
export function computePosterRows(
  tournament: Tournament,
  standings: TeamStanding[]
): PosterStandingRow[] {
  const overrides = tournament.posterOverrides ?? {};
  const rows: PosterStandingRow[] = standings.map((s) => {
    const ov = overrides[s.team.id] ?? {};
    const place =
      ov.place ??
      s.placementPts + s.booyahBonusPts + (s.firstBloodPts ?? 0) + s.penaltyPts;
    const kills = ov.kills ?? s.killPts;
    const hasOverride =
      ov.name !== undefined ||
      ov.matches !== undefined ||
      ov.booyah !== undefined ||
      ov.place !== undefined ||
      ov.kills !== undefined ||
      ov.total !== undefined;

    return {
      rank: s.rank,
      team: s.team,
      displayName: ov.name ?? s.team.name,
      matches: ov.matches ?? s.matchesPlayed,
      booyah: ov.booyah ?? s.booyahs,
      place,
      kills,
      total: ov.total ?? place + kills,
      hasOverride,
      championRushEligible: s.championRushEligible,
      championRushWinner: s.championRushWinner,
    };
  });

  rows.sort(
    (a, b) =>
      (a.championRushWinner !== b.championRushWinner
        ? a.championRushWinner
          ? -1
          : 1
        : 0) ||
      b.total - a.total ||
      b.booyah - a.booyah ||
      b.kills - a.kills ||
      a.team.slot - b.team.slot
  );

  rows.forEach((r, idx) => {
    r.rank = idx + 1;
  });
  return rows;
}

export function calculateMvpLeaderboard(
  tournament: Tournament,
  groupId?: string
): PlayerMvpStanding[] {
  const { teams, matches } = getScopedTeamsAndMatches(tournament, groupId);
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const activeMatches = matches.filter(isMatchActive);

  type Acc = {
    playerName: string;
    team: Team;
    matchesPlayed: number;
    totalKills: number;
    bestMatchKills: number;
    booyahs: number;
    csMvps: number;
  };
  const playersMap = new Map<string, Acc>();

  const ensureAcc = (team: Team, playerName: string): Acc => {
    const key = `${team.id}::${playerName.trim().toLowerCase()}`;
    const existing = playersMap.get(key);
    if (existing) return existing;
    const created: Acc = {
      playerName: playerName.trim(),
      team,
      matchesPlayed: 0,
      totalKills: 0,
      bestMatchKills: 0,
      booyahs: 0,
      csMvps: 0,
    };
    playersMap.set(key, created);
    return created;
  };

  for (const team of teams) {
    for (const p of team.players || []) {
      if (p.trim()) ensureAcc(team, p);
    }
  }

  const teamTotalKillsMap = new Map<string, number>();

  for (const match of activeMatches) {
    for (const [teamId, entry] of Object.entries(match.entries)) {
      const team = teamMap.get(teamId);
      if (!team) continue;
      const pk = entry.playerKills ?? {};
      const pkEntries = Object.entries(pk).filter(([, k]) => k > 0);
      const pkSum = pkEntries.reduce((sum, [, k]) => sum + k, 0);
      const entryTeamKills = Math.max(entry.kills || 0, pkSum);
      teamTotalKillsMap.set(
        teamId,
        (teamTotalKillsMap.get(teamId) ?? 0) + entryTeamKills
      );
      const isBooyah = entry.rank === 1;

      if (pkEntries.length > 0) {
        for (const [pName, k] of pkEntries) {
          const acc = ensureAcc(team, pName);
          acc.matchesPlayed += 1;
          acc.totalKills += k;
          if (k > acc.bestMatchKills) acc.bestMatchKills = k;
          if (isBooyah) acc.booyahs += 1;
        }
      } else if (entry.kills > 0 && team.players?.[0]) {
        const acc = ensureAcc(team, team.players[0]);
        acc.matchesPlayed += 1;
        acc.totalKills += entry.kills;
        if (entry.kills > acc.bestMatchKills) acc.bestMatchKills = entry.kills;
        if (isBooyah) acc.booyahs += 1;
      }
    }
  }

  for (const bm of tournament.bracket) {
    if (bm.mvpPlayer && bm.mvpPlayer.trim()) {
      const winnerTeam =
        (bm.winnerId ? teamMap.get(bm.winnerId) : undefined) ??
        (bm.teamAId ? teamMap.get(bm.teamAId) : undefined) ??
        teams[0];
      if (winnerTeam) {
        const acc = ensureAcc(winnerTeam, bm.mvpPlayer.trim());
        acc.csMvps += 1;
        acc.matchesPlayed += 1;
      }
    }
  }

  const resolvePlayerRole = (
    team: Team,
    playerName: string
  ): PlayerEsportsRole | undefined => {
    const roles = team.playerRoles;
    if (!roles) return undefined;
    if (roles[playerName]) return roles[playerName];
    const targetLower = playerName.trim().toLowerCase();
    for (const [key, val] of Object.entries(roles)) {
      if (key.trim().toLowerCase() === targetLower && val) {
        return val;
      }
    }
    return undefined;
  };

  const list: PlayerMvpStanding[] = Array.from(playersMap.values())
    .filter((p) => p.totalKills > 0 || p.csMvps > 0 || p.matchesPlayed > 0)
    .map((p) => {
      const avgKills =
        p.matchesPlayed > 0
          ? Number((p.totalKills / p.matchesPlayed).toFixed(2))
          : 0;
      const teamKills = teamTotalKillsMap.get(p.team.id) ?? 0;
      const teamKillSharePct =
        teamKills > 0
          ? Number(Math.min(100, (p.totalKills / teamKills) * 100).toFixed(1))
          : 0;
      const mvpScore =
        p.totalKills * 10 + p.booyahs * 5 + p.csMvps * 25 + p.bestMatchKills * 2;
      return {
        rank: 0,
        playerName: p.playerName,
        team: p.team,
        role: resolvePlayerRole(p.team, p.playerName),
        matchesPlayed: p.matchesPlayed,
        totalKills: p.totalKills,
        avgKills,
        teamKillSharePct,
        bestMatchKills: p.bestMatchKills,
        booyahs: p.booyahs,
        csMvps: p.csMvps,
        mvpScore,
      };
    });

  list.sort(
    (a, b) =>
      b.totalKills - a.totalKills ||
      b.mvpScore - a.mvpScore ||
      b.bestMatchKills - a.bestMatchKills ||
      a.team.slot - b.team.slot
  );

  list.forEach((p, idx) => {
    p.rank = idx + 1;
  });

  return list;
}

export function propagateBracketWinners(bracket: BracketMatch[]): BracketMatch[] {
  const next = bracket.map((m) => ({ ...m }));
  const findMatch = (roundIndex: number, matchIndex: number) =>
    next.find((m) => m.roundIndex === roundIndex && m.matchIndex === matchIndex);

  for (const m of next) {
    const needed = m.bestOf === 5 ? 3 : 2;
    if (m.scoreA >= needed && m.scoreA > m.scoreB && m.teamAId) {
      m.winnerId = m.teamAId;
    } else if (m.scoreB >= needed && m.scoreB > m.scoreA && m.teamBId) {
      m.winnerId = m.teamBId;
    } else if (m.winnerId && m.winnerId !== m.teamAId && m.winnerId !== m.teamBId) {
      m.winnerId = null;
    }
  }

  // Propagate QF -> SF
  for (let i = 0; i < 4; i++) {
    const qf = findMatch(0, i);
    const sf = findMatch(1, Math.floor(i / 2));
    if (qf && sf) {
      if (i % 2 === 0) sf.teamAId = qf.winnerId;
      else sf.teamBId = qf.winnerId;
    }
  }

  // Propagate SF -> GF
  for (let i = 0; i < 2; i++) {
    const sf = findMatch(1, i);
    const gf = findMatch(2, 0);
    if (sf && gf) {
      if (i === 0) gf.teamAId = sf.winnerId;
      else gf.teamBId = sf.winnerId;
    }
  }

  return next;
}

export function validateMatch(
  match: MatchRecord,
  teams: Team[]
): MatchValidation {
  const rankCounts = new Map<number, number>();
  let enteredCount = 0;
  let hasBooyah = false;
  let totalKills = 0;

  for (const team of teams) {
    const entry = match.entries[team.id];
    if (!entry) continue;
    totalKills += Math.max(0, entry.kills || 0);
    if (entry.rank !== null) {
      enteredCount += 1;
      if (entry.rank === 1) hasBooyah = true;
      rankCounts.set(entry.rank, (rankCounts.get(entry.rank) ?? 0) + 1);
    }
  }

  const duplicateRanks = Array.from(rankCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([rank]) => rank)
    .sort((a, b) => a - b);

  const missingRanks: number[] = [];
  for (let r = 1; r <= teams.length; r++) {
    if (!rankCounts.has(r)) {
      missingRanks.push(r);
    }
  }

  return {
    enteredCount,
    totalTeams: teams.length,
    duplicateRanks,
    missingRanks,
    hasBooyah,
    totalKills,
  };
}

export function formatStandingsText(
  tournament: Tournament,
  standings: TeamStanding[]
): string {
  const scoped = getScopedTeamsAndMatches(tournament);
  const activeMatches = scoped.matches.filter(isMatchActive).length;
  const rushTarget = scoped.group?.championRushTarget ?? 0;
  const rowsToFormat = computePosterRows(tournament, standings);
  const header = [
    `*${(tournament.poster.title || tournament.name).toUpperCase()}*`,
    `${scoped.group?.name || tournament.stage} · ${activeMatches} ${activeMatches === 1 ? 'Match' : 'Matches'}${rushTarget > 0 ? ` · Champion Rush ${rushTarget} pts` : ''}`,
    '',
    '`RK | TEAM            |  M |  W | PP | KP | PTS`',
    '`---+-----------------+----+----+----+----+----`',
  ];

  const rows = rowsToFormat.map((s) => {
    const rk = String(s.rank).padStart(2, ' ');
    const rushFlag = s.championRushWinner
      ? '*'
      : s.championRushEligible
        ? '+'
        : '';
    const name = `${s.team.tag ? `[${s.team.tag}] ` : ''}${s.displayName}${rushFlag}`
      .slice(0, 15)
      .padEnd(15, ' ');
    const m = String(s.matches).padStart(2, ' ');
    const w = String(s.booyah).padStart(2, ' ');
    const pp = String(s.place).padStart(2, ' ');
    const kp = String(s.kills).padStart(2, ' ');
    const pts = String(s.total).padStart(3, ' ');
    return `\`${rk} | ${name} | ${m} | ${w} | ${pp} | ${kp} | ${pts}\``;
  });

  if (rushTarget > 0) {
    rows.push('', '_* = Champion Rush Winner · + = Match Point Eligible_');
  }

  return [...header, ...rows].join('\n');
}

export function formatMvpText(
  tournament: Tournament,
  mvpRows: PlayerMvpStanding[]
): string {
  const top = mvpRows.slice(0, 12);
  const header = [
    `*${tournament.name.toUpperCase()} — TOP FRAGGERS & MVP*`,
    `${tournament.stage}`,
    '',
    '`RK | PLAYER        | TEAM | KILLS | AVG  `',
    '`---+---------------+------+-------+------`',
  ];

  const rows = top.map((p) => {
    const rk = String(p.rank).padStart(2, ' ');
    const name = p.playerName.slice(0, 13).padEnd(13, ' ');
    const tag = (p.team.tag || `S${p.team.slot}`).slice(0, 4).padEnd(4, ' ');
    const kills = String(p.totalKills).padStart(5, ' ');
    const avg = p.avgKills.toFixed(1).padStart(4, ' ');
    return `\`${rk} | ${name} | ${tag} | ${kills} | ${avg}\``;
  });

  return [...header, ...rows].join('\n');
}

export function formatBracketText(tournament: Tournament): string {
  const teamMap = new Map(tournament.teams.map((t) => [t.id, t]));
  const rounds = [
    { index: 0, label: 'QUARTERFINALS' },
    { index: 1, label: 'SEMIFINALS' },
    { index: 2, label: 'GRAND FINAL' },
  ];

  const lines: string[] = [
    `*${tournament.name.toUpperCase()} — CLASH SQUAD 4v4 BRACKET*`,
    tournament.stage,
    '',
  ];

  for (const r of rounds) {
    const matches = tournament.bracket
      .filter((m) => m.roundIndex === r.index)
      .sort((a, b) => a.matchIndex - b.matchIndex);
    if (matches.length === 0) continue;
    lines.push(`*${r.label}*`);
    for (const m of matches) {
      const tA = m.teamAId ? teamMap.get(m.teamAId) : undefined;
      const tB = m.teamBId ? teamMap.get(m.teamBId) : undefined;
      const nA = tA ? `${tA.tag || tA.name}` : 'TBD';
      const nB = tB ? `${tB.tag || tB.name}` : 'TBD';
      const winner = m.winnerId ? teamMap.get(m.winnerId) : undefined;
      const mvp = m.mvpPlayer ? ` · MVP: ${m.mvpPlayer}` : '';
      lines.push(
        `\`${nA} ${m.scoreA} - ${m.scoreB} ${nB}\` (${m.map}, BO${m.bestOf})${winner ? ` → *${winner.name}*` : ''}${mvp}`
      );
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}

export function exportStandingsCsv(
  tournament: Tournament,
  standings: TeamStanding[]
): void {
  const escapeCsv = (val: string | number): string => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = computePosterRows(tournament, standings);
  const headers = [
    'Rank',
    'Slot',
    'Tag',
    'Team Name',
    'Matches',
    'Booyahs',
    'Place Pts',
    'Kill Pts',
    'Total Pts',
  ];

  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((s) =>
      [
        s.rank,
        s.team.slot,
        s.team.tag,
        s.displayName,
        s.matches,
        s.booyah,
        s.place,
        s.kills,
        s.total,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const filename = `${tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-standings.csv`;
  downloadBlob(blob, filename);
}
