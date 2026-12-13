import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Eye,
  EyeOff,
  FlaskConical,
  Hash,
  KeyRound,
  Loader2,
  LogIn,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Wifi,
  X,
} from 'lucide-react';
import {
  DiscordOrganizerAccount,
  loadSavedBotChannelId,
  saveBotChannelId,
} from '../utils/discordAuth';
import {
  addLocalDiscordRegistrationsFromText,
  clearLocalDiscordRegistrations,
  DiscordPrivateBotConfig,
  DiscordSyncSourceMode,
  extractTeamNameCaseInsensitive,
  formatDiscordSyncUiError,
  getDefaultDiscordPrivateConfig,
  loadLocalDiscordRegistrations,
  loadLocalPrivateDiscordConfig,
  loadPrivateDiscordBotConfig,
  savePrivateDiscordBotConfig,
  seedSampleDiscordRegistrations,
  testDiscordBotConnection,
} from '../utils/discordSlotsSync';

interface ConnectBotModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentId: string;
  tournamentName: string;
  discordAccount: DiscordOrganizerAccount | null;
  onOpenAuthModal: () => void;
  onQuickGuestLogin: (username?: string) => DiscordOrganizerAccount;
  onSyncNow?: () => void;
  onConfigSaved?: (config: DiscordPrivateBotConfig) => void;
}

export const ConnectBotModal: React.FC<ConnectBotModalProps> = ({
  isOpen,
  onClose,
  tournamentId,
  tournamentName,
  discordAccount,
  onOpenAuthModal,
  onQuickGuestLogin,
  onSyncNow,
  onConfigSaved,
}) => {
  const activeSyncId = discordAccount?.discordId || 'YOUR_DISCORD_ID';
  const [activeModalTab, setActiveModalTab] = useState<'universal' | 'selfhost'>('universal');

  // Universal Multi-Bot Private Config state (tournaments/{tournamentId}/privateConfig/discord)
  const [config, setConfig] = useState<DiscordPrivateBotConfig>(() => {
    const local = loadLocalPrivateDiscordConfig(tournamentId);
    if (!local.targetChannelId) {
      const legacyChan = loadSavedBotChannelId(activeSyncId, tournamentId);
      if (legacyChan) return { ...local, targetChannelId: legacyChan };
    }
    return local;
  });
  const [showBotToken, setShowBotToken] = useState(false);
  const [isLoadingConfig, setIsLoadingConfig] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [testAlert, setTestAlert] = useState<{
    type: 'verified' | 'pending' | 'error';
    message: string;
    botName?: string;
    channelName?: string;
  } | null>(null);

  // Legacy Self-Host Node.js Script + Offline Test Queue state
  const [copiedId, setCopiedId] = useState<'syncId' | 'tourneyId' | 'code' | null>(null);
  const [testRawInput, setTestRawInput] = useState<string>(
    'TEAM NAME - Vortex Esports\nteam name: Shadow Ninjas\nTeam Name - Nova Strikers'
  );
  const [testNotice, setTestNotice] = useState<string | null>(null);
  const [showTestBox, setShowTestBox] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setTestAlert(null);
    setTestNotice(null);
    setIsLoadingConfig(true);

    const legacyChan = loadSavedBotChannelId(activeSyncId, tournamentId);
    void loadPrivateDiscordBotConfig(tournamentId)
      .then((loaded) => {
        if (cancelled) return;
        setConfig({
          ...loaded,
          targetChannelId: loaded.targetChannelId || legacyChan || '',
        });
      })
      .catch(() => {
        if (cancelled) return;
        setConfig(getDefaultDiscordPrivateConfig());
      })
      .finally(() => {
        if (!cancelled) setIsLoadingConfig(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeSyncId, tournamentId]);

  const safeChannelId =
    config.targetChannelId.trim() || 'YOUR_REGISTRATION_CHANNEL_ID';
  const firestorePath = `users/${activeSyncId}/tournaments/${tournamentId}/registrations`;

  const parsedPreview = useMemo(() => {
    return testRawInput
      .split('\n')
      .map((line) => extractTeamNameCaseInsensitive(line))
      .filter((name): name is string => Boolean(name));
  }, [testRawInput]);

  const botScriptCode = useMemo(() => {
    return `/**
 * TournyCalc Multi-Organizer Discord Registration Bot (discord.js v14 + firebase-admin)
 * Install: npm install discord.js firebase-admin
 * Env: DISCORD_BOT_TOKEN=your_bot_token   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json
 */
const { Client, GatewayIntentBits } = require('discord.js');
const admin = require('firebase-admin');

const SYNC_DISCORD_ID = '${activeSyncId}';
const TOURNAMENT_ID = '${tournamentId}';
const REGISTRATION_CHANNEL_ID = '${safeChannelId}';

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
});
const db = admin.firestore();

// Case-insensitive "TEAM NAME" parser (TEAM NAME - XYZ, team name: XYZ, Team Name - XYZ)
function extractTeamName(content) {
  if (!content || typeof content !== 'string') return null;
  const match = content
    .replace(/\\r\\n/g, '\\n')
    .match(/(?:^|\\n)\\s*(?:(?:slot|team|#)\\s*\\d+\\s*[:).\\-–—]*\\s*|[-*•>\\d.)]+\\s*)?(?:\\*\\*|__|\\*)?\\s*team\\s*name\\s*(?:\\*\\*|__|\\*)?\\s*(?:[:=\\-–—>|]+|\\s+)\\s*([^\\n]+)/i);
  if (!match || !match[1]) return null;
  const cleaned = match[1]
    .replace(/^\\s*[:=\\-–—>|]+\\s*/, '')
    .replace(/(?:\\*\\*|__|\\\`|~~|\\*)/g, '')
    .split(/\\s+\\|\\s+/)[0]
    .trim()
    .slice(0, 80);
  return cleaned || null;
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (REGISTRATION_CHANNEL_ID !== 'YOUR_REGISTRATION_CHANNEL_ID' && message.channelId !== REGISTRATION_CHANNEL_ID) {
    return;
  }

  const teamName = extractTeamName(message.content);
  if (!teamName) return;

  await db
    .collection('users')
    .doc(SYNC_DISCORD_ID)
    .collection('tournaments')
    .doc(TOURNAMENT_ID)
    .collection('registrations')
    .doc(message.id)
    .set({
      teamName,
      rawMessage: message.content.slice(0, 1500),
      igl: message.author.username,
      discordUserId: message.author.id,
      discordUsername: message.author.tag || message.author.username,
      channelId: message.channelId,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

  await message.react('✅').catch(() => {});
  console.log(\`Synced [\${teamName}] -> users/\${SYNC_DISCORD_ID}/tournaments/\${TOURNAMENT_ID}/registrations\`);
});

client.login(process.env.DISCORD_BOT_TOKEN);`;
  }, [activeSyncId, safeChannelId, tournamentId]);

  if (!isOpen) return null;

  const localQueueCount = discordAccount
    ? loadLocalDiscordRegistrations(discordAccount.discordId, tournamentId).length
    : 0;

  const updateConfig = <K extends keyof DiscordPrivateBotConfig>(
    key: K,
    value: DiscordPrivateBotConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    if (key === 'targetChannelId' && typeof value === 'string') {
      saveBotChannelId(activeSyncId, tournamentId, value);
    }
  };

  const handleModeChange = (mode: DiscordSyncSourceMode) => {
    setConfig((prev) => ({
      ...prev,
      syncSourceMode: mode,
      autoCreateConfirmedChannel: mode === 'registrations' ? true : prev.autoCreateConfirmedChannel,
    }));
    setTestAlert(null);
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setTestAlert(null);
    setIsSavingConfig(true);
    try {
      const saved = await savePrivateDiscordBotConfig(
        tournamentId,
        tournamentName,
        config
      );
      setConfig(saved);
      onConfigSaved?.(saved);
      setTestAlert({
        type: 'pending',
        message: 'Bot configuration saved privately to Firestore.',
      });
    } catch (err) {
      setTestAlert({
        type: 'error',
        message: formatDiscordSyncUiError(
          err,
          'Could not save private bot settings.'
        ),
      });
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleTestConnection = async () => {
    setTestAlert(null);
    setIsTestingConnection(true);
    try {
      const result = await testDiscordBotConnection(
        tournamentId,
        tournamentName,
        config
      );
      if (!result.ok) {
        setTestAlert({
          type: 'error',
          message: result.message,
        });
        return;
      }
      if (result.pendingBackend) {
        onConfigSaved?.(config);
        setTestAlert({
          type: 'pending',
          message: result.message,
        });
        return;
      }
      const updated: DiscordPrivateBotConfig = {
        ...config,
        lastVerifiedBotName: result.botName,
        lastVerifiedChannelName: result.channelName,
      };
      setConfig(updated);
      onConfigSaved?.(updated);
      setTestAlert({
        type: 'verified',
        message: result.message,
        botName: result.botName,
        channelName: result.channelName,
      });
    } catch (err) {
      setTestAlert({
        type: 'error',
        message: formatDiscordSyncUiError(
          err,
          'Connection test failed unexpectedly.'
        ),
      });
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleCopy = async (
    kind: 'syncId' | 'tourneyId' | 'code',
    text: string
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(kind);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleQueueParsedTeams = () => {
    const account = discordAccount ?? onQuickGuestLogin('Test Host');
    const result = addLocalDiscordRegistrationsFromText(
      account.discordId,
      tournamentId,
      testRawInput
    );
    if (result.added.length === 0) {
      setTestNotice('No "TEAM NAME" lines matched. Try "team name: Alpha".');
      return;
    }
    setTestNotice(
      `Queued ${result.added.length} team(s) locally (${result.total} total). Syncing into sub-groups...`
    );
    onSyncNow?.();
  };

  const handleLoad24Samples = () => {
    const account = discordAccount ?? onQuickGuestLogin('Test Host');
    seedSampleDiscordRegistrations(account.discordId, tournamentId, 24);
    setTestNotice('Loaded 24 sample registrations (Group A: 1–12, Group B: 13–24).');
    onSyncNow?.();
  };

  const handleClearLocalQueue = () => {
    if (!discordAccount) return;
    clearLocalDiscordRegistrations(discordAccount.discordId, tournamentId);
    setTestNotice('Cleared local test registration queue.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-bot-modal-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#121722] p-5 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5865F2]/20 border border-[#5865F2]/40 text-[#8B96FF]">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="connect-bot-modal-title"
                className="font-display text-lg font-bold tracking-wide text-slate-100 truncate"
              >
                Connect Discord Bot
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {tournamentName} · Multi-Bot &amp; #confirmed-teams Sync
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Connect Discord Bot"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher Tabs (Universal Bot Config vs Self-Hosted Node.js Script) */}
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#0B0E14] p-1">
          <button
            type="button"
            onClick={() => setActiveModalTab('universal')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              activeModalTab === 'universal'
                ? 'bg-[#5865F2] text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Universal Bot Config</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModalTab('selfhost')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              activeModalTab === 'selfhost'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Node.js Bot &amp; Test</span>
          </button>
        </div>

        {activeModalTab === 'universal' ? (
          <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-3.5">
            {isLoadingConfig && (
              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-[11px] text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8B96FF]" />
                <span>Loading saved bot settings...</span>
              </div>
            )}

            {/* Sync Source Mode Selector */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Sync Source Mode
              </span>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => handleModeChange('registrations')}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    config.syncSourceMode === 'registrations'
                      ? 'border-[#5865F2] bg-[#5865F2]/15'
                      : 'border-white/10 bg-[#0B0E14] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100">
                      Mode A — Raw Registration Channel (#registrations)
                    </span>
                    {config.syncSourceMode === 'registrations' && (
                      <span className="rounded bg-[#5865F2] px-1.5 py-0.5 text-[9px] font-bold text-white">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    Enforces the required @mentions rule, auto-reacts ✅, and posts confirmed teams into #confirmed-teams.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleModeChange('confirmed')}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    config.syncSourceMode === 'confirmed'
                      ? 'border-emerald-500 bg-emerald-500/15'
                      : 'border-white/10 bg-[#0B0E14] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100">
                      Mode B — Confirmed Teams Channel (#confirmed-teams from Any Bot)
                    </span>
                    {config.syncSourceMode === 'confirmed' && (
                      <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold text-slate-950">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    Reads already-verified teams posted by any third-party bot (Garuda, Sapphire, or custom bots) via plain text, Discord Embeds, or numbered slot lists.
                  </p>
                </button>
              </div>
            </div>

            {/* Bot Token (Password Masked + Show/Hide Toggle) */}
            <label className="block space-y-1">
              <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                <span className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                  <span>Bot Token</span>
                </span>
                <span className="text-[10px] font-normal normal-case text-slate-500">
                  Stored privately in your account only
                </span>
              </span>
              <div className="relative">
                <input
                  type={showBotToken ? 'text' : 'password'}
                  autoComplete="off"
                  value={config.botToken}
                  onChange={(e) => updateConfig('botToken', e.target.value)}
                  placeholder="Paste your Discord Bot Token"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E14] py-2 pl-3 pr-10 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-[#5865F2] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowBotToken((v) => !v)}
                  aria-label={showBotToken ? 'Hide bot token' : 'Show bot token'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100"
                >
                  {showBotToken ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </label>

            {/* Target Channel ID */}
            <label className="block space-y-1">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Target Channel ID (
                {config.syncSourceMode === 'registrations'
                  ? '#registrations'
                  : '#confirmed-teams'}
                )
              </span>
              <div className="relative">
                <Hash className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  inputMode="numeric"
                  value={config.targetChannelId}
                  onChange={(e) =>
                    updateConfig(
                      'targetChannelId',
                      e.target.value.replace(/\D/g, '').slice(0, 24)
                    )
                  }
                  placeholder={
                    config.syncSourceMode === 'registrations'
                      ? 'Paste #registrations Channel ID (e.g. 123456789012345678)'
                      : 'Paste #confirmed-teams Channel ID (e.g. 123456789012345678)'
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E14] py-2 pl-8 pr-3 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-[#5865F2] focus:outline-none"
                />
              </div>
            </label>

            {/* Auto-Create #confirmed-teams + Optional Confirmed Channel ID */}
            <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100">
                    Auto-Create #confirmed-teams Channel
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {config.syncSourceMode === 'registrations'
                      ? 'Creates or uses #confirmed-teams for verified squads'
                      : 'Optional override for confirmed teams output channel'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.autoCreateConfirmedChannel}
                  onClick={() =>
                    updateConfig(
                      'autoCreateConfirmedChannel',
                      !config.autoCreateConfirmedChannel
                    )
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    config.autoCreateConfirmedChannel
                      ? 'bg-emerald-500'
                      : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      config.autoCreateConfirmedChannel
                        ? 'translate-x-4.5'
                        : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <label className="block space-y-1 pt-1 border-t border-white/[0.06]">
                <span className="block text-[10px] font-medium text-slate-400">
                  Confirmed Channel ID (Optional — leave empty to auto-create)
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={config.confirmedChannelId}
                  onChange={(e) =>
                    updateConfig(
                      'confirmedChannelId',
                      e.target.value.replace(/\D/g, '').slice(0, 24)
                    )
                  }
                  placeholder="Optional #confirmed-teams Channel ID"
                  className="w-full rounded-lg border border-white/10 bg-[#121722] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-[#5865F2] focus:outline-none"
                />
              </label>
            </div>

            {/* Mentions Rule + Teams Per Group Limit */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block rounded-xl border border-white/10 bg-[#0B0E14] p-2.5 space-y-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  Required @Mentions
                </span>
                <select
                  value={config.requiredMentions}
                  disabled={config.syncSourceMode === 'confirmed'}
                  onChange={(e) =>
                    updateConfig('requiredMentions', Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#121722] px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-[#5865F2] focus:outline-none disabled:opacity-50"
                >
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'player' : 'players'}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block rounded-xl border border-white/10 bg-[#0B0E14] p-2.5 space-y-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  Teams Per Group
                </span>
                <input
                  type="number"
                  min={2}
                  max={24}
                  value={config.teamsPerGroupLimit}
                  onChange={(e) => {
                    const val = Math.max(
                      2,
                      Math.min(24, Math.round(Number(e.target.value) || 12))
                    );
                    updateConfig('teamsPerGroupLimit', val);
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#121722] px-2.5 py-1.5 font-mono text-xs font-bold text-amber-300 focus:border-amber-500 focus:outline-none"
                />
              </label>
            </div>

            {/* Auto-Confirm in Discord Toggle */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0E14] p-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100">
                  Auto-Confirm in Discord (✅ + Group Reply)
                </div>
                <div className="text-[10px] text-slate-400">
                  Replies with assigned Group (e.g. Group A Slot #04) when verified
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.autoConfirmInDiscord}
                onClick={() =>
                  updateConfig(
                    'autoConfirmInDiscord',
                    !config.autoConfirmInDiscord
                  )
                }
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  config.autoConfirmInDiscord
                    ? 'bg-emerald-500'
                    : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    config.autoConfirmInDiscord
                      ? 'translate-x-4.5'
                      : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Connection / Verification Status Alert Card */}
            {testAlert && (
              <div
                className={`rounded-xl border p-3 text-xs ${
                  testAlert.type === 'verified'
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                    : testAlert.type === 'pending'
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                      : 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  {testAlert.type === 'verified' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : testAlert.type === 'pending' ? (
                    <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    {testAlert.type === 'verified' && testAlert.botName ? (
                      <>
                        <div className="font-bold text-emerald-100">
                          Verified Bot Connected
                        </div>
                        <div className="text-[11px] text-emerald-200">
                          {testAlert.botName} · {testAlert.channelName}
                        </div>
                      </>
                    ) : (
                      <div className="font-medium leading-relaxed">
                        {testAlert.message}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Previously Verified Card (when persisted) */}
            {!testAlert && config.lastVerifiedBotName && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span className="truncate">
                  Last Verified: <strong>{config.lastVerifiedBotName}</strong>{' '}
                  {config.lastVerifiedChannelName || ''}
                </span>
              </div>
            )}

            {/* Save Settings & Test Connection Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="submit"
                disabled={isSavingConfig || isTestingConnection}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors"
              >
                {isSavingConfig ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{isSavingConfig ? 'Saving...' : 'Save Settings'}</span>
              </button>

              <button
                type="button"
                disabled={isSavingConfig || isTestingConnection}
                onClick={() => void handleTestConnection()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#5865F2]/60 bg-[#5865F2]/20 px-3 py-2.5 text-xs font-bold text-white hover:bg-[#5865F2]/35 disabled:opacity-60 transition-colors"
              >
                {isTestingConnection ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wifi className="h-3.5 w-3.5 text-[#8B96FF]" />
                )}
                <span>
                  {isTestingConnection ? 'Testing...' : 'Test Connection'}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Organizer Discord Identity Banner */}
            {discordAccount ? (
              <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#5865F2]/35 bg-[#5865F2]/10 p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={discordAccount.avatarUrl}
                    alt={discordAccount.username}
                    className="h-9 w-9 rounded-full border border-[#5865F2]/50 object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100 truncate">
                      <span className="truncate">
                        {discordAccount.globalName || discordAccount.username}
                      </span>
                      {discordAccount.isGuest && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                          GUEST
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono truncate">
                      Sync ID: {discordAccount.discordId}
                    </div>
                  </div>
                </div>
                <UserCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              </div>
            ) : (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-2">
                <p className="text-[11px] text-amber-100">
                  Sign in with Discord (or Guest Test Mode) to generate your personal Sync ID for self-hosted bot sync.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenAuthModal}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#5865F2] px-3 py-2 text-xs font-bold text-white hover:bg-[#4752C4]"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Login with Discord</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickGuestLogin('Guest Organizer')}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-500/40 bg-[#0B0E14] px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/15"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    <span>Guest ID</span>
                  </button>
                </div>
              </div>
            )}

            {/* Sync ID & Tournament ID Copy Cards */}
            <div className="grid grid-cols-1 gap-2">
              <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Your Organizer Sync ID (discordId)
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-semibold text-amber-300 truncate">
                      {activeSyncId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('syncId', activeSyncId)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-500/40 shrink-0"
                  >
                    {copiedId === 'syncId' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy ID</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <Database className="h-3 w-3 text-[#8B96FF]" />
                      <span>Firestore Registration Path</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-300 break-all">
                      {firestorePath}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('tourneyId', tournamentId)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2 py-1 text-[10px] font-semibold text-slate-300 hover:text-white shrink-0"
                  >
                    {copiedId === 'tourneyId' ? 'Copied ID' : 'Tourney ID'}
                  </button>
                </div>
              </div>
            </div>

            {/* Ready-to-Copy Node.js Bot Code */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  Node.js Bot Code (Pre-Filled)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('code', botScriptCode)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#4752C4]"
                >
                  {copiedId === 'code' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied Bot Code!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Node.js Code</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-48 overflow-auto rounded-xl border border-white/10 bg-[#070A0F] p-3 font-mono text-[10px] leading-relaxed text-emerald-300">
                <code>{botScriptCode}</code>
              </pre>
            </div>

            {/* Local / Guest Case-Insensitive Parser & Sample Queue Utility */}
            <div className="rounded-xl border border-white/10 bg-[#0B0E14] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowTestBox((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-white/[0.03]"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  <span>
                    Test &ldquo;TEAM NAME&rdquo; Parser &amp; Offline Slots (
                    {localQueueCount})
                  </span>
                </span>
                <span className="text-[10px] text-amber-400">
                  {showTestBox ? 'Hide' : 'Open'}
                </span>
              </button>

              {showTestBox && (
                <div className="border-t border-white/10 p-3 space-y-2.5">
                  <textarea
                    rows={3}
                    value={testRawInput}
                    onChange={(e) => setTestRawInput(e.target.value)}
                    placeholder={
                      'TEAM NAME - Alpha Squad\nteam name: Bravo Five\nTeam Name - Crimson'
                    }
                    className="w-full rounded-lg border border-white/10 bg-[#121722] p-2 font-mono text-[11px] text-slate-100 focus:border-amber-500 focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-400">
                    <span>Detected ({parsedPreview.length}):</span>
                    {parsedPreview.slice(0, 6).map((name, i) => (
                      <span
                        key={`${name}-${i}`}
                        className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-300"
                      >
                        {name}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleQueueParsedTeams}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Add &amp; Sync ({parsedPreview.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLoad24Samples}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#5865F2]/40 bg-[#5865F2]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#A5AEFF] hover:bg-[#5865F2]/25"
                    >
                      <FlaskConical className="h-3 w-3" />
                      <span>Seed 24 Test Teams (A+B)</span>
                    </button>
                    {localQueueCount > 0 && (
                      <button
                        type="button"
                        onClick={handleClearLocalQueue}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>

                  {testNotice && (
                    <div className="text-[11px] font-medium text-emerald-300">
                      {testNotice}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
