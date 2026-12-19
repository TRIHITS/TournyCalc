import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  KeyRound,
  Lock,
  Pencil,
  Radio,
  Shield,
  Upload,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  getFfSkillImageUrl,
  hasAnyLoadoutConfigured,
  normalizePlayerLoadout,
} from '../data/ffSkills';
import { EMBLEM_BY_ID, PRESET_EMBLEMS, PresetEmblemId } from '../data/trihitsAssets';
import {
  PlayerSkillLoadout,
  SquadRegistrationRecord,
  Tournament,
} from '../types/tournament';
import { compressTeamLogo, DAG_LOGO_PATH } from '../utils/imageUtils';
import {
  DeviceRegistrationReceipt,
  getDeviceRegistrationReceipt,
  getOrCreateDeviceKey,
  saveDeviceRegistrationReceipt,
} from '../utils/gmailShare';
import { copyTextToClipboard } from '../utils/platform';
import {
  countSlotStatus,
  submitPublicSquadRegistration,
  updatePublicSquadRegistration,
} from '../utils/registrationSync';
import {
  compactPlayersAndLoadouts,
  sanitizePlayerLoadoutsMap,
} from '../utils/skillParser';
import { PlayerSkillPickerModal } from './PlayerSkillPickerModal';
import { SquadLogoBadge } from './SquadLogoBadge';

interface TeamRegistrationViewProps {
  tourneyId: string;
  tournament: Tournament;
  pendingRegs: SquadRegistrationRecord[];
  isOnline: boolean;
  onRegisteredLocal?: (record: SquadRegistrationRecord) => void;
  onUpdatedLocal?: (record: SquadRegistrationRecord) => void;
  onSwitchToViewer: () => void;
  onExit: () => void;
}

function getSlotInputLabel(idx: number, isSoloDuo: boolean): string {
  if (isSoloDuo) {
    return idx === 0 ? 'Player 1 (Captain)*' : 'Player 2 (Duo)';
  }
  if (idx === 0) return 'Player 1 (Captain)*';
  if (idx === 4) return 'Player 5 (Sub)';
  return `Player ${idx + 1} IGN`;
}

export const TeamRegistrationView: React.FC<TeamRegistrationViewProps> = ({
  tourneyId,
  tournament,
  pendingRegs,
  isOnline,
  onRegisteredLocal,
  onUpdatedLocal,
  onSwitchToViewer,
  onExit,
}) => {
  const isSoloDuo = tournament.format === 'solo_duo';
  const maxPlayerInputs = isSoloDuo ? 2 : 5;
  const makeEmptyPlayers = () =>
    Array.from({ length: maxPlayerInputs }, () => '');

  const [teamName, setTeamName] = useState('');
  const [tag, setTag] = useState('');
  const [iglContact, setIglContact] = useState('');
  const [players, setPlayers] = useState<string[]>(makeEmptyPlayers);
  const [playerLoadouts, setPlayerLoadouts] = useState<
    Record<string, PlayerSkillLoadout>
  >({});
  const [presetEmblem, setPresetEmblem] = useState<PresetEmblemId>('shield');
  const [customLogoDataUrl, setCustomLogoDataUrl] = useState<string | null>(
    null
  );
  const [readingLogo, setReadingLogo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<DeviceRegistrationReceipt | null>(
    () => getDeviceRegistrationReceipt(tourneyId)
  );
  const [registerAnother, setRegisterAnother] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Shared Skill Picker modal target (either registration form or edit modal)
  const [skillPickerTarget, setSkillPickerTarget] = useState<{
    scope: 'register' | 'edit';
    index: number;
  } | null>(null);

  // Edit Squad modal state
  const [editingReg, setEditingReg] =
    useState<SquadRegistrationRecord | null>(null);
  const [editPinInput, setEditPinInput] = useState('');
  const [editPlayers, setEditPlayers] = useState<string[]>(makeEmptyPlayers);
  const [editLoadouts, setEditLoadouts] = useState<
    Record<string, PlayerSkillLoadout>
  >({});
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const slotStatus = useMemo(
    () => countSlotStatus(tournament, pendingRegs),
    [tournament, pendingRegs]
  );

  const sortedRegistrations = useMemo(
    () =>
      [...pendingRegs].sort((a, b) => a.assignedSlot - b.assignedSlot),
    [pendingRegs]
  );

  const isRegistrationOpen = Boolean(tournament.registrationOpen);
  const isEditsLocked = Boolean(tournament.registrationEditsLocked);
  const isFull =
    slotStatus.remainingSlots <= 0 || slotStatus.nextOpenSlot === null;

  const previewLogoUrl =
    customLogoDataUrl ??
    (presetEmblem === 'none' ? '' : EMBLEM_BY_ID[presetEmblem]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setReadingLogo(true);
    try {
      const compressed = await compressTeamLogo(file);
      setCustomLogoDataUrl(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not load squad logo.'
      );
    } finally {
      setReadingLogo(false);
    }
  };

  const handleCopyPin = async (pin: string) => {
    const ok = await copyTextToClipboard(pin);
    if (ok) {
      setCopiedPin(true);
      window.setTimeout(() => setCopiedPin(false), 2000);
    }
  };

  const openEditSquad = (reg: SquadRegistrationRecord) => {
    if (isEditsLocked) return;
    const padded = Array.from(
      { length: maxPlayerInputs },
      (_, i) => reg.players?.[i] ?? ''
    );
    setEditingReg(reg);
    setEditPlayers(padded);
    setEditLoadouts(sanitizePlayerLoadoutsMap(reg.playerLoadouts));
    setEditPinInput(
      receipt && receipt.registrationId === reg.id && receipt.editPin
        ? receipt.editPin
        : ''
    );
    setEditError(null);
    setEditSuccess(null);
  };

  const handleSaveSquadEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReg || savingEdit) return;
    setEditError(null);
    setEditSuccess(null);

    const compacted = compactPlayersAndLoadouts(editPlayers, editLoadouts);
    if (compacted.players.length === 0) {
      setEditError('Please keep at least 1 Player IGN.');
      return;
    }

    setSavingEdit(true);
    try {
      const { registration: updated } = await updatePublicSquadRegistration({
        tourneyId,
        tournament,
        registration: editingReg,
        editPin: editPinInput,
        players: compacted.players,
        playerLoadouts: compacted.playerLoadouts,
      });

      onUpdatedLocal?.(updated);

      if (receipt && receipt.registrationId === updated.id) {
        const nextReceipt: DeviceRegistrationReceipt = {
          ...receipt,
          players: updated.players,
          playerLoadouts: updated.playerLoadouts,
        };
        saveDeviceRegistrationReceipt(tourneyId, nextReceipt);
        setReceipt(nextReceipt);
      }

      setEditSuccess('Squad roster & skills updated!');
      window.setTimeout(() => {
        setEditingReg(null);
        setEditSuccess(null);
      }, 900);
    } catch (err) {
      setEditError(
        err instanceof Error
          ? err.message
          : 'Could not update squad. Check your 4-digit Edit PIN.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || readingLogo) return;
    setErrorMsg(null);

    const cleanName = teamName.trim();
    if (!cleanName) {
      setErrorMsg('Please enter your Team / Squad Name.');
      return;
    }

    const cleanTag =
      tag.trim().toUpperCase() ||
      cleanName
        .replace(/[^A-Za-z0-9]/g, '')
        .slice(0, 4)
        .toUpperCase() ||
      'SQD';

    const compacted = compactPlayersAndLoadouts(players, playerLoadouts);
    if (compacted.players.length === 0) {
      setErrorMsg('Please enter at least 1 Player IGN.');
      return;
    }

    setSubmitting(true);
    try {
      const deviceKey = getOrCreateDeviceKey();
      const { registration, editPin } = await submitPublicSquadRegistration({
        tourneyId,
        tournament,
        teamName: cleanName,
        tag: cleanTag,
        igl: iglContact.trim() || undefined,
        logoDataUrl: previewLogoUrl || undefined,
        players: compacted.players,
        playerLoadouts: compacted.playerLoadouts,
        deviceKey,
      });

      const nextReceipt: DeviceRegistrationReceipt = {
        registrationId: registration.id,
        assignedSlot: registration.assignedSlot,
        teamName: registration.name,
        tag: registration.tag,
        players: registration.players,
        ...(registration.playerLoadouts
          ? { playerLoadouts: registration.playerLoadouts }
          : {}),
        editPin,
        createdAt: registration.createdAt,
      };
      saveDeviceRegistrationReceipt(tourneyId, nextReceipt);
      setReceipt(nextReceipt);
      setRegisterAnother(false);
      onRegisteredLocal?.(registration);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not submit registration. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderPlayerRosterInputs = (
    values: string[],
    loadoutsMap: Record<string, PlayerSkillLoadout>,
    onChangeName: (idx: number, nextName: string) => void,
    scope: 'register' | 'edit'
  ) => (
    <div className="space-y-2">
      {values.map((ign, idx) => {
        const loadout = normalizePlayerLoadout(loadoutsMap[String(idx)]);
        const hasAny = hasAnyLoadoutConfigured(loadout);
        const activeImg = loadout.activeSkill
          ? getFfSkillImageUrl(loadout.activeSkill)
          : null;
        const extraCount =
          loadout.passiveSkills.length +
          (loadout.pet ? 1 : 0) +
          (loadout.loadout ? 1 : 0);

        return (
          <div
            key={`${scope}-p-${idx}`}
            className="rounded-xl border border-white/[0.07] bg-[#0B0E14] p-2 space-y-1.5"
          >
            <div className="flex items-center gap-1.5">
              <span className="font-mono-num text-[10px] font-bold text-slate-500 w-6 shrink-0">
                {idx === 4 ? 'SUB' : `P${idx + 1}`}
              </span>
              <input
                type="text"
                maxLength={40}
                value={ign}
                onChange={(e) => onChangeName(idx, e.target.value)}
                placeholder={getSlotInputLabel(idx, isSoloDuo)}
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#121722] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSkillPickerTarget({ scope, index: idx })}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  loadout.activeSkill
                    ? 'border-amber-400/55 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : hasAny
                      ? 'border-purple-400/50 bg-purple-500/15 text-purple-200 hover:border-amber-400/50'
                      : 'border-white/10 bg-[#121722] text-slate-300 hover:border-amber-500/45 hover:text-amber-200'
                }`}
              >
                <Zap className="h-3 w-3 shrink-0 text-amber-400" />
                <span>{hasAny ? 'Edit Skill' : 'Skills'}</span>
              </button>
            </div>

            {hasAny && (
              <div className="flex flex-wrap items-center gap-1 pl-7">
                {loadout.activeSkill ? (
                  <span className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-300">
                    {activeImg ? (
                      <img
                        src={activeImg}
                        alt={loadout.activeSkill}
                        className="h-3.5 w-3.5 rounded-sm object-cover object-top shrink-0"
                      />
                    ) : (
                      <Zap className="h-2.5 w-2.5 shrink-0" />
                    )}
                    <span>Active: {loadout.activeSkill}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded border border-purple-400/40 bg-purple-500/12 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-purple-200">
                    <span>No Active</span>
                  </span>
                )}
                {extraCount > 0 && (
                  <span className="rounded border border-white/10 bg-[#121722] px-1.5 py-0.5 text-[9px] font-semibold text-slate-400">
                    +{extraCount} skill{extraCount === 1 ? '' : 's'} / gear
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const activePickerLabel = skillPickerTarget
    ? getSlotInputLabel(skillPickerTarget.index, isSoloDuo).replace('*', '')
    : '';
  const activePickerIgn = skillPickerTarget
    ? (skillPickerTarget.scope === 'register' ? players : editPlayers)[
        skillPickerTarget.index
      ] ?? ''
    : '';
  const activePickerLoadout = skillPickerTarget
    ? (skillPickerTarget.scope === 'register' ? playerLoadouts : editLoadouts)[
        String(skillPickerTarget.index)
      ]
    : undefined;

  const receiptMatchingReg = receipt
    ? sortedRegistrations.find((r) => r.id === receipt.registrationId)
    : undefined;

  return (
    <div className="flex h-[100dvh] w-full max-w-none flex-col overflow-hidden bg-[#07040c] text-slate-100 md:mx-auto md:max-w-md md:border-x md:border-[#2d1b4e]/60">
      {/* Top Header */}
      <header className="shrink-0 flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0B0E14] px-3.5 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={DAG_LOGO_PATH}
            alt=""
            className="h-8 w-8 rounded-lg object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold text-slate-100">
              {tournament.name}
            </div>
            <div className="truncate text-[11px] text-amber-400">
              {tournament.stage} · Team Registration
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onSwitchToViewer}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Standings</span>
          </button>
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit registration"
            className="rounded-lg border border-white/10 p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Body */}
      <main className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3">
        {/* Live Slot Counter Banner */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-[#121722] px-3.5 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Users className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="font-mono-num text-xs font-bold text-slate-100">
                {slotStatus.filledCount} / {slotStatus.maxSlots} Slots Filled
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {isFull
                  ? 'Lobby is currently full'
                  : `Next available slot: #${String(slotStatus.nextOpenSlot).padStart(2, '0')}`}
              </div>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold shrink-0 ${
              isRegistrationOpen && !isFull
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
            }`}
          >
            {isOnline && isRegistrationOpen && !isFull ? (
              <Radio className="h-3 w-3 animate-pulse" />
            ) : (
              <Lock className="h-3 w-3" />
            )}
            <span>
              {!isRegistrationOpen ? 'CLOSED' : isFull ? 'FULL' : 'OPEN'}
            </span>
          </span>
        </div>

        {/* Receipt State */}
        {receipt && !registerAnother ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-emerald-500/15 via-[#121722] to-[#0B0E14] p-4 space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-emerald-200">
                  Squad Registered! Slot #
                  {String(receipt.assignedSlot).padStart(2, '0')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  Your squad has been auto-assigned to Slot #
                  {String(receipt.assignedSlot).padStart(2, '0')}.
                </p>
              </div>
            </div>

            {/* 4-Digit Edit PIN Highlight Card */}
            {receipt.editPin && (
              <div className="rounded-xl border border-amber-400/45 bg-amber-500/10 p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    <KeyRound className="h-3.5 w-3.5 shrink-0" />
                    <span>Squad Edit PIN (Save This!)</span>
                  </div>
                  <div className="mt-0.5 font-mono-num text-xl font-black tracking-[0.28em] text-amber-200">
                    {receipt.editPin}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    Use this PIN to update IGNs or skills until edits are locked.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyPin(receipt.editPin!)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-[#0B0E14] px-2.5 py-2 text-[11px] font-bold text-amber-200 hover:bg-amber-500/20 shrink-0"
                >
                  {copiedPin ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedPin ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}

            <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-slate-100">
                  [{receipt.tag}] {receipt.teamName}
                </span>
                <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                  Slot #{String(receipt.assignedSlot).padStart(2, '0')}
                </span>
              </div>
              <div className="space-y-1.5">
                {receipt.players.map((p, i) => {
                  const pLoadout = normalizePlayerLoadout(
                    receipt.playerLoadouts?.[String(i)]
                  );
                  const actImg = pLoadout.activeSkill
                    ? getFfSkillImageUrl(pLoadout.activeSkill)
                    : null;
                  return (
                    <div
                      key={`${p}-${i}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#121722] px-2.5 py-1.5"
                    >
                      <span className="truncate text-xs font-medium text-slate-200">
                        {p}
                      </span>
                      {pLoadout.activeSkill && (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300 shrink-0">
                          {actImg && (
                            <img
                              src={actImg}
                              alt={pLoadout.activeSkill}
                              className="h-3 w-3 rounded-sm object-cover object-top"
                            />
                          )}
                          <span>{pLoadout.activeSkill}</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onSwitchToViewer}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>View Live Table</span>
              </button>
              {receiptMatchingReg && !isEditsLocked ? (
                <button
                  type="button"
                  onClick={() => openEditSquad(receiptMatchingReg)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Squad</span>
                </button>
              ) : (
                isRegistrationOpen &&
                !isFull && (
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterAnother(true);
                      setTeamName('');
                      setTag('');
                      setPlayers(makeEmptyPlayers());
                      setPlayerLoadouts({});
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0B0E14] px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Register Another</span>
                  </button>
                )
              )}
            </div>

            {receiptMatchingReg &&
              !isEditsLocked &&
              isRegistrationOpen &&
              !isFull && (
                <button
                  type="button"
                  onClick={() => {
                    setRegisterAnother(true);
                    setTeamName('');
                    setTag('');
                    setPlayers(makeEmptyPlayers());
                    setPlayerLoadouts({});
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0B0E14] px-3 py-2 text-[11px] font-semibold text-slate-300 hover:bg-white/5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Register Another Squad</span>
                </button>
              )}
          </div>
        ) : !isRegistrationOpen || isFull ? (
          <div className="rounded-2xl border border-rose-500/35 bg-[#121722] p-5 text-center space-y-3">
            <AlertTriangle className="mx-auto h-8 w-8 text-amber-400" />
            <h2 className="font-display text-base font-bold text-slate-100">
              {!isRegistrationOpen
                ? 'Registration is Closed'
                : 'All Tournament Slots Filled'}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {!isRegistrationOpen
                ? 'The tournament organizer has paused or closed public squad sign-ups.'
                : `All ${slotStatus.maxSlots} slots in ${tournament.name} have been claimed.`}
            </p>
            <button
              type="button"
              onClick={onSwitchToViewer}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Open Live Standings &amp; Slots</span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-white/[0.08] bg-[#121722] p-4 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-amber-400 shrink-0" />
              <h2 className="font-display text-sm font-bold text-slate-100">
                Register Your Squad
              </h2>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {errorMsg}
              </div>
            )}

            {/* Team Logo Upload + Preset */}
            <div className="space-y-2">
              <span className="block text-[11px] font-medium text-slate-400">
                Team Logo
              </span>
              <div className="flex items-center gap-3">
                <SquadLogoBadge
                  name={teamName || 'Squad'}
                  tag={tag || 'SQD'}
                  slot={slotStatus.nextOpenSlot ?? 1}
                  logoDataUrl={previewLogoUrl}
                  size="md"
                />
                <div className="flex flex-1 flex-col gap-1.5 min-w-0">
                  <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50">
                    <Upload className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">
                      {readingLogo
                        ? 'Processing Logo...'
                        : customLogoDataUrl
                          ? 'Change Uploaded Logo'
                          : 'Upload Logo (PNG/JPG)'}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  <select
                    aria-label="Or select built-in emblem"
                    value={customLogoDataUrl ? 'custom' : presetEmblem}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'custom') return;
                      setPresetEmblem(val as PresetEmblemId);
                      setCustomLogoDataUrl(null);
                    }}
                    className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-1.5 text-[11px] text-slate-300 focus:border-amber-500 focus:outline-none"
                  >
                    {customLogoDataUrl && (
                      <option value="custom">Custom Uploaded Logo</option>
                    )}
                    <option value="none">No Logo</option>
                    {PRESET_EMBLEMS.map((em) => (
                      <option key={em.id} value={em.id}>
                        Emblem: {em.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Team Name & Tag */}
            <div className="grid grid-cols-3 gap-2">
              <label className="col-span-2 block">
                <span className="block text-[11px] font-medium text-slate-400 mb-1">
                  Team Name *
                </span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. TEAM FALCONS"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                />
              </label>

              <label className="col-span-1 block">
                <span className="block text-[11px] font-medium text-slate-400 mb-1">
                  Team Tag *
                </span>
                <input
                  type="text"
                  maxLength={5}
                  value={tag}
                  onChange={(e) => setTag(e.target.value.toUpperCase())}
                  placeholder="FLC"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-2 font-mono-num text-xs font-bold text-amber-400 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                />
              </label>
            </div>

            {/* 4-5 Player IGNs + Character Skill Picker */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-[11px] font-medium text-slate-400">
                  {isSoloDuo ? 'Player IGN(s)' : '4–5 Player IGNs & Skills'} *
                </span>
                <span className="text-[10px] text-amber-400/80">
                  Tap Skills to pick or quick-paste
                </span>
              </div>
              {renderPlayerRosterInputs(
                players,
                playerLoadouts,
                (idx, nextName) => {
                  setPlayers((prev) => {
                    const copy = [...prev];
                    copy[idx] = nextName;
                    return copy;
                  });
                },
                'register'
              )}
            </div>

            {/* Optional IGL Contact */}
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-400 mb-1">
                IGL Discord / Phone (Private to Organizer, optional)
              </span>
              <input
                type="text"
                maxLength={100}
                value={iglContact}
                onChange={(e) => setIglContact(e.target.value)}
                placeholder="e.g. captain#1234 or WhatsApp"
                className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
            </label>

            <p className="flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-[#0B0E14] px-2.5 py-2 text-[10px] text-slate-400">
              <KeyRound className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>
                A 4-digit Edit PIN will be generated after claiming your slot so you can update IGNs or skills later.
              </span>
            </p>

            <button
              type="submit"
              disabled={submitting || readingLogo}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
            >
              <UserPlus className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Assigning Slot...'
                  : `Confirm & Claim Slot #${String(slotStatus.nextOpenSlot).padStart(2, '0')}`}
              </span>
            </button>
          </form>
        )}

        {/* Registered Slots List with Edit Squad (PIN Protected) */}
        {sortedRegistrations.length > 0 && (
          <section className="rounded-2xl border border-white/[0.08] bg-[#121722] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Users className="h-4 w-4 text-amber-400 shrink-0" />
                <h3 className="truncate font-display text-xs font-bold uppercase tracking-wide text-slate-100">
                  Registered Slots ({sortedRegistrations.length})
                </h3>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[9px] font-bold uppercase shrink-0 ${
                  isEditsLocked
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                }`}
              >
                {isEditsLocked ? (
                  <>
                    <Lock className="h-2.5 w-2.5" />
                    <span>Edits Locked</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-2.5 w-2.5" />
                    <span>PIN Edits Open</span>
                  </>
                )}
              </span>
            </div>

            <div className="space-y-2">
              {sortedRegistrations.map((reg) => {
                const isOwnDevice =
                  receipt && receipt.registrationId === reg.id;
                const activeSkillSummary = Object.values(
                  reg.playerLoadouts || {}
                )
                  .map((l) => l?.activeSkill?.trim())
                  .filter(Boolean) as string[];

                return (
                  <div
                    key={reg.id}
                    className={`rounded-xl border p-2.5 space-y-2 ${
                      isOwnDevice
                        ? 'border-emerald-500/35 bg-emerald-500/[0.06]'
                        : 'border-white/[0.07] bg-[#0B0E14]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <SquadLogoBadge
                          name={reg.name}
                          tag={reg.tag}
                          slot={reg.assignedSlot}
                          logoDataUrl={reg.logoDataUrl || ''}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono-num text-[10px] font-bold text-amber-400 shrink-0">
                              #{String(reg.assignedSlot).padStart(2, '0')}
                            </span>
                            <span className="truncate text-xs font-bold text-slate-100">
                              {reg.name}
                            </span>
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            [{reg.tag}] · {reg.players.length} player
                            {reg.players.length === 1 ? '' : 's'}
                          </div>
                        </div>
                      </div>

                      {!isEditsLocked ? (
                        <button
                          type="button"
                          onClick={() => openEditSquad(reg)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/12 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 shrink-0 transition-colors"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit Squad</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2 py-1 text-[10px] font-semibold text-slate-500 shrink-0">
                          <Lock className="h-2.5 w-2.5" />
                          <span>Locked</span>
                        </span>
                      )}
                    </div>

                    {activeSkillSummary.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {activeSkillSummary.slice(0, 5).map((sk, idx) => (
                          <span
                            key={`${reg.id}-sk-${idx}`}
                            className="inline-flex items-center gap-0.5 rounded border border-amber-400/35 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300"
                          >
                            <Zap className="h-2.5 w-2.5" />
                            <span>{sk}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Edit Squad PIN-Unlock Modal */}
      {editingReg && (
        <div
          className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs"
          onClick={() => !savingEdit && setEditingReg(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-squad-modal-title"
            onSubmit={handleSaveSquadEdit}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-3xl border border-amber-500/35 bg-[#101420] shadow-2xl overflow-hidden"
          >
            <div className="shrink-0 border-b border-white/[0.08] px-4 pt-3 pb-3">
              <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2
                    id="edit-squad-modal-title"
                    className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-100"
                  >
                    <Pencil className="h-4 w-4 text-amber-400 shrink-0" />
                    <span className="truncate">
                      Edit Squad · #{String(editingReg.assignedSlot).padStart(2, '0')}{' '}
                      {editingReg.name}
                    </span>
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Enter your 4-digit Edit PIN to save player IGN or skill changes.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingReg(null)}
                  aria-label="Close edit squad dialog"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3">
              {editError && (
                <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {editError}
                </div>
              )}
              {editSuccess && (
                <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
                  {editSuccess}
                </div>
              )}

              <label className="block rounded-xl border border-amber-500/30 bg-[#0B0E14] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <KeyRound className="h-3.5 w-3.5" />
                    4-Digit Edit PIN *
                  </span>
                  {receipt &&
                    receipt.registrationId === editingReg.id &&
                    receipt.editPin &&
                    editPinInput !== receipt.editPin && (
                      <button
                        type="button"
                        onClick={() => setEditPinInput(receipt.editPin!)}
                        className="text-[10px] font-semibold text-emerald-300 hover:underline"
                      >
                        Use saved PIN
                      </button>
                    )}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  required
                  value={editPinInput}
                  onChange={(e) =>
                    setEditPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="Enter 4-digit PIN"
                  className="w-full rounded-lg border border-white/15 bg-[#121722] px-3 py-2 font-mono-num text-sm font-bold tracking-[0.28em] text-amber-200 placeholder:tracking-normal placeholder:font-normal placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-slate-400">
                  Update Player IGNs &amp; Skills
                </span>
                {renderPlayerRosterInputs(
                  editPlayers,
                  editLoadouts,
                  (idx, nextName) => {
                    setEditPlayers((prev) => {
                      const copy = [...prev];
                      copy[idx] = nextName;
                      return copy;
                    });
                  },
                  'edit'
                )}
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-2 border-t border-white/[0.08] bg-[#101420] px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingReg(null)}
                className="rounded-xl border border-white/15 bg-[#0B0E14] px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit || editPinInput.length !== 4}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
              >
                <Check className="h-4 w-4" />
                <span>{savingEdit ? 'Verifying & Saving...' : 'Save Updates'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Existing Character / Skill & Loadout Picker Modal (with Quick-Paste) */}
      <PlayerSkillPickerModal
        isOpen={Boolean(skillPickerTarget)}
        playerLabel={activePickerLabel}
        playerIgn={activePickerIgn}
        initialLoadout={activePickerLoadout}
        onClose={() => setSkillPickerTarget(null)}
        onSave={(savedLoadout) => {
          if (!skillPickerTarget) return;
          const key = String(skillPickerTarget.index);
          if (skillPickerTarget.scope === 'register') {
            setPlayerLoadouts((prev) => ({
              ...prev,
              [key]: savedLoadout,
            }));
          } else {
            setEditLoadouts((prev) => ({
              ...prev,
              [key]: savedLoadout,
            }));
          }
          setSkillPickerTarget(null);
        }}
      />
    </div>
  );
};
