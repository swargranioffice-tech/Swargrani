import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Package,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface AuthViewProps {
  initialTab?: 'login' | 'register';
}

export const AuthView: React.FC<AuthViewProps> = ({ initialTab = 'login' }) => {
  const {
    authReady,
    userProfile,
    isUserVerified,
    googleAuthLoading,
    signInWithGoogle,
    setActivePolicy,
    navigateToHome,
    navigateToDashboard,
    navigateToCheckout,
    navigateToAdmin,
    navigateToAdminLogin,
    bagCount,
  } = useStore();

  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleGoogleSignIn = async () => {
    setFeedback(null);
    const res = await signInWithGoogle();
    if (!res.ok) {
      setFeedback({ ok: false, text: res.message });
    }
  };

  if (!authReady) {
    return (
      <section className="py-16 sm:py-24 bg-[#FAF7F2] min-h-[70vh] flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#5A1424]" />
          <p className="text-xs font-medium text-[#554749]">Checking your SWARGRANI session...</p>
        </div>
      </section>
    );
  }

  // Signed-in verified state with instant next actions
  if (userProfile.isSignedIn && isUserVerified) {
    return (
      <section className="py-12 sm:py-20 bg-[#FAF7F2] min-h-[70vh]">
        <div className="max-w-lg mx-auto px-4">
          <div className="p-7 sm:p-8 rounded-xl bg-white border border-[#C8A464]/50 shadow-xs text-center space-y-5">
            <CheckCircle2 className="w-10 h-10 mx-auto text-[#1F5132]" />
            <div className="space-y-1">
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
                Signed In as {userProfile.name}
              </h1>
              <p className="text-xs text-[#554749]">
                {userProfile.email || userProfile.phone} · Verified SWARGRANI Account
              </p>
            </div>
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2 justify-center">
              <button
                type="button"
                onClick={() => navigateToDashboard('orders')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
              >
                <Package className="w-4 h-4" />
                <span>Open My Dashboard</span>
              </button>
              {bagCount > 0 && (
                <button
                  type="button"
                  onClick={navigateToCheckout}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 bg-[#C8A464] hover:bg-[#B48E4D] text-[#1F1718] text-xs font-semibold uppercase tracking-wider rounded-md"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Continue to Checkout ({bagCount})</span>
                </button>
              )}
              {userProfile.isAdmin && (
                <button
                  type="button"
                  onClick={() => navigateToAdmin('overview')}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 border border-[#C8A464] bg-[#F3EDE2] hover:bg-[#E9DFD0] text-[#1F1718] text-xs font-semibold uppercase tracking-wider rounded-md"
                >
                  <ShieldCheck className="w-4 h-4 text-[#5A1424]" />
                  <span>Open Admin Portal</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-10 sm:py-16 bg-[#FAF7F2] min-h-[75vh]">
      <div className="max-w-md mx-auto px-4 space-y-6">
        <button
          type="button"
          onClick={navigateToHome}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A1424] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to SWARGRANI</span>
        </button>

        <div className="bg-white border border-[#C8A464]/50 rounded-xl shadow-xs overflow-hidden">
          <div className="px-6 sm:px-8 pt-7 pb-5 border-b border-[#E5DACB] bg-[#F3EDE2]/55 space-y-1.5">
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#5A1424] font-semibold">
              SWARGRANI Client Atelier
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
              {initialTab === 'register' ? 'Create Patron Account' : 'Sign In to SWARGRANI'}
            </h1>
            <p className="text-xs text-[#554749] leading-relaxed">
              Use your Google account for instant, one-click access to saved wholesale bags, GST
              invoices, delivery addresses, and order tracking.
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {feedback && (
              <div
                role="alert"
                className={`p-3.5 rounded-lg border text-xs flex items-start gap-2 font-medium ${
                  feedback.ok
                    ? 'bg-[#EAF4EE] border-[#1F5132]/30 text-[#1F5132]'
                    : 'bg-[#F6EAEC] border-[#8B1E2B]/30 text-[#8B1E2B]'
                }`}
              >
                {feedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="button"
              disabled={googleAuthLoading}
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-3 min-h-[48px] px-5 py-3 bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-65 disabled:cursor-not-allowed text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md shadow-xs transition-colors"
            >
              {googleAuthLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#FAF7F2]" />
              ) : (
                <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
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
                </span>
              )}
              <span>{googleAuthLoading ? 'Signing in with Google...' : 'Continue with Google'}</span>
            </button>

            <div className="rounded-lg bg-[#FAF7F2] border border-[#E5DACB] p-4 space-y-2 text-xs text-[#554749]">
              <p className="font-semibold text-[#1F1718] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#5A1424]" />
                <span>Why Google Sign-In?</span>
              </p>
              <ul className="space-y-1 pl-5 list-disc">
                <li>Works instantly for both new &amp; returning wholesale buyers</li>
                <li>No passwords to remember — verified automatically</li>
                <li>Syncs your wholesale bag, wishlist, GST details &amp; invoices</li>
              </ul>
            </div>

            <p className="text-[11px] text-center text-[#6B5D5F] leading-relaxed">
              By continuing, you agree to SWARGRANI&apos;s{' '}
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
            </p>

            <div className="pt-4 border-t border-[#E5DACB] flex items-center justify-between text-xs">
              <span className="text-[#6B5D5F]">Store Administrator?</span>
              <button
                type="button"
                onClick={navigateToAdminLogin}
                className="font-semibold text-[#5A1424] hover:underline"
              >
                Admin Login
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
