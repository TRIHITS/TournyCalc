import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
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
