import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Loader2,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { formatDiscordSyncUiError } from '../utils/discordSlotsSync';
import { parseTeamEntriesWithStats, ParsedTeamEntry } from '../utils/teamParser';

interface QuickPasteTeamsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentName: string;
  existingTeamNames: string[];
  teamsPerGroupLimit: number;
  onImportTeams: (entries: ParsedTeamEntry[]) => Promise<void>;
}

const SAMPLE_PASTE = `Slot 01 - **Team Soul** @soul_mortal @soul_omega @soul_hector @soul_goblin
1. GodLike Esports @godl_jonathan @godl_neyoo @godl_zgod @godl_clutchgod
#2 Blind Esports 🔥 @blind_manya @blind_nakul @blind_rony @blind_spower
Team Name: **XSpark** ✅ @tx_scout @tx_pukar @tx_sarang @tx_spraygod
Squad: Orangutan Gaming @og_akop @og_ash @og_drigger @og_wizzgod
Clan: Entity Gaming @ent_saumraj @ent_gamlaboy @ent_trozan @ent_pukar`;

export const QuickPasteTeamsModal: React.FC<QuickPasteTeamsModalProps> = ({
  isOpen,
  onClose,
  tournamentName,
  existingTeamNames,
  teamsPerGroupLimit,
  onImportTeams,
}) => {
  const [rawInput, setRawInput] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const existingSet = useMemo(
    () => new Set(existingTeamNames.map((n) => n.trim().toLowerCase())),
    [existingTeamNames]
  );

  const parsedResult = useMemo(
    () => parseTeamEntriesWithStats(rawInput),
    [rawInput]
  );

  const newEntries = useMemo(
    () =>
      parsedResult.entries.filter(
        (entry) => !existingSet.has(entry.teamName.trim().toLowerCase())
      ),
    [parsedResult.entries, existingSet]
  );

  const alreadyExistsCount = parsedResult.entries.length - newEntries.length;

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newEntries.length === 0) {
      setErrorMsg(
        parsedResult.entries.length > 0
          ? 'All detected teams are already in the tournament roster (duplicate protection active).'
          : 'Paste a team list first (supports Team:, Team Name:, Squad:, Clan:, Slot 01 -, 1., #2, or Embed text).'
      );
      return;
    }
    setIsImporting(true);
    try {
      await onImportTeams(newEntries);
      setRawInput('');
      onClose();
    } catch (err) {
      setErrorMsg(
        formatDiscordSyncUiError(err, 'Failed to import parsed teams.')
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-paste-modal-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#121722] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400">
              <ClipboardPaste className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="quick-paste-modal-title"
                className="font-display text-lg font-bold tracking-wide text-slate-100 truncate"
              >
                Quick Paste Team List
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {tournamentName} · Auto-splits into {teamsPerGroupLimit}-team groups
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Paste Team List"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-300 font-medium">
              Paste from Garuda, Sapphire, #confirmed-teams, or slot lists
            </span>
            <button
              type="button"
              onClick={() => {
                setRawInput(SAMPLE_PASTE);
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#0B0E14] px-2 py-1 text-[10px] font-semibold text-amber-300 hover:border-amber-500/40 shrink-0"
            >
              <Sparkles className="h-3 w-3" />
              <span>Insert Example</span>
            </button>
          </div>

          <textarea
            rows={7}
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setErrorMsg(null);
            }}
            placeholder={
              'Supported formats:\n• Slot 01 - Team Soul @p1 @p2 @p3 @p4\n• 1. GodLike\n• #2 Blind Esports\n• Team Name: Alpha Squad\n• Squad: Bravo Five / Clan: Omega'
            }
            className="w-full rounded-xl border border-white/10 bg-[#0B0E14] p-3 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
          />

          {/* Live Parser Preview Summary */}
          <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                <Users className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  {newEntries.length} Ready to Import
                </span>
              </span>
              {(parsedResult.duplicatesSkipped > 0 || alreadyExistsCount > 0) && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                  <ShieldCheck className="h-3 w-3" />
                  <span>
                    {parsedResult.duplicatesSkipped + alreadyExistsCount} duplicate(s) skipped
                  </span>
                </span>
              )}
            </div>

            {newEntries.length > 0 ? (
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {newEntries.map((entry, idx) => (
                  <div
                    key={`${entry.teamName}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-white/[0.06] bg-[#121722] px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] font-bold text-slate-500">
                        #{String(existingTeamNames.length + idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-slate-100 truncate">
                        {entry.teamName}
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300 shrink-0">
                        Discord Verified ✅
                      </span>
                    </div>
                    {entry.players.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {entry.players.slice(0, 4).map((p) => (
                          <span
                            key={p}
                            className="rounded border border-[#5865F2]/30 bg-[#5865F2]/10 px-1.5 py-0.5 text-[9px] font-medium text-indigo-200"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">
                Markdown (**bold**), emojis, and duplicate team names are automatically stripped.
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.05]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isImporting || newEntries.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {isImporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>
                {isImporting
                  ? 'Importing...'
                  : `Import & Group (${newEntries.length})`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
