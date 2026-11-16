import React, { useState } from 'react';
import { CheckCircle2, Loader2, AlertCircle, ArrowRight } from 'lucide-react';
import { catalogService } from '../../services/catalogService';

export const NewsletterSection: React.FC = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setStatus('error');
      setFeedback('Please enter your email address before subscribing.');
      return;
    }
    setStatus('loading');
    setFeedback('');

    const result = await catalogService.subscribeNewsletter(email);
    if (result.ok) {
      setStatus('success');
      setFeedback(result.message);
      setEmail('');
    } else {
      setStatus('error');
      setFeedback(result.message);
    }
  };

  return (
    <section className="py-16 sm:py-20 bg-[#FAF7F2]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="max-w-3xl mx-auto text-center space-y-5 bg-gradient-to-br from-[#F3EDE2] via-[#FAF7F2] to-[#EBD2D4]/40 border border-[#C8A464]/45 rounded-xl p-8 sm:p-12">
          <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
            Private Lookbook Invitations
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718] [text-wrap:balance]">
            Be the First to Discover New Trends
          </h2>
          <p className="text-sm sm:text-[15px] text-[#554749] max-w-xl mx-auto">
            Receive seasonal festive previews, limited-loom unstitched releases, and private
            trunk-show invitations directly in your inbox.
          </p>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-lg mx-auto"
          >
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (status === 'error') {
                  setStatus('idle');
                  setFeedback('');
                }
              }}
              placeholder="Enter your email address"
              disabled={status === 'loading'}
              className="flex-1 min-h-[46px] px-4 py-2.5 bg-[#FAF7F2] border border-[#C8A464]/60 focus:border-[#5A1424] rounded-md text-sm text-[#1F1718] placeholder:text-[#6B5D5F]/75 focus:outline-none focus:ring-2 focus:ring-[#5A1424]/20"
            />
            <button
              type="submit"
              disabled={status === 'loading'}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-65 text-[#FAF7F2] text-xs font-semibold tracking-[0.12em] uppercase rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {status === 'loading' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Subscribing</span>
                </>
              ) : (
                <>
                  <span>Subscribe</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          {/* Accessible Validation & Confirmation Messages */}
          {status === 'error' && feedback && (
            <div
              role="alert"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#8B1E2B] bg-[#F6EAEC] border border-[#8B1E2B]/30 px-3.5 py-2 rounded-md"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {status === 'success' && feedback && (
            <div
              role="status"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#1F5132] bg-[#EAF4EE] border border-[#1F5132]/30 px-3.5 py-2 rounded-md"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
