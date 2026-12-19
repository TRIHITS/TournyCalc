import { initializeApp } from 'firebase/app';
import {
  ConfirmationResult,
  getAuth,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  type Firestore,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { Tournament } from './types/tournament';
import { isOfflineReviewBuild, isStaticBundle } from './utils/platform';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    !String(firebaseConfig.apiKey).includes('YOUR_') &&
    !String(firebaseConfig.projectId).includes('YOUR_')
);

const app = initializeApp(firebaseConfig);

let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
      experimentalForceLongPolling: true,
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  try {
    dbInstance = initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = dbInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export { RecaptchaVerifier, signInWithPhoneNumber };
export type { ConfirmationResult };

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isFirestoreOfflineError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  if (code === 'unavailable' || code === 'failed-precondition') {
    return true;
  }
  const msg = (
    error instanceof Error ? error.message : String(error)
  ).toLowerCase();
  return (
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes("backend didn't respond") ||
    msg.includes('network request failed') ||
    msg.includes('failed to fetch')
  );
}

async function testConnection() {
  if (
    isOfflineReviewBuild() ||
    isStaticBundle() ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return;
    }
  }
}

void testConnection();

const utf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

export function clampUtf8Bytes(input: unknown, maxBytes: number): string {
  const str = String(input ?? '');
  if (maxBytes <= 0 || !str) return '';
  if (!utf8Encoder) return str.slice(0, maxBytes);
  if (utf8Encoder.encode(str).length <= maxBytes) return str;
  let totalBytes = 0;
  let out = '';
  for (const ch of str) {
    const chBytes = utf8Encoder.encode(ch).length;
    if (totalBytes + chBytes > maxBytes) break;
    out += ch;
    totalBytes += chBytes;
  }
  return out;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined && !(typeof v === 'number' && !Number.isFinite(v))) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Normalizes tournament payload fields to satisfy firebase-blueprint.json bounds and Firestore's 1MB limit.
 */
export function sanitizeTournamentPayload(
  tournament: Tournament,
  ownerId: string
): Record<string, unknown> {
  const safeId =
    clampUtf8Bytes(
      String(tournament.id || 'tournament').replace(/[^a-zA-Z0-9_-]/g, '-'),
      128
    ) || 'tournament';
  const safeOwnerId = clampUtf8Bytes(ownerId, 128);
  const rawScrim = Number(tournament.poster?.customBgScrim ?? 40);
  const safeScrim = Math.max(
    0,
    Math.min(100, Number.isFinite(rawScrim) ? Math.round(rawScrim) : 40)
  );
  const safeTitle =
    clampUtf8Bytes(
      String(
        tournament.poster?.title || tournament.name || 'Untitled Tournament'
      ).trim() || 'Untitled Tournament',
      120
    ) || 'Untitled Tournament';
  const safeSubtitle =
    clampUtf8Bytes(
      String(tournament.poster?.subtitle || 'OVERALL STANDINGS').trim() ||
        'OVERALL STANDINGS',
      140
    ) || 'OVERALL STANDINGS';

  const cleanPoster: Record<string, unknown> = {
    title: safeTitle,
    subtitle: safeSubtitle,
    organizer: clampUtf8Bytes(tournament.poster?.organizer || '', 80),
    theme: clampUtf8Bytes(tournament.poster?.theme || 'inferno', 40) || 'inferno',
    customBgScrim: safeScrim,
    showBooyah: Boolean(tournament.poster?.showBooyah),
    showBreakdown: Boolean(tournament.poster?.showBreakdown),
    showMatches: Boolean(tournament.poster?.showMatches),
    showCutoffLine: Boolean(tournament.poster?.showCutoffLine),
    showLogos: Boolean(tournament.poster?.showLogos ?? true),
  };

  const rawBgDataUrl =
    typeof tournament.poster?.customBgDataUrl === 'string'
      ? tournament.poster.customBgDataUrl
      : '';
  cleanPoster.customBgDataUrl =
    rawBgDataUrl &&
    (utf8Encoder ? utf8Encoder.encode(rawBgDataUrl).length : rawBgDataUrl.length) <= 590000
      ? rawBgDataUrl
      : '';

  const rawPosterLogo =
    typeof tournament.poster?.posterLogoDataUrl === 'string'
      ? tournament.poster.posterLogoDataUrl
      : '';
  cleanPoster.posterLogoDataUrl =
    rawPosterLogo &&
    (utf8Encoder ? utf8Encoder.encode(rawPosterLogo).length : rawPosterLogo.length) <= 240000
      ? rawPosterLogo
      : '';

  if (
    tournament.poster?.posterMode &&
    ['standings', 'slots', 'mvp', 'champions'].includes(
      tournament.poster.posterMode
    )
  ) {
    cleanPoster.posterMode = tournament.poster.posterMode;
  }
  if (typeof tournament.poster?.backdropId === 'string') {
    cleanPoster.backdropId = clampUtf8Bytes(tournament.poster.backdropId, 80);
  }
  if (typeof tournament.poster?.layoutId === 'string') {
    cleanPoster.layoutId = clampUtf8Bytes(tournament.poster.layoutId, 80);
  }
  if (typeof tournament.poster?.autoMatchDesign === 'boolean') {
    cleanPoster.autoMatchDesign = tournament.poster.autoMatchDesign;
  }
  if (typeof tournament.poster?.autoContrastDarkText === 'boolean') {
    cleanPoster.autoContrastDarkText = tournament.poster.autoContrastDarkText;
  }
  if (isPlainRecord(tournament.poster?.customColors)) {
    const cc = tournament.poster.customColors;
    const rawCardOpacity = Number(cc.cardOpacity);
    cleanPoster.customColors = {
      presetId: clampUtf8Bytes(cc.presetId || 'auto', 24) || 'auto',
      primaryAccent: clampUtf8Bytes(cc.primaryAccent || '#f59e0b', 32) || '#f59e0b',
      secondaryGlow: clampUtf8Bytes(cc.secondaryGlow || '#fb923c', 32) || '#fb923c',
      cardSurfaceTint: clampUtf8Bytes(cc.cardSurfaceTint || '#111827', 32) || '#111827',
      cardOpacity: Math.max(
        0,
        Math.min(100, Number.isFinite(rawCardOpacity) ? rawCardOpacity : 82)
      ),
    };
  }
  if (typeof tournament.poster?.characterCutoutDataUrl === 'string') {
    const rawCutout = tournament.poster.characterCutoutDataUrl;
    if (
      (utf8Encoder ? utf8Encoder.encode(rawCutout).length : rawCutout.length) <= 290000
    ) {
      cleanPoster.characterCutoutDataUrl = rawCutout;
    }
  }
  if (typeof tournament.poster?.customGlbUrl === 'string') {
    cleanPoster.customGlbUrl = clampUtf8Bytes(tournament.poster.customGlbUrl, 2000);
  }
  const sanitizeFiltersMap = (
    rawFilters: unknown,
    fallbackBrightness = 0
  ): Record<string, unknown> => {
    const rf = isPlainRecord(rawFilters) ? rawFilters : {};
    const num = (v: unknown, def: number, min: number, max: number) => {
      const n = Number(v);
      return Math.max(min, Math.min(max, Number.isFinite(n) ? Math.round(n) : def));
    };
    return {
      brightness: num(rf.brightness, fallbackBrightness, -100, 100),
      contrast: num(rf.contrast, 0, -100, 100),
      saturation: num(rf.saturation, 0, -100, 100),
      blur: num(rf.blur, 0, 0, 100),
      sepia: Boolean(rf.sepia),
      removeBg: Boolean(rf.removeBg),
      removeBgColor: clampUtf8Bytes(rf.removeBgColor || '#ffffff', 32) || '#ffffff',
      removeBgDistance: num(rf.removeBgDistance, 16, 1, 60),
    };
  };

  if (
    tournament.poster?.customStudio &&
    Array.isArray(tournament.poster.customStudio.blocks)
  ) {
    const cs = tournament.poster.customStudio;
    const aspectRatio =
      cs.aspectRatio === '9:16' || cs.aspectRatio === '16:9'
        ? cs.aspectRatio
        : '1:1';
    const rawBrightness = Number(cs.backdropBrightness);
    const rawVignette = Number(cs.backdropVignette);
    const clampedBrightnessPct = Math.max(
      0,
      Math.min(200, Number.isFinite(rawBrightness) ? rawBrightness : 100)
    );
    cleanPoster.customStudio = {
      coordVersion: 2,
      aspectRatio,
      backdropBrightness: clampedBrightnessPct,
      backdropVignette: Math.max(
        0,
        Math.min(100, Number.isFinite(rawVignette) ? rawVignette : 48)
      ),
      backdropLocked: cs.backdropLocked ?? true,
      backdropFilters: sanitizeFiltersMap(
        cs.backdropFilters,
        clampedBrightnessPct - 100
      ),
      blocks: cs.blocks
        .filter((b) => isPlainRecord(b))
        .slice(0, 40)
        .map((b) => {
          const rawOpacity = Number(b.bgOpacity);
          const rawSkew = Number(b.skewDeg);
          const cleanBlock: Record<string, unknown> = {
            id: clampUtf8Bytes(b.id || '', 64),
            type: clampUtf8Bytes(b.type || 'custom_text', 32) || 'custom_text',
            label: clampUtf8Bytes(b.label || 'Block', 64) || 'Block',
            x: Math.round(Number(b.x) || 0),
            y: Math.round(Number(b.y) || 0),
            width: Math.max(40, Math.round(Number(b.width) || 120)),
            height: Math.max(24, Math.round(Number(b.height) || 48)),
            fontFamily: clampUtf8Bytes(b.fontFamily || 'Rajdhani', 40) || 'Rajdhani',
            textColor: clampUtf8Bytes(b.textColor || '#ffffff', 32) || '#ffffff',
            bgColor: clampUtf8Bytes(b.bgColor || '#0f1320', 32) || '#0f1320',
            bgOpacity: Math.max(
              0,
              Math.min(100, Number.isFinite(rawOpacity) ? rawOpacity : 80)
            ),
            skewDeg: Math.max(
              -25,
              Math.min(25, Number.isFinite(rawSkew) ? rawSkew : 0)
            ),
          };
          if (typeof b.rotationDeg === 'number' && Number.isFinite(b.rotationDeg)) {
            cleanBlock.rotationDeg = Math.round(b.rotationDeg);
          }
          if (typeof b.locked === 'boolean') {
            cleanBlock.locked = b.locked;
          }
          if (typeof b.fontSize === 'number' && Number.isFinite(b.fontSize)) {
            cleanBlock.fontSize = Math.round(b.fontSize);
          }
          if (typeof b.logoSize === 'number' && Number.isFinite(b.logoSize)) {
            cleanBlock.logoSize = Math.round(b.logoSize);
          }
          if (b.logoFit === 'contain' || b.logoFit === 'cover') {
            cleanBlock.logoFit = b.logoFit;
          }
          if (typeof b.textEffect === 'string') {
            cleanBlock.textEffect = clampUtf8Bytes(b.textEffect, 32);
          }
          if (typeof b.accentColor === 'string') {
            cleanBlock.accentColor = clampUtf8Bytes(b.accentColor, 32);
          }
          if (typeof b.text === 'string') {
            cleanBlock.text = clampUtf8Bytes(b.text, 140);
          }
          if (typeof b.slotGridPreset === 'string') {
            cleanBlock.slotGridPreset = clampUtf8Bytes(b.slotGridPreset, 16);
          }
          if (typeof b.mvpCount === 'number' && Number.isFinite(b.mvpCount)) {
            cleanBlock.mvpCount = b.mvpCount;
          }
          if (typeof b.maxRows === 'number' && Number.isFinite(b.maxRows)) {
            cleanBlock.maxRows = Math.round(b.maxRows);
          }
          if (
            b.imageSource === 'cutout' ||
            b.imageSource === 'sticker' ||
            b.imageSource === 'team_logo'
          ) {
            cleanBlock.imageSource = b.imageSource;
          }
          if (typeof b.teamId === 'string') {
            cleanBlock.teamId = clampUtf8Bytes(b.teamId, 64);
          }
          if (typeof b.vsTeamAId === 'string') {
            cleanBlock.vsTeamAId = clampUtf8Bytes(b.vsTeamAId, 64);
          }
          if (typeof b.vsTeamBId === 'string') {
            cleanBlock.vsTeamBId = clampUtf8Bytes(b.vsTeamBId, 64);
          }
          if (typeof b.imageDataUrl === 'string' && b.imageDataUrl) {
            const rawImgBytes = utf8Encoder
              ? utf8Encoder.encode(b.imageDataUrl).length
              : b.imageDataUrl.length;
            if (rawImgBytes <= 280000) {
              cleanBlock.imageDataUrl = b.imageDataUrl;
            }
          }
          if (isPlainRecord(b.imageFilters)) {
            cleanBlock.imageFilters = sanitizeFiltersMap(b.imageFilters);
          }
          return cleanBlock;
        }),
    };
  }

  const cleanTeams = (tournament.teams || [])
    .filter((t) => isPlainRecord(t))
    .slice(0, 64)
    .map((t) => {
      const cleanLoadouts: Record<string, Record<string, unknown>> = {};
      if (isPlainRecord(t.playerLoadouts)) {
        for (const idxKey of ['0', '1', '2', '3', '4', '5']) {
          const rawEntry = (t.playerLoadouts as Record<string, unknown>)[idxKey];
          if (!isPlainRecord(rawEntry)) continue;
          const activeSkill =
            typeof rawEntry.activeSkill === 'string'
              ? clampUtf8Bytes(rawEntry.activeSkill.trim(), 32)
              : '';
          const passiveSkills = Array.isArray(rawEntry.passiveSkills)
            ? rawEntry.passiveSkills
                .slice(0, 3)
                .map((s) => clampUtf8Bytes(String(s || '').trim(), 32))
                .filter(Boolean)
            : [];
          const pet =
            typeof rawEntry.pet === 'string'
              ? clampUtf8Bytes(rawEntry.pet.trim(), 32)
              : '';
          const loadout =
            typeof rawEntry.loadout === 'string'
              ? clampUtf8Bytes(rawEntry.loadout.trim(), 32)
              : '';
          if (activeSkill || passiveSkills.length > 0 || pet || loadout) {
            cleanLoadouts[idxKey] = {
              ...(activeSkill ? { activeSkill } : {}),
              ...(passiveSkills.length > 0 ? { passiveSkills } : {}),
              ...(pet ? { pet } : {}),
              ...(loadout ? { loadout } : {}),
            };
          }
        }
      }
      const cleanRoles: Record<string, string> = {};
      if (isPlainRecord(t.playerRoles)) {
        const validRoles = new Set([
          'Rusher',
          'Sniper',
          'IGL',
          'Bomber',
          'Support',
        ]);
        for (const [pKey, roleVal] of Object.entries(t.playerRoles).slice(0, 8)) {
          const cleanName = clampUtf8Bytes(String(pKey || '').trim(), 40);
          const cleanRole = String(roleVal || '').trim();
          if (cleanName && validRoles.has(cleanRole)) {
            cleanRoles[cleanName] = cleanRole;
          }
        }
      }
      const cleanTeam: Record<string, unknown> = {
        id: clampUtf8Bytes(t.id || '', 64),
        slot: Number.isFinite(Number(t.slot)) ? Number(t.slot) : 1,
        name: clampUtf8Bytes(t.name || '', 80),
        tag: clampUtf8Bytes(t.tag || '', 10),
        igl: clampUtf8Bytes(t.igl || '', 60),
        logoDataUrl: clampUtf8Bytes(t.logoDataUrl || '', 120000),
        players: Array.isArray(t.players)
          ? t.players.slice(0, 6).map((p) => clampUtf8Bytes(p || '', 40))
          : [],
        ...(Object.keys(cleanLoadouts).length > 0
          ? { playerLoadouts: cleanLoadouts }
          : {}),
        ...(Object.keys(cleanRoles).length > 0
          ? { playerRoles: cleanRoles }
          : {}),
      };
      if (typeof t.selfRegistered === 'boolean') {
        cleanTeam.selfRegistered = t.selfRegistered;
      }
      return cleanTeam;
    });

  const safeFormat = ['br_squads', 'multi_group', 'clash_squad', 'solo_duo'].includes(
    tournament.format
  )
    ? tournament.format
    : 'br_squads';

  const rawKillPts = Number(tournament.rules?.killPoints ?? 1);
  const rawBooyahPts = Number(tournament.rules?.booyahBonus ?? 0);
  const rawCutoff = Number(tournament.rules?.qualificationCutoff ?? 6);
  const cleanPlacement: Record<string, number> = {};
  if (isPlainRecord(tournament.rules?.placementPoints)) {
    for (const [rankKey, pts] of Object.entries(tournament.rules.placementPoints)) {
      const n = Number(pts);
      cleanPlacement[String(rankKey)] = Number.isFinite(n) ? n : 0;
    }
  }

  const safeShareId =
    typeof tournament.shareId === 'string' &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(tournament.shareId.trim())
      ? tournament.shareId.trim()
      : undefined;
  const safeOperatorKey =
    typeof tournament.operatorKey === 'string' &&
    tournament.operatorKey.trim().length > 0
      ? clampUtf8Bytes(tournament.operatorKey.trim(), 80)
      : undefined;
  const rawEpoch = Number(tournament.operatorKeyEpoch);
  const safeOperatorEpoch =
    Number.isFinite(rawEpoch) && rawEpoch >= 1
      ? Math.max(1, Math.min(1000000, Math.round(rawEpoch)))
      : 1;

  const payload = stripUndefinedDeep({
    id: safeId,
    ownerId: safeOwnerId,
    ...(safeShareId ? { shareId: safeShareId } : {}),
    ...(safeOperatorKey ? { operatorKey: safeOperatorKey } : {}),
    operatorKeyEpoch: safeOperatorEpoch,
    name:
      clampUtf8Bytes(
        String(tournament.name || '').trim() || 'Untitled Tournament',
        100
      ) || 'Untitled Tournament',
    stage:
      clampUtf8Bytes(
        String(tournament.stage || '').trim() || 'Main Stage',
        80
      ) || 'Main Stage',
    format: safeFormat,
    activeGroupId:
      clampUtf8Bytes(
        String(tournament.activeGroupId || 'main').trim() || 'main',
        64
      ) || 'main',
    groups: (tournament.groups || []).filter((g) => isPlainRecord(g)).slice(0, 16),
    teams: cleanTeams,
    matches: (tournament.matches || []).filter((m) => isPlainRecord(m)).slice(0, 40),
    bracket: (tournament.bracket || []).filter((b) => isPlainRecord(b)).slice(0, 32),
    rules: {
      presetId: clampUtf8Bytes(tournament.rules?.presetId || 'ffws', 32) || 'ffws',
      killPoints: Math.max(0, Math.min(50, Number.isFinite(rawKillPts) ? rawKillPts : 1)),
      booyahBonus: Math.max(0, Math.min(50, Number.isFinite(rawBooyahPts) ? rawBooyahPts : 0)),
      qualificationCutoff: Math.max(
        0,
        Math.min(64, Number.isFinite(rawCutoff) ? rawCutoff : 6)
      ),
      firstBloodEnabled: Boolean(tournament.rules?.firstBloodEnabled),
      placementPoints: cleanPlacement,
    },
    poster: cleanPoster,
    posterOverrides: isPlainRecord(tournament.posterOverrides)
      ? tournament.posterOverrides
      : {},
    registrationOpen: Boolean(tournament.registrationOpen),
    registrationEditsLocked: Boolean(tournament.registrationEditsLocked),
    maxSlots: Math.max(
      2,
      Math.min(
        64,
        Number.isFinite(Number(tournament.maxSlots))
          ? Math.round(Number(tournament.maxSlots))
          : Math.max(12, tournament.teams?.length || 12)
      )
    ),
  });

  const approxBytes = utf8Encoder
    ? utf8Encoder.encode(JSON.stringify(payload)).length
    : JSON.stringify(payload).length;
  if (approxBytes > 920000) {
    throw new Error(
      'Tournament images exceed the 1MB cloud sync limit. Try removing or re-uploading large custom logos/backgrounds.'
    );
  }

  return payload;
}

export function isPlaceholderTeamName(name: string | undefined): boolean {
  const n = String(name || '').trim();
  return !n || /^(Squad|Player|Duo)\s+\d+$/i.test(n);
}

export function computeClaimedSlotsForTournament(
  tournament: Tournament,
  extraClaimedSlots: number[] = []
): number[] {
  const maxSlots = Math.max(
    2,
    Math.min(
      64,
      Number.isFinite(Number(tournament.maxSlots))
        ? Math.round(Number(tournament.maxSlots))
        : Math.max(12, tournament.teams?.length || 12)
    )
  );
  const claimed = new Set<number>();
  for (const t of tournament.teams || []) {
    if (
      t.slot >= 1 &&
      t.slot <= maxSlots &&
      (t.selfRegistered || !isPlaceholderTeamName(t.name))
    ) {
      claimed.add(Math.round(t.slot));
    }
  }
  for (const s of extraClaimedSlots) {
    if (Number.isFinite(s) && s >= 1 && s <= maxSlots) {
      claimed.add(Math.round(s));
    }
  }
  return Array.from(claimed).sort((a, b) => a - b).slice(0, 64);
}

/**
 * Produces a PII-free /liveShares/{shareId} document matching firestore.rules.
 */
export function sanitizeLiveSharePayload(
  tournament: Tournament,
  ownerId: string,
  shareId: string,
  isLive = true,
  extraClaimedSlots: number[] = []
): Record<string, unknown> {
  const safeShareId = shareId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  // Clone tournament without heavy poster backdrop/cutout if needed so live scoreboard stays lightweight
  let basePayload: Record<string, unknown>;
  try {
    basePayload = sanitizeTournamentPayload(tournament, ownerId);
  } catch {
    basePayload = sanitizeTournamentPayload(
      {
        ...tournament,
        poster: {
          ...tournament.poster,
          customBgDataUrl: '',
          characterCutoutDataUrl: '',
        },
      },
      ownerId
    );
  }

  const {
    id: tournamentId,
    ownerId: verifiedOwnerId,
    shareId: _ignoredInternalShareId,
    operatorKey: _neverExposeOperatorKey,
    ...restFields
  } = basePayload;

  const claimedSlots = computeClaimedSlotsForTournament(
    tournament,
    extraClaimedSlots
  );

  return {
    shareId: safeShareId,
    ownerId: verifiedOwnerId,
    tournamentId,
    isLive: Boolean(isLive),
    claimedSlots,
    ...restFields,
  };
}

export async function syncOperatorGrantToCloud(
  shareId: string,
  ownerId: string,
  operatorKey: string,
  epoch: number
): Promise<void> {
  if (!isFirebaseConfigured || !auth.currentUser || auth.currentUser.uid !== ownerId) {
    return;
  }
  const safeShareId = shareId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const safeKey = operatorKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (safeKey.length < 8) return;

  const safeEpoch = Math.max(1, Math.min(1000000, Math.round(epoch || 1)));
  const grantRef = doc(db, 'liveShares', safeShareId, 'operatorGrants', safeKey);
  try {
    const existing = await getDocFromServer(grantRef).catch(() => getDoc(grantRef).catch(() => null));
    if (existing?.exists()) {
      const data = existing.data() as { epoch?: number; active?: boolean };
      if (data.epoch === safeEpoch && data.active === true) return;
      await updateDoc(grantRef, {
        active: true,
        epoch: safeEpoch,
        updatedAt: serverTimestamp(),
      });
      return;
    }
    await setDoc(grantRef, {
      grantKey: safeKey,
      shareId: safeShareId,
      ownerId,
      epoch: safeEpoch,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    throw err;
  }
}

export async function revokeAndRotateOperatorGrantInCloud(params: {
  shareId: string;
  ownerId: string;
  oldOperatorKey?: string;
  newOperatorKey: string;
  newEpoch: number;
}): Promise<void> {
  if (!isFirebaseConfigured || !auth.currentUser || auth.currentUser.uid !== params.ownerId) {
    return;
  }
  const safeShareId = params.shareId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const safeNewKey = params.newOperatorKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const safeOldKey = (params.oldOperatorKey || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const safeEpoch = Math.max(1, Math.min(1000000, Math.round(params.newEpoch || 1)));

  if (safeOldKey && safeOldKey !== safeNewKey && safeOldKey.length >= 8) {
    const oldGrantRef = doc(db, 'liveShares', safeShareId, 'operatorGrants', safeOldKey);
    await deleteDoc(oldGrantRef).catch(async () => {
      await updateDoc(oldGrantRef, {
        active: false,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    });
  }

  if (safeNewKey.length >= 8) {
    const newGrantRef = doc(db, 'liveShares', safeShareId, 'operatorGrants', safeNewKey);
    await setDoc(newGrantRef, {
      grantKey: safeNewKey,
      shareId: safeShareId,
      ownerId: params.ownerId,
      epoch: safeEpoch,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const liveRef = doc(db, 'liveShares', safeShareId);
  await updateDoc(liveRef, {
    operatorKeyEpoch: safeEpoch,
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);
}

export async function verifyOperatorGrantInCloud(
  shareId: string,
  operatorKey: string,
  expectedEpoch?: number
): Promise<{ valid: boolean; active: boolean; epoch: number | null; offline?: boolean }> {
  if (!isFirebaseConfigured) {
    return { valid: true, active: true, epoch: expectedEpoch ?? 1, offline: true };
  }
  const safeShareId = shareId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const safeKey = operatorKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeShareId || safeKey.length < 8) {
    return { valid: false, active: false, epoch: null };
  }
  const grantRef = doc(db, 'liveShares', safeShareId, 'operatorGrants', safeKey);
  try {
    const snap = await getDocFromServer(grantRef).catch(() => getDoc(grantRef));
    if (!snap.exists()) {
      return { valid: false, active: false, epoch: null };
    }
    const data = snap.data() as { active?: boolean; epoch?: number; shareId?: string };
    const epochNum = typeof data.epoch === 'number' ? data.epoch : null;
    const isMatch =
      data.active === true &&
      data.shareId === safeShareId &&
      (expectedEpoch === undefined || epochNum === expectedEpoch);
    return {
      valid: isMatch,
      active: data.active === true,
      epoch: epochNum,
    };
  } catch (err) {
    if (isFirestoreOfflineError(err)) {
      return { valid: true, active: true, epoch: expectedEpoch ?? 1, offline: true };
    }
    return { valid: false, active: false, epoch: null };
  }
}

export async function commitCoAdminLiveUpdate(params: {
  shareId: string;
  operatorKey: string;
  ownerId: string;
  tournament: Tournament;
}): Promise<void> {
  if (!isFirebaseConfigured) {
    throw new Error('OFFLINE_OR_UNCONFIGURED');
  }
  const safeShareId = params.shareId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const safeKey = params.operatorKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeShareId || safeKey.length < 8) {
    throw new Error('INVALID_OPERATOR_KEY');
  }

  const sanitizedLive = sanitizeLiveSharePayload(
    params.tournament,
    params.ownerId || 'shared',
    safeShareId,
    true
  );

  const proofId = `proof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const proofRef = doc(db, 'liveShares', safeShareId, 'operatorProofs', proofId);
  const liveRef = doc(db, 'liveShares', safeShareId);

  const batch = writeBatch(db);
  batch.set(proofRef, {
    shareId: safeShareId,
    operatorKey: safeKey,
    usedAt: serverTimestamp(),
  });
  batch.update(liveRef, {
    activeGroupId: sanitizedLive.activeGroupId,
    groups: sanitizedLive.groups,
    teams: sanitizedLive.teams,
    matches: sanitizedLive.matches,
    bracket: sanitizedLive.bracket,
    poster: sanitizedLive.poster,
    posterOverrides: sanitizedLive.posterOverrides,
    claimedSlots: sanitizedLive.claimedSlots,
    lastOperatorProofId: proofId,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function ensureVerifiedUserParentDoc(): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!isFirebaseConfigured || !currentUser) return false;
  const isVerifiedAuth =
    currentUser.emailVerified === true || Boolean(currentUser.phoneNumber);
  if (!isVerifiedAuth) return false;

  const uid = currentUser.uid;
  const userRef = doc(db, 'users', uid);
  try {
    const serverSnap = await getDocFromServer(userRef).catch(() =>
      getDoc(userRef).catch(() => null)
    );
    if (serverSnap?.exists()) return true;

    const isPhoneOnly = Boolean(currentUser.phoneNumber && !currentUser.email);
    await setDoc(userRef, {
      uid,
      displayName:
        clampUtf8Bytes(
          currentUser.displayName || currentUser.phoneNumber || 'Organizer',
          120
        ) || 'Organizer',
      email: clampUtf8Bytes(currentUser.email || '', 200),
      phoneNumber: clampUtf8Bytes(currentUser.phoneNumber || '', 32),
      authProvider: isPhoneOnly ? 'phone' : 'google',
      photoURL: clampUtf8Bytes(currentUser.photoURL || '', 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    if (isFirestoreOfflineError(err)) return false;
    return false;
  }
}

export async function claimDiscordSyncLink(params: {
  discordId: string;
  username: string;
  isGuest?: boolean;
}): Promise<void> {
  if (!isFirebaseConfigured || !auth.currentUser) {
    return;
  }
  const isVerifiedAuth =
    auth.currentUser.emailVerified === true ||
    Boolean(auth.currentUser.phoneNumber);
  if (!isVerifiedAuth) {
    return;
  }
  const safeDiscordId = clampUtf8Bytes(
    String(params.discordId || '').replace(/[^a-zA-Z0-9_-]/g, ''),
    128
  );
  if (!safeDiscordId) return;

  const safeUsername =
    clampUtf8Bytes(String(params.username || 'Organizer').trim() || 'Organizer', 100) ||
    'Organizer';
  const path = `discordLinks/${safeDiscordId}`;
  const linkRef = doc(db, 'discordLinks', safeDiscordId);

  try {
    const parentReady = await ensureVerifiedUserParentDoc();
    if (!parentReady) return;

    const existing = await getDoc(linkRef).catch(() => null);
    if (existing?.exists()) {
      const data = existing.data() as {
        ownerUid?: string;
        username?: string;
        isGuest?: boolean;
      };
      if (data.ownerUid && data.ownerUid !== auth.currentUser.uid) {
        return;
      }
      if (
        data.username === safeUsername &&
        Boolean(data.isGuest) === Boolean(params.isGuest)
      ) {
        return;
      }
      await updateDoc(linkRef, {
        username: safeUsername,
        isGuest: Boolean(params.isGuest),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(linkRef, {
      discordId: safeDiscordId,
      ownerUid: auth.currentUser.uid,
      username: safeUsername,
      isGuest: Boolean(params.isGuest),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
