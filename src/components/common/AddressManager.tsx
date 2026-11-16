import React, { useState } from 'react';
import { Check, Edit3, Home, Loader2, MapPin, Plus, Star, Trash2, Building2, Briefcase } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { firestoreService } from '../../services/firestoreService';
import { CustomerAddress } from '../../types/store';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

interface AddressManagerProps {
  selectable?: boolean;
  selectedAddressId?: string;
  onSelectAddress?: (addr: CustomerAddress) => void;
}

interface AddressFormState {
  id?: string;
  fullName: string;
  mobile: string;
  pincode: string;
  houseNo: string;
  street: string;
  landmark: string;
  city: string;
  state: string;
  addressType: 'Home' | 'Office' | 'Other';
  isDefault: boolean;
}

function emptyForm(defaultName: string, defaultPhone: string): AddressFormState {
  return {
    fullName: defaultName,
    mobile: defaultPhone.replace(/\D/g, '').slice(-10),
    pincode: '',
    houseNo: '',
    street: '',
    landmark: '',
    city: '',
    state: 'Rajasthan',
    addressType: 'Home',
    isDefault: false,
  };
}

export const AddressManager: React.FC<AddressManagerProps> = ({
  selectable = false,
  selectedAddressId,
  onSelectAddress,
}) => {
  const { userProfile, addresses, showToast } = useStore();
  const [showForm, setShowForm] = useState(addresses.length === 0);
  const [form, setForm] = useState<AddressFormState>(() =>
    emptyForm(userProfile.name, userProfile.phone)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const startNew = () => {
    setForm(emptyForm(userProfile.name, userProfile.phone));
    setError('');
    setShowForm(true);
  };

  const startEdit = (addr: CustomerAddress) => {
    setForm({
      id: addr.id,
      fullName: addr.fullName,
      mobile: addr.mobile.replace(/\D/g, '').slice(-10),
      pincode: addr.pincode,
      houseNo: addr.houseNo,
      street: addr.street,
      landmark: addr.landmark || '',
      city: addr.city,
      state: addr.state,
      addressType: addr.addressType,
      isDefault: addr.isDefault,
    });
    setError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile.uid) return;

    const cleanMobile = form.mobile.replace(/\D/g, '');
    if (form.fullName.trim().length < 2) {
      setError('Full name is required (at least 2 characters).');
      return;
    }
    if (!/^[6-9][0-9]{9}$/.test(cleanMobile)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!/^[1-9][0-9]{5}$/.test(form.pincode.trim())) {
      setError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (!form.houseNo.trim() || !form.street.trim() || !form.city.trim() || !form.state.trim()) {
      setError('House/Flat No., Street/Locality, City, and State are required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const savedId = await firestoreService.saveCustomerAddress(
        userProfile.uid,
        {
          id: form.id,
          fullName: form.fullName.trim(),
          mobile: `+91${cleanMobile}`,
          pincode: form.pincode.trim(),
          houseNo: form.houseNo.trim(),
          street: form.street.trim(),
          landmark: form.landmark.trim() || undefined,
          city: form.city.trim(),
          state: form.state.trim(),
          addressType: form.addressType,
          isDefault: form.isDefault,
        },
        addresses
      );

      if (selectable && onSelectAddress) {
        onSelectAddress({
          id: savedId,
          uid: userProfile.uid,
          fullName: form.fullName.trim(),
          mobile: `+91${cleanMobile}`,
          pincode: form.pincode.trim(),
          houseNo: form.houseNo.trim(),
          street: form.street.trim(),
          landmark: form.landmark.trim() || undefined,
          city: form.city.trim(),
          state: form.state.trim(),
          addressType: form.addressType,
          isDefault: form.isDefault || addresses.length === 0,
        });
      }

      showToast(form.id ? 'Address updated.' : 'New delivery address saved.', 'success');
      setShowForm(false);
    } catch {
      setError('Could not save address. Please check your details and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addrId: string) => {
    if (!userProfile.uid) return;
    try {
      await firestoreService.deleteCustomerAddress(userProfile.uid, addrId);
      showToast('Address removed.', 'info');
    } catch {
      showToast('Unable to delete address.', 'error');
    }
  };

  const handleSetDefault = async (addrId: string) => {
    if (!userProfile.uid) return;
    try {
      await firestoreService.setDefaultAddress(userProfile.uid, addrId, addresses);
      showToast('Default delivery address updated.', 'success');
    } catch {
      showToast('Unable to update default address.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1718]">
            Saved Delivery Addresses
          </h3>
          <p className="text-xs text-[#6B5D5F]">
            Manage multiple home, office, or gifting addresses across India.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Address</span>
          </button>
        )}
      </div>

      {/* Saved Address Cards */}
      {addresses.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {addresses.map((addr) => {
            const isSelected = selectable && selectedAddressId === addr.id;
            const TypeIcon =
              addr.addressType === 'Office'
                ? Briefcase
                : addr.addressType === 'Other'
                  ? Building2
                  : Home;

            return (
              <div
                key={addr.id}
                onClick={() => selectable && onSelectAddress?.(addr)}
                className={`p-4 rounded-xl border transition-all space-y-3 ${
                  selectable ? 'cursor-pointer' : ''
                } ${
                  isSelected
                    ? 'border-[#5A1424] bg-[#F3EDE2] ring-1 ring-[#5A1424]'
                    : 'border-[#E5DACB] bg-[#FAF7F2] hover:border-[#C8A464]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#5A1424]">
                    <TypeIcon className="w-3.5 h-3.5" />
                    <span className="uppercase tracking-wider">{addr.addressType}</span>
                    {addr.isDefault && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#1F5132]">
                        · <Star className="w-3 h-3 fill-[#C8A464] text-[#C8A464]" /> Default
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A1424]">
                      <Check className="w-3.5 h-3.5" /> Selected
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs text-[#3B2E30]">
                  <p className="font-semibold text-sm text-[#1F1718]">{addr.fullName}</p>
                  <p>
                    {addr.houseNo}, {addr.street}
                    {addr.landmark ? `, Near ${addr.landmark}` : ''}
                  </p>
                  <p>
                    {addr.city}, {addr.state} —{' '}
                    <strong className="tabular-nums">{addr.pincode}</strong>
                  </p>
                  <p className="text-[#554749] tabular-nums">Mobile: {addr.mobile}</p>
                </div>

                <div
                  className="pt-2 border-t border-[#E9DFD0] flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => startEdit(addr)}
                      className="inline-flex items-center gap-1 font-semibold text-[#1F1718] hover:text-[#5A1424]"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(addr.id)}
                      className="inline-flex items-center gap-1 font-semibold text-[#8B1E2B] hover:underline"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id)}
                      className="font-semibold text-[#5A1424] hover:underline"
                    >
                      Set as Default
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {addresses.length === 0 && !showForm && (
        <div className="p-6 rounded-xl bg-[#F3EDE2]/60 border border-[#E5DACB] text-center space-y-3">
          <MapPin className="w-7 h-7 mx-auto text-[#C8A464]" />
          <p className="text-sm text-[#3B2E30]">No delivery address saved yet.</p>
          <button
            type="button"
            onClick={startNew}
            className="min-h-[40px] px-5 py-2 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
          >
            Add Delivery Address
          </button>
        </div>
      )}

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="p-5 sm:p-6 rounded-xl bg-[#F3EDE2]/60 border border-[#C8A464]/50 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-serif text-xl font-semibold text-[#1F1718]">
              {form.id ? 'Edit Delivery Address' : 'Add Delivery Address'}
            </h4>
            {addresses.length > 0 && (
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-xs font-semibold text-[#6B5D5F] hover:text-[#1F1718]"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="font-semibold text-[#1F1718]">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Ananya Deshmukh"
                className="mt-1 w-full min-h-[40px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold text-[#1F1718]">10-Digit Mobile *</label>
              <input
                type="tel"
                required
                maxLength={10}
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '') })}
                placeholder="9876543210"
                className="mt-1 w-full min-h-[40px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
              />
            </div>
            <div>
              <label className="font-semibold text-[#1F1718]">PIN Code *</label>
              <input
                type="text"
                required
                maxLength={6}
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })}
                placeholder="302001"
                className="mt-1 w-full min-h-[40px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="font-semibold text-[#1F1718]">House / Flat / Suite No. *</label>
              <input
                type="text"
                required
                value={form.houseNo}
                onChange={(e) => setForm({ ...form, houseNo: e.target.value })}
                placeholder="Flat 402, Heritage Enclave"
                className="mt-1 w-full min-h-[40px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold text-[#1F1718]">Street / Locality *</label>
              <input
                type="text"
                required
                value={form.street}
                onChange={(e) => setForm({ ...form, street: e.target.value })}
                placeholder="C-Scheme, Ashok Marg"
                className="mt-1 w-full min-h-[40px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="font-semibold text-[#1F1718]">Landmark (Optional)</label>
              <input
                type="text"
                value={form.landmark}
                onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                placeholder="Near Central Park Gate 2"
                className="mt-1 w-full min-h-[40px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold text-[#1F1718]">City *</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Jaipur"
                className="mt-1 w-full min-h-[40px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold text-[#1F1718]">State *</label>
              <select
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="mt-1 w-full min-h-[40px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#1F1718]">Address Type:</span>
              {(['Home', 'Office', 'Other'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setForm({ ...form, addressType: t })}
                  className={`px-3 py-1.5 rounded-md border font-semibold transition-colors ${
                    form.addressType === t
                      ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                      : 'bg-[#FAF7F2] border-[#E5DACB] text-[#1F1718]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 font-medium text-[#1F1718] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                className="w-4 h-4 accent-[#5A1424]"
              />
              <span>Set as Default Address</span>
            </label>
          </div>

          {error && <p className="text-xs font-medium text-[#8B1E2B]">{error}</p>}

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 min-h-[42px] px-6 py-2 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] font-semibold uppercase tracking-wider rounded-md"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{form.id ? 'Update Address' : 'Save Address'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
