import React, { useMemo, useState } from 'react';
import {
  Backpack,
  Check,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Flower2,
  LayoutGrid,
  Monitor,
  Radio,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Tv,
  X,
  Zap,
} from 'lucide-react';
import {
  findPlayerLoadoutInTeam,
  getFfSkillImageUrl,
  getPlayerLoadout,
} from '../data/ffSkills';
import {
  BroadcastAliveShape,
  BroadcastOverlayLayout,
  BroadcastOverlayState,
  EliminationBroadcastAlert,
  PlayerMvpStanding,
  TeamStanding,
  Tournament,
} from '../types/tournament';
import { buildOverlayShareUrl } from '../utils/gmailShare';
import { copyTextToClipboard } from '../utils/platform';
import {
  calculateMvpLeaderboard,
  computePosterRows,
} from '../utils/scoring';
import { BroadcastOverlay16x9 } from './BroadcastOverlay16x9';
import { ALIVE_SHAPE_OPTIONS, AliveIndicatorSvg } from './SquadAliveTracker';
import { SquadEliminatedToast } from './SquadEliminatedToast';

import type { OverlayPublishStatus } from '../utils/broadcastOverlay';

interface LiveStreamOverlayModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: Tournament;
  standings: TeamStanding[];
  overlayState: BroadcastOverlayState;
  onChangeOverlayState: (patch: Partial<BroadcastOverlayState>) => void;
  onChangeAliveShape?: (shape: BroadcastAliveShape) => void;
  shareId?: string;
  isBroadcastLive?: boolean;
  onToggleBroadcastLive?: (live: boolean) => Promise<void>;
  overlayPublishStatus?: OverlayPublishStatus;
  canPublishOverlay?: boolean;
  onRequestSignIn?: () => void;
  onSyncOverlayBeforeCopy?: () => Promise<{
    ok: boolean;
    error?: string;
    shareId: string;
    isLive: boolean;
  }>;
  standalone?: boolean;
  initialHideHud?: boolean;
  readOnlyControls?: boolean;
  eliminationAlert?: EliminationBroadcastAlert | null;
}

type OverlayWidgetMode = 'broadcast_16x9' | 'mvp_lower_third' | 'mini_standings';

const LAYOUT_OPTIONS: {
  id: BroadcastOverlayLayout;
  label: string;
  hint: string;
}[] = [
  { id: 1, label: 'L1: Cam + Game', hint: '68% Game · 28% Cam & Table' },
  { id: 2, label: 'L2: Full Table', hint: '73% Game · 24% Tall Table' },
  { id: 3, label: 'L3: Floating HUD', hint: 'Full Game · Edge Widget' },
];

export const LiveStreamOverlayModal: React.FC<LiveStreamOverlayModalProps> = ({
  isOpen,
  onClose,
  tournament,
  standings,
  overlayState,
  onChangeOverlayState,
  onChangeAliveShape,
  shareId,
  isBroadcastLive = true,
  onToggleBroadcastLive,
  overlayPublishStatus,
  canPublishOverlay = true,
  onRequestSignIn,
  onSyncOverlayBeforeCopy,
  standalone = false,
  initialHideHud = false,
  readOnlyControls = false,
  eliminationAlert = null,
}) => {
  const [widget, setWidget] = useState<OverlayWidgetMode>('broadcast_16x9');
  const [hideHud, setHideHud] = useState(initialHideHud);
  const [panelExpanded, setPanelExpanded] = useState(!standalone);
  const [selectedMvpIndex, setSelectedMvpIndex] = useState(0);
  const [standingsLimit, setStandingsLimit] = useState<4 | 6 | 8>(6);
  const [copiedObsUrl, setCopiedObsUrl] = useState(false);
  const [copyingObsUrl, setCopyingObsUrl] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<{
    type: 'ok' | 'warn';
    text: string;
  } | null>(null);
  const [togglingBroadcast, setTogglingBroadcast] = useState(false);

  const mvpRows = useMemo(
    () => calculateMvpLeaderboard(tournament),
    [tournament]
  );

  const posterRows = useMemo(
    () => computePosterRows(tournament, standings),
    [tournament, standings]
  );

  if (!isOpen) return null;

  const fallbackTeam = posterRows[0]?.team ?? tournament.teams[0];
  const activeMvp: PlayerMvpStanding | null =
    mvpRows[Math.min(selectedMvpIndex, Math.max(0, mvpRows.length - 1))] ??
    (fallbackTeam
      ? {
          rank: 1,
          playerName: fallbackTeam.players?.[0]?.trim() || 'Player 1',
          team: fallbackTeam,
          matchesPlayed: 0,
          totalKills: 0,
          avgKills: 0,
          teamKillSharePct: 0,
          bestMatchKills: 0,
          booyahs: 0,
          csMvps: 0,
          mvpScore: 0,
        }
      : null);

  const activeLoadout = activeMvp
    ? mvpRows.length > 0
      ? findPlayerLoadoutInTeam(activeMvp.team, activeMvp.playerName)
      : getPlayerLoadout(activeMvp.team, 0)
    : { activeSkill: '', passiveSkills: [], pet: '', loadout: '' };

  const visibleStandings = posterRows.slice(0, standingsLimit);
  const isChroma = overlayState.bgMode === 'green';

  const effectiveObsShareId = overlayPublishStatus?.shareId || shareId || '';
  const obsUrl = effectiveObsShareId
    ? buildOverlayShareUrl(effectiveObsShareId, true)
    : '';

  const showCopyFeedback = (type: 'ok' | 'warn', text: string) => {
    setCopyFeedback({ type, text });
    window.setTimeout(() => {
      setCopyFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleCopyObsUrl = async () => {
    if (!obsUrl || copyingObsUrl) return;
    if (!standalone && !canPublishOverlay) {
      showCopyFeedback(
        'warn',
        'Sign in with Google first so this overlay URL syncs live to PRISM Live.'
      );
      return;
    }
    setCopyingObsUrl(true);
    try {
      if (onSyncOverlayBeforeCopy) {
        const result = await onSyncOverlayBeforeCopy();
        if (!result.ok) {
          await copyTextToClipboard(obsUrl);
          showCopyFeedback(
            'warn',
            `Copied, but cloud sync failed: ${result.error || 'Unknown error'}`
          );
          return;
        }
        if (!result.isLive) {
          await copyTextToClipboard(obsUrl);
          showCopyFeedback(
            'warn',
            'Copied, but Live Broadcast is OFF. Turn it ON before going live.'
          );
          return;
        }
      }
      await copyTextToClipboard(obsUrl);
      setCopiedObsUrl(true);
      showCopyFeedback('ok', 'Live overlay synced & URL copied!');
      window.setTimeout(() => setCopiedObsUrl(false), 2000);
    } finally {
      setCopyingObsUrl(false);
    }
  };

  const handleToggleLive = async () => {
    if (!onToggleBroadcastLive || togglingBroadcast) return;
    setTogglingBroadcast(true);
    try {
      await onToggleBroadcastLive(!isBroadcastLive);
    } finally {
      setTogglingBroadcast(false);
    }
  };

  const handleSelectShape = (shape: BroadcastAliveShape) => {
    onChangeOverlayState({ aliveShape: shape });
    onChangeAliveShape?.(shape);
  };

  const outerBgClass = isChroma
    ? 'bg-[#00FF00]'
    : standalone
      ? 'bg-transparent'
      : 'bg-[#07080D]/80 backdrop-blur-sm';

  return (
    <div
      data-broadcast-dark="true"
      className={`fixed inset-0 z-[120] flex flex-col overflow-hidden transition-colors duration-200 ${outerBgClass}`}
      role="dialog"
      aria-modal={!standalone}
      aria-label="Live Stream Broadcast Overlay"
    >
      <SquadEliminatedToast alert={eliminationAlert} placement="overlay" />

      {/* Hideable Top Broadcast Control Panel */}
      {!(standalone && initialHideHud && hideHud) && (
        <div className="relative z-30 flex w-full shrink-0 flex-col items-center gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
          {hideHud ? (
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHideHud(false)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/25 bg-[#090B12]/75 px-3 py-1 text-[11px] font-bold text-slate-100 shadow-lg hover:bg-[#090B12]"
              >
                <Eye className="h-3.5 w-3.5 text-amber-400" />
                <span>Show Controls</span>
              </button>
            </div>
          ) : (
            <div className="w-full max-w-6xl rounded-2xl border border-white/15 bg-[#090B12]/95 px-3 py-2 shadow-2xl">
              {/* Row 1: Mode Switcher, Background Cutout, Hide HUD, Exit */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 pr-1">
                    <Tv className="h-4 w-4 text-amber-400 shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-100 whitespace-nowrap">
                      Stream Overlay
                    </span>
                  </div>

                  {/* Overlay Mode Tabs */}
                  <div className="inline-flex rounded-lg border border-white/10 bg-[#121622] p-0.5">
                    <button
                      type="button"
                      onClick={() => setWidget('broadcast_16x9')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                        widget === 'broadcast_16x9'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Monitor className="h-3 w-3" />
                      <span>16:9 Broadcast</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWidget('mvp_lower_third')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                        widget === 'mvp_lower_third'
                          ? 'bg-purple-500 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Crown className="h-3 w-3" />
                      <span>MVP</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWidget('mini_standings')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                        widget === 'mini_standings'
                          ? 'bg-purple-500 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Trophy className="h-3 w-3" />
                      <span>Mini</span>
                    </button>
                  </div>

                  {/* Background Cutout Mode */}
                  <div className="inline-flex rounded-lg border border-white/10 bg-[#121622] p-0.5">
                    <button
                      type="button"
                      disabled={readOnlyControls}
                      onClick={() =>
                        onChangeOverlayState({ bgMode: 'transparent' })
                      }
                      className={`rounded-md px-2 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                        overlayState.bgMode === 'transparent'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Transparent
                    </button>
                    <button
                      type="button"
                      disabled={readOnlyControls}
                      onClick={() => onChangeOverlayState({ bgMode: 'green' })}
                      className={`rounded-md px-2 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                        overlayState.bgMode === 'green'
                          ? 'bg-[#00FF00] text-slate-950'
                          : 'text-emerald-300 hover:text-white'
                      }`}
                    >
                      Green #00FF00
                    </button>
                  </div>
                </div>

                {/* Right Actions */}
                <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                  {widget === 'broadcast_16x9' && (
                    <button
                      type="button"
                      onClick={() => setPanelExpanded((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#121622] px-2.5 py-1.5 text-[10px] font-bold text-slate-200 hover:bg-white/10 whitespace-nowrap"
                    >
                      <SlidersHorizontal className="h-3 w-3 text-emerald-400" />
                      <span>{panelExpanded ? 'Compact' : 'Customize'}</span>
                    </button>
                  )}

                  {!standalone && onToggleBroadcastLive && (
                    <button
                      type="button"
                      disabled={togglingBroadcast}
                      onClick={() => void handleToggleLive()}
                      title="Toggle live broadcast status for OBS / PRISM Live Studio overlay links"
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition-colors whitespace-nowrap disabled:opacity-60 ${
                        isBroadcastLive
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                          : 'border-rose-400/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isBroadcastLive
                            ? 'bg-emerald-400 animate-pulse'
                            : 'bg-rose-400'
                        }`}
                      />
                      <span>
                        {togglingBroadcast
                          ? 'Updating...'
                          : isBroadcastLive
                            ? 'Live Broadcast: ON'
                            : 'Live Broadcast: OFF'}
                      </span>
                    </button>
                  )}

                  {!standalone && !canPublishOverlay && onRequestSignIn && (
                    <button
                      type="button"
                      onClick={onRequestSignIn}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1.5 text-[10px] font-bold text-amber-100 hover:bg-amber-500/30 whitespace-nowrap"
                    >
                      <span>Sign In to Publish</span>
                    </button>
                  )}

                  {obsUrl && (
                    <button
                      type="button"
                      disabled={copyingObsUrl}
                      onClick={() => void handleCopyObsUrl()}
                      title="Sync to Firestore and copy GitHub Pages & PRISM Live safe 1920x1080 transparent overlay URL"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap disabled:opacity-60 ${
                        !standalone && !canPublishOverlay
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                          : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      }`}
                    >
                      {copiedObsUrl ? (
                        <Check className="h-3 w-3 text-emerald-300" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>
                        {copyingObsUrl
                          ? 'Syncing...'
                          : copiedObsUrl
                            ? 'Copied!'
                            : 'Copy Overlay Link'}
                      </span>
                    </button>
                  )}

                  {widget === 'mvp_lower_third' && mvpRows.length > 1 && (
                    <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121622] px-1.5 py-0.5">
                      {mvpRows.slice(0, 4).map((m, idx) => (
                        <button
                          key={`${m.team.id}-${m.playerName}-${idx}`}
                          type="button"
                          onClick={() => setSelectedMvpIndex(idx)}
                          className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                            selectedMvpIndex === idx
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          #{idx + 1} {m.playerName.slice(0, 8)}
                        </button>
                      ))}
                    </div>
                  )}

                  {widget === 'mini_standings' && (
                    <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121622] px-1.5 py-0.5">
                      {([4, 6, 8] as const).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setStandingsLimit(cnt)}
                          className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                            standingsLimit === cnt
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Top {cnt}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setHideHud(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
                  >
                    <EyeOff className="h-3 w-3" />
                    <span>Hide HUD</span>
                  </button>

                  {!standalone && (
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close Live Stream Overlay"
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25 whitespace-nowrap"
                    >
                      <X className="h-3 w-3" />
                      <span>Exit</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Cloud publish status / diagnostic bar for organizer */}
              {!standalone &&
                (copyFeedback ||
                  (overlayPublishStatus &&
                    overlayPublishStatus.state !== 'idle')) && (
                  <div
                    className={`mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-[10px] font-semibold ${
                      copyFeedback?.type === 'warn' ||
                      overlayPublishStatus?.state === 'error' ||
                      overlayPublishStatus?.state === 'signin_required'
                        ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                        : overlayPublishStatus?.state === 'ended'
                          ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                          : overlayPublishStatus?.state === 'syncing'
                            ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                            : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                    }`}
                  >
                    <span className="truncate">
                      {copyFeedback
                        ? copyFeedback.text
                        : overlayPublishStatus?.state === 'live'
                          ? `Cloud Live • Synced to Firestore`
                          : overlayPublishStatus?.state === 'syncing'
                            ? 'Syncing live overlay to Firestore...'
                            : overlayPublishStatus?.state === 'ended'
                              ? 'Live Broadcast is OFF — viewers see broadcast ended message.'
                              : overlayPublishStatus?.message ||
                                'Cloud sync status unavailable.'}
                    </span>
                    {overlayPublishStatus?.state === 'error' &&
                      onSyncOverlayBeforeCopy && (
                        <button
                          type="button"
                          onClick={() => void onSyncOverlayBeforeCopy()}
                          className="shrink-0 rounded border border-amber-300/40 bg-amber-500/20 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-100 hover:bg-amber-500/30"
                        >
                          Retry Sync
                        </button>
                      )}
                  </div>
                )}

              {/* Row 2: 16:9 Broadcast Layout Switcher, Multi-Select Pixel FX, Colors & Editable Labels */}
              {widget === 'broadcast_16x9' && panelExpanded && (
                <div className="mt-2 flex flex-col gap-2 border-t border-white/10 pt-2">
                  {/* Layout Switcher + FX Layer Multi-Select Toggles */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <LayoutGrid className="h-3 w-3 text-amber-400" />
                        Layout:
                      </span>
                      {LAYOUT_OPTIONS.map((opt) => {
                        const active = overlayState.layout === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={readOnlyControls}
                            title={opt.hint}
                            onClick={() =>
                              onChangeOverlayState({ layout: opt.id })
                            }
                            className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold transition-all whitespace-nowrap ${
                              active
                                ? 'border-amber-400 bg-amber-500/25 text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.25)]'
                                : 'border-white/10 bg-[#121622] text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Multi-Select Pixel FX Layer Toggles */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        FX:
                      </span>
                      <button
                        type="button"
                        disabled={readOnlyControls}
                        onClick={() =>
                          onChangeOverlayState({ fxVines: !overlayState.fxVines })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-all whitespace-nowrap ${
                          overlayState.fxVines
                            ? 'border-pink-400/75 bg-pink-500/20 text-pink-200'
                            : 'border-white/10 bg-[#121622] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Flower2 className="h-3 w-3" />
                        <span>Vines &amp; Petals</span>
                      </button>
                      <button
                        type="button"
                        disabled={readOnlyControls}
                        onClick={() =>
                          onChangeOverlayState({
                            fxDragon: !overlayState.fxDragon,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-all whitespace-nowrap ${
                          overlayState.fxDragon
                            ? 'border-amber-400/75 bg-emerald-500/20 text-amber-200'
                            : 'border-white/10 bg-[#121622] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Flame className="h-3 w-3 text-orange-400" />
                        <span>Celestial Dragon</span>
                      </button>
                      <button
                        type="button"
                        disabled={readOnlyControls}
                        onClick={() =>
                          onChangeOverlayState({ fxCyber: !overlayState.fxCyber })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-all whitespace-nowrap ${
                          overlayState.fxCyber
                            ? 'border-cyan-400/75 bg-cyan-500/20 text-cyan-200'
                            : 'border-white/10 bg-[#121622] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Zap className="h-3 w-3" />
                        <span>Cyberpunk</span>
                      </button>
                      <button
                        type="button"
                        disabled={readOnlyControls}
                        onClick={() =>
                          onChangeOverlayState({ fxRetro: !overlayState.fxRetro })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-all whitespace-nowrap ${
                          overlayState.fxRetro
                            ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/10 bg-[#121622] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>Retro 8-Bit</span>
                      </button>
                    </div>
                  </div>

                  {/* Colors + Alive Icon Shape + Editable Caster & Social Text */}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121622] px-2 py-1 text-[10px] font-bold text-slate-300">
                      <span>Aura</span>
                      <input
                        type="color"
                        aria-label="Primary aura color"
                        disabled={readOnlyControls}
                        value={overlayState.auraColor}
                        onChange={(e) =>
                          onChangeOverlayState({ auraColor: e.target.value })
                        }
                        className="h-4 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>

                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121622] px-2 py-1 text-[10px] font-bold text-slate-300">
                      <span>Petals</span>
                      <input
                        type="color"
                        aria-label="Petal tint color"
                        disabled={readOnlyControls}
                        value={overlayState.petalTint}
                        onChange={(e) =>
                          onChangeOverlayState({ petalTint: e.target.value })
                        }
                        className="h-4 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>

                    {/* Synced 8-Bit Alive Icon Shape Switcher */}
                    <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#121622] p-0.5">
                      {ALIVE_SHAPE_OPTIONS.map((opt) => {
                        const active = overlayState.aliveShape === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={readOnlyControls}
                            title={`Sync ${opt.label}`}
                            onClick={() => handleSelectShape(opt.id)}
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              active
                                ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                                : 'text-slate-400 hover:text-white border border-transparent'
                            }`}
                          >
                            <AliveIndicatorSvg
                              shape={opt.id}
                              state="alive"
                              className="h-3 w-3"
                            />
                            <span className="hidden sm:inline">
                              {opt.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      maxLength={40}
                      disabled={readOnlyControls}
                      aria-label="Caster nameplate text"
                      placeholder="CASTER / HOST"
                      value={overlayState.casterName}
                      onChange={(e) =>
                        onChangeOverlayState({ casterName: e.target.value })
                      }
                      className="min-w-[130px] flex-1 rounded-lg border border-white/10 bg-[#121622] px-2.5 py-1 font-mono-num text-[11px] font-semibold text-amber-200 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />

                    <input
                      type="text"
                      maxLength={80}
                      disabled={readOnlyControls}
                      aria-label="Header social callout text"
                      placeholder="FOLLOW NOW FB / YT / IG"
                      value={overlayState.socialText}
                      onChange={(e) =>
                        onChangeOverlayState({ socialText: e.target.value })
                      }
                      className="min-w-[170px] flex-[1.5] rounded-lg border border-white/10 bg-[#121622] px-2.5 py-1 font-mono-num text-[11px] font-semibold text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Broadcast Stage */}
      {widget === 'broadcast_16x9' ? (
        <div
          className={`relative z-10 flex min-h-0 flex-1 items-center justify-center ${
            hideHud || standalone ? 'p-0' : 'p-2 sm:p-4'
          }`}
        >
          <BroadcastOverlay16x9
            tournament={tournament}
            standings={standings}
            overlayState={overlayState}
            standalone={standalone}
            showCutoutLabels={!hideHud && !standalone}
          />
        </div>
      ) : (
        /* Preserved Existing Lower-Third MVP & Mini Standings Widgets */
        <div className="relative z-10 mt-auto w-full px-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          {widget === 'mvp_lower_third' && activeMvp && (
            <div
              className={`mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border-2 border-amber-400/80 shadow-2xl ${
                isChroma ? 'bg-[#090B12]' : 'bg-[#090B12]/95 backdrop-blur-xl'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-amber-400/25 bg-gradient-to-r from-amber-500/25 via-purple-600/20 to-[#0d101b] px-4 py-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <Radio className="h-3.5 w-3.5 text-amber-400 animate-pulse shrink-0" />
                  <span className="truncate font-display text-[11px] font-bold uppercase tracking-widest text-amber-200">
                    {tournament.name} · {tournament.stage}
                  </span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  <Crown className="h-3 w-3" />
                  <span>#{activeMvp.rank} MVP SPOTLIGHT</span>
                </span>
              </div>

              <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  {activeMvp.team.logoDataUrl ? (
                    <img
                      src={activeMvp.team.logoDataUrl}
                      alt={activeMvp.team.name}
                      className="h-14 w-14 shrink-0 rounded-xl border border-amber-400/50 bg-[#121624] object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-[#141826] font-display text-sm font-extrabold uppercase text-amber-300">
                      {(activeMvp.team.tag || activeMvp.team.name)
                        .slice(0, 4)
                        .toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="truncate font-display text-xl font-extrabold uppercase tracking-wide text-white">
                        {activeMvp.playerName}
                      </span>
                      {activeMvp.role && (
                        <span className="rounded border border-amber-400/70 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                          {activeMvp.role}
                        </span>
                      )}
                      <span className="rounded border border-purple-400/50 bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-purple-200">
                        {activeMvp.team.tag
                          ? `[${activeMvp.team.tag}] ${activeMvp.team.name}`
                          : activeMvp.team.name}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-2 font-mono-num tabular-nums">
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-xs font-extrabold text-amber-300">
                        {activeMvp.totalKills} KILLS
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#121622] px-2 py-0.5 text-xs font-semibold text-slate-200">
                        AVG {activeMvp.avgKills.toFixed(1)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#121622] px-2 py-0.5 text-xs font-semibold text-slate-300">
                        {activeMvp.matchesPlayed}M
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 sm:items-end">
                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    {(() => {
                      const actImg = getFfSkillImageUrl(activeLoadout.activeSkill);
                      return (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/75 bg-amber-500/25 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                          {actImg ? (
                            <img
                              src={actImg}
                              alt={activeLoadout.activeSkill}
                              className="h-4 w-4 rounded-sm object-cover object-top shrink-0 border border-amber-300/50"
                            />
                          ) : (
                            <Zap className="h-3 w-3 text-amber-400 shrink-0" />
                          )}
                          <span>
                            ACT: {activeLoadout.activeSkill || 'UNSET'}
                          </span>
                        </span>
                      );
                    })()}

                    {[0, 1, 2].map((pi) => {
                      const passiveName = activeLoadout.passiveSkills[pi];
                      const passiveImg = getFfSkillImageUrl(passiveName);
                      return (
                        <span
                          key={pi}
                          className="inline-flex items-center gap-1 rounded-md border border-purple-400/60 bg-purple-500/25 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-purple-100"
                        >
                          {passiveImg ? (
                            <img
                              src={passiveImg}
                              alt={passiveName}
                              className="h-4 w-4 rounded-sm object-cover object-top shrink-0 border border-purple-300/40"
                            />
                          ) : (
                            <Shield className="h-2.5 w-2.5 text-purple-300 shrink-0" />
                          )}
                          <span>{passiveName || `P${pi + 1} —`}</span>
                        </span>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/45 bg-[#17120a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                      <Sparkles className="h-2.5 w-2.5 text-amber-400 shrink-0" />
                      <span>PET: {activeLoadout.pet || '—'}</span>
                    </span>
                    {(() => {
                      const loadoutImg = getFfSkillImageUrl(activeLoadout.loadout);
                      return (
                        <span className="inline-flex items-center gap-1 rounded-md border border-purple-400/45 bg-[#161024] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-purple-200">
                          {loadoutImg ? (
                            <img
                              src={loadoutImg}
                              alt={activeLoadout.loadout}
                              className="h-3.5 w-3.5 rounded-sm object-cover shrink-0 border border-purple-300/40"
                            />
                          ) : (
                            <Backpack className="h-2.5 w-2.5 text-purple-300 shrink-0" />
                          )}
                          <span>LOADOUT: {activeLoadout.loadout || '—'}</span>
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {widget === 'mini_standings' && (
            <div
              className={`mx-auto w-full max-w-md overflow-hidden rounded-2xl border-2 border-amber-400/75 shadow-2xl ${
                isChroma ? 'bg-[#090B12]' : 'bg-[#090B12]/95 backdrop-blur-xl'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-amber-400/30 bg-gradient-to-r from-amber-500/25 via-purple-600/20 to-[#0d101b] px-3.5 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="truncate font-display text-xs font-extrabold uppercase tracking-wider text-white">
                    {tournament.name} · LIVE TOP {visibleStandings.length}
                  </span>
                </div>
                <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-950">
                  STANDINGS
                </span>
              </div>

              <div className="grid grid-cols-[2.2rem_1fr_2.4rem_2.6rem_3.2rem] items-center gap-1 border-b border-white/10 bg-[#101420] px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                <span>#</span>
                <span>Squad</span>
                <span className="text-right">W</span>
                <span className="text-right">K</span>
                <span className="text-right text-amber-400">PTS</span>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {visibleStandings.map((row) => {
                  const isFirst = row.rank === 1;
                  return (
                    <div
                      key={row.team.id}
                      className={`grid grid-cols-[2.2rem_1fr_2.4rem_2.6rem_3.2rem] items-center gap-1 px-3 py-2 ${
                        isFirst
                          ? 'bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-l-4 border-l-amber-400'
                          : 'bg-transparent'
                      }`}
                    >
                      <span
                        className={`font-mono-num text-xs font-extrabold tabular-nums ${
                          isFirst ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      >
                        {String(row.rank).padStart(2, '0')}
                      </span>

                      <div className="flex items-center gap-2 min-w-0">
                        {row.team.logoDataUrl ? (
                          <img
                            src={row.team.logoDataUrl}
                            alt=""
                            className="h-5 w-5 shrink-0 rounded bg-[#141826] object-contain"
                          />
                        ) : (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/15 bg-[#141826] font-mono-num text-[9px] font-bold text-slate-300">
                            {row.team.tag?.slice(0, 2) || row.team.slot}
                          </span>
                        )}
                        <span
                          className={`truncate text-xs font-bold uppercase ${
                            isFirst ? 'text-white' : 'text-slate-100'
                          }`}
                        >
                          {row.displayName}
                        </span>
                      </div>

                      <span className="text-right font-mono-num text-xs font-semibold tabular-nums text-slate-300">
                        {row.booyah}
                      </span>
                      <span className="text-right font-mono-num text-xs font-semibold tabular-nums text-slate-200">
                        {row.kills}
                      </span>
                      <span
                        className={`text-right font-mono-num text-sm font-extrabold tabular-nums ${
                          isFirst ? 'text-amber-300' : 'text-amber-400'
                        }`}
                      >
                        {row.total}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
