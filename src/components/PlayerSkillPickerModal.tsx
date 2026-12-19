import React, { useEffect, useState } from 'react';
import {
  Backpack,
  Check,
  ClipboardPaste,
  RotateCcw,
  Shield,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  FF_ACTIVE_SKILLS,
  FF_LOADOUTS,
  FF_PASSIVE_SKILLS,
  FF_PETS,
  PRO_META_PRESETS,
  getFfSkillImageUrl,
  hasAnyLoadoutConfigured,
  normalizePlayerLoadout,
} from '../data/ffSkills';
import { PlayerSkillLoadout } from '../types/tournament';
import {
  formatLoadoutAsQuickText,
  parseQuickPasteLoadout,
} from '../utils/skillParser';

interface PlayerSkillPickerModalProps {
  isOpen: boolean;
  playerLabel: string;
  playerIgn: string;
  initialLoadout?: PlayerSkillLoadout;
  onSave: (loadout: Required<PlayerSkillLoadout>) => void;
  onClose: () => void;
}

export const PlayerSkillPickerModal: React.FC<PlayerSkillPickerModalProps> = ({
  isOpen,
  playerLabel,
  playerIgn,
  initialLoadout,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<Required<PlayerSkillLoadout>>(() =>
    normalizePlayerLoadout(initialLoadout)
  );
  const [quickText, setQuickText] = useState('');
  const [parseFeedback, setParseFeedback] = useState<{
    type: 'ok' | 'warn';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const normalized = normalizePlayerLoadout(initialLoadout);
    setDraft(normalized);
    setQuickText(formatLoadoutAsQuickText(normalized));
    setParseFeedback(null);
  }, [isOpen, initialLoadout]);

  if (!isOpen) return null;

  const handleTogglePassive = (skillId: string) => {
    setDraft((prev) => {
      const exists = prev.passiveSkills.includes(skillId);
      let nextPassives: string[];
      if (exists) {
        nextPassives = prev.passiveSkills.filter((s) => s !== skillId);
      } else if (prev.passiveSkills.length < 3) {
        nextPassives = [...prev.passiveSkills, skillId];
      } else {
        nextPassives = [...prev.passiveSkills.slice(1), skillId];
      }
      return { ...prev, passiveSkills: nextPassives };
    });
  };

  const handleParseQuickPaste = () => {
    const trimmed = quickText.trim();
    if (!trimmed) {
      setParseFeedback({
        type: 'warn',
        message: 'Paste skills like: Tatsuya, Hayato, Kelly, Maxim, Falco, Team Boost',
      });
      return;
    }
    const { loadout, matchedItems, unmatchedTokens } =
      parseQuickPasteLoadout(trimmed);
    if (matchedItems.length === 0) {
      setParseFeedback({
        type: 'warn',
        message: 'No matching characters, pets, or loadouts found in that text.',
      });
      return;
    }
    setDraft(loadout);
    const unmatchedNote =
      unmatchedTokens.length > 0
        ? ` (ignored: ${unmatchedTokens.slice(0, 2).join(', ')})`
        : '';
    setParseFeedback({
      type: 'ok',
      message: `Applied ${matchedItems.length} item${matchedItems.length === 1 ? '' : 's'}${unmatchedNote}.`,
    });
  };

  const handleClearAll = () => {
    setDraft({ activeSkill: '', passiveSkills: [], pet: '', loadout: '' });
    setQuickText('');
    setParseFeedback(null);
  };

  const hasSelection = hasAnyLoadoutConfigured(draft);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="player-skill-picker-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-3xl border border-amber-500/30 bg-[#0d111b] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 border-b border-white/[0.08] bg-[#101420] px-4 pt-3 pb-3">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2
                id="player-skill-picker-title"
                className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-100"
              >
                <Zap className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="truncate">
                  {playerLabel}
                  {playerIgn.trim() ? ` · ${playerIgn.trim()}` : ''}
                </span>
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Select 1 Active, up to 3 Passives, 1 Pet &amp; 1 Loadout (or quick-paste).
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close skill picker"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Current Selected Summary Badges */}
          {hasSelection && (
            <div className="mt-2.5 flex flex-wrap gap-1">
              {draft.activeSkill && (() => {
                const actImg = getFfSkillImageUrl(draft.activeSkill);
                return (
                  <span className="inline-flex items-center gap-1 rounded border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-300">
                    {actImg ? (
                      <img
                        src={actImg}
                        alt={draft.activeSkill}
                        className="h-3.5 w-3.5 rounded-sm object-cover object-top shrink-0"
                      />
                    ) : (
                      <Zap className="h-2.5 w-2.5 shrink-0" />
                    )}
                    <span>{draft.activeSkill}</span>
                  </span>
                );
              })()}
              {draft.passiveSkills.map((ps) => {
                const psImg = getFfSkillImageUrl(ps);
                return (
                  <span
                    key={ps}
                    className="inline-flex items-center gap-1 rounded border border-purple-400/50 bg-purple-500/18 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-purple-200"
                  >
                    {psImg ? (
                      <img
                        src={psImg}
                        alt={ps}
                        className="h-3.5 w-3.5 rounded-sm object-cover object-top shrink-0"
                      />
                    ) : (
                      <Shield className="h-2.5 w-2.5 shrink-0" />
                    )}
                    <span>{ps}</span>
                  </span>
                );
              })}
              {draft.pet && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200">
                  <Sparkles className="h-2.5 w-2.5 shrink-0" />
                  <span>{draft.pet}</span>
                </span>
              )}
              {draft.loadout && (() => {
                const loadoutImg = getFfSkillImageUrl(draft.loadout);
                return (
                  <span className="inline-flex items-center gap-1 rounded border border-purple-500/35 bg-purple-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-purple-300">
                    {loadoutImg ? (
                      <img
                        src={loadoutImg}
                        alt={draft.loadout}
                        className="h-3.5 w-3.5 rounded-sm object-cover shrink-0"
                      />
                    ) : (
                      <Backpack className="h-2.5 w-2.5 shrink-0" />
                    )}
                    <span>{draft.loadout}</span>
                  </span>
                );
              })()}
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3.5">
          {/* Quick-Paste Text Box */}
          <div className="rounded-xl border border-amber-500/25 bg-[#121722] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <ClipboardPaste className="h-3 w-3" />
                Quick-Paste Combo
              </span>
              <span className="text-[10px] text-slate-500">
                Comma, /, | or newline
              </span>
            </div>
            <textarea
              rows={2}
              value={quickText}
              onChange={(e) => {
                setQuickText(e.target.value);
                if (parseFeedback) setParseFeedback(null);
              }}
              placeholder="e.g. Tatsuya, Hayato, Kelly, Maxim, Falco, Team Boost"
              className="w-full resize-none rounded-lg border border-white/10 bg-[#090c14] px-2.5 py-2 text-[11px] text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleParseQuickPaste}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-200 hover:bg-amber-500/25 transition-colors shrink-0"
              >
                <ClipboardPaste className="h-3 w-3" />
                <span>Parse &amp; Apply</span>
              </button>
              {parseFeedback && (
                <span
                  className={`truncate text-[10px] font-medium ${
                    parseFeedback.type === 'ok'
                      ? 'text-emerald-300'
                      : 'text-amber-300'
                  }`}
                >
                  {parseFeedback.message}
                </span>
              )}
            </div>
          </div>

          {/* Pro Meta Presets */}
          <div className="space-y-1.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Quick Pro Presets
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PRO_META_PRESETS.map((preset, idx) => (
                <button
                  key={`${preset.activeSkill}-${idx}`}
                  type="button"
                  onClick={() => {
                    const next = normalizePlayerLoadout(preset);
                    setDraft(next);
                    setQuickText(formatLoadoutAsQuickText(next));
                    setParseFeedback({
                      type: 'ok',
                      message: `Loaded ${preset.activeSkill} preset.`,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-amber-400/45 hover:text-amber-200 transition-colors"
                >
                  <Zap className="h-2.5 w-2.5 text-amber-400 shrink-0" />
                  <span>{preset.activeSkill} Meta</span>
                </button>
              ))}
            </div>
          </div>

          {/* Active Skill (1) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <span className="inline-flex items-center gap-1">
                <Zap className="h-3 w-3" />
                Active Skill (1)
              </span>
              {draft.activeSkill && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, activeSkill: '' }))
                  }
                  className="text-[9px] font-semibold text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FF_ACTIVE_SKILLS.map((sk) => {
                const active = draft.activeSkill === sk.id;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    title={`${sk.id} — ${sk.roleTag}`}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        activeSkill: active ? '' : sk.id,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border py-1 pl-1 pr-2 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                        : 'border-white/10 bg-[#121722] text-slate-300 hover:border-amber-500/45'
                    }`}
                  >
                    {sk.image ? (
                      <img
                        src={sk.image}
                        alt={sk.id}
                        loading="lazy"
                        className="h-5 w-5 rounded object-cover object-top shrink-0 border border-amber-400/40 bg-[#090B12]"
                      />
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded bg-amber-500/15 border border-amber-400/35 shrink-0">
                        <Zap className="h-3 w-3 text-amber-300" />
                      </span>
                    )}
                    <span>{sk.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Passive Skills (3) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-purple-300">
              <span className="inline-flex items-center gap-1">
                <Shield className="h-3 w-3" />
                Passive Skills ({draft.passiveSkills.length}/3)
              </span>
              {draft.passiveSkills.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, passiveSkills: [] }))
                  }
                  className="text-[9px] font-semibold text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FF_PASSIVE_SKILLS.map((sk) => {
                const active = draft.passiveSkills.includes(sk.id);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    title={`${sk.id} — ${sk.roleTag}`}
                    onClick={() => handleTogglePassive(sk.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md border py-1 pl-1 pr-2 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                      active
                        ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                        : 'border-white/10 bg-[#121722] text-slate-300 hover:border-purple-400/50'
                    }`}
                  >
                    {sk.image ? (
                      <img
                        src={sk.image}
                        alt={sk.id}
                        loading="lazy"
                        className="h-5 w-5 rounded object-cover object-top shrink-0 border border-purple-400/35 bg-[#090B12]"
                      />
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded bg-purple-500/15 border border-purple-400/30 shrink-0">
                        <Shield className="h-3 w-3 text-purple-300" />
                      </span>
                    )}
                    <span>{sk.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pet (1) */}
          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">
              <Sparkles className="h-3 w-3" />
              Pet (1)
            </span>
            <select
              value={draft.pet}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, pet: e.target.value }))
              }
              className="w-full rounded-md border border-white/10 bg-[#121722] px-2.5 py-2 text-[11px] font-semibold uppercase text-amber-200 focus:border-amber-500 focus:outline-none"
            >
              <option value="">None</option>
              {FF_PETS.map((pet) => (
                <option key={pet.id} value={pet.id}>
                  {pet.label} ({pet.roleTag})
                </option>
              ))}
            </select>
          </label>

          {/* Loadout (1) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-purple-200">
              <span className="inline-flex items-center gap-1">
                <Backpack className="h-3 w-3" />
                Loadout (1)
              </span>
              {draft.loadout && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, loadout: '' }))
                  }
                  className="text-[9px] font-semibold text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FF_LOADOUTS.map((item) => {
                const normalizedSel = draft.loadout.trim().toLowerCase();
                const active =
                  normalizedSel === item.id.toLowerCase() ||
                  normalizedSel === item.slug ||
                  (item.slug === 'team-boost' &&
                    normalizedSel === 'team booster');
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={`${item.id} — ${item.roleTag}`}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        loadout: active ? '' : item.id,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border py-1 pl-1 pr-2 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-[#121722] text-slate-300 hover:border-purple-400/50'
                    }`}
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.id}
                        loading="lazy"
                        className="h-5 w-5 rounded object-cover shrink-0 border border-purple-400/40 bg-[#090B12]"
                      />
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded bg-purple-500/15 border border-purple-400/30 shrink-0">
                        <Backpack className="h-3 w-3 text-purple-300" />
                      </span>
                    )}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 flex items-center gap-2 border-t border-white/[0.08] bg-[#101420] px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-[#0B0E14] px-3 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/5 shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            <Check className="h-4 w-4" />
            <span>Save Player Loadout</span>
          </button>
        </div>
      </div>
    </div>
  );
};
