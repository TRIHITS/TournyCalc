import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { db, isFirebaseConfigured } from '../firebase';
import {
  BroadcastAliveShape,
  BroadcastOverlayBgMode,
  BroadcastOverlayLayout,
  BroadcastOverlayState,
  BroadcastPlayerAliveState,
  BroadcastPlayerSlots,
  MatchRecord,
  Team,
  TeamStanding,
  Tournament,
} from '../types/tournament';
import { getScopedTeamsAndMatches } from './scoring';

export const BROADCAST_OVERLAY_STORAGE_KEY_PREFIX = 'tournycalc_broadcast_overlay_v1_';

export const DEFAULT_ALIVE_SLOTS: BroadcastPlayerSlots = [
  'alive',
  'alive',
  'alive',
  'alive',
];

export const DEFAULT_BROADCAST_OVERLAY_STATE: BroadcastOverlayState = {
  layout: 1,
  aliveShape: 'heart',
  activeMatchId: '',
  aliveByTeam: {},
  fxVines: true,
  fxDragon: true,
  fxCyber: true,
  fxRetro: false,
  auraColor: '#10b981',
  petalTint: '#ff6b9d',
  casterName: 'CASTER / HOST',
  socialText: 'FOLLOW NOW FB / YT / IG',
  bgMode: 'transparent',
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (HEX_COLOR_RE.test(trimmed)) return trimmed.toLowerCase();
  }
  return fallback;
}

export function sanitizeAliveShape(value: unknown): BroadcastAliveShape {
  if (
    value === 'heart' ||
    value === 'diamond' ||
    value === 'shield' ||
    value === 'helmet'
  ) {
    return value;
  }
  return 'heart';
}

export function sanitizeOverlayLayout(value: unknown): BroadcastOverlayLayout {
  if (value === 2 || value === '2') return 2;
  if (value === 3 || value === '3') return 3;
  return 1;
}

export function sanitizeOverlayBgMode(value: unknown): BroadcastOverlayBgMode {
  return value === 'green' ? 'green' : 'transparent';
}

export function sanitizePlayerAliveState(
  value: unknown
): BroadcastPlayerAliveState {
  if (value === 'knocked' || value === 'eliminated') return value;
  return 'alive';
}

export function sanitizeAliveSlots(value: unknown): BroadcastPlayerSlots {
  if (Array.isArray(value) && value.length === 4) {
    return [
      sanitizePlayerAliveState(value[0]),
      sanitizePlayerAliveState(value[1]),
      sanitizePlayerAliveState(value[2]),
      sanitizePlayerAliveState(value[3]),
    ];
  }
  return [...DEFAULT_ALIVE_SLOTS] as BroadcastPlayerSlots;
}

export function sanitizeAliveByTeamMap(
  raw: unknown
): Record<string, BroadcastPlayerSlots> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw as Record<string, unknown>);
  const out: Record<string, BroadcastPlayerSlots> = {};
  let count = 0;
  for (const [teamId, slots] of entries) {
    if (count >= 64) break;
    const cleanId = teamId.trim();
    if (!cleanId || !/^[a-zA-Z0-9_-]{1,128}$/.test(cleanId)) continue;
    out[cleanId] = sanitizeAliveSlots(slots);
    count += 1;
  }
  return out;
}

export function sanitizeBroadcastOverlayState(
  raw: unknown,
  fallback?: Partial<BroadcastOverlayState>
): BroadcastOverlayState {
  const base: BroadcastOverlayState = {
    ...DEFAULT_BROADCAST_OVERLAY_STATE,
    ...fallback,
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...base,
      aliveByTeam: sanitizeAliveByTeamMap(base.aliveByTeam),
    };
  }
  const d = raw as Record<string, unknown>;
  const casterRaw =
    typeof d.casterName === 'string' ? d.casterName.trim() : base.casterName;
  const socialRaw =
    typeof d.socialText === 'string' ? d.socialText.trim() : base.socialText;
  const matchIdRaw =
    typeof d.activeMatchId === 'string'
      ? d.activeMatchId.trim().slice(0, 128)
      : base.activeMatchId;

  return {
    layout: d.layout !== undefined ? sanitizeOverlayLayout(d.layout) : base.layout,
    aliveShape:
      d.aliveShape !== undefined
        ? sanitizeAliveShape(d.aliveShape)
        : base.aliveShape,
    activeMatchId: matchIdRaw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
    aliveByTeam:
      d.playerStatuses !== undefined
        ? sanitizeAliveByTeamMap(d.playerStatuses)
        : d.aliveByTeam !== undefined
          ? sanitizeAliveByTeamMap(d.aliveByTeam)
          : sanitizeAliveByTeamMap(base.aliveByTeam),
    fxVines: typeof d.fxVines === 'boolean' ? d.fxVines : base.fxVines,
    fxDragon: typeof d.fxDragon === 'boolean' ? d.fxDragon : base.fxDragon,
    fxCyber: typeof d.fxCyber === 'boolean' ? d.fxCyber : base.fxCyber,
    fxRetro: typeof d.fxRetro === 'boolean' ? d.fxRetro : base.fxRetro,
    auraColor:
      d.auraColor !== undefined
        ? sanitizeHexColor(d.auraColor, base.auraColor)
        : base.auraColor,
    petalTint:
      d.petalTint !== undefined
        ? sanitizeHexColor(d.petalTint, base.petalTint)
        : base.petalTint,
    casterName: (casterRaw || 'CASTER / HOST').slice(0, 40),
    socialText: (socialRaw || 'FOLLOW NOW FB / YT / IG').slice(0, 80),
    bgMode:
      d.bgMode !== undefined
        ? sanitizeOverlayBgMode(d.bgMode)
        : base.bgMode,
  };
}

export function loadLocalBroadcastOverlayState(
  tournamentKey: string,
  defaultShape?: BroadcastAliveShape
): BroadcastOverlayState {
  const fallback: Partial<BroadcastOverlayState> = defaultShape
    ? { aliveShape: defaultShape }
    : {};
  try {
    const raw = localStorage.getItem(
      `${BROADCAST_OVERLAY_STORAGE_KEY_PREFIX}${tournamentKey}`
    );
    if (!raw) return sanitizeBroadcastOverlayState(null, fallback);
    return sanitizeBroadcastOverlayState(JSON.parse(raw), fallback);
  } catch {
    return sanitizeBroadcastOverlayState(null, fallback);
  }
}

export function saveLocalBroadcastOverlayState(
  tournamentKey: string,
  state: BroadcastOverlayState
): void {
  try {
    localStorage.setItem(
      `${BROADCAST_OVERLAY_STORAGE_KEY_PREFIX}${tournamentKey}`,
      JSON.stringify(sanitizeBroadcastOverlayState(state))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export interface BroadcastStandingRow12 {
  rank: number;
  team: Team;
  tag: string;
  liveKills: number;
  totalKills: number;
  totalPoints: number;
  booyahs: number;
  /** Exact ordered 1-to-1 slots: [statusP1, statusP2, statusP3, statusP4] */
  playerStatuses: BroadcastPlayerSlots;
  /** Exact ordered 1-to-1 player IGNs matching playerStatuses indices 0..3 */
  playerNames: [string, string, string, string];
  /** Legacy alias kept equal to playerStatuses */
  aliveSlots: BroadcastPlayerSlots;
  isWiped: boolean;
}

export function getOrderedSquadPlayerNames(team: Team): [string, string, string, string] {
  const list = Array.isArray(team.players) ? team.players : [];
  return [
    list[0]?.trim() || 'Player 1',
    list[1]?.trim() || 'Player 2',
    list[2]?.trim() || 'Player 3',
    list[3]?.trim() || 'Player 4',
  ];
}

export function resolveActiveOverlayMatch(
  tournament: Tournament,
  preferredMatchId?: string
): MatchRecord | null {
  const scoped = getScopedTeamsAndMatches(tournament);
  if (scoped.matches.length === 0) return null;
  if (preferredMatchId) {
    const found = scoped.matches.find((m) => m.id === preferredMatchId);
    if (found) return found;
  }
  return scoped.matches[scoped.matches.length - 1] ?? null;
}

export function computeOverlayStandings12(
  tournament: Tournament,
  standings: TeamStanding[],
  activeMatchId: string,
  playerStatusesMap: Record<string, BroadcastPlayerSlots>
): BroadcastStandingRow12[] {
  const match = resolveActiveOverlayMatch(tournament, activeMatchId);
  const rows: BroadcastStandingRow12[] = [];

  for (let i = 0; i < standings.length && rows.length < 12; i += 1) {
    const st = standings[i];
    const matchEntry = match?.entries?.[st.team.id];
    const liveKills =
      matchEntry && typeof matchEntry.kills === 'number'
        ? Math.max(0, matchEntry.kills)
        : 0;
    const rawSlots = playerStatusesMap[st.team.id];
    const playerStatuses = rawSlots
      ? sanitizeAliveSlots(rawSlots)
      : ([...DEFAULT_ALIVE_SLOTS] as BroadcastPlayerSlots);
    const isWiped = playerStatuses.every((s) => s === 'eliminated');
    const cleanTag = (st.team.tag || st.team.name || `T${st.team.slot}`)
      .trim()
      .slice(0, 6)
      .toUpperCase();

    rows.push({
      rank: i + 1,
      team: st.team,
      tag: cleanTag,
      liveKills,
      totalKills: st.totalKills,
      totalPoints: st.totalPts,
      booyahs: st.booyahs,
      playerStatuses,
      playerNames: getOrderedSquadPlayerNames(st.team),
      aliveSlots: playerStatuses,
      isWiped,
    });
  }

  return rows;
}

export function countTeamsAlive(rows: BroadcastStandingRow12[]): number {
  return rows.filter((r) => !r.isWiped).length;
}

export function serializeOverlayStateKey(state: BroadcastOverlayState): string {
  const s = sanitizeBroadcastOverlayState(state);
  const sortedTeams: Record<string, BroadcastPlayerSlots> = {};
  for (const key of Object.keys(s.aliveByTeam).sort()) {
    sortedTeams[key] = s.aliveByTeam[key];
  }
  return JSON.stringify({
    l: s.layout,
    a: s.aliveShape,
    m: s.activeMatchId,
    t: sortedTeams,
    v: s.fxVines,
    d: s.fxDragon,
    c: s.fxCyber,
    r: s.fxRetro,
    au: s.auraColor,
    pt: s.petalTint,
    cn: s.casterName,
    so: s.socialText,
    bg: s.bgMode,
  });
}

function buildCompactFirestorePayload(
  shareId: string,
  state: BroadcastOverlayState,
  lastOperatorProofId?: string
): Record<string, unknown> {
  const clean = sanitizeBroadcastOverlayState(state);
  const payload: Record<string, unknown> = {
    shareId,
    layout: clean.layout,
    aliveShape: clean.aliveShape,
    activeMatchId: clean.activeMatchId,
    playerStatuses: clean.aliveByTeam,
    aliveByTeam: clean.aliveByTeam,
    fxVines: clean.fxVines,
    fxDragon: clean.fxDragon,
    fxCyber: clean.fxCyber,
    fxRetro: clean.fxRetro,
    auraColor: clean.auraColor,
    petalTint: clean.petalTint,
    casterName: clean.casterName,
    socialText: clean.socialText,
    bgMode: clean.bgMode,
    updatedAt: serverTimestamp(),
  };
  if (lastOperatorProofId) {
    payload.lastOperatorProofId = lastOperatorProofId;
  }
  return payload;
}

export function subscribeBroadcastOverlayState(
  shareId: string,
  onUpdate: (state: BroadcastOverlayState) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseConfigured || !shareId) {
    return () => {};
  }
  const ref = doc(db, 'liveShares', shareId, 'overlay', 'state');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      onUpdate(sanitizeBroadcastOverlayState(snap.data()));
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function pushBroadcastOverlayState(params: {
  shareId: string;
  state: BroadcastOverlayState;
  operatorKey?: string | null;
}): Promise<void> {
  const { shareId, state, operatorKey } = params;
  if (!isFirebaseConfigured || !shareId) return;
  const overlayRef = doc(db, 'liveShares', shareId, 'overlay', 'state');

  if (operatorKey && operatorKey.length >= 8) {
    const proofRef = doc(collection(db, 'liveShares', shareId, 'operatorProofs'));
    const batch = writeBatch(db);
    batch.set(proofRef, {
      shareId,
      operatorKey,
      usedAt: serverTimestamp(),
    });
    batch.set(
      overlayRef,
      buildCompactFirestorePayload(shareId, state, proofRef.id)
    );
    await batch.commit();
    return;
  }

  await setDoc(overlayRef, buildCompactFirestorePayload(shareId, state));
}

export const LIVE_BROADCAST_ENABLED_MAP_KEY = 'dag_live_broadcast_enabled_v1';

export function loadLiveBroadcastEnabledMap(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(LIVE_BROADCAST_ENABLED_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'boolean') {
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

export function saveLiveBroadcastEnabledMap(map: Record<string, boolean>): void {
  try {
    localStorage.setItem(LIVE_BROADCAST_ENABLED_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export interface LiveOverlayStandingRow {
  rank: number;
  teamId: string;
  slot: number;
  name: string;
  tag: string;
  logoDataUrl?: string;
  kills: number;
  liveKills: number;
  placementPoints: number;
  totalPoints: number;
  booyahs: number;
  matchesPlayed: number;
  playerNames: string[];
  playerStatuses: BroadcastPlayerSlots;
}

export interface LiveOverlayCloudSnapshot {
  exists: boolean;
  fromCache: boolean;
  isLive: boolean;
  updatedAtIso: string | null;
  overlayState: BroadcastOverlayState | null;
  tournament: Partial<Tournament> | null;
  tournamentName: string;
  stage: string;
}

function safeIdString(raw: string, fallback = 'live'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || fallback;
}

function toIsoTimestamp(val: unknown): string | null {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.trim()) return val;
  return null;
}

function clampLogoUrl(logo: unknown, maxBytes: number): string {
  if (typeof logo !== 'string') return '';
  const trimmed = logo.trim();
  if (!trimmed || trimmed.length > maxBytes) return '';
  return trimmed;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function buildLiveOverlayDocPayload(params: {
  overlayId: string;
  ownerId: string;
  tournament: Tournament;
  standings: TeamStanding[];
  overlayState: BroadcastOverlayState;
  isLive: boolean;
  logoMaxBytes?: number;
}): Record<string, unknown> {
  const {
    overlayId,
    ownerId,
    tournament,
    standings,
    overlayState,
    isLive,
    logoMaxBytes = 18000,
  } = params;
  const safeOverlayId = safeIdString(overlayId, 'live');
  const safeOwnerId = safeIdString(ownerId, 'owner');
  const safeTournamentId = safeIdString(tournament.id || safeOverlayId, 'tourn');
  const cleanOverlay = sanitizeBroadcastOverlayState(overlayState);
  const activeMatch = resolveActiveOverlayMatch(
    tournament,
    cleanOverlay.activeMatchId
  );

  const compactTeams = tournament.teams.slice(0, 64).map((t, idx) => {
    const logo = clampLogoUrl(t.logoDataUrl, logoMaxBytes);
    return {
      id: String(t.id || `team-${idx + 1}`).slice(0, 128),
      slot: Number.isFinite(t.slot) ? Math.round(t.slot) : idx + 1,
      name: String(t.name || `Squad ${idx + 1}`).slice(0, 80),
      tag: String(t.tag || '').slice(0, 16),
      players: Array.isArray(t.players)
        ? t.players.slice(0, 6).map((p) => String(p || '').slice(0, 48))
        : [],
      ...(logo ? { logoDataUrl: logo } : {}),
    };
  });

  const compactStandings: LiveOverlayStandingRow[] = standings
    .slice(0, 64)
    .map((st, idx) => {
      const matchEntry = activeMatch?.entries?.[st.team.id];
      const liveKills =
        matchEntry && typeof matchEntry.kills === 'number'
          ? Math.max(0, Math.round(matchEntry.kills))
          : 0;
      const slots = sanitizeAliveSlots(cleanOverlay.aliveByTeam[st.team.id]);
      const logo = clampLogoUrl(st.team.logoDataUrl, logoMaxBytes);
      return {
        rank: idx + 1,
        teamId: String(st.team.id).slice(0, 128),
        slot: Number.isFinite(st.team.slot) ? Math.round(st.team.slot) : idx + 1,
        name: String(st.team.name || `Squad ${idx + 1}`).slice(0, 80),
        tag: String(st.team.tag || '').slice(0, 16),
        ...(logo ? { logoDataUrl: logo } : {}),
        kills: Math.max(0, Math.round(st.totalKills || 0)),
        liveKills,
        placementPoints: Math.max(0, Math.round(st.placementPts || 0)),
        totalPoints: Math.max(0, Math.round(st.totalPts || 0)),
        booyahs: Math.max(0, Math.round(st.booyahs || 0)),
        matchesPlayed: Math.max(0, Math.round(st.matchesPlayed || 0)),
        playerNames: getOrderedSquadPlayerNames(st.team),
        playerStatuses: slots,
      };
    });

  const compactMatches = tournament.matches.slice(0, 40).map((m, idx) => {
    const entries: Record<string, unknown> = {};
    for (const [tid, entry] of Object.entries(m.entries || {})) {
      if (!entry) continue;
      entries[tid] = {
        teamId: String(entry.teamId || tid).slice(0, 128),
        rank:
          entry.rank === null || entry.rank === undefined
            ? null
            : Math.round(entry.rank),
        kills: Math.max(0, Math.round(entry.kills || 0)),
        ...(entry.penaltyPts ? { penaltyPts: Math.round(entry.penaltyPts) } : {}),
        ...(entry.playerKills && typeof entry.playerKills === 'object'
          ? { playerKills: entry.playerKills }
          : {}),
      };
    }
    return {
      id: String(m.id || `match-${idx + 1}`).slice(0, 128),
      number: Number.isFinite(m.number) ? Math.round(m.number) : idx + 1,
      map: String(m.map || 'Bermuda').slice(0, 48),
      groupId: String(m.groupId || 'main').slice(0, 64),
      label: String(m.label || `Match ${idx + 1}`).slice(0, 64),
      entries,
    };
  });

  const safePlacementPoints: Record<string, number> = {};
  if (tournament.rules?.placementPoints) {
    for (const [rank, pts] of Object.entries(tournament.rules.placementPoints)) {
      if (Number.isFinite(Number(pts))) {
        safePlacementPoints[String(rank)] = Math.round(Number(pts));
      }
    }
  }

  return stripUndefinedDeep({
    overlayId: safeOverlayId,
    ownerId: safeOwnerId,
    tournamentId: safeTournamentId,
    tournamentName: String(tournament.name || 'TournyCalc Tournament')
      .trim()
      .slice(0, 120) || 'TournyCalc Tournament',
    stage: String(tournament.stage || 'Live Standings').slice(0, 80),
    format: String(tournament.format || 'br_squads').slice(0, 32),
    isLive: Boolean(isLive),
    activeMatchId: String(activeMatch?.id || cleanOverlay.activeMatchId || '').slice(
      0,
      128
    ),
    activeMatchLabel: String(activeMatch?.label || '').slice(0, 64),
    activeMatchMap: String(activeMatch?.map || '').slice(0, 48),
    rules: {
      presetId: String(tournament.rules?.presetId || 'ffws').slice(0, 32),
      killPoints: Number.isFinite(tournament.rules?.killPoints)
        ? Number(tournament.rules.killPoints)
        : 1,
      booyahBonus: Number.isFinite(tournament.rules?.booyahBonus)
        ? Number(tournament.rules.booyahBonus)
        : 0,
      qualificationCutoff: Number.isFinite(
        tournament.rules?.qualificationCutoff
      )
        ? Math.round(tournament.rules.qualificationCutoff)
        : 6,
      placementPoints: safePlacementPoints,
    },
    teams: compactTeams,
    standings: compactStandings,
    matches: compactMatches,
    layout: cleanOverlay.layout,
    aliveShape: cleanOverlay.aliveShape,
    aliveByTeam: cleanOverlay.aliveByTeam,
    playerStatuses: cleanOverlay.aliveByTeam,
    fxVines: cleanOverlay.fxVines,
    fxDragon: cleanOverlay.fxDragon,
    fxCyber: cleanOverlay.fxCyber,
    fxRetro: cleanOverlay.fxRetro,
    auraColor: cleanOverlay.auraColor,
    petalTint: cleanOverlay.petalTint,
    casterName: cleanOverlay.casterName,
    socialText: cleanOverlay.socialText,
    bgMode: cleanOverlay.bgMode,
  });
}

export function hydrateTournamentFromLiveOverlay(
  data: Record<string, unknown>,
  overlayId: string
): Partial<Tournament> | null {
  const rawTeams = Array.isArray(data.teams) ? data.teams : [];
  if (rawTeams.length === 0) return null;

  const teams: Team[] = rawTeams.map((raw, idx) => {
    const t = (raw || {}) as Record<string, unknown>;
    return {
      id: String(t.id || `team-${idx + 1}`),
      slot: Number(t.slot ?? idx + 1),
      name: String(t.name || `Squad ${idx + 1}`),
      tag: String(t.tag || ''),
      players: Array.isArray(t.players) ? t.players.map(String) : [],
      logoDataUrl: typeof t.logoDataUrl === 'string' ? t.logoDataUrl : '',
    };
  });

  const rawMatches = Array.isArray(data.matches) ? data.matches : [];
  const matches: MatchRecord[] = rawMatches.map((raw, idx) => {
    const m = (raw || {}) as Record<string, unknown>;
    const rawEntries = (m.entries || {}) as Record<string, Record<string, unknown>>;
    const entries: MatchRecord['entries'] = {};
    for (const tm of teams) {
      entries[tm.id] = { teamId: tm.id, rank: null, kills: 0 };
    }
    for (const [tid, e] of Object.entries(rawEntries)) {
      if (!e || typeof e !== 'object') continue;
      entries[tid] = {
        teamId: String(e.teamId || tid),
        rank:
          e.rank === null || e.rank === undefined ? null : Number(e.rank),
        kills: Number(e.kills ?? 0),
        ...(typeof e.penaltyPts === 'number' ? { penaltyPts: e.penaltyPts } : {}),
        ...(e.playerKills && typeof e.playerKills === 'object'
          ? { playerKills: e.playerKills as Record<string, number> }
          : {}),
      };
    }
    const num = Number(m.number ?? idx + 1);
    return {
      id: String(m.id || `match-${idx + 1}`),
      number: num,
      map: String(m.map || 'Bermuda'),
      groupId: String(m.groupId || 'main'),
      label: String(m.label || `Match ${num}`),
      entries,
    };
  });

  const rawRules = (data.rules || {}) as Record<string, unknown>;
  const rawPlacement = (rawRules.placementPoints || {}) as Record<string, unknown>;
  const placementPoints: Record<number, number> = {};
  for (const [k, v] of Object.entries(rawPlacement)) {
    const rk = Number(k);
    const pts = Number(v);
    if (Number.isFinite(rk) && Number.isFinite(pts)) {
      placementPoints[rk] = pts;
    }
  }

  return {
    id: `overlay-preview-${overlayId}`,
    shareId: overlayId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : 'shared',
    name: String(data.tournamentName || 'Live Tournament'),
    stage: String(data.stage || 'Live Standings'),
    format:
      typeof data.format === 'string'
        ? (data.format as Tournament['format'])
        : 'br_squads',
    activeGroupId: 'main',
    groups: [
      {
        id: 'main',
        name: String(data.stage || 'Main Stage'),
        teamIds: teams.map((t) => t.id),
        advanceCount: Number(rawRules.qualificationCutoff ?? 6),
        isFinals: true,
      },
    ],
    teams,
    matches,
    rules: {
      presetId:
        typeof rawRules.presetId === 'string'
          ? (rawRules.presetId as Tournament['rules']['presetId'])
          : 'ffws',
      killPoints: Number(rawRules.killPoints ?? 1),
      booyahBonus: Number(rawRules.booyahBonus ?? 0),
      qualificationCutoff: Number(rawRules.qualificationCutoff ?? 6),
      placementPoints,
    },
    updatedAt: toIsoTimestamp(data.updatedAt) || new Date().toISOString(),
  };
}

export interface OverlayPublishStatus {
  state: 'idle' | 'syncing' | 'live' | 'ended' | 'error' | 'signin_required';
  message: string | null;
  lastSyncedAt: string | null;
  shareId: string;
}

export interface LiveOverlayPublishResult {
  ok: boolean;
  overlayId: string;
  isLive: boolean;
  sizeBytes: number;
  syncedAt: string;
}

export function formatFirebaseErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || 'Unknown error');
  if (code.includes('permission-denied')) {
    return 'Permission denied by Firestore rules. Sign in with the owning Google account or verify your email.';
  }
  if (code.includes('unauthenticated')) {
    return 'Google sign-in session expired. Please sign in again to publish the live overlay.';
  }
  if (code.includes('unavailable') || code.includes('deadline-exceeded')) {
    return 'Cloud connection timed out. Check your internet and tap Retry Sync.';
  }
  if (code.includes('resource-exhausted')) {
    return 'Firestore quota exceeded or payload too large.';
  }
  return msg.slice(0, 180);
}

const knownLiveOverlayIds = new Set<string>();

export async function pushLiveOverlayDoc(params: {
  overlayId: string;
  ownerId: string;
  tournament: Tournament;
  standings: TeamStanding[];
  overlayState: BroadcastOverlayState;
  isLive: boolean;
}): Promise<LiveOverlayPublishResult> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase is not configured in this build.');
  }
  const safeOverlayId = safeIdString(params.overlayId, '');
  if (!safeOverlayId) {
    throw new Error('Missing overlay ID.');
  }

  let payload = buildLiveOverlayDocPayload({
    ...params,
    overlayId: safeOverlayId,
    logoMaxBytes: 18000,
  });
  // Protect against Firestore 1MB document limit when many teams have base64 logos
  let roughSize = 0;
  try {
    roughSize = JSON.stringify(payload).length;
    if (roughSize > 650000) {
      payload = buildLiveOverlayDocPayload({
        ...params,
        overlayId: safeOverlayId,
        logoMaxBytes: 0,
      });
      roughSize = JSON.stringify(payload).length;
    }
  } catch {
    payload = buildLiveOverlayDocPayload({
      ...params,
      overlayId: safeOverlayId,
      logoMaxBytes: 0,
    });
    roughSize = 0;
  }

  const {
    overlayId: _oId,
    ownerId: _owId,
    tournamentId: _tId,
    ...updatable
  } = payload;

  const ref = doc(db, 'live_overlays', safeOverlayId);

  const getErrCode = (err: unknown): string =>
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  const doCreate = async () => {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    knownLiveOverlayIds.add(safeOverlayId);
  };

  const doUpdate = async () => {
    await updateDoc(ref, {
      ...updatable,
      updatedAt: serverTimestamp(),
    });
    knownLiveOverlayIds.add(safeOverlayId);
  };

  const tryUpdateWithCreateFallback = async () => {
    try {
      await doUpdate();
    } catch (updErr) {
      if (getErrCode(updErr).includes('not-found')) {
        knownLiveOverlayIds.delete(safeOverlayId);
        await doCreate();
        return;
      }
      throw updErr;
    }
  };

  const tryCreateWithUpdateFallback = async () => {
    try {
      await doCreate();
    } catch (createErr) {
      const code = getErrCode(createErr);
      if (code.includes('already-exists') || code.includes('permission-denied')) {
        const recheck = await getDocFromServer(ref).catch(() => null);
        if (recheck?.exists()) {
          knownLiveOverlayIds.add(safeOverlayId);
          await doUpdate();
          return;
        }
      }
      throw createErr;
    }
  };

  if (knownLiveOverlayIds.has(safeOverlayId)) {
    await tryUpdateWithCreateFallback();
  } else {
    let existsInStore: boolean | null = null;
    try {
      const serverSnap = await getDocFromServer(ref);
      existsInStore = serverSnap.exists();
    } catch {
      const cachedOrDefault = await getDoc(ref).catch(() => null);
      if (cachedOrDefault) {
        existsInStore = cachedOrDefault.exists();
      }
    }

    if (existsInStore === true) {
      knownLiveOverlayIds.add(safeOverlayId);
      await tryUpdateWithCreateFallback();
    } else {
      await tryCreateWithUpdateFallback();
    }
  }

  return {
    ok: true,
    overlayId: safeOverlayId,
    isLive: Boolean(params.isLive),
    sizeBytes: roughSize,
    syncedAt: new Date().toISOString(),
  };
}

function decodeFirestoreRestValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return String(v.stringValue);
  if ('timestampValue' in v) return String(v.timestampValue);
  if ('arrayValue' in v) {
    const arr = (v.arrayValue as { values?: unknown[] } | undefined)?.values;
    return Array.isArray(arr) ? arr.map(decodeFirestoreRestValue) : [];
  }
  if ('mapValue' in v) {
    const fields = (v.mapValue as { fields?: Record<string, unknown> } | undefined)?.fields;
    const out: Record<string, unknown> = {};
    if (fields && typeof fields === 'object') {
      for (const [k, fv] of Object.entries(fields)) {
        out[k] = decodeFirestoreRestValue(fv);
      }
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreRestDocument(
  json: unknown
): Record<string, unknown> | null {
  if (!json || typeof json !== 'object') return null;
  const fields = (json as { fields?: Record<string, unknown> }).fields;
  if (!fields || typeof fields !== 'object') return null;
  const out: Record<string, unknown> = {};
  for (const [k, fv] of Object.entries(fields)) {
    out[k] = decodeFirestoreRestValue(fv);
  }
  return out;
}

export interface LiveOverlayRestProbeResult {
  status: 'found' | 'not_found' | 'error';
  data?: Record<string, unknown>;
  errorMessage?: string;
}

async function fetchPublicFirestoreDocViaRest(
  collectionName: 'live_overlays' | 'liveShares',
  docId: string
): Promise<LiveOverlayRestProbeResult> {
  const safeId = safeIdString(docId, '');
  if (!safeId) return { status: 'not_found' };
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  if (!projectId) {
    return { status: 'error', errorMessage: 'Missing Firebase project ID.' };
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${collectionName}/${encodeURIComponent(safeId)}`;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (res.status === 404) {
      return { status: 'not_found' };
    }
    if (!res.ok) {
      return {
        status: 'error',
        errorMessage: `Firestore returned HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as unknown;
    const data = decodeFirestoreRestDocument(json);
    if (!data) {
      return { status: 'not_found' };
    }
    return { status: 'found', data };
  } catch (err) {
    return {
      status: 'error',
      errorMessage: formatFirebaseErrorMessage(err),
    };
  }
}

export async function fetchLiveOverlayDocFromServer(
  overlayId: string
): Promise<
  | {
      status: 'found';
      source: 'live_overlays' | 'liveShares';
      isLive: boolean;
      updatedAtIso: string | null;
      overlayState: BroadcastOverlayState | null;
      tournament: Partial<Tournament> | null;
      tournamentName: string;
      stage: string;
    }
  | { status: 'not_found' }
  | { status: 'error'; errorMessage: string }
> {
  const safeOverlayId = safeIdString(overlayId, '');
  if (!safeOverlayId) return { status: 'not_found' };

  const probeOverlay = await fetchPublicFirestoreDocViaRest(
    'live_overlays',
    safeOverlayId
  );
  if (probeOverlay.status === 'found' && probeOverlay.data) {
    const data = probeOverlay.data;
    return {
      status: 'found',
      source: 'live_overlays',
      isLive: data.isLive !== false,
      updatedAtIso: toIsoTimestamp(data.updatedAt),
      overlayState: sanitizeBroadcastOverlayState(data),
      tournament: hydrateTournamentFromLiveOverlay(data, safeOverlayId),
      tournamentName:
        typeof data.tournamentName === 'string' ? data.tournamentName : '',
      stage: typeof data.stage === 'string' ? data.stage : '',
    };
  }

  const probeShare = await fetchPublicFirestoreDocViaRest(
    'liveShares',
    safeOverlayId
  );
  if (probeShare.status === 'found' && probeShare.data) {
    const data = probeShare.data;
    return {
      status: 'found',
      source: 'liveShares',
      isLive: data.isLive !== false,
      updatedAtIso: toIsoTimestamp(data.updatedAt),
      overlayState: null,
      tournament: data as Partial<Tournament>,
      tournamentName: typeof data.name === 'string' ? data.name : '',
      stage: typeof data.stage === 'string' ? data.stage : '',
    };
  }

  if (probeOverlay.status === 'error' || probeShare.status === 'error') {
    return {
      status: 'error',
      errorMessage:
        probeOverlay.errorMessage ||
        probeShare.errorMessage ||
        'Could not reach Firestore.',
    };
  }

  return { status: 'not_found' };
}

export function subscribeLiveOverlayDoc(
  overlayId: string,
  onResult: (snap: LiveOverlayCloudSnapshot) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseConfigured || !overlayId) {
    return () => {};
  }
  const safeOverlayId = safeIdString(overlayId, '');
  if (!safeOverlayId) return () => {};

  const ref = doc(db, 'live_overlays', safeOverlayId);
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists()) {
        onResult({
          exists: false,
          fromCache: snap.metadata.fromCache,
          isLive: false,
          updatedAtIso: null,
          overlayState: null,
          tournament: null,
          tournamentName: '',
          stage: '',
        });
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const isLive = data.isLive !== false;
      onResult({
        exists: true,
        fromCache: snap.metadata.fromCache,
        isLive,
        updatedAtIso: toIsoTimestamp(data.updatedAt),
        overlayState: sanitizeBroadcastOverlayState(data),
        tournament: hydrateTournamentFromLiveOverlay(data, safeOverlayId),
        tournamentName:
          typeof data.tournamentName === 'string' ? data.tournamentName : '',
        stage: typeof data.stage === 'string' ? data.stage : '',
      });
    },
    (err) => {
      onError?.(err);
    }
  );
}

