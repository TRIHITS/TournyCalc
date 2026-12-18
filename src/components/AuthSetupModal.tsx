import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  Trophy,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { FORMAT_META, SCORING_PRESETS } from '../data/presets';
import {
  auth,
  ConfirmationResult,
  googleProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from '../firebase';
import { signInWithPopup } from 'firebase/auth';
import {
  DataSetupInput,
  GmailLinkedAccount,
  MultiGroupConditionMode,
  ScoringPresetId,
  TournamentFormat,
} from '../types/tournament';
import {
  createLinkedGmailAccount,
  isValidGmailAddress,
} from '../utils/gmailShare';
import {
  DiscordOrganizerAccount,
  startDiscordImplicitOAuth,
} from '../utils/discordAuth';
import { DAG_LOGO_PATH } from '../utils/imageUtils';

interface AuthSetupModalProps {
  isOpen: boolean;
  mode?: 'gate' | 'modal';
  initialStep?: 'login' | 'setup';
  externalError?: string | null;
  isOnline?: boolean;
  firebaseUser: User | null;
  gmailAccount: GmailLinkedAccount | null;
  discordAccount?: DiscordOrganizerAccount | null;
  hasExistingTournaments: boolean;
  onClose: () => void;
  onEnterWorkspace?: () => void;
  onContinueOffline?: () => void;
  onLinkGmailAccount: (account: GmailLinkedAccount) => void;
  onLoginDiscordAccount?: (account: DiscordOrganizerAccount) => void;
  onCompleteDataSetup: (setup: DataSetupInput) => void;
  onImportBackupFile: (file: File) => void;
  onSignOutAll: () => void;
}

export const AuthSetupModal: React.FC<AuthSetupModalProps> = ({
  isOpen,
  mode = 'modal',
  initialStep = 'login',
  externalError = null,
  isOnline = true,
  firebaseUser,
  gmailAccount,
  discordAccount = null,
  hasExistingTournaments,
  onClose,
  onEnterWorkspace,
  onContinueOffline,
  onLinkGmailAccount,
  onLoginDiscordAccount,
  onCompleteDataSetup,
  onImportBackupFile,
  onSignOutAll,
}) => {
  const isAuthenticated = Boolean(firebaseUser || gmailAccount || discordAccount);
  const canClose = mode === 'modal' && isAuthenticated;
  const [step, setStep] = useState<'login' | 'setup'>(
    isAuthenticated ? initialStep : 'login'
  );
  const effectiveStep: 'login' | 'setup' = isAuthenticated ? step : 'login';
  const [authError, setAuthError] = useState<string | null>(
    externalError || null
  );
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [busyProvider, setBusyProvider] = useState<
    'gmail' | 'phone' | 'discord' | null
  >(null);
  const discordPopupRef = useRef<{ cancel: () => void } | null>(null);
  const [copiedField, setCopiedField] = useState<'discordId' | null>(null);

  // Client-side Gmail link state
  const [gmailInput, setGmailInput] = useState(gmailAccount?.email || '');
  const [gmailDisplayInput, setGmailDisplayInput] = useState(
    gmailAccount?.displayName || ''
  );

  // Phone OTP state
  const [phonePanelOpen, setPhonePanelOpen] = useState(false);
  const [phoneInput, setPhoneInput] = useState('+91');
  const [otpInput, setOtpInput] = useState('');
  const [confirmationResult, setConfirmationResult] =
    useState<ConfirmationResult | null>(null);
  const recaptchaNodeRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  // Data Setup form state
  const defaultOrg =
    discordAccount?.globalName ||
    discordAccount?.username ||
    firebaseUser?.displayName ||
    gmailAccount?.displayName ||
    firebaseUser?.phoneNumber ||
    'D.A.G ESPORTS';
  const [organizerName, setOrganizerName] = useState(defaultOrg);
  const [tournamentName, setTournamentName] = useState(
    'D.A.G Invitational S1'
  );
  const [stage, setStage] = useState('Grand Finals');
  const [format, setFormat] = useState<TournamentFormat>('br_squads');
  const [soloDuoVariant, setSoloDuoVariant] = useState<'solo_48' | 'duo_24'>(
    'solo_48'
  );
  const [multiGroupCondition, setMultiGroupCondition] =
    useState<MultiGroupConditionMode>('3-group');
  const [multiGroupLimit, setMultiGroupLimit] = useState<number>(6);
  const [presetId, setPresetId] =
    useState<Exclude<ScoringPresetId, 'custom'>>('ffws');
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(isAuthenticated ? (mode === 'gate' ? 'setup' : initialStep) : 'login');
    setAuthError(externalError || null);
    setAuthInfo(null);
  }, [isOpen, initialStep, isAuthenticated, mode, externalError]);

  useEffect(() => {
    const discordDisplay = discordAccount?.globalName || discordAccount?.username;
    if (discordDisplay && !firebaseUser?.displayName && !gmailAccount?.displayName) {
      setOrganizerName(discordDisplay);
    } else if (firebaseUser?.displayName) {
      setOrganizerName(firebaseUser.displayName);
    } else if (gmailAccount?.displayName) {
      setOrganizerName(gmailAccount.displayName);
    } else if (firebaseUser?.phoneNumber) {
      setOrganizerName(firebaseUser.phoneNumber);
    }
    if (gmailAccount) {
      setGmailInput(gmailAccount.email);
      setGmailDisplayInput(gmailAccount.displayName);
    }
  }, [firebaseUser, gmailAccount, discordAccount]);

  // Cleanup reCAPTCHA instance and Discord popup listener on modal close/unmount
  useEffect(() => {
    if (!isOpen && recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      recaptchaVerifierRef.current = null;
    }
    if (!isOpen && discordPopupRef.current) {
      discordPopupRef.current.cancel();
      discordPopupRef.current = null;
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGmailLogin = async () => {
    setBusyProvider('gmail');
    setAuthError(null);
    setAuthInfo(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setStep('setup');
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Gmail sign-in failed.'
      );
    } finally {
      setBusyProvider(null);
    }
  };

  const handleLinkGmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    if (!isValidGmailAddress(gmailInput)) {
      setAuthError('Enter a valid @gmail.com address (e.g. organizer@gmail.com).');
      return;
    }
    const account = createLinkedGmailAccount(gmailInput, gmailDisplayInput);
    onLinkGmailAccount(account);
    setAuthInfo(
      `Linked ${account.email} · Organizer Badge ID: ${account.organizerId}`
    );
    setStep('setup');
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phoneInput.replace(/[\s\-()]/g, '');
    if (!/^\+[1-9]\d{6,14}$/.test(cleaned)) {
      setAuthError(
        'Enter a valid phone number with country code (e.g. +919876543210).'
      );
      return;
    }

    setBusyProvider('phone');
    setAuthError(null);
    setAuthInfo(null);

    try {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // Ignore reset errors
        }
        recaptchaVerifierRef.current = null;
      }

      if (!recaptchaNodeRef.current) {
        throw new Error('Verification container not ready. Please try again.');
      }

      const verifier = new RecaptchaVerifier(auth, recaptchaNodeRef.current, {
        size: 'invisible',
      });
      recaptchaVerifierRef.current = verifier;

      const result = await signInWithPhoneNumber(auth, cleaned, verifier);
      setConfirmationResult(result);
      setAuthInfo(`Verification code sent via SMS to ${cleaned}.`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('operation-not-allowed')) {
        setAuthError(
          'Phone Sign-In is disabled in Firebase Console. Enable Authentication -> Sign-in method -> Phone in your Firebase project.'
        );
      } else if (msg.includes('unauthorized-domain')) {
        setAuthError(
          `Add ${window.location.hostname} under Firebase Auth -> Settings -> Authorized domains.`
        );
      } else {
        setAuthError(msg || 'Could not send verification SMS.');
      }
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // Ignore cleanup
        }
        recaptchaVerifierRef.current = null;
      }
    } finally {
      setBusyProvider(null);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    const code = otpInput.replace(/\D/g, '');
    if (code.length < 6) {
      setAuthError('Enter the 6-digit OTP verification code.');
      return;
    }

    setBusyProvider('phone');
    setAuthError(null);
    try {
      await confirmationResult.confirm(code);
      setConfirmationResult(null);
      setOtpInput('');
      setPhonePanelOpen(false);
      setStep('setup');
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Invalid or expired OTP code.'
      );
    } finally {
      setBusyProvider(null);
    }
  };

  const handleCopyText = async (kind: 'discordId', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(kind);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDiscordLogin = () => {
    setAuthError(null);
    setAuthInfo(null);
    if (!isOnline) {
      setAuthError('Connect to the internet to sign in with Discord OAuth2.');
      return;
    }

    setBusyProvider('discord');
    discordPopupRef.current?.cancel();
    discordPopupRef.current = startDiscordImplicitOAuth({
      onSuccess: (account) => {
        onLoginDiscordAccount?.(account);
        setAuthInfo(
          `Discord connected as ${account.globalName || account.username} (ID: ${account.discordId})`
        );
        setStep('setup');
      },
      onError: (msg) => {
        setAuthError(msg);
      },
      onSettled: () => {
        discordPopupRef.current = null;
        setBusyProvider(null);
      },
    });
  };

  const activeAccountLabel = discordAccount
    ? `Discord · ${discordAccount.globalName || discordAccount.username} (ID: ${discordAccount.discordId})`
    : gmailAccount
      ? `${gmailAccount.email} · ID: ${gmailAccount.organizerId}`
      : firebaseUser
        ? firebaseUser.email
          ? `Google · ${firebaseUser.email}`
          : `Phone · ${firebaseUser.phoneNumber || 'Verified'}`
        : 'Local Browser Mode';

  const wrapperClass =
    mode === 'gate'
      ? 'relative min-h-screen min-h-dvh w-full max-w-none bg-[#0B0E14] flex flex-col items-center justify-center px-3 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto md:mx-auto md:max-w-md md:px-4'
      : 'fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm overflow-y-auto';

  return (
    <div
      className={wrapperClass}
      role={mode === 'modal' ? 'dialog' : 'main'}
      aria-modal={mode === 'modal' ? true : undefined}
      aria-labelledby="auth-setup-modal-title"
    >
      {mode === 'gate' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div
            className="absolute -top-32 left-1/2 h-72 w-full max-w-md -translate-x-1/2 rounded-full opacity-25 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(245,158,11,0.45) 0%, rgba(88,101,242,0.18) 55%, transparent 75%)',
            }}
          />
        </div>
      )}

      {mode === 'gate' && (
        <div
          aria-hidden="true"
          className="relative z-10 mb-3 flex flex-col items-center text-center pointer-events-none select-none"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/30 bg-[#121722] p-2 shadow-lg shadow-amber-500/10">
            <img
              src={DAG_LOGO_PATH}
              alt=""
              draggable={false}
              className="h-full w-full object-contain"
            />
          </div>
        </div>
      )}

      <div className="relative z-10 my-auto w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#121722] shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#0F131C] px-4 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            {mode === 'modal' && (
              <img
                src={DAG_LOGO_PATH}
                alt="D.A.G TournyCalc"
                className="h-9 w-9 rounded-md object-contain shrink-0"
              />
            )}
            <div className="min-w-0">
              <h2
                id="auth-setup-modal-title"
                className="font-display text-base font-bold text-slate-50 truncate"
              >
                {effectiveStep === 'login'
                  ? 'Organizer Entry · Step 1 of 2'
                  : 'Tournament Data Setup · Step 2 of 2'}
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {effectiveStep === 'login'
                  ? 'Link your @gmail.com account or sign in to generate your Organizer Badge'
                  : activeAccountLabel}
              </p>
            </div>
          </div>

          {canClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close login and setup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 shrink-0">
              <Lock className="h-3 w-3" />
              <span>{isAuthenticated ? 'Setup' : 'Required'}</span>
            </span>
          )}
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-2 border-b border-white/[0.06] bg-[#0B0E14] text-xs font-medium">
          <button
            type="button"
            onClick={() => setStep('login')}
            className={`flex items-center justify-center gap-2 py-2.5 border-b-2 transition-colors ${
              effectiveStep === 'login'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>1. Account Login</span>
          </button>
          <button
            type="button"
            disabled={!isAuthenticated}
            onClick={() => {
              if (isAuthenticated) setStep('setup');
            }}
            className={`flex items-center justify-center gap-2 py-2.5 border-b-2 transition-colors ${
              effectiveStep === 'setup'
                ? 'border-amber-500 text-amber-400'
                : !isAuthenticated
                  ? 'border-transparent text-slate-600 cursor-not-allowed'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {isAuthenticated ? (
              <Database className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3 w-3" />
            )}
            <span>2. Data Setup</span>
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {authError && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs leading-relaxed text-rose-200 break-words">
              {authError}
            </div>
          )}
          {authInfo && (
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-200 break-words">
              {authInfo}
            </div>
          )}

          {effectiveStep === 'login' ? (
            <div className="space-y-3">
              {isAuthenticated && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {discordAccount ? (
                      <img
                        src={discordAccount.avatarUrl}
                        alt={discordAccount.globalName || discordAccount.username}
                        className="h-9 w-9 rounded-lg object-cover border border-emerald-400/50 shrink-0"
                      />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-emerald-200 truncate">
                        {discordAccount
                          ? `${discordAccount.globalName || discordAccount.username}`
                          : `Signed in (${activeAccountLabel})`}
                      </div>
                      <div className="text-[11px] font-mono text-emerald-300/90 truncate">
                        {discordAccount
                          ? `@${discordAccount.username} · ID: ${discordAccount.discordId}`
                          : 'Proceed to Data Setup or switch account below.'}
                      </div>
                      {discordAccount && !firebaseUser && !discordAccount.isGuest && (
                        <div className="text-[10px] text-amber-200/90 mt-0.5">
                          Sign in with Google or Phone below to enable cross-device cloud backup &amp; sync.
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setStep('setup')}
                      className="rounded-md bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400"
                    >
                      Data Setup
                    </button>
                    <button
                      type="button"
                      onClick={onSignOutAll}
                      title="Sign out"
                      className="rounded-md border border-white/10 p-1.5 text-slate-300 hover:text-rose-300"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Primary Sign in with Google (Cross-Device Cloud Sync) */}
              <button
                type="button"
                disabled={!isOnline || busyProvider !== null}
                onClick={() => void handleGmailLogin()}
                className="flex w-full items-center justify-between rounded-xl border border-amber-500/45 bg-gradient-to-r from-amber-500/15 via-[#121722] to-[#0B0E14] px-4 py-3.5 text-left hover:border-amber-400 hover:bg-amber-500/20 disabled:opacity-50 transition-colors shadow-lg shadow-amber-500/5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-base font-bold text-slate-900 shadow">
                    G
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-50">
                      Sign in with Google
                    </div>
                    <div className="text-[11px] text-slate-300 truncate">
                      Sync your tournaments across devices via your Google account
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950">
                  {busyProvider === 'gmail' ? 'Signing in...' : 'Sign In'}
                </span>
              </button>

              {/* Login with Discord (Single Direct OAuth2 Button) */}
              {discordAccount ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#5865F2]/45 bg-gradient-to-r from-[#5865F2]/20 via-[#121722] to-[#0B0E14] px-4 py-3.5 shadow-lg shadow-[#5865F2]/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={discordAccount.avatarUrl}
                      alt={discordAccount.globalName || discordAccount.username}
                      className="h-9 w-9 shrink-0 rounded-lg object-cover border border-[#5865F2]/60"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-50 truncate">
                        {discordAccount.globalName || discordAccount.username}
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        @{discordAccount.username} · ID: {discordAccount.discordId}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText('discordId', discordAccount.discordId)
                      }
                      title="Copy Discord User ID"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0B0E14] px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-[#5865F2]/60"
                    >
                      {copiedField === 'discordId' ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>ID</span>
                    </button>
                    <button
                      type="button"
                      disabled={!isOnline || busyProvider !== null}
                      onClick={handleDiscordLogin}
                      className="rounded-lg bg-[#5865F2] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#4752C4] disabled:opacity-50 whitespace-nowrap transition-colors"
                    >
                      {busyProvider === 'discord' ? 'Connecting...' : 'Switch'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!isOnline || busyProvider !== null}
                  onClick={handleDiscordLogin}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#5865F2]/45 bg-gradient-to-r from-[#5865F2]/20 via-[#121722] to-[#0B0E14] px-4 py-3.5 text-left hover:border-[#5865F2] hover:from-[#5865F2]/30 disabled:opacity-50 transition-colors shadow-lg shadow-[#5865F2]/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#5865F2] text-white shadow">
                      <svg
                        viewBox="0 0 24 24"
                        className="h-5 w-5 fill-current"
                        aria-hidden="true"
                      >
                        <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
                      </svg>
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-50">
                        Login with Discord
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        Sign in directly with your Discord account
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#5865F2] px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap">
                    {busyProvider === 'discord'
                      ? 'Connecting...'
                      : 'Login with Discord'}
                  </span>
                </button>
              )}

              {/* Client-side Gmail Account Linking (Offline + Online) */}
              <form
                onSubmit={handleLinkGmailSubmit}
                className="rounded-xl border border-white/10 bg-[#0B0E14] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                      <Mail className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-slate-100">
                        Link Gmail Account (Offline Badge)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Local Organizer Badge ID · Works without internet
                      </div>
                    </div>
                  </div>
                  {gmailAccount && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-emerald-300">
                      <BadgeCheck className="h-3 w-3" />
                      <span>{gmailAccount.organizerId}</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <input
                    type="email"
                    value={gmailInput}
                    onChange={(e) => setGmailInput(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full rounded-lg border border-white/10 bg-[#121722] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    value={gmailDisplayInput}
                    onChange={(e) => setGmailDisplayInput(e.target.value)}
                    placeholder="Organizer / Host Name (optional)"
                    className="w-full rounded-lg border border-white/10 bg-[#121722] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition-colors"
                >
                  <BadgeCheck className="h-3.5 w-3.5" />
                  <span>
                    {gmailAccount
                      ? 'Update Linked Gmail & Badge'
                      : 'Link @gmail.com & Continue Locally'}
                  </span>
                </button>
              </form>

              {/* Phone Number OTP Login */}
              <div className="rounded-xl border border-white/10 bg-[#0B0E14] overflow-hidden">
                <button
                  type="button"
                  disabled={!isOnline || busyProvider !== null}
                  onClick={() => {
                    setPhonePanelOpen((v) => !v);
                    setAuthError(null);
                  }}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/[0.03] disabled:opacity-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                      <Phone className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-slate-100">
                        Continue with Phone Number (OTP)
                      </div>
                      <div className="text-xs text-slate-400">
                        Verify via SMS code with cloud database sync
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-amber-400">
                    {phonePanelOpen ? 'Hide' : 'Use Phone'}
                  </span>
                </button>

                {phonePanelOpen && (
                  <div className="border-t border-white/[0.08] bg-[#0D111A] p-4 space-y-3">
                    <div ref={recaptchaNodeRef} id="dag-phone-recaptcha" />
                    {!confirmationResult ? (
                      <form
                        onSubmit={(e) => void handleSendPhoneOtp(e)}
                        className="flex flex-col gap-2"
                      >
                        <input
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="+91 9876543210"
                          className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 font-mono-num text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={busyProvider !== null}
                          className="w-full rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap"
                        >
                          {busyProvider === 'phone' ? 'Sending...' : 'Send OTP'}
                        </button>
                      </form>
                    ) : (
                      <form
                        onSubmit={(e) => void handleVerifyOtp(e)}
                        className="space-y-2.5"
                      >
                        <div className="flex flex-col gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={otpInput}
                            onChange={(e) => setOtpInput(e.target.value)}
                            placeholder="Enter 6-digit OTP"
                            className="flex-1 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 font-mono-num text-sm tracking-widest text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={busyProvider !== null}
                            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap"
                          >
                            {busyProvider === 'phone'
                              ? 'Verifying...'
                              : 'Verify OTP'}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmationResult(null);
                            setOtpInput('');
                            setAuthInfo(null);
                          }}
                          className="text-[11px] text-slate-400 hover:text-slate-200"
                        >
                          Change phone number
                        </button>
                      </form>
                    )}
                    <p className="text-[11px] text-slate-500">
                      Include country code (e.g. +91 for India, +1 for US).
                    </p>
                  </div>
                )}
              </div>

              {!isOnline && onContinueOffline && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5 text-xs text-amber-200">
                    <WifiOff className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Offline Mode Available</div>
                      <p className="text-amber-200/80 mt-0.5">
                        Continue offline right now with full scoring, points table, and PNG poster export. Changes sync automatically once back online.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onContinueOffline}
                    className="w-full rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
                  >
                    Enter Offline Workspace
                  </button>
                </div>
              )}

              {!isOnline && !onContinueOffline && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5">
                  <div className="flex items-start gap-2.5 text-xs text-amber-200">
                    <WifiOff className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">
                        Offline Mode Active
                      </div>
                      <p className="text-amber-200/80 mt-0.5">
                        Link your @gmail.com account above to unlock your Organizer Badge and full calculator offline, or reconnect for Google Cloud Sync &amp; Phone OTP.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08] text-[11px] text-slate-500">
                <span>
                  Works offline after setup — cloud changes sync automatically when online.
                </span>
                <PWAInstallButton />
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-2.5">
                <label className="block">
                  <span className="block text-xs font-medium text-slate-400 mb-1.5">
                    Organizer / Org Name
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    placeholder="D.A.G ESPORTS"
                    className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-400 mb-1.5">
                    Tournament Name
                  </span>
                  <input
                    type="text"
                    maxLength={100}
                    value={tournamentName}
                    onChange={(e) => setTournamentName(e.target.value)}
                    placeholder="D.A.G Invitational S1"
                    className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-400 mb-1.5">
                    Stage / Day Label
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    placeholder="Grand Finals"
                    className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-400 mb-1.5">
                    Tournament Format
                  </span>
                  <select
                    value={format}
                    onChange={(e) =>
                      setFormat(e.target.value as TournamentFormat)
                    }
                    className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                  >
                    {(Object.keys(FORMAT_META) as TournamentFormat[]).map(
                      (fmt) => (
                        <option key={fmt} value={fmt}>
                          {FORMAT_META[fmt].label}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>

              {format === 'solo_duo' && (
                <div>
                  <span className="block text-xs font-medium text-slate-400 mb-1.5">
                    Solo &amp; Duo Lobby Size
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSoloDuoVariant('solo_48')}
                      className={`rounded-lg border p-2.5 text-left transition-colors ${
                        soloDuoVariant === 'solo_48'
                          ? 'border-amber-500 bg-amber-500/10'
                          : 'border-white/10 bg-[#0B0E14] hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-100">
                        48 Solos
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        48 slots · 1 player per slot
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSoloDuoVariant('duo_24')}
                      className={`rounded-lg border p-2.5 text-left transition-colors ${
                        soloDuoVariant === 'duo_24'
                          ? 'border-amber-500 bg-amber-500/10'
                          : 'border-white/10 bg-[#0B0E14] hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-100">
                        24 Duos
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        24 slots · 2 players per slot
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {format === 'multi_group' && (
                <div className="space-y-3 rounded-lg border border-white/[0.08] bg-[#0B0E14] p-3">
                  <div>
                    <span className="block text-xs font-medium text-slate-400 mb-1.5">
                      Condition Mode (Combined Match Lobbies)
                    </span>
                    <div className="grid grid-cols-1 gap-2">
                      <button
                        type="button"
                        onClick={() => setMultiGroupCondition('3-group')}
                        className={`rounded-lg border p-2.5 text-left transition-colors ${
                          multiGroupCondition === '3-group'
                            ? 'border-amber-500 bg-amber-500/10'
                            : 'border-white/10 bg-[#121722] hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-100">
                          3-Group Rotation (AB, BC, CA)
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Ignores Group D · Generates 3 lobbies
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMultiGroupCondition('4-group')}
                        className={`rounded-lg border p-2.5 text-left transition-colors ${
                          multiGroupCondition === '4-group'
                            ? 'border-amber-500 bg-amber-500/10'
                            : 'border-white/10 bg-[#121722] hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-100">
                          4-Group Cross (AB, BC, CD, DA)
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Uses Groups A–D · Generates 4 lobbies
                        </div>
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-400">
                      Teams per Group Limit (6–12):{' '}
                      <strong className="text-amber-400 font-mono-num">
                        {multiGroupLimit}
                      </strong>{' '}
                      ({(multiGroupCondition === '4-group' ? 4 : 3) * multiGroupLimit} total)
                    </span>
                    <div className="flex items-center gap-1">
                      {[6, 8, 10, 12].map((lim) => (
                        <button
                          key={lim}
                          type="button"
                          onClick={() => setMultiGroupLimit(lim)}
                          className={`rounded px-2.5 py-1 font-mono-num text-[11px] font-semibold transition-colors ${
                            multiGroupLimit === lim
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-[#121722] text-slate-300 hover:text-white'
                          }`}
                        >
                          {lim}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-slate-400 mb-1.5">
                  Scoring Matrix Preset
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    Object.keys(SCORING_PRESETS) as Array<
                      Exclude<ScoringPresetId, 'custom'>
                    >
                  ).map((key) => {
                    const p = SCORING_PRESETS[key];
                    const selected = presetId === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPresetId(key)}
                        className={`rounded-lg border p-2.5 text-left transition-colors ${
                          selected
                            ? 'border-amber-500 bg-amber-500/10'
                            : 'border-white/10 bg-[#0B0E14] hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-100">
                          {p.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {p.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() =>
                    onCompleteDataSetup({
                      organizerName: organizerName.trim() || 'D.A.G ESPORTS',
                      tournamentName:
                        tournamentName.trim() || 'D.A.G Invitational S1',
                      stage: stage.trim() || 'Grand Finals',
                      format,
                      soloDuoVariant:
                        format === 'solo_duo' ? soloDuoVariant : undefined,
                      multiGroupCondition:
                        format === 'multi_group'
                          ? multiGroupCondition
                          : undefined,
                      multiGroupLimit:
                        format === 'multi_group' ? multiGroupLimit : undefined,
                      presetId,
                      action: 'create_blank',
                    })
                  }
                  className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Create Fresh Lobby</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onCompleteDataSetup({
                      organizerName: organizerName.trim() || 'D.A.G ESPORTS',
                      tournamentName:
                        tournamentName.trim() || 'Bermuda Masters — Day 1',
                      stage: stage.trim() || 'Grand Finals',
                      format,
                      soloDuoVariant:
                        format === 'solo_duo' ? soloDuoVariant : undefined,
                      multiGroupCondition:
                        format === 'multi_group'
                          ? multiGroupCondition
                          : undefined,
                      multiGroupLimit:
                        format === 'multi_group' ? multiGroupLimit : undefined,
                      presetId,
                      action: 'load_sample',
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">Load Sample</span>
                </button>

                <button
                  type="button"
                  onClick={() => backupFileRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Restore JSON</span>
                </button>
                <input
                  ref={backupFileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) onImportBackupFile(f);
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setStep('login')}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Login</span>
                </button>
                {hasExistingTournaments && (
                  <button
                    type="button"
                    onClick={() => (onEnterWorkspace ? onEnterWorkspace() : onClose())}
                    className="font-medium text-amber-400 hover:text-amber-300"
                  >
                    {mode === 'gate'
                      ? 'Enter Dashboard →'
                      : 'Continue →'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
