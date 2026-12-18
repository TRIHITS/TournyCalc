import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Lock,
  Radio,
  Shield,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { EMBLEM_BY_ID, PRESET_EMBLEMS, PresetEmblemId } from '../data/trihitsAssets';
import { SquadRegistrationRecord, Tournament } from '../types/tournament';
import { compressTeamLogo, DAG_LOGO_PATH } from '../utils/imageUtils';
import {
  DeviceRegistrationReceipt,
  getDeviceRegistrationReceipt,
  getOrCreateDeviceKey,
  saveDeviceRegistrationReceipt,
} from '../utils/gmailShare';
import {
  countSlotStatus,
  submitPublicSquadRegistration,
} from '../utils/registrationSync';
import { SquadLogoBadge } from './SquadLogoBadge';

interface TeamRegistrationViewProps {
  tourneyId: string;
  tournament: Tournament;
  pendingRegs: SquadRegistrationRecord[];
  isOnline: boolean;
  onRegisteredLocal?: (record: SquadRegistrationRecord) => void;
  onSwitchToViewer: () => void;
  onExit: () => void;
}

export const TeamRegistrationView: React.FC<TeamRegistrationViewProps> = ({
  tourneyId,
  tournament,
  pendingRegs,
  isOnline,
  onRegisteredLocal,
  onSwitchToViewer,
  onExit,
}) => {
  const isSoloDuo = tournament.format === 'solo_duo';
  const [teamName, setTeamName] = useState('');
  const [tag, setTag] = useState('');
  const [iglContact, setIglContact] = useState('');
  const [players, setPlayers] = useState<string[]>(() =>
    isSoloDuo ? ['', ''] : ['', '', '', '', '']
  );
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const slotStatus = useMemo(
    () => countSlotStatus(tournament, pendingRegs),
    [tournament, pendingRegs]
  );

  const isRegistrationOpen = Boolean(tournament.registrationOpen);
  const isFull = slotStatus.remainingSlots <= 0 || slotStatus.nextOpenSlot === null;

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

    const cleanPlayers = players.map((p) => p.trim()).filter(Boolean);
    if (cleanPlayers.length === 0) {
      setErrorMsg('Please enter at least 1 Player IGN.');
      return;
    }

    setSubmitting(true);
    try {
      const deviceKey = getOrCreateDeviceKey();
      const { registration } = await submitPublicSquadRegistration({
        tourneyId,
        tournament,
        teamName: cleanName,
        tag: cleanTag,
        igl: iglContact.trim() || undefined,
        logoDataUrl: previewLogoUrl || undefined,
        players: cleanPlayers,
        deviceKey,
      });

      const nextReceipt: DeviceRegistrationReceipt = {
        registrationId: registration.id,
        assignedSlot: registration.assignedSlot,
        teamName: registration.name,
        tag: registration.tag,
        players: registration.players,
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
                  Squad Registered! Slot #{String(receipt.assignedSlot).padStart(2, '0')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  Your squad has been auto-assigned to Slot #{String(receipt.assignedSlot).padStart(2, '0')}.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-slate-100">
                  [{receipt.tag}] {receipt.teamName}
                </span>
                <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                  Slot #{String(receipt.assignedSlot).padStart(2, '0')}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {receipt.players.map((p, i) => (
                  <span
                    key={`${p}-${i}`}
                    className="rounded-md border border-white/10 bg-[#121722] px-2 py-0.5 text-[11px] text-slate-300"
                  >
                    {p}
                  </span>
                ))}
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
              {isRegistrationOpen && !isFull && (
                <button
                  type="button"
                  onClick={() => {
                    setRegisterAnother(true);
                    setTeamName('');
                    setTag('');
                    setPlayers(isSoloDuo ? ['', ''] : ['', '', '', '', '']);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0B0E14] px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Register Another</span>
                </button>
              )}
            </div>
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

            {/* 4-5 Player IGNs */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-slate-400">
                {isSoloDuo ? 'Player IGN(s)' : '4–5 Player IGNs'} *
              </span>
              <div className="grid grid-cols-2 gap-2">
                {players.map((ign, idx) => (
                  <input
                    key={idx}
                    type="text"
                    maxLength={40}
                    value={ign}
                    onChange={(e) => {
                      const next = [...players];
                      next[idx] = e.target.value;
                      setPlayers(next);
                    }}
                    placeholder={
                      idx === 0
                        ? 'Player 1 (Captain)*'
                        : idx === 4
                          ? 'Player 5 (Sub)'
                          : `Player ${idx + 1} IGN`
                    }
                    className={`rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none ${
                      idx === 4 ? 'col-span-2' : ''
                    }`}
                  />
                ))}
              </div>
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
      </main>
    </div>
  );
};
