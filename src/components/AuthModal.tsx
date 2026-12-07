import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useCms } from '../contexts/CmsContext';

interface AuthModalProps {
  open: boolean;
  initialResetToken?: string | null;
  onResetTokenConsumed?: () => void;
  onClose: () => void;
  onAdminAuthenticated: () => void;
}

type AuthMode = 'login' | 'register' | 'setup-owner' | 'forgot' | 'reset';

export function AuthModal({
  open,
  initialResetToken = null,
  onResetTokenConsumed,
  onClose,
  onAdminAuthenticated,
}: AuthModalProps) {
  const {
    user,
    isAdmin,
    needsAdminSetup,
    ownerEmailHint,
    signInWithEmail,
    registerWithEmail,
    setupOwnerAccount,
    requestPasswordReset,
    confirmPasswordReset,
    logout,
    sessionExpiredMessage,
    clearSessionExpiredMessage,
  } = useCms();

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialResetToken) {
      setMode('reset');
      setResetToken(initialResetToken);
      setPassword('');
      setConfirmPassword('');
      setErrorMsg(null);
      setInfoMsg('Reset link detected. Choose your new password below.');
    } else {
      setMode('login');
      setErrorMsg(null);
      setInfoMsg(sessionExpiredMessage || null);
    }
  }, [open, initialResetToken, sessionExpiredMessage]);

  if (!open) return null;

  const handleClose = () => {
    setErrorMsg(null);
    setInfoMsg(null);
    clearSessionExpiredMessage();
    if (resetToken) {
      setResetToken('');
      onResetTokenConsumed?.();
    }
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'setup-owner') {
        const isOwnerAdmin = await setupOwnerAccount(
          email || ownerEmailHint,
          password,
          fullName || 'Site Owner',
        );
        if (isOwnerAdmin) {
          onAdminAuthenticated();
        }
        return;
      }

      if (mode === 'forgot') {
        const msg = await requestPasswordReset(email);
        setInfoMsg(msg);
        setResetToken('');
        setResetCode('');
        setPassword('');
        setConfirmPassword('');
        setMode('reset');
        return;
      }

      if (mode === 'reset') {
        if (password !== confirmPassword) {
          setErrorMsg('Passwords do not match.');
          return;
        }
        const isUserAdmin = await confirmPasswordReset({
          email: resetToken ? undefined : email,
          code: resetToken ? undefined : resetCode,
          token: resetToken || undefined,
          newPassword: password,
        });
        setResetToken('');
        setResetCode('');
        setPassword('');
        setConfirmPassword('');
        onResetTokenConsumed?.();
        if (isUserAdmin) {
          onAdminAuthenticated();
        } else {
          setInfoMsg('Your password has been updated and you are now signed in.');
        }
        return;
      }

      if (mode === 'login') {
        const isUserAdmin = await signInWithEmail(email, password);
        if (isUserAdmin) {
          onAdminAuthenticated();
        } else {
          setInfoMsg('Signed in successfully.');
        }
      } else {
        await registerWithEmail(email, password, fullName);
        setInfoMsg('Account created and signed in.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete request.');
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle = user
    ? 'Your Account'
    : mode === 'forgot' || mode === 'reset'
    ? 'Reset Password'
    : mode === 'register'
    ? 'Create Account'
    : mode === 'setup-owner'
    ? 'Owner Setup'
    : 'Sign In';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 backdrop-blur-xs p-4 font-['Plus_Jakarta_Sans',sans-serif] antialiased"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-auth-title"
    >
      <div className="bg-white border border-neutral-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-neutral-950 text-white flex items-center justify-center shrink-0">
              {mode === 'forgot' || mode === 'reset' ? (
                <KeyRound className="w-4 h-4" />
              ) : (
                <UserIcon className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 id="user-auth-title" className="text-base font-semibold tracking-tight text-neutral-950">
                {modalTitle}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close account modal"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-950 hover:bg-neutral-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {user ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
                {user.displayName && (
                  <p className="text-sm font-semibold text-neutral-950">{user.displayName}</p>
                )}
                <p className="text-sm text-neutral-700 font-medium">{user.email}</p>
                <p className="text-xs text-neutral-500">
                  {isAdmin ? 'Administrator · Site customization enabled' : 'Signed in'}
                </p>
              </div>

              {infoMsg && (
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-800">
                  {infoMsg}
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-2.5">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onAdminAuthenticated}
                    className="flex-1 py-2.5 px-4 bg-neutral-950 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap"
                  >
                    Open Customization Studio
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void logout()}
                  className={`py-2.5 px-4 bg-white border border-neutral-200 text-neutral-800 text-sm font-semibold rounded-lg hover:bg-neutral-50 hover:border-neutral-300 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    isAdmin ? '' : 'w-full'
                  }`}
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {needsAdminSetup && mode !== 'setup-owner' && mode !== 'forgot' && mode !== 'reset' && (
                <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-950">
                      <ShieldCheck className="w-4 h-4" /> First-Time Owner Setup
                    </div>
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      Set your initial password for{' '}
                      <span className="font-['JetBrains_Mono',monospace] font-medium text-neutral-900">
                        {ownerEmailHint}
                      </span>{' '}
                      to claim site customization access.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('setup-owner');
                      setEmail(ownerEmailHint);
                      setFullName('Site Owner');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="px-3 py-1.5 bg-neutral-950 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Set Password
                  </button>
                </div>
              )}

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-800">
                  {infoMsg}
                </div>
              )}


              {mode === 'setup-owner' && (
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 flex items-center justify-between gap-2">
                  <span>
                    Creating initial owner credentials for{' '}
                    <strong className="font-['JetBrains_Mono',monospace] text-neutral-950">
                      {ownerEmailHint}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="text-neutral-950 font-semibold hover:underline shrink-0"
                  >
                    Back
                  </button>
                </div>
              )}

              {(mode === 'forgot' || mode === 'reset') && (
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setResetToken('');
                      setErrorMsg(null);
                      setInfoMsg(null);
                      onResetTokenConsumed?.();
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-neutral-600 hover:text-neutral-950 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                  </button>
                  {mode === 'forgot' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setErrorMsg(null);
                      }}
                      className="font-semibold text-neutral-950 hover:underline"
                    >
                      Already have a code?
                    </button>
                  )}
                  {mode === 'reset' && !resetToken && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg(null);
                      }}
                      className="font-semibold text-neutral-950 hover:underline"
                    >
                      Resend code
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {(mode === 'register' || mode === 'setup-owner') && (
                  <div className="space-y-1.5">
                    <label htmlFor="auth-name" className="block text-xs font-semibold text-neutral-700">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-name"
                        type="text"
                        required
                        maxLength={80}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your Name"
                        className="w-full pl-10 pr-4 py-2.5 text-sm text-neutral-950 placeholder:text-neutral-400 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 focus:bg-white transition-colors"
                      />
                    </div>
                  </div>
                )}

                {!(mode === 'reset' && Boolean(resetToken)) && (
                  <div className="space-y-1.5">
                    <label htmlFor="auth-email" className="block text-xs font-semibold text-neutral-700">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-email"
                        type="email"
                        required
                        readOnly={mode === 'setup-owner'}
                        value={mode === 'setup-owner' ? ownerEmailHint : email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full pl-10 pr-4 py-2.5 text-sm text-neutral-950 placeholder:text-neutral-400 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 focus:bg-white transition-colors"
                      />
                    </div>
                  </div>
                )}

                {mode === 'reset' && !resetToken && (
                  <div className="space-y-1.5">
                    <label htmlFor="auth-reset-code" className="block text-xs font-semibold text-neutral-700">
                      6-Digit Verification Code
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-reset-code"
                        type="text"
                        inputMode="numeric"
                        pattern="\d{6}"
                        maxLength={6}
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full pl-10 pr-4 py-2.5 text-sm font-['JetBrains_Mono',monospace] tracking-widest text-neutral-950 placeholder:text-neutral-400 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 focus:bg-white transition-colors"
                      />
                    </div>
                  </div>
                )}

                {mode !== 'forgot' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="auth-password" className="block text-xs font-semibold text-neutral-700">
                        {mode === 'reset' ? 'New Password' : 'Password'}
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('forgot');
                            setErrorMsg(null);
                            setInfoMsg(null);
                          }}
                          className="text-xs font-semibold text-neutral-700 hover:text-neutral-950 hover:underline transition-colors"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={mode === 'setup-owner' ? 8 : 6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          mode === 'setup-owner'
                            ? 'Choose owner password (min 8 chars)'
                            : mode === 'reset'
                            ? 'Enter new password (min 6 chars)'
                            : mode === 'register'
                            ? 'Create a password (min 6 chars)'
                            : 'Enter your password'
                        }
                        className="w-full pl-10 pr-10 py-2.5 text-sm text-neutral-950 placeholder:text-neutral-400 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 focus:bg-white transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-950 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'reset' && (
                  <div className="space-y-1.5">
                    <label htmlFor="auth-confirm-password" className="block text-xs font-semibold text-neutral-700">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your new password"
                        className="w-full pl-10 pr-4 py-2.5 text-sm text-neutral-950 placeholder:text-neutral-400 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 focus:bg-white transition-colors"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-neutral-950 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors disabled:opacity-50"
                >
                  {submitting
                    ? 'Please wait...'
                    : mode === 'setup-owner'
                    ? 'Claim Owner Access'
                    : mode === 'forgot'
                    ? 'Send Reset Code'
                    : mode === 'reset'
                    ? 'Update Password'
                    : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
                </button>
              </form>

              {(mode === 'login' || mode === 'register') && (
                <div className="pt-3 border-t border-neutral-100 text-center text-xs text-neutral-600">
                  {mode === 'login' ? (
                    <span>
                      New here?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('register');
                          setErrorMsg(null);
                          setInfoMsg(null);
                        }}
                        className="font-semibold text-neutral-950 hover:underline"
                      >
                        Register
                      </button>
                    </span>
                  ) : (
                    <span>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setErrorMsg(null);
                          setInfoMsg(null);
                        }}
                        className="font-semibold text-neutral-950 hover:underline"
                      >
                        Sign In
                      </button>
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
