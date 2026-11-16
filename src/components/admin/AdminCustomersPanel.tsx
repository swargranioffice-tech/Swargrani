import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Search,
  ShoppingBag,
  UserCheck,
  X,
} from 'lucide-react';
import { formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { adminService } from '../../services/adminService';
import {
  CustomerAddress,
  CustomerDirectoryRecord,
  Order,
  SupportTicket,
} from '../../types/store';

export const AdminCustomersPanel: React.FC<{
  customers: CustomerDirectoryRecord[];
  orders: Order[];
  tickets: SupportTicket[];
}> = ({ customers, orders, tickets }) => {
  const { userProfile, logAdminActivity, showToast } = useStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  const [selectedCustomer, setSelectedCustomer] = useState<CustomerDirectoryRecord | null>(null);
  const [customerAddresses, setCustomerAddresses] = useState<CustomerAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const canSuspend =
    userProfile.adminRole === 'Super Admin' || userProfile.adminRole === 'Customer Support';

  const filteredCustomers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'all' && c.accountStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.pincode.toLowerCase().includes(q)
      );
    });
  }, [customers, searchTerm, statusFilter]);

  const openCustomerDrawer = async (customer: CustomerDirectoryRecord) => {
    setSelectedCustomer(customer);
    setSuspendReason(customer.suspensionReason || '');
    setCustomerAddresses([]);
    setLoadingAddresses(true);
    try {
      const addrs = await adminService.fetchCustomerAddressesAdmin(customer.uid);
      setCustomerAddresses(addrs);
    } finally {
      setLoadingAddresses(false);
    }
  };

  const handleToggleAccountStatus = async (nextStatus: 'active' | 'suspended') => {
    if (!selectedCustomer) return;
    setUpdatingStatus(true);
    try {
      await adminService.setCustomerAccountStatus(
        selectedCustomer.uid,
        nextStatus,
        nextStatus === 'suspended' ? suspendReason : ''
      );
      await logAdminActivity({
        action: nextStatus === 'suspended' ? 'Suspended Customer' : 'Reactivated Customer',
        module: 'Customers',
        relatedId: selectedCustomer.uid,
        relatedLabel: `${selectedCustomer.displayName} (${selectedCustomer.email || selectedCustomer.uid})`,
        previousValue: selectedCustomer.accountStatus,
        updatedValue: nextStatus,
      });
      setSelectedCustomer({
        ...selectedCustomer,
        accountStatus: nextStatus,
        suspensionReason: nextStatus === 'suspended' ? suspendReason : undefined,
      });
      showToast(
        nextStatus === 'suspended'
          ? `Account suspended for ${selectedCustomer.displayName}.`
          : `Account reactivated for ${selectedCustomer.displayName}.`,
        nextStatus === 'suspended' ? 'info' : 'success'
      );
    } catch {
      showToast('Failed to update customer account status.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const selectedOrders = useMemo(
    () =>
      selectedCustomer ? orders.filter((o) => o.customerId === selectedCustomer.uid) : [],
    [selectedCustomer, orders]
  );

  const selectedTickets = useMemo(
    () =>
      selectedCustomer
        ? tickets.filter(
            (t) =>
              t.customerId === selectedCustomer.uid ||
              (selectedCustomer.email &&
                t.customerEmail.toLowerCase() === selectedCustomer.email.toLowerCase())
          )
        : [],
    [selectedCustomer, tickets]
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6B5D5F] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search patron by name, email, phone, city, PIN..."
            className="w-full min-h-[40px] pl-9 pr-3 bg-white border border-[#E5DACB] rounded-lg text-xs"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          {(
            [
              { id: 'all', label: `All (${customers.length})` },
              {
                id: 'active',
                label: `Active (${customers.filter((c) => c.accountStatus === 'active').length})`,
              },
              {
                id: 'suspended',
                label: `Suspended (${customers.filter((c) => c.accountStatus === 'suspended').length})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3.5 py-2 rounded-lg border font-semibold ${
                statusFilter === f.id
                  ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                  : 'bg-white text-[#3B2E30] border-[#E5DACB]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F3EDE2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#5A1424]">
                <th className="py-3.5 px-4">Patron</th>
                <th className="py-3.5 px-3">Contact</th>
                <th className="py-3.5 px-3">Location</th>
                <th className="py-3.5 px-3 text-right">Orders</th>
                <th className="py-3.5 px-3 text-right">Total Spend</th>
                <th className="py-3.5 px-3">Account</th>
                <th className="py-3.5 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9DFD0]">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#6B5D5F]">
                    No customer profiles match your filter.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((c) => (
                  <tr key={c.uid} className="hover:bg-[#FAF7F2]">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1F1718]">{c.displayName}</p>
                      <p className="text-[11px] text-[#6B5D5F] tabular-nums">
                        Joined {new Date(c.registeredAtMs).toLocaleDateString('en-IN')}
                      </p>
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="text-[#1F1718]">{c.email || '—'}</p>
                      <p className="text-[11px] text-[#6B5D5F] tabular-nums">{c.phone || '—'}</p>
                    </td>
                    <td className="py-3.5 px-3 text-[#3B2E30]">
                      {c.city ? `${c.city}${c.pincode ? ` (${c.pincode})` : ''}` : '—'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold tabular-nums">
                      {c.totalOrders}
                    </td>
                    <td className="py-3.5 px-3 text-right font-bold tabular-nums text-[#5A1424]">
                      {formatInr(c.totalSpendingInr)}
                    </td>
                    <td className="py-3.5 px-3">
                      {c.accountStatus === 'suspended' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F6EAEC] text-[#8B1E2B] font-semibold text-[11px]">
                          <Ban className="w-3 h-3" /> Suspended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EAF4EE] text-[#1F5132] font-semibold text-[11px]">
                          <UserCheck className="w-3 h-3" /> Active
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openCustomerDrawer(c)}
                        className="px-3 py-1.5 rounded-md border border-[#E5DACB] hover:border-[#5A1424] font-semibold text-[#5A1424]"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Patron Detail Slide-Over Drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setSelectedCustomer(null)}
            className="fixed inset-0 bg-[#1F1718]/50 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-xl bg-[#FAF7F2] h-full shadow-2xl border-l border-[#C8A464]/50 flex flex-col overflow-hidden text-xs">
            <div className="px-6 py-4 bg-[#F3EDE2] border-b border-[#E5DACB] flex items-center justify-between">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  {selectedCustomer.displayName}
                </h3>
                <p className="text-[11px] text-[#6B5D5F]">UID: {selectedCustomer.uid}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="p-2 rounded-full hover:bg-[#E5DACB]/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Contact & Totals */}
              <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-white border border-[#E5DACB]">
                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-[#3B2E30]">
                    <Mail className="w-3.5 h-3.5 text-[#5A1424]" />
                    <span>{selectedCustomer.email || 'Not recorded'}</span>
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-[#3B2E30] block">
                    <Phone className="w-3.5 h-3.5 text-[#5A1424]" />
                    <span>{selectedCustomer.phone || 'Not recorded'}</span>
                  </p>
                </div>
                <div className="text-right tabular-nums space-y-1">
                  <p className="text-[11px] text-[#6B5D5F]">Lifetime Spend</p>
                  <p className="font-serif text-xl font-bold text-[#5A1424]">
                    {formatInr(selectedCustomer.totalSpendingInr)}
                  </p>
                  <p className="text-[11px] text-[#6B5D5F]">
                    {selectedCustomer.totalOrders} Order(s)
                  </p>
                </div>
              </div>

              {/* Saved Addresses */}
              <div className="space-y-2">
                <p className="font-semibold text-[#5A1424] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Saved Delivery Addresses</span>
                </p>
                {loadingAddresses ? (
                  <p className="text-[#6B5D5F] inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading addresses...
                  </p>
                ) : customerAddresses.length === 0 ? (
                  <p className="text-[#6B5D5F] p-3 rounded-lg bg-white border border-[#E5DACB]">
                    No saved address book entries yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {customerAddresses.map((addr) => (
                      <div
                        key={addr.id}
                        className="p-3 rounded-lg bg-white border border-[#E5DACB]"
                      >
                        <p className="font-semibold text-[#1F1718]">
                          {addr.fullName} ({addr.addressType})
                          {addr.isDefault ? ' · Default' : ''}
                        </p>
                        <p className="text-[#554749]">
                          {addr.houseNo}, {addr.street}, {addr.city}, {addr.state} - {addr.pincode}
                        </p>
                        <p className="text-[11px] text-[#6B5D5F] tabular-nums">
                          Mobile: {addr.mobile}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Orders History */}
              <div className="space-y-2">
                <p className="font-semibold text-[#5A1424] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Order History ({selectedOrders.length})</span>
                </p>
                {selectedOrders.length === 0 ? (
                  <p className="text-[#6B5D5F] p-3 rounded-lg bg-white border border-[#E5DACB]">
                    No orders placed by this customer yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedOrders.map((o) => (
                      <div
                        key={o.id}
                        className="p-3 rounded-lg bg-white border border-[#E5DACB] flex items-center justify-between"
                      >
                        <div>
                          <p className="font-semibold text-[#1F1718]">{o.orderNumber}</p>
                          <p className="text-[11px] text-[#6B5D5F]">
                            {new Date(o.createdAtMs).toLocaleDateString('en-IN')} · {o.orderStatus} (
                            {o.paymentMethod})
                          </p>
                        </div>
                        <span className="font-bold text-[#5A1424] tabular-nums">
                          {formatInr(o.totalInr)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Support Tickets */}
              {selectedTickets.length > 0 && (
                <div className="space-y-2">
                  <p className="font-semibold text-[#5A1424] uppercase tracking-wider text-[11px]">
                    Support History ({selectedTickets.length})
                  </p>
                  {selectedTickets.map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-lg bg-white border border-[#E5DACB] flex items-center justify-between"
                    >
                      <div>
                        <p className="font-semibold text-[#1F1718]">
                          {t.ticketNumber}: {t.subject}
                        </p>
                        <p className="text-[11px] text-[#6B5D5F]">
                          {t.type} · {t.status}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Account Moderation */}
              {canSuspend && (
                <div className="p-4 rounded-xl bg-[#F3EDE2]/70 border border-[#E5DACB] space-y-3">
                  <p className="font-semibold text-[#1F1718]">Account Moderation</p>
                  {selectedCustomer.accountStatus === 'active' ? (
                    <>
                      <input
                        type="text"
                        value={suspendReason}
                        onChange={(e) => setSuspendReason(e.target.value)}
                        placeholder="Reason for suspension (e.g. Repeated COD fraud)"
                        className="w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                      />
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => handleToggleAccountStatus('suspended')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#8B1E2B] text-[#FAF7F2] font-semibold"
                      >
                        {updatingStatus ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Ban className="w-3.5 h-3.5" />
                        )}
                        <span>Suspend Customer Account</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-[#8B1E2B]">
                        Current Reason: {selectedCustomer.suspensionReason || 'Suspended'}
                      </p>
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => handleToggleAccountStatus('active')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1F5132] text-[#FAF7F2] font-semibold"
                      >
                        {updatingStatus ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>Reactivate Account</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
