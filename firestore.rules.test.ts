/**
 * Adversarial "Dirty Dozen" Security Test Specification for SWARGRANI Firestore Rules.
 * Run against Firebase Emulator Suite (@firebase/rules-unit-testing) when testing locally.
 */

export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated Product Create', path: '/products/hack-1', expected: 'PERMISSION_DENIED' },
  { name: 'Non-Admin Product Update', path: '/products/swg-001', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified Email Admin Spoof', path: '/products/swg-999', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow Field Injection', path: '/products/swg-002', expected: 'PERMISSION_DENIED' },
  { name: 'Negative Selling Price', path: '/products/swg-003', expected: 'PERMISSION_DENIED' },
  { name: 'Orphan Inventory Variant', path: '/inventory/orphan-1', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-User Cart Read/Write', path: '/users/uidB/cart/item-1', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-User PII Snooping', path: '/users/uidB/private/info', expected: 'PERMISSION_DENIED' },
  { name: 'UID Spoofing on Wishlist', path: '/users/uidA/wishlist/swg-001', expected: 'PERMISSION_DENIED' },
  { name: 'Client-Forged Timestamp', path: '/users/uidA/inquiries/inq-1', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized Document ID Poisoning', path: '/products/' + 'a'.repeat(200), expected: 'PERMISSION_DENIED' },
  { name: 'Self-Granted Admin Escalation', path: '/admins/uidA', expected: 'PERMISSION_DENIED' },
] as const;
