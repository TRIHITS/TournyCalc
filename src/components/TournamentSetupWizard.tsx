import React, { useState } from 'react';
import {
  Copy,
  Sparkles,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import {
  createBlankTournament,
  createSampleTournament,
  FORMAT_META,
  SCORING_PRESETS,
} from '../data/presets';
import {
  MultiGroupConditionMode,
  ScoringPresetId,
  Tournament,
  TournamentFormat,
} from '../types/tournament';
import { generateOperatorKey } from '../utils/gmailShare';
import { DAG_LOGO_PATH } from '../utils/imageUtils';

interface TournamentSetupWizardProps {
  existingTournaments: Tournament[];
  ownerId: string;
  organizerName: string;
  canCancel: boolean;
  onCancel: () => void;
  onCompleteWizard: (tournament: Tournament) => void;
  onCloneExisting: (sourceId: string) => void;
  onLoadSample?: () => void;
  onTriggerRestoreJson?: () => void;
}

export const TournamentSetupWizard: React.FC<TournamentSetupWizardProps> = ({
  existingTournaments,
  ownerId,
  organizerName: defaultOrganizerName,
  canCancel,
  onCancel,
  onCompleteWizard,
  onCloneExisting,
  onLoadSample,
  onTriggerRestoreJson,
}) => {
  const [organizerName, setOrganizerName] = useState(
    defaultOrganizerName.trim() || 'D.A.G ESPORTS'
  );
  const [tournamentName, setTournamentName] = useState(
    'D.A.G Invitational S1'
  );
  const [stage, setStage] = useState('Grand Finals');
  const [format, setFormat] = useState<TournamentFormat>('br_squads');
  const [soloDuoVariant, setSoloDuoVariant] = useState<'solo_48' | 'duo_24'>(
    'solo_48'
  );
  const [multiGroupCondition, setMultiGroupCondition] =
    useState<MultiGroupConditionMode>('3-group');
  const [multiGroupLimit, setMultiGroupLimit] = useState<number>(6);
  const [presetId, setPresetId] =
    useState<Exclude<ScoringPresetId, 'custom'>>('ffws');

  const handleCreateFreshLobby = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedOrg = organizerName.trim() || 'D.A.G ESPORTS';
    const resolvedName = tournamentName.trim() || 'D.A.G Invitational S1';
    const resolvedStage = stage.trim() || 'Grand Finals';
    const presetRules = SCORING_PRESETS[presetId].rules;

    const base = createBlankTournament(
      resolvedName,
      resolvedStage,
      format,
      ownerId,
      format === 'solo_duo' ? soloDuoVariant : undefined,
      format === 'multi_group' ? multiGroupCondition : undefined,
      format === 'multi_group' ? multiGroupLimit : undefined
    );

    const configured: Tournament = {
      ...base,
      ownerId,
      name: resolvedName,
      stage: resolvedStage,
      operatorKey: generateOperatorKey(),
      operatorKeyEpoch: 1,
      registrationOpen: false,
      maxSlots: Math.max(2, base.teams.length),
      rules: {
        ...base.rules,
        ...presetRules,
        placementPoints: { ...presetRules.placementPoints },
      },
      poster: {
        ...base.poster,
        title: resolvedName.toUpperCase(),
        subtitle: `${resolvedStage.toUpperCase()} · OVERALL STANDINGS`,
        organizer: resolvedOrg.toUpperCase(),
      },
    };

    onCompleteWizard(configured);
  };

  const handleLoadSampleClick = () => {
    if (onLoadSample) {
      onLoadSample();
      return;
    }
    const sample = createSampleTournament(ownerId);
    sample.id = `sample-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    sample.operatorKey = generateOperatorKey();
    sample.operatorKeyEpoch = 1;
    onCompleteWizard(sample);
  };

  return (
    <div className="flex-1 min-h-0 w-full overflow-y-auto bg-[#0B0E14] px-3 py-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-none rounded-2xl border border-white/[0.1] bg-[#121722] shadow-2xl overflow-hidden md:mx-auto md:max-w-2xl lg:max-w-3xl">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#0F131C] px-4 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={DAG_LOGO_PATH}
              alt="TournyCalc"
              className="h-9 w-9 rounded-md object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-50 truncate">
                Create New Tournament
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Configure lobby format, scoring preset &amp; start immediately
              </p>
            </div>
          </div>

          {canCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close tournament setup"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Classic Single-Screen Form */}
        <form onSubmit={handleCreateFreshLobby} className="p-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-2.5">
            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">
                Organizer / Org Name
              </span>
              <input
                type="text"
                maxLength={80}
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                placeholder="D.A.G ESPORTS"
                className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">
                Tournament Name
              </span>
              <input
                type="text"
                maxLength={100}
                value={tournamentName}
                onChange={(e) => setTournamentName(e.target.value)}
                placeholder="D.A.G Invitational S1"
                className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">
                Stage / Day Label
              </span>
              <input
                type="text"
                maxLength={80}
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                placeholder="Grand Finals"
                className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">
                Tournament Format
              </span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as TournamentFormat)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
              >
                {(Object.keys(FORMAT_META) as TournamentFormat[]).map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {FORMAT_META[fmt].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {format === 'solo_duo' && (
            <div>
              <span className="block text-xs font-medium text-slate-400 mb-1.5">
                Solo &amp; Duo Lobby Size
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSoloDuoVariant('solo_48')}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    soloDuoVariant === 'solo_48'
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-white/10 bg-[#0B0E14] hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-100">
                    48 Solos
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    48 slots · 1 player per slot
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSoloDuoVariant('duo_24')}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    soloDuoVariant === 'duo_24'
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-white/10 bg-[#0B0E14] hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-100">
                    24 Duos
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    24 slots · 2 players per slot
                  </div>
                </button>
              </div>
            </div>
          )}

          {format === 'multi_group' && (
            <div className="space-y-3 rounded-lg border border-white/[0.08] bg-[#0B0E14] p-3">
              <div>
                <span className="block text-xs font-medium text-slate-400 mb-1.5">
                  Condition Mode (Combined Match Lobbies)
                </span>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setMultiGroupCondition('3-group')}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      multiGroupCondition === '3-group'
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-white/10 bg-[#121722] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-100">
                      3-Group Rotation (AB, BC, CA)
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Ignores Group D · Generates 3 lobbies
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMultiGroupCondition('4-group')}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      multiGroupCondition === '4-group'
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-white/10 bg-[#121722] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-100">
                      4-Group Cross (AB, BC, CD, DA)
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Uses Groups A–D · Generates 4 lobbies
                    </div>
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">
                  Teams per Group Limit (6–12):{' '}
                  <strong className="text-amber-400 font-mono-num">
                    {multiGroupLimit}
                  </strong>{' '}
                  ({(multiGroupCondition === '4-group' ? 4 : 3) * multiGroupLimit}{' '}
                  total)
                </span>
                <div className="flex items-center gap-1">
                  {[6, 8, 10, 12].map((lim) => (
                    <button
                      key={lim}
                      type="button"
                      onClick={() => setMultiGroupLimit(lim)}
                      className={`rounded px-2.5 py-1 font-mono-num text-[11px] font-semibold transition-colors ${
                        multiGroupLimit === lim
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#121722] text-slate-300 hover:text-white'
                      }`}
                    >
                      {lim}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-slate-400 mb-1.5">
              Scoring Matrix Preset
            </span>
            <div className="grid grid-cols-1 gap-2">
              {(
                Object.keys(SCORING_PRESETS) as Array<
                  Exclude<ScoringPresetId, 'custom'>
                >
              ).map((key) => {
                const p = SCORING_PRESETS[key];
                const selected = presetId === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPresetId(key)}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      selected
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-white/10 bg-[#0B0E14] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-100">
                      {p.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {p.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08]">
            <button
              type="submit"
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Create Fresh Lobby</span>
            </button>

            <button
              type="button"
              onClick={handleLoadSampleClick}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition-colors whitespace-nowrap"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Load Sample</span>
            </button>

            {onTriggerRestoreJson ? (
              <button
                type="button"
                onClick={onTriggerRestoreJson}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition-colors whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate">Restore JSON</span>
              </button>
            ) : canCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition-colors whitespace-nowrap"
              >
                <span>Cancel</span>
              </button>
            ) : null}
          </div>

          {existingTournaments.length > 0 && (
            <div className="pt-2 border-t border-white/[0.08] space-y-2">
              <span className="block text-xs font-medium text-slate-400">
                Or Clone Existing Tournament
              </span>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
                {existingTournaments.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onCloneExisting(t.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-left hover:border-amber-500/40 hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-100">
                        {t.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {FORMAT_META[t.format]?.shortLabel ?? 'BR'} ·{' '}
                        {t.teams.length} slots
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 shrink-0">
                      <Copy className="h-3 w-3" />
                      <span>Clone</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
