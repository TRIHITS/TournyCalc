import {
  BracketMatch,
  GmailLinkedAccount,
  MatchEntry,
  MatchRecord,
  MultiGroupConditionMode,
  PlayerSkillLoadout,
  PosterConfig,
  ScoringPresetId,
  ShareLinkMode,
  StageGroup,
  Team,
  TeamStanding,
  Tournament,
  TournamentFormat,
} from '../types/tournament';
import {
  computePosterRows,
  getScopedTeamsAndMatches,
  isMatchActive,
} from './scoring';

export const GMAIL_LINK_STORAGE_KEY = 'tourny_calc_gmail_link_v1';

export function isValidGmailAddress(email: string): boolean {
  return /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email.trim());
}

export function generateOrganizerBadgeId(email: string): string {
  const normalized = email.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `DAG-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

export function createLinkedGmailAccount(
  email: string,
  displayName?: string
): GmailLinkedAccount {
  const cleanEmail = email.trim().toLowerCase();
  const organizerId = generateOrganizerBadgeId(cleanEmail);
  const fallbackName = cleanEmail.split('@')[0] || 'Organizer';
  return {
    uid: `gmail_${organizerId.toLowerCase()}`,
    organizerId,
    displayName: (displayName?.trim() || fallbackName).slice(0, 80),
    email: cleanEmail,
    provider: 'gmail_link',
    linkedAt: new Date().toISOString(),
  };
}

export function loadStoredGmailAccount(): GmailLinkedAccount | null {
  try {
    const raw = localStorage.getItem(GMAIL_LINK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GmailLinkedAccount>;
    if (
      parsed &&
      typeof parsed.email === 'string' &&
      isValidGmailAddress(parsed.email) &&
      typeof parsed.organizerId === 'string'
    ) {
      return {
        uid:
          typeof parsed.uid === 'string'
            ? parsed.uid
            : `gmail_${parsed.organizerId.toLowerCase()}`,
        organizerId: parsed.organizerId,
        displayName:
          typeof parsed.displayName === 'string' && parsed.displayName.trim()
            ? parsed.displayName
            : parsed.email.split('@')[0],
        email: parsed.email,
        provider: 'gmail_link',
        linkedAt:
          typeof parsed.linkedAt === 'string'
            ? parsed.linkedAt
            : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function saveStoredGmailAccount(account: GmailLinkedAccount | null): void {
  try {
    if (!account) {
      localStorage.removeItem(GMAIL_LINK_STORAGE_KEY);
    } else {
      localStorage.setItem(GMAIL_LINK_STORAGE_KEY, JSON.stringify(account));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function encodeUtf8Base64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeUtf8Base64Url(b64url: string): string {
  const clean = b64url.trim().replace(/\s+/g, '');
  const padded = clean.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

interface CompactTournamentV2 {
  v: 2;
  n: string;
  s: string;
  f: TournamentFormat;
  ag: string;
  r: [
    ScoringPresetId,
    number,
    number,
    number,
    Record<number, number>,
  ];
  g: Array<
    [
      string,
      string,
      string[],
      number,
      0 | 1,
      number,
      MultiGroupConditionMode | '',
      number,
      number,
    ]
  >;
  t: Array<[string, number, string, string, string, string[]]>;
  m: Array<
    [
      string,
      number,
      string,
      string,
      string,
      Array<
        [
          string,
          number | null,
          number,
          number,
          string,
          Record<string, number> | undefined,
        ]
      >,
    ]
  >;
  b?: Array<
    [
      string,
      number,
      number,
      string,
      string | null,
      string | null,
      number,
      number,
      3 | 5,
      string,
      string,
      string | null,
    ]
  >;
  p?: [string, string, string, string, 0 | 1, 0 | 1, 0 | 1, 0 | 1];
}

function packTournamentV2(
  tournament: Tournament,
  includePlayers = true
): CompactTournamentV2 {
  return {
    v: 2,
    n: tournament.name,
    s: tournament.stage,
    f: tournament.format,
    ag: tournament.activeGroupId,
    r: [
      tournament.rules.presetId,
      tournament.rules.killPoints,
      tournament.rules.booyahBonus,
      tournament.rules.qualificationCutoff,
      tournament.rules.placementPoints,
    ],
    g: tournament.groups.map((grp) => [
      grp.id,
      grp.name,
      grp.teamIds,
      grp.advanceCount,
      grp.isFinals ? 1 : 0,
      grp.championRushTarget ?? 0,
      grp.conditionMode ?? '',
      grp.teamLimit ?? 0,
      grp.lobbyCap ?? 0,
    ]),
    t: tournament.teams.map((tm) => [
      tm.id,
      tm.slot,
      tm.name,
      tm.tag || '',
      tm.igl || '',
      includePlayers ? tm.players || [] : [],
    ]),
    m: tournament.matches.map((match) => {
      const entryList = Object.values(match.entries || {});
      return [
        match.id,
        match.number,
        match.map,
        match.groupId,
        match.label,
        entryList
          .filter(
            (e) =>
              e.rank !== null ||
              e.kills > 0 ||
              (e.penaltyPts ?? 0) !== 0 ||
              Boolean(e.penaltyNote) ||
              (e.playerKills && Object.keys(e.playerKills).length > 0)
          )
          .map((e) => [
            e.teamId,
            e.rank,
            e.kills,
            e.penaltyPts ?? 0,
            e.penaltyNote || '',
            includePlayers ? e.playerKills : undefined,
          ]),
      ];
    }),
    ...(tournament.bracket.length > 0
      ? {
          b: tournament.bracket.map((bm) => [
            bm.id,
            bm.roundIndex,
            bm.matchIndex,
            bm.roundLabel,
            bm.teamAId,
            bm.teamBId,
            bm.scoreA,
            bm.scoreB,
            bm.bestOf,
            bm.map,
            bm.mvpPlayer || '',
            bm.winnerId,
          ]),
        }
      : {}),
    p: [
      tournament.poster.title,
      tournament.poster.subtitle,
      tournament.poster.organizer,
      tournament.poster.theme,
      tournament.poster.showBooyah ? 1 : 0,
      tournament.poster.showBreakdown ? 1 : 0,
      tournament.poster.showMatches ? 1 : 0,
      tournament.poster.showCutoffLine ? 1 : 0,
    ],
  };
}

function unpackTournamentV2(
  packed: CompactTournamentV2
): Partial<Tournament> | null {
  if (
    !packed ||
    packed.v !== 2 ||
    !Array.isArray(packed.t) ||
    !Array.isArray(packed.r)
  ) {
    return null;
  }

  const teams: Team[] = packed.t.map((row, idx) => ({
    id: String(row[0] || `team-${idx + 1}`),
    slot: Number(row[1] ?? idx + 1),
    name: String(row[2] || `Squad ${idx + 1}`),
    tag: String(row[3] || ''),
    igl: row[4] ? String(row[4]) : undefined,
    players: Array.isArray(row[5]) ? row[5].map(String) : [],
    logoDataUrl: '',
  }));

  const groups: StageGroup[] = Array.isArray(packed.g)
    ? packed.g.map((g) => ({
        id: String(g[0] || 'main'),
        name: String(g[1] || 'Main Stage'),
        teamIds: Array.isArray(g[2]) ? g[2].map(String) : teams.map((t) => t.id),
        advanceCount: Number(g[3] ?? 6),
        isFinals: Boolean(g[4]),
        ...(Number(g[5] ?? 0) > 0
          ? { championRushTarget: Number(g[5]) }
          : {}),
        ...(g[6] ? { conditionMode: g[6] } : {}),
        ...(Number(g[7] ?? 0) > 0 ? { teamLimit: Number(g[7]) } : {}),
        ...(Number(g[8] ?? 0) > 0 ? { lobbyCap: Number(g[8]) } : {}),
      }))
    : [];

  const matches: MatchRecord[] = Array.isArray(packed.m)
    ? packed.m.map((m, idx) => {
        const entries: Record<string, MatchEntry> = {};
        for (const tm of teams) {
          entries[tm.id] = {
            teamId: tm.id,
            rank: null,
            kills: 0,
          };
        }
        if (Array.isArray(m[5])) {
          for (const e of m[5]) {
            const teamId = String(e[0]);
            entries[teamId] = {
              teamId,
              rank: e[1] === null || e[1] === undefined ? null : Number(e[1]),
              kills: Number(e[2] ?? 0),
              ...(Number(e[3] ?? 0) !== 0
                ? { penaltyPts: Number(e[3]) }
                : {}),
              ...(e[4] ? { penaltyNote: String(e[4]) } : {}),
              ...(e[5] && typeof e[5] === 'object'
                ? { playerKills: e[5] }
                : {}),
            };
          }
        }
        const num = Number(m[1] ?? idx + 1);
        return {
          id: String(m[0] || `match-${idx + 1}`),
          number: num,
          map: String(m[2] || 'Bermuda'),
          groupId: String(m[3] || 'main'),
          label: String(m[4] || `Match ${num}`),
          entries,
        };
      })
    : [];

  const bracket: BracketMatch[] = Array.isArray(packed.b)
    ? packed.b.map((bm, idx) => ({
        id: String(bm[0] || `bm-${idx + 1}`),
        roundIndex: Number(bm[1] ?? 0),
        matchIndex: Number(bm[2] ?? idx),
        roundLabel: String(bm[3] || 'Match'),
        teamAId: bm[4] ? String(bm[4]) : null,
        teamBId: bm[5] ? String(bm[5]) : null,
        scoreA: Number(bm[6] ?? 0),
        scoreB: Number(bm[7] ?? 0),
        bestOf: bm[8] === 5 ? 5 : 3,
        map: String(bm[9] || 'Bermuda'),
        mvpPlayer: bm[10] ? String(bm[10]) : undefined,
        winnerId: bm[11] ? String(bm[11]) : null,
      }))
    : [];

  const posterTuple = packed.p;
  const poster: Partial<PosterConfig> | undefined = posterTuple
    ? {
        title: String(posterTuple[0] || packed.n || 'TOURNAMENT'),
        subtitle: String(posterTuple[1] || 'OVERALL STANDINGS'),
        organizer: String(posterTuple[2] || 'D.A.G ESPORTS'),
        theme: String(posterTuple[3] || 'inferno'),
        showBooyah: Boolean(posterTuple[4]),
        showBreakdown: Boolean(posterTuple[5]),
        showMatches: Boolean(posterTuple[6]),
        showCutoffLine: Boolean(posterTuple[7]),
        showLogos: true,
        customBgDataUrl: '',
        posterLogoDataUrl: '',
        customBgScrim: 42,
      }
    : undefined;

  return {
    name: String(packed.n || 'Shared Tournament'),
    stage: String(packed.s || 'Standings'),
    format: packed.f || 'br_squads',
    activeGroupId: String(packed.ag || groups[0]?.id || 'main'),
    groups,
    teams,
    matches,
    bracket,
    rules: {
      presetId: packed.r[0] || 'ffws',
      killPoints: Number(packed.r[1] ?? 1),
      booyahBonus: Number(packed.r[2] ?? 0),
      qualificationCutoff: Number(packed.r[3] ?? 6),
      placementPoints: packed.r[4] || {},
    },
    ...(poster ? { poster: poster as PosterConfig } : {}),
  };
}

function getBaseShareUrl(): string {
  if (typeof window === 'undefined') return 'https://tournycalc.app/';
  if (window.location.protocol === 'file:') {
    return window.location.href.split('#')[0].split('?')[0];
  }
  return `${window.location.origin}${window.location.pathname}`;
}

const LIVE_SHARE_MAP_KEY = 'dag_live_share_map_v1';
const LIVE_SHARE_CACHE_PREFIX = 'dag_live_share_cache_v1_';
const ADMIN_SECRET_MAP_KEY = 'tournycalc_admin_secrets_v1';

export function generateOperatorKey(): string {
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(10);
      crypto.getRandomValues(bytes);
      for (let i = 0; i < bytes.length; i += 1) {
        suffix += alphabet[bytes[i] % alphabet.length];
      }
      return `op_${suffix}`;
    }
  } catch {
    // Fallback below
  }
  while (suffix.length < 10) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `op_${suffix}`;
}

export function generateAdminSecret(): string {
  return `adm_${generateOperatorKey().slice(3)}_${Date.now().toString(36)}`;
}

export function loadAdminSecretMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ADMIN_SECRET_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' && v.length >= 6 && v.length <= 128) {
          out[k] = v;
        }
      }
      return out;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

export function getOrCreateAdminSecret(tourneyId: string): string {
  const safeId = tourneyId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  if (!safeId) return generateAdminSecret();
  const map = loadAdminSecretMap();
  if (map[safeId]) return map[safeId];
  const created = generateAdminSecret();
  try {
    map[safeId] = created;
    localStorage.setItem(ADMIN_SECRET_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
  return created;
}

export function getTournamentShareId(
  ownerUid: string,
  tournamentId: string
): string {
  const safeOwner = ownerUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 14) || 'org';
  const safeTourn = tournamentId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 100) || 'tourn';
  return `${safeOwner}-${safeTourn}`.slice(0, 128);
}

export function loadLiveShareMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LIVE_SHARE_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v)) {
          clean[k] = v;
        }
      }
      return clean;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

export function saveLiveShareMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(LIVE_SHARE_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function cacheLiveShareSnapshot(
  shareId: string,
  tournament: Tournament
): void {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(shareId)) return;
  try {
    localStorage.setItem(
      `${LIVE_SHARE_CACHE_PREFIX}${shareId}`,
      JSON.stringify({
        cachedAt: new Date().toISOString(),
        tournament,
      })
    );
  } catch {
    // Ignore quota errors on large cached posters
  }
}

export function loadCachedLiveShareSnapshot(shareId: string): {
  tournament: Partial<Tournament>;
  cachedAt: string;
} | null {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(shareId)) return null;
  try {
    const raw = localStorage.getItem(`${LIVE_SHARE_CACHE_PREFIX}${shareId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      cachedAt?: string;
      tournament?: Partial<Tournament>;
    };
    if (parsed?.tournament && Array.isArray(parsed.tournament.teams)) {
      return {
        tournament: parsed.tournament,
        cachedAt:
          typeof parsed.cachedAt === 'string'
            ? parsed.cachedAt
            : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

export function buildLiveTournamentShareUrl(shareId: string): string {
  const baseUrl = getBaseShareUrl();
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return `${baseUrl}#tourney=${encodeURIComponent(shareId)}&mode=view`;
  }
  return `${baseUrl}?tourney=${encodeURIComponent(shareId)}&mode=view`;
}

export function buildRegistrationShareUrl(
  tourneyId: string,
  tournament?: Tournament,
  hasCloudLiveShare = true
): string {
  const baseUrl = getBaseShareUrl();
  const safeId =
    tourneyId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || 'live';
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return `${baseUrl}#tourney=${encodeURIComponent(safeId)}&mode=register`;
  }
  const base = `${baseUrl}?tourney=${encodeURIComponent(safeId)}&mode=register`;
  if (!hasCloudLiveShare && tournament) {
    const encoded = encodeTournamentDataToken(tournament);
    if (encoded) {
      return encoded.length <= 6500
        ? `${base}&data=${encoded}`
        : `${base}#data=${encoded}`;
    }
  }
  return base;
}

export function buildCoAdminShareUrl(
  tourneyId: string,
  operatorKey: string,
  tournament?: Tournament,
  hasCloudLiveShare = true
): string {
  const baseUrl = getBaseShareUrl();
  const safeId =
    tourneyId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || 'live';
  const safeKey = operatorKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return `${baseUrl}#tourney=${encodeURIComponent(safeId)}&mode=operator&key=${encodeURIComponent(safeKey)}`;
  }
  const base = `${baseUrl}?tourney=${encodeURIComponent(safeId)}&mode=operator&key=${encodeURIComponent(safeKey)}`;
  if (!hasCloudLiveShare && tournament) {
    const encoded = encodeTournamentDataToken(tournament);
    if (encoded) {
      return encoded.length <= 6500
        ? `${base}&data=${encoded}`
        : `${base}#data=${encoded}`;
    }
  }
  return base;
}

export function buildCoAdminWhatsAppUrl(
  tournament: Tournament,
  coAdminUrl: string
): string {
  const text = `Co-Admin Access for ${tournament.name} (${tournament.stage})\nOpen to enter match scores, kills & MVP stats live:\n\n${coAdminUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildCoAdminDiscordMessage(
  tournament: Tournament,
  coAdminUrl: string
): string {
  return `🛡️ **CO-ADMIN STAFF INVITE — ${tournament.name}**\nHelp calculate match scores & update kills live:\n🔗 ${coAdminUrl}`;
}

export function buildRegistrationDiscordMessage(
  tournament: Tournament,
  filledCount: number,
  maxSlots: number,
  registrationUrl: string
): string {
  return `🔥 **SQUAD REGISTRATION OPEN — ${tournament.name}**\n📊 Slots Filled: **${filledCount}/${maxSlots}**\n📝 Register your team name, logo & players here:\n🔗 ${registrationUrl}`;
}

export function buildViewerDiscordMessage(
  tournament: Tournament,
  viewerUrl: string
): string {
  return `🏆 **LIVE POINTS TABLE & RESULTS — ${tournament.name}**\n👀 Track live standings, match results & MVP kills:\n🔗 ${viewerUrl}`;
}

export function encodeTournamentDataToken(
  tournament: Tournament
): string | null {
  try {
    const packedFull = packTournamentV2(tournament, true);
    let encoded = encodeUtf8Base64Url(JSON.stringify(packedFull));
    if (encoded.length > 26000) {
      const packedCompact = packTournamentV2(tournament, false);
      encoded = encodeUtf8Base64Url(JSON.stringify(packedCompact));
    }
    if (encoded.length <= 32000) {
      return encoded;
    }
  } catch {
    // Ignore serialization failure
  }
  return null;
}

export function buildViewerShareUrl(
  tourneyId: string,
  tournament: Tournament,
  hasCloudLiveShare: boolean
): { url: string; includesDataFallback: boolean } {
  const baseUrl = getBaseShareUrl();
  const safeId =
    tourneyId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || 'live';

  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return {
      url: `${baseUrl}#tourney=${encodeURIComponent(safeId)}&mode=view`,
      includesDataFallback: false,
    };
  }

  if (hasCloudLiveShare) {
    return {
      url: `${baseUrl}?tourney=${encodeURIComponent(safeId)}&mode=view`,
      includesDataFallback: false,
    };
  }

  const encoded = encodeTournamentDataToken(tournament);
  if (encoded && encoded.length <= 6500) {
    return {
      url: `${baseUrl}?tourney=${encodeURIComponent(safeId)}&mode=view&data=${encoded}`,
      includesDataFallback: true,
    };
  }
  if (encoded) {
    return {
      url: `${baseUrl}?tourney=${encodeURIComponent(safeId)}&mode=view#data=${encoded}`,
      includesDataFallback: true,
    };
  }
  return {
    url: `${baseUrl}?tourney=${encodeURIComponent(safeId)}&mode=view`,
    includesDataFallback: false,
  };
}

function normalizeUrlMode(rawMode: string): ShareLinkMode {
  const m = rawMode.trim().toLowerCase();
  if (m === 'operator') return 'operator';
  if (m === 'register') return 'register';
  if (m === 'overlay') return 'overlay';
  return 'view';
}

export function parseOverlayHudHiddenFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('hud') === '0' || params.get('controls') === '0') {
      return true;
    }
    const hash = window.location.hash || '';
    if (hash.startsWith('#/overlay?') || hash.startsWith('#overlay?')) {
      const qIdx = hash.indexOf('?');
      const hashParams = new URLSearchParams(qIdx >= 0 ? hash.slice(qIdx + 1) : '');
      if (hashParams.get('hud') === '0' || hashParams.get('controls') === '0') {
        return true;
      }
    }
    if (hash.startsWith('#tourney=')) {
      const hashParams = new URLSearchParams(hash.slice(1));
      if (hashParams.get('hud') === '0' || hashParams.get('controls') === '0') {
        return true;
      }
    }
  } catch {
    // Ignore parse errors
  }
  return false;
}

/**
 * Generates a GitHub Pages & PRISM Live Studio safe hash-routed overlay URL
 * (`#/overlay?id=<id>&hud=0`) so static hosts never 404 and external browser
 * widgets always boot TournyCalc directly into the transparent overlay route.
 */
export function buildOverlayShareUrl(
  tourneyId: string,
  hideHud = true
): string {
  const baseUrl = getBaseShareUrl();
  const safeId =
    tourneyId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || 'live';
  const hudParam = hideHud ? '&hud=0' : '';
  return `${baseUrl}#/overlay?id=${encodeURIComponent(safeId)}${hudParam}`;
}

export function parseUrlModeAndTourneyId(): {
  tourneyId: string | null;
  mode: ShareLinkMode;
  operatorKey: string | null;
} {
  if (typeof window === 'undefined') {
    return { tourneyId: null, mode: 'admin', operatorKey: null };
  }

  // 1. Hash-routed overlay format: #/overlay?id=<id> or #overlay?id=<id>
  const hash = window.location.hash || '';
  if (hash.startsWith('#/overlay') || hash.startsWith('#overlay')) {
    try {
      const qIdx = hash.indexOf('?');
      if (qIdx >= 0) {
        const hashParams = new URLSearchParams(hash.slice(qIdx + 1));
        const idParam = (
          hashParams.get('id') ||
          hashParams.get('tourney') ||
          ''
        ).trim();
        if (idParam && /^[a-zA-Z0-9_-]{1,128}$/.test(idParam)) {
          return { tourneyId: idParam, mode: 'overlay', operatorKey: null };
        }
      }
    } catch {
      // Ignore hash parse errors
    }
  }

  // 2. Query parameter formats: ?overlay=true&id=<id>, ?tourney=<id>&mode=overlay, ?live=<id>
  try {
    const params = new URLSearchParams(window.location.search);
    const overlayFlag = (params.get('overlay') || '').trim().toLowerCase();
    if (overlayFlag === 'true' || overlayFlag === '1') {
      const idParam = (
        params.get('id') ||
        params.get('tourney') ||
        ''
      ).trim();
      if (idParam && /^[a-zA-Z0-9_-]{1,128}$/.test(idParam)) {
        return { tourneyId: idParam, mode: 'overlay', operatorKey: null };
      }
    }
    const tourneyParam = params.get('tourney');
    const modeParam = params.get('mode') || '';
    const keyParam = (params.get('key') || '').trim();
    if (
      tourneyParam &&
      /^[a-zA-Z0-9_-]{1,128}$/.test(tourneyParam.trim())
    ) {
      const mode = normalizeUrlMode(modeParam);
      return {
        tourneyId: tourneyParam.trim(),
        mode,
        operatorKey:
          mode === 'operator' && /^[a-zA-Z0-9_-]{1,80}$/.test(keyParam)
            ? keyParam
            : null,
      };
    }
    const liveParam = params.get('live');
    if (liveParam && /^[a-zA-Z0-9_-]{1,128}$/.test(liveParam.trim())) {
      return { tourneyId: liveParam.trim(), mode: 'view', operatorKey: null };
    }
  } catch {
    // Ignore URLSearchParams errors on restricted protocols
  }

  // 3. Legacy hash formats: #tourney=<id>&mode=overlay / #live=<id>
  if (hash.startsWith('#tourney=')) {
    try {
      const hashParams = new URLSearchParams(hash.slice(1));
      const tid = hashParams.get('tourney');
      const m = hashParams.get('mode') || '';
      const keyParam = (hashParams.get('key') || '').trim();
      if (tid && /^[a-zA-Z0-9_-]{1,128}$/.test(tid.trim())) {
        const mode = normalizeUrlMode(m);
        return {
          tourneyId: tid.trim(),
          mode,
          operatorKey:
            mode === 'operator' && /^[a-zA-Z0-9_-]{1,80}$/.test(keyParam)
              ? keyParam
              : null,
        };
      }
    } catch {
      // Ignore hash parse errors
    }
  }
  if (hash.startsWith('#live=')) {
    const candidate = decodeURIComponent(hash.slice('#live='.length)).trim();
    if (/^[a-zA-Z0-9_-]{1,128}$/.test(candidate)) {
      return { tourneyId: candidate, mode: 'view', operatorKey: null };
    }
  }

  return { tourneyId: null, mode: 'admin', operatorKey: null };
}

export function parseLiveShareIdFromUrl(): string | null {
  return parseUrlModeAndTourneyId().tourneyId;
}

/**
 * Compresses and encodes the current tournament (title, rules, squads, slots, kills,
 * placement points, and full match history) into a client-side Base64URL #data= parameter.
 */
export function buildTournamentShareUrl(tournament: Tournament): string {
  const baseUrl = getBaseShareUrl();
  const encoded = encodeTournamentDataToken(tournament);
  if (encoded) {
    return `${baseUrl}#data=${encoded}`;
  }
  return baseUrl;
}

function decodeSharedToken(token: string): Partial<Tournament> | null {
  if (!token) return null;
  try {
    const json = decodeUtf8Base64Url(token);
    const parsed = JSON.parse(json) as
      | CompactTournamentV2
      | Partial<Tournament>;
    if (!parsed || typeof parsed !== 'object') return null;

    if ('v' in parsed && parsed.v === 2) {
      return unpackTournamentV2(parsed);
    }

    if (Array.isArray((parsed as Partial<Tournament>).teams)) {
      return parsed as Partial<Tournament>;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseSharedTournamentFromUrl(): Partial<Tournament> | null {
  if (typeof window === 'undefined') return null;

  // 1. Check ?data=<encoded_data> or legacy ?tourny=<encoded_data> query parameter
  try {
    const params = new URLSearchParams(window.location.search);
    const queryToken = params.get('data') || params.get('tourny');
    if (queryToken) {
      const decoded = decodeSharedToken(queryToken);
      if (decoded) return decoded;
    }
  } catch {
    // Ignore URLSearchParams errors on restricted protocols
  }

  // 2. Check #data=<encoded_data> or legacy #share=<encoded_data>
  const hash = window.location.hash || '';
  if (hash.startsWith('#data=')) {
    return decodeSharedToken(hash.slice('#data='.length));
  }
  if (hash.startsWith('#share=')) {
    return decodeSharedToken(hash.slice('#share='.length));
  }
  if (hash.startsWith('#tourny=')) {
    return decodeSharedToken(hash.slice('#tourny='.length));
  }

  return null;
}

export function clearSharedTournamentUrlParams(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('tourny');
    url.searchParams.delete('tourney');
    url.searchParams.delete('mode');
    url.searchParams.delete('key');
    url.searchParams.delete('data');
    url.searchParams.delete('live');
    url.searchParams.delete('overlay');
    url.searchParams.delete('id');
    url.searchParams.delete('hud');
    url.searchParams.delete('controls');
    if (
      url.hash.startsWith('#data=') ||
      url.hash.startsWith('#share=') ||
      url.hash.startsWith('#tourny=') ||
      url.hash.startsWith('#tourney=') ||
      url.hash.startsWith('#live=') ||
      url.hash.startsWith('#/overlay') ||
      url.hash.startsWith('#overlay')
    ) {
      url.hash = '';
    }
    const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    // Ignore history errors on file://
  }
}

const DEVICE_KEY_STORAGE = 'tournycalc_device_key_v1';
const DEVICE_RECEIPT_PREFIX = 'tournycalc_reg_receipt_v1_';

export interface DeviceRegistrationReceipt {
  registrationId: string;
  assignedSlot: number;
  teamName: string;
  tag: string;
  players: string[];
  playerLoadouts?: Record<string, PlayerSkillLoadout>;
  editPin?: string;
  createdAt: string;
}

export function getOrCreateDeviceKey(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY_STORAGE);
    if (existing && /^[a-zA-Z0-9_-]{6,80}$/.test(existing)) {
      return existing;
    }
    const created = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(DEVICE_KEY_STORAGE, created);
    return created;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function getDeviceRegistrationReceipt(
  tourneyId: string
): DeviceRegistrationReceipt | null {
  if (!tourneyId) return null;
  try {
    const raw = localStorage.getItem(`${DEVICE_RECEIPT_PREFIX}${tourneyId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DeviceRegistrationReceipt>;
    if (
      parsed &&
      typeof parsed.assignedSlot === 'number' &&
      typeof parsed.teamName === 'string'
    ) {
      return {
        registrationId: String(parsed.registrationId || ''),
        assignedSlot: parsed.assignedSlot,
        teamName: parsed.teamName,
        tag: String(parsed.tag || ''),
        players: Array.isArray(parsed.players)
          ? parsed.players.map(String)
          : [],
        ...(parsed.playerLoadouts &&
        typeof parsed.playerLoadouts === 'object' &&
        !Array.isArray(parsed.playerLoadouts)
          ? { playerLoadouts: parsed.playerLoadouts }
          : {}),
        ...(typeof parsed.editPin === 'string' &&
        /^\d{4}$/.test(parsed.editPin)
          ? { editPin: parsed.editPin }
          : {}),
        createdAt: String(parsed.createdAt || new Date().toISOString()),
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function saveDeviceRegistrationReceipt(
  tourneyId: string,
  receipt: DeviceRegistrationReceipt
): void {
  if (!tourneyId) return;
  try {
    localStorage.setItem(
      `${DEVICE_RECEIPT_PREFIX}${tourneyId}`,
      JSON.stringify(receipt)
    );
  } catch {
    // Ignore storage write errors
  }
}

export function buildRegistrationWhatsAppUrl(
  tournament: Tournament,
  openSlots: number,
  regUrl: string
): string {
  const safeOpen = Math.max(0, Math.round(openSlots));
  const text = `Register your squad for ${tournament.name}! Open slots remaining: ${safeOpen}\n\n${regUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildTopStandingsSummary(
  tournament: Tournament,
  standings: TeamStanding[],
  maxRows = 10
): string {
  const scoped = getScopedTeamsAndMatches(tournament);
  const activeMatches = scoped.matches.filter(isMatchActive).length;
  const rows = computePosterRows(tournament, standings).slice(0, maxRows);

  const lines: string[] = [
    `${tournament.name.toUpperCase()} (${scoped.group?.name || tournament.stage})`,
    `Matches Scored: ${activeMatches} | Rules: ${tournament.rules.killPoints} pt/kill`,
    '',
    'TOP STANDINGS:',
  ];

  if (rows.length === 0) {
    lines.push('No squads scored yet.');
  } else {
    for (const r of rows) {
      const tag = r.team.tag ? `[${r.team.tag}] ` : '';
      lines.push(
        `#${r.rank} ${tag}${r.displayName} — ${r.total} pts (${r.booyah}W · ${r.kills} KP · ${r.place} PP)`
      );
    }
    if (standings.length > rows.length) {
      lines.push(
        `...and ${standings.length - rows.length} more squads in full table.`
      );
    }
  }

  return lines.join('\n');
}

export function buildWhatsAppShareUrl(
  tournament: Tournament,
  standings: TeamStanding[],
  shareUrl?: string
): string {
  const targetUrl = shareUrl || buildTournamentShareUrl(tournament);
  const isLive =
    targetUrl.includes('live=') || targetUrl.includes('mode=view');
  const summary = buildTopStandingsSummary(tournament, standings, 8);
  const label = isLive
    ? 'Open LIVE Auto-Updating Standings & Match History:'
    : 'Open Full Points Table & Match History:';
  const text = `${summary}\n\n${label}\n${targetUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildGmailComposeUrl(
  tournament: Tournament,
  standings: TeamStanding[],
  linkedAccount: GmailLinkedAccount | null,
  cloudEmail?: string | null,
  shareUrlOverride?: string
): string {
  const shareUrl = shareUrlOverride || buildTournamentShareUrl(tournament);
  const isLive =
    shareUrl.includes('live=') || shareUrl.includes('mode=view');
  const standingsText = buildTopStandingsSummary(tournament, standings, 10);
  const organizerLine = linkedAccount
    ? `Host: ${linkedAccount.displayName} (${linkedAccount.email}) | Organizer ID: ${linkedAccount.organizerId}`
    : cloudEmail
      ? `Host: ${cloudEmail}`
      : 'Host: Tourny Calc Organizer';

  const subject = `${tournament.name} (${tournament.stage}) — Live Standings`;
  const body = [
    standingsText,
    '',
    organizerLine,
    '',
    isLive
      ? 'Open LIVE Auto-Updating Standings & Match History:'
      : 'Open Interactive Points Table & Match History:',
    shareUrl,
    '',
    'Powered by D.A.G · Tourny Calc',
  ].join('\n');

  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    su: subject,
    body,
  });

  return `https://mail.google.com/mail/?${params.toString()}`;
}
