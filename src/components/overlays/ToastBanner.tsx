import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const ToastBanner: React.FC = () => {
  const { toast, dismissToast } = useStore();

  return (
    <div className="fixed bottom-20 md:bottom-5 left-4 right-4 md:left-auto md:right-5 z-50 pointer-events-none md:max-w-sm md:w-full">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2 }}
            role="status"
            className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg bg-[#230B12] text-[#FAF7F2] border border-[#C8A464]/50 shadow-xl text-xs"
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#C8A464] shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-[#C8A464] shrink-0" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="p-1 text-[#FAF7F2]/70 hover:text-[#FAF7F2]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
