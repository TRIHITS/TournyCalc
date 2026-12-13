export interface DiscordOrganizerAccount {
  discordId: string;
  username: string;
  globalName?: string;
  avatarUrl: string;
  isGuest: boolean;
  loggedInAt: string;
}

export const DISCORD_APP_CLIENT_ID = '1581011037455515832';

const DISCORD_ACCOUNT_KEY = 'dag_discord_organizer_v1';
const DISCORD_CHANNEL_MAP_KEY = 'dag_discord_bot_channels_v1';
const DISCORD_PENDING_STATE_KEY = 'dag_discord_oauth_pending_state_v1';
const DISCORD_REDIRECT_RESULT_KEY = 'dag_discord_redirect_result_v1';
const DISCORD_BROADCAST_CHANNEL = 'dag_discord_oauth_v1';

export function getDiscordCallbackUrl(): string {
  if (typeof window === 'undefined') return '/auth-callback.html';
  const pathname = window.location.pathname || '/';
  if (pathname === '/TournyCalc' || pathname.startsWith('/TournyCalc/')) {
    return `${window.location.origin}/TournyCalc/auth-callback.html`;
  }
  return `${window.location.origin}/auth-callback.html`;
}

export function loadStoredDiscordAccount(): DiscordOrganizerAccount | null {
  try {
    const raw = localStorage.getItem(DISCORD_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DiscordOrganizerAccount>;
    if (!parsed.discordId || !parsed.username) return null;
    const safeId = String(parsed.discordId).replace(/[^a-zA-Z0-9_-]/g, '');
    if (parsed.isGuest || safeId.startsWith('guest_')) {
      localStorage.removeItem(DISCORD_ACCOUNT_KEY);
      return null;
    }
    return {
      discordId: safeId,
      username: String(parsed.username),
      globalName: parsed.globalName ? String(parsed.globalName) : undefined,
      avatarUrl:
        typeof parsed.avatarUrl === 'string' && parsed.avatarUrl
          ? parsed.avatarUrl
          : buildDiscordAvatarUrl({ id: safeId }),
      isGuest: false,
      loggedInAt: parsed.loggedInAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveStoredDiscordAccount(
  account: DiscordOrganizerAccount | null
): void {
  try {
    if (!account) {
      localStorage.removeItem(DISCORD_ACCOUNT_KEY);
      return;
    }
    localStorage.setItem(DISCORD_ACCOUNT_KEY, JSON.stringify(account));
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedBotChannelId(
  discordId: string,
  tournamentId: string
): string {
  try {
    const raw = localStorage.getItem(DISCORD_CHANNEL_MAP_KEY);
    if (!raw) return '';
    const map = JSON.parse(raw) as Record<string, string>;
    return map[`${discordId}::${tournamentId}`] ?? map[discordId] ?? '';
  } catch {
    return '';
  }
}

export function saveBotChannelId(
  discordId: string,
  tournamentId: string,
  channelId: string
): void {
  try {
    const raw = localStorage.getItem(DISCORD_CHANNEL_MAP_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    const cleaned = channelId.replace(/\D/g, '').slice(0, 24);
    if (cleaned) {
      map[`${discordId}::${tournamentId}`] = cleaned;
      map[discordId] = cleaned;
    } else {
      delete map[`${discordId}::${tournamentId}`];
    }
    localStorage.setItem(DISCORD_CHANNEL_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function createOAuthStateToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function storePendingOAuthState(state: string): void {
  try {
    sessionStorage.setItem(DISCORD_PENDING_STATE_KEY, state);
    sessionStorage.removeItem(DISCORD_REDIRECT_RESULT_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
  try {
    localStorage.setItem(DISCORD_PENDING_STATE_KEY, state);
  } catch {
    // Ignore localStorage errors
  }
}

function readPendingOAuthState(): string {
  try {
    const s = sessionStorage.getItem(DISCORD_PENDING_STATE_KEY);
    if (s) return s;
  } catch {
    // Ignore
  }
  try {
    return localStorage.getItem(DISCORD_PENDING_STATE_KEY) || '';
  } catch {
    return '';
  }
}

function clearPendingOAuthState(): void {
  try {
    sessionStorage.removeItem(DISCORD_PENDING_STATE_KEY);
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(DISCORD_PENDING_STATE_KEY);
  } catch {
    // Ignore
  }
}

export function buildDiscordAvatarUrl(user: {
  id: string;
  avatar?: string | null;
  discriminator?: string;
}): string {
  if (user.avatar) {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
  }
  try {
    const idx = Number((BigInt(user.id) >> BigInt(22)) % BigInt(6));
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  } catch {
    const fallbackIdx = Number(user.discriminator || 0) % 5;
    return `https://cdn.discordapp.com/embed/avatars/${Number.isFinite(fallbackIdx) ? fallbackIdx : 0}.png`;
  }
}

export async function fetchDiscordUserWithToken(
  accessToken: string
): Promise<DiscordOrganizerAccount> {
  const resp = await fetch('https://discord.com/api/v10/users/@me', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!resp.ok) {
    throw new Error('Could not verify Discord profile with access token.');
  }
  const data = (await resp.json()) as {
    id?: string;
    username?: string;
    global_name?: string | null;
    avatar?: string | null;
    discriminator?: string;
  };
  if (!data.id || !data.username) {
    throw new Error('Incomplete Discord profile returned.');
  }
  const safeId = String(data.id).replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanUsername = String(data.username).trim();
  const cleanGlobal = data.global_name?.trim() || undefined;
  return {
    discordId: safeId,
    username: cleanUsername,
    globalName: cleanGlobal,
    avatarUrl: buildDiscordAvatarUrl({
      id: safeId,
      avatar: data.avatar,
      discriminator: data.discriminator,
    }),
    isGuest: false,
    loggedInAt: new Date().toISOString(),
  };
}

interface DiscordCallbackPayload {
  type?: string;
  accessToken?: string;
  state?: string;
  error?: string;
}

function formatDiscordOAuthErrorMessage(
  rawError: string,
  redirectUri?: string
): string {
  const lower = rawError.toLowerCase();
  if (lower.includes('redirect_uri')) {
    const target = redirectUri || getDiscordCallbackUrl();
    return `Discord OAuth redirect URL mismatch. Ensure "${target}" is listed under Redirects for Discord App ${DISCORD_APP_CLIENT_ID}.`;
  }
  return rawError;
}

function extractDirectUrlOAuthCallback(): DiscordCallbackPayload | null {
  if (typeof window === 'undefined') return null;
  const hashRaw = window.location.hash ? window.location.hash.slice(1) : '';
  const searchRaw = window.location.search ? window.location.search.slice(1) : '';
  const hashParams = new URLSearchParams(hashRaw);
  const searchParams = new URLSearchParams(searchRaw);

  const accessToken = hashParams.get('access_token');
  const oauthError =
    hashParams.get('error_description') ||
    hashParams.get('error') ||
    searchParams.get('error_description') ||
    searchParams.get('error');
  const state = hashParams.get('state') || searchParams.get('state') || '';

  if (!accessToken && !oauthError) {
    return null;
  }

  // Clean OAuth fragment/query parameters out of the address bar immediately
  try {
    for (const key of ['error', 'error_description', 'state']) {
      searchParams.delete(key);
    }
    const nextSearch = searchParams.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    // Ignore history replace errors
  }

  if (oauthError) {
    return {
      type: 'DISCORD_OAUTH_ERROR',
      error: oauthError,
      state,
    };
  }
  return {
    type: 'DISCORD_OAUTH_SUCCESS',
    accessToken: accessToken || undefined,
    state,
  };
}

function forwardPopupPayloadToOpener(payload: DiscordCallbackPayload): boolean {
  if (typeof window === 'undefined') return false;
  let forwarded = false;
  try {
    sessionStorage.setItem(DISCORD_REDIRECT_RESULT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
  if (window.opener && !window.opener.closed) {
    try {
      window.opener.postMessage(payload, window.location.origin);
      forwarded = true;
    } catch {
      // Ignore opener cross-origin error
    }
  }
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(DISCORD_BROADCAST_CHANNEL);
      bc.postMessage(payload);
      bc.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
  if (forwarded) {
    window.setTimeout(() => {
      try {
        window.close();
      } catch {
        // Ignore close restrictions
      }
    }, 120);
  }
  return forwarded;
}

export async function consumePendingDiscordRedirectResult(): Promise<
  | { account: DiscordOrganizerAccount; error?: undefined }
  | { error: string; account?: undefined }
  | null
> {
  if (typeof window === 'undefined') return null;

  // 1. Check direct URL hash/search (supports App Root "/" or origin redirect URIs)
  const directPayload = extractDirectUrlOAuthCallback();
  if (directPayload) {
    if (window.opener && !window.opener.closed) {
      if (forwardPopupPayloadToOpener(directPayload)) {
        return null;
      }
    }
    const expectedState = readPendingOAuthState();
    clearPendingOAuthState();

    if (directPayload.type === 'DISCORD_OAUTH_ERROR') {
      return {
        error: formatDiscordOAuthErrorMessage(
          directPayload.error || 'Discord login was cancelled.'
        ),
      };
    }
    if (!directPayload.accessToken) {
      return { error: 'No Discord access token received from redirect.' };
    }
    if (!expectedState || directPayload.state !== expectedState) {
      return { error: 'Discord OAuth state mismatch. Please log in again.' };
    }
    try {
      const account = await fetchDiscordUserWithToken(directPayload.accessToken);
      saveStoredDiscordAccount(account);
      return { account };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to complete Discord login after redirect.',
      };
    }
  }

  // 2. Fallback: Check sessionStorage populated by public/auth-callback.html
  let storedRaw: string | null = null;
  try {
    storedRaw = sessionStorage.getItem(DISCORD_REDIRECT_RESULT_KEY);
    if (storedRaw) {
      sessionStorage.removeItem(DISCORD_REDIRECT_RESULT_KEY);
    }
  } catch {
    return null;
  }
  if (!storedRaw) return null;

  const expectedState = readPendingOAuthState();
  clearPendingOAuthState();

  try {
    const parsed = JSON.parse(storedRaw) as DiscordCallbackPayload;
    if (parsed.type === 'DISCORD_OAUTH_ERROR') {
      return {
        error: formatDiscordOAuthErrorMessage(
          parsed.error || 'Discord login was cancelled.'
        ),
      };
    }
    if (parsed.type !== 'DISCORD_OAUTH_SUCCESS' || !parsed.accessToken) {
      return { error: 'No Discord access token received from redirect.' };
    }
    if (!expectedState || parsed.state !== expectedState) {
      return { error: 'Discord OAuth state mismatch. Please log in again.' };
    }
    const account = await fetchDiscordUserWithToken(parsed.accessToken);
    saveStoredDiscordAccount(account);
    return { account };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : 'Failed to complete Discord login after redirect.',
    };
  }
}

export interface DiscordOAuthPopupHandle {
  cancel: () => void;
}

export function startDiscordImplicitOAuth(callbacks: {
  onSuccess: (account: DiscordOrganizerAccount) => void;
  onError: (message: string) => void;
  onSettled: () => void;
}): DiscordOAuthPopupHandle {
  const state = createOAuthStateToken();
  storePendingOAuthState(state);

  const redirectUri = getDiscordCallbackUrl();
  const params = new URLSearchParams({
    client_id: DISCORD_APP_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'token',
    scope: 'identify',
    state,
    prompt: 'consent',
  });
  const authorizeUrl = `https://discord.com/oauth2/authorize?${params.toString()}`;

  const isStandalonePwa =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;

  const popup = isStandalonePwa
    ? null
    : window.open(
        authorizeUrl,
        'discord_oauth_popup',
        'width=540,height=740,scrollbars=yes,resizable=yes'
      );

  // If popup was blocked or app is running as an installed PWA, perform same-window OAuth redirect directly
  if (!popup) {
    window.location.assign(authorizeUrl);
    return { cancel: () => undefined };
  }

  let finished = false;
  let pollTimer: number | null = null;
  let bc: BroadcastChannel | null = null;

  const cleanup = () => {
    window.removeEventListener('message', handleWindowMessage);
    if (bc) {
      try {
        bc.close();
      } catch {
        // Ignore close errors
      }
      bc = null;
    }
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    clearPendingOAuthState();
  };

  const finishError = (msg: string) => {
    if (finished) return;
    finished = true;
    cleanup();
    callbacks.onError(msg);
    callbacks.onSettled();
  };

  const handleToken = async (accessToken: string, incomingState: string) => {
    if (finished) return;
    if (!incomingState || incomingState !== state) {
      finishError('Invalid Discord OAuth state. Please try logging in again.');
      return;
    }
    finished = true;
    cleanup();
    try {
      const account = await fetchDiscordUserWithToken(accessToken);
      saveStoredDiscordAccount(account);
      callbacks.onSuccess(account);
    } catch (err) {
      callbacks.onError(
        err instanceof Error ? err.message : 'Discord authentication failed.'
      );
    } finally {
      callbacks.onSettled();
    }
  };

  const processCallbackPayload = (data: DiscordCallbackPayload | undefined) => {
    if (!data || typeof data.type !== 'string') return;
    if (data.type === 'DISCORD_OAUTH_SUCCESS' && data.accessToken) {
      void handleToken(data.accessToken, data.state || '');
    } else if (data.type === 'DISCORD_OAUTH_ERROR') {
      finishError(data.error || 'Discord authentication failed.');
    }
  };

  const handleWindowMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    if (event.source !== popup) return;
    processCallbackPayload(event.data as DiscordCallbackPayload | undefined);
  };

  window.addEventListener('message', handleWindowMessage);

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(DISCORD_BROADCAST_CHANNEL);
      bc.onmessage = (event) => {
        processCallbackPayload(event.data as DiscordCallbackPayload | undefined);
      };
    } catch {
      bc = null;
    }
  }

  pollTimer = window.setInterval(() => {
    if (!popup.closed) return;
    if (!finished) {
      // Check fallback sessionStorage in case opener link was severed
      try {
        const storedRaw = sessionStorage.getItem(DISCORD_REDIRECT_RESULT_KEY);
        if (storedRaw) {
          sessionStorage.removeItem(DISCORD_REDIRECT_RESULT_KEY);
          const stored = JSON.parse(storedRaw) as DiscordCallbackPayload;
          if (stored.type === 'DISCORD_OAUTH_SUCCESS' && stored.accessToken) {
            void handleToken(stored.accessToken, stored.state || '');
            return;
          }
          if (stored.type === 'DISCORD_OAUTH_ERROR') {
            finishError(stored.error || 'Discord authentication failed.');
            return;
          }
        }
      } catch {
        // Ignore storage error
      }
      finished = true;
      cleanup();
      callbacks.onSettled();
    }
  }, 400);

  return {
    cancel: () => {
      if (finished) return;
      finished = true;
      cleanup();
      callbacks.onSettled();
    },
  };
}
