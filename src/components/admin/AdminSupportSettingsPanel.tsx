import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  DatabaseBackup,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  ROLE_PERMISSIONS,
  adminService,
} from '../../services/adminService';
import {
  AdminActivityLog,
  AdminRoleType,
  AdminUserRecord,
  BannerItem,
  Coupon,
  NotificationTemplateEvent,
  Order,
  StaffInviteRecord,
  StoreSettings,
  SupportTicket,
  SupportTicketStatus,
} from '../../types/store';

const TICKET_STATUSES: SupportTicketStatus[] = [
  'Open',
  'In Progress',
  'Waiting for Customer',
  'Resolved',
  'Closed',
];

const TEMPLATE_META: Array<{
  event: NotificationTemplateEvent;
  label: string;
  varsHint: string;
}> = [
  {
    event: 'order_confirmation',
    label: 'Order Confirmation',
    varsHint: '{{orderNumber}}, {{total}}',
  },
  {
    event: 'order_shipped',
    label: 'Order Shipped',
    varsHint: '{{orderNumber}}, {{courier}}, {{trackingNumber}}, {{eta}}',
  },
  {
    event: 'order_delivered',
    label: 'Order Delivered',
    varsHint: '{{orderNumber}}',
  },
  {
    event: 'payment_alert',
    label: 'Payment Verification Alert',
    varsHint: '{{orderNumber}}, {{total}}, {{paymentId}}',
  },
  {
    event: 'low_stock_alert',
    label: 'Low Stock Alert',
    varsHint: '{{productName}}, {{sku}}, {{variant}}, {{qty}}',
  },
  {
    event: 'new_customer_alert',
    label: 'New Customer Registration',
    varsHint: '(Welcome greeting)',
  },
  {
    event: 'return_refund_alert',
    label: 'Return & Refund Update',
    varsHint: '{{returnNumber}}, {{status}}',
  },
];

const ADMIN_ROLES: AdminRoleType[] = [
  'Super Admin',
  'Product Manager',
  'Order Manager',
  'Inventory Manager',
  'Customer Support',
];

export const AdminSupportSettingsPanel: React.FC<{
  mode: 'support' | 'notifications' | 'settings' | 'team' | 'logs';
  tickets: SupportTicket[];
  orders: Order[];
  coupons: Coupon[];
  banners: BannerItem[];
}> = ({ mode, tickets, orders, coupons, banners }) => {
  const {
    userProfile,
    storeSettings,
    products,
    inventoryVariants,
    sendOrderNotification,
    logAdminActivity,
    showToast,
  } = useStore();

  const isSuperAdmin = userProfile.adminRole === 'Super Admin';

  // --- Support Tickets ---
  const [ticketFilter, setTicketFilter] = useState<string>('All');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [nextTicketStatus, setNextTicketStatus] = useState<SupportTicketStatus>('In Progress');
  const [savingTicket, setSavingTicket] = useState(false);

  // --- Notification Templates & Website Settings ---
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(storeSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsDraft(storeSettings);
  }, [storeSettings]);

  // --- Team & Logs ---
  const [adminsList, setAdminsList] = useState<AdminUserRecord[]>([]);
  const [invitesList, setInvitesList] = useState<StaffInviteRecord[]>([]);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [logModuleFilter, setLogModuleFilter] = useState('All');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminRoleType>('Order Manager');
  const [savingInvite, setSavingInvite] = useState(false);

  useEffect(() => {
    if (mode === 'team') {
      const u1 = adminService.subscribeAdmins(setAdminsList);
      const u2 = adminService.subscribeStaffInvites(setInvitesList);
      return () => {
        u1();
        u2();
      };
    }
    if (mode === 'logs') {
      return adminService.subscribeAdminLogs(setLogs);
    }
    return undefined;
  }, [mode]);

  const filteredTickets = useMemo(() => {
    if (ticketFilter === 'All') return tickets;
    return tickets.filter((t) => t.status === ticketFilter || t.type === ticketFilter);
  }, [tickets, ticketFilter]);

  const handleOpenTicket = (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    setNextTicketStatus(ticket.status);
    setAdminNotes(ticket.adminNotes || '');
    setReplyText('');
  };

  const handleSaveTicketReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    setSavingTicket(true);
    try {
      await adminService.updateSupportTicketAdmin(selectedTicket, {
        status: nextTicketStatus,
        adminNotes,
        newReply: replyText,
        actorEmail: userProfile.email,
      });

      if (replyText.trim() && selectedTicket.customerId) {
        await sendOrderNotification({
          uid: selectedTicket.customerId,
          recipientEmail: selectedTicket.customerEmail,
          orderNumber: selectedTicket.orderNumber,
          event: 'support_ticket_reply',
          subject: `Support Reply (${selectedTicket.ticketNumber}): ${selectedTicket.subject}`,
          message: replyText.trim(),
        });
      }

      await logAdminActivity({
        action: 'Updated Support Ticket',
        module: 'Support',
        relatedId: selectedTicket.id,
        relatedLabel: `${selectedTicket.ticketNumber} (${selectedTicket.status} -> ${nextTicketStatus})`,
      });
      showToast(`Ticket ${selectedTicket.ticketNumber} updated.`, 'success');
      setReplyText('');
      setSelectedTicket(null);
    } catch {
      showToast('Failed to update support ticket.', 'error');
    } finally {
      setSavingTicket(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSavingSettings(true);
    try {
      await adminService.saveStoreSettings(settingsDraft, userProfile.email);
      await logAdminActivity({
        action: mode === 'notifications' ? 'Updated Notification Templates' : 'Updated Website Settings',
        module: mode === 'notifications' ? 'Notifications' : 'Settings',
        relatedLabel: settingsDraft.brandName,
      });
      showToast(
        mode === 'notifications'
          ? 'Notification templates saved.'
          : 'Website & store configuration saved.',
        'success'
      );
    } catch {
      showToast('Failed to save settings to Firestore.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !inviteEmail.trim()) return;
    setSavingInvite(true);
    try {
      await adminService.upsertStaffInvite({
        email: inviteEmail.trim().toLowerCase(),
        name: inviteName.trim() || 'Atelier Staff',
        role: inviteRole,
        active: true,
        invitedBy: userProfile.email,
      });
      await logAdminActivity({
        action: 'Invited Staff Admin',
        module: 'Team & RBAC',
        relatedLabel: `${inviteEmail.trim().toLowerCase()} (${inviteRole})`,
      });
      showToast(
        `Access invite saved for ${inviteEmail.trim().toLowerCase()}. They can sign in at /admin/login.`,
        'success'
      );
      setInviteEmail('');
      setInviteName('');
    } catch {
      showToast('Failed to save staff invite.', 'error');
    } finally {
      setSavingInvite(false);
    }
  };

  if (mode === 'support') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Ticket Inbox List */}
        <div className="lg:col-span-5 bg-white border border-[#E5DACB] rounded-xl overflow-hidden flex flex-col max-h-[680px]">
          <div className="p-4 border-b border-[#E5DACB] bg-[#F3EDE2]/60 flex items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-semibold text-[#1F1718]">
              Tickets ({filteredTickets.length})
            </h3>
            <select
              value={ticketFilter}
              onChange={(e) => setTicketFilter(e.target.value)}
              className="min-h-[34px] px-2.5 bg-white border border-[#E5DACB] rounded-md text-xs"
            >
              <option value="All">All Statuses</option>
              {TICKET_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#E9DFD0]">
            {filteredTickets.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#6B5D5F]">
                No customer inquiries or support tickets found.
              </p>
            ) : (
              filteredTickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleOpenTicket(t)}
                  className={`w-full text-left p-4 hover:bg-[#FAF7F2] transition-colors space-y-1 text-xs ${
                    selectedTicket?.id === t.id ? 'bg-[#F3EDE2]/70' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#5A1424]">{t.ticketNumber}</span>
                    <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#E5DACB] text-[10px] font-semibold">
                      {t.status}
                    </span>
                  </div>
                  <p className="font-semibold text-[#1F1718] line-clamp-1">{t.subject}</p>
                  <p className="text-[11px] text-[#6B5D5F]">
                    {t.customerName} · {t.type}
                    {t.orderNumber ? ` · ${t.orderNumber}` : ''}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Ticket Thread & Reply Editor */}
        <div className="lg:col-span-7 bg-white border border-[#E5DACB] rounded-xl p-6 text-xs">
          {!selectedTicket ? (
            <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center text-[#6B5D5F] space-y-2">
              <MessageSquare className="w-8 h-8 text-[#C8A464]" />
              <p className="font-semibold text-[#1F1718]">Select a ticket to respond</p>
              <p>View customer order references, internal support notes, and full thread history.</p>
            </div>
          ) : (
            <form onSubmit={handleSaveTicketReply} className="space-y-4">
              <div className="pb-3 border-b border-[#E5DACB] flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold text-[#5A1424] uppercase">
                    {selectedTicket.ticketNumber} · {selectedTicket.type}
                  </span>
                  <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
                    {selectedTicket.subject}
                  </h3>
                  <p className="text-[11px] text-[#6B5D5F]">
                    From: {selectedTicket.customerName} ({selectedTicket.customerEmail})
                    {selectedTicket.customerPhone ? ` · ${selectedTicket.customerPhone}` : ''}
                  </p>
                </div>
                <select
                  value={nextTicketStatus}
                  onChange={(e) => setNextTicketStatus(e.target.value as SupportTicketStatus)}
                  className="min-h-[36px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md font-semibold"
                >
                  {TICKET_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#E5DACB] space-y-1">
                <p className="text-[11px] font-semibold text-[#5A1424]">Initial Message</p>
                <p className="text-[#1F1718] whitespace-pre-line">{selectedTicket.message}</p>
              </div>

              {selectedTicket.responses.length > 0 && (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {selectedTicket.responses.map((res, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-lg border ${
                        res.senderRole === 'Support Admin'
                          ? 'bg-[#F3EDE2]/60 border-[#C8A464]/50 ml-4'
                          : 'bg-white border-[#E5DACB] mr-4'
                      }`}
                    >
                      <div className="flex justify-between text-[10px] text-[#6B5D5F] mb-1">
                        <strong>
                          {res.senderRole}: {res.sender}
                        </strong>
                        <span>{new Date(res.timestampMs).toLocaleString('en-IN')}</span>
                      </div>
                      <p className="text-[#1F1718]">{res.message}</p>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="font-semibold">Reply to Customer</label>
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write an official boutique response..."
                  className="mt-1 w-full p-3 bg-white border border-[#E5DACB] rounded-md"
                />
              </div>

              <div>
                <label className="font-semibold">Internal Admin Notes (Not visible to customer)</label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Internal escalation note..."
                  className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingTicket}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
                >
                  {savingTicket ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>Save &amp; Send Reply</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (mode === 'notifications') {
    return (
      <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5DACB] rounded-xl p-5">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1F1718] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#C8A464]" />
              <span>Automated Email &amp; Alert Templates</span>
            </h3>
            <p className="text-[#6B5D5F] mt-0.5">
              Customize transactional alerts dispatched to patrons and administrators.
            </p>
          </div>
          {isSuperAdmin && (
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
            >
              {savingSettings ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Save All Templates</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TEMPLATE_META.map(({ event, label, varsHint }) => {
            const tpl = settingsDraft.notificationTemplates[event];
            return (
              <div
                key={event}
                className="bg-white border border-[#E5DACB] rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-serif text-lg font-semibold text-[#1F1718]">{label}</h4>
                    <p className="text-[10px] text-[#6B5D5F]">Variables: {varsHint}</p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      disabled={!isSuperAdmin}
                      checked={tpl.enabled}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          notificationTemplates: {
                            ...settingsDraft.notificationTemplates,
                            [event]: { ...tpl, enabled: e.target.checked },
                          },
                        })
                      }
                      className="w-4 h-4 accent-[#5A1424]"
                    />
                    <span>Enabled</span>
                  </label>
                </div>

                <div>
                  <label className="font-semibold">Subject</label>
                  <input
                    type="text"
                    disabled={!isSuperAdmin}
                    value={tpl.subject}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        notificationTemplates: {
                          ...settingsDraft.notificationTemplates,
                          [event]: { ...tpl, subject: e.target.value },
                        },
                      })
                    }
                    className="mt-1 w-full min-h-[36px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                  />
                </div>
                <div>
                  <label className="font-semibold">Message Body</label>
                  <textarea
                    rows={2}
                    disabled={!isSuperAdmin}
                    value={tpl.body}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        notificationTemplates: {
                          ...settingsDraft.notificationTemplates,
                          [event]: { ...tpl, body: e.target.value },
                        },
                      })
                    }
                    className="mt-1 w-full p-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </form>
    );
  }

  if (mode === 'settings') {
    return (
      <form onSubmit={handleSaveSettings} className="space-y-6 text-xs">
        <div className="bg-white border border-[#E5DACB] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5DACB]">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-[#1F1718] flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#5A1424]" />
                <span>Website, Branding &amp; Tax Settings</span>
              </h3>
              <p className="text-[11px] text-[#6B5D5F]">
                Global business identity reflected across invoices, header/footer, checkout, and policies.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  adminService.downloadStoreJsonBackup({
                    products,
                    inventory: inventoryVariants,
                    orders,
                    coupons,
                    banners,
                    settings: storeSettings,
                    tickets,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#C8A464] bg-[#F3EDE2] text-[#1F1718] font-semibold"
              >
                <DatabaseBackup className="w-4 h-4 text-[#5A1424]" />
                <span>Download Full JSON Backup</span>
              </button>
              {isSuperAdmin && (
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
                >
                  {savingSettings ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Save Settings</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="font-semibold">Brand Name</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settingsDraft.brandName}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, brandName: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold">Tagline</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settingsDraft.tagline}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, tagline: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold">Support Email</label>
              <input
                type="email"
                disabled={!isSuperAdmin}
                value={settingsDraft.supportEmail}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold">Support Phone</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settingsDraft.supportPhone}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, supportPhone: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold">Boutique Address</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settingsDraft.businessAddress}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, businessAddress: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold">
                GSTIN <span className="font-normal text-[#6B5D5F]">(Optional)</span>
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settingsDraft.gstin || ''}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, gstin: e.target.value })}
                placeholder="Enter official GSTIN when applicable"
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md uppercase"
              />
            </div>
            <div>
              <label className="font-semibold">Origin State (GST Supply)</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settingsDraft.originState}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, originState: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-semibold">GST &le; ₹1000 (%)</label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  disabled={!isSuperAdmin}
                  value={settingsDraft.gstRateBelow1000}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      gstRateBelow1000: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
                />
              </div>
              <div>
                <label className="font-semibold">GST &gt; ₹1000 (%)</label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  disabled={!isSuperAdmin}
                  value={settingsDraft.gstRateAbove1000}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      gstRateAbove1000: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="font-semibold">Instagram URL</label>
              <input
                type="url"
                disabled={!isSuperAdmin}
                value={settingsDraft.instagramUrl || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, instagramUrl: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold">Facebook URL</label>
              <input
                type="url"
                disabled={!isSuperAdmin}
                value={settingsDraft.facebookUrl || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, facebookUrl: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold">WhatsApp Number</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={settingsDraft.whatsappNumber || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="font-semibold">Return &amp; Exchange Policy</label>
              <textarea
                rows={3}
                disabled={!isSuperAdmin}
                value={settingsDraft.returnPolicyText}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, returnPolicyText: e.target.value })
                }
                className="mt-1 w-full p-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold">Privacy Policy</label>
              <textarea
                rows={3}
                disabled={!isSuperAdmin}
                value={settingsDraft.privacyPolicyText}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, privacyPolicyText: e.target.value })
                }
                className="mt-1 w-full p-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold">Terms &amp; Conditions</label>
              <textarea
                rows={3}
                disabled={!isSuperAdmin}
                value={settingsDraft.termsText}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, termsText: e.target.value })
                }
                className="mt-1 w-full p-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
          </div>
        </div>
      </form>
    );
  }

  if (mode === 'team') {
    return (
      <div className="space-y-6 text-xs">
        {/* Invite Form */}
        {isSuperAdmin && (
          <form
            onSubmit={handleCreateInvite}
            className="bg-white border border-[#E5DACB] rounded-xl p-6 space-y-4"
          >
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#1F1718] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#5A1424]" />
                <span>Authorize New Staff Administrator</span>
              </h3>
              <p className="text-[11px] text-[#6B5D5F]">
                Invited staff automatically receive their RBAC permissions when signing in with their verified email at /admin/login.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="font-semibold">Staff Email *</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="manager@swargrani.com"
                  className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                />
              </div>
              <div>
                <label className="font-semibold">Full Name</label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Ananya Roy"
                  className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                />
              </div>
              <div>
                <label className="font-semibold">Assigned Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as AdminRoleType)}
                  className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                >
                  {ADMIN_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={savingInvite}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
              >
                {savingInvite ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>Grant Access</span>
              </button>
            </div>
          </form>
        )}

        {/* Active Admins */}
        <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5DACB] bg-[#F3EDE2]/60 flex items-center justify-between">
            <h3 className="font-serif text-lg font-semibold text-[#1F1718] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#5A1424]" />
              <span>Active Staff Roster</span>
            </h3>
            <span className="text-[11px] text-[#6B5D5F]">
              Bootstrapped Owner: {BOOTSTRAPPED_SUPER_ADMIN_EMAIL}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E5DACB] text-[11px] uppercase text-[#5A1424]">
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFD0]">
                {adminsList.map((adm) => (
                  <tr key={adm.uid}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#1F1718]">{adm.name || adm.email}</p>
                      <p className="text-[11px] text-[#6B5D5F]">{adm.email}</p>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        disabled={!isSuperAdmin}
                        value={adm.role}
                        onChange={async (e) => {
                          const nextRole = e.target.value as AdminRoleType;
                          await adminService.updateAdminUser({ ...adm, role: nextRole });
                          await logAdminActivity({
                            action: 'Changed Admin Role',
                            module: 'Team & RBAC',
                            relatedLabel: adm.email,
                            previousValue: adm.role,
                            updatedValue: nextRole,
                          });
                          showToast(`Updated ${adm.email} to ${nextRole}.`, 'success');
                        }}
                        className="min-h-[34px] px-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded"
                      >
                        {ADMIN_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                          adm.active
                            ? 'bg-[#EAF4EE] text-[#1F5132]'
                            : 'bg-[#F6EAEC] text-[#8B1E2B]'
                        }`}
                      >
                        {adm.active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isSuperAdmin && adm.email !== BOOTSTRAPPED_SUPER_ADMIN_EMAIL && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminService.removeAdminUser(adm.uid);
                            showToast(`Removed admin access for ${adm.email}.`, 'info');
                          }}
                          className="p-1.5 rounded border border-[#E5DACB] text-[#8B1E2B]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {invitesList.map((inv) => (
                  <tr key={`inv-${inv.email}`} className="bg-[#FAF7F2]/60">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#1F1718]">{inv.name} (Pending Claim)</p>
                      <p className="text-[11px] text-[#6B5D5F]">{inv.email}</p>
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#5A1424]">{inv.role}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-[#FDF4E7] text-[#8B5E1A] font-semibold text-[11px]">
                        Invited
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminService.deleteStaffInvite(inv.email);
                            showToast(`Revoked invite for ${inv.email}.`, 'info');
                          }}
                          className="p-1.5 rounded border border-[#E5DACB] text-[#8B1E2B]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* RBAC Matrix Reference */}
        <div className="bg-white border border-[#E5DACB] rounded-xl p-5 space-y-3">
          <h4 className="font-serif text-lg font-semibold text-[#1F1718]">
            Role Permission Matrix
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {ADMIN_ROLES.map((role) => (
              <div key={role} className="p-3 rounded-lg bg-[#FAF7F2] border border-[#E5DACB]">
                <p className="font-semibold text-[#5A1424]">{role}</p>
                <p className="text-[11px] text-[#6B5D5F] mt-1">
                  Modules: {ROLE_PERMISSIONS[role].join(', ')}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- Immutable Activity Logs ---
  const logModules = ['All', ...Array.from(new Set(logs.map((l) => l.module)))];
  const filteredLogs =
    logModuleFilter === 'All' ? logs : logs.filter((l) => l.module === logModuleFilter);

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[#6B5D5F] flex items-center gap-1.5">
          <ClipboardList className="w-4 h-4 text-[#5A1424]" />
          <span>Immutable security audit ledger tracking staff changes across the storefront.</span>
        </p>
        <select
          value={logModuleFilter}
          onChange={(e) => setLogModuleFilter(e.target.value)}
          className="min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-lg"
        >
          {logModules.map((m) => (
            <option key={m} value={m}>
              Module: {m}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3EDE2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#5A1424]">
                <th className="py-3 px-4">Timestamp (IST)</th>
                <th className="py-3 px-3">Admin &amp; Role</th>
                <th className="py-3 px-3">Module / Action</th>
                <th className="py-3 px-3">Target</th>
                <th className="py-3 px-4">Value Diff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9DFD0]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#6B5D5F]">
                    No administrative actions logged yet.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#FAF7F2]">
                    <td className="py-3 px-4 tabular-nums text-[11px] text-[#6B5D5F] whitespace-nowrap">
                      {new Date(l.createdAtMs).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-[#1F1718]">{l.adminEmail}</p>
                      <p className="text-[11px] text-[#6B5D5F]">{l.adminRole}</p>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-[#F3EDE2] text-[#5A1424] font-semibold text-[10px]">
                        {l.module}
                      </span>
                      <p className="font-medium text-[#1F1718] mt-0.5">{l.action}</p>
                    </td>
                    <td className="py-3 px-3 text-[#3B2E30]">{l.relatedLabel || l.relatedId || '—'}</td>
                    <td className="py-3 px-4 text-[11px] text-[#554749]">
                      {l.previousValue ? `${l.previousValue} → ` : ''}
                      {l.updatedValue || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
