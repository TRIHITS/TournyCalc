export interface DiscordOrganizerAccount {
  discordId: string;
  username: string;
  globalName?: string;
  avatarUrl: string;
  isGuest: boolean;
  loggedInAt: string;
}

const DISCORD_ACCOUNT_KEY = 'dag_discord_organizer_v1';
const DISCORD_CLIENT_ID_KEY = 'dag_discord_oauth_client_id_v1';
const DISCORD_CHANNEL_MAP_KEY = 'dag_discord_bot_channels_v1';
const DISCORD_GUEST_ID_KEY = 'dag_discord_guest_sync_id_v1';
const DISCORD_PENDING_STATE_KEY = 'dag_discord_oauth_pending_state_v1';
const DISCORD_REDIRECT_RESULT_KEY = 'dag_discord_redirect_result_v1';

export function buildGuestAvatarDataUrl(label: string): string {
  const letter = (label.trim()[0] || 'G').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#5865F2"/><stop offset="100%" stop-color="#404EED"/></linearGradient></defs><rect width="96" height="96" rx="24" fill="url(#g)"/><circle cx="48" cy="48" r="34" fill="rgba(255,255,255,0.12)"/><text x="48" y="61" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="38" font-weight="800" fill="#FFFFFF">${letter}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getDiscordCallbackUrl(): string {
  if (typeof window === 'undefined') return '/auth-callback.html';
  const rawPath = window.location.pathname || '/';
  const baseDir = rawPath.endsWith('/')
    ? rawPath
    : rawPath.includes('.')
      ? rawPath.slice(0, rawPath.lastIndexOf('/') + 1)
      : `${rawPath}/`;
  const normalizedBase = baseDir.startsWith('/') ? baseDir : `/${baseDir}`;
  return `${window.location.origin}${normalizedBase}auth-callback.html`;
}

export function getConfiguredDiscordClientId(): string {
  try {
    const stored = localStorage.getItem(DISCORD_CLIENT_ID_KEY);
    if (stored && /^\d{15,24}$/.test(stored.trim())) {
      return stored.trim();
    }
  } catch {
    // Ignore storage read errors
  }
  const envClientId =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_DISCORD_CLIENT_ID === 'string'
      ? import.meta.env.VITE_DISCORD_CLIENT_ID.trim()
      : '';
  return /^\d{15,24}$/.test(envClientId) ? envClientId : '';
}

export function saveDiscordClientId(clientId: string): string {
  const cleaned = clientId.replace(/\D/g, '').slice(0, 24);
  try {
    if (cleaned) {
      localStorage.setItem(DISCORD_CLIENT_ID_KEY, cleaned);
    } else {
      localStorage.removeItem(DISCORD_CLIENT_ID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return cleaned;
}

export function loadStoredDiscordAccount(): DiscordOrganizerAccount | null {
  try {
    const raw = localStorage.getItem(DISCORD_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DiscordOrganizerAccount>;
    if (!parsed.discordId || !parsed.username) return null;
    return {
      discordId: String(parsed.discordId).replace(/[^a-zA-Z0-9_-]/g, ''),
      username: String(parsed.username),
      globalName: parsed.globalName ? String(parsed.globalName) : undefined,
      avatarUrl:
        typeof parsed.avatarUrl === 'string' && parsed.avatarUrl
          ? parsed.avatarUrl
          : buildGuestAvatarDataUrl(String(parsed.username)),
      isGuest: Boolean(parsed.isGuest),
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

export function createGuestDiscordAccount(
  customUsername?: string
): DiscordOrganizerAccount {
  let guestId = '';
  try {
    guestId = localStorage.getItem(DISCORD_GUEST_ID_KEY) || '';
    if (!guestId || !/^guest_[a-zA-Z0-9_-]+$/.test(guestId)) {
      guestId = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      localStorage.setItem(DISCORD_GUEST_ID_KEY, guestId);
    }
  } catch {
    guestId = `guest_${Math.random().toString(36).slice(2, 10)}`;
  }
  const cleanName = (customUsername || '').trim().slice(0, 32) || 'GuestOrganizer';
  const account: DiscordOrganizerAccount = {
    discordId: guestId,
    username: cleanName,
    globalName: cleanName,
    avatarUrl: buildGuestAvatarDataUrl(cleanName),
    isGuest: true,
    loggedInAt: new Date().toISOString(),
  };
  saveStoredDiscordAccount(account);
  return account;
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
    throw new Error('Could not verify Discord profile with token.');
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
  return {
    discordId: safeId,
    username: data.global_name?.trim() || data.username,
    globalName: data.global_name?.trim() || undefined,
    avatarUrl: buildDiscordAvatarUrl({
      id: safeId,
      avatar: data.avatar,
      discriminator: data.discriminator,
    }),
    isGuest: false,
    loggedInAt: new Date().toISOString(),
  };
}

export interface DiscordOAuthPopupHandle {
  cancel: () => void;
}

export function startDiscordImplicitOAuth(
  clientId: string,
  callbacks: {
    onSuccess: (account: DiscordOrganizerAccount) => void;
    onError: (message: string) => void;
    onSettled: () => void;
  }
): DiscordOAuthPopupHandle {
  const cleanClientId = clientId.replace(/\D/g, '');
  if (!cleanClientId) {
    callbacks.onError('Enter your Discord Application Client ID first.');
    callbacks.onSettled();
    return { cancel: () => undefined };
  }

  const state = createOAuthStateToken();
  try {
    sessionStorage.setItem(DISCORD_PENDING_STATE_KEY, state);
    sessionStorage.removeItem(DISCORD_REDIRECT_RESULT_KEY);
  } catch {
    // Ignore storage errors
  }

  const redirectUri = getDiscordCallbackUrl();
  const params = new URLSearchParams({
    client_id: cleanClientId,
    redirect_uri: redirectUri,
    response_type: 'token',
    scope: 'identify',
    state,
    prompt: 'consent',
  });
  const authorizeUrl = `https://discord.com/oauth2/authorize?${params.toString()}`;

  const popup = window.open(
    authorizeUrl,
    'discord_oauth_popup',
    'width=540,height=740,scrollbars=yes,resizable=yes'
  );
  if (!popup) {
    callbacks.onError('Please allow popups for this site to log in with Discord.');
    callbacks.onSettled();
    return { cancel: () => undefined };
  }

  let finished = false;
  let pollTimer: number | null = null;

  const cleanup = () => {
    window.removeEventListener('message', handleMessage);
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    try {
      sessionStorage.removeItem(DISCORD_PENDING_STATE_KEY);
    } catch {
      // Ignore storage errors
    }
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

  const handleMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    if (event.source !== popup) return;
    const data = event.data as
      | {
          type?: string;
          accessToken?: string;
          state?: string;
          error?: string;
        }
      | undefined;
    if (!data || typeof data.type !== 'string') return;
    if (data.type === 'DISCORD_OAUTH_SUCCESS' && data.accessToken) {
      void handleToken(data.accessToken, data.state || '');
    } else if (data.type === 'DISCORD_OAUTH_ERROR') {
      finishError(data.error || 'Discord authentication failed.');
    }
  };

  window.addEventListener('message', handleMessage);

  pollTimer = window.setInterval(() => {
    if (!popup.closed) return;
    if (!finished) {
      // Check fallback sessionStorage in case opener link was severed
      try {
        const storedRaw = sessionStorage.getItem(DISCORD_REDIRECT_RESULT_KEY);
        if (storedRaw) {
          sessionStorage.removeItem(DISCORD_REDIRECT_RESULT_KEY);
          const stored = JSON.parse(storedRaw) as {
            type?: string;
            accessToken?: string;
            state?: string;
            error?: string;
          };
          if (stored.type === 'DISCORD_OAUTH_SUCCESS' && stored.accessToken) {
            void handleToken(stored.accessToken, stored.state || '');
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
