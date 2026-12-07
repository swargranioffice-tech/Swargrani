import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const AdminLoginView: React.FC = () => {
  const {
    authReady,
    userProfile,
    storeSettings,
    googleAuthLoading,
    signInWithGoogle,
    signOutUser,
    navigateToAdmin,
    navigateToHome,
  } = useStore();

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const handleGoogleLogin = async () => {
    setFeedback(null);
    const res = await signInWithGoogle();
    if (!res.ok) {
      setFeedback({ ok: false, text: res.message });
    }
  };

  useEffect(() => {
    if (authReady && userProfile.isSignedIn && userProfile.isAdmin) {
      navigateToAdmin('overview');
    }
  }, [authReady, userProfile.isSignedIn, userProfile.isAdmin, navigateToAdmin]);

  // Brief session check state to avoid login flash on page reload
  if (!authReady) {
    return (
      <section className="min-h-[82vh] bg-[#FAF7F2] py-16 px-4 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#5A1424]" />
          <p className="text-xs font-medium text-[#554749]">Verifying administrator session...</p>
        </div>
      </section>
    );
  }

  // Unauthorized guard: signed in, but NOT in admins / bootstrapped Super Admin
  if (authReady && userProfile.isSignedIn && !userProfile.isAdmin) {
    return (
      <section className="min-h-[82vh] bg-[#FAF7F2] py-16 px-4 flex items-center justify-center">
        <div className="w-full max-w-lg bg-white border border-[#8B1E2B]/30 rounded-xl p-7 sm:p-8 space-y-5 text-center shadow-xs">
          <ShieldAlert className="w-11 h-11 mx-auto text-[#8B1E2B]" />
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8B1E2B] font-semibold">
              Unauthorized Access Blocked
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
              Administrator Privileges Required
            </h1>
          </div>
          <p className="text-sm text-[#554749] leading-relaxed">
            Signed in as <strong>{userProfile.email}</strong>. This Google account does not hold
            an active Super Admin, Product Manager, Order Manager, Inventory Manager, or Customer
            Support role. Sign out and choose your authorized admin Google account.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={signOutUser}
              className="min-h-[44px] px-5 py-2.5 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
            >
              Sign Out &amp; Switch Account
            </button>
            <button
              type="button"
              onClick={navigateToHome}
              className="min-h-[44px] px-5 py-2.5 border border-[#E5DACB] hover:border-[#5A1424] text-xs font-semibold text-[#1F1718] rounded-md"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-[85vh] bg-[#FAF7F2] py-12 sm:py-16 px-4 flex items-center justify-center">
      <div className="w-full max-w-md space-y-6">
        <button
          type="button"
          onClick={navigateToHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A1424] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to {storeSettings.brandName} Storefront</span>
        </button>

        <div className="bg-white border border-[#E5DACB] rounded-xl p-7 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2 border-b border-[#E9DFD0] pb-5">
            <div className="flex items-center gap-2 text-[#5A1424]">
              <ShieldCheck className="w-5 h-5 text-[#C8A464]" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em]">
                {storeSettings.brandName} Business Suite
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
              Administrator Sign In
            </h1>
            <p className="text-xs text-[#6B5D5F] leading-relaxed">
              Sign in with your authorized Google account for Super Admin, Product, Order,
              Inventory, and Support access.
            </p>
          </div>

          {feedback && (
            <div
              role="alert"
              className={`p-3.5 rounded-lg border flex items-start gap-2 text-xs font-medium ${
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
            onClick={handleGoogleLogin}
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
            <span>
              {googleAuthLoading
                ? 'Signing in with Google...'
                : 'Sign In with Admin Google Account'}
            </span>
          </button>

          <p className="text-[11px] text-[#6B5D5F] text-center leading-relaxed">
            Use the Super Admin or invited staff Google account to enter the SWARGRANI Admin
            Portal.
          </p>
        </div>
      </div>
    </section>
  );
};
