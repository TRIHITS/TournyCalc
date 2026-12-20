import React from 'react';
import { useViewportMode } from './ViewportModeContext';
import { SCORING_PRESETS } from '../data/presets';
import { ScoringPresetId, ScoringRules, Tournament } from '../types/tournament';
import { getActiveGroup } from '../utils/scoring';

interface RulesViewProps {
  tournament: Tournament;
  onUpdateRules: (rules: ScoringRules) => void;
  onUpdateChampionRushTarget: (target: number) => void;
}

export const RulesView: React.FC<RulesViewProps> = ({
  tournament,
  onUpdateRules,
  onUpdateChampionRushTarget,
}) => {
  const { isMobileMode } = useViewportMode();
  const { rules } = tournament;
  const activeGroup = getActiveGroup(tournament);
  const rushTarget = activeGroup?.championRushTarget ?? 0;

  const handleSelectPreset = (presetId: Exclude<ScoringPresetId, 'custom'>) => {
    const preset = SCORING_PRESETS[presetId];
    onUpdateRules({
      ...preset.rules,
      placementPoints: { ...preset.rules.placementPoints },
      qualificationCutoff: rules.qualificationCutoff,
      firstBloodEnabled: Boolean(rules.firstBloodEnabled),
    });
  };

  const handlePlacementChange = (rank: number, value: number) => {
    onUpdateRules({
      ...rules,
      presetId: 'custom',
      placementPoints: {
        ...rules.placementPoints,
        [rank]: Math.max(0, Number.isFinite(value) ? value : 0),
      },
    });
  };

  const rankSlots = Array.from(
    { length: Math.max(12, tournament.teams.length) },
    (_, i) => i + 1
  );

  return (
    <div className="flex flex-1 min-h-0 w-full flex-col overflow-hidden gap-2">
      {/* Pinned Top Scoring Presets */}
      <div className="shrink-0 rounded-xl border border-white/[0.08] bg-[#121722] p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Scoring Presets
          </h2>
          <span className="font-mono-num text-[11px] text-amber-400">
            {rules.presetId === 'custom'
              ? 'Custom Rules'
              : SCORING_PRESETS[rules.presetId].name}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(
            Object.keys(SCORING_PRESETS) as Array<
              Exclude<ScoringPresetId, 'custom'>
            >
          ).map((key) => {
            const preset = SCORING_PRESETS[key];
            const active = rules.presetId === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectPreset(key)}
                className={`rounded-lg border px-2 py-2 text-left transition-colors ${
                  active
                    ? 'border-amber-500 bg-amber-500/15'
                    : 'border-white/[0.08] bg-[#0B0E14] hover:border-white/20'
                }`}
              >
                <div className="truncate font-display text-[11px] font-semibold text-slate-100">
                  {preset.name}
                </div>
                <div className="mt-0.5 truncate font-mono-num text-[10px] text-slate-400">
                  {preset.summary}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Point Rules & Placement Matrix */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-3 pr-0.5">

      {/* Kill Points, Booyah Bonus & Cutoff */}
      <div
        className={
          isMobileMode
            ? 'grid grid-cols-1 gap-3'
            : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 lg:gap-4'
        }
      >
        <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-5">
          <label className="block">
            <span className="block text-xs font-medium text-slate-400">
              Points per Elimination (Kill)
            </span>
            <input
              type="number"
              min={0}
              max={10}
              value={rules.killPoints}
              onChange={(e) =>
                onUpdateRules({
                  ...rules,
                  presetId: 'custom',
                  killPoints: Math.max(0, parseInt(e.target.value || '0', 10)),
                })
              }
              className="mt-2 w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 font-mono-num text-lg font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </label>
          <p className="mt-2 text-xs text-slate-500">
            Standard FFWS awards 1 point per kill.
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-5">
          <label className="block">
            <span className="block text-xs font-medium text-slate-400">
              Extra Booyah Bonus (#1)
            </span>
            <input
              type="number"
              min={0}
              max={20}
              value={rules.booyahBonus}
              onChange={(e) =>
                onUpdateRules({
                  ...rules,
                  presetId: 'custom',
                  booyahBonus: Math.max(0, parseInt(e.target.value || '0', 10)),
                })
              }
              className="mt-2 w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 font-mono-num text-lg font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </label>
          <p className="mt-2 text-xs text-slate-500">
            Added on top of 1st-place placement points.
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-5">
          <label className="block">
            <span className="block text-xs font-medium text-slate-400">
              Qualification Cutoff (Top N)
            </span>
            <input
              type="number"
              min={0}
              max={tournament.teams.length}
              value={rules.qualificationCutoff}
              onChange={(e) =>
                onUpdateRules({
                  ...rules,
                  qualificationCutoff: Math.max(
                    0,
                    parseInt(e.target.value || '0', 10)
                  ),
                })
              }
              className="mt-2 w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 font-mono-num text-lg font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </label>
          <p className="mt-2 text-xs text-slate-500">
            Draws a qualification line on standings and PNG posters (0 = off).
          </p>
        </div>

        {/* First Blood (+1 PT) Toggle Setting */}
        <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-semibold text-slate-100">
                  First Blood Bonus (+1 PT)
                </span>
                <span className="rounded bg-rose-500/15 border border-rose-500/35 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-rose-300">
                  +1 PT
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Enables a First Blood (+1 PT) toggle badge on each squad&apos;s
                match card for awarding the opening elimination bonus.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(rules.firstBloodEnabled)}
              aria-label="Enable First Blood bonus (+1 PT)"
              onClick={() =>
                onUpdateRules({
                  ...rules,
                  firstBloodEnabled: !rules.firstBloodEnabled,
                })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
                rules.firstBloodEnabled
                  ? 'border-rose-400 bg-rose-600'
                  : 'border-white/15 bg-[#0B0E14]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  rules.firstBloodEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* FFWS Champion Rush (Match Point Finals Mode) */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-5">
        <div className="flex flex-col gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              FFWS Champion Rush (Match Point Mode)
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Official Grand Finals format: once a squad crosses the point
              threshold ({activeGroup?.name || tournament.stage}), their next
              Booyah (#1) immediately crowns them Champion. Set to 0 for
              standard fixed-match scoring.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {[
              { label: 'Off', value: 0 },
              { label: '80 pts', value: 80 },
              { label: '110 pts', value: 110 },
            ].map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => onUpdateChampionRushTarget(preset.value)}
                className={`rounded-lg border px-3 py-1.5 font-mono-num text-xs font-medium transition-colors whitespace-nowrap ${
                  rushTarget === preset.value
                    ? 'border-amber-500 bg-amber-500 text-slate-950 font-semibold'
                    : 'border-white/10 bg-[#0B0E14] text-slate-300 hover:bg-white/5'
                }`}
              >
                {preset.label}
              </button>
            ))}

            <input
              type="number"
              min={0}
              max={500}
              aria-label="Custom Champion Rush point target"
              value={rushTarget}
              onChange={(e) =>
                onUpdateChampionRushTarget(
                  Math.max(0, Math.min(500, parseInt(e.target.value || '0', 10)))
                )
              }
              className="w-20 rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-1.5 text-center font-mono-num text-xs font-semibold text-amber-400 focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Placement Points Table */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Placement Points Matrix
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Changes recalculate all matches and standings immediately.
            </p>
          </div>
          <span className="font-mono-num text-xs text-amber-400">
            {rules.presetId === 'custom'
              ? 'Custom Rules'
              : SCORING_PRESETS[rules.presetId].name}
          </span>
        </div>

        <div
          className={
            isMobileMode
              ? 'grid grid-cols-2 gap-2.5'
              : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5'
          }
        >
          {rankSlots.map((rank) => (
            <label
              key={rank}
              className={`flex items-center justify-between rounded-lg border px-3 py-2.5 ${
                rank === 1
                  ? 'border-amber-500/40 bg-amber-500/[0.06]'
                  : 'border-white/[0.08] bg-[#0B0E14]'
              }`}
            >
              <span className="font-mono-num text-xs font-medium text-slate-300">
                #{rank} {rank === 1 ? 'Booyah' : ''}
              </span>
              <input
                type="number"
                min={0}
                max={50}
                value={rules.placementPoints[rank] ?? 0}
                onChange={(e) =>
                  handlePlacementChange(
                    rank,
                    parseInt(e.target.value || '0', 10)
                  )
                }
                className="w-12 rounded border border-white/10 bg-[#121722] py-1 text-center font-mono-num text-sm font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </label>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
};
