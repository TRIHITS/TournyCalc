import {
  BracketMatch,
  MatchRecord,
  MultiGroupConditionMode,
  ScoringPresetId,
  ScoringRules,
  StageGroup,
  Team,
  Tournament,
  TournamentFormat,
} from '../types/tournament';
import { PRESET_EMBLEMS } from './trihitsAssets';
import { DAG_LOGO_SENTINEL } from '../utils/imageUtils';

export const FREE_FIRE_MAPS = [
  'Bermuda',
  'Purgatory',
  'Kalahari',
  'Alpine',
  'NeXTerra',
  'Bermuda Remastered',
] as const;

export const CLASH_SQUAD_MAPS = [
  'Bermuda (CS)',
  'Kalahari (CS)',
  'Purgatory (CS)',
  'Alpine (CS)',
  'NeXTerra (CS)',
] as const;

export const FORMAT_META: Record<
  TournamentFormat,
  {
    label: string;
    shortLabel: string;
    description: string;
    defaultTeamCount: number;
    slotCountLabel: string;
    teamFormatLabel: string;
    structureLabel: string;
  }
> = {
  br_squads: {
    label: 'BR Squads (12 Teams)',
    shortLabel: 'BR Squads',
    description: 'Standard 12-squad Battle Royale lobby with FFWS placement & kills',
    defaultTeamCount: 12,
    slotCountLabel: '12 Squad Slots',
    teamFormatLabel: '4-Player Squad + 1 Sub',
    structureLabel: 'Single Lobby · FFWS Points',
  },
  multi_group: {
    label: 'Multi-Group (3-Group / 4-Group Cross)',
    shortLabel: 'Multi-Group',
    description:
      'Groups A–D (6–12 teams each): 3-Group Rotation (AB, BC, CA) or 4-Group Cross (AB, BC, CD, DA)',
    defaultTeamCount: 18,
    slotCountLabel: '6–12 Teams / Group (A–D)',
    teamFormatLabel: 'AB · BC · CA or AB · BC · CD · DA',
    structureLabel: 'Combined Lobbies -> Grand Finals',
  },
  clash_squad: {
    label: 'Clash Squad 4v4 (2 Squads)',
    shortLabel: 'CS 4v4 (2 Squads)',
    description:
      'Head-to-head 4v4 match between 2 squads with Best-of-3 / Best-of-5 scoring & MVP',
    defaultTeamCount: 2,
    slotCountLabel: '2 Squads (4v4 Duel)',
    teamFormatLabel: '2 Squads · 4v4 Faceoff',
    structureLabel: 'Head-to-Head Bo3 / Bo5 Series',
  },
  solo_duo: {
    label: 'Solo (48) & Duo (24) Lobbies',
    shortLabel: 'Solo / Duo',
    description:
      'Choose either 48 Solos (1 player/slot) or 24 Duos (2 players/slot) custom lobby',
    defaultTeamCount: 48,
    slotCountLabel: '48 Solos or 24 Duos',
    teamFormatLabel: '1 Player (Solo) / 2 Players (Duo)',
    structureLabel: 'Choose 48 Solos or 24 Duos Lobby',
  },
};

export const SCORING_PRESETS: Record<
  Exclude<ScoringPresetId, 'custom'>,
  { name: string; summary: string; rules: Omit<ScoringRules, 'qualificationCutoff'> }
> = {
  ffws: {
    name: 'FFWS Official',
    summary: '12-9-8-7-6-5-4-3-2-1-0-0 · 1 pt/kill',
    rules: {
      presetId: 'ffws',
      killPoints: 1,
      booyahBonus: 0,
      placementPoints: {
        1: 12,
        2: 9,
        3: 8,
        4: 7,
        5: 6,
        6: 5,
        7: 4,
        8: 3,
        9: 2,
        10: 1,
        11: 0,
        12: 0,
      },
    },
  },
  classic15: {
    name: 'Classic BR (15-Pt)',
    summary: '15-12-10-8-6-4-2-1-0-0-0-0 · 1 pt/kill',
    rules: {
      presetId: 'classic15',
      killPoints: 1,
      booyahBonus: 0,
      placementPoints: {
        1: 15,
        2: 12,
        3: 10,
        4: 8,
        5: 6,
        6: 4,
        7: 2,
        8: 1,
        9: 0,
        10: 0,
        11: 0,
        12: 0,
      },
    },
  },
  highkill: {
    name: 'High-Aggression Scrim',
    summary: 'FFWS placement · 2 pts/kill · +2 Booyah bonus',
    rules: {
      presetId: 'highkill',
      killPoints: 2,
      booyahBonus: 2,
      placementPoints: {
        1: 12,
        2: 9,
        3: 8,
        4: 7,
        5: 6,
        6: 5,
        7: 4,
        8: 3,
        9: 2,
        10: 1,
        11: 0,
        12: 0,
      },
    },
  },
};

export function createDefaultTeams(
  count = 12,
  format: TournamentFormat = 'br_squads',
  soloDuoVariant?: 'solo_48' | 'duo_24'
): Team[] {
  const isDuo =
    format === 'solo_duo' &&
    (soloDuoVariant === 'duo_24' || (soloDuoVariant === undefined && count === 24));
  return Array.from({ length: count }, (_, idx) => {
    const slot = idx + 1;
    const emblem = PRESET_EMBLEMS[idx % PRESET_EMBLEMS.length].dataUrl;
    const isSoloDuo = format === 'solo_duo';
    return {
      id: `team-${slot}-${Math.random().toString(36).slice(2, 6)}`,
      slot,
      name: isSoloDuo
        ? isDuo
          ? `Duo ${slot}`
          : `Player ${slot}`
        : `Squad ${slot}`,
      tag: isSoloDuo
        ? isDuo
          ? `D${String(slot).padStart(2, '0')}`
          : `P${String(slot).padStart(2, '0')}`
        : `SQ${String(slot).padStart(2, '0')}`,
      igl: '',
      logoDataUrl: emblem,
      players: isSoloDuo
        ? isDuo
          ? [`Duo ${slot} P1`, `Duo ${slot} P2`]
          : [`Player ${slot}`]
        : [`P${slot} Alpha`, `P${slot} Rush`, `P${slot} Sniper`, `P${slot} Sup`],
    };
  });
}

export function clampGroupTeamLimit(limit: number | undefined): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) return 6;
  return Math.max(6, Math.min(12, Math.round(limit)));
}

export function clampLobbyCap(cap: number | undefined): number {
  if (typeof cap !== 'number' || !Number.isFinite(cap)) return 12;
  return Math.max(12, Math.min(24, Math.round(cap)));
}

export function getMultiGroupConditionMode(
  groups: StageGroup[]
): MultiGroupConditionMode {
  const flagged = groups.find((g) => g.conditionMode)?.conditionMode;
  if (flagged === '3-group' || flagged === '4-group') return flagged;
  return groups.some((g) => g.id === 'group-d') ? '4-group' : '3-group';
}

export function getMultiGroupTeamLimit(groups: StageGroup[]): number {
  const raw = groups.find((g) => typeof g.teamLimit === 'number')?.teamLimit;
  return clampGroupTeamLimit(raw);
}

export function getMultiGroupLobbyCap(groups: StageGroup[]): number {
  const raw = groups.find((g) => typeof g.lobbyCap === 'number')?.lobbyCap;
  return clampLobbyCap(raw);
}

function combineGroupTeamsForLobby(
  teamsById: Map<string, Team>,
  idsFirst: string[],
  idsSecond: string[],
  lobbyCap: number
): Team[] {
  const combinedIds: string[] = [];
  const seen = new Set<string>();
  for (const id of [...idsFirst, ...idsSecond]) {
    if (!seen.has(id) && teamsById.has(id)) {
      seen.add(id);
      combinedIds.push(id);
    }
  }
  return combinedIds
    .slice(0, clampLobbyCap(lobbyCap))
    .map((id) => teamsById.get(id)!)
    .filter(Boolean);
}

export function buildMultiGroupSchedule(
  inputTeams: Team[],
  options: {
    conditionMode?: MultiGroupConditionMode;
    teamLimit?: number;
    lobbyCap?: number;
    existingGroups?: StageGroup[];
    existingMatches?: MatchRecord[];
    preserveAssignments?: boolean;
    autoExpandTeams?: boolean;
    seedingMode?: 'sequential' | 'snake';
    orderedTeamIds?: string[];
  } = {}
): {
  teams: Team[];
  groups: StageGroup[];
  matches: MatchRecord[];
  activeGroupId: string;
} {
  const conditionMode: MultiGroupConditionMode =
    options.conditionMode ?? '3-group';
  const defaultLimit = clampGroupTeamLimit(options.teamLimit);
  const lobbyCap = clampLobbyCap(options.lobbyCap);
  const activeCount = conditionMode === '4-group' ? 4 : 3;

  let teams = [...inputTeams].sort((a, b) => a.slot - b.slot);
  const minRequired = activeCount * defaultLimit;

  if (options.autoExpandTeams && teams.length < minRequired) {
    const needed = minRequired - teams.length;
    const extras = createDefaultTeams(needed, 'multi_group').map((t, idx) => {
      const slot = teams.length + idx + 1;
      return {
        ...t,
        slot,
        name: `Squad ${slot}`,
        tag: `SQ${String(slot).padStart(2, '0')}`,
        players: [
          `P${slot} Alpha`,
          `P${slot} Rush`,
          `P${slot} Sniper`,
          `P${slot} Sup`,
        ],
      };
    });
    teams = [...teams, ...extras];
  }

  const validTeamIds = new Set(teams.map((t) => t.id));
  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const existingById = new Map(
    (options.existingGroups ?? []).map((g) => [g.id, g])
  );

  const getGroupLimit = (id: string) =>
    clampGroupTeamLimit(existingById.get(id)?.teamLimit ?? defaultLimit);

  const limA = options.teamLimit !== undefined ? defaultLimit : getGroupLimit('group-a');
  const limB = options.teamLimit !== undefined ? defaultLimit : getGroupLimit('group-b');
  const limC = options.teamLimit !== undefined ? defaultLimit : getGroupLimit('group-c');
  const limD = options.teamLimit !== undefined ? defaultLimit : getGroupLimit('group-d');

  let idsA: string[] = [];
  let idsB: string[] = [];
  let idsC: string[] = [];
  let idsD: string[] = [];

  if (options.preserveAssignments && options.existingGroups?.length) {
    idsA = (existingById.get('group-a')?.teamIds ?? [])
      .filter((id) => validTeamIds.has(id))
      .slice(0, limA);
    idsB = (existingById.get('group-b')?.teamIds ?? [])
      .filter((id) => validTeamIds.has(id))
      .slice(0, limB);
    idsC = (existingById.get('group-c')?.teamIds ?? [])
      .filter((id) => validTeamIds.has(id))
      .slice(0, limC);
    idsD = (existingById.get('group-d')?.teamIds ?? [])
      .filter((id) => validTeamIds.has(id))
      .slice(0, limD);
  } else if (options.seedingMode === 'snake') {
    const orderIdx = new Map<string, number>();
    (options.orderedTeamIds ?? []).forEach((id, idx) => {
      if (!orderIdx.has(id)) orderIdx.set(id, idx);
    });
    const seededTeams = [...teams].sort((a, b) => {
      const ia = orderIdx.get(a.id);
      const ib = orderIdx.get(b.id);
      if (ia !== undefined && ib !== undefined) return ia - ib;
      if (ia !== undefined) return -1;
      if (ib !== undefined) return 1;
      return a.slot - b.slot;
    });

    const buckets: string[][] = [[], [], [], []];
    const limits = [limA, limB, limC, conditionMode === '4-group' ? limD : 0];
    let teamIdx = 0;
    let round = 0;
    while (teamIdx < seededTeams.length) {
      let placedInRound = false;
      const order =
        round % 2 === 0
          ? Array.from({ length: activeCount }, (_, i) => i)
          : Array.from({ length: activeCount }, (_, i) => activeCount - 1 - i);
      for (const gIdx of order) {
        if (teamIdx >= seededTeams.length) break;
        if (buckets[gIdx].length < limits[gIdx]) {
          buckets[gIdx].push(seededTeams[teamIdx].id);
          teamIdx += 1;
          placedInRound = true;
        }
      }
      if (!placedInRound) break;
      round += 1;
    }

    idsA = buckets[0];
    idsB = buckets[1];
    idsC = buckets[2];
    idsD =
      conditionMode === '4-group'
        ? buckets[3]
        : (existingById.get('group-d')?.teamIds ?? [])
            .filter((id) => validTeamIds.has(id))
            .slice(0, limD);
  } else {
    let cursor = 0;
    const take = (limit: number) => {
      const slice = teams.slice(cursor, cursor + limit).map((t) => t.id);
      cursor += slice.length;
      return slice;
    };
    idsA = take(limA);
    idsB = take(limB);
    idsC = take(limC);
    idsD =
      conditionMode === '4-group'
        ? take(limD)
        : (existingById.get('group-d')?.teamIds ?? [])
            .filter((id) => validTeamIds.has(id))
            .slice(0, limD);
  }

  const existingFinals = (options.existingGroups ?? []).find((g) => g.isFinals);
  const groups: StageGroup[] = [
    {
      id: 'group-a',
      name: 'Group A',
      teamIds: idsA,
      advanceCount: existingById.get('group-a')?.advanceCount ?? 4,
      isFinals: false,
      championRushTarget: existingById.get('group-a')?.championRushTarget,
      conditionMode,
      teamLimit: limA,
      lobbyCap,
    },
    {
      id: 'group-b',
      name: 'Group B',
      teamIds: idsB,
      advanceCount: existingById.get('group-b')?.advanceCount ?? 4,
      isFinals: false,
      championRushTarget: existingById.get('group-b')?.championRushTarget,
      teamLimit: limB,
    },
    {
      id: 'group-c',
      name: 'Group C',
      teamIds: idsC,
      advanceCount: existingById.get('group-c')?.advanceCount ?? 4,
      isFinals: false,
      championRushTarget: existingById.get('group-c')?.championRushTarget,
      teamLimit: limC,
    },
    {
      id: 'group-d',
      name: 'Group D',
      teamIds: idsD,
      advanceCount: existingById.get('group-d')?.advanceCount ?? 4,
      isFinals: false,
      championRushTarget: existingById.get('group-d')?.championRushTarget,
      teamLimit: limD,
    },
    {
      id: 'finals',
      name: existingFinals?.name || 'Grand Finals',
      teamIds: (existingFinals?.teamIds ?? []).filter((id) =>
        validTeamIds.has(id)
      ),
      advanceCount: existingFinals?.advanceCount ?? 1,
      isFinals: true,
      championRushTarget: existingFinals?.championRushTarget,
      conditionMode,
      lobbyCap,
    },
  ];

  const makeLobbyMatch = (
    number: number,
    groupId: string,
    label: string,
    defaultMap: string,
    lobbyTeams: Team[]
  ): MatchRecord => {
    const existing = (options.existingMatches ?? []).find(
      (m) => m.groupId === groupId && m.number === 1
    ) ?? (options.existingMatches ?? []).find((m) => m.groupId === groupId);

    const base = createEmptyMatch(
      number,
      lobbyTeams,
      existing?.map || defaultMap,
      groupId
    );
    const entries = { ...base.entries };
    if (existing) {
      for (const team of lobbyTeams) {
        if (existing.entries[team.id]) {
          entries[team.id] = existing.entries[team.id];
        }
      }
    }
    return {
      ...base,
      id: existing?.id ?? base.id,
      label,
      entries,
    };
  };

  const finalsMatches = (options.existingMatches ?? []).filter(
    (m) => m.groupId === 'finals'
  );

  const stageMatches: MatchRecord[] =
    conditionMode === '3-group'
      ? [
          makeLobbyMatch(
            1,
            'lobby-ab',
            'Match 1 (Group A + Group B)',
            'Bermuda',
            combineGroupTeamsForLobby(teamsById, idsA, idsB, lobbyCap)
          ),
          makeLobbyMatch(
            2,
            'lobby-bc',
            'Match 2 (Group B + Group C)',
            'Purgatory',
            combineGroupTeamsForLobby(teamsById, idsB, idsC, lobbyCap)
          ),
          makeLobbyMatch(
            3,
            'lobby-ca',
            'Match 3 (Group C + Group A)',
            'Kalahari',
            combineGroupTeamsForLobby(teamsById, idsC, idsA, lobbyCap)
          ),
        ]
      : [
          makeLobbyMatch(
            1,
            'lobby-ab',
            'Match 1 (Group A + Group B)',
            'Bermuda',
            combineGroupTeamsForLobby(teamsById, idsA, idsB, lobbyCap)
          ),
          makeLobbyMatch(
            2,
            'lobby-bc',
            'Match 2 (Group B + Group C)',
            'Purgatory',
            combineGroupTeamsForLobby(teamsById, idsB, idsC, lobbyCap)
          ),
          makeLobbyMatch(
            3,
            'lobby-cd',
            'Match 3 (Group C + Group D)',
            'Kalahari',
            combineGroupTeamsForLobby(teamsById, idsC, idsD, lobbyCap)
          ),
          makeLobbyMatch(
            4,
            'lobby-da',
            'Match 4 (Group D + Group A)',
            'Alpine',
            combineGroupTeamsForLobby(teamsById, idsD, idsA, lobbyCap)
          ),
        ];

  return {
    teams,
    groups,
    matches: [...stageMatches, ...finalsMatches],
    activeGroupId: 'lobby-ab',
  };
}

export function createMultiGroupAbcSchedule(teams: Team[]): {
  groups: StageGroup[];
  matches: MatchRecord[];
  activeGroupId: string;
} {
  const built = buildMultiGroupSchedule(teams, {
    conditionMode: '3-group',
    teamLimit: 6,
    lobbyCap: 12,
  });
  return {
    groups: built.groups,
    matches: built.matches,
    activeGroupId: built.activeGroupId,
  };
}

export function createEmptyMatch(
  number: number,
  teams: Team[],
  map?: string,
  groupId = 'main'
): MatchRecord {
  const defaultMap =
    map ?? FREE_FIRE_MAPS[(number - 1) % FREE_FIRE_MAPS.length];
  const entries: MatchRecord['entries'] = {};
  for (const team of teams) {
    entries[team.id] = {
      teamId: team.id,
      rank: null,
      kills: 0,
      playerKills: {},
    };
  }
  return {
    id: `match-${groupId}-${number}-${Math.random().toString(36).slice(2, 6)}`,
    groupId,
    number,
    map: defaultMap,
    label: `Match ${number}`,
    entries,
  };
}

export function createDefaultBracket(teams: Team[]): BracketMatch[] {
  return [
    {
      id: 'cs-gf-1',
      roundIndex: 2,
      roundLabel: '4v4 Squad Faceoff',
      matchIndex: 0,
      teamAId: teams[0]?.id ?? null,
      teamBId: teams[1]?.id ?? null,
      scoreA: 0,
      scoreB: 0,
      bestOf: 3,
      map: 'Bermuda (CS)',
      mvpPlayer: '',
      winnerId: null,
    },
  ];
}

export function createBlankTournament(
  name: string,
  stage = 'Group Stage',
  format: TournamentFormat = 'br_squads',
  ownerId = 'local',
  soloDuoVariant?: 'solo_48' | 'duo_24',
  multiGroupCondition: MultiGroupConditionMode = '3-group',
  multiGroupLimit = 6
): Tournament {
  const clampedLimit = clampGroupTeamLimit(multiGroupLimit);
  const count =
    format === 'solo_duo'
      ? soloDuoVariant === 'duo_24'
        ? 24
        : 48
      : format === 'multi_group'
        ? (multiGroupCondition === '4-group' ? 4 : 3) * clampedLimit
        : FORMAT_META[format].defaultTeamCount;
  let teams = createDefaultTeams(count, format, soloDuoVariant);
  const now = new Date().toISOString();

  let groups: StageGroup[] = [
    {
      id: 'main',
      name: stage.trim() || 'Main Lobby',
      teamIds: teams.map((t) => t.id),
      advanceCount: format === 'solo_duo' ? 8 : 6,
      isFinals: true,
    },
  ];
  let matches: MatchRecord[] = [createEmptyMatch(1, teams, 'Bermuda', 'main')];
  let activeGroupId = 'main';
  let bracket: BracketMatch[] = [];

  if (format === 'multi_group') {
    const built = buildMultiGroupSchedule(teams, {
      conditionMode: multiGroupCondition,
      teamLimit: clampedLimit,
      lobbyCap: clampedLimit > 6 ? clampedLimit * 2 : 12,
    });
    teams = built.teams;
    groups = built.groups;
    matches = built.matches;
    activeGroupId = built.activeGroupId;
  } else if (format === 'clash_squad') {
    groups = [
      {
        id: 'main',
        name: '4v4 Squad Faceoff',
        teamIds: teams.map((t) => t.id),
        advanceCount: 1,
        isFinals: true,
      },
    ];
    matches = [];
    bracket = createDefaultBracket(teams);
  }

  return {
    id: `tourn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ownerId,
    name: name.trim() || 'Untitled Scrim',
    stage: stage.trim() || 'Open Qualifier',
    format,
    activeGroupId,
    groups,
    teams,
    matches,
    bracket,
    rules: {
      ...SCORING_PRESETS.ffws.rules,
      placementPoints: { ...SCORING_PRESETS.ffws.rules.placementPoints },
      qualificationCutoff: format === 'clash_squad' ? 0 : 6,
    },
    poster: {
      title: (name.trim() || 'FREE FIRE SCRIMS').toUpperCase(),
      subtitle: 'OVERALL STANDINGS · WEEK 01 DAY 01',
      organizer: 'D.A.G ESPORTS',
      theme: 'inferno',
      customBgScrim: 42,
      posterLogoDataUrl: DAG_LOGO_SENTINEL,
      showBooyah: true,
      showBreakdown: true,
      showMatches: true,
      showCutoffLine: true,
      showLogos: true,
    },
    posterOverrides: {},
    registrationOpen: false,
    maxSlots: count,
    createdAt: now,
    updatedAt: now,
  };
}

export function createSampleTournament(ownerId = 'local'): Tournament {
  const sampleTeams: Team[] = [
    {
      id: 't1',
      slot: 1,
      name: 'Buriram United',
      tag: 'BRU',
      igl: 'Wassana',
      logoDataUrl: PRESET_EMBLEMS[0].dataUrl,
      players: ['Wassana', 'Moshi', 'Gethigh', 'Jao'],
    },
    {
      id: 't2',
      slot: 2,
      name: 'Team Falcons',
      tag: 'FLC',
      igl: 'Peter',
      logoDataUrl: PRESET_EMBLEMS[3].dataUrl,
      players: ['Peter', 'Cozmo', 'Onemay', 'Limit'],
    },
    {
      id: 't3',
      slot: 3,
      name: 'EVOS Divine',
      tag: 'EVOS',
      igl: 'Rasyah',
      logoDataUrl: PRESET_EMBLEMS[4].dataUrl,
      players: ['Rasyah', 'AbaaaX', 'Reyyy', 'Geday'],
    },
    {
      id: 't4',
      slot: 4,
      name: 'LOUD',
      tag: 'LOUD',
      igl: 'Cauan7',
      logoDataUrl: PRESET_EMBLEMS[1].dataUrl,
      players: ['Cauan7', 'Lost21', 'Draxx', 'Mexico'],
    },
    {
      id: 't5',
      slot: 5,
      name: 'RRQ Kazu',
      tag: 'RRQ',
      igl: 'Abaay',
      logoDataUrl: PRESET_EMBLEMS[2].dataUrl,
      players: ['Abaay', 'Dutzz', 'Maal', 'Razor'],
    },
    {
      id: 't6',
      slot: 6,
      name: 'Fluxo',
      tag: 'FX',
      igl: 'Bops',
      logoDataUrl: PRESET_EMBLEMS[0].dataUrl,
      players: ['Bops', 'Mt7', 'But', 'Giuh'],
    },
    {
      id: 't7',
      slot: 7,
      name: 'Attack All Around',
      tag: 'AAA',
      igl: 'Jaejae',
      logoDataUrl: PRESET_EMBLEMS[1].dataUrl,
      players: ['Jaejae', 'Poongod', 'Folkk', 'Keng'],
    },
    {
      id: 't8',
      slot: 8,
      name: 'Bigetron Delta',
      tag: 'BTR',
      igl: 'Kojaa',
      logoDataUrl: PRESET_EMBLEMS[4].dataUrl,
      players: ['Kojaa', 'Dhikz', 'Azriel', 'Rynn'],
    },
    {
      id: 't9',
      slot: 9,
      name: 'paiN Gaming',
      tag: 'PNG',
      igl: 'Noda',
      logoDataUrl: PRESET_EMBLEMS[2].dataUrl,
      players: ['Noda', 'Guaxa', 'Vitinn', 'Peter7'],
    },
    {
      id: 't10',
      slot: 10,
      name: 'All Gamers',
      tag: 'AG',
      igl: 'Dew',
      logoDataUrl: PRESET_EMBLEMS[3].dataUrl,
      players: ['Dew', 'Xp', 'Tae', 'Korn'],
    },
    {
      id: 't11',
      slot: 11,
      name: 'ONIC Olympus',
      tag: 'ONIC',
      igl: 'CrimeMKS',
      logoDataUrl: PRESET_EMBLEMS[0].dataUrl,
      players: ['CrimeMKS', 'Garee', 'Kibay', 'Zxia'],
    },
    {
      id: 't12',
      slot: 12,
      name: 'WAG',
      tag: 'WAG',
      igl: 'TheCruz',
      logoDataUrl: PRESET_EMBLEMS[1].dataUrl,
      players: ['TheCruz', 'Krillin', 'Nam', 'Hoang'],
    },
  ];

  const makeEntries = (
    rows: Array<[string, number, number, Record<string, number>?]>
  ): MatchRecord['entries'] => {
    const map: MatchRecord['entries'] = {};
    for (const [teamId, rank, kills, playerKills] of rows) {
      map[teamId] = {
        teamId,
        rank,
        kills,
        playerKills: playerKills ?? {},
      };
    }
    return map;
  };

  const matches: MatchRecord[] = [
    {
      id: 'm1',
      groupId: 'main',
      number: 1,
      map: 'Bermuda',
      label: 'Match 1',
      entries: makeEntries([
        ['t1', 1, 11, { Wassana: 3, Moshi: 4, Gethigh: 2, Jao: 2 }],
        ['t2', 3, 7, { Peter: 3, Cozmo: 2, Onemay: 1, Limit: 1 }],
        ['t3', 2, 9, { Rasyah: 4, AbaaaX: 3, Reyyy: 1, Geday: 1 }],
        ['t4', 5, 6, { Cauan7: 2, Lost21: 2, Draxx: 1, Mexico: 1 }],
        ['t5', 4, 8, { Abaay: 3, Dutzz: 3, Maal: 1, Razor: 1 }],
        ['t6', 7, 4, { Bops: 2, Mt7: 1, But: 1 }],
        ['t7', 6, 5, { Jaejae: 2, Poongod: 2, Folkk: 1 }],
        ['t8', 9, 3, { Kojaa: 2, Dhikz: 1 }],
        ['t9', 8, 4, { Noda: 2, Guaxa: 2 }],
        ['t10', 10, 2, { Dew: 1, Xp: 1 }],
        ['t11', 11, 1, { CrimeMKS: 1 }],
        ['t12', 12, 0],
      ]),
    },
    {
      id: 'm2',
      groupId: 'main',
      number: 2,
      map: 'Purgatory',
      label: 'Match 2',
      entries: makeEntries([
        ['t1', 4, 6, { Wassana: 2, Moshi: 2, Gethigh: 2 }],
        ['t2', 1, 13, { Peter: 4, Cozmo: 5, Onemay: 2, Limit: 2 }],
        ['t3', 5, 5, { Rasyah: 2, AbaaaX: 2, Reyyy: 1 }],
        ['t4', 2, 10, { Cauan7: 4, Lost21: 3, Draxx: 2, Mexico: 1 }],
        ['t5', 3, 7, { Abaay: 3, Dutzz: 2, Maal: 2 }],
        ['t6', 6, 6, { Bops: 3, Mt7: 2, Giuh: 1 }],
        ['t7', 8, 3, { Jaejae: 2, Keng: 1 }],
        ['t8', 7, 4, { Kojaa: 2, Azriel: 2 }],
        ['t9', 11, 2, { Noda: 1, Vitinn: 1 }],
        ['t10', 9, 3, { Dew: 2, Tae: 1 }],
        ['t11', 10, 2, { CrimeMKS: 1, Kibay: 1 }],
        ['t12', 12, 1, { TheCruz: 1 }],
      ]),
    },
    {
      id: 'm3',
      groupId: 'main',
      number: 3,
      map: 'Kalahari',
      label: 'Match 3',
      entries: makeEntries([
        ['t1', 2, 8, { Wassana: 3, Moshi: 3, Jao: 2 }],
        ['t2', 4, 7, { Peter: 2, Cozmo: 3, Onemay: 2 }],
        ['t3', 1, 12, { Rasyah: 5, AbaaaX: 4, Reyyy: 2, Geday: 1 }],
        ['t4', 3, 9, { Cauan7: 3, Lost21: 3, Draxx: 2, Mexico: 1 }],
        ['t5', 6, 5, { Abaay: 2, Dutzz: 2, Razor: 1 }],
        ['t6', 5, 7, { Bops: 3, Mt7: 2, But: 2 }],
        ['t7', 9, 4, { Jaejae: 2, Poongod: 2 }],
        ['t8', 10, 2, { Kojaa: 1, Rynn: 1 }],
        ['t9', 7, 5, { Noda: 2, Guaxa: 2, Peter7: 1 }],
        ['t10', 8, 4, { Dew: 2, Korn: 2 }],
        ['t11', 12, 1, { Garee: 1 }],
        ['t12', 11, 2, { TheCruz: 1, Krillin: 1 }],
      ]),
    },
    createEmptyMatch(4, sampleTeams, 'Alpine', 'main'),
  ];

  const now = new Date().toISOString();

  return {
    id: 'sample-ffws-finals',
    ownerId,
    name: 'Bermuda Masters — Day 1',
    stage: 'Grand Finals',
    format: 'br_squads',
    activeGroupId: 'main',
    groups: [
      {
        id: 'main',
        name: 'Grand Finals',
        teamIds: sampleTeams.map((t) => t.id),
        advanceCount: 6,
        isFinals: true,
      },
    ],
    teams: sampleTeams,
    matches,
    bracket: [],
    rules: {
      ...SCORING_PRESETS.ffws.rules,
      placementPoints: { ...SCORING_PRESETS.ffws.rules.placementPoints },
      qualificationCutoff: 6,
    },
    poster: {
      title: 'BERMUDA MASTERS DAY 1',
      subtitle: 'OVERALL STANDINGS · AFTER 3 MATCHES',
      organizer: 'D.A.G ESPORTS',
      theme: 'inferno',
      customBgScrim: 42,
      posterLogoDataUrl: DAG_LOGO_SENTINEL,
      showBooyah: true,
      showBreakdown: true,
      showMatches: true,
      showCutoffLine: true,
      showLogos: true,
    },
    posterOverrides: {},
    registrationOpen: false,
    maxSlots: sampleTeams.length,
    createdAt: now,
    updatedAt: now,
  };
}
