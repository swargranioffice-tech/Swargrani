import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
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

                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="w-full inline-flex items-center justify-center gap-2.5 min-h-[46px] px-6 py-3 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold tracking-wider uppercase rounded-md shadow-sm"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Continue with Google</span>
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
                    Admin Login (/admin/login)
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
