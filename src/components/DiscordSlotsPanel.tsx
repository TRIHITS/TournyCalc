import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Calculator,
  CheckCircle2,
  ChevronRight,
  ClipboardPaste,
  Layers,
  Loader2,
  LogIn,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { StageGroup } from '../types/tournament';
import { DiscordOrganizerAccount } from '../utils/discordAuth';
import {
  DISCORD_GROUP_SIZE,
  DiscordSlotGroup,
  DiscordSyncSnapshot,
  VerifiedDiscordTeam,
  verifiedTeamsToSlotGroups,
} from '../utils/discordSlotsSync';

interface DiscordSlotsPanelProps {
  variant: 'full' | 'compact';
  discordSync: DiscordSyncSnapshot | null;
  verifiedTeams?: VerifiedDiscordTeam[];
  teamsPerGroupLimit?: number;
  selectedGroupKey: string | null;
  discordAccount?: DiscordOrganizerAccount | null;
  subGroups?: StageGroup[];
  activeSubGroupId?: string;
  isSyncing: boolean;
  isRebalancing?: boolean;
  syncError: string | null;
  syncNotice: string | null;
  onSyncDiscordSlots: () => void;
  onSelectDiscordGroup: (groupKey: string) => void;
  onOpenConnectBot?: () => void;
  onOpenQuickPaste?: () => void;
  onRebalanceGroups?: () => void;
  onRemoveVerifiedTeam?: (teamId: string) => void;
  onSelectSubGroup?: (groupId: string) => void;
  onCreateSubGroup?: () => void;
  onAutoGenerateSubGroups?: () => void;
  onRequestSignIn?: () => void;
  onNavigateMatches?: () => void;
  onNavigateStandings?: () => void;
}

export const DiscordSlotsPanel: React.FC<DiscordSlotsPanelProps> = ({
  variant,
  discordSync,
  verifiedTeams = [],
  teamsPerGroupLimit = DISCORD_GROUP_SIZE,
  selectedGroupKey,
  discordAccount = null,
  subGroups = [],
  activeSubGroupId,
  isSyncing,
  isRebalancing = false,
  syncError,
  syncNotice,
  onSyncDiscordSlots,
  onSelectDiscordGroup,
  onOpenConnectBot,
  onOpenQuickPaste,
  onRebalanceGroups,
  onRemoveVerifiedTeam,
  onSelectSubGroup,
  onCreateSubGroup,
  onAutoGenerateSubGroups,
  onRequestSignIn,
  onNavigateMatches,
  onNavigateStandings,
}) => {
  const [groupTabView, setGroupTabView] = useState<'all' | string>(
    () => selectedGroupKey || 'all'
  );

  // Build unified groups from real-time verifiedTeams OR legacy discordSync snapshot
  const verifiedGroups: DiscordSlotGroup[] = useMemo(() => {
    if (verifiedTeams.length > 0) {
      return verifiedTeamsToSlotGroups(verifiedTeams, teamsPerGroupLimit);
    }
    return discordSync?.groups ?? [];
  }, [verifiedTeams, teamsPerGroupLimit, discordSync?.groups]);

  const totalTeamsCount =
    verifiedTeams.length > 0
      ? verifiedTeams.length
      : discordSync?.totalCount ?? 0;

  const activeGroup =
    verifiedGroups.find((g) => g.key === selectedGroupKey) ??
    verifiedGroups[0] ??
    null;

  const effectiveTab =
    groupTabView !== 'all' && !verifiedGroups.some((g) => g.key === groupTabView)
      ? activeGroup?.key ?? 'all'
      : groupTabView;

  const displayedVerifiedCards = useMemo(() => {
    if (verifiedTeams.length === 0) return [];
    if (effectiveTab === 'all') return verifiedTeams;
    const grp = verifiedGroups.find((g) => g.key === effectiveTab);
    if (!grp) return verifiedTeams;
    const ids = new Set(grp.teams.map((t) => t.docId));
    return verifiedTeams.filter((t) => ids.has(t.id));
  }, [verifiedTeams, verifiedGroups, effectiveTab]);

  const isAuthError = syncError === 'AUTH_REQUIRED';

  const handleSelectGroupTab = (key: 'all' | string) => {
    setGroupTabView(key);
    if (key !== 'all') {
      onSelectDiscordGroup(key);
    }
  };

  if (variant === 'compact') {
    return (
      <div className="tc-discord-sync-bar rounded-xl border border-[#5865F2]/35 bg-[#121722] px-2.5 py-2 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncDiscordSlots}
              className="tc-sync-now-btn inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#4752C4] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isSyncing ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>

            {onOpenQuickPaste && (
              <button
                type="button"
                onClick={onOpenQuickPaste}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
              >
                <ClipboardPaste className="h-3.5 w-3.5 shrink-0" />
                <span>Quick Paste</span>
              </button>
            )}

            {onOpenConnectBot && (
              <button
                type="button"
                onClick={onOpenConnectBot}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#5865F2]/40 bg-[#5865F2]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#A5AEFF] hover:bg-[#5865F2]/25 transition-colors whitespace-nowrap shrink-0"
              >
                <Bot className="h-3.5 w-3.5 shrink-0" />
                <span>Bot</span>
              </button>
            )}
          </div>

          {verifiedGroups.length > 0 && activeGroup && (
            <select
              aria-label="Select Discord group to load into calculator"
              value={activeGroup.key}
              onChange={(e) => handleSelectGroupTab(e.target.value)}
              className="min-w-[8rem] flex-1 md:flex-none md:min-w-[11rem] md:max-w-[16rem] rounded-lg border border-amber-500/40 bg-[#0B0E14] px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 focus:border-amber-500 focus:outline-none truncate"
            >
              {verifiedGroups.map((grp) => (
                <option key={grp.key} value={grp.key}>
                  {grp.label} ({grp.teams.length}/{teamsPerGroupLimit})
                </option>
              ))}
            </select>
          )}
        </div>

        {verifiedGroups.length > 0 && subGroups.length === 0 && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
            {verifiedGroups.map((grp) => {
              const isSelected = activeGroup?.key === grp.key;
              return (
                <button
                  key={grp.key}
                  type="button"
                  onClick={() => handleSelectGroupTab(grp.key)}
                  className={`rounded-md px-2 py-1 text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950'
                      : 'border border-white/10 bg-[#0B0E14] text-slate-300 hover:border-[#5865F2]/50 hover:text-white'
                  }`}
                >
                  {grp.label} ({grp.teams.length}/{teamsPerGroupLimit})
                </button>
              );
            })}
          </div>
        )}

        {syncError && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[10px] text-rose-200">
            <span className="min-w-0 truncate">
              {isAuthError
                ? 'Log in with Discord or Google to sync live Discord slots.'
                : syncError}
            </span>
            {isAuthError && onRequestSignIn && (
              <button
                type="button"
                onClick={onRequestSignIn}
                className="inline-flex items-center gap-1 rounded bg-amber-500 px-2 py-0.5 font-bold text-slate-950 shrink-0"
              >
                <LogIn className="h-3 w-3" />
                <span>Login</span>
              </button>
            )}
          </div>
        )}

        {syncNotice && !syncError && (
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-emerald-300 truncate px-0.5">
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            <span className="truncate">{syncNotice}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#5865F2]/40 bg-gradient-to-br from-[#5865F2]/15 via-[#121722] to-[#121722] p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
            {discordAccount ? (
              <img
                src={discordAccount.avatarUrl}
                alt={discordAccount.username}
                className="h-5 w-5 rounded-md object-cover border border-[#5865F2]/60 shrink-0"
              />
            ) : (
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#5865F2] text-white">
                <Users className="h-3 w-3" />
              </span>
            )}
            <span className="truncate">
              {discordAccount
                ? `${discordAccount.globalName || discordAccount.username} · Discord Sync`
                : 'Discord & Confirmed Teams Sync'}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400 truncate">
            {totalTeamsCount > 0
              ? `${totalTeamsCount} verified team(s) · ${verifiedGroups.length} ${
                  verifiedGroups.length === 1 ? 'group' : 'groups'
                } (${teamsPerGroupLimit}/group)${discordAccount ? ` · ID: ${discordAccount.discordId}` : ''}`
              : discordAccount
                ? `User ID: ${discordAccount.discordId}`
                : 'Connect your bot or Quick Paste teams to auto-split into groups of 12'}
          </p>
        </div>

        <button
          type="button"
          disabled={isSyncing}
          onClick={onSyncDiscordSlots}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-3 py-2 text-[11px] font-bold text-white shadow-sm hover:bg-[#4752C4] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {isSyncing ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
        </button>
      </div>

      {/* Primary Dashboard Actions: Quick Paste Team List, Connect Discord Bot, Re-Balance, Add/Auto-Generate */}
      <div className="flex flex-wrap items-center gap-1.5">
        {onOpenQuickPaste && (
          <button
            type="button"
            onClick={onOpenQuickPaste}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            <span>Quick Paste Team List</span>
          </button>
        )}

        {onOpenConnectBot && (
          <button
            type="button"
            onClick={onOpenConnectBot}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#5865F2]/45 bg-[#5865F2]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#A5AEFF] hover:bg-[#5865F2]/25 transition-colors whitespace-nowrap"
          >
            <Bot className="h-3.5 w-3.5" />
            <span>Connect Discord Bot</span>
          </button>
        )}

        {onRebalanceGroups && totalTeamsCount > 0 && (
          <button
            type="button"
            disabled={isRebalancing}
            onClick={onRebalanceGroups}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isRebalancing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Scale className="h-3.5 w-3.5" />
            )}
            <span>Re-Balance Groups ({teamsPerGroupLimit} per group)</span>
          </button>
        )}

        {onCreateSubGroup && (
          <button
            type="button"
            onClick={onCreateSubGroup}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Sub-Group ({teamsPerGroupLimit})</span>
          </button>
        )}

        {onAutoGenerateSubGroups && (
          <button
            type="button"
            onClick={onAutoGenerateSubGroups}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0B0E14] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-500/40 transition-colors whitespace-nowrap"
          >
            <Layers className="h-3.5 w-3.5 text-amber-400" />
            <span>Auto-Generate {teamsPerGroupLimit}/Group</span>
          </button>
        )}
      </div>

      {subGroups.length > 0 && onSelectSubGroup && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-white/[0.08] pt-2">
          {subGroups.map((sg) => {
            const active = sg.id === activeSubGroupId;
            return (
              <button
                key={sg.id}
                type="button"
                onClick={() => onSelectSubGroup(sg.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-white/10 bg-[#0B0E14] text-slate-300 hover:border-[#5865F2]/50 hover:text-white'
                }`}
              >
                {sg.name} ({sg.teamIds.length}/{teamsPerGroupLimit})
              </button>
            );
          })}
        </div>
      )}

      {syncError && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-200">
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
            <span className="min-w-0 break-words">
              {isAuthError
                ? 'Log in with Discord or Google (or use Quick Paste) to sync live Discord registrations.'
                : syncError}
            </span>
          </div>
          {isAuthError && onRequestSignIn && (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 shrink-0"
            >
              <LogIn className="h-3 w-3" />
              <span>Login</span>
            </button>
          )}
        </div>
      )}

      {syncNotice && !syncError && (
        <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 truncate">{syncNotice}</span>
        </div>
      )}

      {verifiedGroups.length > 0 && activeGroup && (
        <div className="space-y-2 border-t border-white/[0.08] pt-2">
          {/* Interactive Group Tabs: All Teams, Group A (12/12), Group B (12/12), ... */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {verifiedTeams.length > 0 && (
              <button
                type="button"
                onClick={() => handleSelectGroupTab('all')}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  effectiveTab === 'all'
                    ? 'border-[#5865F2] bg-[#5865F2] text-white'
                    : 'border-white/10 bg-[#0B0E14] text-slate-300 hover:border-[#5865F2]/50 hover:text-white'
                }`}
              >
                All Teams ({totalTeamsCount})
              </button>
            )}
            {verifiedGroups.map((grp) => {
              const isSelected =
                verifiedTeams.length > 0
                  ? effectiveTab === grp.key
                  : activeGroup.key === grp.key;
              return (
                <button
                  key={grp.key}
                  type="button"
                  onClick={() => handleSelectGroupTab(grp.key)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'border-amber-500 bg-amber-500 text-slate-950'
                      : 'border-white/10 bg-[#0B0E14] text-slate-300 hover:border-[#5865F2]/50 hover:text-white'
                  }`}
                >
                  {grp.label} ({grp.teams.length}/{teamsPerGroupLimit})
                </button>
              );
            })}
          </div>

          {/* Verified Discord Team Cards (Slot Number, Team Name, Discord Verified ✅, 4 @player tags) */}
          {displayedVerifiedCards.length > 0 && (
            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-0.5">
              {displayedVerifiedCards.map((team) => (
                <div
                  key={team.id}
                  className="rounded-lg border border-white/[0.08] bg-[#0B0E14] p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="font-mono-num text-[11px] font-bold text-amber-400 shrink-0">
                        #{String(team.slotNumber).padStart(2, '0')}
                      </span>
                      <span className="text-xs font-bold text-slate-100 truncate">
                        {team.teamName}
                      </span>
                      <span className="inline-flex items-center rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300 whitespace-nowrap shrink-0">
                        Discord Verified ✅
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-semibold text-slate-300">
                        {team.subGroupLabel}
                      </span>
                      {onRemoveVerifiedTeam && (
                        <button
                          type="button"
                          onClick={() => onRemoveVerifiedTeam(team.id)}
                          aria-label={`Remove ${team.teamName}`}
                          className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {team.players.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {team.players.slice(0, 4).map((player, pIdx) => (
                        <span
                          key={`${team.id}-p-${pIdx}`}
                          className="rounded-full border border-[#5865F2]/35 bg-[#5865F2]/10 px-2 py-0.5 text-[10px] font-medium text-indigo-200"
                        >
                          {player.startsWith('@') ? player : `@${player}`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Active Group Quick Actions into Calculator */}
          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0B0E14] px-2.5 py-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-100 truncate">
                {activeGroup.label} loaded ({activeGroup.teams.length} squads)
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {activeGroup.teams
                  .slice(0, 4)
                  .map((t) => t.name)
                  .join(', ')}
                {activeGroup.teams.length > 4
                  ? ` +${activeGroup.teams.length - 4} more`
                  : ''}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onNavigateMatches && (
                <button
                  type="button"
                  onClick={onNavigateMatches}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                >
                  <Calculator className="h-3 w-3" />
                  <span>Score</span>
                  <ChevronRight className="h-3 w-3" />
                </button>
              )}
              {onNavigateStandings && (
                <button
                  type="button"
                  onClick={onNavigateStandings}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-500/40 whitespace-nowrap"
                >
                  <Trophy className="h-3 w-3 text-amber-400" />
                  <span>Rank</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
