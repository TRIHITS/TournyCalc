import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createEmptyMatch } from '../data/presets';
import { PRESET_EMBLEMS } from '../data/trihitsAssets';
import {
  auth,
  claimDiscordSyncLink,
  db,
  ensureVerifiedUserParentDoc,
  handleFirestoreError,
  isFirebaseConfigured,
  isFirestoreOfflineError,
  OperationType,
} from '../firebase';
import {
  MatchEntry,
  MatchRecord,
  PosterOverride,
  StageGroup,
  Team,
  Tournament,
} from '../types/tournament';
import {
  ParsedTeamEntry,
  parseTeamEntries,
  parseTeamEntriesWithStats,
} from './teamParser';

export { parseTeamEntries, parseTeamEntriesWithStats };
export type { ParsedTeamEntry };

/**
 * Single configurable backend endpoint constant for Discord Bot Verification & Live Sync.
 * Leave empty ("") while configuring locally; set to your deployed backend URL (e.g. "https://api.example.com") later.
 */
export const SYNC_API_BASE_URL = "";

export const DISCORD_GROUP_SIZE = 12;
export const SUBGROUP_PREFIX = 'subgroup-';

const DISCORD_SYNC_CACHE_KEY = 'dag_discord_slots_sync_v1';
const DISCORD_GROUP_SCORES_KEY = 'dag_discord_group_scores_v1';
const DISCORD_ACTIVE_GROUP_KEY = 'dag_discord_active_group_v1';
const DISCORD_LOCAL_REGS_KEY = 'dag_discord_local_regs_v1';
const DISCORD_PRIVATE_CONFIG_KEY = 'dag_discord_private_config_v1';
const DISCORD_VERIFIED_TEAMS_KEY = 'dag_discord_verified_teams_v1';

export interface DiscordSlotTeam {
  docId: string;
  globalIndex: number;
  slotInGroup: number;
  name: string;
  tag: string;
  igl: string;
  players: string[];
  logoDataUrl?: string;
  timestampIso: string;
}

export interface DiscordSlotGroup {
  key: string;
  label: string;
  groupIndex: number;
  teams: DiscordSlotTeam[];
}

export interface DiscordSyncSnapshot {
  syncedAt: string;
  totalCount: number;
  sourcePath?: string;
  groups: DiscordSlotGroup[];
}

export interface DiscordSavedGroupScores {
  matches: MatchRecord[];
  posterOverrides: Record<string, PosterOverride>;
  updatedAt: string;
}

export interface LocalDiscordRegistrationRecord {
  id: string;
  teamName: string;
  rawMessage: string;
  igl?: string;
  timestamp: string;
}

/**
 * Case-insensitive parser for `'TEAM NAME'` lines in Discord registration messages.
 * Handles: `TEAM NAME - XYZ`, `team name: XYZ`, `**Team Name:** XYZ`, `Team Name XYZ`, etc.
 */
export function extractTeamNameCaseInsensitive(text: string): string | null {
  if (!text || typeof text !== 'string') return null;
  const normalized = text.replace(/\r\n/g, '\n');
  const match = normalized.match(
    /(?:^|\n)\s*(?:(?:slot|team|#)\s*\d+\s*[:).\-–—]*\s*|[-*•>\d.)]+\s*)?(?:\*\*|__|\*)?\s*team\s*name\s*(?:\*\*|__|\*)?\s*(?:[:=\-–—>|]+|\s+)\s*([^\n]+)/i
  );
  if (!match || !match[1]) return null;

  const cleaned = match[1]
    .replace(/^\s*[:=\-–—>|]+\s*/, '')
    .replace(/(?:\*\*|__|`|~~|\*)/g, '')
    .split(/\s+\|\s+/)[0]
    .trim()
    .slice(0, 80);

  return cleaned.length > 0 ? cleaned : null;
}

export function getDiscordGroupLabel(index: number): string {
  let n = Math.max(0, Math.floor(index));
  let letters = '';
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return `Group ${letters}`;
}

export function getDiscordGroupKey(index: number): string {
  return `discord-group-${index + 1}`;
}

export function getSubGroupId(index: number): string {
  return `${SUBGROUP_PREFIX}${index + 1}`;
}

export function hasSubGroups(tournament: Tournament): boolean {
  return (
    tournament.format !== 'multi_group' &&
    tournament.format !== 'clash_squad' &&
    tournament.groups.some((g) => g.id.startsWith(SUBGROUP_PREFIX))
  );
}

export function getSubGroups(tournament: Tournament): StageGroup[] {
  return tournament.groups.filter((g) => g.id.startsWith(SUBGROUP_PREFIX));
}

function pickString(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function toTimestampIso(raw: unknown): string {
  if (raw instanceof Timestamp) {
    return raw.toDate().toISOString();
  }
  if (
    raw &&
    typeof raw === 'object' &&
    'toDate' in raw &&
    typeof (raw as { toDate?: unknown }).toDate === 'function'
  ) {
    try {
      const d = (raw as { toDate: () => Date }).toDate();
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    } catch {
      // Fallback below
    }
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  if (typeof raw === 'string' && raw.trim()) {
    const d = new Date(raw.trim());
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

function extractTagAndName(
  rawName: string,
  explicitTag: string | undefined,
  fallbackIndex: number
): { name: string; tag: string } {
  const bracketMatch = rawName.match(/^\[([A-Za-z0-9_-]{2,6})\]\s*(.+)$/);
  const cleanName = (bracketMatch ? bracketMatch[2] : rawName)
    .trim()
    .slice(0, 80);
  const rawTag =
    explicitTag?.replace(/[^A-Za-z0-9]/g, '').toUpperCase() ||
    bracketMatch?.[1]?.replace(/[^A-Za-z0-9]/g, '').toUpperCase() ||
    cleanName
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase();

  const fallbackChars = cleanName
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4);

  const tag =
    (rawTag && rawTag.length >= 2 ? rawTag : fallbackChars).slice(0, 5) ||
    `S${String(fallbackIndex + 1).padStart(2, '0')}`;

  return {
    name: cleanName || `Squad ${fallbackIndex + 1}`,
    tag,
  };
}

function extractPlayers(data: Record<string, unknown>): string[] {
  const arrCandidate =
    Array.isArray(data.players)
      ? data.players
      : Array.isArray(data.roster)
        ? data.roster
        : Array.isArray(data.members)
          ? data.members
          : null;

  if (arrCandidate) {
    return arrCandidate
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean)
      .slice(0, 5);
  }

  const numbered: string[] = [];
  for (const key of [
    'player1',
    'player2',
    'player3',
    'player4',
    'player5',
    'sub',
    'p1',
    'p2',
    'p3',
    'p4',
  ]) {
    const val = pickString(data[key]);
    if (val) numbered.push(val);
  }
  return numbered.slice(0, 5);
}

export function splitRegistrationsIntoGroups(
  items: DiscordSlotTeam[],
  groupSize = DISCORD_GROUP_SIZE
): DiscordSlotGroup[] {
  if (items.length === 0) return [];
  const groups: DiscordSlotGroup[] = [];
  for (let start = 0, gIdx = 0; start < items.length; start += groupSize, gIdx += 1) {
    const slice = items.slice(start, start + groupSize).map((item, idx) => ({
      ...item,
      slotInGroup: idx + 1,
    }));
    groups.push({
      key: getDiscordGroupKey(gIdx),
      label: getDiscordGroupLabel(gIdx),
      groupIndex: gIdx,
      teams: slice,
    });
  }
  return groups;
}

function normalizeRegistrationDoc(
  docId: string,
  data: Record<string, unknown>,
  idx: number
): DiscordSlotTeam {
  const rawMessage =
    pickString(data.rawMessage) ??
    pickString(data.message) ??
    pickString(data.content);
  const parsedFromRaw = rawMessage
    ? extractTeamNameCaseInsensitive(rawMessage)
    : null;

  const directName =
    pickString(data.teamName) ??
    pickString(data.team_name) ??
    pickString(data.name) ??
    pickString(data.squadName) ??
    pickString(data.squad_name) ??
    pickString(data.team) ??
    pickString(data.title);

  // If a field itself contains "TEAM NAME - XYZ", extract just the name part
  const parsedDirect = directName
    ? extractTeamNameCaseInsensitive(directName) ?? directName
    : null;

  const rawName = parsedFromRaw ?? parsedDirect ?? `Squad ${idx + 1}`;
  const explicitTag =
    pickString(data.tag) ??
    pickString(data.teamTag) ??
    pickString(data.team_tag);
  const { name, tag } = extractTagAndName(rawName, explicitTag, idx);

  const igl =
    pickString(data.igl) ??
    pickString(data.discordName) ??
    pickString(data.discordUsername) ??
    pickString(data.discord) ??
    pickString(data.captain) ??
    '';

  const logoCandidate = pickString(data.logoDataUrl) ?? pickString(data.logo);
  const logoDataUrl =
    logoCandidate &&
    logoCandidate.startsWith('data:image/') &&
    logoCandidate.length <= 120000
      ? logoCandidate
      : undefined;

  return {
    docId,
    globalIndex: idx + 1,
    slotInGroup: (idx % DISCORD_GROUP_SIZE) + 1,
    name,
    tag,
    igl: igl.slice(0, 60),
    players: extractPlayers(data),
    logoDataUrl,
    timestampIso: toTimestampIso(data.timestamp ?? data.createdAt),
  };
}

function getLocalRegMap(): Record<string, LocalDiscordRegistrationRecord[]> {
  try {
    const raw = localStorage.getItem(DISCORD_LOCAL_REGS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LocalDiscordRegistrationRecord[]>;
  } catch {
    return {};
  }
}

export function loadLocalDiscordRegistrations(
  discordId: string,
  tournamentId: string
): LocalDiscordRegistrationRecord[] {
  const key = `${discordId}::${tournamentId}`;
  const map = getLocalRegMap();
  return Array.isArray(map[key]) ? map[key] : [];
}

export function addLocalDiscordRegistrationsFromText(
  discordId: string,
  tournamentId: string,
  rawText: string
): { added: LocalDiscordRegistrationRecord[]; total: number } {
  const key = `${discordId}::${tournamentId}`;
  const map = getLocalRegMap();
  const existing = Array.isArray(map[key]) ? map[key] : [];

  // Split by blank lines or evaluate line by line so multi-team pastes work seamlessly
  const blocks = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const candidates: LocalDiscordRegistrationRecord[] = [];
  const baseTime = Date.now() + existing.length * 1000;

  for (const block of blocks) {
    // Check if the block has multiple TEAM NAME lines inside it
    const lineMatches = block
      .split('\n')
      .map((line) => extractTeamNameCaseInsensitive(line))
      .filter((n): n is string => Boolean(n));

    if (lineMatches.length > 1) {
      lineMatches.forEach((teamName) => {
        candidates.push({
          id: `loc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          teamName,
          rawMessage: `TEAM NAME - ${teamName}`,
          timestamp: new Date(baseTime + candidates.length * 500).toISOString(),
        });
      });
    } else {
      const extracted = extractTeamNameCaseInsensitive(block);
      if (extracted) {
        candidates.push({
          id: `loc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          teamName: extracted,
          rawMessage: block,
          timestamp: new Date(baseTime + candidates.length * 500).toISOString(),
        });
      }
    }
  }

  const next = [...existing, ...candidates];
  map[key] = next;
  try {
    localStorage.setItem(DISCORD_LOCAL_REGS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
  return { added: candidates, total: next.length };
}

export function seedSampleDiscordRegistrations(
  discordId: string,
  tournamentId: string,
  count = 24
): LocalDiscordRegistrationRecord[] {
  const sampleNames = [
    'Team Falcons',
    'Shadow Ninjas',
    'Inferno Esports',
    'Apex Predators',
    'Valkyrie Zero',
    'Crimson Phoenix',
    'Hyperion X',
    'Nova Strikers',
    'Rogue Titans',
    'Ghost Reapers',
    'Solaris Syndicate',
    'Phantom Force',
    'Aegis Squad',
    'Obsidian Wolves',
    'Omega Rush',
    'Vortex Elite',
    'Celestial Five',
    'Delta Fury',
    'Xenon Raiders',
    'Krypton Gaming',
    'Storm Breakers',
    'Venom Vanguard',
    'Hydra Esports',
    'Eclipse Legends',
    'Zenith Kings',
    'Cobalt Rush',
    'Atlas Prime',
    'Blitz Legion',
    'Ragnarok X',
    'Frostbite Crew',
    'Ember Knights',
    'Pulse Hunters',
    'Titan Core',
    'Nexus Royals',
    'Strike Zone',
    'Vanguard Pro',
  ];
  const key = `${discordId}::${tournamentId}`;
  const map = getLocalRegMap();
  const now = Date.now();
  const next: LocalDiscordRegistrationRecord[] = Array.from(
    { length: count },
    (_, idx) => {
      const name = sampleNames[idx % sampleNames.length];
      const variant =
        idx % 3 === 0
          ? `TEAM NAME - ${name}`
          : idx % 3 === 1
            ? `team name: ${name}`
            : `Team Name - ${name}`;
      return {
        id: `sample_${idx + 1}`,
        teamName: name,
        rawMessage: variant,
        igl: `Captain_${idx + 1}`,
        timestamp: new Date(now + idx * 1000).toISOString(),
      };
    }
  );
  map[key] = next;
  try {
    localStorage.setItem(DISCORD_LOCAL_REGS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearLocalDiscordRegistrations(
  discordId: string,
  tournamentId: string
): void {
  const key = `${discordId}::${tournamentId}`;
  const map = getLocalRegMap();
  delete map[key];
  try {
    localStorage.setItem(DISCORD_LOCAL_REGS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchLiveDiscordRegistrations(options?: {
  discordId?: string;
  discordUsername?: string;
  tournamentId?: string;
  isGuest?: boolean;
}): Promise<DiscordSyncSnapshot> {
  const rawDiscordId = options?.discordId?.trim() || '';
  const rawTournamentId = options?.tournamentId?.trim() || '';
  const safeDiscordId = sanitizeSafeId(rawDiscordId);
  const safeTournamentId = sanitizeSafeId(rawTournamentId);

  // Read local test queue if any exist (match raw IDs first, then sanitized fallback)
  let localRecords: LocalDiscordRegistrationRecord[] = [];
  if (rawDiscordId && rawTournamentId) {
    localRecords = loadLocalDiscordRegistrations(rawDiscordId, rawTournamentId);
  }
  if (localRecords.length === 0 && safeDiscordId && safeTournamentId) {
    localRecords = loadLocalDiscordRegistrations(safeDiscordId, safeTournamentId);
  }

  if (!isFirebaseConfigured || !auth.currentUser) {
    // Offline or guest testing mode fallback using local parsed queue
    const localTeams: DiscordSlotTeam[] = localRecords.map((rec, idx) =>
      normalizeRegistrationDoc(
        rec.id,
        {
          teamName: rec.teamName,
          rawMessage: rec.rawMessage,
          igl: rec.igl,
          timestamp: rec.timestamp,
        },
        idx
      )
    );
    return {
      syncedAt: new Date().toISOString(),
      totalCount: localTeams.length,
      sourcePath: safeDiscordId && safeTournamentId
        ? `local://users/${safeDiscordId}/tournaments/${safeTournamentId}/registrations`
        : 'local://registrations',
      groups: splitRegistrationsIntoGroups(localTeams, DISCORD_GROUP_SIZE),
    };
  }

  // Primary Multi-Organizer Path: users/{discordId}/tournaments/{tournamentId}/registrations
  if (safeDiscordId && safeTournamentId) {
    const scopedPath = `users/${safeDiscordId}/tournaments/${safeTournamentId}/registrations`;
    try {
      await claimDiscordSyncLink({
        discordId: safeDiscordId,
        username: options?.discordUsername || 'Organizer',
        isGuest: options?.isGuest,
      });

      const scopedQuery = query(
        collection(db, 'users', safeDiscordId, 'tournaments', safeTournamentId, 'registrations'),
        orderBy('timestamp', 'asc'),
        limit(500)
      );
      const scopedSnapshot = await getDocs(scopedQuery);
      if (!scopedSnapshot.empty) {
        const teams = scopedSnapshot.docs.map((docSnap, idx) =>
          normalizeRegistrationDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>,
            idx
          )
        );
        return {
          syncedAt: new Date().toISOString(),
          totalCount: teams.length,
          sourcePath: scopedPath,
          groups: splitRegistrationsIntoGroups(teams, DISCORD_GROUP_SIZE),
        };
      }

      if (localRecords.length > 0) {
        const localTeams = localRecords.map((rec, idx) =>
          normalizeRegistrationDoc(
            rec.id,
            {
              teamName: rec.teamName,
              rawMessage: rec.rawMessage,
              igl: rec.igl,
              timestamp: rec.timestamp,
            },
            idx
          )
        );
        return {
          syncedAt: new Date().toISOString(),
          totalCount: localTeams.length,
          sourcePath: `local://${scopedPath}`,
          groups: splitRegistrationsIntoGroups(localTeams, DISCORD_GROUP_SIZE),
        };
      }
    } catch (error) {
      if (isFirestoreOfflineError(error) && localRecords.length > 0) {
        const localTeams = localRecords.map((rec, idx) =>
          normalizeRegistrationDoc(
            rec.id,
            {
              teamName: rec.teamName,
              rawMessage: rec.rawMessage,
              igl: rec.igl,
              timestamp: rec.timestamp,
            },
            idx
          )
        );
        return {
          syncedAt: new Date().toISOString(),
          totalCount: localTeams.length,
          sourcePath: `local://${scopedPath}`,
          groups: splitRegistrationsIntoGroups(localTeams, DISCORD_GROUP_SIZE),
        };
      }
      if (!isFirestoreOfflineError(error)) {
        handleFirestoreError(error, OperationType.LIST, scopedPath);
      }
    }
  }

  // Fallback legacy top-level registrations collection
  const colPath = 'registrations';
  try {
    const q = query(
      collection(db, colPath),
      orderBy('timestamp', 'asc'),
      limit(500)
    );
    const snapshot = await getDocs(q);
    const teams: DiscordSlotTeam[] = snapshot.docs.map((docSnap, idx) =>
      normalizeRegistrationDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        idx
      )
    );

    if (teams.length === 0 && localRecords.length > 0) {
      const localTeams = localRecords.map((rec, idx) =>
        normalizeRegistrationDoc(
          rec.id,
          {
            teamName: rec.teamName,
            rawMessage: rec.rawMessage,
            igl: rec.igl,
            timestamp: rec.timestamp,
          },
          idx
        )
      );
      return {
        syncedAt: new Date().toISOString(),
        totalCount: localTeams.length,
        sourcePath: 'local://registrations',
        groups: splitRegistrationsIntoGroups(localTeams, DISCORD_GROUP_SIZE),
      };
    }

    return {
      syncedAt: new Date().toISOString(),
      totalCount: teams.length,
      sourcePath: safeDiscordId && safeTournamentId
        ? `users/${safeDiscordId}/tournaments/${safeTournamentId}/registrations`
        : colPath,
      groups: splitRegistrationsIntoGroups(teams, DISCORD_GROUP_SIZE),
    };
  } catch (error) {
    if (isFirestoreOfflineError(error) && localRecords.length > 0) {
      const localTeams = localRecords.map((rec, idx) =>
        normalizeRegistrationDoc(
          rec.id,
          {
            teamName: rec.teamName,
            rawMessage: rec.rawMessage,
            igl: rec.igl,
            timestamp: rec.timestamp,
          },
          idx
        )
      );
      return {
        syncedAt: new Date().toISOString(),
        totalCount: localTeams.length,
        sourcePath: 'local://registrations',
        groups: splitRegistrationsIntoGroups(localTeams, DISCORD_GROUP_SIZE),
      };
    }
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export function loadCachedDiscordSync(
  tournamentId: string
): DiscordSyncSnapshot | null {
  try {
    const raw = localStorage.getItem(DISCORD_SYNC_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, DiscordSyncSnapshot>;
    const entry = map[tournamentId];
    if (!entry || !Array.isArray(entry.groups)) return null;
    return entry;
  } catch {
    return null;
  }
}

export function saveCachedDiscordSync(
  tournamentId: string,
  snapshot: DiscordSyncSnapshot | null
): void {
  try {
    const raw = localStorage.getItem(DISCORD_SYNC_CACHE_KEY);
    const map = raw
      ? (JSON.parse(raw) as Record<string, DiscordSyncSnapshot>)
      : {};
    if (!snapshot) {
      delete map[tournamentId];
    } else {
      map[tournamentId] = snapshot;
    }
    localStorage.setItem(DISCORD_SYNC_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSelectedDiscordGroupKey(tournamentId: string): string | null {
  try {
    const raw = localStorage.getItem(DISCORD_ACTIVE_GROUP_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[tournamentId] ?? null;
  } catch {
    return null;
  }
}

export function saveSelectedDiscordGroupKey(
  tournamentId: string,
  groupKey: string | null
): void {
  try {
    const raw = localStorage.getItem(DISCORD_ACTIVE_GROUP_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    if (!groupKey) {
      delete map[tournamentId];
    } else {
      map[tournamentId] = groupKey;
    }
    localStorage.setItem(DISCORD_ACTIVE_GROUP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function loadDiscordGroupScores(
  tournamentId: string,
  groupKey: string
): DiscordSavedGroupScores | null {
  try {
    const raw = localStorage.getItem(DISCORD_GROUP_SCORES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, DiscordSavedGroupScores>;
    const entry = map[`${tournamentId}::${groupKey}`];
    if (!entry || !Array.isArray(entry.matches)) return null;
    return entry;
  } catch {
    return null;
  }
}

export function saveDiscordGroupScores(
  tournamentId: string,
  groupKey: string,
  data: DiscordSavedGroupScores
): void {
  try {
    const raw = localStorage.getItem(DISCORD_GROUP_SCORES_KEY);
    const map = raw
      ? (JSON.parse(raw) as Record<string, DiscordSavedGroupScores>)
      : {};
    map[`${tournamentId}::${groupKey}`] = data;
    localStorage.setItem(DISCORD_GROUP_SCORES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildTeamsFromDiscordGroup(group: DiscordSlotGroup): Team[] {
  return group.teams.map((reg, idx) => {
    const safeDocId = reg.docId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48);
    const slot = idx + 1;
    return {
      id: `discord-${safeDocId || `${group.groupIndex}-${slot}`}`,
      slot,
      name: reg.name,
      tag: reg.tag,
      igl: reg.igl,
      logoDataUrl:
        reg.logoDataUrl ?? PRESET_EMBLEMS[idx % PRESET_EMBLEMS.length].dataUrl,
      players: reg.players,
      selfRegistered: true,
    };
  });
}

function buildBlankTeam(slot: number, idPrefix: string): Team {
  const num = String(slot).padStart(2, '0');
  const emblem = PRESET_EMBLEMS[(slot - 1) % PRESET_EMBLEMS.length];
  return {
    id: `${idPrefix}-${slot}-${Math.random().toString(36).slice(2, 6)}`,
    slot,
    name: `Squad ${slot}`,
    tag: `SQ${num}`,
    igl: `Player${slot}_IGL`,
    logoDataUrl: emblem.dataUrl,
    players: [
      `Player${slot}_IGL`,
      `Player${slot}_2`,
      `Player${slot}_3`,
      `Player${slot}_4`,
    ],
  };
}

/**
 * Adds a new sub-group (Group A, Group B, Group C...) inside an existing tournament.
 */
export function createSubGroupInTournament(
  prev: Tournament,
  groupLimit = DISCORD_GROUP_SIZE
): Tournament {
  const safeLimit = Math.max(2, Math.min(24, Math.round(groupLimit || DISCORD_GROUP_SIZE)));
  const existingSubGroups = getSubGroups(prev);
  const nextIndex = existingSubGroups.length;
  const maxAllowedSubGroups = Math.max(1, Math.floor(64 / safeLimit));
  if (nextIndex >= maxAllowedSubGroups) {
    return prev;
  }

  const nextGroupId = getSubGroupId(nextIndex);
  const nextGroupName = getDiscordGroupLabel(nextIndex);

  let baseTeams = [...prev.teams];
  let baseGroups: StageGroup[] = [...existingSubGroups];
  let baseMatches = [...prev.matches];

  // When transitioning from a single lobby into sub-groups, convert the first lobby into Group A
  if (existingSubGroups.length === 0) {
    const firstChunk = baseTeams.slice(0, safeLimit);
    while (firstChunk.length < safeLimit) {
      firstChunk.push(
        buildBlankTeam(firstChunk.length + 1, 'sg-a')
      );
    }
    const normalizedFirst = firstChunk.map((t, idx) => ({ ...t, slot: idx + 1 }));
    const extraTeams = baseTeams.slice(safeLimit);
    baseTeams = [...normalizedFirst, ...extraTeams];
    baseGroups = [
      {
        id: getSubGroupId(0),
        name: getDiscordGroupLabel(0),
        teamIds: normalizedFirst.map((t) => t.id),
        advanceCount: Math.min(6, normalizedFirst.length),
        isFinals: false,
      },
    ];
    baseMatches = baseMatches.map((m) => ({
      ...m,
      groupId: getSubGroupId(0),
    }));
    if (!baseMatches.some((m) => m.groupId === getSubGroupId(0))) {
      baseMatches.push(createEmptyMatch(1, normalizedFirst, 'Bermuda', getSubGroupId(0)));
    }
  }

  // Create teams for the newly added sub-group
  const assignedIds = new Set(baseGroups.flatMap((g) => g.teamIds));
  const unassigned = baseTeams.filter((t) => !assignedIds.has(t.id));
  const newGroupTeams: Team[] = unassigned.slice(0, safeLimit).map((t, idx) => ({
    ...t,
    slot: idx + 1,
  }));
  const generatedNewTeams: Team[] = [];
  while (newGroupTeams.length + generatedNewTeams.length < safeLimit) {
    const slotNum = newGroupTeams.length + generatedNewTeams.length + 1;
    generatedNewTeams.push(buildBlankTeam(slotNum, nextGroupId));
  }
  const combinedNewTeams = [...newGroupTeams, ...generatedNewTeams];
  const allTeams = [
    ...baseTeams.filter((t) => !newGroupTeams.some((nt) => nt.id === t.id)),
    ...combinedNewTeams,
  ].slice(0, 64);

  const newGroup: StageGroup = {
    id: nextGroupId,
    name: nextGroupName,
    teamIds: combinedNewTeams.map((t) => t.id),
    advanceCount: 6,
    isFinals: false,
  };

  const nextMatchNumber = baseMatches.filter((m) => m.groupId === nextGroupId).length + 1;
  const nextMatches = [
    ...baseMatches,
    createEmptyMatch(nextMatchNumber, combinedNewTeams, 'Bermuda', nextGroupId),
  ];

  return {
    ...prev,
    format: prev.format === 'solo_duo' ? 'solo_duo' : 'br_squads',
    activeGroupId: nextGroupId,
    stage: nextGroupName,
    groups: [...baseGroups, newGroup],
    teams: allTeams,
    matches: nextMatches.slice(0, 40),
    maxSlots: Math.min(64, Math.max(prev.maxSlots ?? safeLimit, allTeams.length)),
    poster: {
      ...prev.poster,
      subtitle: nextGroupName.toUpperCase(),
    },
  };
}

/**
 * Auto-generates sub-groups of 12 (or configured limit) teams each (Group A, Group B, Group C...).
 */
export function autoGenerateSubGroupsInTournament(
  prev: Tournament,
  targetGroupCount?: number,
  groupLimit = DISCORD_GROUP_SIZE
): Tournament {
  const safeLimit = Math.max(2, Math.min(24, Math.round(groupLimit || DISCORD_GROUP_SIZE)));
  const maxAllowedSubGroups = Math.max(1, Math.floor(64 / safeLimit));
  const existingSubCount = getSubGroups(prev).length;
  const count = Math.max(
    2,
    Math.min(
      maxAllowedSubGroups,
      targetGroupCount ?? Math.max(2, existingSubCount || Math.ceil(prev.teams.length / safeLimit))
    )
  );
  const neededTeams = count * safeLimit;

  const paddedTeams = [...prev.teams];
  while (paddedTeams.length < neededTeams) {
    paddedTeams.push(
      buildBlankTeam((paddedTeams.length % safeLimit) + 1, 'sg-auto')
    );
  }

  const nextGroups: StageGroup[] = [];
  const nextTeams: Team[] = [];
  const nextMatches: MatchRecord[] = [];

  for (let gIdx = 0; gIdx < count; gIdx += 1) {
    const groupId = getSubGroupId(gIdx);
    const groupName = getDiscordGroupLabel(gIdx);
    const slice = paddedTeams
      .slice(gIdx * safeLimit, (gIdx + 1) * safeLimit)
      .map((t, idx) => ({
        ...t,
        slot: idx + 1,
      }));
    nextTeams.push(...slice);
    nextGroups.push({
      id: groupId,
      name: groupName,
      teamIds: slice.map((t) => t.id),
      advanceCount: 6,
      isFinals: false,
    });

    const existingGroupMatches = prev.matches.filter((m) => m.groupId === groupId);
    if (existingGroupMatches.length > 0) {
      nextMatches.push(...existingGroupMatches);
    } else if (gIdx === 0 && !hasSubGroups(prev) && prev.matches.length > 0) {
      nextMatches.push(
        ...prev.matches.slice(0, 6).map((m) => ({ ...m, groupId }))
      );
    } else {
      nextMatches.push(createEmptyMatch(1, slice, 'Bermuda', groupId));
    }
  }

  const activeId =
    nextGroups.find((g) => g.id === prev.activeGroupId)?.id ?? nextGroups[0].id;
  const activeGroup =
    nextGroups.find((g) => g.id === activeId) ?? nextGroups[0];

  return {
    ...prev,
    format: prev.format === 'solo_duo' ? 'solo_duo' : 'br_squads',
    activeGroupId: activeGroup.id,
    stage: activeGroup.name,
    groups: nextGroups,
    teams: nextTeams.slice(0, 64),
    matches: nextMatches.slice(0, 40),
    maxSlots: Math.min(64, nextTeams.length),
    poster: {
      ...prev.poster,
      subtitle: activeGroup.name.toUpperCase(),
    },
  };
}

/**
 * Distributes 24, 36, or 48 confirmed squads into 12-team groups (Group A..D)
 * using a fair snake-draft seed pattern (1->A, 2->B, 3->C, 4->D, 5->D, 6->C, 7->B, 8->A...).
 */
export function snakeSeedSubGroupsInTournament(
  prev: Tournament,
  targetGroupCount?: number,
  groupLimit = DISCORD_GROUP_SIZE,
  orderedTeamIds?: string[]
): Tournament {
  const safeLimit = Math.max(2, Math.min(24, Math.round(groupLimit || DISCORD_GROUP_SIZE)));
  const maxAllowedSubGroups = Math.max(1, Math.floor(64 / safeLimit));
  const existingSubCount = getSubGroups(prev).length;
  const derivedCount =
    prev.teams.length >= 37
      ? 4
      : prev.teams.length >= 25
        ? 3
        : Math.max(2, existingSubCount || Math.ceil(prev.teams.length / safeLimit));
  const count = Math.max(
    2,
    Math.min(maxAllowedSubGroups, targetGroupCount ?? derivedCount)
  );
  const neededTeams = count * safeLimit;

  const orderMap = new Map<string, number>();
  (orderedTeamIds ?? []).forEach((id, idx) => {
    if (!orderMap.has(id)) orderMap.set(id, idx);
  });
  const origIndexMap = new Map<string, number>();
  prev.teams.forEach((t, idx) => {
    origIndexMap.set(t.id, idx);
  });
  const alreadySplitSubGroups = hasSubGroups(prev);

  const sortedSeedTeams = [...prev.teams].sort((a, b) => {
    const ia = orderMap.get(a.id);
    const ib = orderMap.get(b.id);
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    if (alreadySplitSubGroups) {
      return (origIndexMap.get(a.id) ?? 0) - (origIndexMap.get(b.id) ?? 0);
    }
    return a.slot - b.slot;
  });

  const paddedTeams = [...sortedSeedTeams];
  while (paddedTeams.length < neededTeams) {
    paddedTeams.push(
      buildBlankTeam((paddedTeams.length % safeLimit) + 1, 'sg-snake')
    );
  }

  const buckets: Team[][] = Array.from({ length: count }, () => []);
  let cursor = 0;
  let round = 0;
  while (cursor < neededTeams && cursor < paddedTeams.length) {
    const order =
      round % 2 === 0
        ? Array.from({ length: count }, (_, i) => i)
        : Array.from({ length: count }, (_, i) => count - 1 - i);
    let placed = false;
    for (const gIdx of order) {
      if (cursor >= neededTeams || cursor >= paddedTeams.length) break;
      if (buckets[gIdx].length < safeLimit) {
        buckets[gIdx].push(paddedTeams[cursor]);
        cursor += 1;
        placed = true;
      }
    }
    if (!placed) break;
    round += 1;
  }

  const nextGroups: StageGroup[] = [];
  const nextTeams: Team[] = [];
  const nextMatches: MatchRecord[] = [];

  for (let gIdx = 0; gIdx < count; gIdx += 1) {
    const groupId = getSubGroupId(gIdx);
    const groupName = getDiscordGroupLabel(gIdx);
    const slice = buckets[gIdx].map((t, idx) => ({
      ...t,
      slot: idx + 1,
    }));
    nextTeams.push(...slice);
    nextGroups.push({
      id: groupId,
      name: groupName,
      teamIds: slice.map((t) => t.id),
      advanceCount: 6,
      isFinals: false,
    });

    const existingGroupMatches = prev.matches.filter((m) => m.groupId === groupId);
    if (existingGroupMatches.length > 0) {
      nextMatches.push(...existingGroupMatches);
    } else if (gIdx === 0 && !hasSubGroups(prev) && prev.matches.length > 0) {
      nextMatches.push(
        ...prev.matches.slice(0, 6).map((m) => ({ ...m, groupId }))
      );
    } else {
      nextMatches.push(createEmptyMatch(1, slice, 'Bermuda', groupId));
    }
  }

  const activeId =
    nextGroups.find((g) => g.id === prev.activeGroupId)?.id ?? nextGroups[0].id;
  const activeGroup =
    nextGroups.find((g) => g.id === activeId) ?? nextGroups[0];

  return {
    ...prev,
    format: prev.format === 'solo_duo' ? 'solo_duo' : 'br_squads',
    activeGroupId: activeGroup.id,
    stage: activeGroup.name,
    groups: nextGroups,
    teams: nextTeams.slice(0, 64),
    matches: nextMatches.slice(0, 40),
    maxSlots: Math.min(64, nextTeams.length),
    poster: {
      ...prev.poster,
      subtitle: activeGroup.name.toUpperCase(),
    },
  };
}

/**
 * Fills tournament sub-groups (Group A = Teams 1-12, Group B = Teams 13-24, ...)
 * directly from synced Discord/verified registrations, keeping calculator rules intact.
 */
export function applyDiscordGroupsToSubGroups(
  prev: Tournament,
  groups: DiscordSlotGroup[],
  selectedKey?: string | null,
  groupLimit = DISCORD_GROUP_SIZE
): Tournament {
  if (groups.length === 0) return prev;

  const safeLimit = Math.max(2, Math.min(24, Math.round(groupLimit || DISCORD_GROUP_SIZE)));
  const maxDirectGroups = Math.max(1, Math.floor(64 / safeLimit));
  const directGroups = groups.slice(0, maxDirectGroups);
  const nextStageGroups: StageGroup[] = [];
  const nextTeams: Team[] = [];
  const nextMatches: MatchRecord[] = [];

  for (let gIdx = 0; gIdx < directGroups.length; gIdx += 1) {
    const srcGroup = directGroups[gIdx];
    const subGroupId = getSubGroupId(gIdx);
    const builtTeams = buildTeamsFromDiscordGroup(srcGroup);
    nextTeams.push(...builtTeams);
    nextStageGroups.push({
      id: subGroupId,
      name: srcGroup.label,
      teamIds: builtTeams.map((t) => t.id),
      advanceCount: Math.min(6, Math.max(1, Math.floor(builtTeams.length / 2))),
      isFinals: false,
    });

    const existingMatches = prev.matches.filter(
      (m) =>
        m.groupId === subGroupId ||
        (gIdx === 0 && !hasSubGroups(prev) && m.groupId === 'main')
    );

    if (existingMatches.length > 0) {
      for (const m of existingMatches.slice(0, 6)) {
        const nextEntries: Record<string, MatchEntry> = {};
        for (const team of builtTeams) {
          nextEntries[team.id] = m.entries[team.id] ?? {
            teamId: team.id,
            rank: null,
            kills: 0,
            playerKills: {},
          };
        }
        nextMatches.push({
          ...m,
          groupId: subGroupId,
          entries: nextEntries,
        });
      }
    } else {
      const savedForGroup = loadDiscordGroupScores(prev.id, srcGroup.key);
      if (savedForGroup && savedForGroup.matches.length > 0) {
        for (const m of savedForGroup.matches.slice(0, 6)) {
          const nextEntries: Record<string, MatchEntry> = {};
          for (const team of builtTeams) {
            nextEntries[team.id] = m.entries[team.id] ?? {
              teamId: team.id,
              rank: null,
              kills: 0,
              playerKills: {},
            };
          }
          nextMatches.push({
            ...m,
            groupId: subGroupId,
            entries: nextEntries,
          });
        }
      } else {
        nextMatches.push(createEmptyMatch(1, builtTeams, 'Bermuda', subGroupId));
      }
    }
  }

  // Pick requested group (within direct sub-groups) or default to Group A
  const matchedIdx = selectedKey
    ? directGroups.findIndex((g) => g.key === selectedKey)
    : -1;
  const selectedIndex = matchedIdx >= 0 ? matchedIdx : 0;
  const activeStage = nextStageGroups[selectedIndex] ?? nextStageGroups[0];
  const activeSrc = directGroups[selectedIndex] ?? directGroups[0];
  saveSelectedDiscordGroupKey(prev.id, activeSrc.key);

  return {
    ...prev,
    stage: activeStage.name,
    format: prev.format === 'solo_duo' ? 'solo_duo' : 'br_squads',
    activeGroupId: activeStage.id,
    groups: nextStageGroups,
    teams: nextTeams.slice(0, 64),
    matches: nextMatches.slice(0, 40),
    maxSlots: Math.min(64, Math.max(safeLimit, nextTeams.length)),
    poster: {
      ...prev.poster,
      subtitle: activeStage.name.toUpperCase(),
    },
  };
}

export function applyDiscordGroupToTournament(
  prev: Tournament,
  group: DiscordSlotGroup,
  previousGroupKey?: string | null,
  groupLimit = DISCORD_GROUP_SIZE,
  allGroups?: DiscordSlotGroup[]
): Tournament {
  const safeLimit = Math.max(2, Math.min(24, Math.round(groupLimit || DISCORD_GROUP_SIZE)));
  const maxDirectGroups = Math.max(1, Math.floor(64 / safeLimit));

  if (previousGroupKey && previousGroupKey !== group.key) {
    const prevSubMatch = previousGroupKey.match(/^discord-group-(\d+)$/);
    const prevSubGroupId = prevSubMatch ? getSubGroupId(Number(prevSubMatch[1]) - 1) : 'main';
    const prevMatches = hasSubGroups(prev)
      ? prev.matches.filter((m) => m.groupId === prevSubGroupId)
      : prev.matches;
    saveDiscordGroupScores(prev.id, previousGroupKey, {
      matches: prevMatches.length > 0 ? prevMatches : prev.matches,
      posterOverrides: prev.posterOverrides ?? {},
      updatedAt: new Date().toISOString(),
    });
  }

  // If the selected group fits in direct sub-groups (e.g. Groups A..E), use sub-group switching
  if (group.groupIndex < maxDirectGroups) {
    if (hasSubGroups(prev)) {
      const targetSubGroupId = getSubGroupId(group.groupIndex);
      const matchingSubGroup = prev.groups.find((g) => g.id === targetSubGroupId);
      if (matchingSubGroup) {
        saveSelectedDiscordGroupKey(prev.id, group.key);
        return {
          ...prev,
          activeGroupId: matchingSubGroup.id,
          stage: matchingSubGroup.name,
          poster: {
            ...prev.poster,
            subtitle: matchingSubGroup.name.toUpperCase(),
          },
        };
      }
    }
    if (allGroups && allGroups.length > 0) {
      return applyDiscordGroupsToSubGroups(prev, allGroups, group.key, safeLimit);
    }
  }

  const nextTeams = buildTeamsFromDiscordGroup(group);
  const saved = loadDiscordGroupScores(prev.id, group.key);

  let nextMatches: MatchRecord[];
  if (saved && saved.matches.length > 0) {
    nextMatches = saved.matches.map((m) => {
      const nextEntries: Record<string, MatchEntry> = {};
      for (const team of nextTeams) {
        nextEntries[team.id] = m.entries[team.id] ?? {
          teamId: team.id,
          rank: null,
          kills: 0,
          playerKills: {},
        };
      }
      return {
        ...m,
        groupId: 'main',
        entries: nextEntries,
      };
    });
  } else {
    nextMatches = [createEmptyMatch(1, nextTeams, 'Bermuda', 'main')];
  }

  saveSelectedDiscordGroupKey(prev.id, group.key);

  return {
    ...prev,
    stage: group.label,
    format: 'br_squads',
    activeGroupId: 'main',
    groups: [
      {
        id: 'main',
        name: group.label,
        teamIds: nextTeams.map((t) => t.id),
        advanceCount: Math.min(6, Math.max(1, Math.floor(nextTeams.length / 2))),
        isFinals: true,
      },
    ],
    teams: nextTeams,
    matches: nextMatches,
    maxSlots: Math.max(safeLimit, nextTeams.length),
    poster: {
      ...prev.poster,
      subtitle: group.label.toUpperCase(),
    },
    posterOverrides: saved?.posterOverrides ?? {},
  };
}

// ============================================================================
// Universal Multi-Bot Private Config, Test/Sync Endpoints & Verified Teams
// ============================================================================

export type DiscordSyncSourceMode = 'registrations' | 'confirmed';

export interface DiscordPrivateBotConfig {
  syncSourceMode: DiscordSyncSourceMode;
  botToken: string;
  targetChannelId: string;
  autoCreateConfirmedChannel: boolean;
  confirmedChannelId: string;
  requiredMentions: number; // 0..5 (default 4)
  teamsPerGroupLimit: number; // default 12
  autoConfirmInDiscord: boolean;
  lastVerifiedBotName?: string;
  lastVerifiedChannelName?: string;
}

export interface VerifiedDiscordTeam {
  id: string;
  tournamentId: string;
  slotNumber: number;
  teamName: string;
  tag: string;
  players: string[];
  verified: boolean;
  source: 'discord_bot' | 'quick_paste' | 'manual';
  subGroupIndex: number;
  subGroupLabel: string;
  timestampIso: string;
}

export interface BotTestConnectionResult {
  ok: boolean;
  pendingBackend?: boolean;
  botName?: string;
  channelName?: string;
  message: string;
}

export interface SyncNowResult {
  ok: boolean;
  pendingBackend?: boolean;
  syncedCount?: number;
  message: string;
}

export function getDefaultDiscordPrivateConfig(): DiscordPrivateBotConfig {
  return {
    syncSourceMode: 'registrations',
    botToken: '',
    targetChannelId: '',
    autoCreateConfirmedChannel: true,
    confirmedChannelId: '',
    requiredMentions: 4,
    teamsPerGroupLimit: 12,
    autoConfirmInDiscord: true,
  };
}

function sanitizeSafeId(raw: string): string {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

function normalizePrivateConfig(
  raw: Partial<DiscordPrivateBotConfig> | null | undefined
): DiscordPrivateBotConfig {
  const base = getDefaultDiscordPrivateConfig();
  if (!raw || typeof raw !== 'object') return base;
  const mentions = Number(raw.requiredMentions);
  const groupLimit = Number(raw.teamsPerGroupLimit);
  return {
    syncSourceMode:
      raw.syncSourceMode === 'confirmed' ? 'confirmed' : 'registrations',
    botToken: typeof raw.botToken === 'string' ? raw.botToken.slice(0, 256) : '',
    targetChannelId:
      typeof raw.targetChannelId === 'string'
        ? raw.targetChannelId.trim().slice(0, 64)
        : '',
    autoCreateConfirmedChannel:
      typeof raw.autoCreateConfirmedChannel === 'boolean'
        ? raw.autoCreateConfirmedChannel
        : true,
    confirmedChannelId:
      typeof raw.confirmedChannelId === 'string'
        ? raw.confirmedChannelId.trim().slice(0, 64)
        : '',
    requiredMentions: Number.isFinite(mentions)
      ? Math.max(0, Math.min(5, Math.round(mentions)))
      : 4,
    teamsPerGroupLimit: Number.isFinite(groupLimit)
      ? Math.max(2, Math.min(24, Math.round(groupLimit)))
      : 12,
    autoConfirmInDiscord:
      typeof raw.autoConfirmInDiscord === 'boolean'
        ? raw.autoConfirmInDiscord
        : true,
    lastVerifiedBotName:
      typeof raw.lastVerifiedBotName === 'string'
        ? raw.lastVerifiedBotName.slice(0, 100)
        : undefined,
    lastVerifiedChannelName:
      typeof raw.lastVerifiedChannelName === 'string'
        ? raw.lastVerifiedChannelName.slice(0, 100)
        : undefined,
  };
}

export function loadLocalPrivateDiscordConfig(
  tournamentId: string
): DiscordPrivateBotConfig {
  try {
    const raw = localStorage.getItem(DISCORD_PRIVATE_CONFIG_KEY);
    if (!raw) return getDefaultDiscordPrivateConfig();
    const map = JSON.parse(raw) as Record<string, Partial<DiscordPrivateBotConfig>>;
    return normalizePrivateConfig(map[tournamentId]);
  } catch {
    return getDefaultDiscordPrivateConfig();
  }
}

export function saveLocalPrivateDiscordConfig(
  tournamentId: string,
  config: DiscordPrivateBotConfig
): void {
  try {
    const raw = localStorage.getItem(DISCORD_PRIVATE_CONFIG_KEY);
    const map = raw
      ? (JSON.parse(raw) as Record<string, DiscordPrivateBotConfig>)
      : {};
    map[tournamentId] = normalizePrivateConfig(config);
    localStorage.setItem(DISCORD_PRIVATE_CONFIG_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatDiscordSyncUiError(
  error: unknown,
  fallback: string
): string {
  if (!error) return fallback;
  if (isFirestoreOfflineError(error)) {
    return 'Offline — changes saved locally and will sync when back online.';
  }
  let rawMessage = error instanceof Error ? error.message : String(error);
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        rawMessage = parsed.error.trim();
      }
    } catch {
      // Keep original message if JSON parsing fails
    }
  }
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes('permission-denied') ||
    lower.includes('insufficient permissions')
  ) {
    return 'Permission denied by Firestore. Please sign in with a verified Google or Phone account to sync to cloud.';
  }
  return rawMessage || fallback;
}

function resolveStorageUserId(storageUserId?: string): string {
  const cleaned = sanitizeSafeId(storageUserId || '');
  if (cleaned) return cleaned;
  return sanitizeSafeId(auth.currentUser?.uid || '');
}

export async function ensureScopedTournamentDocForSubcollections(
  tournamentId: string,
  storageUserId?: string
): Promise<boolean> {
  if (!isFirebaseConfigured || !auth.currentUser) return false;
  const isVerifiedAuth =
    auth.currentUser.emailVerified === true ||
    Boolean(auth.currentUser.phoneNumber);
  if (!isVerifiedAuth) return false;

  const safeId = sanitizeSafeId(tournamentId);
  const resolvedUserId = resolveStorageUserId(storageUserId);
  if (!safeId || !resolvedUserId) return false;

  const uid = auth.currentUser.uid;
  try {
    const parentReady = await ensureVerifiedUserParentDoc();
    if (!parentReady) return false;

    if (resolvedUserId !== uid) {
      await claimDiscordSyncLink({
        discordId: resolvedUserId,
        username: auth.currentUser.displayName || 'Organizer',
        isGuest: false,
      });
    }

    const scopedRef = doc(db, 'users', resolvedUserId, 'tournaments', safeId);
    const scopedSnap = await getDoc(scopedRef).catch(() => null);
    if (scopedSnap?.exists()) {
      const data = scopedSnap.data() as { ownerId?: string };
      return data.ownerId === uid;
    }
    return false;
  } catch (error) {
    if (isFirestoreOfflineError(error)) return false;
    return false;
  }
}

export async function loadPrivateDiscordBotConfig(
  tournamentId: string,
  storageUserId?: string
): Promise<DiscordPrivateBotConfig> {
  const localCfg = loadLocalPrivateDiscordConfig(tournamentId);
  if (!isFirebaseConfigured || !auth.currentUser) {
    return localCfg;
  }
  const safeId = sanitizeSafeId(tournamentId);
  const resolvedUserId = resolveStorageUserId(storageUserId);
  if (!safeId || !resolvedUserId) return localCfg;
  const configPath = `users/${resolvedUserId}/tournaments/${safeId}/privateConfig/discord`;
  try {
    const parentSnap = await getDoc(
      doc(db, 'users', resolvedUserId, 'tournaments', safeId)
    ).catch(() => null);
    if (parentSnap?.exists()) {
      const snap = await getDoc(
        doc(db, 'users', resolvedUserId, 'tournaments', safeId, 'privateConfig', 'discord')
      );
      if (snap.exists()) {
        const normalized = normalizePrivateConfig(
          snap.data() as Partial<DiscordPrivateBotConfig>
        );
        saveLocalPrivateDiscordConfig(tournamentId, normalized);
        return normalized;
      }
    }
    // Fallback read from legacy top-level tournaments/{safeId}/privateConfig/discord if present
    const legacyParent = await getDoc(doc(db, 'tournaments', safeId)).catch(() => null);
    if (legacyParent?.exists()) {
      const legacySnap = await getDoc(
        doc(db, 'tournaments', safeId, 'privateConfig', 'discord')
      ).catch(() => null);
      if (legacySnap?.exists()) {
        const normalized = normalizePrivateConfig(
          legacySnap.data() as Partial<DiscordPrivateBotConfig>
        );
        saveLocalPrivateDiscordConfig(tournamentId, normalized);
        return normalized;
      }
    }
    return localCfg;
  } catch (error) {
    if (isFirestoreOfflineError(error)) return localCfg;
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('permission-denied') || msg.includes('insufficient permissions')) {
      return localCfg;
    }
    handleFirestoreError(error, OperationType.GET, configPath);
  }
}

export async function savePrivateDiscordBotConfig(
  tournamentId: string,
  _tournamentName: string,
  config: DiscordPrivateBotConfig,
  storageUserId?: string
): Promise<DiscordPrivateBotConfig> {
  const normalized = normalizePrivateConfig(config);
  saveLocalPrivateDiscordConfig(tournamentId, normalized);

  if (!isFirebaseConfigured || !auth.currentUser) {
    return normalized;
  }

  const safeId = sanitizeSafeId(tournamentId);
  const resolvedUserId = resolveStorageUserId(storageUserId);
  if (!safeId || !resolvedUserId) return normalized;
  const uid = auth.currentUser.uid;
  const configPath = `users/${resolvedUserId}/tournaments/${safeId}/privateConfig/discord`;

  try {
    const parentExists = await ensureScopedTournamentDocForSubcollections(
      safeId,
      resolvedUserId
    );
    if (!parentExists) return normalized;

    const configRef = doc(
      db,
      'users',
      resolvedUserId,
      'tournaments',
      safeId,
      'privateConfig',
      'discord'
    );
    const existing = await getDoc(configRef).catch(() => null);
    const payload = {
      id: 'discord',
      tournamentId: safeId,
      ownerId: uid,
      syncSourceMode: normalized.syncSourceMode,
      botToken: normalized.botToken,
      targetChannelId: normalized.targetChannelId,
      autoCreateConfirmedChannel: normalized.autoCreateConfirmedChannel,
      ...(normalized.confirmedChannelId
        ? { confirmedChannelId: normalized.confirmedChannelId }
        : {}),
      requiredMentions: normalized.requiredMentions,
      teamsPerGroupLimit: normalized.teamsPerGroupLimit,
      autoConfirmInDiscord: normalized.autoConfirmInDiscord,
      ...(normalized.lastVerifiedBotName
        ? { lastVerifiedBotName: normalized.lastVerifiedBotName }
        : {}),
      ...(normalized.lastVerifiedChannelName
        ? { lastVerifiedChannelName: normalized.lastVerifiedChannelName }
        : {}),
    };

    if (existing?.exists()) {
      const {
        id: _id,
        tournamentId: _tid,
        ownerId: _oid,
        ...updatable
      } = payload;
      await updateDoc(configRef, {
        ...updatable,
        ...(normalized.confirmedChannelId ? {} : { confirmedChannelId: '' }),
        ...(normalized.lastVerifiedBotName ? {} : { lastVerifiedBotName: '' }),
        ...(normalized.lastVerifiedChannelName
          ? {}
          : { lastVerifiedChannelName: '' }),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(configRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return normalized;
  } catch (error) {
    if (isFirestoreOfflineError(error)) return normalized;
    handleFirestoreError(error, OperationType.WRITE, configPath);
  }
}

export async function testDiscordBotConnection(
  tournamentId: string,
  tournamentName: string,
  config: DiscordPrivateBotConfig,
  storageUserId?: string
): Promise<BotTestConnectionResult> {
  const normalized = normalizePrivateConfig(config);
  if (!normalized.targetChannelId) {
    return {
      ok: false,
      message: 'Please enter a valid Target Channel ID first.',
    };
  }
  if (!/^\d{15,24}$/.test(normalized.targetChannelId)) {
    return {
      ok: false,
      message: 'Target Channel ID must be a 15–24 digit Discord channel ID.',
    };
  }
  if (!normalized.botToken.trim()) {
    return {
      ok: false,
      message: 'Please enter your Discord Bot Token before testing.',
    };
  }

  const baseApi = SYNC_API_BASE_URL.trim().replace(/\/+$/, '');
  if (!baseApi) {
    await savePrivateDiscordBotConfig(
      tournamentId,
      tournamentName,
      normalized,
      storageUserId
    );
    return {
      ok: true,
      pendingBackend: true,
      message: 'Settings saved — ready for backend endpoint',
    };
  }

  try {
    const resp = await fetch(`${baseApi}/test-bot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tournamentId,
        userId: resolveStorageUserId(storageUserId),
        syncSourceMode: normalized.syncSourceMode,
        botToken: normalized.botToken,
        targetChannelId: normalized.targetChannelId,
        confirmedChannelId: normalized.confirmedChannelId,
        autoCreateConfirmedChannel: normalized.autoCreateConfirmedChannel,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      botName?: string;
      channelName?: string;
      error?: string;
      message?: string;
    };
    if (!resp.ok || data.ok === false) {
      return {
        ok: false,
        message:
          data.error ||
          data.message ||
          `Bot connection failed (HTTP ${resp.status}).`,
      };
    }

    const verifiedBot = data.botName || 'TournyCalc Bot';
    const verifiedChan = data.channelName
      ? data.channelName.startsWith('#')
        ? data.channelName
        : `#${data.channelName}`
      : `#${normalized.targetChannelId}`;

    await savePrivateDiscordBotConfig(
      tournamentId,
      tournamentName,
      {
        ...normalized,
        lastVerifiedBotName: verifiedBot,
        lastVerifiedChannelName: verifiedChan,
      },
      storageUserId
    );

    return {
      ok: true,
      pendingBackend: false,
      botName: verifiedBot,
      channelName: verifiedChan,
      message: `Connected: ${verifiedBot} (${verifiedChan})`,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Could not reach Discord sync backend endpoint.',
    };
  }
}

export async function triggerDiscordBotSyncBackend(params: {
  tournamentId: string;
  userId: string;
}): Promise<SyncNowResult> {
  const baseApi = SYNC_API_BASE_URL.trim().replace(/\/+$/, '');
  if (!baseApi) {
    return {
      ok: true,
      pendingBackend: true,
      message: 'Synced from Firestore & local teams (backend URL not configured).',
    };
  }

  const resp = await fetch(`${baseApi}/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tournamentId: params.tournamentId,
      userId: params.userId,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    syncedCount?: number;
    message?: string;
    error?: string;
  };
  if (!resp.ok || data.ok === false) {
    throw new Error(
      data.error || data.message || `Sync endpoint returned HTTP ${resp.status}.`
    );
  }
  return {
    ok: true,
    pendingBackend: false,
    syncedCount: data.syncedCount,
    message:
      data.message ||
      (typeof data.syncedCount === 'number'
        ? `Synced ${data.syncedCount} verified team(s) from Discord.`
        : 'Live Discord sync completed.'),
  };
}

export function loadLocalVerifiedTeams(
  tournamentId: string
): VerifiedDiscordTeam[] {
  try {
    const raw = localStorage.getItem(DISCORD_VERIFIED_TEAMS_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, VerifiedDiscordTeam[]>;
    const list = map[tournamentId];
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => a.slotNumber - b.slotNumber);
  } catch {
    return [];
  }
}

export function saveLocalVerifiedTeams(
  tournamentId: string,
  teams: VerifiedDiscordTeam[]
): void {
  try {
    const raw = localStorage.getItem(DISCORD_VERIFIED_TEAMS_KEY);
    const map = raw
      ? (JSON.parse(raw) as Record<string, VerifiedDiscordTeam[]>)
      : {};
    map[tournamentId] = teams;
    localStorage.setItem(DISCORD_VERIFIED_TEAMS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function rebalanceVerifiedTeamsList(
  teams: VerifiedDiscordTeam[],
  groupLimit = DISCORD_GROUP_SIZE
): VerifiedDiscordTeam[] {
  const safeLimit = Math.max(2, Math.min(24, Math.round(groupLimit || 12)));
  const seen = new Set<string>();
  const deduped: VerifiedDiscordTeam[] = [];

  for (const team of [...teams].sort((a, b) => a.slotNumber - b.slotNumber)) {
    const key = team.teamName.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(team);
  }

  return deduped.map((team, idx) => {
    const slotNumber = idx + 1;
    const subGroupIndex = Math.floor(idx / safeLimit);
    return {
      ...team,
      slotNumber,
      subGroupIndex,
      subGroupLabel: getDiscordGroupLabel(subGroupIndex),
    };
  });
}

export function verifiedTeamsToSlotGroups(
  teams: VerifiedDiscordTeam[],
  groupLimit = DISCORD_GROUP_SIZE
): DiscordSlotGroup[] {
  const safeLimit = Math.max(2, Math.min(24, Math.round(groupLimit || 12)));
  const balanced = rebalanceVerifiedTeamsList(teams, safeLimit);
  const slotTeams: DiscordSlotTeam[] = balanced.map((team, idx) => ({
    docId: team.id,
    globalIndex: idx + 1,
    slotInGroup: (idx % safeLimit) + 1,
    name: team.teamName,
    tag: team.tag || extractTagAndName(team.teamName, undefined, idx).tag,
    igl: team.players[0] || '',
    players: team.players.slice(0, 5),
    timestampIso: team.timestampIso,
  }));
  return splitRegistrationsIntoGroups(slotTeams, safeLimit);
}

export function subscribeTournamentVerifiedTeams(
  tournamentId: string,
  ownerUid: string,
  storageUserId: string,
  onTeams: (teams: VerifiedDiscordTeam[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeId = sanitizeSafeId(tournamentId);
  const resolvedUserId = resolveStorageUserId(storageUserId || ownerUid);
  if (!safeId || !ownerUid || !resolvedUserId || !isFirebaseConfigured) {
    onTeams(loadLocalVerifiedTeams(tournamentId));
    return () => undefined;
  }

  const colRef = collection(
    db,
    'users',
    resolvedUserId,
    'tournaments',
    safeId,
    'teams'
  );
  const q = query(
    colRef,
    where('tournamentId', '==', safeId),
    where('ownerId', '==', ownerUid),
    limit(250)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const cloudTeams: VerifiedDiscordTeam[] = snapshot.docs.map((d, idx) => {
        const data = d.data() as Record<string, unknown>;
        const slotNumber =
          typeof data.slotNumber === 'number' && Number.isFinite(data.slotNumber)
            ? Math.max(1, Math.round(data.slotNumber))
            : idx + 1;
        const teamName =
          pickString(data.teamName) ?? pickString(data.name) ?? `Squad ${slotNumber}`;
        const tag =
          pickString(data.tag) ?? extractTagAndName(teamName, undefined, idx).tag;
        const players = Array.isArray(data.players)
          ? data.players
              .map((p) => (typeof p === 'string' ? p.trim() : ''))
              .filter(Boolean)
              .slice(0, 5)
          : [];
        const subGroupIndex =
          typeof data.subGroupIndex === 'number' &&
          Number.isFinite(data.subGroupIndex)
            ? Math.max(0, Math.floor(data.subGroupIndex))
            : Math.floor((slotNumber - 1) / DISCORD_GROUP_SIZE);
        const subGroupLabel =
          pickString(data.subGroupLabel) ?? getDiscordGroupLabel(subGroupIndex);
        const src = data.source;
        const source: VerifiedDiscordTeam['source'] =
          src === 'quick_paste' || src === 'manual' ? src : 'discord_bot';

        return {
          id: d.id,
          tournamentId: safeId,
          slotNumber,
          teamName,
          tag,
          players,
          verified: data.verified !== false,
          source,
          subGroupIndex,
          subGroupLabel,
          timestampIso: toTimestampIso(data.updatedAt ?? data.createdAt),
        };
      });

      cloudTeams.sort((a, b) => a.slotNumber - b.slotNumber);
      if (cloudTeams.length > 0) {
        saveLocalVerifiedTeams(tournamentId, cloudTeams);
        onTeams(cloudTeams);
      } else {
        onTeams(loadLocalVerifiedTeams(tournamentId));
      }
    },
    (err) => {
      if (isFirestoreOfflineError(err)) {
        onTeams(loadLocalVerifiedTeams(tournamentId));
        return;
      }
      onError?.(err);
    }
  );
}

export async function syncVerifiedTeamsToCloudAndLocal(params: {
  tournamentId: string;
  tournamentName: string;
  storageUserId?: string;
  teams: VerifiedDiscordTeam[];
  deletedTeamIds?: string[];
  groupLimit?: number;
}): Promise<VerifiedDiscordTeam[]> {
  const balanced = rebalanceVerifiedTeamsList(
    params.teams,
    params.groupLimit ?? DISCORD_GROUP_SIZE
  );
  saveLocalVerifiedTeams(params.tournamentId, balanced);

  if (!isFirebaseConfigured || !auth.currentUser) {
    return balanced;
  }

  const safeId = sanitizeSafeId(params.tournamentId);
  const resolvedUserId = resolveStorageUserId(params.storageUserId);
  if (!safeId || !resolvedUserId) return balanced;
  const uid = auth.currentUser.uid;
  const teamsPath = `users/${resolvedUserId}/tournaments/${safeId}/teams`;

  try {
    const parentReady = await ensureScopedTournamentDocForSubcollections(
      safeId,
      resolvedUserId
    );
    if (!parentReady) return balanced;

    const existingSnap = await getDocs(
      query(
        collection(db, 'users', resolvedUserId, 'tournaments', safeId, 'teams'),
        where('tournamentId', '==', safeId),
        where('ownerId', '==', uid),
        limit(250)
      )
    ).catch(() => null);
    const existingIds = new Set(existingSnap?.docs.map((d) => d.id) ?? []);

    const batch = writeBatch(db);
    if (params.deletedTeamIds) {
      for (const delId of params.deletedTeamIds) {
        const cleanDelId = sanitizeSafeId(delId);
        if (cleanDelId && existingIds.has(cleanDelId)) {
          batch.delete(
            doc(db, 'users', resolvedUserId, 'tournaments', safeId, 'teams', cleanDelId)
          );
        }
      }
    }

    for (const team of balanced) {
      const cleanTeamId = sanitizeSafeId(team.id);
      if (!cleanTeamId) continue;
      const ref = doc(
        db,
        'users',
        resolvedUserId,
        'tournaments',
        safeId,
        'teams',
        cleanTeamId
      );
      if (existingIds.has(cleanTeamId)) {
        batch.update(ref, {
          slotNumber: team.slotNumber,
          teamName: team.teamName.slice(0, 100),
          tag: team.tag.slice(0, 10),
          players: team.players.slice(0, 5),
          verified: team.verified,
          source: team.source,
          subGroupIndex: team.subGroupIndex,
          subGroupLabel: team.subGroupLabel.slice(0, 32),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          id: cleanTeamId,
          tournamentId: safeId,
          ownerId: uid,
          slotNumber: team.slotNumber,
          teamName: team.teamName.slice(0, 100),
          tag: team.tag.slice(0, 10),
          players: team.players.slice(0, 5),
          verified: team.verified,
          source: team.source,
          subGroupIndex: team.subGroupIndex,
          subGroupLabel: team.subGroupLabel.slice(0, 32),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return balanced;
  } catch (error) {
    if (isFirestoreOfflineError(error)) return balanced;
    handleFirestoreError(error, OperationType.WRITE, teamsPath);
  }
}

export async function addParsedTeamsToVerifiedRoster(params: {
  tournamentId: string;
  tournamentName: string;
  storageUserId?: string;
  existingTeams: VerifiedDiscordTeam[];
  parsedEntries: ParsedTeamEntry[];
  source: VerifiedDiscordTeam['source'];
  groupLimit?: number;
}): Promise<{
  teams: VerifiedDiscordTeam[];
  addedCount: number;
  skippedDuplicateCount: number;
}> {
  const existingKeys = new Set(
    params.existingTeams.map((t) => t.teamName.trim().toLowerCase())
  );
  const nowIso = new Date().toISOString();
  const additions: VerifiedDiscordTeam[] = [];
  let skippedDuplicateCount = 0;

  for (const entry of params.parsedEntries) {
    const key = entry.teamName.trim().toLowerCase();
    if (!key) continue;
    if (existingKeys.has(key)) {
      skippedDuplicateCount += 1;
      continue;
    }
    existingKeys.add(key);
    const seq = params.existingTeams.length + additions.length + 1;
    additions.push({
      id: `vt_${Date.now().toString(36)}_${seq}_${Math.random().toString(36).slice(2, 6)}`,
      tournamentId: params.tournamentId,
      slotNumber: seq,
      teamName: entry.teamName.slice(0, 100),
      tag: entry.tag.slice(0, 10),
      players: entry.players.slice(0, 5),
      verified: true,
      source: params.source,
      subGroupIndex: Math.floor((seq - 1) / (params.groupLimit ?? DISCORD_GROUP_SIZE)),
      subGroupLabel: getDiscordGroupLabel(
        Math.floor((seq - 1) / (params.groupLimit ?? DISCORD_GROUP_SIZE))
      ),
      timestampIso: nowIso,
    });
  }

  if (additions.length === 0) {
    return {
      teams: params.existingTeams,
      addedCount: 0,
      skippedDuplicateCount,
    };
  }

  const saved = await syncVerifiedTeamsToCloudAndLocal({
    tournamentId: params.tournamentId,
    tournamentName: params.tournamentName,
    storageUserId: params.storageUserId,
    teams: [...params.existingTeams, ...additions],
    groupLimit: params.groupLimit,
  });

  return {
    teams: saved,
    addedCount: additions.length,
    skippedDuplicateCount,
  };
}

