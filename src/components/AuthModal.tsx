import { useEffect, useState } from 'react';
import { ConfirmationResult, User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ASSETS } from '../data/zunoData';
import {
  clearPhoneRecaptcha,
  PRIMARY_OWNER_EMAIL,
  sendEmailPasswordReset,
  sendPhoneOtpCode,
  signInWithEmailPassword,
  signInWithFacebookPopup,
  signInWithGooglePopup,
  signUpWithEmailPassword,
  verifyPhoneOtpCode,
} from '../firebase';
import { AuthProvider, AuthUser } from '../types';
import { ZunoAppIcon } from './ZunoLogo';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onAuthenticate: (user: AuthUser) => void;
}

type AuthMethodView = 'menu' | 'phone' | 'email';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M16.671 15.469l.532-3.469h-3.328V9.749c0-.949.465-1.874 1.956-1.874h1.513V4.922s-1.373-.234-2.686-.234c-2.741 0-4.533 1.662-4.533 4.669V12H7.078v3.469h3.047v8.385a12.1 12.1 0 003.75 0v-8.385h2.796z"
      />
    </svg>
  );
}

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing login.';
    case 'auth/popup-blocked':
      return 'Pop-up blocked by browser. Allow pop-ups and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different login method (Google, Facebook, or Email/Password). Please sign in using your original method.';
    case 'auth/email-already-in-use':
      return 'This email already has a ZUNO account. Switch to Log in to access your existing profile.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/invalid-phone-number':
      return 'Enter a valid phone number with country code (e.g. +923001234567).';
    case 'auth/invalid-verification-code':
      return 'Invalid OTP code. Please check the SMS code and try again.';
    case 'auth/code-expired':
      return 'OTP code expired. Please request a new code.';
    case 'auth/operation-not-allowed':
      return 'This login method needs to be enabled in Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onAuthenticate,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [method, setMethod] = useState<AuthMethodView>('menu');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Email & Password state
  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Phone OTP state
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setMethod('menu');
      setErrorMsg(null);
      setInfoMsg(null);
      setLoading(false);
      setConfirmation(null);
      setOtpInput('');
    } else {
      clearPhoneRecaptcha();
    }
  }, [open, initialMode]);

  if (!open) return null;

  const completeFirebaseSignIn = (
    firebaseUser: FirebaseUser,
    provider: AuthProvider,
    overrideName?: string
  ) => {
    const email = (firebaseUser.email || '').trim();
    const phone = (firebaseUser.phoneNumber || '').trim();
    const isOwner = Boolean(
      email &&
        email.toLowerCase() === PRIMARY_OWNER_EMAIL &&
        firebaseUser.emailVerified
    );
    const resolvedName = isOwner
      ? 'Muhammad Asif'
      : overrideName?.trim() ||
        firebaseUser.displayName?.trim() ||
        (email ? email.split('@')[0] : '') ||
        phone ||
        'ZUNO Creator';

    // Let mobile OS prompt for camera & mic natively if undecided
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      void (async () => {
        try {
          let shouldPrompt = false;
          if (navigator.permissions?.query) {
            const camStatus = await navigator.permissions.query({
              name: 'camera' as PermissionName,
            });
            shouldPrompt = camStatus.state === 'prompt';
          }
          if (shouldPrompt) {
            const tempStream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: true,
            });
            tempStream.getTracks().forEach((t) => t.stop());
          }
        } catch {
          // Handled natively by OS/browser
        }
      })();
    }

    onAuthenticate({
      uid: firebaseUser.uid,
      name: resolvedName,
      handle: email || phone || firebaseUser.uid,
      email,
      phoneNumber: phone || undefined,
      provider,
      avatar: firebaseUser.photoURL || ASSETS.creatorAvatar,
    });
    onClose();
  };

  const handleGoogleContinue = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const fbUser = await signInWithGooglePopup();
      completeFirebaseSignIn(fbUser, 'google');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookContinue = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const fbUser = await signInWithFacebookPopup();
      completeFirebaseSignIn(fbUser, 'facebook');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!emailInput.trim() || !passwordInput) {
      setErrorMsg('Please enter both email and password.');
      return;
    }
    if (mode === 'register' && passwordInput.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        const cleanName = fullName.trim() || emailInput.split('@')[0] || 'ZUNO Creator';
        const fbUser = await signUpWithEmailPassword(
          cleanName,
          emailInput,
          passwordInput
        );
        completeFirebaseSignIn(fbUser, 'email', cleanName);
      } else {
        const fbUser = await signInWithEmailPassword(emailInput, passwordInput);
        completeFirebaseSignIn(fbUser, 'email');
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!emailInput.trim()) {
      setErrorMsg('Enter your email address above first to receive a password reset link.');
      return;
    }
    setLoading(true);
    try {
      await sendEmailPasswordReset(emailInput);
      setInfoMsg('Password reset email sent. Check your inbox.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const conf = await sendPhoneOtpCode(phoneInput, 'zuno-recaptcha-container');
      setConfirmation(conf);
      setInfoMsg('OTP code sent to your phone number.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const cleanName = mode === 'register' ? fullName.trim() : undefined;
      const fbUser = await verifyPhoneOtpCode(confirmation, otpInput, cleanName);
      completeFirebaseSignIn(fbUser, 'phone', cleanName);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-label={mode === 'login' ? 'Log in to ZUNO' : 'Sign up for ZUNO'}
    >
      <div className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/35 overflow-hidden shadow-2xl shadow-[#8B5CF6]/20">
        {/* Top Row */}
        <div className="flex shrink-0 items-center justify-between px-5 pt-4 pb-2">
          <div className="flex items-center gap-2">
            {method !== 'menu' ? (
              <button
                type="button"
                onClick={() => {
                  if (method === 'phone' && confirmation) {
                    setConfirmation(null);
                    setOtpInput('');
                    setErrorMsg(null);
                    setInfoMsg(null);
                    return;
                  }
                  setMethod('menu');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                aria-label="Back to login options"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#121B42] text-white hover:bg-[#1B275C] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <ZunoAppIcon className="h-8 w-8 shrink-0" />
            )}
            <span className="text-xs font-bold tracking-wide text-slate-300 uppercase">
              ZUNO Account
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 pt-3 pb-6 space-y-4">
          <div className="space-y-1.5 text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-white">
              {mode === 'login' ? 'Log in to ZUNO' : 'Sign up for ZUNO'}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">
              {method === 'phone'
                ? 'Verify your phone number with a one-time SMS code.'
                : method === 'email'
                ? mode === 'register'
                  ? 'Create your ZUNO account with email and password.'
                  : 'Sign in with your registered email and password.'
                : 'Choose any login or sign-up method to keep your profile and videos synced.'}
            </p>
          </div>

          {method === 'menu' && (
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setMethod('phone');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="flex w-full min-h-[48px] items-center justify-center gap-3 rounded-xl bg-[#121B42] border border-[#00E5FF]/40 text-white text-sm font-bold hover:border-[#00E5FF] transition-colors cursor-pointer"
              >
                <Phone className="h-4 w-4 text-[#00E5FF]" />
                <span>Use Phone Number (OTP)</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setMethod('email');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="flex w-full min-h-[48px] items-center justify-center gap-3 rounded-xl bg-[#121B42] border border-slate-700 text-white text-sm font-bold hover:border-[#00E5FF] transition-colors cursor-pointer"
              >
                <Mail className="h-4 w-4 text-[#A78BFA]" />
                <span>Use Email &amp; Password</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleContinue}
                className="flex w-full min-h-[48px] items-center justify-center gap-3 rounded-xl bg-white text-[#0F172A] text-sm font-bold shadow-lg hover:bg-slate-100 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#0F172A]" />
                ) : (
                  <GoogleIcon />
                )}
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={handleFacebookContinue}
                className="flex w-full min-h-[48px] items-center justify-center gap-3 rounded-xl bg-[#1877F2] text-white text-sm font-bold shadow-lg hover:bg-[#166FE5] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <FacebookIcon />
                <span>Continue with Facebook</span>
              </button>
            </div>
          )}

          {method === 'phone' && (
            <div className="space-y-3">
              {!confirmation ? (
                <form onSubmit={handleSendPhoneOtp} className="space-y-3">
                  {mode === 'register' && (
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your Full Name (optional)"
                      maxLength={80}
                      className="w-full min-h-[46px] rounded-xl bg-[#05091A] border border-slate-700 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                    />
                  )}
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="Phone e.g. +923001234567 or 03001234567"
                    required
                    className="w-full min-h-[46px] rounded-xl bg-[#05091A] border border-slate-700 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-sm font-extrabold text-[#05091A] disabled:opacity-60 cursor-pointer"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{loading ? 'Sending OTP...' : 'Send Verification Code'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyPhoneOtp} className="space-y-3">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="Enter 6-digit OTP code"
                    maxLength={8}
                    required
                    className="w-full min-h-[48px] rounded-xl bg-[#05091A] border border-[#00E5FF]/50 px-3.5 text-center font-mono text-lg tracking-widest text-white placeholder:text-slate-500 placeholder:text-sm placeholder:tracking-normal focus:border-[#00E5FF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] text-sm font-extrabold text-[#05091A] disabled:opacity-60 cursor-pointer"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{loading ? 'Verifying...' : 'Verify OTP & Continue'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setConfirmation(null);
                      setOtpInput('');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="w-full text-xs font-semibold text-[#00E5FF] hover:underline cursor-pointer"
                  >
                    Change phone number / Resend code
                  </button>
                </form>
              )}
              <div id="zuno-recaptcha-container" />
            </div>
          )}

          {method === 'email' && (
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === 'register' && (
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  maxLength={80}
                  required
                  className="w-full min-h-[46px] rounded-xl bg-[#05091A] border border-slate-700 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                />
              )}
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Email address"
                required
                className="w-full min-h-[46px] rounded-xl bg-[#05091A] border border-slate-700 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
              />
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={
                    mode === 'register'
                      ? 'Create password (min 6 characters)'
                      : 'Password'
                  }
                  minLength={6}
                  required
                  className="w-full min-h-[46px] rounded-xl bg-[#05091A] border border-slate-700 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {mode === 'login' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handlePasswordReset}
                    className="text-xs font-semibold text-[#00E5FF] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] text-sm font-extrabold text-[#05091A] disabled:opacity-60 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {loading
                    ? 'Please wait...'
                    : mode === 'register'
                    ? 'Create Account'
                    : 'Log In'}
                </span>
              </button>
            </form>
          )}

          {infoMsg && (
            <div className="rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/40 px-3.5 py-2.5 text-xs font-medium text-[#00E5FF] text-left">
              {infoMsg}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 px-3.5 py-2.5 text-xs font-medium text-rose-300 text-left">
              {errorMsg}
            </div>
          )}

          <div className="rounded-xl bg-[#05091A] border border-slate-800/90 px-3.5 py-2.5 flex items-center gap-2.5 text-left">
            <ShieldCheck className="h-4 w-4 text-[#00E5FF] shrink-0" />
            <p className="text-[11px] text-slate-400 leading-snug">
              All videos, likes, comments, and registered accounts sync automatically with your ZUNO account.
            </p>
          </div>
        </div>

        {/* Footer Switch */}
        <div className="shrink-0 border-t border-slate-800 bg-[#070D24] px-6 py-4 text-center text-xs text-slate-300">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="font-bold text-[#00E5FF] hover:underline cursor-pointer"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="font-bold text-[#00E5FF] hover:underline cursor-pointer"
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
