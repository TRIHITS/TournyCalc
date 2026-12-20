import React, { useMemo, useRef, useState } from 'react';
import { useViewportMode } from './ViewportModeContext';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileJson,
  Image as ImageIcon,
  Link2,
  Mail,
  MessageCircle,
  Mic,
  Radio,
  RefreshCw,
  Search,
  Share2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import {
  GmailLinkedAccount,
  TeamStanding,
  Tournament,
  WorkspaceTab,
} from '../types/tournament';
import {
  buildGmailComposeUrl,
  buildTopStandingsSummary,
  buildTournamentShareUrl,
  buildWhatsAppShareUrl,
} from '../utils/gmailShare';
import {
  copyTextToClipboard,
  downloadBlob,
  readFileAsText,
} from '../utils/platform';
import {
  exportStandingsCsv,
  formatStandingsText,
  getMultiGroupStageOptions,
  getScopedTeamsAndMatches,
  isMatchActive,
} from '../utils/scoring';
import { DiscordOrganizerAccount } from '../utils/discordAuth';
import {
  DISCORD_GROUP_SIZE,
  DiscordSyncSnapshot,
  getSubGroups,
  hasSubGroups,
  VerifiedDiscordTeam,
} from '../utils/discordSlotsSync';
import { DiscordSlotsPanel } from './DiscordSlotsPanel';
import { SquadLogoBadge } from './SquadLogoBadge';

interface StandingsViewProps {
  tournament: Tournament;
  standings: TeamStanding[];
  gmailAccount?: GmailLinkedAccount | null;
  discordAccount?: DiscordOrganizerAccount | null;
  cloudEmail?: string | null;
  isSharedPreview?: boolean;
  readOnly?: boolean;
  canLiveShare?: boolean;
  activeLiveShareUrl?: string | null;
  discordSync?: DiscordSyncSnapshot | null;
  verifiedTeams?: VerifiedDiscordTeam[];
  teamsPerGroupLimit?: number;
  selectedDiscordGroupKey?: string | null;
  isSyncingDiscord?: boolean;
  discordSyncError?: string | null;
  discordSyncNotice?: string | null;
  onSyncDiscordSlots?: () => void;
  onSelectDiscordGroup?: (groupKey: string) => void;
  onOpenConnectBot?: () => void;
  onOpenQuickPaste?: () => void;
  onCreateSubGroup?: () => void;
  onAutoGenerateSubGroups?: () => void;
  onEnableLiveShare?: () => Promise<string | null>;
  onDisableLiveShare?: () => Promise<void>;
  onOpenShareLinks?: () => void;
  onRequestCloudSignIn?: () => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onSelectGroup?: (groupId: string) => void;
  onImportTournament?: (raw: Partial<Tournament>) => void;
}

type StandingsSortMode = 'official' | 'kills' | 'booyahs' | 'avg';

function formatScenarioCombo(
  neededPts: number,
  rules: Tournament['rules']
): string | null {
  if (!Number.isFinite(neededPts) || neededPts <= 0) return null;
  const kp = Math.max(0, rules.killPoints || 0);
  const p1 = (rules.placementPoints[1] ?? 12) + (rules.booyahBonus ?? 0);
  const maxSingleMatch = p1 + kp * 12;
  if (neededPts > maxSingleMatch) return null;

  if (kp <= 0) {
    const ranks = Object.entries(rules.placementPoints)
      .map(([r, pts]) => ({
        rank: Number(r),
        pts: Number(r) === 1 ? pts + (rules.booyahBonus ?? 0) : pts,
      }))
      .filter((x) => Number.isFinite(x.rank) && x.pts >= neededPts)
      .sort((a, b) => a.pts - b.pts);
    if (ranks.length === 0) return null;
    return ranks[0].rank === 1 ? '#1 Booyah' : `#${ranks[0].rank}`;
  }

  if (neededPts <= kp * 3) {
    const k = Math.ceil(neededPts / kp);
    return `${k} ${k === 1 ? 'Kill' : 'Kills'}`;
  }

  const candidateRanks = [2, 3, 4, 5, 6, 8, 1];
  for (const r of candidateRanks) {
    const pPts =
      r === 1
        ? (rules.placementPoints[1] ?? 12) + (rules.booyahBonus ?? 0)
        : (rules.placementPoints[r] ?? 0);
    if (pPts > neededPts && r !== 1) continue;
    const rem = Math.max(0, neededPts - pPts);
    const killsNeeded = Math.ceil(rem / kp);
    if (killsNeeded <= (r === 1 ? 12 : 6)) {
      const rankText = r === 1 ? '#1 Booyah' : `#${r}`;
      if (killsNeeded === 0) return rankText;
      return `${rankText} + ${killsNeeded} ${killsNeeded === 1 ? 'Kill' : 'Kills'}`;
    }
  }

  const booyahRem = Math.max(0, neededPts - p1);
  const booyahKills = Math.ceil(booyahRem / kp);
  return booyahKills === 0
    ? '#1 Booyah'
    : `#1 Booyah + ${booyahKills} ${booyahKills === 1 ? 'Kill' : 'Kills'}`;
}

function buildCasterScenario(
  row: TeamStanding,
  officialStandings: TeamStanding[],
  rules: Tournament['rules'],
  rushTarget: number
): { leaderLine: string; thresholdLine: string | null } {
  const leader = officialStandings[0];
  const runnerUp = officialStandings[1];

  let leaderLine = '#1 Leader';
  if (row.rank === 1) {
    if (runnerUp) {
      const lead = row.totalPts - runnerUp.totalPts;
      const vsTag = runnerUp.team.tag || runnerUp.team.name;
      leaderLine =
        lead > 0
          ? `#1 Leader · Leading #2 (${vsTag}) by +${lead} PTS`
          : `#1 Leader · Tied with #2 (${vsTag}) on ${row.totalPts} PTS`;
    }
  } else if (leader) {
    const needOvertake = Math.max(1, leader.totalPts - row.totalPts + 1);
    const combo = formatScenarioCombo(needOvertake, rules);
    leaderLine = `Needs +${needOvertake} PTS${combo ? ` (${combo})` : ''} to take #1`;
  }

  let thresholdLine: string | null = null;
  if (rushTarget > 0) {
    if (row.championRushWinner) {
      thresholdLine = '👑 Crowned Champion Rush Winner!';
    } else if (row.championRushEligible) {
      thresholdLine = `👑 Match Point Active (${row.totalPts}/${rushTarget} PTS) — Next #1 Booyah wins title`;
    } else {
      const needRush = Math.max(1, rushTarget - row.totalPts);
      const combo = formatScenarioCombo(needRush, rules);
      thresholdLine = `Needs +${needRush} PTS${combo ? ` (${combo})` : ''} to reach 👑 Champion Rush (${rushTarget} PTS)`;
    }
  } else if (rules.qualificationCutoff > 0 && officialStandings.length > 0) {
    const cutoff = Math.min(rules.qualificationCutoff, officialStandings.length);
    const cutoffTeam = officialStandings[cutoff - 1];
    const firstOutside = officialStandings[cutoff];
    if (row.rank <= cutoff) {
      if (firstOutside) {
        const buffer = Math.max(0, row.totalPts - firstOutside.totalPts);
        thresholdLine =
          buffer > 0
            ? `Inside Top ${cutoff} Cutoff (+${buffer} PTS cushion over #${cutoff + 1})`
            : `On Top ${cutoff} Cutoff bubble (tied with #${cutoff + 1})`;
      } else {
        thresholdLine = `Inside Top ${cutoff} Qualification Cutoff`;
      }
    } else if (cutoffTeam) {
      const needQual = Math.max(1, cutoffTeam.totalPts - row.totalPts + 1);
      const combo = formatScenarioCombo(needQual, rules);
      thresholdLine = `Needs +${needQual} PTS${combo ? ` (${combo})` : ''} to cross Top ${cutoff} Cutoff`;
    }
  }

  return { leaderLine, thresholdLine };
}

export const StandingsView: React.FC<StandingsViewProps> = ({
  tournament,
  standings,
  gmailAccount = null,
  discordAccount = null,
  cloudEmail = null,
  isSharedPreview = false,
  readOnly = false,
  canLiveShare = false,
  activeLiveShareUrl = null,
  discordSync = null,
  verifiedTeams = [],
  teamsPerGroupLimit = DISCORD_GROUP_SIZE,
  selectedDiscordGroupKey = null,
  isSyncingDiscord = false,
  discordSyncError = null,
  discordSyncNotice = null,
  onSyncDiscordSlots,
  onSelectDiscordGroup,
  onOpenConnectBot,
  onOpenQuickPaste,
  onCreateSubGroup,
  onAutoGenerateSubGroups,
  onEnableLiveShare,
  onDisableLiveShare,
  onOpenShareLinks,
  onRequestCloudSignIn,
  onNavigateTab,
  onSelectGroup,
  onImportTournament,
}) => {
  const { isMobileMode } = useViewportMode();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareTab, setShareTab] = useState<'live' | 'snapshot'>(() =>
    activeLiveShareUrl || canLiveShare ? 'live' : 'snapshot'
  );
  const [togglingLive, setTogglingLive] = useState(false);
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string>('');
  const [generatedVersionKey, setGeneratedVersionKey] = useState<string>('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'overall' | 'matrix'>('overall');
  const [sortMode, setSortMode] = useState<StandingsSortMode>('official');
  const [importError, setImportError] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const scoped = useMemo(
    () => getScopedTeamsAndMatches(tournament),
    [tournament]
  );

  const activeMatches = useMemo(
    () =>
      scoped.matches
        .filter(isMatchActive)
        .sort((a, b) => a.number - b.number),
    [scoped.matches]
  );

  const totalEliminations = useMemo(
    () => standings.reduce((sum, s) => sum + s.totalKills, 0),
    [standings]
  );

  const rushTarget = Math.max(0, scoped.group?.championRushTarget ?? 0);
  const rushWinner = useMemo(
    () => standings.find((s) => s.championRushWinner),
    [standings]
  );

  const displayedStandings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? standings.filter(
          (s) =>
            s.team.name.toLowerCase().includes(q) ||
            s.team.tag.toLowerCase().includes(q) ||
            (s.team.igl && s.team.igl.toLowerCase().includes(q))
        )
      : [...standings];

    if (sortMode === 'kills') {
      filtered.sort(
        (a, b) => b.totalKills - a.totalKills || a.rank - b.rank
      );
    } else if (sortMode === 'booyahs') {
      filtered.sort(
        (a, b) => b.booyahs - a.booyahs || a.rank - b.rank
      );
    } else if (sortMode === 'avg') {
      filtered.sort((a, b) => {
        const avgA = a.matchesPlayed > 0 ? a.totalPts / a.matchesPlayed : 0;
        const avgB = b.matchesPlayed > 0 ? b.totalPts / b.matchesPlayed : 0;
        return avgB - avgA || a.rank - b.rank;
      });
    }
    return filtered;
  }, [standings, searchQuery, sortMode]);

  const leader = standings[0];
  const cutoff = tournament.rules.qualificationCutoff;
  const isCS = tournament.format === 'clash_squad';

  const currentVersionKey = `${tournament.id}:${tournament.updatedAt}:${tournament.activeGroupId}`;
  const isGeneratedStale =
    Boolean(generatedShareUrl) && generatedVersionKey !== currentVersionKey;

  const effectiveShareUrl =
    shareTab === 'live' && activeLiveShareUrl
      ? activeLiveShareUrl
      : generatedShareUrl || undefined;

  const gmailComposeUrl = useMemo(
    () =>
      buildGmailComposeUrl(
        tournament,
        standings,
        gmailAccount,
        cloudEmail,
        effectiveShareUrl
      ),
    [tournament, standings, gmailAccount, cloudEmail, effectiveShareUrl]
  );

  const whatsappShareUrl = useMemo(
    () =>
      buildWhatsAppShareUrl(tournament, standings, effectiveShareUrl),
    [tournament, standings, effectiveShareUrl]
  );

  const supportsNavigatorShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyText = async () => {
    const text = formatStandingsText(tournament, standings);
    const ok = await copyTextToClipboard(text);
    setCopiedText(ok);
    if (ok) {
      setTimeout(() => setCopiedText(false), 1800);
    }
  };

  const handleOpenShareModal = () => {
    if (onOpenShareLinks) {
      onOpenShareLinks();
      return;
    }
    if (!generatedShareUrl || isGeneratedStale) {
      const url = buildTournamentShareUrl(tournament);
      setGeneratedShareUrl(url);
      setGeneratedVersionKey(currentVersionKey);
    }
    if (activeLiveShareUrl) {
      setShareTab('live');
    } else if (!canLiveShare) {
      setShareTab('snapshot');
    }
    setShareFeedback(null);
    setCopiedLink(false);
    setShareModalOpen(true);
  };

  const handleActivateLiveShare = async () => {
    if (!onEnableLiveShare) return;
    setTogglingLive(true);
    setShareFeedback(null);
    try {
      const liveUrl = await onEnableLiveShare();
      if (liveUrl) {
        setShareTab('live');
        setShareFeedback('Live link active! Scores update viewers automatically.');
      }
    } finally {
      setTogglingLive(false);
    }
  };

  const handlePauseLiveShare = async () => {
    if (!onDisableLiveShare) return;
    setTogglingLive(true);
    setShareFeedback(null);
    try {
      await onDisableLiveShare();
      setShareFeedback('Live stream paused.');
    } finally {
      setTogglingLive(false);
    }
  };

  const handleGenerateShareLink = () => {
    const url = buildTournamentShareUrl(tournament);
    setGeneratedShareUrl(url);
    setGeneratedVersionKey(currentVersionKey);
    setShareFeedback(null);
    setCopiedLink(false);
  };

  const resolveActiveUrlForAction = (): string => {
    if (shareTab === 'live' && activeLiveShareUrl) {
      return activeLiveShareUrl;
    }
    const snap = generatedShareUrl || buildTournamentShareUrl(tournament);
    if (!generatedShareUrl) {
      setGeneratedShareUrl(snap);
      setGeneratedVersionKey(currentVersionKey);
    }
    return snap;
  };

  const handleCopyShareLink = async () => {
    const url = resolveActiveUrlForAction();
    const ok = await copyTextToClipboard(url);
    setCopiedLink(ok);
    if (ok) {
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleSystemShare = async () => {
    const url = resolveActiveUrlForAction();
    const summary = buildTopStandingsSummary(tournament, standings, 6);
    if (supportsNavigatorShare) {
      try {
        await navigator.share({
          title: `${tournament.name} (${tournament.stage}) — Points Table`,
          text: `${summary}\n\nOpen ${shareTab === 'live' && activeLiveShareUrl ? 'LIVE Auto-Updating' : 'Interactive'} Tournament Table:`,
          url,
        });
        setShareFeedback('Shared via system share sheet.');
        window.setTimeout(() => setShareFeedback(null), 2200);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }
    const link = document.createElement('a');
    link.href = buildWhatsAppShareUrl(tournament, standings, url);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(tournament, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const filename = `${tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'tournament'}-backup.json`;
    downloadBlob(blob, filename);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportTournament) return;
    setImportError(null);
    try {
      const text = await readFileAsText(file);
      const parsed = JSON.parse(text) as Partial<Tournament>;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.teams)) {
        setImportError('Invalid tournament backup JSON file.');
        return;
      }
      onImportTournament(parsed);
    } catch {
      setImportError('Could not read tournament backup JSON.');
    }
  };

  const hasLeader = Boolean(
    leader &&
      (activeMatches.length > 0 ||
        (isCS && tournament.bracket.some((b) => b.winnerId)))
  );

  return (
    <div className="flex flex-1 min-h-0 w-full flex-col overflow-hidden gap-2">
      {/* Pinned Top Controls & Compact KPI Bar */}
      <div className="shrink-0 space-y-2">
        {!readOnly && onSyncDiscordSlots && onSelectDiscordGroup && (
          <DiscordSlotsPanel
            variant="compact"
            discordSync={discordSync}
            verifiedTeams={verifiedTeams}
            teamsPerGroupLimit={teamsPerGroupLimit}
            selectedGroupKey={selectedDiscordGroupKey}
            discordAccount={discordAccount}
            subGroups={hasSubGroups(tournament) ? getSubGroups(tournament) : []}
            activeSubGroupId={tournament.activeGroupId}
            isSyncing={isSyncingDiscord}
            syncError={discordSyncError}
            syncNotice={discordSyncNotice}
            onSyncDiscordSlots={onSyncDiscordSlots}
            onSelectDiscordGroup={onSelectDiscordGroup}
            onOpenConnectBot={onOpenConnectBot}
            onOpenQuickPaste={onOpenQuickPaste}
            onSelectSubGroup={onSelectGroup}
            onCreateSubGroup={onCreateSubGroup}
            onAutoGenerateSubGroups={onAutoGenerateSubGroups}
            onRequestSignIn={onRequestCloudSignIn}
          />
        )}
        {hasSubGroups(tournament) && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-amber-500/25 bg-[#121722] p-1">
            {getSubGroups(tournament).map((sg) => {
              const active = sg.id === scoped.group?.id;
              return (
                <button
                  key={sg.id}
                  type="button"
                  onClick={() => onSelectGroup?.(sg.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {sg.name} ({sg.teamIds.length})
                </button>
              );
            })}
          </div>
        )}
        {tournament.format === 'multi_group' && tournament.groups.length > 0 && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-white/[0.08] bg-[#121722] p-1">
            {getMultiGroupStageOptions(tournament, 'standings').map((opt) => {
              const active = opt.id === scoped.group?.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectGroup?.(opt.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {opt.label} ({opt.count})
                </button>
              );
            })}
          </div>
        )}

        {/* Compact 4-Column Single-Row KPI Strip */}
        <div
          className={`grid grid-cols-4 gap-1.5 ${isMobileMode ? '' : 'md:gap-3'}`}
        >
          <div
            className={`tc-cyber-stat rounded-lg border border-white/[0.08] bg-[#121722] px-2 py-1.5 min-w-0 ${
              isMobileMode ? '' : 'md:px-4 md:py-2.5'
            }`}
          >
            <div
              className={`text-[10px] font-medium text-slate-400 truncate ${
                isMobileMode ? '' : 'md:text-xs'
              }`}
            >
              {tournament.format === 'solo_duo' ? 'Slots' : 'Squads'}
            </div>
            <div
              className={`font-mono-num text-sm font-bold text-slate-100 leading-tight ${
                isMobileMode ? '' : 'md:text-lg'
              }`}
            >
              {scoped.teams.length}
            </div>
          </div>

          <div
            className={`tc-cyber-stat rounded-lg border border-white/[0.08] bg-[#121722] px-2 py-1.5 min-w-0 ${
              isMobileMode ? '' : 'md:px-4 md:py-2.5'
            }`}
          >
            <div
              className={`text-[10px] font-medium text-slate-400 truncate ${
                isMobileMode ? '' : 'md:text-xs'
              }`}
            >
              {isCS ? 'Series' : 'Matches'}
            </div>
            <div
              className={`font-mono-num text-sm font-bold text-slate-100 leading-tight ${
                isMobileMode ? '' : 'md:text-lg'
              }`}
            >
              {isCS
                ? tournament.bracket.filter((b) => b.winnerId !== null).length
                : activeMatches.length}
              <span
                className={`text-[10px] font-normal text-slate-500 ${
                  isMobileMode ? '' : 'md:text-xs'
                }`}
              >
                /{isCS ? tournament.bracket.length : scoped.matches.length}
              </span>
            </div>
          </div>

          <div
            className={`tc-cyber-stat rounded-lg border border-white/[0.08] bg-[#121722] px-2 py-1.5 min-w-0 ${
              isMobileMode ? '' : 'md:px-4 md:py-2.5'
            }`}
          >
            <div
              className={`text-[10px] font-medium text-slate-400 truncate ${
                isMobileMode ? '' : 'md:text-xs'
              }`}
            >
              {isCS ? 'Rounds' : 'Kills'}
            </div>
            <div
              className={`font-mono-num text-sm font-bold text-slate-100 leading-tight ${
                isMobileMode ? '' : 'md:text-lg'
              }`}
            >
              {totalEliminations}
            </div>
          </div>

          <div
            className={`tc-cyber-stat rounded-lg border border-white/[0.08] bg-[#121722] px-2 py-1.5 min-w-0 ${
              isMobileMode ? '' : 'md:px-4 md:py-2.5'
            }`}
          >
            <div
              className={`text-[10px] font-medium text-slate-400 truncate ${
                isMobileMode ? '' : 'md:text-xs'
              }`}
            >
              {rushWinner ? 'Champion' : 'Leader'}
            </div>
            <div
              className={`tc-cyber-squad-name truncate font-display text-xs font-bold text-amber-400 leading-tight mt-0.5 ${
                isMobileMode ? '' : 'md:text-base'
              }`}
            >
              {hasLeader && leader ? leader.team.tag || leader.team.name : 'Pending'}
            </div>
          </div>
        </div>

        {/* Search + Overall/Matrix + Sort */}
        <div
          className={`flex items-center gap-1.5 ${isMobileMode ? '' : 'md:gap-2.5'}`}
        >
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search squad..."
              className="w-full rounded-lg border border-white/10 bg-[#121722] py-1.5 pl-8 pr-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          {!isCS && activeMatches.length > 0 && (
            <>
              <div className="inline-flex shrink-0 items-center rounded-lg border border-white/10 bg-[#121722] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('overall')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    viewMode === 'overall'
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  Overall
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('matrix')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    viewMode === 'matrix'
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  Matrix
                </button>
              </div>

              <select
                aria-label="Sort standings"
                value={sortMode}
                onChange={(e) =>
                  setSortMode(e.target.value as StandingsSortMode)
                }
                className={`max-w-[6.5rem] shrink-0 rounded-lg border border-white/10 bg-[#121722] px-1.5 py-1.5 text-[11px] font-medium text-slate-200 focus:border-amber-500 focus:outline-none ${
                  isMobileMode ? '' : 'md:max-w-[9rem] md:px-2.5 md:text-xs'
                }`}
              >
                <option value="official">Official</option>
                <option value="kills">Kills</option>
                <option value="booyahs">Booyahs</option>
                <option value="avg">Avg Pts</option>
              </select>
            </>
          )}
        </div>

        {/* Compact Action Strip */}
        <div className="flex items-center gap-1.5">
          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportJson}
          />

          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.06] whitespace-nowrap min-w-0"
          >
            {copiedText ? (
              <Check className="h-3 w-3 text-emerald-400 shrink-0" />
            ) : (
              <Copy className="h-3 w-3 text-slate-400 shrink-0" />
            )}
            <span className="truncate">{copiedText ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={() => exportStandingsCsv(tournament, standings)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.06] whitespace-nowrap shrink-0"
          >
            <Download className="h-3 w-3 text-slate-400" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            title="Export tournament backup JSON"
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/[0.06] whitespace-nowrap shrink-0"
          >
            <FileJson className="h-3 w-3 text-slate-400" />
            <span>JSON</span>
          </button>

          {!isSharedPreview && !readOnly && onImportTournament && (
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              title="Import tournament backup JSON"
              className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-[#121722] p-1.5 text-slate-300 hover:bg-white/[0.06] shrink-0"
              aria-label="Restore JSON backup"
            >
              <Upload className="h-3.5 w-3.5 text-slate-400" />
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={handleOpenShareModal}
              className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap min-w-0 transition-colors ${
                activeLiveShareUrl
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
              }`}
            >
              {activeLiveShareUrl ? (
                <Radio className="h-3 w-3 shrink-0 animate-pulse" />
              ) : (
                <Link2 className="h-3 w-3 shrink-0" />
              )}
              <span className="truncate">
                {activeLiveShareUrl ? 'Live Link' : 'Share Links'}
              </span>
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => onNavigateTab('poster')}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              <ImageIcon className="h-3 w-3 shrink-0" />
              <span>Poster</span>
            </button>
          )}
        </div>

        {importError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-300">
            {importError}
          </div>
        )}
      </div>

      {/* Scrollable Standings Table Container — ZERO Horizontal Scrolling */}
      <div className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#121722]">
        {!isCS && activeMatches.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
            <h3 className="font-display text-base font-semibold text-slate-100">
              No match results entered yet
            </h3>
            <p className="mt-1 max-w-xs text-xs text-slate-400">
              Score your first lobby to calculate placement points, eliminations, and Booyah tie-breakers.
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onNavigateTab('matches')}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <Calculator className="h-4 w-4" />
                <span>Score Match 1</span>
              </button>
            )}
          </div>
        ) : viewMode === 'matrix' && !isCS ? (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden divide-y divide-white/[0.06]">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.08] bg-[#0F131C] px-3 py-2 text-[11px] font-medium text-slate-400">
              <span>Match-by-Match Breakdown</span>
              <span className="font-mono-num text-amber-400">Total Pts</span>
            </div>
            {displayedStandings.map((row) => {
              const bdMap = new Map(row.breakdowns.map((b) => [b.matchId, b]));
              return (
                <div
                  key={row.team.id}
                  className={`px-3 py-2.5 space-y-2 ${
                    row.rank === 1
                      ? 'tc-rank-row-1 bg-amber-500/[0.05]'
                      : row.rank === 2
                        ? 'tc-rank-row-2'
                        : row.rank === 3
                          ? 'tc-rank-row-3'
                          : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono-num text-[11px] font-bold ${
                          row.rank === 1
                            ? 'bg-amber-500 text-slate-950'
                            : row.rank === 2
                              ? 'bg-slate-200 text-slate-950'
                              : row.rank === 3
                                ? 'bg-amber-700/80 text-amber-100'
                                : 'bg-white/[0.05] text-slate-300'
                        }`}
                      >
                        {String(row.rank).padStart(2, '0')}
                      </span>
                      <SquadLogoBadge
                        name={row.team.name}
                        tag={row.team.tag}
                        slot={row.team.slot}
                        logoDataUrl={row.team.logoDataUrl}
                        size="xs"
                      />
                      <span className="tc-cyber-squad-name truncate text-xs font-semibold text-slate-100">
                        {row.team.name}
                      </span>
                    </div>
                    <span className="tc-score-badge font-mono-num text-sm font-bold text-amber-400 shrink-0">
                      {row.totalPts} pts
                    </span>
                  </div>

                  <div
                    className={`grid grid-cols-3 gap-1.5 ${
                      isMobileMode ? '' : 'md:grid-cols-4 lg:grid-cols-6 md:gap-2'
                    }`}
                  >
                    {activeMatches.map((m) => {
                      const b = bdMap.get(m.id);
                      return (
                        <div
                          key={m.id}
                          className="rounded-lg border border-white/[0.06] bg-[#0B0E14] px-2 py-1 font-mono-num"
                        >
                          <div className="flex items-center justify-between text-[10px] text-slate-500">
                            <span>M{m.number}</span>
                            <span
                              className={`font-semibold ${
                                b?.rank === 1 ? 'text-amber-400' : 'text-slate-200'
                              }`}
                            >
                              {b && b.rank !== null ? `${b.totalPts}p` : '—'}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {b && b.rank !== null
                              ? `#${b.rank} · ${b.kills}K`
                              : 'No score'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
            {/* Sticky Responsive Column Header */}
            <div
              className={`sticky top-0 z-10 grid grid-cols-[2.25rem_minmax(0,1fr)_1.6rem_1.6rem_1.9rem_2.5rem] items-center gap-1 border-b border-white/[0.08] bg-[#0F131C] px-2.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 ${
                isMobileMode
                  ? ''
                  : 'md:grid-cols-[3.25rem_minmax(0,1fr)_3.5rem_3.5rem_4rem_4.75rem] md:gap-2 md:px-4 md:py-2.5 md:text-[11px]'
              }`}
            >
              <div className="font-mono-num">#</div>
              <div className="flex items-center gap-1.5 truncate">
                <span>Squad</span>
                <span aria-hidden="true" className="tc-cyber-telemetry">
                  TBL.01 // LIVE
                </span>
              </div>
              <div className="text-right font-mono-num">M</div>
              <div className="text-right font-mono-num">
                {isCS ? 'W' : 'B'}
              </div>
              <div className="text-right font-mono-num">
                {isCS ? 'R' : 'K'}
              </div>
              <div className="text-right font-mono-num text-amber-400">Pts</div>
            </div>

            {displayedStandings.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-400">
                No squads match &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {displayedStandings.map((row) => {
                  const isExpanded = expandedTeamId === row.team.id;
                  const showCutoffAfter =
                    !searchQuery.trim() &&
                    sortMode === 'official' &&
                    cutoff > 0 &&
                    cutoff < standings.length &&
                    row.rank === cutoff;

                  return (
                    <React.Fragment key={row.team.id}>
                      <div
                        onClick={() =>
                          !isCS &&
                          setExpandedTeamId(isExpanded ? null : row.team.id)
                        }
                        className={`grid grid-cols-[2.25rem_minmax(0,1fr)_1.6rem_1.6rem_1.9rem_2.5rem] items-center gap-1 px-2.5 py-2 transition-colors hover:bg-white/[0.03] ${
                          isMobileMode
                            ? ''
                            : 'md:grid-cols-[3.25rem_minmax(0,1fr)_3.5rem_3.5rem_4rem_4.75rem] md:gap-2 md:px-4 md:py-2.5'
                        } ${
                          !isCS ? 'cursor-pointer' : ''
                        } ${
                          row.rank === 1
                            ? 'tc-rank-row-1 bg-amber-500/[0.05]'
                            : row.rank === 2
                              ? 'tc-rank-row-2'
                              : row.rank === 3
                                ? 'tc-rank-row-3'
                                : ''
                        }`}
                      >
                        {/* Rank + Delta */}
                        <div className="flex flex-col items-start font-mono-num">
                          <span
                            className={`inline-flex h-5 w-6 items-center justify-center rounded text-[11px] font-bold ${
                              row.rank === 1
                                ? 'bg-amber-500 text-slate-950'
                                : row.rank === 2
                                  ? 'bg-slate-200 text-slate-950'
                                  : row.rank === 3
                                    ? 'bg-amber-700/80 text-amber-100'
                                    : 'text-slate-300'
                            }`}
                          >
                            {String(row.rank).padStart(2, '0')}
                          </span>
                          {row.rankDelta !== null && row.rankDelta !== 0 && (
                            <span
                              className={`mt-0.5 inline-flex items-center text-[9px] font-semibold ${
                                row.rankDelta > 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {row.rankDelta > 0 ? (
                                <ArrowUp className="h-2.5 w-2.5" />
                              ) : (
                                <ArrowDown className="h-2.5 w-2.5" />
                              )}
                              {Math.abs(row.rankDelta)}
                            </span>
                          )}
                        </div>

                        {/* Squad Identity */}
                        <div className="flex items-center gap-1.5 min-w-0">
                          {!isCS &&
                            (isExpanded ? (
                              <ChevronDown className="h-3 w-3 shrink-0 text-slate-500" />
                            ) : (
                              <ChevronRight className="h-3 w-3 shrink-0 text-slate-500" />
                            ))}
                          <SquadLogoBadge
                            name={row.team.name}
                            tag={row.team.tag}
                            slot={row.team.slot}
                            logoDataUrl={row.team.logoDataUrl}
                            size="xs"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 min-w-0">
                              <span className="tc-cyber-squad-name truncate text-xs font-semibold text-slate-100">
                                {row.team.name}
                              </span>
                              {row.championRushWinner ? (
                                <span className="shrink-0 rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold text-emerald-300">
                                  WIN
                                </span>
                              ) : row.championRushEligible ? (
                                <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300">
                                  MP
                                </span>
                              ) : null}
                            </div>
                            <div className="truncate font-mono-num text-[10px] text-slate-500">
                              #{String(row.team.slot).padStart(2, '0')}
                              {row.team.tag ? ` · ${row.team.tag}` : ''}
                              {` · ${row.placementPts + row.booyahBonusPts}P`}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono-num text-xs text-slate-300">
                          {row.matchesPlayed}
                        </div>

                        <div
                          className={`text-right font-mono-num text-xs ${
                            row.booyahs > 0
                              ? 'font-bold text-amber-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {row.booyahs}
                        </div>

                        <div className="text-right font-mono-num text-xs text-slate-300">
                          {row.totalKills}
                        </div>

                        <div className="text-right font-mono-num text-sm font-bold text-slate-50">
                          <span className="tc-score-badge">{row.totalPts}</span>
                        </div>
                      </div>

                      {isExpanded && !isCS && (() => {
                        const scenario = buildCasterScenario(
                          row,
                          standings,
                          tournament.rules,
                          rushTarget
                        );
                        return (
                        <div className="border-t border-white/[0.04] bg-[#0D111A] px-3 py-2.5 space-y-2">
                          {/* Caster Scenario Analyzer Card */}
                          <div className="tc-caster-scenario-card rounded-lg border border-amber-500/30 bg-gradient-to-r from-[#1a132b] via-[#151226] to-[#17111a] px-2.5 py-2 space-y-1">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                              <Mic className="h-3 w-3 text-amber-400 shrink-0" />
                              <span>Caster Scenario</span>
                            </div>
                            <div className="text-xs font-semibold text-slate-100 leading-snug">
                              {scenario.leaderLine}
                            </div>
                            {scenario.thresholdLine && (
                              <div className="text-[11px] font-medium text-amber-200/90 leading-snug">
                                {scenario.thresholdLine}
                              </div>
                            )}
                          </div>

                          <div className="text-[11px] font-medium text-slate-400">
                            Match Breakdown · {row.team.name}
                          </div>
                          <div
                            className={`grid grid-cols-1 gap-1.5 ${
                              isMobileMode
                                ? ''
                                : 'md:grid-cols-2 lg:grid-cols-3 md:gap-2'
                            }`}
                          >
                            {row.breakdowns.map((b) => (
                              <div
                                key={b.matchId}
                                className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#121722] px-2.5 py-1.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-medium text-slate-200 truncate">
                                    M{b.matchNumber} · {b.map}
                                  </div>
                                  <div className="font-mono-num text-[10px] text-slate-400">
                                    {b.rank !== null
                                      ? `Rank #${b.rank} · ${b.kills} kills`
                                      : 'Not scored'}
                                  </div>
                                </div>
                                <div className="text-right font-mono-num shrink-0">
                                  <div className="font-semibold text-amber-400">
                                    {b.totalPts} pts
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {b.placementPts}P + {b.killPts}K
                                    {b.penaltyPts !== 0
                                      ? ` ${b.penaltyPts > 0 ? '+' : ''}${b.penaltyPts}`
                                      : ''}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                        );
                      })()}

                      {showCutoffAfter && (
                        <div className="bg-amber-500/[0.08] px-3 py-1 text-center font-mono-num text-[10px] font-semibold tracking-wide text-amber-300">
                          Qualification Cutoff · Top {cutoff} Advance
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Share Tournament Link Modal Sheet (Live Auto-Updating + Offline Snapshot) */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-xs"
          onClick={() => setShareModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-tournament-link-heading"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl border-t border-white/15 bg-[#121722] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-3"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-white/20" />

            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2
                  id="share-tournament-link-heading"
                  className="flex items-center gap-2 font-display text-sm font-bold text-slate-100"
                >
                  <Link2 className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>Share Tournament Table</span>
                </h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                  {shareTab === 'live'
                    ? 'Viewers see real-time score, kill & standings updates automatically.'
                    : 'Self-contained offline snapshot link with squads, rules & match scores.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                aria-label="Close share dialog"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!isSharedPreview && (
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0B0E14] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setShareTab('live');
                    setCopiedLink(false);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-[11px] font-bold transition-colors ${
                    shareTab === 'live'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Radio className="h-3.5 w-3.5 shrink-0" />
                  <span>Live Auto-Update</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShareTab('snapshot');
                    setCopiedLink(false);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-[11px] font-bold transition-colors ${
                    shareTab === 'snapshot'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                  <span>Offline Snapshot</span>
                </button>
              </div>
            )}

            {shareTab === 'live' && !isSharedPreview ? (
              canLiveShare ? (
                activeLiveShareUrl ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px]">
                      <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span>LIVE SYNC ON · Auto-updates viewers</span>
                      </div>
                      {onDisableLiveShare && (
                        <button
                          type="button"
                          disabled={togglingLive}
                          onClick={() => void handlePauseLiveShare()}
                          className="text-[10px] font-semibold text-slate-300 underline hover:text-white disabled:opacity-50"
                        >
                          Pause
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      readOnly
                      aria-label="Live updating tournament link"
                      value={activeLiveShareUrl}
                      onClick={(e) => e.currentTarget.select()}
                      className="w-full rounded-lg border border-emerald-500/35 bg-[#0B0E14] px-3 py-2 font-mono-num text-[11px] text-emerald-300 focus:border-emerald-400 focus:outline-none select-all"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-500/30 bg-[#0B0E14] p-3.5 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-100">
                      Turn On Live Auto-Updating Link
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-400">
                      Share one permanent link once — every kill, Booyah, and rank change updates the viewer&apos;s screen automatically (works offline too by queueing sync).
                    </p>
                    <button
                      type="button"
                      disabled={togglingLive}
                      onClick={() => void handleActivateLiveShare()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      <span>
                        {togglingLive
                          ? 'Starting Live Link...'
                          : 'Start Live Auto-Updating Link'}
                      </span>
                    </button>
                  </div>
                )
              ) : (
                <div className="rounded-xl border border-amber-500/30 bg-[#0B0E14] p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-amber-300">
                    Sign In for Real-Time Live Updates
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Cloud Sign-In (Google or Phone OTP) unlocks a live link that auto-updates viewers after every match. Or switch to Offline Snapshot for instant zero-login sharing.
                  </p>
                  <div className="flex gap-2">
                    {onRequestCloudSignIn && (
                      <button
                        type="button"
                        onClick={() => {
                          setShareModalOpen(false);
                          onRequestCloudSignIn();
                        }}
                        className="flex-1 rounded-lg bg-amber-500 px-3 py-2 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                      >
                        Sign In for Live Sync
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShareTab('snapshot')}
                      className="rounded-lg border border-white/15 px-3 py-2 text-[11px] font-semibold text-slate-200 hover:bg-white/5"
                    >
                      Use Snapshot
                    </button>
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {tournament.teams.length} squads · {activeMatches.length}{' '}
                    {activeMatches.length === 1 ? 'match' : 'matches'}
                  </span>
                  <button
                    type="button"
                    onClick={handleGenerateShareLink}
                    className="inline-flex items-center gap-1 font-medium text-amber-400 hover:text-amber-300"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>{isGeneratedStale ? 'Refresh' : 'Regenerate'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  readOnly
                  aria-label="Generated shareable tournament link"
                  value={generatedShareUrl}
                  onClick={(e) => e.currentTarget.select()}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 font-mono-num text-[11px] text-amber-300 focus:border-amber-500 focus:outline-none select-all"
                />
              </div>
            )}

            {(shareTab === 'snapshot' || isSharedPreview || Boolean(activeLiveShareUrl)) && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0B0E14] px-3.5 py-2.5 text-xs font-semibold text-slate-100 hover:border-amber-500/50 transition-colors"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4 text-amber-400" />
                  )}
                  <span>
                    {copiedLink
                      ? shareTab === 'live' && activeLiveShareUrl
                        ? 'Live Link Copied!'
                        : 'Share Link Copied!'
                      : shareTab === 'live' && activeLiveShareUrl
                        ? 'Copy Live Auto-Updating Link'
                        : 'Copy Offline Snapshot Link'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  {supportsNavigatorShare ? (
                    <button
                      type="button"
                      onClick={() => void handleSystemShare()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                    >
                      <Share2 className="h-4 w-4 shrink-0" />
                      <span className="truncate">WhatsApp / Share</span>
                    </button>
                  ) : (
                    <a
                      href={whatsappShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="h-4 w-4 shrink-0" />
                      <span className="truncate">Share WhatsApp</span>
                    </a>
                  )}

                  <a
                    href={gmailComposeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-2.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                  >
                    <Mail className="h-4 w-4 shrink-0" />
                    <span className="truncate">Send via Gmail</span>
                  </a>
                </div>
              </div>
            )}

            {shareFeedback && (
              <p className="text-center text-[11px] text-emerald-300">
                {shareFeedback}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
