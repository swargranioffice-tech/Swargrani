import React, { useMemo, useState } from 'react';
import { ConfirmationResult } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface AuthViewProps {
  initialTab?: 'login' | 'register';
}

function evaluatePasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (!pw) return { score: 0, label: 'Enter a password', color: '#E5DACB' };
  if (score <= 1) return { score: 1, label: 'Weak (use 8+ chars & numbers)', color: '#8B1E2B' };
  if (score === 2) return { score: 2, label: 'Fair (add uppercase or symbol)', color: '#B48E4D' };
  if (score === 3) return { score: 3, label: 'Good', color: '#2F6F4E' };
  return { score: 4, label: 'Strong', color: '#1F5132' };
}

export const AuthView: React.FC<AuthViewProps> = ({ initialTab = 'login' }) => {
  const {
    userProfile,
    isUserVerified,
    googleAuthLoading,
    signInWithGoogle,
    registerWithEmailPassword,
    loginWithEmailPassword,
    sendPasswordReset,
    resendVerificationEmail,
    refreshAuthUser,
    sendPhoneOtp,
    verifyPhoneOtp,
    setActivePolicy,
    navigateToHome,
    navigateToDashboard,
    navigateToCheckout,
    bagCount,
  } = useStore();

  const [tab, setTab] = useState<'login' | 'register' | 'otp' | 'forgot'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; providerHint?: boolean } | null>(
    null
  );

  const handleGoogleSignIn = async () => {
    setFeedback(null);
    const res = await signInWithGoogle();
    if (!res.ok) {
      setFeedback({ ok: false, text: res.message });
    }
  };

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // OTP fields
  const [otpName, setOtpName] = useState('');
  const [otpPhone, setOtpPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  // Forgot password field
  const [resetEmail, setResetEmail] = useState('');

  const pwStrength = useMemo(() => evaluatePasswordStrength(regPassword), [regPassword]);

  // If user is signed in & verified, show quick redirect actions
  if (userProfile.isSignedIn && isUserVerified) {
    return (
      <section className="py-14 sm:py-20 bg-[#FAF7F2] min-h-[70vh]">
        <div className="max-w-lg mx-auto px-4">
          <div className="p-8 rounded-xl bg-[#F3EDE2]/70 border border-[#C8A464]/50 text-center space-y-5">
            <CheckCircle2 className="w-10 h-10 mx-auto text-[#1F5132]" />
            <h1 className="font-serif text-3xl font-semibold text-[#1F1718]">
              Signed In as {userProfile.name}
            </h1>
            <p className="text-xs text-[#554749]">
              {userProfile.email || userProfile.phone} · Verified SWARGRANI Account
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
              <button
                type="button"
                onClick={() => navigateToDashboard('orders')}
                className="min-h-[44px] px-6 py-2.5 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
              >
                Open My Dashboard
              </button>
              {bagCount > 0 && (
                <button
                  type="button"
                  onClick={navigateToCheckout}
                  className="min-h-[44px] px-6 py-2.5 bg-[#C8A464] hover:bg-[#B48E4D] text-[#1F1718] text-xs font-semibold uppercase tracking-wider rounded-md"
                >
                  Continue to Checkout ({bagCount})
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Signed in via Email/Password but awaiting email link verification
  if (userProfile.isSignedIn && !isUserVerified) {
    return (
      <section className="py-14 sm:py-20 bg-[#FAF7F2] min-h-[70vh]">
        <div className="max-w-lg mx-auto px-4">
          <div className="p-8 rounded-xl bg-[#F3EDE2]/75 border border-[#C8A464]/50 space-y-5">
            <div className="flex items-center gap-3">
              <Mail className="w-6 h-6 text-[#5A1424]" />
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
                Verify Your Email Address
              </h1>
            </div>
            <p className="text-sm text-[#3B2E30] leading-relaxed">
              We sent a verification link to <strong>{userProfile.email}</strong>. Click the link in
              your inbox to unlock order placement, saved addresses, and invoices.
            </p>
            {feedback && (
              <p className={`text-xs font-medium ${feedback.ok ? 'text-[#1F5132]' : 'text-[#8B1E2B]'}`}>
                {feedback.text}
              </p>
            )}
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={async () => {
                  setLoading(true);
                  const ok = await refreshAuthUser();
                  setLoading(false);
                  if (ok) {
                    navigateToDashboard('profile');
                  } else {
                    setFeedback({
                      ok: false,
                      text: 'Verification not detected yet. Please click the email link first.',
                    });
                  }
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
              >
                <RefreshCw className="w-4 h-4" />
                <span>I&apos;ve Verified — Refresh</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={async () => {
                  setLoading(true);
                  const res = await resendVerificationEmail();
                  setLoading(false);
                  setFeedback({ ok: res.ok, text: res.message });
                }}
                className="min-h-[44px] px-5 py-2.5 border border-[#E5DACB] bg-[#FAF7F2] text-[#1F1718] text-xs font-semibold rounded-md"
              >
                Resend Email
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) {
      setFeedback({ ok: false, text: 'Enter your email address and password.' });
      return;
    }
    setLoading(true);
    setFeedback(null);
    const res = await loginWithEmailPassword(loginEmail, loginPassword);
    setLoading(false);
    setFeedback({ ok: res.ok, text: res.message, providerHint: res.providerNotEnabled });
    if (res.ok && !res.needsEmailVerification) {
      navigateToDashboard('orders');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedMobile = mobile.replace(/\D/g, '').slice(-10);
    if (fullName.trim().length < 2) {
      setFeedback({ ok: false, text: 'Please enter your full name.' });
      return;
    }
    if (!/^[6-9][0-9]{9}$/.test(cleanedMobile)) {
      setFeedback({ ok: false, text: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setFeedback({ ok: false, text: 'Please enter a valid email address.' });
      return;
    }
    if (regPassword.length < 8) {
      setFeedback({ ok: false, text: 'Password must be at least 8 characters long.' });
      return;
    }
    if (regPassword !== confirmPassword) {
      setFeedback({ ok: false, text: 'Passwords do not match.' });
      return;
    }
    if (!acceptedTerms) {
      setFeedback({ ok: false, text: 'Please accept the Terms & Conditions and Privacy Policy.' });
      return;
    }

    setLoading(true);
    setFeedback(null);
    const res = await registerWithEmailPassword({
      fullName: fullName.trim(),
      mobile: `+91${cleanedMobile}`,
      email: regEmail.trim(),
      password: regPassword,
    });
    setLoading(false);
    setFeedback({ ok: res.ok, text: res.message, providerHint: res.providerNotEnabled });
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = otpPhone.replace(/\D/g, '').slice(-10);
    if (!/^[6-9][0-9]{9}$/.test(digits)) {
      setFeedback({ ok: false, text: 'Enter a valid 10-digit Indian mobile number.' });
      return;
    }
    setLoading(true);
    setFeedback(null);
    const res = await sendPhoneOtp(`+91${digits}`, 'swargrani-recaptcha-container');
    setLoading(false);
    if (res.ok && res.confirmationResult) {
      setConfirmationResult(res.confirmationResult);
    }
    setFeedback({ ok: res.ok, text: res.message, providerHint: res.providerNotEnabled });
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult || otpCode.trim().length < 6) {
      setFeedback({ ok: false, text: 'Enter the 6-digit OTP sent to your mobile.' });
      return;
    }
    setLoading(true);
    setFeedback(null);
    const res = await verifyPhoneOtp(confirmationResult, otpCode, otpName);
    setLoading(false);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      navigateToDashboard('orders');
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setFeedback({ ok: false, text: 'Please enter a valid registered email address.' });
      return;
    }
    setLoading(true);
    const res = await sendPasswordReset(resetEmail);
    setLoading(false);
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <section className="py-10 sm:py-16 bg-[#FAF7F2] min-h-[75vh]">
      <div className="max-w-xl mx-auto px-4 space-y-6">
        <button
          type="button"
          onClick={navigateToHome}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A1424] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to SWARGRANI</span>
        </button>

        <div className="bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 sm:px-8 pt-7 pb-5 border-b border-[#E5DACB] bg-[#F3EDE2]/50 space-y-1.5">
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#5A1424] font-semibold">
              SWARGRANI Client Atelier
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#1F1718]">
              {tab === 'register'
                ? 'Create Patron Account'
                : tab === 'otp'
                  ? 'Mobile OTP Sign In'
                  : tab === 'forgot'
                    ? 'Reset Account Password'
                    : 'Sign In to SWARGRANI'}
            </h1>
          </div>

          {/* Auth Method Tabs */}
          <div className="grid grid-cols-3 border-b border-[#E5DACB] text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setFeedback(null);
              }}
              className={`py-3 text-center transition-colors ${
                tab === 'login' || tab === 'forgot'
                  ? 'bg-[#5A1424] text-[#FAF7F2]'
                  : 'bg-[#F3EDE2]/40 text-[#554749] hover:text-[#1F1718]'
              }`}
            >
              Email Login
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setFeedback(null);
              }}
              className={`py-3 text-center transition-colors ${
                tab === 'register'
                  ? 'bg-[#5A1424] text-[#FAF7F2]'
                  : 'bg-[#F3EDE2]/40 text-[#554749] hover:text-[#1F1718]'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('otp');
                setFeedback(null);
              }}
              className={`py-3 text-center transition-colors ${
                tab === 'otp'
                  ? 'bg-[#5A1424] text-[#FAF7F2]'
                  : 'bg-[#F3EDE2]/40 text-[#554749] hover:text-[#1F1718]'
              }`}
            >
              Mobile OTP
            </button>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Instant Google Sign-In */}
            <button
              type="button"
              disabled={googleAuthLoading || loading}
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2.5 min-h-[46px] px-5 py-3 border border-[#C8A464] bg-[#FFFFFF] hover:bg-[#F3EDE2] disabled:opacity-65 disabled:cursor-not-allowed text-[#1F1718] text-xs font-semibold uppercase tracking-wider rounded-md shadow-xs transition-colors"
            >
              {googleAuthLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#5A1424]" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29A7.12 7.12 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.62H1.29A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
              )}
              <span>
                {googleAuthLoading ? 'Signing in with Google...' : 'Continue Instantly with Google'}
              </span>
            </button>

            <div className="relative flex items-center justify-center">
              <span className="w-full border-t border-[#E5DACB]" />
              <span className="px-3 bg-[#FAF7F2] text-[11px] uppercase tracking-wider text-[#6B5D5F]">
                or
              </span>
              <span className="w-full border-t border-[#E5DACB]" />
            </div>

            {/* Feedback Banner */}
            {feedback && (
              <div
                role="alert"
                className={`p-3.5 rounded-lg border text-xs space-y-1.5 ${
                  feedback.ok
                    ? 'bg-[#EAF4EE] border-[#1F5132]/30 text-[#1F5132]'
                    : 'bg-[#F6EAEC] border-[#8B1E2B]/30 text-[#8B1E2B]'
                }`}
              >
                <div className="flex items-start gap-2 font-medium">
                  {feedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.text}</span>
                </div>
                {feedback.providerHint && (
                  <p className="text-[11px] text-[#554749] pl-6">
                    You can also sign in right now using the &ldquo;Continue Instantly with Google&rdquo; button above.
                  </p>
                )}
              </div>
            )}

            {/* 1. Email Login Form */}
            {tab === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
                <div>
                  <label htmlFor="login-email" className="font-semibold text-[#1F1718]">
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="ananya@example.com"
                    className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm focus:outline-none focus:border-[#5A1424]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="font-semibold text-[#1F1718]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetEmail(loginEmail);
                        setTab('forgot');
                        setFeedback(null);
                      }}
                      className="text-[11px] font-semibold text-[#5A1424] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm focus:outline-none focus:border-[#5A1424]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  <span>Sign In</span>
                </button>
              </form>
            )}

            {/* 2. Customer Registration Form */}
            {tab === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="reg-name" className="font-semibold text-[#1F1718]">
                      Full Name *
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Meera Kapoor"
                      className="mt-1.5 w-full min-h-[42px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm focus:outline-none focus:border-[#5A1424]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-mobile" className="font-semibold text-[#1F1718]">
                      Mobile Number (+91) *
                    </label>
                    <input
                      id="reg-mobile"
                      type="tel"
                      required
                      maxLength={10}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                      placeholder="9876543210"
                      className="mt-1.5 w-full min-h-[42px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm tabular-nums focus:outline-none focus:border-[#5A1424]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-email" className="font-semibold text-[#1F1718]">
                    Email Address *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="meera@example.com"
                    className="mt-1.5 w-full min-h-[42px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm focus:outline-none focus:border-[#5A1424]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="reg-password" className="font-semibold text-[#1F1718]">
                      Password *
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      className="mt-1.5 w-full min-h-[42px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm focus:outline-none focus:border-[#5A1424]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-confirm" className="font-semibold text-[#1F1718]">
                      Confirm Password *
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="mt-1.5 w-full min-h-[42px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm focus:outline-none focus:border-[#5A1424]"
                    />
                  </div>
                </div>

                {/* Password Strength Meter */}
                {regPassword && (
                  <div className="space-y-1">
                    <div className="grid grid-cols-4 gap-1.5 h-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className="rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              pwStrength.score >= step ? pwStrength.color : '#E5DACB',
                          }}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] font-medium" style={{ color: pwStrength.color }}>
                      Strength: {pwStrength.label}
                    </p>
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-xs text-[#3B2E30] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#5A1424]"
                  />
                  <span>
                    I accept SWARGRANI&apos;s{' '}
                    <button
                      type="button"
                      onClick={() => setActivePolicy('terms')}
                      className="font-semibold text-[#5A1424] underline"
                    >
                      Terms &amp; Conditions
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={() => setActivePolicy('privacy')}
                      className="font-semibold text-[#5A1424] underline"
                    >
                      Privacy Policy
                    </button>
                    .
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  <span>Create Account &amp; Verify Email</span>
                </button>
              </form>
            )}

            {/* 3. Mobile OTP Sign In */}
            {tab === 'otp' && (
              <div className="space-y-4 text-xs">
                <div id="swargrani-recaptcha-container" />
                {!confirmationResult ? (
                  <form onSubmit={handleSendOtp} className="space-y-4">
                    <div>
                      <label htmlFor="otp-name" className="font-semibold text-[#1F1718]">
                        Your Name (for new patrons)
                      </label>
                      <input
                        id="otp-name"
                        type="text"
                        value={otpName}
                        onChange={(e) => setOtpName(e.target.value)}
                        placeholder="Priya Sharma"
                        className="mt-1.5 w-full min-h-[42px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="otp-phone" className="font-semibold text-[#1F1718]">
                        10-Digit Mobile Number (+91)
                      </label>
                      <input
                        id="otp-phone"
                        type="tel"
                        maxLength={10}
                        required
                        value={otpPhone}
                        onChange={(e) => setOtpPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="9876543210"
                        className="mt-1.5 w-full min-h-[42px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm tabular-nums"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
                    >
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
                      <span>Send Verification OTP</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div>
                      <label htmlFor="otp-code" className="font-semibold text-[#1F1718]">
                        6-Digit Verification OTP
                      </label>
                      <input
                        id="otp-code"
                        type="text"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-base tracking-[0.25em] text-center tabular-nums"
                      />
                    </div>
                    <div className="flex gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmationResult(null);
                          setOtpCode('');
                        }}
                        className="px-4 min-h-[44px] border border-[#E5DACB] rounded-md font-semibold"
                      >
                        Change Number
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 bg-[#5A1424] text-[#FAF7F2] font-semibold uppercase tracking-wider rounded-md"
                      >
                        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>Verify &amp; Sign In</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* 4. Forgot / Reset Password */}
            {tab === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-4 text-xs">
                <div>
                  <label htmlFor="reset-email" className="font-semibold text-[#1F1718]">
                    Registered Email Address
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="ananya@example.com"
                    className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setTab('login')}
                    className="px-4 min-h-[44px] border border-[#E5DACB] rounded-md font-semibold"
                  >
                    Back to Login
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 bg-[#5A1424] text-[#FAF7F2] font-semibold uppercase tracking-wider rounded-md"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    <span>Send Reset Link</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
