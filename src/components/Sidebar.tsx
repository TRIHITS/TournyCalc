import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Award,
  Bot,
  Calculator,
  Copy,
  Download,
  GitBranch,
  Image as ImageIcon,
  Layers,
  LogIn,
  LogOut,
  Monitor,
  Plus,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { FORMAT_META } from '../data/presets';
import {
  GmailLinkedAccount,
  ShareLinkMode,
  Tournament,
  WorkspaceTab,
} from '../types/tournament';
import { DiscordOrganizerAccount } from '../utils/discordAuth';
import { DAG_LOGO_PATH } from '../utils/imageUtils';
import { downloadBlob, isOfflineReviewBuild } from '../utils/platform';
import {
  TournyUiMode,
  UI_MODE_OPTIONS,
} from '../utils/uiMode';
import {
  VIEWPORT_MODE_OPTIONS,
  ViewportMode,
} from '../utils/viewportMode';

interface SidebarProps {
  tournaments: Tournament[];
  activeTournament: Tournament | undefined;
  activeTab: WorkspaceTab;
  roleMode?: ShareLinkMode;
  uiMode: TournyUiMode;
  onChangeUiMode: (mode: TournyUiMode) => void;
  viewportMode: ViewportMode;
  onChangeViewportMode: (mode: ViewportMode) => void;
  user: User | null;
  gmailAccount: GmailLinkedAccount | null;
  discordAccount?: DiscordOrganizerAccount | null;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectTournament: (id: string) => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenSetupWizard: () => void;
  onOpenConnectBot?: () => void;
  onDuplicateTournament: (id: string) => void;
  onDeleteTournament: (id: string) => void;
  onLoadSample: () => void;
  onOpenAuthSetup: (step: 'login' | 'setup') => void;
  onSignOut: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  tournaments,
  activeTournament,
  activeTab,
  roleMode = 'admin',
  uiMode,
  onChangeUiMode,
  viewportMode,
  onChangeViewportMode,
  user,
  gmailAccount,
  discordAccount = null,
  isOpenMobile,
  onCloseMobile,
  onSelectTournament,
  onSelectTab,
  onOpenSetupWizard,
  onOpenConnectBot,
  onDuplicateTournament,
  onDeleteTournament,
  onLoadSample,
  onOpenAuthSetup,
  onSignOut,
}) => {
  const isOwnerMode = roleMode === 'admin';
  const isOperatorMode = roleMode === 'operator';
  const isViewerMode = roleMode === 'view';
  const [downloadingOffline, setDownloadingOffline] = useState(false);
  const [offlineDownloadError, setOfflineDownloadError] = useState<string | null>(
    null
  );
  const offlineReviewMode = isOfflineReviewBuild();

  const handleDownloadOfflineVersion = async () => {
    setDownloadingOffline(true);
    setOfflineDownloadError(null);
    try {
      const staticResp = await fetch('./dag-tournycalc-offline.html').catch(
        () => null
      );
      if (staticResp?.ok) {
        const htmlText = await staticResp.text();
        if (htmlText.includes('__DAG_OFFLINE_REVIEW_BUILD__')) {
          downloadBlob(
            new Blob([htmlText], { type: 'text/html;charset=utf-8' }),
            'D.A.G-TournyCalc-Offline.html'
          );
          return;
        }
      }
      const resp = await fetch('/api/offline-bundle');
      if (!resp.ok) {
        throw new Error('Offline package is currently unavailable.');
      }
      const blob = await resp.blob();
      downloadBlob(blob, 'D.A.G-TournyCalc-Offline.html');
    } catch {
      setOfflineDownloadError(
        'Connect online once to download the offline HTML package.'
      );
    } finally {
      setDownloadingOffline(false);
    }
  };

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'standings', label: 'Points Table', icon: Trophy },
    ...(activeTournament?.format === 'clash_squad'
      ? [{ id: 'bracket' as const, label: '4v4 Faceoff', icon: GitBranch }]
      : [{ id: 'matches' as const, label: 'Match Calculator', icon: Calculator }]),
    ...(!isViewerMode && activeTournament?.format === 'multi_group'
      ? [{ id: 'groups' as const, label: 'Groups & Finals', icon: Layers }]
      : []),
    { id: 'mvp', label: 'MVP Leaderboard', icon: Award },
    {
      id: 'teams',
      label:
        activeTournament?.format === 'solo_duo'
          ? 'Players & Slots'
          : 'Squads & Slots',
      icon: Users,
    },
    ...(isOwnerMode && activeTournament?.format !== 'clash_squad'
      ? [{ id: 'rules' as const, label: 'Scoring Rules', icon: SlidersHorizontal }]
      : []),
    ...(!isViewerMode
      ? [{ id: 'poster' as const, label: 'Poster Studio', icon: ImageIcon }]
      : []),
  ];

  const sidebarBody = (
    <div className="tc-sidebar-panel flex h-full h-[100dvh] w-[85%] max-w-xs flex-col bg-[#0F131C] border-r border-white/[0.08] shadow-2xl overflow-hidden">
      {/* Non-clickable Brand Mark */}
      <div className="shrink-0 flex min-h-14 items-center justify-between px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] border-b border-white/[0.08]">
        <div
          aria-hidden="true"
          className="flex items-center gap-2.5 min-w-0 pointer-events-none select-none"
        >
          <img
            src={DAG_LOGO_PATH}
            alt=""
            draggable={false}
            className="h-8 w-8 rounded-md object-contain shrink-0"
          />
          <span className="font-display text-sm font-bold tracking-tight text-slate-200 whitespace-nowrap truncate">
            Tourny<span className="text-amber-400">Calc</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-slate-100 shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Workspace Navigation */}
      <div className="shrink-0 px-3 py-3 border-b border-white/[0.08]">
        <p className="px-3 mb-1.5 text-xs font-medium text-slate-500">
          Workspace
        </p>
        <nav className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = Boolean(activeTournament) && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!activeTournament}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:pointer-events-none ${
                  active
                    ? 'tc-nav-active bg-amber-500/12 text-amber-300'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-amber-400' : 'text-slate-500'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tournament Switcher (Owner full switcher; Operator/Viewer session summary) */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3">
        {isOwnerMode ? (
          <>
            <div className="flex items-center justify-between px-2 mb-2">
              <span className="text-xs font-medium text-slate-500">
                Tournaments ({tournaments.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onOpenSetupWizard();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#b594ff] px-2.5 py-1 text-[11px] font-bold text-[#120822] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Tourney</span>
              </button>
            </div>

            {tournaments.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-xs text-slate-500">
                No tournaments yet. Tap + New Tourney above or load a sample below.
              </div>
            ) : (
              <div className="space-y-1">
                {tournaments.map((t) => {
                  const isSelected = t.id === activeTournament?.id;
                  return (
                    <div
                      key={t.id}
                      className={`group flex items-center justify-between rounded-lg px-3 py-2 transition-colors ${
                        isSelected
                          ? 'bg-white/[0.06] text-slate-100'
                          : 'text-slate-400 hover:bg-white/[0.03] hover:text-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTournament(t.id);
                          onCloseMobile();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-sm font-medium">{t.name}</div>
                        <div className="truncate text-xs text-slate-500">
                          {FORMAT_META[t.format]?.shortLabel ?? 'BR'} ·{' '}
                          {t.teams.length} slots
                        </div>
                      </button>

                      <div className="ml-2 flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          title="Duplicate tournament"
                          aria-label={`Duplicate ${t.name}`}
                          onClick={() => onDuplicateTournament(t.id)}
                          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-slate-200"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete tournament"
                          aria-label={`Delete ${t.name}`}
                          onClick={() => onDeleteTournament(t.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div className="rounded-xl border border-white/[0.08] bg-[#0B0E14] p-3 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              {isOperatorMode ? 'Co-Admin Session' : 'Live Viewer Session'}
            </div>
            <div className="text-xs font-semibold text-slate-100 truncate">
              {activeTournament?.name || 'Live Tournament'}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              {isOperatorMode
                ? 'You can score matches, assign MVP kills, manage slots, and export posters live. Rules and tournament deletion remain locked to the Owner.'
                : 'Read-only live standings, match results, MVP rankings, and slots.'}
            </p>
          </div>
        )}
      </div>

      {/* UI Mode + Sample Loader + Data Setup + Account Footer */}
      {isOwnerMode ? (
        <div className="shrink-0 border-t border-white/[0.08] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2.5">
          <div className="space-y-1.5">
            <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              LAYOUT VIEW
            </p>
            <div
              role="radiogroup"
              aria-label="Layout view"
              className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] p-1"
            >
              {VIEWPORT_MODE_OPTIONS.map((opt) => {
                const isActive = viewportMode === opt.id;
                const Icon = opt.id === 'desktop' ? Monitor : Smartphone;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => onChangeViewportMode(opt.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              UI MODE
            </p>
            <div
              role="radiogroup"
              aria-label="UI Mode"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
            >
              {UI_MODE_OPTIONS.map((opt) => {
                const isActive = uiMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => onChangeUiMode(opt.id)}
                    className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      isActive
                        ? 'tc-ui-pill-active border-amber-500/50 bg-amber-500/12 text-amber-300'
                        : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenAuthSetup('setup');
                onCloseMobile();
              }}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.07] hover:text-white transition-colors whitespace-nowrap"
            >
              Data Setup
            </button>
            <button
              type="button"
              onClick={() => {
                onLoadSample();
                onCloseMobile();
              }}
              className="rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white transition-colors whitespace-nowrap"
            >
              Load Sample
            </button>
          </div>

        {!offlineReviewMode && (
          <div className="space-y-1">
            <button
              type="button"
              disabled={downloadingOffline}
              onClick={() => void handleDownloadOfflineVersion()}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/40 hover:text-amber-300 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>
                {downloadingOffline
                  ? 'Building Offline HTML...'
                  : 'Download Offline App'}
              </span>
            </button>
            {offlineDownloadError && (
              <p className="text-[10px] text-rose-300 px-1">
                {offlineDownloadError}
              </p>
            )}
          </div>
        )}

        {onOpenConnectBot && activeTournament && (
          <button
            type="button"
            onClick={() => {
              onOpenConnectBot();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#5865F2]/40 bg-[#5865F2]/15 px-3 py-2 text-xs font-semibold text-[#A5AEFF] hover:bg-[#5865F2]/25 transition-colors whitespace-nowrap"
          >
            <Bot className="h-3.5 w-3.5 shrink-0" />
            <span>Connect Your Bot</span>
          </button>
        )}

        {!isOwnerMode ? null : user || gmailAccount || discordAccount ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0B0E14] px-2.5 py-2">
            <button
              type="button"
              onClick={() => {
                onOpenAuthSetup('setup');
                onCloseMobile();
              }}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              {discordAccount?.avatarUrl || user?.photoURL ? (
                <img
                  src={discordAccount?.avatarUrl || user?.photoURL || ''}
                  alt={
                    discordAccount?.globalName ||
                    discordAccount?.username ||
                    user?.displayName ||
                    gmailAccount?.displayName ||
                    'Organizer'
                  }
                  className="h-7 w-7 rounded-full object-cover shrink-0 border border-[#5865F2]/40"
                />
              ) : (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-400">
                  {(
                    discordAccount?.username ||
                    gmailAccount?.displayName ||
                    user?.displayName ||
                    user?.phoneNumber ||
                    'U'
                  )[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-slate-200">
                  {discordAccount?.globalName ||
                    discordAccount?.username ||
                    gmailAccount?.displayName ||
                    user?.displayName ||
                    user?.phoneNumber ||
                    'Organizer'}
                </div>
                <div className="truncate font-mono-num text-[10px] text-amber-400/90">
                  {discordAccount
                    ? `ID: ${discordAccount.discordId}`
                    : gmailAccount
                      ? `${gmailAccount.organizerId} · ${gmailAccount.email}`
                      : user?.email
                        ? `Google · ${user.email}`
                        : 'Phone OTP · Cloud Sync'}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-rose-400 shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenAuthSetup('login');
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#5865F2]/20 border border-[#5865F2]/40 px-3 py-2 text-xs font-semibold text-[#A5AEFF] hover:bg-[#5865F2]/30 transition-colors whitespace-nowrap"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Login with Discord / Sign In</span>
          </button>
        )}
      </div>
      ) : (
        <div className="shrink-0 border-t border-white/[0.08] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
          <div className="space-y-1.5">
            <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              LAYOUT VIEW
            </p>
            <div
              role="radiogroup"
              aria-label="Layout view"
              className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] p-1"
            >
              {VIEWPORT_MODE_OPTIONS.map((opt) => {
                const isActive = viewportMode === opt.id;
                const Icon = opt.id === 'desktop' ? Monitor : Smartphone;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => onChangeViewportMode(opt.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            UI MODE
          </p>
          <div
            role="radiogroup"
            aria-label="UI Mode"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {UI_MODE_OPTIONS.map((opt) => {
              const isActive = uiMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => onChangeUiMode(opt.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'tc-ui-pill-active border-amber-500/50 bg-amber-500/12 text-amber-300'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  if (!isOpenMobile) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-center">
      <div className="relative flex h-full h-[100dvh] w-full max-w-none md:max-w-md">
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
        <div className="relative z-10 flex h-full h-[100dvh] w-full">
          {sidebarBody}
        </div>
      </div>
    </div>
  );
};
