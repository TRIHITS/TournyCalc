import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  KeyRound,
  Link2,
  Lock,
  MessageCircle,
  Monitor,
  Radio,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Unlock,
  UserPlus,
  X,
} from 'lucide-react';
import { TeamStanding, Tournament } from '../types/tournament';
import {
  buildCoAdminDiscordMessage,
  buildCoAdminShareUrl,
  buildCoAdminWhatsAppUrl,
  buildOverlayShareUrl,
  buildRegistrationDiscordMessage,
  buildRegistrationShareUrl,
  buildRegistrationWhatsAppUrl,
  buildViewerDiscordMessage,
  buildViewerShareUrl,
  buildWhatsAppShareUrl,
} from '../utils/gmailShare';
import { copyTextToClipboard } from '../utils/platform';
import { countSlotStatus } from '../utils/registrationSync';

import type { OverlayPublishStatus } from '../utils/broadcastOverlay';

interface ShareLinksModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: Tournament;
  standings: TeamStanding[];
  shareId: string;
  operatorKey: string;
  isOwner: boolean;
  hasCloudLiveShare: boolean;
  isFirebaseReady: boolean;
  onRegenerateOperatorKey: () => Promise<void>;
  onToggleRegistrationOpen: (open: boolean) => Promise<void>;
  onToggleRegistrationEditsLocked?: (locked: boolean) => Promise<void>;
  isBroadcastLive?: boolean;
  onToggleBroadcastLive?: (live: boolean) => Promise<void>;
  overlayPublishStatus?: OverlayPublishStatus;
  canPublishOverlay?: boolean;
  onRequestSignIn?: () => void;
  onSyncLiveNow?: () => Promise<{
    ok: boolean;
    error?: string;
    shareId: string;
    isLive: boolean;
  }>;
}

const DISCORD_WEBHOOK_STORAGE_KEY = 'tournycalc_discord_webhook_v1';

const DiscordIcon: React.FC<{ className?: string }> = ({
  className = 'h-3.5 w-3.5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
  </svg>
);

function loadStoredDiscordWebhook(): string {
  try {
    return localStorage.getItem(DISCORD_WEBHOOK_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveStoredDiscordWebhook(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      localStorage.removeItem(DISCORD_WEBHOOK_STORAGE_KEY);
    } else {
      localStorage.setItem(DISCORD_WEBHOOK_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function isValidDiscordWebhookUrl(url: string): boolean {
  return /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+$/i.test(
    url.trim()
  );
}

function openExternalLinkSafe(url: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export const ShareLinksModal: React.FC<ShareLinksModalProps> = ({
  isOpen,
  onClose,
  tournament,
  standings,
  shareId,
  operatorKey,
  isOwner,
  hasCloudLiveShare,
  isFirebaseReady,
  onRegenerateOperatorKey,
  onToggleRegistrationOpen,
  onToggleRegistrationEditsLocked,
  isBroadcastLive = true,
  onToggleBroadcastLive,
  overlayPublishStatus,
  canPublishOverlay = true,
  onRequestSignIn,
  onSyncLiveNow,
}) => {
  const [copiedCard, setCopiedCard] = useState<
    'operator' | 'register' | 'view' | 'overlay' | null
  >(null);
  const [revokingKey, setRevokingKey] = useState(false);
  const [togglingReg, setTogglingReg] = useState(false);
  const [togglingEditsLock, setTogglingEditsLock] = useState(false);
  const [togglingBroadcast, setTogglingBroadcast] = useState(false);
  const [syncingLive, setSyncingLive] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [webhookSectionOpen, setWebhookSectionOpen] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState<string>(loadStoredDiscordWebhook);
  const [webhookTarget, setWebhookTarget] = useState<'register' | 'view'>(
    tournament.registrationOpen ? 'register' : 'view'
  );
  const [sendingWebhook, setSendingWebhook] = useState(false);
  const [webhookStatus, setWebhookStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const slotStatus = useMemo(() => countSlotStatus(tournament), [tournament]);
  const isRegistrationOpen = Boolean(tournament.registrationOpen);
  const isEditsLocked = Boolean(tournament.registrationEditsLocked);

  const coAdminUrl = useMemo(
    () =>
      buildCoAdminShareUrl(
        shareId,
        operatorKey,
        tournament,
        hasCloudLiveShare
      ),
    [shareId, operatorKey, tournament, hasCloudLiveShare]
  );

  const registrationUrl = useMemo(
    () =>
      buildRegistrationShareUrl(shareId, tournament, hasCloudLiveShare),
    [shareId, tournament, hasCloudLiveShare]
  );

  const viewerUrlInfo = useMemo(
    () => buildViewerShareUrl(shareId, tournament, hasCloudLiveShare),
    [shareId, tournament, hasCloudLiveShare]
  );

  const effectiveOverlayShareId = overlayPublishStatus?.shareId || shareId;
  const obsOverlayUrl = useMemo(
    () => buildOverlayShareUrl(effectiveOverlayShareId, true),
    [effectiveOverlayShareId]
  );

  const coAdminWhatsAppUrl = useMemo(
    () => buildCoAdminWhatsAppUrl(tournament, coAdminUrl),
    [tournament, coAdminUrl]
  );

  const regWhatsAppUrl = useMemo(
    () =>
      buildRegistrationWhatsAppUrl(
        tournament,
        slotStatus.remainingSlots,
        registrationUrl
      ),
    [tournament, slotStatus.remainingSlots, registrationUrl]
  );

  const viewerWhatsAppUrl = useMemo(
    () => buildWhatsAppShareUrl(tournament, standings, viewerUrlInfo.url),
    [tournament, standings, viewerUrlInfo.url]
  );

  const coAdminDiscordMsg = useMemo(
    () => buildCoAdminDiscordMessage(tournament, coAdminUrl),
    [tournament, coAdminUrl]
  );

  const regDiscordMsg = useMemo(
    () =>
      buildRegistrationDiscordMessage(
        tournament,
        slotStatus.filledCount,
        slotStatus.maxSlots,
        registrationUrl
      ),
    [
      tournament,
      slotStatus.filledCount,
      slotStatus.maxSlots,
      registrationUrl,
    ]
  );

  const viewerDiscordMsg = useMemo(
    () => buildViewerDiscordMessage(tournament, viewerUrlInfo.url),
    [tournament, viewerUrlInfo.url]
  );

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleCopy = async (
    card: 'operator' | 'register' | 'view' | 'overlay',
    url: string,
    label: string
  ) => {
    if (card === 'overlay') {
      if (!canPublishOverlay) {
        showToast('Sign in with Google first to publish live overlays.');
        return;
      }
      if (onSyncLiveNow) {
        setSyncingLive(true);
        try {
          const res = await onSyncLiveNow();
          await copyTextToClipboard(url);
          if (!res.ok) {
            showToast(`Copied, but sync failed: ${res.error || 'Unknown error'}`);
            return;
          }
          if (!res.isLive) {
            showToast('Copied, but Live Broadcast is OFF.');
            return;
          }
          setCopiedCard(card);
          showToast('Live overlay synced & link copied!');
          window.setTimeout(() => {
            setCopiedCard((prev) => (prev === card ? null : prev));
          }, 2000);
          return;
        } finally {
          setSyncingLive(false);
        }
      }
    } else if (onSyncLiveNow && hasCloudLiveShare) {
      void onSyncLiveNow().catch(() => undefined);
    }
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedCard(card);
      showToast(`${label} copied!`);
      window.setTimeout(() => {
        setCopiedCard((prev) => (prev === card ? null : prev));
      }, 2000);
    }
  };

  const handleShareToDiscord = async (title: string, discordMarkdown: string) => {
    if (onSyncLiveNow && hasCloudLiveShare) {
      void onSyncLiveNow().catch(() => undefined);
    }

    await copyTextToClipboard(discordMarkdown);
    showToast('Copied for Discord! Paste in your channel');

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: discordMarkdown });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    openExternalLinkSafe('https://discord.com/channels/@me');
  };

  const handleShareNativeOrWhatsApp = async (
    title: string,
    text: string,
    url: string,
    whatsappUrl: string
  ) => {
    if (onSyncLiveNow && hasCloudLiveShare) {
      void onSyncLiveNow().catch(() => undefined);
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    openExternalLinkSafe(whatsappUrl);
  };

  const handleRevokeClick = async () => {
    if (!isOwner || revokingKey) return;
    setRevokingKey(true);
    try {
      await onRegenerateOperatorKey();
      showToast('Old Co-Admin key revoked! Share the new link.');
    } finally {
      setRevokingKey(false);
    }
  };

  const handleToggleReg = async () => {
    if (!isOwner || togglingReg) return;
    setTogglingReg(true);
    try {
      await onToggleRegistrationOpen(!isRegistrationOpen);
      showToast(
        !isRegistrationOpen
          ? 'Team registration is now OPEN.'
          : 'Team registration is now CLOSED.'
      );
    } finally {
      setTogglingReg(false);
    }
  };

  const handleToggleEditsLock = async () => {
    if (!isOwner || !onToggleRegistrationEditsLocked || togglingEditsLock) return;
    setTogglingEditsLock(true);
    try {
      await onToggleRegistrationEditsLocked(!isEditsLocked);
      showToast(
        !isEditsLocked
          ? 'Squad PIN edits are now LOCKED.'
          : 'Squad PIN edits are now UNLOCKED.'
      );
    } finally {
      setTogglingEditsLock(false);
    }
  };

  const handleManualSync = async () => {
    if (!onSyncLiveNow || syncingLive) return;
    setSyncingLive(true);
    try {
      await onSyncLiveNow();
      showToast('Live cloud snapshot synced!');
    } finally {
      setSyncingLive(false);
    }
  };

  const handleWebhookInputChange = (value: string) => {
    setWebhookUrl(value);
    saveStoredDiscordWebhook(value);
    if (webhookStatus) setWebhookStatus(null);
  };

  const handleSendDiscordWebhook = async () => {
    const trimmed = webhookUrl.trim();
    if (!trimmed) {
      setWebhookStatus({
        type: 'error',
        message: 'Paste your Discord Channel Webhook URL first.',
      });
      return;
    }
    if (!isValidDiscordWebhookUrl(trimmed)) {
      setWebhookStatus({
        type: 'error',
        message:
          'Enter a valid Discord Webhook URL (https://discord.com/api/webhooks/...).',
      });
      return;
    }

    setSendingWebhook(true);
    setWebhookStatus(null);
    try {
      if (onSyncLiveNow && hasCloudLiveShare) {
        await onSyncLiveNow().catch(() => undefined);
      }

      const content =
        webhookTarget === 'register' ? regDiscordMsg : viewerDiscordMsg;

      const resp = await fetch(trimmed, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'TournyCalc',
          content,
        }),
      });

      if (!resp.ok) {
        const errDetail = await resp.text().catch(() => '');
        throw new Error(
          errDetail
            ? `Discord returned HTTP ${resp.status}. Verify the webhook URL.`
            : `Discord webhook failed (HTTP ${resp.status}).`
        );
      }

      saveStoredDiscordWebhook(trimmed);
      setWebhookStatus({
        type: 'success',
        message:
          webhookTarget === 'register'
            ? 'Registration announcement posted to Discord!'
            : 'Live standings announcement posted to Discord!',
      });
      showToast('Posted announcement to Discord!');
    } catch (err) {
      setWebhookStatus({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Failed to send announcement. Check connection & webhook URL.',
      });
    } finally {
      setSendingWebhook(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-links-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-3xl border border-white/15 bg-[#101420] shadow-2xl overflow-hidden"
      >
        <div className="shrink-0 px-4 pt-3 pb-3 border-b border-white/[0.08]">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2
                id="share-links-modal-title"
                className="flex items-center gap-2 font-display text-sm font-bold text-slate-100"
              >
                <Link2 className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="truncate">Share Links · {tournament.name}</span>
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                    hasCloudLiveShare && isFirebaseReady
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  <Radio
                    className={`h-2.5 w-2.5 ${
                      hasCloudLiveShare && isFirebaseReady ? 'animate-pulse' : ''
                    }`}
                  />
                  <span>
                    {hasCloudLiveShare && isFirebaseReady
                      ? 'LIVE FIRESTORE SYNC'
                      : 'URL-STATE FALLBACK'}
                  </span>
                </span>
                {onSyncLiveNow && hasCloudLiveShare && (
                  <button
                    type="button"
                    disabled={syncingLive}
                    onClick={() => void handleManualSync()}
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-slate-300 hover:text-white disabled:opacity-50"
                  >
                    <RotateCcw
                      className={`h-2.5 w-2.5 ${syncingLive ? 'animate-spin' : ''}`}
                    />
                    <span>Sync Now</span>
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Share Links modal"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {statusNotice && (
            <div className="mt-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300">
              {statusNotice}
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3">
          {/* Card 1 — Co-Admin / Operator Link (Owner manages key; Co-Admin cannot revoke) */}
          {isOwner && (
            <section className="rounded-2xl border border-purple-500/35 bg-gradient-to-br from-purple-500/12 via-[#151929] to-[#0B0E14] p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-purple-400 shrink-0" />
                    <h3 className="font-display text-xs font-bold uppercase tracking-wide text-purple-200">
                      1. Co-Admin / Operator Link
                    </h3>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Trusted friend can add match scores, MVP kills, Slots &amp; Posters live. Rules &amp; delete stay locked.
                  </p>
                </div>
                <span className="shrink-0 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-300">
                  {operatorKey}
                </span>
              </div>

              <input
                type="text"
                readOnly
                aria-label="Co-Admin share link"
                value={coAdminUrl}
                onClick={(e) => e.currentTarget.select()}
                className="w-full rounded-lg border border-purple-500/25 bg-[#090c14] px-2.5 py-1.5 font-mono-num text-[11px] text-purple-200 focus:border-purple-400 focus:outline-none select-all"
              />

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy('operator', coAdminUrl, 'Co-Admin link')
                  }
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-purple-400/35 bg-purple-500/15 px-2 py-2 text-[11px] font-bold text-purple-200 hover:bg-purple-500/25 transition-colors"
                >
                  {copiedCard === 'operator' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">
                    {copiedCard === 'operator' ? 'Copied!' : 'Copy Link'}
                  </span>
                </button>

                <a
                  href={coAdminWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (onSyncLiveNow && hasCloudLiveShare) {
                      void onSyncLiveNow().catch(() => undefined);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-2 py-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={() =>
                    void handleShareToDiscord(
                      `${tournament.name} — Co-Admin Invite`,
                      coAdminDiscordMsg
                    )
                  }
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#5865F2] px-2 py-2 text-[11px] font-bold text-white hover:bg-[#4752C4] transition-colors"
                >
                  <DiscordIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Discord</span>
                </button>
              </div>

              <button
                type="button"
                disabled={revokingKey}
                onClick={() => void handleRevokeClick()}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 transition-colors"
              >
                <KeyRound
                  className={`h-3.5 w-3.5 shrink-0 ${
                    revokingKey ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  {revokingKey
                    ? 'Revoking & Generating Key...'
                    : 'Regenerate / Revoke Key'}
                </span>
              </button>
            </section>
          )}

          {/* Card 2 — Team Registration Link */}
          <section className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-500/10 via-[#151929] to-[#0B0E14] p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <UserPlus className="h-4 w-4 text-amber-400 shrink-0" />
                  <h3 className="font-display text-xs font-bold uppercase tracking-wide text-amber-200">
                    {isOwner ? '2.' : '1.'} Team Registration Link
                  </h3>
                </div>
                <p className="mt-0.5 font-mono-num text-[11px] font-semibold text-slate-300">
                  {slotStatus.filledCount} / {slotStatus.maxSlots} Slots Filled
                </p>
              </div>

              {isOwner ? (
                <button
                  type="button"
                  disabled={togglingReg}
                  onClick={() => void handleToggleReg()}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold transition-colors shrink-0 ${
                    isRegistrationOpen
                      ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                  }`}
                >
                  {isRegistrationOpen ? (
                    <Unlock className="h-3 w-3" />
                  ) : (
                    <Lock className="h-3 w-3" />
                  )}
                  <span>
                    Registration: {isRegistrationOpen ? 'OPEN' : 'CLOSED'}
                  </span>
                </button>
              ) : (
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold shrink-0 ${
                    isRegistrationOpen
                      ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-300'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {isRegistrationOpen ? 'OPEN' : 'CLOSED'}
                </span>
              )}
            </div>

            <input
              type="text"
              readOnly
              aria-label="Team registration link"
              value={registrationUrl}
              onClick={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-amber-500/25 bg-[#090c14] px-2.5 py-1.5 font-mono-num text-[11px] text-amber-200 focus:border-amber-400 focus:outline-none select-all"
            />

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    'register',
                    registrationUrl,
                    'Registration link'
                  )
                }
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-amber-400/35 bg-amber-500/15 px-2 py-2 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 transition-colors"
              >
                {copiedCard === 'register' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate">
                  {copiedCard === 'register' ? 'Copied!' : 'Copy Link'}
                </span>
              </button>

              <a
                href={regWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (onSyncLiveNow && hasCloudLiveShare) {
                    void onSyncLiveNow().catch(() => undefined);
                  }
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-2 py-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() =>
                  void handleShareToDiscord(
                    `${tournament.name} — Squad Registration`,
                    regDiscordMsg
                  )
                }
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#5865F2] px-2 py-2 text-[11px] font-bold text-white hover:bg-[#4752C4] transition-colors"
              >
                <DiscordIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Discord</span>
              </button>
            </div>

            {isOwner && onToggleRegistrationEditsLocked && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#090c14] px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-200">
                    Captain PIN Edits
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {isEditsLocked
                      ? 'Rosters & skills are locked for teams'
                      : 'Captains can update IGNs & skills with their PIN'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={togglingEditsLock}
                  onClick={() => void handleToggleEditsLock()}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold transition-colors shrink-0 ${
                    isEditsLocked
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  }`}
                >
                  {isEditsLocked ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <Unlock className="h-3 w-3" />
                  )}
                  <span>{isEditsLocked ? 'LOCKED' : 'OPEN'}</span>
                </button>
              </div>
            )}
          </section>

          {/* Card 3 — Live Viewer Link */}
          <section className="rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/10 via-[#151929] to-[#0B0E14] p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Eye className="h-4 w-4 text-emerald-400 shrink-0" />
                  <h3 className="font-display text-xs font-bold uppercase tracking-wide text-emerald-200">
                    {isOwner ? '3.' : '2.'} Live Viewer Link
                  </h3>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Read-only live standings, match results, MVP &amp; slots for players and spectators.
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  title="Native share live table"
                  aria-label="Share live standings link"
                  onClick={() =>
                    void handleShareNativeOrWhatsApp(
                      `${tournament.name} — Live Standings`,
                      `Watch live standings & scores for ${tournament.name}:`,
                      viewerUrlInfo.url,
                      viewerWhatsAppUrl
                    )
                  }
                  className="rounded-md border border-emerald-500/35 bg-emerald-500/10 p-1 text-emerald-300 hover:bg-emerald-500/20"
                >
                  <Share2 className="h-3 w-3" />
                </button>
                <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  VIEW ONLY
                </span>
              </div>
            </div>

            <input
              type="text"
              readOnly
              aria-label="Live standings viewer link"
              value={viewerUrlInfo.url}
              onClick={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-emerald-500/25 bg-[#090c14] px-2.5 py-1.5 font-mono-num text-[11px] text-emerald-200 focus:border-emerald-400 focus:outline-none select-all"
            />

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    'view',
                    viewerUrlInfo.url,
                    'Live standings link'
                  )
                }
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-2 py-2 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
              >
                {copiedCard === 'view' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate">
                  {copiedCard === 'view' ? 'Copied!' : 'Copy Link'}
                </span>
              </button>

              <a
                href={viewerWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (onSyncLiveNow && hasCloudLiveShare) {
                    void onSyncLiveNow().catch(() => undefined);
                  }
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-2 py-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() =>
                  void handleShareToDiscord(
                    `${tournament.name} — Live Results`,
                    viewerDiscordMsg
                  )
                }
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#5865F2] px-2 py-2 text-[11px] font-bold text-white hover:bg-[#4752C4] transition-colors"
              >
                <DiscordIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Discord</span>
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-[#090c14] px-2.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Monitor className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200 truncate">
                      OBS / PRISM Live 16:9 Overlay
                    </div>
                    <div className="font-mono-num text-[9px] text-slate-400 truncate">
                      {!canPublishOverlay
                        ? 'Google Sign-In required to publish live overlay'
                        : overlayPublishStatus?.state === 'error'
                          ? `Sync error: ${overlayPublishStatus.message || 'Retry sync'}`
                          : overlayPublishStatus?.state === 'syncing'
                            ? 'Syncing live overlay to Firestore...'
                            : isBroadcastLive
                              ? overlayPublishStatus?.state === 'live'
                                ? 'Cloud Live · Synced 1920x1080 Browser Source'
                                : 'Active · Transparent 1920x1080 Browser Source'
                              : 'Ended · Viewers see broadcast ended message'}
                    </div>
                  </div>
                </div>
                {!canPublishOverlay && onRequestSignIn ? (
                  <button
                    type="button"
                    onClick={onRequestSignIn}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-500/30"
                  >
                    <span>Sign In with Google</span>
                  </button>
                ) : (
                  onToggleBroadcastLive && (
                    <button
                      type="button"
                      disabled={togglingBroadcast}
                      onClick={() => {
                        setTogglingBroadcast(true);
                        void onToggleBroadcastLive(!isBroadcastLive)
                          .then(() => {
                            showToast(
                              !isBroadcastLive
                                ? 'Live Broadcast turned ON'
                                : 'Live Broadcast turned OFF'
                            );
                          })
                          .finally(() => setTogglingBroadcast(false));
                      }}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-bold transition-colors disabled:opacity-60 ${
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
                  )
                )}
              </div>

              {canPublishOverlay && (
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1 truncate rounded-lg border border-white/10 bg-[#101420] px-2 py-1 font-mono-num text-[9px] text-slate-300">
                    {obsOverlayUrl}
                  </div>
                  {overlayPublishStatus?.state === 'error' && onSyncLiveNow && (
                    <button
                      type="button"
                      disabled={syncingLive}
                      onClick={() => {
                        setSyncingLive(true);
                        void onSyncLiveNow()
                          .then((res) => {
                            showToast(
                              res.ok
                                ? 'Live overlay synced!'
                                : `Sync failed: ${res.error || 'Unknown error'}`
                            );
                          })
                          .finally(() => setSyncingLive(false));
                      }}
                      className="inline-flex shrink-0 items-center rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-500/30"
                    >
                      Retry Sync
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={syncingLive}
                    onClick={() =>
                      void handleCopy(
                        'overlay',
                        obsOverlayUrl,
                        'Overlay Link'
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap disabled:opacity-60"
                  >
                    {copiedCard === 'overlay' ? (
                      <Check className="h-3 w-3 text-emerald-300" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>
                      {syncingLive
                        ? 'Syncing...'
                        : copiedCard === 'overlay'
                          ? 'Copied!'
                          : 'Copy Overlay Link'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Optional Collapsible Discord Webhook Auto-Post */}
          <section className="rounded-2xl border border-[#5865F2]/35 bg-[#0D111C] overflow-hidden">
            <button
              type="button"
              onClick={() => setWebhookSectionOpen((prev) => !prev)}
              aria-expanded={webhookSectionOpen}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#5865F2] text-white shrink-0">
                  <DiscordIcon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-100 truncate">
                    Discord Webhook Auto-Post
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    Optional · Send directly to your Discord channel
                  </div>
                </div>
              </div>
              {webhookSectionOpen ? (
                <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
              )}
            </button>

            {webhookSectionOpen && (
              <div className="border-t border-white/[0.08] p-3.5 space-y-2.5 bg-[#090c14]">
                <label className="block">
                  <span className="block text-[11px] font-medium text-slate-400 mb-1">
                    Discord Channel Webhook URL (saved on this device)
                  </span>
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => handleWebhookInputChange(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="w-full rounded-lg border border-white/15 bg-[#101420] px-2.5 py-2 font-mono-num text-[11px] text-slate-100 placeholder:text-slate-600 focus:border-[#5865F2] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWebhookTarget('register')}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      webhookTarget === 'register'
                        ? 'border-[#5865F2] bg-[#5865F2]/20 text-white'
                        : 'border-white/10 bg-[#101420] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Registration Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setWebhookTarget('view')}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      webhookTarget === 'view'
                        ? 'border-[#5865F2] bg-[#5865F2]/20 text-white'
                        : 'border-white/10 bg-[#101420] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Live Standings Link
                  </button>
                </div>

                {webhookStatus && (
                  <div
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                      webhookStatus.type === 'success'
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    {webhookStatus.message}
                  </div>
                )}

                <button
                  type="button"
                  disabled={sendingWebhook}
                  onClick={() => void handleSendDiscordWebhook()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#5865F2] px-3 py-2 text-xs font-bold text-white hover:bg-[#4752C4] disabled:opacity-50 transition-colors"
                >
                  <Send className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {sendingWebhook
                      ? 'Sending to Discord...'
                      : 'Send Announcement to Discord'}
                  </span>
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
