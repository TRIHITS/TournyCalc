import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  clampUtf8Bytes,
  computeClaimedSlotsForTournament,
  db,
  isFirestoreOfflineError,
  isPlaceholderTeamName,
} from '../firebase';
import { PRESET_EMBLEMS } from '../data/trihitsAssets';
import {
  PlayerSkillLoadout,
  SquadRegistrationRecord,
  Team,
  Tournament,
} from '../types/tournament';
import { sanitizePlayerLoadoutsMap } from './skillParser';

const LOCAL_REG_STORAGE_PREFIX = 'tournycalc_local_regs_v1_';
const LOCAL_REG_PINS_PREFIX = 'tournycalc_local_reg_pins_v1_';
const ORGANIZER_STORAGE_KEY = 'dropzone_tablecalc_v2';

export function generateFourDigitEditPin(): string {
  try {
    if (
      typeof crypto !== 'undefined' &&
      typeof crypto.getRandomValues === 'function'
    ) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return String(1000 + (buf[0] % 9000));
    }
  } catch {
    // Fallback below
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

function loadLocalPinMap(tourneyId: string): Record<string, string> {
  if (!tourneyId) return {};
  try {
    const raw = localStorage.getItem(`${LOCAL_REG_PINS_PREFIX}${tourneyId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' && /^\d{4}$/.test(v)) {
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

function saveLocalPin(tourneyId: string, regId: string, pin: string): void {
  if (!tourneyId || !regId || !/^\d{4}$/.test(pin)) return;
  try {
    const map = loadLocalPinMap(tourneyId);
    map[regId] = pin;
    localStorage.setItem(
      `${LOCAL_REG_PINS_PREFIX}${tourneyId}`,
      JSON.stringify(map)
    );
  } catch {
    // Ignore storage write errors
  }
}

export function getEffectiveMaxSlots(tournament: Tournament): number {
  const raw = Number(tournament.maxSlots);
  if (Number.isFinite(raw) && raw >= 2) {
    return Math.max(2, Math.min(64, Math.round(raw)));
  }
  return Math.max(12, Math.min(64, tournament.teams?.length || 12));
}

export interface SlotStatusSummary {
  filledCount: number;
  maxSlots: number;
  remainingSlots: number;
  claimedSlotSet: Set<number>;
  nextOpenSlot: number | null;
}

export function countSlotStatus(
  tournament: Tournament,
  pendingRegs: SquadRegistrationRecord[] = []
): SlotStatusSummary {
  const maxSlots = getEffectiveMaxSlots(tournament);
  const extraSlots = [
    ...(Array.isArray(tournament.claimedSlots) ? tournament.claimedSlots : []),
    ...pendingRegs.map((r) => r.assignedSlot),
  ];
  const claimed = computeClaimedSlotsForTournament(
    { ...tournament, maxSlots },
    extraSlots
  );
  const claimedSlotSet = new Set<number>(claimed);

  let nextOpenSlot: number | null = null;
  for (let s = 1; s <= maxSlots; s += 1) {
    if (!claimedSlotSet.has(s)) {
      nextOpenSlot = s;
      break;
    }
  }

  const filledCount = Math.min(maxSlots, claimedSlotSet.size);
  const remainingSlots = Math.max(0, maxSlots - filledCount);

  return {
    filledCount,
    maxSlots,
    remainingSlots,
    claimedSlotSet,
    nextOpenSlot,
  };
}

export function buildTeamsWithRegistrations(
  baseTeams: Team[],
  registrations: SquadRegistrationRecord[],
  contactsMap: Record<string, string> = {},
  maxSlots?: number
): Team[] {
  const sortedRegs = [...registrations].sort(
    (a, b) => a.assignedSlot - b.assignedSlot
  );
  if (sortedRegs.length === 0) return baseTeams;

  const nextTeams = baseTeams.map((t) => ({ ...t }));

  for (const reg of sortedRegs) {
    const slot = Math.max(1, Math.min(64, Math.round(reg.assignedSlot)));
    const iglContact = contactsMap[reg.id] ?? reg.igl ?? '';
    const existingIdx = nextTeams.findIndex((t) => t.slot === slot);
    const fallbackEmblem =
      PRESET_EMBLEMS[(slot - 1) % PRESET_EMBLEMS.length]?.dataUrl || '';
    const logoDataUrl = reg.logoDataUrl || '';
    const regLoadouts = sanitizePlayerLoadoutsMap(reg.playerLoadouts);
    const hasRegLoadouts = Object.keys(regLoadouts).length > 0;

    if (existingIdx >= 0) {
      const existing = nextTeams[existingIdx];
      const nextPlayers =
        reg.players.length > 0 ? [...reg.players] : existing.players;
      const nextLoadouts = hasRegLoadouts
        ? regLoadouts
        : existing.playerLoadouts;
      const playersMatch =
        JSON.stringify(existing.players || []) === JSON.stringify(nextPlayers);
      const loadoutsMatch =
        JSON.stringify(sanitizePlayerLoadoutsMap(existing.playerLoadouts)) ===
        JSON.stringify(sanitizePlayerLoadoutsMap(nextLoadouts));

      // Avoid overwriting if already merged with identical roster, skills & contact
      if (
        existing.selfRegistered &&
        existing.name === reg.name &&
        existing.tag === reg.tag &&
        playersMatch &&
        loadoutsMatch &&
        (!iglContact || existing.igl === iglContact)
      ) {
        continue;
      }

      // Apply updates if this slot belongs to the same registration (name/tag match) or is placeholder/non-selfRegistered
      const isSameRegisteredTeam =
        existing.selfRegistered &&
        (existing.id === reg.id ||
          (existing.name === reg.name && existing.tag === reg.tag));

      if (
        isSameRegisteredTeam ||
        isPlaceholderTeamName(existing.name) ||
        !existing.selfRegistered
      ) {
        nextTeams[existingIdx] = {
          ...existing,
          name: reg.name,
          tag: reg.tag,
          igl: iglContact || existing.igl || '',
          logoDataUrl: logoDataUrl || existing.logoDataUrl || fallbackEmblem,
          players: nextPlayers,
          ...(nextLoadouts && Object.keys(nextLoadouts).length > 0
            ? { playerLoadouts: nextLoadouts }
            : {}),
          selfRegistered: true,
        };
        continue;
      }
      // Existing slot is already occupied by a different non-placeholder team; place in next free slot if needed
      const occupied = new Set(nextTeams.map((t) => t.slot));
      let altSlot = slot;
      const limit = maxSlots ?? 64;
      for (let s = 1; s <= limit; s += 1) {
        if (!occupied.has(s)) {
          altSlot = s;
          break;
        }
      }
      nextTeams.push({
        id: reg.id,
        slot: occupied.has(altSlot) ? nextTeams.length + 1 : altSlot,
        name: reg.name,
        tag: reg.tag,
        igl: iglContact,
        logoDataUrl: logoDataUrl || fallbackEmblem,
        players: [...reg.players],
        ...(hasRegLoadouts ? { playerLoadouts: regLoadouts } : {}),
        selfRegistered: true,
      });
    } else {
      nextTeams.push({
        id: reg.id,
        slot,
        name: reg.name,
        tag: reg.tag,
        igl: iglContact,
        logoDataUrl: logoDataUrl || fallbackEmblem,
        players: [...reg.players],
        ...(hasRegLoadouts ? { playerLoadouts: regLoadouts } : {}),
        selfRegistered: true,
      });
    }
  }

  return nextTeams.sort((a, b) => a.slot - b.slot);
}

export function loadLocalRegistrations(
  tourneyId: string
): SquadRegistrationRecord[] {
  if (!tourneyId) return [];
  try {
    const raw = localStorage.getItem(`${LOCAL_REG_STORAGE_PREFIX}${tourneyId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SquadRegistrationRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalRegistration(
  tourneyId: string,
  record: SquadRegistrationRecord
): void {
  try {
    const existing = loadLocalRegistrations(tourneyId);
    const deduped = existing.filter((r) => r.id !== record.id);
    deduped.push(record);
    localStorage.setItem(
      `${LOCAL_REG_STORAGE_PREFIX}${tourneyId}`,
      JSON.stringify(deduped)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function findLocalTournamentByShareOrId(
  tourneyId: string
): Tournament | null {
  try {
    const raw = localStorage.getItem(ORGANIZER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { tournaments?: Tournament[] };
    if (!Array.isArray(parsed.tournaments)) return null;
    const exact = parsed.tournaments.find((t) => t.id === tourneyId);
    if (exact) return exact;
    const suffixed = parsed.tournaments.find((t) =>
      tourneyId.endsWith(`-${t.id}`)
    );
    return suffixed ?? null;
  } catch {
    return null;
  }
}

function applyRegistrationToLocalOrganizerStorage(
  tourneyId: string,
  record: SquadRegistrationRecord
): void {
  try {
    const raw = localStorage.getItem(ORGANIZER_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      tournaments?: Tournament[];
      activeTournamentId?: string;
    };
    if (!Array.isArray(parsed.tournaments)) return;
    const idx = parsed.tournaments.findIndex(
      (t) => t.id === tourneyId || tourneyId.endsWith(`-${t.id}`)
    );
    if (idx < 0) return;
    const target = parsed.tournaments[idx];
    const nextTeams = buildTeamsWithRegistrations(
      target.teams,
      [record],
      record.igl ? { [record.id]: record.igl } : {},
      getEffectiveMaxSlots(target)
    );
    const nextClaimed = computeClaimedSlotsForTournament(
      { ...target, teams: nextTeams },
      [...(target.claimedSlots || []), record.assignedSlot]
    );
    parsed.tournaments[idx] = {
      ...target,
      teams: nextTeams,
      claimedSlots: nextClaimed,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(ORGANIZER_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage errors
  }
}

export interface SubmitSquadRegistrationParams {
  tourneyId: string;
  tournament: Tournament;
  teamName: string;
  tag: string;
  igl?: string;
  logoDataUrl?: string;
  players: string[];
  playerLoadouts?: Record<string, PlayerSkillLoadout>;
  deviceKey: string;
}

export async function submitPublicSquadRegistration(
  params: SubmitSquadRegistrationParams
): Promise<{
  registration: SquadRegistrationRecord;
  editPin: string;
  usedLocalFallback: boolean;
}> {
  const cleanName =
    clampUtf8Bytes(params.teamName.trim(), 80) || 'Registered Squad';
  const cleanTag =
    clampUtf8Bytes(
      params.tag.trim().toUpperCase() ||
        cleanName.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() ||
        'SQD',
      10
    ) || 'SQD';
  const cleanPlayers = params.players
    .map((p) => clampUtf8Bytes(p.trim(), 40))
    .filter(Boolean)
    .slice(0, 6);
  const safePlayers =
    cleanPlayers.length > 0 ? cleanPlayers : [`${cleanTag} Captain`];
  const cleanLoadouts = sanitizePlayerLoadoutsMap(params.playerLoadouts);
  const hasLoadouts = Object.keys(cleanLoadouts).length > 0;
  const cleanIgl = clampUtf8Bytes((params.igl || '').trim(), 100);
  const cleanLogo =
    params.logoDataUrl && params.logoDataUrl.length <= 120000
      ? params.logoDataUrl
      : '';
  const cleanDeviceKey =
    clampUtf8Bytes(params.deviceKey, 80) || `dev-${Date.now()}`;

  const regId = `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const editPin = generateFourDigitEditPin();
  const liveRef = doc(db, 'liveShares', params.tourneyId);

  try {
    let assignedSlot = 0;

    await runTransaction(db, async (transaction) => {
      const liveSnap = await transaction.get(liveRef);
      if (!liveSnap.exists()) {
        throw new Error('LIVE_SHARE_NOT_FOUND');
      }
      const data = liveSnap.data() as Record<string, unknown>;
      if (data.registrationOpen !== true) {
        throw new Error('Registration is currently closed by the organizer.');
      }
      const maxSlots = Math.max(
        2,
        Math.min(
          64,
          Number.isFinite(Number(data.maxSlots))
            ? Math.round(Number(data.maxSlots))
            : getEffectiveMaxSlots(params.tournament)
        )
      );
      const existingClaimed: number[] = Array.isArray(data.claimedSlots)
        ? data.claimedSlots
            .map((n) => Math.round(Number(n)))
            .filter((n) => Number.isFinite(n) && n >= 1 && n <= maxSlots)
        : [];
      const claimedSet = new Set<number>(existingClaimed);

      let chosen = 0;
      for (let s = 1; s <= maxSlots; s += 1) {
        if (!claimedSet.has(s)) {
          chosen = s;
          break;
        }
      }
      if (!chosen || existingClaimed.length >= maxSlots) {
        throw new Error('All tournament slots are now full.');
      }

      assignedSlot = chosen;
      const nextClaimed = [...existingClaimed, chosen];

      transaction.update(liveRef, {
        claimedSlots: nextClaimed,
        updatedAt: serverTimestamp(),
      });

      const regRef = doc(
        collection(db, 'liveShares', params.tourneyId, 'registrations'),
        regId
      );
      transaction.set(regRef, {
        id: regId,
        shareId: params.tourneyId,
        assignedSlot: chosen,
        name: cleanName,
        tag: cleanTag,
        ...(cleanLogo ? { logoDataUrl: cleanLogo } : {}),
        players: safePlayers,
        ...(hasLoadouts ? { playerLoadouts: cleanLoadouts } : {}),
        deviceKey: cleanDeviceKey,
        createdAt: serverTimestamp(),
      });

      // Write-only PIN verification record (never readable or listable publicly)
      const pinDocRef = doc(
        collection(db, 'liveShares', params.tourneyId, 'editPins'),
        `${regId}_${editPin}`
      );
      transaction.set(pinDocRef, {
        shareId: params.tourneyId,
        registrationId: regId,
        pinSuffix: editPin,
        createdAt: serverTimestamp(),
      });

      if (cleanIgl) {
        const contactRef = doc(
          collection(db, 'liveShares', params.tourneyId, 'contacts'),
          regId
        );
        transaction.set(contactRef, {
          id: regId,
          shareId: params.tourneyId,
          igl: cleanIgl,
          createdAt: serverTimestamp(),
        });
      }
    });

    const record: SquadRegistrationRecord = {
      id: regId,
      shareId: params.tourneyId,
      assignedSlot,
      name: cleanName,
      tag: cleanTag,
      ...(cleanIgl ? { igl: cleanIgl } : {}),
      ...(cleanLogo ? { logoDataUrl: cleanLogo } : {}),
      players: safePlayers,
      ...(hasLoadouts ? { playerLoadouts: cleanLoadouts } : {}),
      deviceKey: cleanDeviceKey,
      createdAt: new Date().toISOString(),
    };
    saveLocalPin(params.tourneyId, regId, editPin);
    return { registration: record, editPin, usedLocalFallback: false };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const canFallbackLocal =
      msg === 'LIVE_SHARE_NOT_FOUND' || isFirestoreOfflineError(err);

    if (!canFallbackLocal) {
      throw err;
    }

    const localTourney =
      findLocalTournamentByShareOrId(params.tourneyId) ?? params.tournament;
    if (localTourney.registrationOpen === false) {
      throw new Error('Registration is currently closed by the organizer.');
    }
    const localRegs = loadLocalRegistrations(params.tourneyId);
    const status = countSlotStatus(localTourney, localRegs);
    if (!status.nextOpenSlot) {
      throw new Error('All tournament slots are now full.');
    }

    const record: SquadRegistrationRecord = {
      id: regId,
      shareId: params.tourneyId,
      assignedSlot: status.nextOpenSlot,
      name: cleanName,
      tag: cleanTag,
      ...(cleanIgl ? { igl: cleanIgl } : {}),
      ...(cleanLogo ? { logoDataUrl: cleanLogo } : {}),
      players: safePlayers,
      ...(hasLoadouts ? { playerLoadouts: cleanLoadouts } : {}),
      deviceKey: cleanDeviceKey,
      createdAt: new Date().toISOString(),
    };

    saveLocalRegistration(params.tourneyId, record);
    saveLocalPin(params.tourneyId, regId, editPin);
    applyRegistrationToLocalOrganizerStorage(params.tourneyId, record);
    return { registration: record, editPin, usedLocalFallback: true };
  }
}

export interface UpdateSquadRegistrationParams {
  tourneyId: string;
  tournament: Tournament;
  registration: SquadRegistrationRecord;
  editPin: string;
  players: string[];
  playerLoadouts?: Record<string, PlayerSkillLoadout>;
}

/**
 * Updates a registered squad's player IGNs and skill loadouts after validating
 * the 4-digit Edit PIN (atomically via write-only editProofs/editPins in Firestore)
 * while the organizer has not locked squad edits.
 */
export async function updatePublicSquadRegistration(
  params: UpdateSquadRegistrationParams
): Promise<{
  registration: SquadRegistrationRecord;
  usedLocalFallback: boolean;
}> {
  if (params.tournament.registrationEditsLocked) {
    throw new Error('Squad edits have been locked by the organizer.');
  }
  const cleanPin = params.editPin.trim();
  if (!/^\d{4}$/.test(cleanPin)) {
    throw new Error('Enter the 4-digit Edit PIN for this squad.');
  }

  const cleanPlayers = params.players
    .map((p) => clampUtf8Bytes(p.trim(), 40))
    .filter(Boolean)
    .slice(0, 6);
  if (cleanPlayers.length === 0) {
    throw new Error('Please keep at least 1 Player IGN.');
  }
  const cleanLoadouts = sanitizePlayerLoadoutsMap(params.playerLoadouts);
  const hasLoadouts = Object.keys(cleanLoadouts).length > 0;
  const regId = params.registration.id;

  const isLocalOnly = loadLocalRegistrations(params.tourneyId).some(
    (r) => r.id === regId
  );

  if (!isLocalOnly) {
    try {
      const proofId = `ep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const proofRef = doc(
        db,
        'liveShares',
        params.tourneyId,
        'editProofs',
        proofId
      );
      const regRef = doc(
        db,
        'liveShares',
        params.tourneyId,
        'registrations',
        regId
      );

      const batch = writeBatch(db);
      batch.set(proofRef, {
        shareId: params.tourneyId,
        registrationId: regId,
        pin: cleanPin,
        usedAt: serverTimestamp(),
      });
      batch.update(regRef, {
        players: cleanPlayers,
        playerLoadouts: cleanLoadouts,
        lastEditProofId: proofId,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const updatedRecord: SquadRegistrationRecord = {
        ...params.registration,
        players: cleanPlayers,
        ...(hasLoadouts ? { playerLoadouts: cleanLoadouts } : { playerLoadouts: {} }),
        updatedAt: new Date().toISOString(),
      };
      return { registration: updatedRecord, usedLocalFallback: false };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '').toLowerCase()
          : '';
      const msg = (
        err instanceof Error ? err.message : String(err)
      ).toLowerCase();
      if (code.includes('permission-denied') || msg.includes('permission')) {
        throw new Error(
          'Incorrect 4-digit Edit PIN or edits are locked by the organizer.'
        );
      }
      if (!isFirestoreOfflineError(err)) {
        throw err;
      }
    }
  }

  // Local fallback verification
  const localTourney =
    findLocalTournamentByShareOrId(params.tourneyId) ?? params.tournament;
  if (localTourney.registrationEditsLocked) {
    throw new Error('Squad edits have been locked by the organizer.');
  }
  const pinMap = loadLocalPinMap(params.tourneyId);
  if (pinMap[regId] !== cleanPin) {
    throw new Error('Incorrect 4-digit Edit PIN for this squad.');
  }

  const updatedRecord: SquadRegistrationRecord = {
    ...params.registration,
    players: cleanPlayers,
    ...(hasLoadouts ? { playerLoadouts: cleanLoadouts } : { playerLoadouts: {} }),
    updatedAt: new Date().toISOString(),
  };
  saveLocalRegistration(params.tourneyId, updatedRecord);
  applyRegistrationToLocalOrganizerStorage(params.tourneyId, updatedRecord);
  return { registration: updatedRecord, usedLocalFallback: true };
}
