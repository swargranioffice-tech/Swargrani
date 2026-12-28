import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail, MapPin, Phone } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { catalogService } from '../../services/catalogService';
import { useStore } from '../../context/StoreContext';
import { SupportTicketType } from '../../types/store';

export const ContactPageView: React.FC = () => {
  const { navigateToHome, userProfile, storeSettings } = useStore();
  const [name, setName] = useState(userProfile.name || '');
  const [email, setEmail] = useState(userProfile.email || '');
  const [phone, setPhone] = useState(userProfile.phone || '');
  const [orderNumber, setOrderNumber] = useState('');
  const [ticketType, setTicketType] = useState<SupportTicketType>('Contact Form');
  const [subject, setSubject] = useState('Bespoke Sizing & Styling Advice');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('loading');
    setFeedback('');

    const result = await catalogService.submitContactInquiry({ name, email, subject, message });
    if (!result.ok) {
      setStatus('error');
      setFeedback(result.message);
      return;
    }

    try {
      const ticket = await adminService.submitSupportTicket({
        type: ticketType,
        customerId: userProfile.isSignedIn ? userProfile.uid : undefined,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        orderNumber: orderNumber.trim() || undefined,
        subject,
        message,
      });
      setStatus('success');
      setFeedback(
        `Support Ticket ${ticket.ticketNumber} created. Our Kolkata atelier concierge will reply shortly.`
      );
    } catch {
      setStatus('success');
      setFeedback(result.message);
    }

    setMessage('');
    setOrderNumber('');
  };

  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-[#FAF7F2]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="pb-6 border-b border-[#E5DACB]">
          <button
            type="button"
            onClick={navigateToHome}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#5A1424] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
                Client Concierge
              </p>
              <h1 className="font-serif text-4xl font-semibold text-[#1F1718] mt-1.5">
                Contact {storeSettings.brandName}
              </h1>
              <p className="text-sm text-[#554749] mt-3 leading-relaxed">
                Speak with our stylists for custom tailoring measurements, bridal trousseau curation,
                or order, return &amp; refund assistance.
              </p>
            </div>

            <div className="space-y-4 p-6 rounded-xl bg-[#F3EDE2]/75 border border-[#E5DACB] text-sm text-[#1F1718]">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#5A1424] mt-1 shrink-0" />
                <div>
                  <p className="font-semibold">Order & Customer Support Email</p>
                  <a
                    href={`mailto:${storeSettings.supportEmail}`}
                    className="text-[#6B5D5F] hover:text-[#5A1424] transition-colors"
                  >
                    {storeSettings.supportEmail}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#5A1424] mt-1 shrink-0" />
                <div>
                  <p className="font-semibold">Atelier & Order Line</p>
                  <a
                    href={`tel:${storeSettings.supportPhone.replace(/\s+/g, '')}`}
                    className="text-[#6B5D5F] tabular-nums hover:text-[#5A1424] transition-colors"
                  >
                    {storeSettings.supportPhone} (Mon–Sat, 10 AM – 7 PM IST)
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#5A1424] mt-1 shrink-0" />
                <div>
                  <p className="font-semibold">Landline</p>
                  <a
                    href="tel:+913346436130"
                    className="text-[#6B5D5F] tabular-nums hover:text-[#5A1424] transition-colors"
                  >
                    033-4643-6130
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#5A1424] mt-1 shrink-0" />
                <div>
                  <p className="font-semibold">Flagship Boutique</p>
                  <p className="text-[#6B5D5F]">{storeSettings.businessAddress}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="p-6 sm:p-8 rounded-xl bg-[#FAF7F2] border border-[#E5DACB] space-y-5 shadow-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-type" className="text-xs font-medium text-[#1F1718]">
                    Request Category
                  </label>
                  <select
                    id="contact-type"
                    value={ticketType}
                    onChange={(e) => setTicketType(e.target.value as SupportTicketType)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/50 border border-[#E5DACB] focus:border-[#5A1424] rounded-md text-sm focus:outline-none"
                  >
                    <option value="Contact Form">General Styling / Enquiry</option>
                    <option value="Order Complaint">Order Complaint</option>
                    <option value="Return Query">Return Query</option>
                    <option value="Exchange Query">Exchange Query</option>
                    <option value="Refund Enquiry">Refund Enquiry</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-order" className="text-xs font-medium text-[#1F1718]">
                    Order Number (Optional)
                  </label>
                  <input
                    id="contact-order"
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="SWG-2026-000001"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/50 border border-[#E5DACB] focus:border-[#5A1424] rounded-md text-sm focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-name" className="text-xs font-medium text-[#1F1718]">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Priya Sharma"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/50 border border-[#E5DACB] focus:border-[#5A1424] rounded-md text-sm focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="text-xs font-medium text-[#1F1718]">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="priya@example.com"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/50 border border-[#E5DACB] focus:border-[#5A1424] rounded-md text-sm focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-phone" className="text-xs font-medium text-[#1F1718]">
                    Mobile Number
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98300 00000"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/50 border border-[#E5DACB] focus:border-[#5A1424] rounded-md text-sm focus:outline-none"
                  />
                </div>
              </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-subject" className="text-xs font-medium text-[#1F1718]">
                    Inquiry Topic
                  </label>
                <select
                  id="contact-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-[#F3EDE2]/50 border border-[#E5DACB] focus:border-[#5A1424] rounded-md text-sm focus:outline-none"
                >
                  <option>Bespoke Sizing & Styling Advice</option>
                  <option>Unstitched Fabric & Tailoring Inquiry</option>
                  <option>Order Status & Express Delivery</option>
                  <option>Bridal Trousseau Appointment</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="text-xs font-medium text-[#1F1718]">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share the ensemble name, occasion date, or measurement questions..."
                  className="w-full p-3.5 bg-[#F3EDE2]/50 border border-[#E5DACB] focus:border-[#5A1424] rounded-md text-sm focus:outline-none"
                />
              </div>

              {status === 'error' && feedback && (
                <div
                  role="alert"
                  className="flex items-center gap-2 text-xs font-medium text-[#8B1E2B] bg-[#F6EAEC] border border-[#8B1E2B]/30 px-3.5 py-2.5 rounded-md"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}

              {status === 'success' && feedback && (
                <div
                  role="status"
                  className="flex items-center gap-2 text-xs font-medium text-[#1F5132] bg-[#EAF4EE] border border-[#1F5132]/30 px-3.5 py-2.5 rounded-md"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={status === 'loading'}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-7 py-3 bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-65 text-[#FAF7F2] text-xs font-semibold tracking-[0.14em] uppercase rounded-md transition-colors"
              >
                {status === 'loading' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Inquiry</span>
                  </>
                ) : (
                  <span>Send Message</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
