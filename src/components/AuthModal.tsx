import React, { useState } from 'react';
import { KeyRound, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface Props {
  open: boolean;
  onClose: () => void;
}

type Mode = 'login' | 'register' | 'forgot';

export const AuthModal: React.FC<Props> = ({ open, onClose }) => {
  const {
    firebaseUser,
    authError,
    clearAuthError,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendResetEmail,
    resendVerification,
    refreshVerification,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [birthYear, setBirthYear] = useState('1998');
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!open) return null;

  const needsVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMessage(null);
    clearAuthError();

    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
        onClose();
      } else if (mode === 'register') {
        const parsedYear = Number(birthYear);
        await registerWithEmail(name, email, password, phone, Number.isFinite(parsedYear) ? parsedYear : undefined);
        setStatusMessage('Verification email sent. Please check your inbox and verify your address.');
      } else if (mode === 'forgot') {
        await sendResetEmail(email);
        setStatusMessage('Password reset email sent. Check your inbox to set a new password.');
      }
    } catch {
      // authError handles display
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setStatusMessage(null);
    clearAuthError();
    try {
      await loginWithGoogle();
      onClose();
    } catch {
      // authError handles display
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#121218] border border-white/10 rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="text-2xl font-semibold text-[#F4F2EE]">24×7 HIGH Access</h2>
            <p className="text-xs text-neutral-400">Where Every Hour Becomes an Experience</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {needsVerification ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/30 space-y-2">
                <div className="flex items-center gap-2 text-[#D4AF37] font-medium text-sm">
                  <Mail className="w-4 h-4" />
                  <span>Verify Your Email Address</span>
                </div>
                <p className="text-xs text-neutral-300 leading-relaxed">
                  We sent a verification link to <span className="text-white font-medium">{firebaseUser?.email}</span>.
                  Please confirm your email to unlock reservations, orders, and loyalty privileges.
                </p>
              </div>
              {statusMessage && (
                <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
                  {statusMessage}
                </p>
              )}
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const ok = await refreshVerification();
                    setBusy(false);
                    if (ok) onClose();
                    else setStatusMessage('Email is not verified yet. Please click the link in your inbox.');
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] text-sm font-semibold hover:bg-[#E2C25B] transition-colors flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  I Have Verified — Continue
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await resendVerification();
                    setStatusMessage('Verification email resent.');
                  }}
                  className="w-full py-2 px-4 rounded-lg border border-white/15 text-neutral-200 text-sm hover:bg-white/5 transition-colors"
                >
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                  }}
                  className="text-xs text-neutral-400 hover:text-white py-1"
                >
                  Sign out and use another account
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full py-2.5 px-4 rounded-lg bg-white text-[#09090C] text-sm font-semibold hover:bg-neutral-200 transition-colors flex items-center justify-center gap-2.5"
              >
                <ShieldCheck className="w-4 h-4 text-[#09090C]" />
                Continue with Google
              </button>

              <div className="flex items-center gap-3 text-xs text-neutral-500">
                <span className="h-px flex-1 bg-white/10" />
                <span>or with email</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 bg-[#09090C] rounded-lg border border-white/10">
                {(['login', 'register', 'forgot'] as Mode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMode(m);
                      clearAuthError();
                      setStatusMessage(null);
                    }}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      mode === m
                        ? 'bg-[#1D1D26] text-[#D4AF37]'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {m === 'login' ? 'Sign In' : m === 'register' ? 'Register' : 'Reset'}
                  </button>
                ))}
              </div>

              {authError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-300 leading-relaxed">
                  {authError}
                </div>
              )}

              {statusMessage && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 leading-relaxed">
                  {statusMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Mehta"
                      className="w-full px-3.5 py-2 rounded-lg bg-[#09090C] border border-white/15 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs text-neutral-400 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="guest@example.com"
                    className="w-full px-3.5 py-2 rounded-lg bg-[#09090C] border border-white/15 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2 rounded-lg bg-[#09090C] border border-white/15 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                )}

                {mode === 'register' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1">Phone (Optional)</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98..."
                        className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1">Birth Year (21+ Check)</label>
                      <input
                        type="number"
                        min={1925}
                        max={2010}
                        required
                        value={birthYear}
                        onChange={(e) => setBirthYear(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-sm text-white tabular-nums focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] text-sm font-semibold hover:bg-[#E2C25B] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  {busy
                    ? 'Processing...'
                    : mode === 'login'
                    ? 'Sign In'
                    : mode === 'register'
                    ? 'Create Guest Account'
                    : 'Send Password Reset Link'}
                </button>
              </form>

              <p className="text-[11px] text-neutral-500 leading-relaxed">
                New registrations receive Guest Customer access. Staff and Manager privileges are assigned securely by a Super Admin.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
