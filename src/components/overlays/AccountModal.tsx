import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Package,
  ShieldCheck,
  Truck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const AccountModal: React.FC = () => {
  const {
    isAccountOpen,
    setAccountOpen,
    userProfile,
    orders,
    googleAuthLoading,
    signInWithGoogle,
    signOutUser,
    wishlist,
    bagCount,
    setWishlistOpen,
    setBagOpen,
    navigateToAuth,
    navigateToDashboard,
    navigateToAdmin,
    navigateToAdminLogin,
  } = useStore();

  const [googleError, setGoogleError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setGoogleError(null);
    const res = await signInWithGoogle();
    if (!res.ok) {
      setGoogleError(res.message);
    }
  };

  return (
    <AnimatePresence>
      {isAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAccountOpen(false)}
            className="fixed inset-0 bg-[#1F1718]/50 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22 }}
            role="dialog"
            aria-modal="true"
            aria-label="SWARGRANI Client Account"
            className="relative z-10 w-full max-w-md bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl p-6 sm:p-7"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#E5DACB]">
              <div className="flex items-center gap-2.5">
                <User className="w-5 h-5 text-[#5A1424]" />
                <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  {userProfile.isSignedIn ? 'Patron Account' : 'Sign In to SWARGRANI'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAccountOpen(false)}
                aria-label="Close account modal"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#1F1718] hover:bg-[#F3EDE2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {userProfile.isSignedIn ? (
              <div className="mt-5 space-y-5">
                <div className="p-4 rounded-lg bg-[#F3EDE2] border border-[#E5DACB] space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-serif text-xl font-semibold text-[#1F1718]">
                      {userProfile.name}
                    </p>
                    {userProfile.isAdmin && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A1424]">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#C8A464]" />
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#554749]">
                    {userProfile.email || userProfile.phone}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigateToDashboard('orders');
                    }}
                    className="p-3 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] text-left transition-colors"
                  >
                    <p className="text-[11px] text-[#6B5D5F]">Orders</p>
                    <p className="font-serif text-2xl font-semibold text-[#5A1424] tabular-nums">
                      {orders.length}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      setWishlistOpen(true);
                    }}
                    className="p-3 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] text-left transition-colors"
                  >
                    <p className="text-[11px] text-[#6B5D5F]">Wishlist</p>
                    <p className="font-serif text-2xl font-semibold text-[#5A1424] tabular-nums">
                      {wishlist.length}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      setBagOpen(true);
                    }}
                    className="p-3 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] text-left transition-colors"
                  >
                    <p className="text-[11px] text-[#6B5D5F]">Bag</p>
                    <p className="font-serif text-2xl font-semibold text-[#5A1424] tabular-nums">
                      {bagCount}
                    </p>
                  </button>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigateToDashboard('orders');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
                  >
                    <Package className="w-4 h-4" />
                    <span>Open Customer Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigateToDashboard('tracking');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 border border-[#E5DACB] hover:border-[#5A1424] text-[#1F1718] text-xs font-semibold rounded-md"
                  >
                    <Truck className="w-4 h-4 text-[#5A1424]" />
                    <span>Track Orders &amp; Download Invoices</span>
                  </button>

                  {userProfile.isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        navigateToAdmin();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 bg-[#C8A464] hover:bg-[#B48E4D] text-[#1F1718] text-xs font-semibold uppercase tracking-wider rounded-md"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      <span>Admin Products &amp; Orders Portal</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={signOutUser}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-md border border-[#E5DACB] text-xs font-semibold text-[#6B5D5F] hover:text-[#5A1424]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <p className="text-sm text-[#554749] leading-relaxed">
                  Sign in or create an account to manage saved addresses, track deliveries, download
                  GST invoices, and enjoy express checkout.
                </p>

                {googleError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg border border-[#8B1E2B]/30 bg-[#F6EAEC] text-[#8B1E2B] text-xs flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{googleError}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={googleAuthLoading}
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2.5 min-h-[46px] px-6 py-3 bg-[#FFFFFF] hover:bg-[#F3EDE2] disabled:opacity-65 disabled:cursor-not-allowed border border-[#C8A464] text-[#1F1718] text-xs font-semibold tracking-wider uppercase rounded-md shadow-xs transition-colors"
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
                  <span>{googleAuthLoading ? 'Signing in...' : 'Continue with Google'}</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigateToAuth('login');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 border border-[#E5DACB] hover:border-[#5A1424] text-xs font-semibold text-[#1F1718] rounded-md"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#5A1424]" />
                    <span>Email / OTP Login</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigateToAuth('register');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 border border-[#C8A464] bg-[#F3EDE2]/70 hover:bg-[#F3EDE2] text-xs font-semibold text-[#1F1718] rounded-md"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#5A1424]" />
                    <span>Create Account</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-[#E5DACB] flex items-center justify-between text-xs">
                  <span className="text-[#6B5D5F]">Store Administrator?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigateToAdminLogin();
                    }}
                    className="font-semibold text-[#5A1424] hover:underline"
                  >
                    Admin Login
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
