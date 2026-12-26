import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Award,
  BookmarkPlus,
  Bot,
  Calculator,
  CheckCircle2,
  Eye,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Link2,
  LogIn,
  Menu,
  Monitor,
  Plus,
  Radio,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Trophy,
  Tv,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AuthSetupModal } from './components/AuthSetupModal';
import { BracketView } from './components/BracketView';
import { ConnectBotModal } from './components/ConnectBotModal';
import { LiveStreamOverlayModal } from './components/LiveStreamOverlayModal';
import { MatchEntryView } from './components/MatchEntryView';
import { MultiGroupView } from './components/MultiGroupView';
import { MvpLeaderboardView } from './components/MvpLeaderboardView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PosterStudioView } from './components/PosterStudioView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickPasteTeamsModal } from './components/QuickPasteTeamsModal';
import { RulesView } from './components/RulesView';
import { ShareLinksModal } from './components/ShareLinksModal';
import { Sidebar } from './components/Sidebar';
import { SplashScreen } from './components/SplashScreen';
import { SquadEliminatedToast } from './components/SquadEliminatedToast';
import { StandingsView } from './components/StandingsView';
import { TeamRegistrationView } from './components/TeamRegistrationView';
import { TeamsView } from './components/TeamsView';
import { TournamentSetupWizard } from './components/TournamentSetupWizard';
import { ViewportModeContext } from './components/ViewportModeContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  isOfflineReviewBuild,
  isStaticBundle,
  readFileAsText,
} from './utils/platform';
import { loadSavedPosterStyle, savePosterStyle } from './data/posterLayouts';
import {
  buildMultiGroupSchedule,
  clampGroupTeamLimit,
  createBlankTournament,
  createDefaultBracket,
  createEmptyMatch,
  createSampleTournament,
  getMultiGroupLobbyCap,
  SCORING_PRESETS,
} from './data/presets';
import {
  auth,
  claimDiscordSyncLink,
  clampUtf8Bytes,
  commitCoAdminLiveUpdate,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  isFirestoreOfflineError,
  OperationType,
  revokeAndRotateOperatorGrantInCloud,
  sanitizeLiveSharePayload,
  sanitizeTournamentPayload,
  syncOperatorGrantToCloud,
  verifyOperatorGrantInCloud,
} from './firebase';
import {
  BracketMatch,
  BroadcastAliveShape,
  BroadcastOverlayState,
  BroadcastPlayerSlots,
  DataSetupInput,
  GmailLinkedAccount,
  MatchEntry,
  PosterConfig,
  PosterOverride,
  ScoringRules,
  ShareLinkMode,
  SquadRegistrationRecord,
  Team,
  Tournament,
  TournamentFormat,
  WorkspaceTab,
} from './types/tournament';
import {
  consumePendingDiscordRedirectResult,
  DiscordOrganizerAccount,
  loadStoredDiscordAccount,
  saveStoredDiscordAccount,
} from './utils/discordAuth';
import {
  buildLiveTournamentShareUrl,
  cacheLiveShareSnapshot,
  clearSharedTournamentUrlParams,
  generateOperatorKey,
  getOrCreateAdminSecret,
  getTournamentShareId,
  loadCachedLiveShareSnapshot,
  loadLiveShareMap,
  loadStoredGmailAccount,
  parseOverlayHudHiddenFromUrl,
  parseSharedTournamentFromUrl,
  parseUrlModeAndTourneyId,
  saveLiveShareMap,
  saveStoredGmailAccount,
} from './utils/gmailShare';
import {
  DEFAULT_BROADCAST_OVERLAY_STATE,
  fetchLiveOverlayDocFromServer,
  formatFirebaseErrorMessage,
  loadLiveBroadcastEnabledMap,
  loadLocalBroadcastOverlayState,
  type OverlayPublishStatus,
  pushBroadcastOverlayState,
  pushLiveOverlayDoc,
  sanitizeBroadcastOverlayState,
  saveLiveBroadcastEnabledMap,
  saveLocalBroadcastOverlayState,
  serializeOverlayStateKey,
  subscribeBroadcastOverlayState,
  subscribeLiveOverlayDoc,
} from './utils/broadcastOverlay';
import {
  loadSavedAliveShape,
  saveAliveShape,
} from './components/SquadAliveTracker';
import {
  buildTeamsWithRegistrations,
  findLocalTournamentByShareOrId,
  loadLocalRegistrations,
} from './utils/registrationSync';
import { sanitizePlayerLoadoutsMap } from './utils/skillParser';
import {
  addParsedTeamsToVerifiedRoster,
  applyDiscordGroupsToSubGroups,
  applyDiscordGroupToTournament,
  autoGenerateSubGroupsInTournament,
  createSubGroupInTournament,
  DISCORD_GROUP_SIZE,
  DiscordSyncSnapshot,
  fetchLiveDiscordRegistrations,
  formatDiscordSyncUiError,
  hasSubGroups,
  loadCachedDiscordSync,
  loadLocalPrivateDiscordConfig,
  loadLocalVerifiedTeams,
  loadPrivateDiscordBotConfig,
  loadSelectedDiscordGroupKey,
  ParsedTeamEntry,
  rebalanceVerifiedTeamsList,
  saveCachedDiscordSync,
  saveDiscordGroupScores,
  saveSelectedDiscordGroupKey,
  subscribeTournamentVerifiedTeams,
  syncVerifiedTeamsToCloudAndLocal,
  triggerDiscordBotSyncBackend,
  VerifiedDiscordTeam,
  verifiedTeamsToSlotGroups,
} from './utils/discordSlotsSync';
import {
  calculateStandings,
  getActiveConditionMode,
  getScopedTeamsAndMatches,
  hasAbcMultiGroups,
  isMatchActive,
} from './utils/scoring';
import {
  applyUiModeToDocument,
  loadSavedUiMode,
  saveUiMode,
  TournyUiMode,
} from './utils/uiMode';
import {
  applyViewportModeToDocument,
  loadSavedViewportMode,
  saveViewportMode,
  ViewportMode,
} from './utils/viewportMode';

const STORAGE_KEY = 'dropzone_tablecalc_v2';
const EMPTIED_FLAG_KEY = 'dag_emptied_tournaments_v1';
const VERIFIED_ORGANIZER_KEY = 'dag_verified_organizer_v1';
const WORKSPACE_ENTERED_KEY = 'dag_workspace_entered_v1';

function hasStoredVerifiedOrganizer(): boolean {
  try {
    return localStorage.getItem(VERIFIED_ORGANIZER_KEY) === '1';
  } catch {
    return false;
  }
}

function hasStoredWorkspaceEntered(): boolean {
  try {
    return localStorage.getItem(WORKSPACE_ENTERED_KEY) === '1';
  } catch {
    return false;
  }
}

function markWorkspaceEntered(): void {
  try {
    localStorage.setItem(WORKSPACE_ENTERED_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

function clearWorkspaceEntered(): void {
  try {
    localStorage.removeItem(WORKSPACE_ENTERED_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface StoredState {
  tournaments: Tournament[];
  activeTournamentId: string;
}

function clearEmptiedFlag() {
  try {
    localStorage.removeItem(EMPTIED_FLAG_KEY);
  } catch {
    // Ignore storage errors
  }
}

function setEmptiedFlag() {
  try {
    localStorage.setItem(EMPTIED_FLAG_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

function normalizeTournament(rawInput: Partial<Tournament>): Tournament {
  const base = createSampleTournament();
  const raw =
    rawInput && typeof rawInput === 'object' ? rawInput : ({} as Partial<Tournament>);
  const validFormats: TournamentFormat[] = [
    'br_squads',
    'multi_group',
    'clash_squad',
    'solo_duo',
  ];
  const format: TournamentFormat =
    raw.format && validFormats.includes(raw.format) ? raw.format : 'br_squads';
  const safeRawTeams = Array.isArray(raw.teams)
    ? raw.teams.filter((t): t is Team => Boolean(t && typeof t === 'object'))
    : [];
  const teams = safeRawTeams.length > 0 ? safeRawTeams : base.teams;
  const safeRawMatches = Array.isArray(raw.matches)
    ? raw.matches.filter((m): m is Tournament['matches'][number] =>
        Boolean(m && typeof m === 'object')
      )
    : [];
  const safeRules =
    raw.rules && typeof raw.rules === 'object'
      ? {
          ...base.rules,
          ...raw.rules,
          placementPoints:
            raw.rules.placementPoints &&
            typeof raw.rules.placementPoints === 'object'
              ? { ...raw.rules.placementPoints }
              : { ...base.rules.placementPoints },
        }
      : base.rules;
  return {
    ...base,
    ...raw,
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id
        : base.id,
    name:
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name
        : base.name,
    stage:
      typeof raw.stage === 'string' && raw.stage.trim()
        ? raw.stage
        : base.stage,
    rules: safeRules,
    format,
    operatorKey:
      typeof raw.operatorKey === 'string' && raw.operatorKey.trim().length >= 6
        ? raw.operatorKey.trim()
        : generateOperatorKey(),
    operatorKeyEpoch:
      typeof raw.operatorKeyEpoch === 'number' &&
      Number.isFinite(raw.operatorKeyEpoch) &&
      raw.operatorKeyEpoch >= 1
        ? Math.round(raw.operatorKeyEpoch)
        : 1,
    registrationOpen: Boolean(raw.registrationOpen),
    registrationEditsLocked: Boolean(raw.registrationEditsLocked),
    maxSlots:
      typeof raw.maxSlots === 'number' &&
      Number.isFinite(raw.maxSlots) &&
      raw.maxSlots >= 2
        ? Math.max(2, Math.min(64, Math.round(raw.maxSlots)))
        : Math.max(12, Math.min(64, teams.length)),
    activeGroupId: raw.activeGroupId ?? 'main',
    groups:
      Array.isArray(raw.groups) && raw.groups.length > 0
        ? raw.groups.filter((g) => Boolean(g && typeof g === 'object'))
        : [
            {
              id: 'main',
              name: raw.stage || 'Main Stage',
              teamIds: teams.map((t) => t.id),
              advanceCount: 6,
              isFinals: true,
            },
          ],
    teams: teams.map((t, idx) => ({
      ...t,
      id: typeof t.id === 'string' && t.id ? t.id : `team-${idx + 1}`,
      name: typeof t.name === 'string' && t.name ? t.name : `Squad ${idx + 1}`,
      slot: t.slot ?? idx + 1,
      players: Array.isArray(t.players) ? t.players : [],
      logoDataUrl: t.logoDataUrl ?? '',
    })),
    matches: safeRawMatches.map((m, idx) => ({
      ...m,
      id: typeof m.id === 'string' && m.id ? m.id : `match-${idx + 1}`,
      groupId: m.groupId ?? 'main',
      entries: m.entries && typeof m.entries === 'object' ? m.entries : {},
    })),
    bracket: Array.isArray(raw.bracket) ? raw.bracket : [],
    poster: (() => {
      const savedStyle = raw.id ? loadSavedPosterStyle(raw.id) : null;
      return {
        ...base.poster,
        ...(raw.poster ?? {}),
        posterMode:
          raw.poster?.posterMode ??
          savedStyle?.posterMode ??
          base.poster.posterMode,
        layoutId:
          raw.poster?.layoutId ?? savedStyle?.layoutId ?? base.poster.layoutId,
        backdropId:
          raw.poster?.backdropId ??
          savedStyle?.backdropId ??
          base.poster.backdropId,
        autoMatchDesign:
          raw.poster?.autoMatchDesign ??
          savedStyle?.autoMatchDesign ??
          base.poster.autoMatchDesign ??
          true,
        autoContrastDarkText:
          raw.poster?.autoContrastDarkText ??
          savedStyle?.autoContrastDarkText ??
          base.poster.autoContrastDarkText,
        customColors:
          raw.poster?.customColors ??
          savedStyle?.customColors ??
          base.poster.customColors,
        customStudio:
          raw.poster?.customStudio ??
          savedStyle?.customStudio ??
          base.poster.customStudio,
        customBgDataUrl: raw.poster?.customBgDataUrl ?? '',
        posterLogoDataUrl:
          raw.poster !== undefined
            ? (raw.poster.posterLogoDataUrl ?? '')
            : base.poster.posterLogoDataUrl,
        customBgScrim: raw.poster?.customBgScrim ?? 42,
        showLogos: raw.poster?.showLogos ?? true,
      };
    })(),
    posterOverrides: raw.posterOverrides ?? {},
  };
}

function resolveInitialSharedPreview(tourneyId: string | null): Tournament | null {
  if (tourneyId) {
    const cached = loadCachedLiveShareSnapshot(tourneyId);
    if (cached) {
      return normalizeTournament({
        ...cached.tournament,
        id: `live-preview-${tourneyId}`,
        ownerId:
          typeof cached.tournament.ownerId === 'string' &&
          cached.tournament.ownerId
            ? cached.tournament.ownerId
            : 'shared',
        updatedAt: cached.cachedAt,
      });
    }
    const localMatch = findLocalTournamentByShareOrId(tourneyId);
    if (localMatch) {
      return normalizeTournament({
        ...localMatch,
        id: `live-preview-${tourneyId}`,
        ownerId: localMatch.ownerId || 'shared',
      });
    }
  }
  const shared = parseSharedTournamentFromUrl();
  if (!shared) return null;
  return normalizeTournament({
    ...shared,
    id: tourneyId ? `live-preview-${tourneyId}` : `shared-preview-${Date.now()}`,
    ownerId: 'shared',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

function loadLocalState(): StoredState {
  try {
    if (typeof localStorage === 'undefined') {
      throw new Error('localStorage unavailable');
    }
    if (localStorage.getItem(EMPTIED_FLAG_KEY) === '1') {
      return { tournaments: [], activeTournamentId: '' };
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as StoredState).tournaments)
      ) {
        const rawList = (parsed as StoredState).tournaments;
        if (rawList.length === 0) {
          return { tournaments: [], activeTournamentId: '' };
        }
        const normalized: Tournament[] = [];
        for (const item of rawList) {
          if (!item || typeof item !== 'object') continue;
          try {
            normalized.push(normalizeTournament(item));
          } catch {
            // Skip individual corrupted entries rather than wiping valid tournaments
          }
        }
        if (normalized.length > 0) {
          const activeId = (parsed as StoredState).activeTournamentId;
          const exists = normalized.some((t) => t.id === activeId);
          return {
            tournaments: normalized,
            activeTournamentId: exists ? activeId : normalized[0].id,
          };
        }
      }
    }
  } catch {
    // Ignore corrupted or inaccessible localStorage and fall back safely
  }

  const sample = createSampleTournament();
  return {
    tournaments: [sample],
    activeTournamentId: sample.id,
  };
}

const TAB_LABELS: Record<WorkspaceTab, string> = {
  standings: 'Points Table',
  matches: 'Match Calculator',
  groups: 'Groups & Finals',
  bracket: 'Clash Squad 4v4 Faceoff',
  mvp: 'MVP & Top Fraggers',
  teams: 'Squads & Slots',
  rules: 'Scoring Rules',
  poster: 'Poster Studio',
};

const TAB_SLIDE_ORDER: Record<WorkspaceTab, number> = {
  standings: 0,
  matches: 1,
  bracket: 1,
  groups: 2,
  mvp: 3,
  teams: 4,
  rules: 5,
  poster: 6,
};

export default function App() {
  const initial = useMemo(() => loadLocalState(), []);
  const [tournaments, setTournaments] = useState<Tournament[]>(
    initial.tournaments
  );
  const [activeTournamentId, setActiveTournamentId] = useState<string>(
    initial.activeTournamentId
  );
  const [activeTab, setActiveTabState] = useState<WorkspaceTab>('standings');
  const [tabSlideDir, setTabSlideDir] = useState<
    'none' | 'forward' | 'backward'
  >('none');
  const activeTabRef = useRef<WorkspaceTab>('standings');

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const setActiveTab = useCallback((nextTab: WorkspaceTab) => {
    const prevTab = activeTabRef.current;
    if (prevTab !== nextTab) {
      const prevIdx = TAB_SLIDE_ORDER[prevTab] ?? 0;
      const nextIdx = TAB_SLIDE_ORDER[nextTab] ?? 0;
      setTabSlideDir(nextIdx >= prevIdx ? 'forward' : 'backward');
      activeTabRef.current = nextTab;
    }
    setActiveTabState(nextTab);
  }, []);

  const [activeMatchId, setActiveMatchId] = useState<string>(
    initial.tournaments[0]?.matches[0]?.id ?? ''
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const offlineReviewMode = useMemo(() => isOfflineReviewBuild(), []);
  const staticBundleMode = useMemo(() => isStaticBundle(), []);
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(
    () =>
      offlineReviewMode ||
      staticBundleMode ||
      Boolean(parseUrlModeAndTourneyId().tourneyId) ||
      Boolean(parseSharedTournamentFromUrl())
  );
  const [splashTimerElapsed, setSplashTimerElapsed] = useState(false);
  const [splashRemoved, setSplashRemoved] = useState(false);

  useEffect(() => {
    const hasSharedUrl =
      Boolean(parseUrlModeAndTourneyId().tourneyId) ||
      Boolean(parseSharedTournamentFromUrl());
    const timer = window.setTimeout(() => {
      setSplashTimerElapsed(true);
    }, hasSharedUrl ? 500 : 2000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!splashTimerElapsed || !authReady) return;
    const fadeTimer = window.setTimeout(() => {
      setSplashRemoved(true);
    }, 520);
    return () => window.clearTimeout(fadeTimer);
  }, [splashTimerElapsed, authReady]);

  const [urlSession, setUrlSession] = useState<{
    tourneyId: string | null;
    mode: ShareLinkMode;
    operatorKey: string | null;
  }>(() => parseUrlModeAndTourneyId());
  const liveShareIdFromUrl = urlSession.tourneyId;

  const [liveShareMeta, setLiveShareMeta] = useState<{
    fromCache: boolean;
    updatedAt: string | null;
    isPaused: boolean;
    existsInCloud: boolean;
    error: string | null;
  }>({
    fromCache: false,
    updatedAt: null,
    isPaused: false,
    existsInCloud: false,
    error: null,
  });
  const [sharedPreview, setSharedPreview] = useState<Tournament | null>(() => {
    const initialUrl = parseUrlModeAndTourneyId();
    return resolveInitialSharedPreview(initialUrl.tourneyId);
  });
  const sharedPreviewRef = useRef<Tournament | null>(sharedPreview);
  sharedPreviewRef.current = sharedPreview;

  const [operatorAuthState, setOperatorAuthState] = useState<
    'checking' | 'valid' | 'revoked'
  >(() => {
    const initialUrl = parseUrlModeAndTourneyId();
    if (initialUrl.mode !== 'operator') return 'valid';
    if (!initialUrl.operatorKey || initialUrl.operatorKey.length < 8) {
      return 'revoked';
    }
    return isFirebaseConfigured ? 'checking' : 'valid';
  });

  const [remoteRegistrations, setRemoteRegistrations] = useState<
    SquadRegistrationRecord[]
  >(() => {
    const initialUrl = parseUrlModeAndTourneyId();
    return initialUrl.tourneyId
      ? loadLocalRegistrations(initialUrl.tourneyId)
      : [];
  });
  const [ownerRegistrations, setOwnerRegistrations] = useState<
    SquadRegistrationRecord[]
  >([]);
  const [ownerContacts, setOwnerContacts] = useState<Record<string, string>>(
    {}
  );
  const [shareLinksModalOpen, setShareLinksModalOpen] = useState(false);

  const [liveShareMap, setLiveShareMap] = useState<Record<string, string>>(() =>
    loadLiveShareMap()
  );
  const liveShareMapRef = useRef<Record<string, string>>(liveShareMap);
  liveShareMapRef.current = liveShareMap;
  const knownLiveCloudIdsRef = useRef<Set<string>>(new Set());
  const operatorSyncTimerRef = useRef<number | null>(null);
  const lastAppliedOperatorProofRef = useRef<string | null>(null);

  const [savedShareNotice, setSavedShareNotice] = useState<string | null>(null);
  const [gmailAccount, setGmailAccount] = useState<GmailLinkedAccount | null>(
    () => loadStoredGmailAccount()
  );
  const [discordAccount, setDiscordAccount] =
    useState<DiscordOrganizerAccount | null>(() => loadStoredDiscordAccount());
  const [connectBotModalOpen, setConnectBotModalOpen] = useState(false);
  const [liveOverlayOpen, setLiveOverlayOpen] = useState(false);
  const [broadcastOverlayState, setBroadcastOverlayState] =
    useState<BroadcastOverlayState>(() => ({
      ...DEFAULT_BROADCAST_OVERLAY_STATE,
      aliveShape: loadSavedAliveShape(),
    }));
  const broadcastOverlayStateRef = useRef<BroadcastOverlayState>(
    broadcastOverlayState
  );
  broadcastOverlayStateRef.current = broadcastOverlayState;
  const broadcastOverlayPushTimerRef = useRef<number | null>(null);
  const liveOverlayDocPushTimerRef = useRef<number | null>(null);
  const lastPushedOverlayKeyRef = useRef<string>('');
  const lastPushedLiveOverlaySigRef = useRef<string>('');
  const lastRemoteOverlayKeyRef = useRef<string>('');
  const [overlayHudHiddenFromUrl, setOverlayHudHiddenFromUrl] = useState<boolean>(
    () => parseOverlayHudHiddenFromUrl()
  );
  const [liveBroadcastEnabledMap, setLiveBroadcastEnabledMap] = useState<
    Record<string, boolean>
  >(() => loadLiveBroadcastEnabledMap());
  const liveBroadcastEnabledMapRef = useRef<Record<string, boolean>>(
    liveBroadcastEnabledMap
  );
  liveBroadcastEnabledMapRef.current = liveBroadcastEnabledMap;

  const [overlayCloudStatus, setOverlayCloudStatus] = useState<
    'loading' | 'live' | 'ended' | 'not_found' | 'error'
  >('loading');
  const [overlayErrorDetail, setOverlayErrorDetail] = useState<string | null>(
    null
  );
  const [overlayRetryNonce, setOverlayRetryNonce] = useState(0);
  const [overlayPublishStatus, setOverlayPublishStatus] =
    useState<OverlayPublishStatus>({
      state: 'idle',
      message: null,
      lastSyncedAt: null,
      shareId: '',
    });
  const [overlayDocPreview, setOverlayDocPreview] = useState<Tournament | null>(
    null
  );
  const overlaySourceFlagsRef = useRef<{
    overlayChecked: boolean;
    overlayExists: boolean;
    overlayIsLive: boolean;
    overlayError: string | null;
    shareChecked: boolean;
    shareExists: boolean;
    shareIsLive: boolean;
    shareError: string | null;
  }>({
    overlayChecked: false,
    overlayExists: false,
    overlayIsLive: true,
    overlayError: null,
    shareChecked: false,
    shareExists: false,
    shareIsLive: true,
    shareError: null,
  });
  const recomputeOverlayCloudStatus = useCallback(() => {
    const f = overlaySourceFlagsRef.current;
    // Any confirmed live source takes precedence over stale/missing secondary source
    if (f.overlayChecked && f.overlayExists && f.overlayIsLive) {
      setOverlayErrorDetail(null);
      setOverlayCloudStatus('live');
      return;
    }
    if (f.shareChecked && f.shareExists && f.shareIsLive) {
      setOverlayErrorDetail(null);
      setOverlayCloudStatus('live');
      return;
    }
    // Confirmed explicit ended state (isLive === false) when the other source is not live
    if (f.overlayChecked && f.overlayExists && !f.overlayIsLive) {
      setOverlayErrorDetail(null);
      setOverlayCloudStatus('ended');
      return;
    }
    if (f.shareChecked && f.shareExists && !f.shareIsLive) {
      setOverlayErrorDetail(null);
      setOverlayCloudStatus('ended');
      return;
    }
    // Surface connection/permission errors clearly instead of falsely reporting not_found
    if (f.overlayChecked && f.shareChecked) {
      if (f.overlayError || f.shareError) {
        setOverlayErrorDetail(f.overlayError || f.shareError);
        setOverlayCloudStatus('error');
        return;
      }
      setOverlayErrorDetail(null);
      setOverlayCloudStatus('not_found');
      return;
    }
    setOverlayCloudStatus('loading');
  }, []);
  const [eliminationQueue, setEliminationQueue] = useState<
    import('./types/tournament').EliminationBroadcastAlert[]
  >([]);
  const activeEliminationAlert = eliminationQueue[0] ?? null;

  const handleTriggerEliminationAlert = useCallback(
    (alert: import('./types/tournament').EliminationBroadcastAlert) => {
      setEliminationQueue((prev) => [...prev, alert]);
    },
    []
  );

  useEffect(() => {
    if (!activeEliminationAlert) return;
    const timerId = window.setTimeout(() => {
      setEliminationQueue((prev) => prev.slice(1));
    }, 4000);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [activeEliminationAlert?.id]);
  const [hasVerifiedBefore, setHasVerifiedBefore] = useState<boolean>(() =>
    hasStoredVerifiedOrganizer() ||
    Boolean(loadStoredGmailAccount()) ||
    Boolean(loadStoredDiscordAccount())
  );
  const [hasEnteredWorkspace, setHasEnteredWorkspace] = useState(() => {
    const initialUrl = parseUrlModeAndTourneyId();
    return (
      offlineReviewMode ||
      hasStoredWorkspaceEntered() ||
      Boolean(loadStoredGmailAccount()) ||
      Boolean(loadStoredDiscordAccount()) ||
      Boolean(parseSharedTournamentFromUrl()) ||
      Boolean(initialUrl.tourneyId)
    );
  });
  const [offlineUnlocked, setOfflineUnlocked] = useState(() => {
    const initialUrl = parseUrlModeAndTourneyId();
    return (
      offlineReviewMode ||
      hasStoredWorkspaceEntered() ||
      Boolean(loadStoredGmailAccount()) ||
      Boolean(loadStoredDiscordAccount()) ||
      Boolean(parseSharedTournamentFromUrl()) ||
      Boolean(initialUrl.tourneyId)
    );
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalStep, setAuthModalStep] = useState<'login' | 'setup'>(
    'login'
  );
  const initialAuthResolvedRef = useRef(false);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [discordRedirectError, setDiscordRedirectError] = useState<string | null>(
    null
  );
  const [uiMode, setUiMode] = useState<TournyUiMode>(() => loadSavedUiMode());

  useEffect(() => {
    applyUiModeToDocument(uiMode);
  }, [uiMode]);

  const handleChangeUiMode = useCallback((nextMode: TournyUiMode) => {
    setUiMode(nextMode);
    saveUiMode(nextMode);
    applyUiModeToDocument(nextMode);
  }, []);

  const [viewportMode, setViewportMode] = useState<ViewportMode>(() =>
    loadSavedViewportMode()
  );
  const isMobileMode = viewportMode === 'mobile';

  useEffect(() => {
    applyViewportModeToDocument(viewportMode);
  }, [viewportMode]);

  const handleChangeViewportMode = useCallback((nextMode: ViewportMode) => {
    setViewportMode(nextMode);
    saveViewportMode(nextMode);
    applyViewportModeToDocument(nextMode);
  }, []);

  const viewportContextValue = useMemo(
    () => ({
      viewportMode,
      isMobileMode,
      setViewportMode: handleChangeViewportMode,
    }),
    [viewportMode, isMobileMode, handleChangeViewportMode]
  );
  const [discordSync, setDiscordSync] = useState<DiscordSyncSnapshot | null>(
    () =>
      initial.activeTournamentId
        ? loadCachedDiscordSync(initial.activeTournamentId)
        : null
  );
  const [selectedDiscordGroupKey, setSelectedDiscordGroupKey] = useState<
    string | null
  >(() =>
    initial.activeTournamentId
      ? loadSelectedDiscordGroupKey(initial.activeTournamentId)
      : null
  );
  const [isSyncingDiscord, setIsSyncingDiscord] = useState(false);
  const [isRebalancingDiscord, setIsRebalancingDiscord] = useState(false);
  const [quickPasteModalOpen, setQuickPasteModalOpen] = useState(false);
  const [verifiedTeams, setVerifiedTeams] = useState<VerifiedDiscordTeam[]>(
    () =>
      initial.activeTournamentId
        ? loadLocalVerifiedTeams(initial.activeTournamentId)
        : []
  );
  const [botTeamsPerGroupLimit, setBotTeamsPerGroupLimit] = useState<number>(
    () =>
      initial.activeTournamentId
        ? loadLocalPrivateDiscordConfig(initial.activeTournamentId)
            .teamsPerGroupLimit
        : DISCORD_GROUP_SIZE
  );
  const [discordSyncError, setDiscordSyncError] = useState<string | null>(null);
  const [discordSyncNotice, setDiscordSyncNotice] = useState<string | null>(
    null
  );
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const emptyImportInputRef = useRef<HTMLInputElement | null>(null);
  const tournamentsRef = useRef<Tournament[]>(tournaments);
  tournamentsRef.current = tournaments;
  const seededUidRef = useRef<string | null>(null);
  const syncTimersRef = useRef<Record<string, number>>({});
  const knownCloudIdsRef = useRef<Set<string>>(new Set());
  const userProfilePromiseRef = useRef<
    Record<string, Promise<boolean> | undefined>
  >({});

  const activeOwnerId =
    user?.uid ?? gmailAccount?.uid ?? discordAccount?.discordId ?? 'local';

  const cloudStorageUserId = useMemo(() => {
    if (discordAccount && !discordAccount.isGuest && discordAccount.discordId) {
      const safeDiscordId = discordAccount.discordId
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 128);
      if (safeDiscordId) return safeDiscordId;
    }
    return user?.uid ?? '';
  }, [discordAccount, user]);

  const activeTournament = useMemo(
    () =>
      tournaments.find((t) => t.id === activeTournamentId) ?? tournaments[0],
    [tournaments, activeTournamentId]
  );

  const pendingDeleteTournament = useMemo(
    () =>
      pendingDeleteId
        ? tournaments.find((t) => t.id === pendingDeleteId) ?? null
        : null,
    [tournaments, pendingDeleteId]
  );

  // Persist local draft
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ tournaments, activeTournamentId })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [tournaments, activeTournamentId]);

  // Firebase Auth listener (with non-blocking fallback if Auth stalls offline/in restricted contexts)
  useEffect(() => {
    const fallbackTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 1500);
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      window.clearTimeout(fallbackTimer);
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => {
      window.clearTimeout(fallbackTimer);
      unsub();
    };
  }, []);

  // Cache verified organizer marker after initial online login so subsequent offline & online sessions work seamlessly
  useEffect(() => {
    if (offlineReviewMode) {
      setOfflineUnlocked(true);
      setHasEnteredWorkspace(true);
      return;
    }
    if (!authReady) return;
    if (user || gmailAccount || discordAccount) {
      try {
        localStorage.setItem(VERIFIED_ORGANIZER_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      setHasVerifiedBefore(true);
      if (!initialAuthResolvedRef.current) {
        initialAuthResolvedRef.current = true;
        setHasEnteredWorkspace(true);
      }
      return;
    }

    if (!initialAuthResolvedRef.current) {
      initialAuthResolvedRef.current = true;
    }
    if (!isOnline && (hasVerifiedBefore || initial.tournaments.length > 0)) {
      setOfflineUnlocked(true);
      setHasEnteredWorkspace(true);
    }
  }, [authReady, user, gmailAccount, discordAccount, isOnline, hasVerifiedBefore, offlineReviewMode, initial.tournaments.length]);

  // Ensure owner adminSecret exists locally for every tournament
  useEffect(() => {
    if (urlSession.mode !== 'admin') return;
    for (const t of tournaments) {
      getOrCreateAdminSecret(t.id);
    }
  }, [tournaments, urlSession.mode]);

  // Listen for hash/URL shared, operator, registration, or live viewer links dynamically
  useEffect(() => {
    const syncSharedFromUrl = () => {
      const parsed = parseUrlModeAndTourneyId();
      setUrlSession(parsed);
      setOverlayHudHiddenFromUrl(parseOverlayHudHiddenFromUrl());
      if (parsed.tourneyId) {
        const resolved = resolveInitialSharedPreview(parsed.tourneyId);
        if (resolved) {
          setSharedPreview(resolved);
        }
        setRemoteRegistrations(loadLocalRegistrations(parsed.tourneyId));
        if (parsed.mode === 'operator') {
          if (!parsed.operatorKey || parsed.operatorKey.length < 8) {
            setOperatorAuthState('revoked');
          } else {
            setOperatorAuthState(isFirebaseConfigured ? 'checking' : 'valid');
          }
        } else {
          setOperatorAuthState('valid');
        }
        setActiveTab('standings');
        setOfflineUnlocked(true);
        setHasEnteredWorkspace(true);
        return;
      }
      const shared = parseSharedTournamentFromUrl();
      if (!shared) return;
      setUrlSession({ tourneyId: null, mode: 'view', operatorKey: null });
      setSharedPreview(
        normalizeTournament({
          ...shared,
          id: `shared-preview-${Date.now()}`,
          ownerId: 'shared',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
      );
      setActiveTab('standings');
      setOfflineUnlocked(true);
      setHasEnteredWorkspace(true);
    };
    window.addEventListener('hashchange', syncSharedFromUrl);
    window.addEventListener('popstate', syncSharedFromUrl);
    return () => {
      window.removeEventListener('hashchange', syncSharedFromUrl);
      window.removeEventListener('popstate', syncSharedFromUrl);
    };
  }, []);

  // Real-time Firestore listener for ?tourney=<id> (viewer / operator / register modes)
  useEffect(() => {
    if (!liveShareIdFromUrl) return;
    const shareRef = doc(db, 'liveShares', liveShareIdFromUrl);
    const cached = loadCachedLiveShareSnapshot(liveShareIdFromUrl);
    if (cached) {
      setLiveShareMeta((prev) => ({
        ...prev,
        fromCache: true,
        updatedAt: cached.cachedAt,
        error: null,
      }));
    }

    const toIso = (val: unknown) =>
      val instanceof Timestamp
        ? val.toDate().toISOString()
        : typeof val === 'string'
          ? val
          : new Date().toISOString();

    const unsubShare = onSnapshot(
      shareRef,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (!snapshot.exists()) {
          if (!snapshot.metadata.fromCache) {
            overlaySourceFlagsRef.current.shareChecked = true;
            overlaySourceFlagsRef.current.shareExists = false;
            overlaySourceFlagsRef.current.shareIsLive = false;
            recomputeOverlayCloudStatus();
          }
          const localFallback =
            urlSession.mode === 'overlay'
              ? null
              : findLocalTournamentByShareOrId(liveShareIdFromUrl);
          if (localFallback) {
            const normalizedLocal = normalizeTournament({
              ...localFallback,
              id: `live-preview-${liveShareIdFromUrl}`,
              ownerId: localFallback.ownerId || 'shared',
            });
            setSharedPreview((prev) => prev ?? normalizedLocal);
            setLiveShareMeta((prev) => ({
              ...prev,
              existsInCloud: false,
              isPaused: false,
              error: null,
            }));
            return;
          }
          if (!snapshot.metadata.fromCache) {
            setLiveShareMeta((prev) => ({
              ...prev,
              existsInCloud: false,
              isPaused: true,
              error: sharedPreviewRef.current
                ? null
                : 'Live tournament not found or link ended.',
            }));
          }
          return;
        }

        const data = snapshot.data() as Record<string, unknown>;
        const isLiveFlag = data.isLive !== false;
        overlaySourceFlagsRef.current.shareChecked =
          !snapshot.metadata.fromCache || isLiveFlag;
        overlaySourceFlagsRef.current.shareExists = true;
        overlaySourceFlagsRef.current.shareIsLive = isLiveFlag;
        overlaySourceFlagsRef.current.shareError = null;
        recomputeOverlayCloudStatus();

        const updatedIso = toIso(data.updatedAt);
        const remoteOwnerId =
          typeof data.ownerId === 'string' && data.ownerId
            ? data.ownerId
            : 'shared';
        const remoteEpoch =
          typeof data.operatorKeyEpoch === 'number' &&
          Number.isFinite(data.operatorKeyEpoch)
            ? Math.round(data.operatorKeyEpoch)
            : 1;

        const normalized = normalizeTournament({
          ...(data as Partial<Tournament>),
          id: `live-preview-${liveShareIdFromUrl}`,
          shareId: liveShareIdFromUrl,
          ownerId: remoteOwnerId,
          operatorKeyEpoch: remoteEpoch,
          createdAt: toIso(data.createdAt),
          updatedAt: updatedIso,
        });

        setSharedPreview((prev) => {
          // Do not clobber unsaved Co-Admin local edits while a write batch is pending
          if (
            urlSession.mode === 'operator' &&
            operatorSyncTimerRef.current !== null &&
            prev
          ) {
            return {
              ...prev,
              operatorKeyEpoch: remoteEpoch,
              registrationOpen: normalized.registrationOpen,
              registrationEditsLocked: normalized.registrationEditsLocked,
              claimedSlots: normalized.claimedSlots,
            };
          }
          if (
            prev &&
            prev.id === normalized.id &&
            normalized.groups.some((g) => g.id === prev.activeGroupId)
          ) {
            return { ...normalized, activeGroupId: prev.activeGroupId };
          }
          return normalized;
        });

        cacheLiveShareSnapshot(liveShareIdFromUrl, normalized);
        setLiveShareMeta({
          fromCache: snapshot.metadata.fromCache || !isOnline,
          updatedAt: updatedIso,
          isPaused: !isLiveFlag,
          existsInCloud: true,
          error: null,
        });
      },
      (err) => {
        if (isFirestoreOfflineError(err) || !isOnline) {
          setLiveShareMeta((prev) => ({
            ...prev,
            fromCache: true,
            error: null,
          }));
          return;
        }
        // In overlay mode preserve the actual error without falsely marking as not_found
        if (urlSession.mode === 'overlay') {
          overlaySourceFlagsRef.current.shareChecked = true;
          overlaySourceFlagsRef.current.shareError =
            formatFirebaseErrorMessage(err);
          recomputeOverlayCloudStatus();
          return;
        }
        setLiveShareMeta((prev) => ({
          ...prev,
          error: 'Could not sync live tournament (stream may be paused).',
        }));
      }
    );

    // Overlay mode never displays registrations; avoid unnecessary failed queries on unauthenticated streaming browsers
    let unsubRegs: (() => void) | null = null;
    if (urlSession.mode !== 'overlay') {
      const regsCol = query(
        collection(db, 'liveShares', liveShareIdFromUrl, 'registrations'),
        where('shareId', '==', liveShareIdFromUrl),
        limit(100)
      );
      unsubRegs = onSnapshot(
        regsCol,
        (snap) => {
          const cloudRegs: SquadRegistrationRecord[] = snap.docs.map((d) => {
            const rd = d.data() as Record<string, unknown>;
            const loadouts = sanitizePlayerLoadoutsMap(rd.playerLoadouts);
            return {
              id: String(rd.id || d.id),
              shareId: String(rd.shareId || liveShareIdFromUrl),
              assignedSlot: Number(rd.assignedSlot || 1),
              name: String(rd.name || 'Registered Squad'),
              tag: String(rd.tag || 'SQD'),
              logoDataUrl:
                typeof rd.logoDataUrl === 'string' ? rd.logoDataUrl : undefined,
              players: Array.isArray(rd.players) ? rd.players.map(String) : [],
              ...(Object.keys(loadouts).length > 0
                ? { playerLoadouts: loadouts }
                : {}),
              deviceKey:
                typeof rd.deviceKey === 'string' ? rd.deviceKey : '',
              createdAt: toIso(rd.createdAt),
              ...(rd.updatedAt ? { updatedAt: toIso(rd.updatedAt) } : {}),
            };
          });
          const localRegs = loadLocalRegistrations(liveShareIdFromUrl);
          const byId = new Map<string, SquadRegistrationRecord>();
          for (const r of localRegs) byId.set(r.id, r);
          for (const r of cloudRegs) byId.set(r.id, r);
          setRemoteRegistrations(Array.from(byId.values()));
        },
        () => {
          setRemoteRegistrations(loadLocalRegistrations(liveShareIdFromUrl));
        }
      );
    }

    return () => {
      unsubShare();
      unsubRegs?.();
    };
  }, [liveShareIdFromUrl, isOnline, urlSession.mode, recomputeOverlayCloudStatus, overlayRetryNonce]);

  // Real-time Firestore listener for public /live_overlays/{id} (OBS / PRISM Live Studio)
  useEffect(() => {
    if (urlSession.mode !== 'overlay' || !liveShareIdFromUrl) return;
    let cancelled = false;
    overlaySourceFlagsRef.current = {
      overlayChecked: false,
      overlayExists: false,
      overlayIsLive: true,
      overlayError: null,
      shareChecked: false,
      shareExists: false,
      shareIsLive: true,
      shareError: null,
    };
    setOverlayCloudStatus('loading');
    setOverlayErrorDetail(null);
    setOverlayDocPreview(null);

    if (!isFirebaseConfigured) {
      const localMatch = findLocalTournamentByShareOrId(liveShareIdFromUrl);
      if (localMatch) {
        setOverlayDocPreview(
          normalizeTournament({
            ...localMatch,
            id: `overlay-preview-${liveShareIdFromUrl}`,
            ownerId: localMatch.ownerId || 'shared',
          })
        );
        setOverlayCloudStatus('live');
      } else {
        setOverlayCloudStatus('not_found');
      }
      return;
    }

    const applyRestProbe = async () => {
      const res = await fetchLiveOverlayDocFromServer(liveShareIdFromUrl);
      if (cancelled) return;
      if (res.status === 'found') {
        if (res.source === 'live_overlays') {
          overlaySourceFlagsRef.current.overlayChecked = true;
          overlaySourceFlagsRef.current.overlayExists = true;
          overlaySourceFlagsRef.current.overlayIsLive = res.isLive;
          overlaySourceFlagsRef.current.overlayError = null;
          if (res.isLive && res.tournament) {
            const normalizedOverlay = normalizeTournament({
              ...res.tournament,
              id: `overlay-preview-${liveShareIdFromUrl}`,
              shareId: liveShareIdFromUrl,
              updatedAt: res.updatedAtIso || new Date().toISOString(),
            });
            setOverlayDocPreview((prev) => prev ?? normalizedOverlay);
            cacheLiveShareSnapshot(liveShareIdFromUrl, normalizedOverlay);
          }
          if (res.isLive && res.overlayState) {
            const key = serializeOverlayStateKey(res.overlayState);
            lastRemoteOverlayKeyRef.current = key;
            lastPushedOverlayKeyRef.current = key;
            if (serializeOverlayStateKey(broadcastOverlayStateRef.current) !== key) {
              broadcastOverlayStateRef.current = res.overlayState;
              setBroadcastOverlayState(res.overlayState);
              saveAliveShape(res.overlayState.aliveShape);
            }
          }
        } else {
          overlaySourceFlagsRef.current.shareChecked = true;
          overlaySourceFlagsRef.current.shareExists = true;
          overlaySourceFlagsRef.current.shareIsLive = res.isLive;
          overlaySourceFlagsRef.current.shareError = null;
          if (res.isLive && res.tournament) {
            const normalized = normalizeTournament({
              ...res.tournament,
              id: `live-preview-${liveShareIdFromUrl}`,
              shareId: liveShareIdFromUrl,
              updatedAt: res.updatedAtIso || new Date().toISOString(),
            });
            setSharedPreview((prev) => prev ?? normalized);
            cacheLiveShareSnapshot(liveShareIdFromUrl, normalized);
          }
        }
        recomputeOverlayCloudStatus();
        return;
      }
      if (res.status === 'not_found') {
        overlaySourceFlagsRef.current.overlayChecked = true;
        overlaySourceFlagsRef.current.overlayExists = false;
        overlaySourceFlagsRef.current.overlayError = null;
        overlaySourceFlagsRef.current.shareChecked = true;
        overlaySourceFlagsRef.current.shareExists = false;
        overlaySourceFlagsRef.current.shareError = null;
        recomputeOverlayCloudStatus();
        return;
      }
      if (
        !overlaySourceFlagsRef.current.overlayExists &&
        !overlaySourceFlagsRef.current.shareExists
      ) {
        overlaySourceFlagsRef.current.overlayChecked = true;
        overlaySourceFlagsRef.current.overlayError = res.errorMessage;
        overlaySourceFlagsRef.current.shareChecked = true;
        overlaySourceFlagsRef.current.shareError = res.errorMessage;
        recomputeOverlayCloudStatus();
      }
    };

    // Run a direct HTTPS REST probe right away so PRISM Live WebViews don't hang waiting on WebChannel
    void applyRestProbe();

    const unsubOverlayDoc = subscribeLiveOverlayDoc(
      liveShareIdFromUrl,
      (snap) => {
        if (cancelled) return;
        if (!snap.exists) {
          if (!snap.fromCache) {
            overlaySourceFlagsRef.current.overlayChecked = true;
            overlaySourceFlagsRef.current.overlayExists = false;
            overlaySourceFlagsRef.current.overlayIsLive = false;
            overlaySourceFlagsRef.current.overlayError = null;
            recomputeOverlayCloudStatus();
          }
          return;
        }

        overlaySourceFlagsRef.current.overlayChecked = !snap.fromCache;
        overlaySourceFlagsRef.current.overlayExists = true;
        overlaySourceFlagsRef.current.overlayIsLive = snap.isLive;
        overlaySourceFlagsRef.current.overlayError = null;
        recomputeOverlayCloudStatus();

        if (!snap.isLive) {
          setOverlayDocPreview(null);
          return;
        }

        if (snap.tournament) {
          const normalizedOverlay = normalizeTournament({
            ...snap.tournament,
            id: `overlay-preview-${liveShareIdFromUrl}`,
            shareId: liveShareIdFromUrl,
            updatedAt: snap.updatedAtIso || new Date().toISOString(),
          });
          setOverlayDocPreview(normalizedOverlay);
          cacheLiveShareSnapshot(liveShareIdFromUrl, normalizedOverlay);
        }

        if (snap.overlayState) {
          const key = serializeOverlayStateKey(snap.overlayState);
          lastRemoteOverlayKeyRef.current = key;
          lastPushedOverlayKeyRef.current = key;
          const nextOverlay = snap.overlayState;
          if (serializeOverlayStateKey(broadcastOverlayStateRef.current) !== key) {
            broadcastOverlayStateRef.current = nextOverlay;
            setBroadcastOverlayState(nextOverlay);
            saveAliveShape(nextOverlay.aliveShape);
          }
        }
      },
      (err) => {
        if (cancelled || !isOnline) {
          return;
        }
        overlaySourceFlagsRef.current.overlayChecked = true;
        overlaySourceFlagsRef.current.overlayError =
          formatFirebaseErrorMessage(err);
        recomputeOverlayCloudStatus();
      }
    );

    return () => {
      cancelled = true;
      unsubOverlayDoc();
    };
  }, [urlSession.mode, liveShareIdFromUrl, isOnline, recomputeOverlayCloudStatus, overlayRetryNonce]);

  // Verify Co-Admin operatorGrant in real time (handles Owner revoke immediately)
  useEffect(() => {
    if (urlSession.mode !== 'operator') {
      setOperatorAuthState('valid');
      return;
    }
    const tourneyId = urlSession.tourneyId;
    const key = urlSession.operatorKey;
    if (!tourneyId || !key || key.length < 8) {
      setOperatorAuthState('revoked');
      return;
    }
    if (!isFirebaseConfigured) {
      const localMatch = findLocalTournamentByShareOrId(tourneyId);
      if (localMatch && localMatch.operatorKey && localMatch.operatorKey !== key) {
        setOperatorAuthState('revoked');
      } else {
        setOperatorAuthState('valid');
      }
      return;
    }

    if (!liveShareMeta.existsInCloud) {
      const localMatch = findLocalTournamentByShareOrId(tourneyId);
      if (localMatch && localMatch.operatorKey && localMatch.operatorKey !== key) {
        setOperatorAuthState('revoked');
        return;
      }
      if (!isOnline || sharedPreviewRef.current) {
        setOperatorAuthState('valid');
      }
    }

    const expectedEpoch = sharedPreview?.operatorKeyEpoch;
    const grantRef = doc(db, 'liveShares', tourneyId, 'operatorGrants', key);
    let cancelled = false;

    void verifyOperatorGrantInCloud(tourneyId, key, expectedEpoch).then(
      (res) => {
        if (cancelled) return;
        if (res.offline || !liveShareMeta.existsInCloud) {
          if (liveShareMeta.existsInCloud && !res.valid) {
            setOperatorAuthState('revoked');
          } else {
            setOperatorAuthState('valid');
          }
        } else {
          setOperatorAuthState(res.valid ? 'valid' : 'revoked');
        }
      }
    );

    const unsubGrant = onSnapshot(
      grantRef,
      (snap) => {
        if (!liveShareMeta.existsInCloud) return;
        if (!snap.exists()) {
          setOperatorAuthState('revoked');
          return;
        }
        const data = snap.data() as {
          active?: boolean;
          epoch?: number;
          shareId?: string;
        };
        const matchesEpoch =
          expectedEpoch === undefined || data.epoch === expectedEpoch;
        setOperatorAuthState(
          data.active === true && data.shareId === tourneyId && matchesEpoch
            ? 'valid'
            : 'revoked'
        );
      },
      () => {
        if (liveShareMeta.existsInCloud && isOnline) {
          setOperatorAuthState('revoked');
        }
      }
    );

    return () => {
      cancelled = true;
      unsubGrant();
    };
  }, [
    urlSession.mode,
    urlSession.tourneyId,
    urlSession.operatorKey,
    liveShareMeta.existsInCloud,
    sharedPreview?.operatorKeyEpoch,
    isOnline,
  ]);

  const ensureUserProfileDoc = useCallback(
    async (targetUser: User): Promise<boolean> => {
      const uid = targetUser.uid;
      if (userProfilePromiseRef.current[uid]) {
        return userProfilePromiseRef.current[uid];
      }

      const promise = (async () => {
        const userPath = `users/${uid}`;
        const userRef = doc(db, 'users', uid);
        const isPhoneOnly = Boolean(targetUser.phoneNumber && !targetUser.email);
        const baseProfile = {
          uid,
          displayName: clampUtf8Bytes(
            targetUser.displayName || targetUser.phoneNumber || 'Organizer',
            120
          ) || 'Organizer',
          email: clampUtf8Bytes(targetUser.email || '', 200),
          phoneNumber: clampUtf8Bytes(targetUser.phoneNumber || '', 32),
          authProvider: isPhoneOnly ? 'phone' : 'google',
          photoURL: clampUtf8Bytes(targetUser.photoURL || '', 500),
          updatedAt: serverTimestamp(),
        };

        try {
          let hasUserDoc = false;
          let existingUserData: Record<string, unknown> | undefined;
          let isServerReachable = true;
          try {
            const serverUser = await getDocFromServer(userRef);
            hasUserDoc = serverUser.exists();
            existingUserData = serverUser.data() as
              | Record<string, unknown>
              | undefined;
          } catch (readError) {
            if (!isFirestoreOfflineError(readError)) {
              try {
                const snap = await getDoc(userRef);
                hasUserDoc = snap.exists();
                existingUserData = snap.data() as
                  | Record<string, unknown>
                  | undefined;
              } catch (innerError) {
                if (!isFirestoreOfflineError(innerError)) {
                  throw innerError;
                }
                isServerReachable = false;
              }
            } else {
              isServerReachable = false;
            }
          }

          if (!isServerReachable) {
            delete userProfilePromiseRef.current[uid];
            const cachedUser = await getDocFromCache(userRef).catch(() => null);
            const deviceOffline =
              typeof navigator !== 'undefined' && navigator.onLine === false;
            if (!cachedUser?.exists() || !deviceOffline) {
              void setDoc(userRef, {
                ...baseProfile,
                createdAt: serverTimestamp(),
              }).catch(() => undefined);
              return false;
            }
            return true;
          }

          if (hasUserDoc) {
            const allowedUserKeys = new Set([
              'uid',
              'displayName',
              'email',
              'phoneNumber',
              'photoURL',
              'authProvider',
              'createdAt',
              'updatedAt',
            ]);
            const hasLegacyUserSchema =
              !existingUserData ||
              !(existingUserData.createdAt instanceof Timestamp) ||
              existingUserData.uid !== uid ||
              Object.keys(existingUserData).some((k) => !allowedUserKeys.has(k));

            const { uid: _uid, ...updatableProfile } = baseProfile;
            if (hasLegacyUserSchema) {
              await deleteDoc(userRef);
              await setDoc(userRef, {
                ...baseProfile,
                createdAt: serverTimestamp(),
              });
            } else {
              await updateDoc(userRef, updatableProfile);
            }
          } else {
            try {
              await setDoc(userRef, {
                ...baseProfile,
                createdAt: serverTimestamp(),
              });
            } catch (createErr) {
              const code =
                typeof createErr === 'object' &&
                createErr !== null &&
                'code' in createErr
                  ? String((createErr as { code?: unknown }).code || '')
                  : '';
              if (code.includes('permission-denied')) {
                const recheck = await getDocFromServer(userRef).catch(() => null);
                if (recheck?.exists()) {
                  const { uid: _uid, ...updatableProfile } = baseProfile;
                  await updateDoc(userRef, updatableProfile);
                  return true;
                }
              }
              throw createErr;
            }
          }
          return true;
        } catch (error) {
          delete userProfilePromiseRef.current[uid];
          if (isFirestoreOfflineError(error)) {
            setCloudNotice(
              'Offline mode — showing locally cached tournaments until connection resumes.'
            );
            return false;
          }
          handleFirestoreError(error, OperationType.WRITE, userPath);
        }
      })();

      userProfilePromiseRef.current[uid] = promise;
      return promise;
    },
    []
  );

  const persistLiveShareToCloud = useCallback(
    async (
      uid: string,
      tournament: Tournament,
      shareId: string,
      isLive = true
    ) => {
      const currentUser = auth.currentUser;
      if (!currentUser || currentUser.uid !== uid) return;
      const safeShareId = shareId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
      const livePath = `liveShares/${safeShareId}`;
      try {
        const profileReady = await ensureUserProfileDoc(currentUser);
        if (!profileReady || auth.currentUser?.uid !== uid) return;
        const payload = sanitizeLiveSharePayload(
          tournament,
          uid,
          safeShareId,
          isLive
        );
        const {
          shareId: _sId,
          ownerId: _oId,
          tournamentId: _tId,
          ...updatable
        } = payload;
        const liveRef = doc(db, 'liveShares', safeShareId);

        const tryUpdate = async () => {
          try {
            await updateDoc(liveRef, {
              ...updatable,
              updatedAt: serverTimestamp(),
            });
            knownLiveCloudIdsRef.current.add(safeShareId);
          } catch (updErr) {
            const code =
              typeof updErr === 'object' &&
              updErr !== null &&
              'code' in updErr
                ? String((updErr as { code?: unknown }).code || '')
                : '';
            if (code.includes('not-found')) {
              await setDoc(liveRef, {
                ...payload,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              knownLiveCloudIdsRef.current.add(safeShareId);
              return;
            }
            throw updErr;
          }
        };

        if (knownLiveCloudIdsRef.current.has(safeShareId)) {
          await tryUpdate();
        } else {
          let existsInStore = false;
          try {
            const snap = await getDocFromServer(liveRef);
            existsInStore = snap.exists();
          } catch (readErr) {
            if (!isFirestoreOfflineError(readErr)) {
              const snap = await getDoc(liveRef).catch(() => null);
              existsInStore = Boolean(snap?.exists());
            } else {
              const cached = await getDocFromCache(liveRef).catch(() => null);
              existsInStore = Boolean(cached?.exists());
            }
          }
          if (existsInStore) {
            knownLiveCloudIdsRef.current.add(safeShareId);
            await tryUpdate();
          } else {
            try {
              await setDoc(liveRef, {
                ...payload,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              knownLiveCloudIdsRef.current.add(safeShareId);
            } catch (createErr) {
              const code =
                typeof createErr === 'object' &&
                createErr !== null &&
                'code' in createErr
                  ? String((createErr as { code?: unknown }).code || '')
                  : '';
              if (
                code.includes('already-exists') ||
                code.includes('permission-denied')
              ) {
                const recheck = await getDocFromServer(liveRef).catch(
                  () => null
                );
                if (recheck?.exists()) {
                  knownLiveCloudIdsRef.current.add(safeShareId);
                  await tryUpdate();
                } else {
                  throw createErr;
                }
              } else {
                throw createErr;
              }
            }
          }
        }

        if (tournament.operatorKey) {
          await syncOperatorGrantToCloud(
            safeShareId,
            uid,
            tournament.operatorKey,
            tournament.operatorKeyEpoch ?? 1
          ).catch(() => undefined);
        }
      } catch (err) {
        if (isFirestoreOfflineError(err)) {
          return;
        }
        handleFirestoreError(err, OperationType.WRITE, livePath);
      }
    },
    [ensureUserProfileDoc]
  );

  const persistTournamentToCloud = useCallback(
    async (
      storageUserId: string,
      tournament: Tournament,
      allowParentRetry = true
    ) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !storageUserId) {
        return;
      }

      const safeStorageUserId = storageUserId
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 128);
      if (!safeStorageUserId) return;

      const safeId = tournament.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
      const path = `users/${safeStorageUserId}/tournaments/${safeId}`;
      try {
        const profileReady = await ensureUserProfileDoc(currentUser);
        if (!profileReady || auth.currentUser?.uid !== currentUser.uid) return;

        if (safeStorageUserId !== currentUser.uid) {
          await claimDiscordSyncLink({
            discordId: safeStorageUserId,
            username:
              discordAccount?.username ||
              currentUser.displayName ||
              'Organizer',
            isGuest: false,
          });
        }

        const sanitized = sanitizeTournamentPayload(tournament, currentUser.uid);
        const {
          id: _immutableId,
          ownerId: _immutableOwnerId,
          ...updatableFields
        } = sanitized;
        const ref = doc(
          db,
          'users',
          safeStorageUserId,
          'tournaments',
          String(sanitized.id)
        );

        const writeUpdateReplacingFields = async () => {
          try {
            await updateDoc(ref, {
              ...updatableFields,
              updatedAt: serverTimestamp(),
            });
            knownCloudIdsRef.current.add(String(sanitized.id));
          } catch (updateErr) {
            const errCode =
              typeof updateErr === 'object' &&
              updateErr !== null &&
              'code' in updateErr
                ? String((updateErr as { code?: unknown }).code || '')
                : '';
            if (errCode.includes('not-found')) {
              await setDoc(ref, {
                ...sanitized,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              knownCloudIdsRef.current.add(String(sanitized.id));
              return;
            }
            if (errCode.includes('permission-denied')) {
              const serverSnap = await getDocFromServer(ref).catch(() => null);
              if (serverSnap?.exists()) {
                const serverData = serverSnap.data() as
                  | Record<string, unknown>
                  | undefined;
                const allowedTournamentKeys = new Set([
                  'id',
                  'ownerId',
                  'shareId',
                  'operatorKey',
                  'operatorKeyEpoch',
                  'name',
                  'stage',
                  'format',
                  'activeGroupId',
                  'groups',
                  'teams',
                  'matches',
                  'bracket',
                  'rules',
                  'poster',
                  'posterOverrides',
                  'registrationOpen',
                  'registrationEditsLocked',
                  'maxSlots',
                  'claimedSlots',
                  'createdAt',
                  'updatedAt',
                ]);
                const requiredTournamentKeys = [
                  'id',
                  'ownerId',
                  'name',
                  'stage',
                  'format',
                  'activeGroupId',
                  'groups',
                  'teams',
                  'matches',
                  'bracket',
                  'rules',
                  'poster',
                  'posterOverrides',
                  'createdAt',
                  'updatedAt',
                ];
                const hasLegacyTournamentSchema =
                  !serverData ||
                  !(serverData.createdAt instanceof Timestamp) ||
                  serverData.ownerId !== currentUser.uid ||
                  serverData.id !== String(sanitized.id) ||
                  requiredTournamentKeys.some((k) => !(k in serverData)) ||
                  Object.keys(serverData).some(
                    (k) => !allowedTournamentKeys.has(k)
                  );
                if (hasLegacyTournamentSchema) {
                  await deleteDoc(ref);
                  await setDoc(ref, {
                    ...sanitized,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                  knownCloudIdsRef.current.add(String(sanitized.id));
                  return;
                }
              }
            }
            throw updateErr;
          }
        };

        const isExisting = knownCloudIdsRef.current.has(String(sanitized.id));
        if (isExisting) {
          await writeUpdateReplacingFields();
        } else {
          let existsInStore = false;
          try {
            const snap = await getDocFromServer(ref);
            existsInStore = snap.exists();
          } catch (readError) {
            if (!isFirestoreOfflineError(readError)) {
              try {
                const snap = await getDoc(ref);
                existsInStore = snap.exists();
              } catch (innerReadError) {
                if (!isFirestoreOfflineError(innerReadError)) {
                  throw innerReadError;
                }
                const cachedSnap = await getDocFromCache(ref).catch(() => null);
                existsInStore = Boolean(cachedSnap?.exists());
              }
            } else {
              const cachedSnap = await getDocFromCache(ref).catch(() => null);
              existsInStore = Boolean(cachedSnap?.exists());
            }
          }

          if (existsInStore) {
            knownCloudIdsRef.current.add(String(sanitized.id));
            await writeUpdateReplacingFields();
          } else {
            try {
              await setDoc(ref, {
                ...sanitized,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              knownCloudIdsRef.current.add(String(sanitized.id));
            } catch (createErr) {
              const errCode =
                typeof createErr === 'object' &&
                createErr !== null &&
                'code' in createErr
                  ? String((createErr as { code?: unknown }).code || '')
                  : '';
              if (errCode.includes('permission-denied')) {
                const serverSnap = await getDocFromServer(ref).catch(
                  () => null
                );
                if (serverSnap?.exists()) {
                  knownCloudIdsRef.current.add(String(sanitized.id));
                  await writeUpdateReplacingFields();
                  setCloudNotice(null);
                  return;
                }
              }
              throw createErr;
            }
          }
        }
        const activeShareId =
          liveShareMapRef.current[tournament.id] ??
          liveShareMapRef.current[safeId] ??
          tournament.shareId ??
          getTournamentShareId(currentUser.uid, safeId);
        const isBroadcastLive =
          liveBroadcastEnabledMapRef.current[tournament.id] !== false &&
          liveBroadcastEnabledMapRef.current[activeShareId] !== false;
        if (activeShareId) {
          const liveResults = await Promise.allSettled([
            pushLiveOverlayDoc({
              overlayId: activeShareId,
              ownerId: currentUser.uid,
              tournament: { ...tournament, shareId: activeShareId },
              standings: calculateStandings(tournament),
              overlayState: broadcastOverlayStateRef.current,
              isLive: isBroadcastLive,
            }),
            persistLiveShareToCloud(
              currentUser.uid,
              { ...tournament, shareId: activeShareId },
              activeShareId,
              isBroadcastLive
            ),
          ]);
          const overlayRes = liveResults[0];
          if (overlayRes.status === 'fulfilled') {
            setOverlayPublishStatus({
              state: isBroadcastLive ? 'live' : 'ended',
              message: null,
              lastSyncedAt: overlayRes.value.syncedAt,
              shareId: activeShareId,
            });
          } else {
            console.error('live_overlays sync failed:', overlayRes.reason);
            setOverlayPublishStatus({
              state: 'error',
              message: formatFirebaseErrorMessage(overlayRes.reason),
              lastSyncedAt: null,
              shareId: activeShareId,
            });
          }
        }
        setCloudNotice(null);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes('1MB cloud sync limit')
        ) {
          setCloudNotice(error.message);
          return;
        }
        if (isFirestoreOfflineError(error)) {
          setCloudNotice(
            'Offline mode — changes are cached locally and will sync when back online.'
          );
          return;
        }
        const errCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code || '')
            : '';
        if (allowParentRetry && errCode.includes('permission-denied')) {
          delete userProfilePromiseRef.current[currentUser.uid];
          knownCloudIdsRef.current.delete(safeId);
          const refreshed = await ensureUserProfileDoc(currentUser);
          if (refreshed) {
            await persistTournamentToCloud(safeStorageUserId, tournament, false);
            return;
          }
        }
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [discordAccount?.username, ensureUserProfileDoc, persistLiveShareToCloud]
  );

  // Sync user profile and subscribe to tournaments under users/{user.id}/tournaments
  useEffect(() => {
    if (!authReady || !user || !cloudStorageUserId) {
      knownCloudIdsRef.current.clear();
      knownLiveCloudIdsRef.current.clear();
      seededUidRef.current = null;
      userProfilePromiseRef.current = {};
      for (const timerId of Object.values(syncTimersRef.current)) {
        window.clearTimeout(timerId);
      }
      syncTimersRef.current = {};
      return;
    }

    knownCloudIdsRef.current.clear();
    let unsubTournaments: (() => void) | undefined;
    let cancelled = false;

    const setupCloud = async () => {
      await ensureUserProfileDoc(user);
      if (discordAccount && !discordAccount.isGuest && cloudStorageUserId !== user.uid) {
        await claimDiscordSyncLink({
          discordId: cloudStorageUserId,
          username: discordAccount.username,
          isGuest: false,
        }).catch(() => undefined);
      }

      if (cancelled) return;

      // Hydrate active live share mappings for this organizer
      try {
        const liveQ = query(
          collection(db, 'liveShares'),
          where('ownerId', '==', user.uid),
          limit(50)
        );
        const liveSnap = await getDocs(liveQ);
        if (!cancelled && !liveSnap.empty) {
          const restored: Record<string, string> = { ...liveShareMapRef.current };
          for (const d of liveSnap.docs) {
            const ld = d.data() as { tournamentId?: string; isLive?: boolean };
            if (ld.isLive !== false && typeof ld.tournamentId === 'string') {
              restored[ld.tournamentId] = d.id;
              knownLiveCloudIdsRef.current.add(d.id);
            }
          }
          setLiveShareMap(restored);
          saveLiveShareMap(restored);
        }
      } catch {
        // Ignore transient offline errors when restoring live share map
      }

      if (cancelled) return;

      const colPath = `users/${cloudStorageUserId}/tournaments`;
      const q = query(
        collection(db, 'users', cloudStorageUserId, 'tournaments'),
        where('ownerId', '==', user.uid),
        limit(100)
      );

      unsubTournaments = onSnapshot(
        q,
        async (snapshot) => {
          const cloudList: Tournament[] = snapshot.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            const toIso = (val: unknown) =>
              val instanceof Timestamp
                ? val.toDate().toISOString()
                : typeof val === 'string'
                  ? val
                  : new Date().toISOString();
            knownCloudIdsRef.current.add(d.id);
            const hasPendingLocalSync = Boolean(syncTimersRef.current[d.id]);
            const localExisting = tournamentsRef.current.find(
              (t) => t.id === d.id
            );
            const incomingNormalized = normalizeTournament({
              ...(data as Partial<Tournament>),
              id: d.id,
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            });
            if (hasPendingLocalSync && localExisting) {
              return localExisting;
            }
            return incomingNormalized;
          });

          if (cloudList.length === 0) {
            if (snapshot.metadata.fromCache) {
              return;
            }
            let userEmptied = false;
            try {
              userEmptied = localStorage.getItem(EMPTIED_FLAG_KEY) === '1';
            } catch {
              userEmptied = false;
            }
            if (!userEmptied && seededUidRef.current !== cloudStorageUserId) {
              seededUidRef.current = cloudStorageUserId;
              const localToSync =
                tournamentsRef.current.length > 0
                  ? tournamentsRef.current
                  : [createSampleTournament(user.uid)];
              for (const localItem of localToSync) {
                await persistTournamentToCloud(cloudStorageUserId, {
                  ...localItem,
                  ownerId: user.uid,
                });
              }
              return;
            }
            seededUidRef.current = cloudStorageUserId;
            setTournaments([]);
            setActiveTournamentId('');
            return;
          }

          clearEmptiedFlag();
          cloudList.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          setTournaments(cloudList);
          setActiveTournamentId((prevId) =>
            cloudList.some((c) => c.id === prevId) ? prevId : cloudList[0].id
          );
        },
        (error) => {
          if (isFirestoreOfflineError(error)) {
            setCloudNotice(
              'Offline mode — showing locally cached tournaments until connection resumes.'
            );
            return;
          }
          handleFirestoreError(error, OperationType.LIST, colPath);
        }
      );
    };

    void setupCloud();

    return () => {
      cancelled = true;
      unsubTournaments?.();
    };
  }, [
    authReady,
    user,
    cloudStorageUserId,
    discordAccount,
    ensureUserProfileDoc,
    persistTournamentToCloud,
  ]);

  // Automatically flush active tournament & live share updates when transitioning back online
  const prevOnlineRef = useRef(isOnline);
  useEffect(() => {
    const wasOffline = !prevOnlineRef.current;
    prevOnlineRef.current = isOnline;
    if (wasOffline && isOnline && user && cloudStorageUserId && activeTournament) {
      void persistTournamentToCloud(cloudStorageUserId, activeTournament);
    }
  }, [isOnline, user, cloudStorageUserId, activeTournament, persistTournamentToCloud]);

  const scheduleCloudSync = useCallback(
    (tournament: Tournament) => {
      const key = tournament.id;
      if (syncTimersRef.current[key]) {
        window.clearTimeout(syncTimersRef.current[key]);
      }
      if (user && cloudStorageUserId) {
        const targetUid = cloudStorageUserId;
        syncTimersRef.current[key] = window.setTimeout(() => {
          delete syncTimersRef.current[key];
          void persistTournamentToCloud(targetUid, tournament);
        }, 700);
      }
    },
    [user, cloudStorageUserId, persistTournamentToCloud]
  );

  const activeSafeId = activeTournament
    ? activeTournament.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128)
    : '';
  const activeLiveShareId = activeTournament
    ? liveShareMap[activeTournament.id] ??
      liveShareMap[activeSafeId] ??
      activeTournament.shareId
    : undefined;
  const resolvedOwnerShareId = activeTournament
    ? activeLiveShareId || getTournamentShareId(activeOwnerId, activeSafeId)
    : '';

  const mergedSharedTournament = useMemo(() => {
    if (!sharedPreview) return null;
    if (remoteRegistrations.length === 0) return sharedPreview;
    const mergedTeams = buildTeamsWithRegistrations(
      sharedPreview.teams,
      remoteRegistrations,
      {},
      sharedPreview.maxSlots
    );
    const mergedClaimed = Array.from(
      new Set([
        ...(sharedPreview.claimedSlots ?? []),
        ...remoteRegistrations.map((r) => r.assignedSlot),
      ])
    ).sort((a, b) => a - b);
    return {
      ...sharedPreview,
      teams: mergedTeams,
      claimedSlots: mergedClaimed,
    };
  }, [sharedPreview, remoteRegistrations]);

  const effectiveRoleMode: ShareLinkMode = useMemo(() => {
    if (urlSession.mode === 'operator') {
      return operatorAuthState === 'valid' ? 'operator' : 'view';
    }
    return urlSession.mode;
  }, [urlSession.mode, operatorAuthState]);

  const isOwnerMode = effectiveRoleMode === 'admin';
  const isCoAdminActive = effectiveRoleMode === 'operator';
  const isViewOnly =
    effectiveRoleMode === 'view' || effectiveRoleMode === 'overlay';

  const displayedTournament =
    urlSession.mode !== 'admin'
      ? mergedSharedTournament
      : sharedPreview ?? activeTournament;
  const isSharedMode = urlSession.mode !== 'admin' || Boolean(sharedPreview);

  const overlayShareId =
    urlSession.mode === 'overlay' || urlSession.mode === 'operator' || urlSession.mode === 'view'
      ? urlSession.tourneyId || ''
      : activeLiveShareId || resolvedOwnerShareId || '';

  const overlayStorageKey =
    displayedTournament?.id || overlayShareId || 'default';

  // Ensure html/body/#root stay strictly transparent for OBS/Prism ?mode=overlay
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (urlSession.mode === 'overlay') {
      document.documentElement.classList.add('tc-overlay-transparent');
      return () => {
        document.documentElement.classList.remove('tc-overlay-transparent');
      };
    }
    document.documentElement.classList.remove('tc-overlay-transparent');
  }, [urlSession.mode]);

  // Hydrate overlay preferences locally when tournament changes
  useEffect(() => {
    const loaded = loadLocalBroadcastOverlayState(
      overlayStorageKey,
      loadSavedAliveShape()
    );
    setBroadcastOverlayState(loaded);
  }, [overlayStorageKey]);

  // Subscribe to real-time Firebase overlay state (OBS viewer or active overlay modal)
  useEffect(() => {
    const shouldListen =
      Boolean(overlayShareId) &&
      isFirebaseConfigured &&
      (urlSession.mode === 'overlay' ||
        urlSession.mode === 'view' ||
        urlSession.mode === 'operator' ||
        liveOverlayOpen);
    if (!shouldListen) return;

    const unsub = subscribeBroadcastOverlayState(
      overlayShareId,
      (remoteState) => {
        const key = serializeOverlayStateKey(remoteState);
        lastRemoteOverlayKeyRef.current = key;
        lastPushedOverlayKeyRef.current = key;
        setBroadcastOverlayState((prev) => {
          const prevKey = serializeOverlayStateKey(prev);
          if (prevKey === key) return prev;
          saveAliveShape(remoteState.aliveShape);
          saveLocalBroadcastOverlayState(overlayStorageKey, remoteState);
          return remoteState;
        });
      }
    );
    return () => unsub();
  }, [overlayShareId, overlayStorageKey, urlSession.mode, liveOverlayOpen]);

  const overlayDisplayedTournament =
    urlSession.mode === 'overlay'
      ? overlayDocPreview ?? mergedSharedTournament
      : displayedTournament;

  const isActiveBroadcastLive = useMemo(() => {
    if (!activeTournament) return true;
    if (liveBroadcastEnabledMap[activeTournament.id] === false) return false;
    if (resolvedOwnerShareId && liveBroadcastEnabledMap[resolvedOwnerShareId] === false) {
      return false;
    }
    return true;
  }, [activeTournament, resolvedOwnerShareId, liveBroadcastEnabledMap]);

  const scheduleOverlayCloudPush = useCallback(
    (nextState: BroadcastOverlayState) => {
      if (!isFirebaseConfigured || !overlayShareId || !isOnline) return;
      const canWriteOwner = isOwnerMode && Boolean(user) && Boolean(resolvedOwnerShareId);
      const canWriteOperator =
        isCoAdminActive &&
        Boolean(urlSession.operatorKey) &&
        operatorAuthState === 'valid';
      if (!canWriteOwner && !canWriteOperator) return;

      const key = serializeOverlayStateKey(nextState);
      if (key === lastPushedOverlayKeyRef.current) return;

      if (broadcastOverlayPushTimerRef.current !== null) {
        window.clearTimeout(broadcastOverlayPushTimerRef.current);
      }
      broadcastOverlayPushTimerRef.current = window.setTimeout(() => {
        broadcastOverlayPushTimerRef.current = null;
        if (key === lastPushedOverlayKeyRef.current) return;
        lastPushedOverlayKeyRef.current = key;
        if (activeLiveShareId) {
          void pushBroadcastOverlayState({
            shareId: overlayShareId,
            state: nextState,
            operatorKey: canWriteOperator ? urlSession.operatorKey : null,
          }).catch(() => {
            lastPushedOverlayKeyRef.current = '';
          });
        }
        if (canWriteOwner && user && activeTournament && resolvedOwnerShareId) {
          const liveFlag =
            liveBroadcastEnabledMapRef.current[activeTournament.id] !== false &&
            liveBroadcastEnabledMapRef.current[resolvedOwnerShareId] !== false;
          void ensureUserProfileDoc(user)
            .then((ok) => {
              if (!ok) {
                lastPushedOverlayKeyRef.current = '';
                return;
              }
              return pushLiveOverlayDoc({
                overlayId: resolvedOwnerShareId,
                ownerId: user.uid,
                tournament: activeTournament,
                standings: calculateStandings(activeTournament),
                overlayState: nextState,
                isLive: liveFlag,
              }).then((res) => {
                setOverlayPublishStatus({
                  state: liveFlag ? 'live' : 'ended',
                  message: null,
                  lastSyncedAt: res.syncedAt,
                  shareId: resolvedOwnerShareId,
                });
              });
            })
            .catch((err) => {
              console.error('Overlay state push failed:', err);
              lastPushedOverlayKeyRef.current = '';
              setOverlayPublishStatus({
                state: 'error',
                message: formatFirebaseErrorMessage(err),
                lastSyncedAt: null,
                shareId: resolvedOwnerShareId,
              });
            });
        }
      }, 320);
    },
    [
      overlayShareId,
      resolvedOwnerShareId,
      isOnline,
      isOwnerMode,
      isCoAdminActive,
      user,
      activeLiveShareId,
      activeTournament,
      urlSession.operatorKey,
      operatorAuthState,
      ensureUserProfileDoc,
    ]
  );

  // Track sign-in requirement for publishing live overlays in non-Firebase modes (Gmail-link / Discord-only / guest)
  useEffect(() => {
    if (!isOwnerMode || !activeTournament) return;
    if (!isFirebaseConfigured) {
      setOverlayPublishStatus({
        state: 'error',
        message: 'Firebase is not configured in this build.',
        lastSyncedAt: null,
        shareId: resolvedOwnerShareId,
      });
      return;
    }
    if (!user) {
      setOverlayPublishStatus({
        state: 'signin_required',
        message:
          'Sign in with Google (Firebase Auth) to publish live overlays for PRISM Live / OBS.',
        lastSyncedAt: null,
        shareId: resolvedOwnerShareId,
      });
      return;
    }
    setOverlayPublishStatus((prev) =>
      prev.state === 'signin_required' || prev.shareId !== resolvedOwnerShareId
        ? {
            state: 'idle',
            message: null,
            lastSyncedAt: null,
            shareId: resolvedOwnerShareId,
          }
        : prev
    );
  }, [isOwnerMode, activeTournament, user, resolvedOwnerShareId]);

  // Continuously sync the active tournament's live_overlays/{id} doc
  // whenever owner data, scores, kills, placement points, or alive statuses change
  useEffect(() => {
    if (
      !isOwnerMode ||
      !isFirebaseConfigured ||
      !user ||
      !isOnline ||
      !activeTournament ||
      !resolvedOwnerShareId
    ) {
      return;
    }

    const overlayStateSnapshot = broadcastOverlayStateRef.current;
    const liveStandings = calculateStandings(activeTournament);
    const sig = JSON.stringify({
      id: resolvedOwnerShareId,
      live: isActiveBroadcastLive,
      u: activeTournament.updatedAt,
      n: activeTournament.name,
      st: activeTournament.stage,
      r: liveStandings.map((s) => [
        s.team.id,
        s.totalPts,
        s.totalKills,
        s.placementPts,
        s.booyahs,
      ]),
      ov: serializeOverlayStateKey(overlayStateSnapshot),
    });
    if (sig === lastPushedLiveOverlaySigRef.current) return;

    if (liveOverlayDocPushTimerRef.current !== null) {
      window.clearTimeout(liveOverlayDocPushTimerRef.current);
    }
    liveOverlayDocPushTimerRef.current = window.setTimeout(() => {
      liveOverlayDocPushTimerRef.current = null;
      if (sig === lastPushedLiveOverlaySigRef.current) return;
      lastPushedLiveOverlaySigRef.current = sig;

      setOverlayPublishStatus((prev) => ({
        ...prev,
        state: 'syncing',
        message: null,
        shareId: resolvedOwnerShareId,
      }));

      void ensureUserProfileDoc(user)
        .then((ok) => {
          if (!ok || auth.currentUser?.uid !== user.uid) {
            lastPushedLiveOverlaySigRef.current = '';
            setOverlayPublishStatus({
              state: 'error',
              message:
                'Could not verify organizer profile in Firestore. Check internet and tap Retry Sync.',
              lastSyncedAt: null,
              shareId: resolvedOwnerShareId,
            });
            return;
          }
          return pushLiveOverlayDoc({
            overlayId: resolvedOwnerShareId,
            ownerId: user.uid,
            tournament: activeTournament,
            standings: calculateStandings(activeTournament),
            overlayState: broadcastOverlayStateRef.current,
            isLive: isActiveBroadcastLive,
          }).then((res) => {
            setOverlayPublishStatus({
              state: isActiveBroadcastLive ? 'live' : 'ended',
              message: null,
              lastSyncedAt: res.syncedAt,
              shareId: resolvedOwnerShareId,
            });
          });
        })
        .catch((err) => {
          console.error('Auto live_overlays sync failed:', err);
          lastPushedLiveOverlaySigRef.current = '';
          setOverlayPublishStatus({
            state: 'error',
            message: formatFirebaseErrorMessage(err),
            lastSyncedAt: null,
            shareId: resolvedOwnerShareId,
          });
        });
    }, 450);

    return () => {
      if (liveOverlayDocPushTimerRef.current !== null) {
        window.clearTimeout(liveOverlayDocPushTimerRef.current);
        liveOverlayDocPushTimerRef.current = null;
      }
    };
  }, [
    isOwnerMode,
    user,
    isOnline,
    activeTournament,
    resolvedOwnerShareId,
    isActiveBroadcastLive,
    broadcastOverlayState,
    ensureUserProfileDoc,
  ]);

  const handleSyncLiveOverlayNow = useCallback(
    async (
      overrideIsLive?: boolean
    ): Promise<{ ok: boolean; error?: string; shareId: string; isLive: boolean }> => {
      const shareId = resolvedOwnerShareId || '';
      if (!activeTournament || !shareId) {
        return {
          ok: false,
          error: 'No active tournament selected.',
          shareId,
          isLive: false,
        };
      }
      if (!isFirebaseConfigured) {
        const msg = 'Firebase is not configured in this build.';
        setOverlayPublishStatus({
          state: 'error',
          message: msg,
          lastSyncedAt: null,
          shareId,
        });
        return { ok: false, error: msg, shareId, isLive: false };
      }
      if (!user) {
        const msg =
          'Sign in with Google (Firebase Auth) to publish live overlays for PRISM Live / OBS.';
        setOverlayPublishStatus({
          state: 'signin_required',
          message: msg,
          lastSyncedAt: null,
          shareId,
        });
        return { ok: false, error: msg, shareId, isLive: false };
      }

      const safeId = activeTournament.id
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .slice(0, 128);
      const liveFlag =
        overrideIsLive !== undefined
          ? overrideIsLive
          : liveBroadcastEnabledMapRef.current[activeTournament.id] !== false &&
            liveBroadcastEnabledMapRef.current[shareId] !== false;

      setOverlayPublishStatus((prev) => ({
        ...prev,
        state: 'syncing',
        message: null,
        shareId,
      }));

      if (
        liveShareMapRef.current[activeTournament.id] !== shareId ||
        liveShareMapRef.current[safeId] !== shareId
      ) {
        const nextMap = {
          ...liveShareMapRef.current,
          [activeTournament.id]: shareId,
          [safeId]: shareId,
        };
        liveShareMapRef.current = nextMap;
        setLiveShareMap(nextMap);
        saveLiveShareMap(nextMap);
      }

      try {
        const ready = await ensureUserProfileDoc(user);
        if (!ready || auth.currentUser?.uid !== user.uid) {
          const msg =
            'Could not verify your Google account in Firestore. Please retry.';
          setOverlayPublishStatus({
            state: 'error',
            message: msg,
            lastSyncedAt: null,
            shareId,
          });
          return { ok: false, error: msg, shareId, isLive: liveFlag };
        }

        const currentStandings = calculateStandings(activeTournament);
        const results = await Promise.allSettled([
          pushLiveOverlayDoc({
            overlayId: shareId,
            ownerId: user.uid,
            tournament: activeTournament,
            standings: currentStandings,
            overlayState: broadcastOverlayStateRef.current,
            isLive: liveFlag,
          }),
          persistLiveShareToCloud(
            user.uid,
            { ...activeTournament, shareId },
            shareId,
            liveFlag
          ),
        ]);

        const overlayRes = results[0];
        const shareRes = results[1];
        if (shareRes.status === 'rejected') {
          console.error('liveShares sync failed (non-fatal for overlay):', shareRes.reason);
        }

        if (overlayRes.status === 'fulfilled') {
          lastPushedLiveOverlaySigRef.current = '';
          setOverlayPublishStatus({
            state: liveFlag ? 'live' : 'ended',
            message: null,
            lastSyncedAt: overlayRes.value.syncedAt,
            shareId,
          });
          return { ok: true, shareId, isLive: liveFlag };
        }

        const msg = formatFirebaseErrorMessage(overlayRes.reason);
        console.error('live_overlays sync failed:', overlayRes.reason);
        setOverlayPublishStatus({
          state: 'error',
          message: msg,
          lastSyncedAt: null,
          shareId,
        });
        return { ok: false, error: msg, shareId, isLive: liveFlag };
      } catch (err) {
        const msg = formatFirebaseErrorMessage(err);
        console.error('handleSyncLiveOverlayNow failed:', err);
        setOverlayPublishStatus({
          state: 'error',
          message: msg,
          lastSyncedAt: null,
          shareId,
        });
        return { ok: false, error: msg, shareId, isLive: liveFlag };
      }
    },
    [user, activeTournament, resolvedOwnerShareId, ensureUserProfileDoc, persistLiveShareToCloud]
  );

  const handleToggleLiveBroadcast = useCallback(
    async (nextLive: boolean) => {
      if (!activeTournament) return;
      const nextMap = {
        ...liveBroadcastEnabledMapRef.current,
        [activeTournament.id]: nextLive,
        ...(resolvedOwnerShareId ? { [resolvedOwnerShareId]: nextLive } : {}),
      };
      liveBroadcastEnabledMapRef.current = nextMap;
      setLiveBroadcastEnabledMap(nextMap);
      saveLiveBroadcastEnabledMap(nextMap);
      await handleSyncLiveOverlayNow(nextLive);
    },
    [activeTournament, resolvedOwnerShareId, handleSyncLiveOverlayNow]
  );

  const handleChangeOverlayState = useCallback(
    (patch: Partial<BroadcastOverlayState>) => {
      const prev = broadcastOverlayStateRef.current;
      const next = sanitizeBroadcastOverlayState({ ...prev, ...patch });
      if (serializeOverlayStateKey(prev) === serializeOverlayStateKey(next)) {
        return;
      }
      broadcastOverlayStateRef.current = next;
      setBroadcastOverlayState(next);
      saveLocalBroadcastOverlayState(overlayStorageKey, next);
      if (patch.aliveShape) {
        saveAliveShape(next.aliveShape);
      }
      scheduleOverlayCloudPush(next);
    },
    [overlayStorageKey, scheduleOverlayCloudPush]
  );

  const handleAliveTrackerSync = useCallback(
    (payload: {
      matchId: string;
      aliveShape: BroadcastAliveShape;
      aliveByTeam: Record<string, BroadcastPlayerSlots>;
    }) => {
      const prev = broadcastOverlayStateRef.current;
      const next = sanitizeBroadcastOverlayState({
        ...prev,
        activeMatchId: payload.matchId,
        aliveShape: payload.aliveShape,
        aliveByTeam: payload.aliveByTeam,
      });
      const prevKey = serializeOverlayStateKey(prev);
      const nextKey = serializeOverlayStateKey(next);
      if (prevKey === nextKey) return;
      broadcastOverlayStateRef.current = next;
      setBroadcastOverlayState(next);
      saveLocalBroadcastOverlayState(overlayStorageKey, next);
      if (nextKey !== lastRemoteOverlayKeyRef.current) {
        scheduleOverlayCloudPush(next);
      }
    },
    [overlayStorageKey, scheduleOverlayCloudPush]
  );

  // Keep activeMatchId synced when switching tournaments, groups, or remote views
  useEffect(() => {
    if (!displayedTournament) return;
    const scoped = getScopedTeamsAndMatches(displayedTournament);
    const matchExists = scoped.matches.some((m) => m.id === activeMatchId);
    if (!matchExists && scoped.matches.length > 0) {
      const firstOpen = scoped.matches.find((m) => !isMatchActive(m));
      setActiveMatchId(
        firstOpen?.id ?? scoped.matches[scoped.matches.length - 1].id
      );
    }
  }, [displayedTournament, activeMatchId]);

  const standings = useMemo(() => {
    if (!displayedTournament) return [];
    return calculateStandings(displayedTournament);
  }, [displayedTournament]);

  const activeTournamentIdRef = useRef(activeTournamentId);
  activeTournamentIdRef.current = activeTournamentId;
  const selectedDiscordGroupKeyRef = useRef(selectedDiscordGroupKey);
  selectedDiscordGroupKeyRef.current = selectedDiscordGroupKey;
  const verifiedTeamsRef = useRef<VerifiedDiscordTeam[]>(verifiedTeams);
  verifiedTeamsRef.current = verifiedTeams;
  const botTeamsPerGroupLimitRef = useRef<number>(botTeamsPerGroupLimit);
  botTeamsPerGroupLimitRef.current = botTeamsPerGroupLimit;

  useEffect(() => {
    if (!activeTournamentId) {
      setDiscordSync(null);
      setSelectedDiscordGroupKey(null);
      setVerifiedTeams([]);
      setBotTeamsPerGroupLimit(DISCORD_GROUP_SIZE);
      return;
    }
    setDiscordSync(loadCachedDiscordSync(activeTournamentId));
    setSelectedDiscordGroupKey(loadSelectedDiscordGroupKey(activeTournamentId));
    setVerifiedTeams(loadLocalVerifiedTeams(activeTournamentId));
    setBotTeamsPerGroupLimit(
      loadLocalPrivateDiscordConfig(activeTournamentId).teamsPerGroupLimit
    );
    setDiscordSyncError(null);
    setDiscordSyncNotice(null);
  }, [activeTournamentId]);

  // Real-time Firestore listener for users/{user.id}/tournaments/{tournamentId}/teams & private bot config
  useEffect(() => {
    if (!authReady || !activeTournamentId || urlSession.mode !== 'admin') {
      return;
    }

    let cancelled = false;
    if (user && cloudStorageUserId && isOnline && isFirebaseConfigured) {
      void loadPrivateDiscordBotConfig(activeTournamentId, cloudStorageUserId)
        .then((cfg) => {
          if (!cancelled) {
            setBotTeamsPerGroupLimit(cfg.teamsPerGroupLimit);
          }
        })
        .catch(() => undefined);

      const unsubVerified = subscribeTournamentVerifiedTeams(
        activeTournamentId,
        user.uid,
        cloudStorageUserId,
        (nextTeams) => {
          if (cancelled) return;
          setVerifiedTeams(nextTeams);
          if (nextTeams.length > 0) {
            const groups = verifiedTeamsToSlotGroups(
              nextTeams,
              botTeamsPerGroupLimitRef.current
            );
            const snap: DiscordSyncSnapshot = {
              syncedAt: new Date().toISOString(),
              totalCount: nextTeams.length,
              sourcePath: `users/${cloudStorageUserId}/tournaments/${activeTournamentId}/teams`,
              groups,
            };
            setDiscordSync(snap);
            saveCachedDiscordSync(activeTournamentId, snap);
          }
        },
        () => {
          if (!cancelled) {
            setVerifiedTeams(loadLocalVerifiedTeams(activeTournamentId));
          }
        }
      );

      return () => {
        cancelled = true;
        unsubVerified();
      };
    }

    setVerifiedTeams(loadLocalVerifiedTeams(activeTournamentId));
    return () => {
      cancelled = true;
    };
  }, [authReady, activeTournamentId, urlSession.mode, user, cloudStorageUserId, isOnline]);

  const updateActiveTournament = useCallback(
    (updater: (prev: Tournament) => Tournament) => {
      const target =
        tournamentsRef.current.find(
          (t) => t.id === activeTournamentIdRef.current
        ) ?? tournamentsRef.current[0];
      if (!target) return;

      const updated: Tournament = {
        ...updater(target),
        updatedAt: new Date().toISOString(),
      };

      const nextList = tournamentsRef.current.map((t) =>
        t.id === target.id ? updated : t
      );
      tournamentsRef.current = nextList;
      setTournaments(nextList);

      const activeGroupKey = selectedDiscordGroupKeyRef.current;
      if (activeGroupKey) {
        saveDiscordGroupScores(updated.id, activeGroupKey, {
          matches: updated.matches,
          posterOverrides: updated.posterOverrides ?? {},
          updatedAt: updated.updatedAt,
        });
      }

      savePosterStyle(updated.id, {
        backdropId: updated.poster.backdropId,
        layoutId: updated.poster.layoutId,
        autoMatchDesign: updated.poster.autoMatchDesign,
        autoContrastDarkText: updated.poster.autoContrastDarkText,
        posterMode: updated.poster.posterMode,
        customColors: updated.poster.customColors,
        customStudio: updated.poster.customStudio,
      });
      scheduleCloudSync(updated);
    },
    [scheduleCloudSync]
  );

  // Owner real-time listener on active liveShare (merges Co-Admin edits + public registrations + private IGL contacts)
  useEffect(() => {
    if (!user || urlSession.mode !== 'admin' || !activeLiveShareId) {
      setOwnerRegistrations([]);
      setOwnerContacts({});
      return;
    }

    const toIso = (val: unknown) =>
      val instanceof Timestamp
        ? val.toDate().toISOString()
        : typeof val === 'string'
          ? val
          : new Date().toISOString();

    const liveRef = doc(db, 'liveShares', activeLiveShareId);
    const unsubLive = onSnapshot(
      liveRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Record<string, unknown>;
        const proofId =
          typeof data.lastOperatorProofId === 'string'
            ? data.lastOperatorProofId
            : '';
        if (!proofId || proofId === lastAppliedOperatorProofRef.current) {
          return;
        }
        const currentActive =
          tournamentsRef.current.find(
            (t) => t.id === activeTournamentIdRef.current
          ) ?? tournamentsRef.current[0];
        if (!currentActive || syncTimersRef.current[currentActive.id]) return;

        lastAppliedOperatorProofRef.current = proofId;
        updateActiveTournament((prev) => {
          const incomingTeams = Array.isArray(data.teams)
            ? (data.teams as Team[])
            : prev.teams;
          // Preserve Owner's private IGL contacts if omitted on public liveShares
          const mergedTeams = incomingTeams.map((it) => {
            const existing = prev.teams.find((pt) => pt.id === it.id);
            return {
              ...it,
              igl: it.igl || existing?.igl || '',
            };
          });
          return {
            ...prev,
            teams: mergedTeams,
            matches: Array.isArray(data.matches)
              ? (data.matches as Tournament['matches'])
              : prev.matches,
            bracket: Array.isArray(data.bracket)
              ? (data.bracket as Tournament['bracket'])
              : prev.bracket,
            groups: Array.isArray(data.groups)
              ? (data.groups as Tournament['groups'])
              : prev.groups,
            activeGroupId:
              typeof data.activeGroupId === 'string'
                ? data.activeGroupId
                : prev.activeGroupId,
            poster:
              data.poster && typeof data.poster === 'object'
                ? { ...prev.poster, ...(data.poster as Partial<PosterConfig>) }
                : prev.poster,
            posterOverrides:
              data.posterOverrides && typeof data.posterOverrides === 'object'
                ? (data.posterOverrides as Record<string, PosterOverride>)
                : prev.posterOverrides,
            claimedSlots: Array.isArray(data.claimedSlots)
              ? (data.claimedSlots as number[])
              : prev.claimedSlots,
          };
        });
      },
      () => undefined
    );

    const regsCol = query(
      collection(db, 'liveShares', activeLiveShareId, 'registrations'),
      where('shareId', '==', activeLiveShareId),
      limit(100)
    );
    const unsubRegs = onSnapshot(
      regsCol,
      (snap) => {
        const list: SquadRegistrationRecord[] = snap.docs.map((d) => {
          const rd = d.data() as Record<string, unknown>;
          const loadouts = sanitizePlayerLoadoutsMap(rd.playerLoadouts);
          return {
            id: String(rd.id || d.id),
            shareId: String(rd.shareId || activeLiveShareId),
            assignedSlot: Number(rd.assignedSlot || 1),
            name: String(rd.name || 'Registered Squad'),
            tag: String(rd.tag || 'SQD'),
            logoDataUrl:
              typeof rd.logoDataUrl === 'string' ? rd.logoDataUrl : undefined,
            players: Array.isArray(rd.players) ? rd.players.map(String) : [],
            ...(Object.keys(loadouts).length > 0
              ? { playerLoadouts: loadouts }
              : {}),
            deviceKey:
              typeof rd.deviceKey === 'string' ? rd.deviceKey : '',
            createdAt: toIso(rd.createdAt),
            ...(rd.updatedAt ? { updatedAt: toIso(rd.updatedAt) } : {}),
          };
        });
        setOwnerRegistrations(list);
      },
      () => undefined
    );

    const contactsCol = query(
      collection(db, 'liveShares', activeLiveShareId, 'contacts'),
      where('shareId', '==', activeLiveShareId),
      limit(100)
    );
    const unsubContacts = onSnapshot(
      contactsCol,
      (snap) => {
        const map: Record<string, string> = {};
        for (const d of snap.docs) {
          const cd = d.data() as { igl?: unknown };
          if (typeof cd.igl === 'string' && cd.igl.trim()) {
            map[d.id] = cd.igl.trim();
          }
        }
        setOwnerContacts(map);
      },
      () => undefined
    );

    return () => {
      unsubLive();
      unsubRegs();
      unsubContacts();
    };
  }, [user, urlSession.mode, activeLiveShareId, updateActiveTournament]);

  // Auto-merge any new self-registrations + IGL contacts into Owner's active tournament
  useEffect(() => {
    if (urlSession.mode !== 'admin' || !activeTournament) return;
    const shareKey = activeLiveShareId || resolvedOwnerShareId;
    const localRegs = shareKey ? loadLocalRegistrations(shareKey) : [];
    const combinedMap = new Map<string, SquadRegistrationRecord>();
    for (const r of localRegs) combinedMap.set(r.id, r);
    for (const r of ownerRegistrations) combinedMap.set(r.id, r);
    const combinedRegs = Array.from(combinedMap.values());
    if (combinedRegs.length === 0) return;

    const mergedTeams = buildTeamsWithRegistrations(
      activeTournament.teams,
      combinedRegs,
      ownerContacts,
      activeTournament.maxSlots
    );
    if (JSON.stringify(mergedTeams) === JSON.stringify(activeTournament.teams)) {
      return;
    }
    updateActiveTournament((prev) => {
      const nextTeams = buildTeamsWithRegistrations(
        prev.teams,
        combinedRegs,
        ownerContacts,
        prev.maxSlots
      );
      if (JSON.stringify(nextTeams) === JSON.stringify(prev.teams)) {
        return prev;
      }
      const validIds = new Set(nextTeams.map((t) => t.id));
      const nextGroups = prev.groups.map((g, idx) => {
        if (prev.format !== 'multi_group' && idx === 0) {
          return { ...g, teamIds: nextTeams.map((t) => t.id) };
        }
        return {
          ...g,
          teamIds: g.teamIds.filter((id) => validIds.has(id)),
        };
      });
      const nextMatches = prev.matches.map((m) => {
        const nextEntries = { ...m.entries };
        for (const tm of nextTeams) {
          if (!nextEntries[tm.id]) {
            nextEntries[tm.id] = {
              teamId: tm.id,
              rank: null,
              kills: 0,
              playerKills: {},
            };
          }
        }
        return { ...m, entries: nextEntries };
      });
      return {
        ...prev,
        teams: nextTeams,
        groups: nextGroups,
        matches: nextMatches,
      };
    });
  }, [
    urlSession.mode,
    activeTournament,
    activeLiveShareId,
    resolvedOwnerShareId,
    ownerRegistrations,
    ownerContacts,
    updateActiveTournament,
  ]);

  // Unified workspace updater: Owner writes to user collection + liveShare; Co-Admin writes batch proof + liveShare
  const updateWorkspaceTournament = useCallback(
    (updater: (prev: Tournament) => Tournament) => {
      if (urlSession.mode === 'admin') {
        updateActiveTournament(updater);
        return;
      }
      if (urlSession.mode !== 'operator' || operatorAuthState !== 'valid') {
        return;
      }
      const currentShared = sharedPreviewRef.current;
      const tourneyId = urlSession.tourneyId;
      const opKey = urlSession.operatorKey;
      if (!currentShared || !tourneyId || !opKey) return;

      const updated: Tournament = {
        ...updater(currentShared),
        updatedAt: new Date().toISOString(),
      };
      sharedPreviewRef.current = updated;
      setSharedPreview(updated);
      cacheLiveShareSnapshot(tourneyId, updated);
      savePosterStyle(updated.id, {
        backdropId: updated.poster.backdropId,
        layoutId: updated.poster.layoutId,
        autoMatchDesign: updated.poster.autoMatchDesign,
        autoContrastDarkText: updated.poster.autoContrastDarkText,
        posterMode: updated.poster.posterMode,
        customColors: updated.poster.customColors,
        customStudio: updated.poster.customStudio,
      });

      if (operatorSyncTimerRef.current !== null) {
        window.clearTimeout(operatorSyncTimerRef.current);
      }
      operatorSyncTimerRef.current = window.setTimeout(() => {
        operatorSyncTimerRef.current = null;
        if (!isFirebaseConfigured) return;
        void commitCoAdminLiveUpdate({
          shareId: tourneyId,
          operatorKey: opKey,
          ownerId: updated.ownerId || 'shared',
          tournament: updated,
        }).catch((err) => {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code || '')
              : '';
          if (code.includes('permission-denied')) {
            setOperatorAuthState('revoked');
            setCloudNotice(
              'Co-Admin key was revoked by the tournament owner. Edits are now locked.'
            );
          }
        });
      }, 550);
    },
    [
      urlSession.mode,
      urlSession.tourneyId,
      urlSession.operatorKey,
      operatorAuthState,
      updateActiveTournament,
    ]
  );

  const handleOpenAuthSetup = (step: 'login' | 'setup') => {
    setAuthModalStep(step);
    setAuthModalOpen(true);
  };

  const handleLinkGmailAccount = useCallback((account: GmailLinkedAccount) => {
    setGmailAccount(account);
    saveStoredGmailAccount(account);
    setCloudNotice(null);
    try {
      localStorage.setItem(VERIFIED_ORGANIZER_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setHasVerifiedBefore(true);
    setOfflineUnlocked(true);
  }, []);

  const handleLoginDiscordAccount = useCallback(
    (account: DiscordOrganizerAccount) => {
      setDiscordAccount(account);
      saveStoredDiscordAccount(account);
      setCloudNotice(null);
      setDiscordSyncError(null);
      try {
        localStorage.setItem(VERIFIED_ORGANIZER_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      setHasVerifiedBefore(true);
      setOfflineUnlocked(true);
      if (auth.currentUser && isFirebaseConfigured) {
        void claimDiscordSyncLink({
          discordId: account.discordId,
          username: account.username,
          isGuest: account.isGuest,
        }).catch(() => undefined);
      }
    },
    []
  );

  // Consume any pending Discord OAuth2 redirect result (from auth-callback.html or direct root hash)
  useEffect(() => {
    let cancelled = false;
    void consumePendingDiscordRedirectResult().then((res) => {
      if (cancelled || !res) return;
      if (res.account) {
        setDiscordRedirectError(null);
        handleLoginDiscordAccount(res.account);
        setHasEnteredWorkspace(true);
        setDiscordSyncNotice(
          `Discord connected as ${res.account.globalName || res.account.username} (User ID: ${res.account.discordId})`
        );
        window.setTimeout(() => setDiscordSyncNotice(null), 4500);
      } else if (res.error) {
        setDiscordRedirectError(res.error);
        setCloudNotice(res.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [handleLoginDiscordAccount]);

  const handleSignOutAll = async () => {
    try {
      localStorage.removeItem(VERIFIED_ORGANIZER_KEY);
    } catch {
      // Ignore storage errors
    }
    saveStoredGmailAccount(null);
    saveStoredDiscordAccount(null);
    setGmailAccount(null);
    setDiscordAccount(null);
    setHasVerifiedBefore(false);
    if (user) {
      await signOut(auth);
    }
    setOfflineUnlocked(false);
    clearWorkspaceEntered();
    setHasEnteredWorkspace(false);
    setAuthModalOpen(false);
  };

  const handleCompleteWizard = (created: Tournament) => {
    clearEmptiedFlag();
    setSharedPreview(null);
    clearSharedTournamentUrlParams();
    setTournaments((prev) => [created, ...prev]);
    setActiveTournamentId(created.id);
    if (created.matches[0]) setActiveMatchId(created.matches[0].id);
    setActiveTab('standings');
    setWizardOpen(false);
    if (user && cloudStorageUserId) {
      void persistTournamentToCloud(cloudStorageUserId, created);
    }
  };

  const handleCloneFromWizard = (sourceId: string) => {
    setSharedPreview(null);
    clearSharedTournamentUrlParams();
    handleDuplicateTournament(sourceId);
    setActiveTab('standings');
    setWizardOpen(false);
  };

  const handleDuplicateTournament = (id: string) => {
    clearEmptiedFlag();
    const source = tournaments.find((t) => t.id === id);
    if (!source) return;
    const copy: Tournament = {
      ...JSON.parse(JSON.stringify(source)),
      id: `tourn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ownerId: activeOwnerId,
      name: `${source.name} (Copy)`,
      shareId: undefined,
      operatorKey: generateOperatorKey(),
      operatorKeyEpoch: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setTournaments((prev) => [copy, ...prev]);
    setActiveTournamentId(copy.id);
    if (user && cloudStorageUserId) {
      void persistTournamentToCloud(cloudStorageUserId, copy);
    }
  };

  const handleRequestDeleteTournament = (id: string) => {
    if (urlSession.mode !== 'admin') return;
    setPendingDeleteId(id);
  };

  const handleConfirmDeleteTournament = async () => {
    const id = pendingDeleteId;
    if (!id) return;
    setPendingDeleteId(null);

    if (syncTimersRef.current[id]) {
      window.clearTimeout(syncTimersRef.current[id]);
      delete syncTimersRef.current[id];
    }

    const remaining = tournamentsRef.current.filter((t) => t.id !== id);
    if (remaining.length === 0) {
      setEmptiedFlag();
      if (user) {
        seededUidRef.current = cloudStorageUserId || user.uid;
      }
    }

    setTournaments(remaining);
    if (
      id === activeTournamentId ||
      !remaining.some((t) => t.id === activeTournamentId)
    ) {
      setActiveTournamentId(remaining[0]?.id ?? '');
    }

    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
    const linkedShareId = liveShareMapRef.current[id] ?? liveShareMapRef.current[safeId];
    if (linkedShareId) {
      const nextMap = { ...liveShareMapRef.current };
      delete nextMap[id];
      delete nextMap[safeId];
      setLiveShareMap(nextMap);
      saveLiveShareMap(nextMap);
    }
    if (user && cloudStorageUserId) {
      const path = `users/${cloudStorageUserId}/tournaments/${safeId}`;
      try {
        await deleteDoc(
          doc(db, 'users', cloudStorageUserId, 'tournaments', safeId)
        );
        if (linkedShareId) {
          void deleteDoc(doc(db, 'liveShares', linkedShareId)).catch(() => undefined);
          knownLiveCloudIdsRef.current.delete(linkedShareId);
        }
        knownCloudIdsRef.current.delete(id);
        knownCloudIdsRef.current.delete(safeId);
      } catch (error) {
        if (isFirestoreOfflineError(error)) {
          setCloudNotice(
            'Offline mode — deletion queued locally and will sync when back online.'
          );
          return;
        }
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  };

  const handleLoadSample = () => {
    clearEmptiedFlag();
    const sample = createSampleTournament(activeOwnerId);
    sample.id = `sample-${Date.now()}`;
    sample.operatorKey = generateOperatorKey();
    sample.operatorKeyEpoch = 1;
    setTournaments((prev) => [sample, ...prev]);
    setActiveTournamentId(sample.id);
    setActiveMatchId(sample.matches[0].id);
    setActiveTab('standings');
    if (user && cloudStorageUserId) {
      void persistTournamentToCloud(cloudStorageUserId, sample);
    }
  };

  const handleCompleteDataSetup = (setup: DataSetupInput) => {
    clearEmptiedFlag();
    markWorkspaceEntered();
    const presetEntry =
      SCORING_PRESETS[setup.presetId] ?? SCORING_PRESETS.ffws;
    const presetRules = presetEntry.rules;
    const baseTournament =
      setup.action === 'load_sample'
        ? createSampleTournament(activeOwnerId)
        : createBlankTournament(
            setup.tournamentName,
            setup.stage,
            setup.format,
            activeOwnerId,
            setup.soloDuoVariant,
            setup.multiGroupCondition,
            setup.multiGroupLimit
          );

    const configured: Tournament = normalizeTournament({
      ...baseTournament,
      id:
        setup.action === 'load_sample'
          ? `sample-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
          : baseTournament.id,
      ownerId: activeOwnerId,
      name: setup.tournamentName,
      stage: setup.stage,
      operatorKey: generateOperatorKey(),
      operatorKeyEpoch: 1,
      rules: {
        ...baseTournament.rules,
        ...presetRules,
        placementPoints: { ...presetRules.placementPoints },
      },
      poster: {
        ...baseTournament.poster,
        title: setup.tournamentName.toUpperCase(),
        organizer: setup.organizerName.toUpperCase(),
      },
    });

    const nextList = [
      configured,
      ...tournamentsRef.current.filter((t) => t.id !== configured.id),
    ];
    tournamentsRef.current = nextList;
    activeTournamentIdRef.current = configured.id;

    // Persist synchronously to localStorage before switching views (no page reload)
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          tournaments: nextList,
          activeTournamentId: configured.id,
        })
      );
    } catch {
      // Ignore storage quota errors
    }

    setTournaments(nextList);
    setActiveTournamentId(configured.id);
    if (configured.matches[0]) setActiveMatchId(configured.matches[0].id);
    setActiveTab(setup.action === 'load_sample' ? 'standings' : 'teams');
    setOfflineUnlocked(true);
    setHasEnteredWorkspace(true);
    setAuthModalOpen(false);

    if (user && cloudStorageUserId) {
      void persistTournamentToCloud(cloudStorageUserId, configured).catch(
        (err) => {
          console.error('Background cloud save after setup failed:', err);
        }
      );
    }
  };

  const handleAddMatch = () => {
    const targetTourney = displayedTournament;
    if (!targetTourney || isViewOnly) return;
    if (targetTourney.format === 'clash_squad') {
      setActiveTab('bracket');
      return;
    }
    const isAbc = hasAbcMultiGroups(targetTourney);
    const condMode = getActiveConditionMode(targetTourney);
    let targetGroupId = targetTourney.activeGroupId;
    if (isAbc) {
      const validLobbies =
        condMode === '4-group'
          ? new Set(['lobby-ab', 'lobby-bc', 'lobby-cd', 'lobby-da', 'finals'])
          : new Set(['lobby-ab', 'lobby-bc', 'lobby-ca', 'finals']);
      if (!validLobbies.has(targetGroupId)) {
        if (targetGroupId === 'group-b') targetGroupId = 'lobby-bc';
        else if (targetGroupId === 'group-c')
          targetGroupId = condMode === '4-group' ? 'lobby-cd' : 'lobby-ca';
        else if (targetGroupId === 'group-d' && condMode === '4-group')
          targetGroupId = 'lobby-da';
        else targetGroupId = 'lobby-ab';
      }
    }
    const scoped = getScopedTeamsAndMatches(targetTourney, targetGroupId);
    const nextNum = scoped.matches.length + 1;
    const newMatch = createEmptyMatch(
      nextNum,
      scoped.teams,
      undefined,
      targetGroupId
    );
    updateWorkspaceTournament((prev) => ({
      ...prev,
      activeGroupId: targetGroupId,
      matches: [...prev.matches, newMatch],
    }));
    setActiveMatchId(newMatch.id);
    setActiveTab('matches');
  };

  const handleDeleteMatch = (matchId: string) => {
    updateWorkspaceTournament((prev) => {
      const target = prev.matches.find((m) => m.id === matchId);
      const groupId = target?.groupId ?? prev.activeGroupId;
      const sameGroupCount = prev.matches.filter(
        (m) => m.groupId === groupId
      ).length;
      if (sameGroupCount <= 1) return prev;

      let groupCounter = 0;
      const remaining = prev.matches
        .filter((m) => m.id !== matchId)
        .map((m) => {
          if (m.groupId !== groupId) return m;
          groupCounter += 1;
          return { ...m, number: groupCounter, label: `Match ${groupCounter}` };
        });
      return { ...prev, matches: remaining };
    });
  };

  const handleUpdateMatchMap = (matchId: string, map: string) => {
    updateWorkspaceTournament((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        m.id === matchId ? { ...m, map } : m
      ),
    }));
  };

  const handleUpdateEntry = (matchId: string, entry: MatchEntry) => {
    updateWorkspaceTournament((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        m.id === matchId
          ? {
              ...m,
              entries: {
                ...m.entries,
                [entry.teamId]: entry,
              },
            }
          : m
      ),
    }));
  };

  const handleUpdateMatchEntries = (matchId: string, entries: MatchEntry[]) => {
    if (entries.length === 0) return;
    updateWorkspaceTournament((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => {
        if (m.id !== matchId) return m;
        const nextEntries = { ...m.entries };
        for (const entry of entries) {
          nextEntries[entry.teamId] = entry;
        }
        return {
          ...m,
          entries: nextEntries,
        };
      }),
    }));
  };

  const handleQuickCreateTeam = (
    team: Team,
    entry: MatchEntry,
    matchId: string
  ) => {
    updateWorkspaceTournament((prev) => {
      const nextTeams = [...prev.teams, team];
      const lobbyFallbackGroupId =
        prev.activeGroupId === 'lobby-ab'
          ? 'group-a'
          : prev.activeGroupId === 'lobby-bc'
            ? 'group-b'
            : prev.activeGroupId === 'lobby-cd' || prev.activeGroupId === 'lobby-ca'
              ? 'group-c'
              : prev.activeGroupId === 'lobby-da'
                ? 'group-d'
                : prev.activeGroupId;
      const targetGroupId = prev.groups.some((g) => g.id === prev.activeGroupId)
        ? prev.activeGroupId
        : lobbyFallbackGroupId;
      const nextGroups = prev.groups.map((g) =>
        g.id === targetGroupId
          ? { ...g, teamIds: [...g.teamIds, team.id] }
          : g
      );
      const nextMatches = prev.matches.map((m) =>
        m.id === matchId
          ? { ...m, entries: { ...m.entries, [team.id]: entry } }
          : {
              ...m,
              entries: {
                ...m.entries,
                [team.id]: { teamId: team.id, rank: null, kills: 0 },
              },
            }
      );
      return {
        ...prev,
        teams: nextTeams,
        groups: nextGroups,
        matches: nextMatches,
      };
    });
  };

  const handleClearMatch = (matchId: string) => {
    updateWorkspaceTournament((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => {
        if (m.id !== matchId) return m;
        const cleared: Record<string, MatchEntry> = {};
        for (const team of prev.teams) {
          cleared[team.id] = {
            teamId: team.id,
            rank: null,
            kills: 0,
            playerKills: {},
          };
        }
        return { ...m, entries: cleared };
      }),
    }));
  };

  const handleResetScoresOnly = () => {
    if (urlSession.mode !== 'admin') return;
    updateActiveTournament((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => {
        const cleared: Record<string, MatchEntry> = {};
        for (const team of prev.teams) {
          cleared[team.id] = {
            teamId: team.id,
            rank: null,
            kills: 0,
            playerKills: {},
          };
        }
        return { ...m, entries: cleared };
      }),
      bracket:
        prev.format === 'clash_squad' ? createDefaultBracket(prev.teams) : prev.bracket,
      posterOverrides: {},
    }));
  };

  const handleUpdateTeams = (teams: Team[]) => {
    updateWorkspaceTournament((prev) => {
      const validIds = new Set(teams.map((t) => t.id));
      const usingSubGroups = hasSubGroups(prev);
      let updatedGroups = prev.groups.map((g, idx) => {
        if (prev.format !== 'multi_group' && !usingSubGroups && idx === 0) {
          return { ...g, teamIds: teams.map((t) => t.id) };
        }
        return {
          ...g,
          teamIds: g.teamIds.filter((id) => validIds.has(id)),
        };
      });

      if (usingSubGroups) {
        const assignedSubIds = new Set(updatedGroups.flatMap((g) => g.teamIds));
        const unassignedSubTeams = teams.filter((t) => !assignedSubIds.has(t.id));
        if (unassignedSubTeams.length > 0) {
          const targetSubId =
            updatedGroups.find((g) => g.id === prev.activeGroupId)?.id ??
            updatedGroups[0]?.id;
          updatedGroups = updatedGroups.map((g) =>
            g.id === targetSubId
              ? {
                  ...g,
                  teamIds: [
                    ...g.teamIds,
                    ...unassignedSubTeams.map((t) => t.id),
                  ],
                }
              : g
          );
        }
      }

      // Auto-assign newly added squads in multi_group mode into eligible qualifier groups
      if (prev.format === 'multi_group') {
        const condMode = getActiveConditionMode(prev);
        const lobbyCap = getMultiGroupLobbyCap(updatedGroups);
        const isEligibleQualifier = (g: (typeof updatedGroups)[number]) =>
          !g.isFinals && !(condMode === '3-group' && g.id === 'group-d');

        const assignedSet = new Set(
          updatedGroups.filter(isEligibleQualifier).flatMap((g) => g.teamIds)
        );
        const unassigned = teams.filter((t) => !assignedSet.has(t.id));

        if (unassigned.length > 0) {
          for (const newTeam of unassigned) {
            const candidates = updatedGroups.filter(isEligibleQualifier);
            if (candidates.length === 0) break;

            // Prefer groups under their current teamLimit, then any group under 12, then smallest
            const underLimit = candidates.filter(
              (g) => g.teamIds.length < clampGroupTeamLimit(g.teamLimit)
            );
            const pool =
              underLimit.length > 0
                ? underLimit
                : candidates.filter((g) => g.teamIds.length < 12).length > 0
                  ? candidates.filter((g) => g.teamIds.length < 12)
                  : candidates;
            const target = [...pool].sort(
              (a, b) => a.teamIds.length - b.teamIds.length
            )[0];
            if (target) {
              updatedGroups = updatedGroups.map((g) => {
                if (g.id !== target.id) return g;
                const nextIds = [...g.teamIds, newTeam.id];
                const currentLimit = clampGroupTeamLimit(g.teamLimit);
                return {
                  ...g,
                  teamIds: nextIds,
                  teamLimit:
                    nextIds.length > currentLimit && nextIds.length <= 12
                      ? clampGroupTeamLimit(nextIds.length)
                      : g.teamLimit,
                };
              });
            }
          }
        }

        // Ensure group teamLimit accommodates manually kept teams up to 12
        updatedGroups = updatedGroups.map((g) => {
          if (!isEligibleQualifier(g)) return g;
          const currentLimit = clampGroupTeamLimit(g.teamLimit);
          if (g.teamIds.length > currentLimit && g.teamIds.length <= 12) {
            return { ...g, teamLimit: clampGroupTeamLimit(g.teamIds.length) };
          }
          return g;
        });

        if (hasAbcMultiGroups(prev)) {
          const built = buildMultiGroupSchedule(teams, {
            conditionMode: condMode,
            lobbyCap,
            existingGroups: updatedGroups,
            existingMatches: prev.matches,
            preserveAssignments: true,
            autoExpandTeams: false,
          });
          return {
            ...prev,
            teams: built.teams,
            groups: built.groups,
            matches: built.matches,
          };
        }
      }

      const updatedMatches = prev.matches.map((m) => {
        const nextEntries: Record<string, MatchEntry> = {};
        for (const team of teams) {
          nextEntries[team.id] = m.entries[team.id] ?? {
            teamId: team.id,
            rank: null,
            kills: 0,
            playerKills: {},
          };
        }
        return { ...m, entries: nextEntries };
      });
      return {
        ...prev,
        teams,
        groups: updatedGroups,
        matches: updatedMatches,
      };
    });
  };

  const handleMoveTeamGroup = (teamId: string, targetGroupId: string) => {
    updateWorkspaceTournament((prev) => {
      const updatedGroups = prev.groups.map((g) => {
        if (g.isFinals) return g;
        const filtered = g.teamIds.filter((id) => id !== teamId);
        if (g.id === targetGroupId) {
          const nextIds = [...filtered, teamId];
          const currentLimit = clampGroupTeamLimit(g.teamLimit);
          return {
            ...g,
            teamIds: nextIds,
            teamLimit:
              nextIds.length > currentLimit && nextIds.length <= 12
                ? clampGroupTeamLimit(nextIds.length)
                : g.teamLimit,
          };
        }
        return { ...g, teamIds: filtered };
      });

      if (prev.format === 'multi_group' && hasAbcMultiGroups(prev)) {
        const condMode = getActiveConditionMode(prev);
        const lobbyCap = getMultiGroupLobbyCap(updatedGroups);
        const built = buildMultiGroupSchedule(prev.teams, {
          conditionMode: condMode,
          lobbyCap,
          existingGroups: updatedGroups,
          existingMatches: prev.matches,
          preserveAssignments: true,
          autoExpandTeams: false,
        });
        return {
          ...prev,
          groups: built.groups,
          matches: built.matches,
        };
      }

      const condMode = getActiveConditionMode(prev);
      const relevantLobbies = new Set<string>([targetGroupId]);
      if (targetGroupId === 'group-a') {
        relevantLobbies.add('lobby-ab');
        relevantLobbies.add(condMode === '4-group' ? 'lobby-da' : 'lobby-ca');
      } else if (targetGroupId === 'group-b') {
        relevantLobbies.add('lobby-ab');
        relevantLobbies.add('lobby-bc');
      } else if (targetGroupId === 'group-c') {
        relevantLobbies.add('lobby-bc');
        relevantLobbies.add(condMode === '4-group' ? 'lobby-cd' : 'lobby-ca');
      } else if (targetGroupId === 'group-d') {
        relevantLobbies.add('lobby-cd');
        relevantLobbies.add('lobby-da');
      }
      const updatedMatches = prev.matches.map((m) =>
        relevantLobbies.has(m.groupId) && !m.entries[teamId]
          ? {
              ...m,
              entries: {
                ...m.entries,
                [teamId]: { teamId, rank: null, kills: 0, playerKills: {} },
              },
            }
          : m
      );
      return {
        ...prev,
        groups: updatedGroups,
        matches: updatedMatches,
      };
    });
  };

  const handleUpdateTeamLogo = (teamId: string, logoDataUrl: string) => {
    updateWorkspaceTournament((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === teamId ? { ...t, logoDataUrl } : t
      ),
    }));
  };

  const handleUpdatePlayerRole = (
    teamId: string,
    playerName: string,
    role: import('./types/tournament').PlayerEsportsRole | undefined
  ) => {
    updateWorkspaceTournament((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => {
        if (t.id !== teamId) return t;
        const nextRoles = { ...(t.playerRoles ?? {}) };
        if (role) {
          nextRoles[playerName] = role;
        } else {
          delete nextRoles[playerName];
        }
        return {
          ...t,
          playerRoles: nextRoles,
        };
      }),
    }));
  };

  const handleUpdateTournamentMeta = (
    name: string,
    stage: string,
    format: TournamentFormat
  ) => {
    updateWorkspaceTournament((prev) => {
      // Co-Admin cannot change structural format
      if (urlSession.mode !== 'admin' || format === prev.format) {
        return { ...prev, name, stage };
      }
      let nextTeams = prev.teams;
      let nextGroups = prev.groups;
      let nextMatches = prev.matches;
      let nextBracket = prev.bracket;
      let nextActiveGroupId = prev.activeGroupId;

      if (format === 'multi_group') {
        const hasAbc =
          prev.groups.some((g) => g.id === 'group-a') &&
          prev.groups.some((g) => g.id === 'group-b') &&
          prev.groups.some((g) => g.id === 'group-c');
        if (!hasAbc) {
          const built = buildMultiGroupSchedule(prev.teams, {
            conditionMode: '3-group',
            teamLimit: 6,
            lobbyCap: 12,
            autoExpandTeams: true,
          });
          nextTeams = built.teams;
          nextGroups = built.groups;
          nextMatches = built.matches;
          nextActiveGroupId = built.activeGroupId;
        }
      } else if (format === 'clash_squad') {
        nextGroups = [
          {
            id: 'main',
            name: '4v4 Squad Faceoff',
            teamIds: prev.teams.map((t) => t.id),
            advanceCount: 1,
            isFinals: true,
          },
        ];
        nextActiveGroupId = 'main';
        nextBracket =
          prev.bracket.length === 1
            ? prev.bracket
            : createDefaultBracket(prev.teams);
      } else {
        // br_squads or solo_duo: restore single 'main' lobby group
        nextGroups = [
          {
            id: 'main',
            name: stage.trim() || 'Main Lobby',
            teamIds: prev.teams.map((t) => t.id),
            advanceCount: format === 'solo_duo' ? 8 : 6,
            isFinals: true,
          },
        ];
        nextActiveGroupId = 'main';
        const mainMatches = prev.matches.filter((m) => m.groupId === 'main');
        nextMatches =
          mainMatches.length > 0
            ? mainMatches
            : [createEmptyMatch(1, prev.teams, 'Bermuda', 'main')];
      }

      return {
        ...prev,
        name,
        stage,
        format,
        teams: nextTeams,
        activeGroupId: nextActiveGroupId,
        groups: nextGroups,
        matches: nextMatches,
        bracket: nextBracket,
      };
    });
  };

  const handleUpdateRules = (rules: ScoringRules) => {
    if (urlSession.mode !== 'admin') return;
    updateActiveTournament((prev) => ({ ...prev, rules }));
  };

  const handleUpdateChampionRushTarget = (target: number) => {
    if (urlSession.mode !== 'admin') return;
    updateActiveTournament((prev) => ({
      ...prev,
      groups: prev.groups.map((g, idx) => {
        const isTarget =
          prev.format === 'multi_group'
            ? g.id === prev.activeGroupId
            : idx === 0;
        return isTarget ? { ...g, championRushTarget: target } : g;
      }),
    }));
  };

  const handleImportTournament = (raw: Partial<Tournament>) => {
    clearEmptiedFlag();
    const normalized = normalizeTournament({
      ...raw,
      id: `tourn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ownerId: activeOwnerId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setTournaments((prev) => [normalized, ...prev]);
    setActiveTournamentId(normalized.id);
    if (normalized.matches[0]) setActiveMatchId(normalized.matches[0].id);
    setActiveTab('standings');
    if (user && cloudStorageUserId) {
      void persistTournamentToCloud(cloudStorageUserId, normalized);
    }
  };

  const handleUpdatePoster = (poster: PosterConfig) => {
    updateWorkspaceTournament((prev) => ({ ...prev, poster }));
  };

  const handleUpdatePosterOverrides = (
    posterOverrides: Record<string, PosterOverride>
  ) => {
    updateWorkspaceTournament((prev) => ({ ...prev, posterOverrides }));
  };

  const handleUpdateBracket = (bracket: BracketMatch[]) => {
    updateWorkspaceTournament((prev) => ({ ...prev, bracket }));
  };

  const handleSelectGroup = useCallback(
    (groupId: string) => {
      if (sharedPreview) {
        setSharedPreview((prev) => {
          if (!prev) return prev;
          const targetGrp = prev.groups.find((g) => g.id === groupId);
          return {
            ...prev,
            activeGroupId: groupId,
            ...(hasSubGroups(prev) && targetGrp
              ? {
                  stage: targetGrp.name,
                  poster: {
                    ...prev.poster,
                    subtitle: targetGrp.name.toUpperCase(),
                  },
                }
              : {}),
          };
        });
        const firstMatch = sharedPreview.matches.find((m) => m.groupId === groupId);
        if (firstMatch) setActiveMatchId(firstMatch.id);
        return;
      }
      let nextMatchId = '';
      updateActiveTournament((prev) => {
        const targetGrp = prev.groups.find((g) => g.id === groupId);
        nextMatchId =
          prev.matches.find((m) => m.groupId === groupId)?.id ?? '';
        return {
          ...prev,
          activeGroupId: groupId,
          ...(hasSubGroups(prev) && targetGrp
            ? {
                stage: targetGrp.name,
                poster: {
                  ...prev.poster,
                  subtitle: targetGrp.name.toUpperCase(),
                },
              }
            : {}),
        };
      });
      if (nextMatchId) {
        setActiveMatchId(nextMatchId);
      }
    },
    [sharedPreview, updateActiveTournament]
  );

  const handleCreateSubGroup = useCallback(() => {
    if (!activeTournament) return;
    const limitPerGroup = botTeamsPerGroupLimitRef.current || DISCORD_GROUP_SIZE;
    let createdMatchId = '';
    let createdName = '';
    updateActiveTournament((prev) => {
      const next = createSubGroupInTournament(prev, limitPerGroup);
      const activeSub = next.groups.find((g) => g.id === next.activeGroupId);
      createdName = activeSub?.name || 'Sub-Group';
      createdMatchId =
        next.matches.find((m) => m.groupId === next.activeGroupId)?.id ?? '';
      return next;
    });
    if (createdMatchId) setActiveMatchId(createdMatchId);
    setDiscordSyncError(null);
    setDiscordSyncNotice(`Created ${createdName} (${limitPerGroup} slots ready).`);
    window.setTimeout(() => setDiscordSyncNotice(null), 3200);
  }, [activeTournament, updateActiveTournament]);

  const handleAutoGenerateSubGroups = useCallback(() => {
    if (!activeTournament) return;
    const limitPerGroup = botTeamsPerGroupLimitRef.current || DISCORD_GROUP_SIZE;
    let firstMatchId = '';
    let groupCount = 0;
    updateActiveTournament((prev) => {
      const next = autoGenerateSubGroupsInTournament(
        prev,
        undefined,
        limitPerGroup
      );
      groupCount = next.groups.length;
      firstMatchId =
        next.matches.find((m) => m.groupId === next.activeGroupId)?.id ?? '';
      return next;
    });
    if (firstMatchId) setActiveMatchId(firstMatchId);
    setDiscordSyncError(null);
    setDiscordSyncNotice(
      `Auto-generated ${groupCount} sub-groups (${limitPerGroup} teams each).`
    );
    window.setTimeout(() => setDiscordSyncNotice(null), 3500);
  }, [activeTournament, updateActiveTournament]);

  const handleSelectDiscordGroup = useCallback(
    (groupKey: string) => {
      const targetTourney = activeTournament;
      if (!targetTourney) return;
      const limitPerGroup = botTeamsPerGroupLimitRef.current || DISCORD_GROUP_SIZE;
      const allGroups =
        verifiedTeamsRef.current.length > 0
          ? verifiedTeamsToSlotGroups(verifiedTeamsRef.current, limitPerGroup)
          : discordSync?.groups ?? [];
      const group = allGroups.find((g) => g.key === groupKey);
      if (!group) return;

      const prevKey = selectedDiscordGroupKeyRef.current;
      let nextFirstMatchId = '';
      updateActiveTournament((prev) => {
        const nextTourney = applyDiscordGroupToTournament(
          prev,
          group,
          prevKey,
          limitPerGroup,
          allGroups
        );
        nextFirstMatchId =
          nextTourney.matches.find((m) => m.groupId === nextTourney.activeGroupId)
            ?.id ??
          nextTourney.matches[0]?.id ??
          '';
        return nextTourney;
      });
      selectedDiscordGroupKeyRef.current = group.key;
      setSelectedDiscordGroupKey(group.key);
      saveSelectedDiscordGroupKey(targetTourney.id, group.key);
      if (nextFirstMatchId) {
        setActiveMatchId(nextFirstMatchId);
      }
      setDiscordSyncError(null);
      setDiscordSyncNotice(
        `Loaded ${group.label} (${group.teams.length} teams) into calculator.`
      );
      window.setTimeout(() => setDiscordSyncNotice(null), 3200);
    },
    [activeTournament, discordSync, updateActiveTournament]
  );

  const applyVerifiedRosterToTournament = useCallback(
    (
      nextTeams: VerifiedDiscordTeam[],
      sourceLabel: string,
      customNotice?: string
    ) => {
      const targetTourney = activeTournament;
      if (!targetTourney) return;
      const limitPerGroup = botTeamsPerGroupLimitRef.current || DISCORD_GROUP_SIZE;
      setVerifiedTeams(nextTeams);

      if (nextTeams.length === 0) {
        setDiscordSync(null);
        saveCachedDiscordSync(targetTourney.id, null);
        if (customNotice) {
          setDiscordSyncNotice(customNotice);
          window.setTimeout(() => setDiscordSyncNotice(null), 3800);
        }
        return;
      }

      const groups = verifiedTeamsToSlotGroups(nextTeams, limitPerGroup);
      const snapshot: DiscordSyncSnapshot = {
        syncedAt: new Date().toISOString(),
        totalCount: nextTeams.length,
        sourcePath: sourceLabel,
        groups,
      };
      setDiscordSync(snapshot);
      saveCachedDiscordSync(targetTourney.id, snapshot);

      const currentKey = selectedDiscordGroupKeyRef.current;
      const targetGroup =
        groups.find((g) => g.key === currentKey) ?? groups[0];
      if (targetGroup) {
        let nextFirstMatchId = '';
        updateActiveTournament((prev) => {
          const maxDirectGroups = Math.max(1, Math.floor(64 / limitPerGroup));
          const initialKey =
            targetGroup.groupIndex < maxDirectGroups
              ? targetGroup.key
              : groups[0].key;
          const nextTourney = applyDiscordGroupsToSubGroups(
            prev,
            groups,
            initialKey,
            limitPerGroup
          );
          nextFirstMatchId =
            nextTourney.matches.find(
              (m) => m.groupId === nextTourney.activeGroupId
            )?.id ??
            nextTourney.matches[0]?.id ??
            '';
          return nextTourney;
        });
        selectedDiscordGroupKeyRef.current = targetGroup.key;
        setSelectedDiscordGroupKey(targetGroup.key);
        saveSelectedDiscordGroupKey(targetTourney.id, targetGroup.key);
        if (nextFirstMatchId) {
          setActiveMatchId(nextFirstMatchId);
        }
        setDiscordSyncError(null);
        setDiscordSyncNotice(
          customNotice ??
            `Synced ${nextTeams.length} verified teams into ${groups.length} sub-${
              groups.length === 1 ? 'group' : 'groups'
            } (${limitPerGroup}/group) · Active: ${targetGroup.label}`
        );
        window.setTimeout(() => setDiscordSyncNotice(null), 4500);
      }
    },
    [activeTournament, updateActiveTournament]
  );

  const handleQuickPasteImport = useCallback(
    async (entries: ParsedTeamEntry[]) => {
      const targetTourney = activeTournament;
      if (!targetTourney || entries.length === 0) return;
      const limitPerGroup = botTeamsPerGroupLimitRef.current || DISCORD_GROUP_SIZE;
      const storageUid =
        cloudStorageUserId || discordAccount?.discordId || user?.uid || '';
      const result = await addParsedTeamsToVerifiedRoster({
        tournamentId: targetTourney.id,
        tournamentName: targetTourney.name,
        storageUserId: storageUid,
        existingTeams: verifiedTeamsRef.current,
        parsedEntries: entries,
        source: 'quick_paste',
        groupLimit: limitPerGroup,
      });

      const groupCount = Math.ceil(result.teams.length / limitPerGroup);
      const dupText =
        result.skippedDuplicateCount > 0
          ? ` (${result.skippedDuplicateCount} duplicate skipped)`
          : '';
      applyVerifiedRosterToTournament(
        result.teams,
        `users/${storageUid || 'local'}/tournaments/${targetTourney.id}/teams`,
        `Imported ${result.addedCount} team(s) into ${groupCount} group(s)${dupText}.`
      );
    },
    [
      activeTournament,
      cloudStorageUserId,
      discordAccount?.discordId,
      user?.uid,
      applyVerifiedRosterToTournament,
    ]
  );

  const handleRebalanceGroups = useCallback(async () => {
    const targetTourney = activeTournament;
    if (!targetTourney || verifiedTeamsRef.current.length === 0) return;
    const limitPerGroup = botTeamsPerGroupLimitRef.current || DISCORD_GROUP_SIZE;
    const storageUid =
      cloudStorageUserId || discordAccount?.discordId || user?.uid || '';
    setIsRebalancingDiscord(true);
    setDiscordSyncError(null);
    try {
      const rebalanced = rebalanceVerifiedTeamsList(
        verifiedTeamsRef.current,
        limitPerGroup
      );
      const saved = await syncVerifiedTeamsToCloudAndLocal({
        tournamentId: targetTourney.id,
        tournamentName: targetTourney.name,
        storageUserId: storageUid,
        teams: rebalanced,
        groupLimit: limitPerGroup,
      });
      const groupCount = Math.ceil(saved.length / limitPerGroup);
      applyVerifiedRosterToTournament(
        saved,
        `users/${storageUid || 'local'}/tournaments/${targetTourney.id}/teams`,
        `Re-balanced ${saved.length} teams into ${groupCount} group(s) (${limitPerGroup} per group).`
      );
    } catch (err) {
      setDiscordSyncError(
        formatDiscordSyncUiError(err, 'Failed to re-balance groups.')
      );
    } finally {
      setIsRebalancingDiscord(false);
    }
  }, [
    activeTournament,
    cloudStorageUserId,
    discordAccount?.discordId,
    user?.uid,
    applyVerifiedRosterToTournament,
  ]);

  const handleRemoveVerifiedTeam = useCallback(
    async (teamId: string) => {
      const targetTourney = activeTournament;
      if (!targetTourney) return;
      const limitPerGroup = botTeamsPerGroupLimitRef.current || DISCORD_GROUP_SIZE;
      const storageUid =
        cloudStorageUserId || discordAccount?.discordId || user?.uid || '';
      const remaining = verifiedTeamsRef.current.filter((t) => t.id !== teamId);
      setDiscordSyncError(null);
      try {
        const saved = await syncVerifiedTeamsToCloudAndLocal({
          tournamentId: targetTourney.id,
          tournamentName: targetTourney.name,
          storageUserId: storageUid,
          teams: remaining,
          deletedTeamIds: [teamId],
          groupLimit: limitPerGroup,
        });
        applyVerifiedRosterToTournament(
          saved,
          `users/${storageUid || 'local'}/tournaments/${targetTourney.id}/teams`,
          saved.length > 0
            ? `Removed team & shifted ${saved.length} remaining teams cleanly.`
            : 'Removed verified team.'
        );
      } catch (err) {
        setDiscordSyncError(
          formatDiscordSyncUiError(err, 'Could not remove team.')
        );
      }
    },
    [
      activeTournament,
      cloudStorageUserId,
      discordAccount?.discordId,
      user?.uid,
      applyVerifiedRosterToTournament,
    ]
  );

  const handleSyncLiveDiscordSlots = useCallback(async () => {
    const targetTourney = activeTournament;
    if (!targetTourney) return;
    setDiscordSyncError(null);
    setDiscordSyncNotice(null);

    const activeDiscord = discordAccount ?? loadStoredDiscordAccount();
    const currentUser = auth.currentUser;
    const limitPerGroup = botTeamsPerGroupLimitRef.current || DISCORD_GROUP_SIZE;
    const storageUid =
      cloudStorageUserId || activeDiscord?.discordId || currentUser?.uid || '';

    setIsSyncingDiscord(true);
    try {
      const backendResult = await triggerDiscordBotSyncBackend({
        tournamentId: targetTourney.id,
        userId: storageUid || activeOwnerId,
      });

      if (currentUser && isFirebaseConfigured) {
        const profileReady = await ensureUserProfileDoc(currentUser);
        if (!profileReady && !activeDiscord?.isGuest) {
          setDiscordSyncError(
            'Unable to verify organizer profile while offline.'
          );
          return;
        }
      }

      let currentVerified =
        verifiedTeamsRef.current.length > 0
          ? verifiedTeamsRef.current
          : loadLocalVerifiedTeams(targetTourney.id);

      if (activeDiscord || currentUser) {
        const snapshot = await fetchLiveDiscordRegistrations({
          discordId: activeDiscord?.discordId ?? currentUser?.uid,
          discordUsername:
            activeDiscord?.username ?? currentUser?.displayName ?? 'Organizer',
          tournamentId: targetTourney.id,
          isGuest: activeDiscord?.isGuest ?? false,
        });

        if (snapshot.totalCount > 0) {
          const importedFromRegs: ParsedTeamEntry[] = snapshot.groups
            .flatMap((g) => g.teams)
            .map((t) => ({
              teamName: t.name,
              tag: t.tag,
              players: t.players.length > 0 ? t.players : t.igl ? [t.igl] : [],
              rawLine: t.name,
            }));

          const existingKeys = new Set(
            currentVerified.map((v) => v.teamName.trim().toLowerCase())
          );
          const freshEntries = importedFromRegs.filter(
            (e) => !existingKeys.has(e.teamName.trim().toLowerCase())
          );

          if (freshEntries.length > 0) {
            const merged = await addParsedTeamsToVerifiedRoster({
              tournamentId: targetTourney.id,
              tournamentName: targetTourney.name,
              storageUserId: storageUid,
              existingTeams: currentVerified,
              parsedEntries: freshEntries,
              source: 'discord_bot',
              groupLimit: limitPerGroup,
            });
            currentVerified = merged.teams;
          }
        }
      }

      if (currentVerified.length === 0) {
        if (!activeDiscord && !currentUser) {
          setDiscordSyncError('AUTH_REQUIRED');
          return;
        }
        setDiscordSyncNotice(
          backendResult.pendingBackend
            ? 'No teams found yet. Use "Quick Paste Team List" or "Connect Discord Bot".'
            : backendResult.message
        );
        window.setTimeout(() => setDiscordSyncNotice(null), 4500);
        return;
      }

      const groupCount = Math.ceil(currentVerified.length / limitPerGroup);
      applyVerifiedRosterToTournament(
        currentVerified,
        `users/${storageUid || 'local'}/tournaments/${targetTourney.id}/teams`,
        backendResult.pendingBackend
          ? `Synced ${currentVerified.length} verified teams into ${groupCount} group(s) (${limitPerGroup}/group).`
          : `${backendResult.message} (${currentVerified.length} teams · ${groupCount} group(s))`
      );
    } catch (error) {
      setDiscordSyncError(
        formatDiscordSyncUiError(error, 'Could not sync live Discord slots.')
      );
    } finally {
      setIsSyncingDiscord(false);
    }
  }, [
    activeTournament,
    activeOwnerId,
    cloudStorageUserId,
    discordAccount,
    ensureUserProfileDoc,
    applyVerifiedRosterToTournament,
  ]);

  const handleEnableLiveShare = useCallback(async (): Promise<string | null> => {
    if (!user || !activeTournament) return null;
    const safeId = activeTournament.id
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 128);
    const shareId =
      liveShareMapRef.current[activeTournament.id] ??
      liveShareMapRef.current[safeId] ??
      activeTournament.shareId ??
      getTournamentShareId(user.uid, safeId);

    const nextMap = {
      ...liveShareMapRef.current,
      [activeTournament.id]: shareId,
      [safeId]: shareId,
    };
    liveShareMapRef.current = nextMap;
    setLiveShareMap(nextMap);
    saveLiveShareMap(nextMap);

    const syncPromise = Promise.allSettled([
      pushLiveOverlayDoc({
        overlayId: shareId,
        ownerId: user.uid,
        tournament: { ...activeTournament, shareId },
        standings: calculateStandings(activeTournament),
        overlayState: broadcastOverlayStateRef.current,
        isLive: true,
      }).then((res) => {
        setOverlayPublishStatus({
          state: 'live',
          message: null,
          lastSyncedAt: res.syncedAt,
          shareId,
        });
      }),
      persistLiveShareToCloud(
        user.uid,
        activeTournament,
        shareId,
        true
      ),
    ]);
    await Promise.race([
      syncPromise,
      new Promise<void>((resolve) => window.setTimeout(resolve, 1400)),
    ]);

    return buildLiveTournamentShareUrl(shareId);
  }, [user, activeTournament, persistLiveShareToCloud]);

  const handleDisableLiveShare = useCallback(async () => {
    if (!activeTournament) return;
    const safeId = activeTournament.id
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 128);
    const shareId =
      liveShareMapRef.current[activeTournament.id] ??
      liveShareMapRef.current[safeId];

    const nextMap = { ...liveShareMapRef.current };
    delete nextMap[activeTournament.id];
    delete nextMap[safeId];
    liveShareMapRef.current = nextMap;
    setLiveShareMap(nextMap);
    saveLiveShareMap(nextMap);

    if (user && shareId) {
      void Promise.race([
        deleteDoc(doc(db, 'liveShares', shareId)).catch(() => undefined),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
      ]);
      knownLiveCloudIdsRef.current.delete(shareId);
    }
  }, [user, activeTournament]);

  const handleOpenShareLinks = useCallback(async () => {
    if (!activeTournament) return;
    setShareLinksModalOpen(true);
    const safeId = activeTournament.id
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 128);
    const shareId =
      liveShareMapRef.current[activeTournament.id] ??
      liveShareMapRef.current[safeId] ??
      activeTournament.shareId ??
      getTournamentShareId(activeOwnerId, safeId);
    const operatorKey = activeTournament.operatorKey || generateOperatorKey();
    const epoch = activeTournament.operatorKeyEpoch ?? 1;

    if (
      activeTournament.shareId !== shareId ||
      activeTournament.operatorKey !== operatorKey
    ) {
      updateActiveTournament((prev) => ({
        ...prev,
        shareId,
        operatorKey: prev.operatorKey || operatorKey,
        operatorKeyEpoch: prev.operatorKeyEpoch ?? epoch,
      }));
    }

    if (user && isFirebaseConfigured) {
      const nextMap = {
        ...liveShareMapRef.current,
        [activeTournament.id]: shareId,
        [safeId]: shareId,
      };
      liveShareMapRef.current = nextMap;
      setLiveShareMap(nextMap);
      saveLiveShareMap(nextMap);
      const isLiveNow =
        liveBroadcastEnabledMapRef.current[activeTournament.id] !== false &&
        liveBroadcastEnabledMapRef.current[shareId] !== false;
      const results = await Promise.allSettled([
        pushLiveOverlayDoc({
          overlayId: shareId,
          ownerId: user.uid,
          tournament: {
            ...activeTournament,
            shareId,
            operatorKey,
            operatorKeyEpoch: epoch,
          },
          standings: calculateStandings(activeTournament),
          overlayState: broadcastOverlayStateRef.current,
          isLive: isLiveNow,
        }),
        persistLiveShareToCloud(
          user.uid,
          {
            ...activeTournament,
            shareId,
            operatorKey,
            operatorKeyEpoch: epoch,
          },
          shareId,
          isLiveNow
        ),
      ]);
      const overlayRes = results[0];
      if (overlayRes.status === 'fulfilled') {
        setOverlayPublishStatus({
          state: isLiveNow ? 'live' : 'ended',
          message: null,
          lastSyncedAt: overlayRes.value.syncedAt,
          shareId,
        });
      } else {
        console.error('Overlay sync on open ShareLinks failed:', overlayRes.reason);
        setOverlayPublishStatus({
          state: 'error',
          message: formatFirebaseErrorMessage(overlayRes.reason),
          lastSyncedAt: null,
          shareId,
        });
      }
    }
  }, [
    activeTournament,
    activeOwnerId,
    user,
    updateActiveTournament,
    persistLiveShareToCloud,
  ]);

  const handleRegenerateOperatorKey = useCallback(async () => {
    if (urlSession.mode !== 'admin' || !activeTournament) return;
    const oldKey = activeTournament.operatorKey;
    const newKey = generateOperatorKey();
    const newEpoch = (activeTournament.operatorKeyEpoch ?? 1) + 1;

    updateActiveTournament((prev) => ({
      ...prev,
      operatorKey: newKey,
      operatorKeyEpoch: newEpoch,
    }));

    if (user && isFirebaseConfigured && resolvedOwnerShareId) {
      await revokeAndRotateOperatorGrantInCloud({
        shareId: resolvedOwnerShareId,
        ownerId: user.uid,
        oldOperatorKey: oldKey,
        newOperatorKey: newKey,
        newEpoch,
      }).catch(() => undefined);
    }
  }, [
    urlSession.mode,
    activeTournament,
    user,
    resolvedOwnerShareId,
    updateActiveTournament,
  ]);

  const handleToggleRegistrationOpen = useCallback(
    async (open: boolean) => {
      if (urlSession.mode !== 'admin' || !activeTournament) return;
      const updatedSnapshot: Tournament = {
        ...activeTournament,
        registrationOpen: open,
        updatedAt: new Date().toISOString(),
      };
      updateActiveTournament((prev) => ({
        ...prev,
        registrationOpen: open,
      }));
      if (user && isFirebaseConfigured && resolvedOwnerShareId) {
        await persistLiveShareToCloud(
          user.uid,
          updatedSnapshot,
          resolvedOwnerShareId,
          true
        ).catch(() => undefined);
      }
    },
    [
      urlSession.mode,
      activeTournament,
      user,
      resolvedOwnerShareId,
      updateActiveTournament,
      persistLiveShareToCloud,
    ]
  );

  const handleToggleRegistrationEditsLocked = useCallback(
    async (locked: boolean) => {
      if (urlSession.mode !== 'admin' || !activeTournament) return;
      const updatedSnapshot: Tournament = {
        ...activeTournament,
        registrationEditsLocked: locked,
        updatedAt: new Date().toISOString(),
      };
      updateActiveTournament((prev) => ({
        ...prev,
        registrationEditsLocked: locked,
      }));
      if (user && isFirebaseConfigured && resolvedOwnerShareId) {
        await persistLiveShareToCloud(
          user.uid,
          updatedSnapshot,
          resolvedOwnerShareId,
          true
        ).catch(() => undefined);
      }
    },
    [
      urlSession.mode,
      activeTournament,
      user,
      resolvedOwnerShareId,
      updateActiveTournament,
      persistLiveShareToCloud,
    ]
  );

  const activeLiveShareUrl =
    user && activeLiveShareId
      ? buildLiveTournamentShareUrl(activeLiveShareId)
      : null;

  const handleSaveSharedTournament = () => {
    if (!displayedTournament) return;
    const savedName = displayedTournament.name;
    handleImportTournament(displayedTournament);
    setUrlSession({ tourneyId: null, mode: 'admin', operatorKey: null });
    setSharedPreview(null);
    clearSharedTournamentUrlParams();
    setSavedShareNotice(`Saved "${savedName}" to your device!`);
    window.setTimeout(() => setSavedShareNotice(null), 3500);
  };

  const handleDismissSharedPreview = () => {
    setUrlSession({ tourneyId: null, mode: 'admin', operatorKey: null });
    setSharedPreview(null);
    clearSharedTournamentUrlParams();
    setActiveTab('standings');
  };

  const importJsonFile = async (file: File) => {
    try {
      const text = await readFileAsText(file);
      const parsed = JSON.parse(text) as Partial<Tournament>;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.teams)) {
        setCloudNotice('Invalid tournament backup JSON file.');
        return;
      }
      handleImportTournament(parsed);
      setHasEnteredWorkspace(true);
      setAuthModalOpen(false);
    } catch {
      setCloudNotice('Could not read tournament backup JSON.');
    }
  };

  const handleEmptyImportFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await importJsonFile(file);
  };

  const isAuthenticated = Boolean(user || gmailAccount || discordAccount);
  const splashFadingOut = splashTimerElapsed && authReady;

  // Standalone 16:9 Landscape Broadcast Overlay Mode (#/overlay?id=ID or ?overlay=true&id=ID or ?tourney=ID&mode=overlay)
  // Rendered before authReady so PRISM Live Studio & OBS get an instant transparent canvas with no splash screen, login modal, or toolbars.
  if (urlSession.mode === 'overlay' && urlSession.tourneyId) {
    if (
      overlayCloudStatus === 'ended' ||
      overlayCloudStatus === 'not_found' ||
      overlayCloudStatus === 'error'
    ) {
      const shortOverlayId =
        urlSession.tourneyId.length > 26
          ? `${urlSession.tourneyId.slice(0, 12)}…${urlSession.tourneyId.slice(-10)}`
          : urlSession.tourneyId;
      const heading =
        overlayCloudStatus === 'ended'
          ? 'LIVE BROADCAST ENDED BY ORGANIZER.'
          : overlayCloudStatus === 'error'
            ? 'COULD NOT CONNECT TO LIVE OVERLAY.'
            : 'LIVE TOURNAMENT NOT FOUND OR LINK ENDED.';
      const helperText =
        overlayCloudStatus === 'ended'
          ? 'Ask the organizer to toggle "Live Broadcast: ON" in TournyCalc.'
          : overlayCloudStatus === 'error'
            ? overlayErrorDetail || 'Temporary cloud connection error.'
            : 'Make sure the organizer is signed in with Google, Live Broadcast is ON, and copy a fresh Overlay Link.';
      return (
        <div
          className="flex h-[100dvh] w-full items-center justify-center bg-transparent px-4 text-center text-slate-200"
          data-broadcast-dark="true"
        >
          <div className="max-w-md space-y-2 rounded-xl border border-rose-500/45 bg-[#090b12]/92 px-5 py-4 shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-200">
              {heading}
            </div>
            <div className="text-[11px] text-slate-300 leading-relaxed">
              {helperText}
            </div>
            <div className="font-mono-num text-[10px] text-slate-400">
              Overlay ID: {shortOverlayId}
            </div>
            <button
              type="button"
              onClick={() => setOverlayRetryNonce((n) => n + 1)}
              className="mt-1 inline-flex items-center justify-center rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30 transition-colors"
            >
              Retry Connection
            </button>
          </div>
        </div>
      );
    }
    if (!overlayDisplayedTournament) {
      return (
        <div
          className="flex h-[100dvh] w-full items-center justify-center bg-transparent px-4 text-center text-slate-200"
          data-broadcast-dark="true"
        >
          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-[#070a12]/80 px-5 py-3 text-xs font-bold uppercase tracking-wider text-emerald-200 shadow-xl">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Connecting to Live Broadcast Overlay...</span>
          </div>
        </div>
      );
    }
    const overlayStandings = calculateStandings(overlayDisplayedTournament);
    return (
      <LiveStreamOverlayModal
        isOpen
        standalone
        initialHideHud={overlayHudHiddenFromUrl}
        readOnlyControls={overlayHudHiddenFromUrl}
        onClose={handleDismissSharedPreview}
        tournament={overlayDisplayedTournament}
        standings={overlayStandings}
        overlayState={broadcastOverlayState}
        onChangeOverlayState={handleChangeOverlayState}
        onChangeAliveShape={(shape) => {
          saveAliveShape(shape);
          handleChangeOverlayState({ aliveShape: shape });
        }}
        shareId={urlSession.tourneyId}
        eliminationAlert={activeEliminationAlert}
      />
    );
  }

  if (!authReady) {
    return (
      <>
        <SplashScreen fadingOut={false} />
        <OfflineIndicator />
      </>
    );
  }

  // Team Self-Registration Mode (?tourney=ID&mode=register)
  if (urlSession.mode === 'register' && urlSession.tourneyId) {
    return (
      <>
        {mergedSharedTournament ? (
          <TeamRegistrationView
            tourneyId={urlSession.tourneyId}
            tournament={mergedSharedTournament}
            pendingRegs={remoteRegistrations}
            isOnline={isOnline}
            onRegisteredLocal={(record) => {
              setRemoteRegistrations((prev) => [
                ...prev.filter((r) => r.id !== record.id),
                record,
              ]);
            }}
            onUpdatedLocal={(record) => {
              setRemoteRegistrations((prev) => {
                const exists = prev.some((r) => r.id === record.id);
                if (!exists) return [...prev, record];
                return prev.map((r) => (r.id === record.id ? record : r));
              });
            }}
            onSwitchToViewer={() => {
              setUrlSession({
                tourneyId: urlSession.tourneyId,
                mode: 'view',
                operatorKey: null,
              });
              setActiveTab('standings');
            }}
            onExit={handleDismissSharedPreview}
          />
        ) : (
          <div className="flex h-[100dvh] w-full max-w-none flex-col items-center justify-center bg-[#07040c] px-6 text-center text-slate-100 md:max-w-none">
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121722] p-6 space-y-3">
              <Radio className="mx-auto h-8 w-8 text-amber-400 animate-pulse" />
              <h1 className="font-display text-base font-bold text-slate-100">
                {liveShareMeta.error
                  ? 'Tournament Registration Unavailable'
                  : 'Loading Tournament Lobby...'}
              </h1>
              <p className="text-xs text-slate-400">
                {liveShareMeta.error ||
                  'Connecting to TournyCalc live lobby slots...'}
              </p>
              <button
                type="button"
                onClick={handleDismissSharedPreview}
                className="rounded-xl border border-white/15 bg-[#0B0E14] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                Open TournyCalc Home
              </button>
            </div>
          </div>
        )}
        {!splashRemoved && <SplashScreen fadingOut={splashFadingOut} />}
        <OfflineIndicator />
      </>
    );
  }

  // Shared Live Viewer / Co-Admin Loading & Error State (never blocked by login screen)
  if (isSharedMode && !displayedTournament && urlSession.tourneyId) {
    return (
      <>
        <div className="flex h-[100dvh] w-full max-w-none flex-col items-center justify-center bg-[#07040c] px-6 text-center text-slate-100 md:max-w-none">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121722] p-6 space-y-3">
            <Radio className="mx-auto h-8 w-8 text-emerald-400 animate-pulse" />
            <h1 className="font-display text-base font-bold text-slate-100">
              {liveShareMeta.error
                ? 'Live Tournament Unavailable'
                : urlSession.mode === 'operator'
                  ? 'Connecting Co-Admin Workspace...'
                  : 'Loading Live Points Table...'}
            </h1>
            <p className="text-xs text-slate-400">
              {liveShareMeta.error ||
                'Syncing live standings, squads, and match results...'}
            </p>
            <button
              type="button"
              onClick={handleDismissSharedPreview}
              className="rounded-xl border border-white/15 bg-[#0B0E14] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              Open TournyCalc Home
            </button>
          </div>
        </div>
        {!splashRemoved && <SplashScreen fadingOut={splashFadingOut} />}
        <OfflineIndicator />
      </>
    );
  }

  // Mandatory initial organizer entry phase; once linked or signed in, offline & online usage stay unlocked
  if (!offlineReviewMode && !isSharedMode && ((!isAuthenticated && !offlineUnlocked) || !hasEnteredWorkspace)) {
    return (
      <>
        <AuthSetupModal
          isOpen={true}
          mode="gate"
          initialStep={isAuthenticated ? 'setup' : 'login'}
          externalError={discordRedirectError}
          isOnline={isOnline}
          firebaseUser={user}
          gmailAccount={gmailAccount}
          discordAccount={discordAccount}
          hasExistingTournaments={tournaments.length > 0}
          onClose={() => {}}
          onEnterWorkspace={() => {
            markWorkspaceEntered();
            setOfflineUnlocked(true);
            setHasEnteredWorkspace(true);
            setAuthModalOpen(false);
          }}
          onContinueOffline={
            !isOnline
              ? () => {
                  markWorkspaceEntered();
                  setOfflineUnlocked(true);
                  setHasEnteredWorkspace(true);
                }
              : undefined
          }
          onLinkGmailAccount={handleLinkGmailAccount}
          onLoginDiscordAccount={handleLoginDiscordAccount}
          onCompleteDataSetup={handleCompleteDataSetup}
          onImportBackupFile={(file) => void importJsonFile(file)}
          onSignOutAll={() => void handleSignOutAll()}
        />
        {!splashRemoved && <SplashScreen fadingOut={splashFadingOut} />}
        <OfflineIndicator />
      </>
    );
  }

  const mobileBottomTabs: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = isViewOnly
    ? [
        { id: 'standings', label: 'Table', icon: Trophy },
        ...(displayedTournament?.format === 'clash_squad'
          ? [{ id: 'bracket' as const, label: '4v4', icon: GitBranch }]
          : [{ id: 'matches' as const, label: 'Matches', icon: Calculator }]),
        { id: 'mvp', label: 'MVP', icon: Award },
        { id: 'teams', label: 'Slots', icon: Users },
      ]
    : [
        { id: 'standings', label: 'Table', icon: Trophy },
        ...(displayedTournament?.format === 'clash_squad'
          ? [{ id: 'bracket' as const, label: '4v4', icon: GitBranch }]
          : [{ id: 'matches' as const, label: 'Matches', icon: Calculator }]),
        ...(displayedTournament?.format === 'multi_group'
          ? [{ id: 'groups' as const, label: 'Groups', icon: Layers }]
          : []),
        { id: 'mvp', label: 'MVP', icon: Award },
        { id: 'teams', label: 'Slots', icon: Users },
        ...(isOwnerMode && displayedTournament?.format !== 'clash_squad'
          ? [{ id: 'rules' as const, label: 'Rules', icon: SlidersHorizontal }]
          : []),
        { id: 'poster', label: 'Poster', icon: ImageIcon },
      ];

  const showWizardOverlay =
    isOwnerMode && (wizardOpen || (!displayedTournament && !isSharedMode));

  return (
    <>
      {uiMode === 'liquid' && (
        <div aria-hidden="true" className="tc-liquid-canvas">
          <div className="tc-liquid-orb tc-liquid-orb-amber" />
          <div className="tc-liquid-orb tc-liquid-orb-orange" />
          <div className="tc-liquid-orb tc-liquid-orb-violet" />
          <div className="tc-liquid-orb tc-liquid-orb-cyan" />
        </div>
      )}
      <ViewportModeContext.Provider value={viewportContextValue}>
      <div
        className={`tc-app-shell relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#07040c] text-slate-100 ${
          isMobileMode
            ? 'mx-auto max-w-[430px] border-x border-[#2d1b4e]/60 shadow-2xl'
            : 'max-w-none md:max-w-none'
        }`}
      >
      <input
        ref={emptyImportInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleEmptyImportFile}
        className="hidden"
      />

      <Sidebar
        tournaments={tournaments}
        activeTournament={displayedTournament ?? activeTournament}
        activeTab={activeTab}
        roleMode={effectiveRoleMode}
        uiMode={uiMode}
        onChangeUiMode={handleChangeUiMode}
        viewportMode={viewportMode}
        onChangeViewportMode={handleChangeViewportMode}
        user={user}
        gmailAccount={gmailAccount}
        discordAccount={discordAccount}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectTournament={(id) => {
          setUrlSession({ tourneyId: null, mode: 'admin', operatorKey: null });
          setSharedPreview(null);
          clearSharedTournamentUrlParams();
          setActiveTournamentId(id);
          setWizardOpen(false);
        }}
        onSelectTab={(tab) => {
          if (isViewOnly && (tab === 'groups' || tab === 'rules' || tab === 'poster')) {
            setActiveTab('standings');
            return;
          }
          if (isCoAdminActive && tab === 'rules') {
            setActiveTab('standings');
            return;
          }
          setActiveTab(tab);
          setWizardOpen(false);
        }}
        onOpenSetupWizard={() => setWizardOpen(true)}
        onOpenConnectBot={() => setConnectBotModalOpen(true)}
        onDuplicateTournament={handleDuplicateTournament}
        onDeleteTournament={handleRequestDeleteTournament}
        onLoadSample={() => {
          setUrlSession({ tourneyId: null, mode: 'admin', operatorKey: null });
          setSharedPreview(null);
          clearSharedTournamentUrlParams();
          handleLoadSample();
          setWizardOpen(false);
        }}
        onOpenAuthSetup={handleOpenAuthSetup}
        onSignOut={handleSignOutAll}
      />

      {showWizardOverlay ? (
        <TournamentSetupWizard
          existingTournaments={tournaments}
          ownerId={activeOwnerId}
          organizerName={
            discordAccount?.globalName ||
            discordAccount?.username ||
            gmailAccount?.displayName ||
            user?.displayName ||
            'D.A.G ESPORTS'
          }
          canCancel={Boolean(displayedTournament)}
          onCancel={() => setWizardOpen(false)}
          onCompleteWizard={handleCompleteWizard}
          onCloneExisting={handleCloneFromWizard}
          onLoadSample={() => {
            setUrlSession({ tourneyId: null, mode: 'admin', operatorKey: null });
            setSharedPreview(null);
            clearSharedTournamentUrlParams();
            handleLoadSample();
            setWizardOpen(false);
          }}
          onTriggerRestoreJson={() => emptyImportInputRef.current?.click()}
        />
      ) : (
        <div className="relative z-10 flex min-w-0 flex-1 min-h-0 flex-col overflow-hidden">
          {/* Fixed Two-Row Mobile Top Bar Contract */}
          <header
            className={`tc-header sticky top-0 shrink-0 z-30 flex w-full flex-col gap-2 rounded-none border-b border-white/[0.08] bg-[#0B0E14] px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] ${
              isMobileMode
                ? ''
                : 'md:pl-[max(1rem,env(safe-area-inset-left))] md:pr-[max(1rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))]'
            }`}
          >
            {/* Row 1: Navigation, Breadcrumb & Primary Tournament Actions */}
            <div className="flex w-full min-w-0 items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                  className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/5 shrink-0 touch-manipulation"
                >
                  <Menu className="h-4 w-4" />
                </button>

                {displayedTournament ? (
                  <nav
                    aria-label="Breadcrumb"
                    className="flex min-w-0 flex-1 items-center gap-2 text-xs overflow-hidden"
                  >
                    <span className="hidden min-[430px]:inline truncate font-medium text-slate-200 max-w-[45%]">
                      {displayedTournament.name}
                    </span>
                    <span className="hidden min-[430px]:inline text-slate-600 shrink-0">
                      /
                    </span>
                    <span className="flex-1 min-w-0 truncate font-semibold text-amber-400">
                      {TAB_LABELS[activeTab]}
                    </span>
                  </nav>
                ) : (
                  <span className="flex-1 min-w-0 truncate text-xs font-medium text-slate-400">
                    No Active Tournament
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleChangeViewportMode(
                      isMobileMode ? 'desktop' : 'mobile'
                    )
                  }
                  title={
                    isMobileMode
                      ? 'Switch to Desktop widescreen mode'
                      : 'Switch to Mobile layout mode'
                  }
                  aria-label={
                    isMobileMode
                      ? 'Switch to Desktop layout'
                      : 'Switch to Mobile layout'
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                    isMobileMode
                      ? 'border-sky-500/40 bg-sky-500/12 text-sky-300 hover:bg-sky-500/20'
                      : 'border-white/10 bg-[#121722] text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {isMobileMode ? (
                    <Smartphone className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Monitor className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className={isMobileMode ? 'hidden' : 'hidden md:inline'}>
                    {isMobileMode ? 'Mobile' : 'Desktop'}
                  </span>
                </button>
                {isViewOnly ? (
                  <button
                    type="button"
                    onClick={handleSaveSharedTournament}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>Save</span>
                  </button>
                ) : isCoAdminActive ? (
                  displayedTournament && (
                    <button
                      type="button"
                      onClick={handleAddMatch}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>
                        {displayedTournament.format === 'clash_squad'
                          ? '4v4'
                          : 'Match'}
                      </span>
                    </button>
                  )
                ) : (
                  activeTournament && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleOpenShareLinks()}
                        title="Share Co-Admin, Registration & Live Viewer links"
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
                      >
                        <Link2 className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Share
                          <span className="hidden min-[390px]:inline"> Links</span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleRequestDeleteTournament(activeTournament.id)
                        }
                        title="Delete active tournament"
                        aria-label={`Delete ${activeTournament.name}`}
                        className="inline-flex items-center justify-center rounded-lg border border-rose-500/25 bg-[#121722] p-2 text-xs font-medium text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-colors shrink-0 touch-manipulation"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleAddMatch}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>
                          {activeTournament.format === 'clash_squad'
                            ? '4v4'
                            : 'Match'}
                        </span>
                      </button>
                    </>
                  )
                )}
              </div>
            </div>

            {/* Row 2: Online / Role Status, Install App, Organizer Discord Profile & Bot Controls */}
            <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-1.5">
              <div className="flex flex-wrap items-center gap-2 min-w-0 shrink-0">
                {urlSession.mode === 'operator' ? (
                  operatorAuthState === 'revoked' ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[10px] font-bold text-rose-300 whitespace-nowrap shrink-0">
                      <ShieldAlert className="h-3 w-3 shrink-0" />
                      <span>KEY REVOKED</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border border-purple-400/45 bg-gradient-to-r from-purple-500/25 to-amber-500/20 px-2 py-1 text-[10px] font-bold text-amber-200 whitespace-nowrap shrink-0">
                      <ShieldCheck className="h-3 w-3 text-purple-300 shrink-0" />
                      <span>CO-ADMIN</span>
                    </span>
                  )
                ) : isViewOnly ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300 whitespace-nowrap shrink-0">
                    <Eye className="h-3 w-3 shrink-0" />
                    <span>LIVE VIEW ONLY</span>
                  </span>
                ) : (
                  <span
                    title={
                      isOnline
                        ? 'Online — Auto-update active'
                        : 'Offline — Loaded from cache'
                    }
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                      isOnline
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isOnline ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                      }`}
                    />
                    <span>{isOnline ? 'Online' : 'Offline'}</span>
                  </span>
                )}

                <PWAInstallButton />

                {displayedTournament && (
                  <button
                    type="button"
                    onClick={() => setLiveOverlayOpen(true)}
                    title="Live Stream Broadcast Overlay (Green Screen & Lower-Third)"
                    aria-label="Live Stream Overlay"
                    className="inline-flex items-center gap-1 rounded-md border border-purple-400/40 bg-purple-500/15 px-2 py-1 text-[10px] font-bold text-purple-200 hover:bg-purple-500/25 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
                  >
                    <Tv className="h-3 w-3 shrink-0 text-purple-300" />
                    <span>Overlay</span>
                  </button>
                )}

                <span
                  aria-hidden="true"
                  className="tc-cyber-telemetry"
                >
                  {isOnline ? 'SYS.LIVE // SYNCED' : 'SYS.LOCAL // READY'}
                </span>
              </div>

              {isOwnerMode && (
                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  {discordAccount ? (
                    <button
                      type="button"
                      onClick={() => handleOpenAuthSetup('login')}
                      title={`Discord: ${discordAccount.globalName || discordAccount.username} (ID: ${discordAccount.discordId}) — Tap to open Discord Login / Account`}
                      aria-label={`Open Discord Login / Account for ${discordAccount.globalName || discordAccount.username}`}
                      className="inline-flex max-w-[12.5rem] items-center gap-1.5 rounded-full border border-[#5865F2]/50 bg-[#5865F2]/15 py-0.5 pl-1 pr-2.5 text-left text-slate-100 hover:bg-[#5865F2]/25 active:scale-[0.98] transition-colors shrink-0 touch-manipulation cursor-pointer"
                    >
                      <img
                        src={discordAccount.avatarUrl}
                        alt={discordAccount.globalName || discordAccount.username}
                        className="h-6 w-6 rounded-full object-cover border border-[#5865F2]/70 shrink-0"
                      />
                      <span className="min-w-0 flex flex-col leading-tight">
                        <span className="truncate text-[11px] font-semibold">
                          {discordAccount.globalName || discordAccount.username}
                        </span>
                        <span className="truncate font-mono text-[9px] text-indigo-300/90">
                          ID: {discordAccount.discordId}
                        </span>
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenAuthSetup('login')}
                      title="Login with Discord"
                      aria-label="Login with Discord"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#5865F2] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#4752C4] active:scale-[0.98] transition-colors whitespace-nowrap shrink-0 touch-manipulation cursor-pointer"
                    >
                      <LogIn className="h-3 w-3 shrink-0" />
                      <span>Discord</span>
                    </button>
                  )}

                  {activeTournament && (
                    <button
                      type="button"
                      onClick={() => setConnectBotModalOpen(true)}
                      title="Connect Your Bot"
                      aria-label="Connect Your Bot"
                      className="inline-flex items-center justify-center rounded-lg border border-[#5865F2]/40 bg-[#5865F2]/15 p-1.5 text-xs font-medium text-[#A5AEFF] hover:bg-[#5865F2]/25 transition-colors shrink-0 touch-manipulation"
                    >
                      <Bot className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </header>

        {cloudNotice && (
          <div className="shrink-0 mx-auto mt-2 flex w-[calc(100%-1.5rem)] items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <span className="min-w-0 break-words">{cloudNotice}</span>
            <button
              type="button"
              onClick={() => setCloudNotice(null)}
              className="text-rose-300 hover:text-white shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {savedShareNotice && (
          <div className="shrink-0 mx-auto mt-2 flex w-[calc(100%-1.5rem)] items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            <span className="flex items-center gap-2 min-w-0 break-words">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>{savedShareNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setSavedShareNotice(null)}
              className="text-emerald-300 hover:text-white shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Fixed-Viewport Main Workspace Content */}
        <main
          className={`flex flex-1 min-h-0 w-full max-w-full flex-col overflow-hidden ${
            activeTab === 'poster'
              ? 'p-0'
              : isMobileMode
                ? 'px-3 py-2'
                : 'px-3 py-2 md:px-4 md:py-3 lg:px-8'
          }`}
        >
          {urlSession.mode === 'operator' && operatorAuthState === 'revoked' && (
            <div className="shrink-0 mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-500/45 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
                <span className="min-w-0">
                  Co-Admin key revoked or invalid. Switched to Read-Only Live View.
                </span>
              </div>
              <button
                type="button"
                onClick={handleDismissSharedPreview}
                className="rounded-lg border border-rose-400/35 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20 shrink-0"
              >
                Exit
              </button>
            </div>
          )}

          {sharedPreview && (
            <div
              className={`shrink-0 mb-2 rounded-xl border p-2.5 shadow-lg ${
                isCoAdminActive
                  ? 'border-purple-500/45 bg-gradient-to-r from-purple-500/15 via-amber-500/10 to-[#121722]'
                  : liveShareIdFromUrl
                    ? 'border-emerald-500/45 bg-gradient-to-r from-emerald-500/15 via-emerald-500/10 to-[#121722]'
                    : 'border-amber-500/45 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-[#121722]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleSaveSharedTournament}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left group"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-950 ${
                      isCoAdminActive
                        ? 'bg-purple-400'
                        : liveShareIdFromUrl
                          ? 'bg-emerald-500'
                          : 'bg-amber-500'
                    }`}
                  >
                    {isCoAdminActive ? (
                      <ShieldCheck className="h-4 w-4" />
                    ) : liveShareIdFromUrl ? (
                      !isOnline || liveShareMeta.fromCache ? (
                        <WifiOff className="h-4 w-4" />
                      ) : (
                        <Radio className="h-4 w-4 animate-pulse" />
                      )
                    ) : (
                      <BookmarkPlus className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-[11px] font-bold truncate ${
                        isCoAdminActive
                          ? 'text-purple-200'
                          : liveShareIdFromUrl
                            ? 'text-emerald-300'
                            : 'text-amber-300'
                      }`}
                    >
                      {isCoAdminActive
                        ? isFirebaseConfigured
                          ? 'CO-ADMIN LIVE ACCESS — Match Scores, MVP, Slots & Posters Sync Live'
                          : 'CO-ADMIN OFFLINE / LOCAL MODE — Changes Saved Locally'
                        : liveShareIdFromUrl
                          ? liveShareMeta.error
                            ? liveShareMeta.error
                            : liveShareMeta.isPaused
                              ? 'Live Stream Paused — Showing Last Sync'
                              : !isOnline || liveShareMeta.fromCache
                                ? 'LIVE Cached Offline — Tap to Save Copy'
                                : 'LIVE Auto-Updating Table — Tap to Save Copy'
                          : 'Viewing Offline Snapshot — Tap to Save to Device'}
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">
                      {sharedPreview.name} ({displayedTournament?.teams.length ?? sharedPreview.teams.length} squads)
                      {liveShareIdFromUrl && liveShareMeta.updatedAt
                        ? ` · Synced ${new Date(liveShareMeta.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                        : ''}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={handleDismissSharedPreview}
                  aria-label="Exit shared tournament preview"
                  className="rounded-lg border border-white/10 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white shrink-0"
                >
                  Exit
                </button>
              </div>
            </div>
          )}

          {displayedTournament && (
            <div
              key={`${displayedTournament.id}-${activeTab}`}
              className={`flex flex-1 min-h-0 w-full flex-col overflow-hidden ${
                tabSlideDir === 'forward'
                  ? 'tc-tab-enter-forward'
                  : tabSlideDir === 'backward'
                    ? 'tc-tab-enter-backward'
                    : ''
              }`}
            >
              {activeTab === 'standings' && (
                <StandingsView
                  tournament={displayedTournament}
                  standings={standings}
                  gmailAccount={gmailAccount}
                  discordAccount={discordAccount}
                  cloudEmail={user?.email ?? null}
                  isSharedPreview={isSharedMode}
                  readOnly={isViewOnly}
                  canLiveShare={Boolean(user)}
                  activeLiveShareUrl={activeLiveShareUrl}
                  discordSync={isOwnerMode ? discordSync : null}
                  verifiedTeams={isOwnerMode ? verifiedTeams : []}
                  teamsPerGroupLimit={botTeamsPerGroupLimit}
                  selectedDiscordGroupKey={isOwnerMode ? selectedDiscordGroupKey : null}
                  isSyncingDiscord={isSyncingDiscord}
                  discordSyncError={discordSyncError}
                  discordSyncNotice={discordSyncNotice}
                  onSyncDiscordSlots={
                    isOwnerMode ? () => void handleSyncLiveDiscordSlots() : undefined
                  }
                  onSelectDiscordGroup={
                    isOwnerMode ? handleSelectDiscordGroup : undefined
                  }
                  onOpenConnectBot={
                    isOwnerMode ? () => setConnectBotModalOpen(true) : undefined
                  }
                  onOpenQuickPaste={
                    isOwnerMode ? () => setQuickPasteModalOpen(true) : undefined
                  }
                  onCreateSubGroup={
                    isOwnerMode ? handleCreateSubGroup : undefined
                  }
                  onAutoGenerateSubGroups={
                    isOwnerMode ? handleAutoGenerateSubGroups : undefined
                  }
                  onEnableLiveShare={handleEnableLiveShare}
                  onDisableLiveShare={handleDisableLiveShare}
                  onOpenShareLinks={
                    isOwnerMode ? () => void handleOpenShareLinks() : undefined
                  }
                  onRequestCloudSignIn={() => handleOpenAuthSetup('login')}
                  onNavigateTab={setActiveTab}
                  onSelectGroup={handleSelectGroup}
                  onImportTournament={handleImportTournament}
                />
              )}

              {activeTab === 'matches' && (
                <MatchEntryView
                  tournament={displayedTournament}
                  activeMatchId={activeMatchId}
                  readOnly={isViewOnly}
                  discordAccount={discordAccount}
                  discordSync={isOwnerMode ? discordSync : null}
                  verifiedTeams={isOwnerMode ? verifiedTeams : []}
                  teamsPerGroupLimit={botTeamsPerGroupLimit}
                  selectedDiscordGroupKey={isOwnerMode ? selectedDiscordGroupKey : null}
                  isSyncingDiscord={isSyncingDiscord}
                  discordSyncError={discordSyncError}
                  discordSyncNotice={discordSyncNotice}
                  onSyncDiscordSlots={
                    isOwnerMode ? () => void handleSyncLiveDiscordSlots() : undefined
                  }
                  onSelectDiscordGroup={
                    isOwnerMode ? handleSelectDiscordGroup : undefined
                  }
                  onOpenConnectBot={
                    isOwnerMode ? () => setConnectBotModalOpen(true) : undefined
                  }
                  onOpenQuickPaste={
                    isOwnerMode ? () => setQuickPasteModalOpen(true) : undefined
                  }
                  onCreateSubGroup={
                    isOwnerMode ? handleCreateSubGroup : undefined
                  }
                  onAutoGenerateSubGroups={
                    isOwnerMode ? handleAutoGenerateSubGroups : undefined
                  }
                  onRequestCloudSignIn={() => handleOpenAuthSetup('login')}
                  onSelectMatch={setActiveMatchId}
                  onSelectGroup={handleSelectGroup}
                  onAddMatch={handleAddMatch}
                  onDeleteMatch={handleDeleteMatch}
                  onUpdateMatchMap={handleUpdateMatchMap}
                  onUpdateEntry={handleUpdateEntry}
                  onUpdateEntries={handleUpdateMatchEntries}
                  onClearMatch={handleClearMatch}
                  onQuickCreateTeam={handleQuickCreateTeam}
                  onSquadEliminated={handleTriggerEliminationAlert}
                  externalAliveShape={broadcastOverlayState.aliveShape}
                  onAliveTrackerSync={handleAliveTrackerSync}
                />
              )}

              {!isViewOnly && activeTab === 'groups' && (
                <MultiGroupView
                  tournament={displayedTournament}
                  onUpdateTournament={updateWorkspaceTournament}
                  onNavigateStandings={() => setActiveTab('standings')}
                  onNavigateMatches={(groupId) => {
                    handleSelectGroup(groupId);
                    setActiveTab('matches');
                  }}
                />
              )}

              {activeTab === 'bracket' && (
                <BracketView
                  tournament={displayedTournament}
                  readOnly={isViewOnly}
                  onUpdateBracket={handleUpdateBracket}
                />
              )}

              {activeTab === 'mvp' && (
                <MvpLeaderboardView
                  tournament={displayedTournament}
                  readOnly={isViewOnly}
                  onUpdatePlayerRole={isViewOnly ? undefined : handleUpdatePlayerRole}
                />
              )}

              {activeTab === 'teams' && (
                <TeamsView
                  tournament={displayedTournament}
                  readOnly={isViewOnly}
                  isCoAdmin={isCoAdminActive}
                  discordAccount={discordAccount}
                  discordSync={isOwnerMode ? discordSync : null}
                  verifiedTeams={isOwnerMode ? verifiedTeams : []}
                  teamsPerGroupLimit={botTeamsPerGroupLimit}
                  selectedDiscordGroupKey={isOwnerMode ? selectedDiscordGroupKey : null}
                  isSyncingDiscord={isSyncingDiscord}
                  isRebalancingDiscord={isRebalancingDiscord}
                  discordSyncError={discordSyncError}
                  discordSyncNotice={discordSyncNotice}
                  onSyncDiscordSlots={
                    isOwnerMode ? () => void handleSyncLiveDiscordSlots() : undefined
                  }
                  onSelectDiscordGroup={
                    isOwnerMode ? handleSelectDiscordGroup : undefined
                  }
                  onOpenConnectBot={
                    isOwnerMode ? () => setConnectBotModalOpen(true) : undefined
                  }
                  onOpenQuickPaste={
                    isOwnerMode ? () => setQuickPasteModalOpen(true) : undefined
                  }
                  onRebalanceGroups={
                    isOwnerMode ? () => void handleRebalanceGroups() : undefined
                  }
                  onRemoveVerifiedTeam={
                    isOwnerMode
                      ? (teamId) => void handleRemoveVerifiedTeam(teamId)
                      : undefined
                  }
                  onSelectGroup={handleSelectGroup}
                  onCreateSubGroup={
                    isOwnerMode ? handleCreateSubGroup : undefined
                  }
                  onAutoGenerateSubGroups={
                    isOwnerMode ? handleAutoGenerateSubGroups : undefined
                  }
                  onRequestCloudSignIn={() => handleOpenAuthSetup('login')}
                  onOpenShareLinks={
                    isOwnerMode ? () => void handleOpenShareLinks() : undefined
                  }
                  onUpdateTeams={handleUpdateTeams}
                  onUpdateTournamentMeta={handleUpdateTournamentMeta}
                  onMoveTeamGroup={handleMoveTeamGroup}
                  onUpdateTournament={updateWorkspaceTournament}
                  onNavigateMatches={(groupId) => {
                    handleSelectGroup(groupId);
                    setActiveTab('matches');
                  }}
                  onNavigateStandings={() => setActiveTab('standings')}
                  onDeleteTournament={handleRequestDeleteTournament}
                />
              )}

              {isOwnerMode && activeTab === 'rules' && (
                <RulesView
                  tournament={displayedTournament}
                  onUpdateRules={handleUpdateRules}
                  onUpdateChampionRushTarget={handleUpdateChampionRushTarget}
                />
              )}

              {!isViewOnly && activeTab === 'poster' && (
                <PosterStudioView
                  tournament={displayedTournament}
                  standings={standings}
                  onUpdatePoster={handleUpdatePoster}
                  onUpdatePosterOverrides={handleUpdatePosterOverrides}
                  onUpdateTeamLogo={handleUpdateTeamLogo}
                  onResetScoresOnly={handleResetScoresOnly}
                  onOpenLiveOverlay={() => setLiveOverlayOpen(true)}
                />
              )}
            </div>
          )}
        </main>

        {/* Fixed Mobile Bottom Navigation Bar with Sliding Fluid Pill & Safe Area Inset */}
        {displayedTournament && (() => {
          const activeBottomTabIndex = mobileBottomTabs.findIndex(
            (t) => t.id === activeTab
          );
          return (
            <nav
              aria-label="Workspace navigation"
              className={`tc-bottom-nav sticky bottom-0 shrink-0 z-30 w-full rounded-none border-t border-white/[0.08] bg-[#0F131C] px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] pl-[max(0.375rem,env(safe-area-inset-left))] pr-[max(0.375rem,env(safe-area-inset-right))] ${
                isMobileMode
                  ? ''
                  : 'md:pt-2 md:pb-[max(0.6rem,env(safe-area-inset-bottom))] md:pl-[max(1rem,env(safe-area-inset-left))] md:pr-[max(1rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))]'
              }`}
            >
              <div
                className="tc-bottom-nav-grid relative grid items-center"
                style={
                  {
                    '--tc-tab-count': mobileBottomTabs.length,
                    '--tc-tab-index': Math.max(0, activeBottomTabIndex),
                  } as React.CSSProperties
                }
              >
                {activeBottomTabIndex >= 0 && (
                  <div
                    aria-hidden="true"
                    className="tc-bottom-pill-track pointer-events-none absolute inset-y-0 left-0 z-0"
                  >
                    <div className="tc-bottom-pill-inner mx-0.5 h-full" />
                  </div>
                )}

                {mobileBottomTabs.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`tc-bottom-tab relative z-10 flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-[14px] py-1.5 px-1 select-none touch-manipulation ${
                        isMobileMode
                          ? ''
                          : 'md:flex-row md:gap-2 md:py-2.5 md:px-3'
                      } ${
                        isActive
                          ? 'tc-bottom-tab-active text-amber-400'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="tc-bottom-tab-icon h-4 w-4 shrink-0" />
                      <span
                        className={`tc-bottom-tab-label w-full truncate text-center text-[10px] font-medium leading-tight ${
                          isMobileMode ? '' : 'md:w-auto md:text-xs'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>
          );
        })()}
      </div>
      )}

      {/* Unified 3-Mode Share Links Modal (Owner) */}
      {isOwnerMode && activeTournament && (
        <ShareLinksModal
          isOpen={shareLinksModalOpen}
          onClose={() => setShareLinksModalOpen(false)}
          tournament={activeTournament}
          standings={standings}
          shareId={resolvedOwnerShareId}
          operatorKey={activeTournament.operatorKey || generateOperatorKey()}
          isOwner={isOwnerMode}
          hasCloudLiveShare={Boolean(user && activeLiveShareId && isFirebaseConfigured)}
          isFirebaseReady={isFirebaseConfigured && Boolean(user)}
          onRegenerateOperatorKey={handleRegenerateOperatorKey}
          onToggleRegistrationOpen={handleToggleRegistrationOpen}
          onToggleRegistrationEditsLocked={handleToggleRegistrationEditsLocked}
          isBroadcastLive={isActiveBroadcastLive}
          onToggleBroadcastLive={handleToggleLiveBroadcast}
          overlayPublishStatus={overlayPublishStatus}
          canPublishOverlay={Boolean(user && isFirebaseConfigured)}
          onRequestSignIn={() => {
            setShareLinksModalOpen(false);
            handleOpenAuthSetup('login');
          }}
          onSyncLiveNow={async () => {
            return handleSyncLiveOverlayNow();
          }}
        />
      )}

      {/* Delete Tournament Confirmation Modal */}
      {pendingDeleteTournament && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-tournament-title"
          onClick={() => setPendingDeleteId(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-white/10 bg-[#121722] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="delete-tournament-title"
                  className="font-display text-base font-bold text-slate-100"
                >
                  Delete Tournament?
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  This will permanently delete{' '}
                  <span className="font-semibold text-slate-200">
                    {pendingDeleteTournament.name}
                  </span>{' '}
                  and all of its match scores, squad rosters, and poster settings
                  {user ? ' from your local draft and Cloud Sync account' : ''}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingDeleteId(null)}
                aria-label="Close confirmation dialog"
                className="rounded-md p-1 text-slate-500 hover:bg-white/10 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteId(null)}
                className="rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.06] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteTournament()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Connect Your Bot Multi-Organizer Setup Modal */}
      {isOwnerMode && activeTournament && (
        <ConnectBotModal
          isOpen={connectBotModalOpen}
          onClose={() => setConnectBotModalOpen(false)}
          tournamentId={activeTournament.id}
          tournamentName={activeTournament.name}
          storageUserId={cloudStorageUserId}
          discordAccount={discordAccount}
          onOpenAuthModal={() => {
            setConnectBotModalOpen(false);
            handleOpenAuthSetup('login');
          }}
          onSyncNow={() => void handleSyncLiveDiscordSlots()}
          onConfigSaved={(cfg) => {
            setBotTeamsPerGroupLimit(cfg.teamsPerGroupLimit);
          }}
        />
      )}

      {/* Quick Paste Team List Backup Modal */}
      {isOwnerMode && activeTournament && (
        <QuickPasteTeamsModal
          isOpen={quickPasteModalOpen}
          onClose={() => setQuickPasteModalOpen(false)}
          tournamentName={activeTournament.name}
          existingTeamNames={verifiedTeams.map((t) => t.teamName)}
          teamsPerGroupLimit={botTeamsPerGroupLimit}
          onImportTeams={handleQuickPasteImport}
        />
      )}

      {/* Login & Data Setup Phase Modal */}
      <AuthSetupModal
        isOpen={authModalOpen}
        mode="modal"
        initialStep={authModalStep}
        externalError={discordRedirectError}
        isOnline={isOnline}
        firebaseUser={user}
        gmailAccount={gmailAccount}
        discordAccount={discordAccount}
        hasExistingTournaments={tournaments.length > 0}
        onClose={() => setAuthModalOpen(false)}
        onEnterWorkspace={() => {
          markWorkspaceEntered();
          setOfflineUnlocked(true);
          setHasEnteredWorkspace(true);
          setAuthModalOpen(false);
        }}
        onLinkGmailAccount={handleLinkGmailAccount}
        onLoginDiscordAccount={handleLoginDiscordAccount}
        onCompleteDataSetup={handleCompleteDataSetup}
        onImportBackupFile={(file) => void importJsonFile(file)}
        onSignOutAll={() => void handleSignOutAll()}
      />
      {!splashRemoved && <SplashScreen fadingOut={splashFadingOut} />}
      <OfflineIndicator />
      {!liveOverlayOpen && (
        <SquadEliminatedToast alert={activeEliminationAlert} placement="app" />
      )}
      </div>
      {displayedTournament && (
        <LiveStreamOverlayModal
          isOpen={liveOverlayOpen}
          onClose={() => setLiveOverlayOpen(false)}
          tournament={displayedTournament}
          standings={standings}
          overlayState={broadcastOverlayState}
          onChangeOverlayState={handleChangeOverlayState}
          onChangeAliveShape={(shape) => {
            saveAliveShape(shape);
            handleChangeOverlayState({ aliveShape: shape });
          }}
          shareId={overlayShareId || undefined}
          isBroadcastLive={isActiveBroadcastLive}
          onToggleBroadcastLive={isOwnerMode ? handleToggleLiveBroadcast : undefined}
          overlayPublishStatus={isOwnerMode ? overlayPublishStatus : undefined}
          canPublishOverlay={Boolean(user && isFirebaseConfigured)}
          onRequestSignIn={() => {
            setLiveOverlayOpen(false);
            handleOpenAuthSetup('login');
          }}
          onSyncOverlayBeforeCopy={
            isOwnerMode ? () => handleSyncLiveOverlayNow() : undefined
          }
          eliminationAlert={activeEliminationAlert}
        />
      )}
      </ViewportModeContext.Provider>
    </>
  );
}
