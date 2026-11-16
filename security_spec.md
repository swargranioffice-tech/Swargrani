# SWARGRANI Security Specification

## 1. Data Invariants
1. **Product Integrity**: Only verified administrators (`isAdmin()`) may create, update, or delete `/products/{productId}` and `/inventory/{variantId}`. Unverified emails and standard customers are strictly denied write access.
2. **Published Visibility**: Unauthenticated and standard customer queries on `/products/{productId}` may only read documents where `activeStatus == true`. Administrators can read/list both published and unpublished (`activeStatus == false`) products.
3. **Referential Integrity**: An `/inventory/{variantId}` document cannot be created unless its `productId` exists in `/products/{productId}`.
4. **Owner Isolation & PII Separation**: Customer PII (`users/{userId}/private/info`) and user subcollections (`cart`, `wishlist`, `inquiries`) are readable and writable strictly when `request.auth.uid == userId` and `request.auth.token.email_verified == true`. No blanket `isSignedIn()` reads exist.
5. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot be mutated after creation; timestamps must match `request.time`.
6. **Shadow Field & Payload Poisoning Protection**: Every `create` uses `keys().hasAll(...) && keys().hasOnly(...)` and every `update` uses `affectedKeys().hasOnly(...)` alongside full `isValid[Entity](incoming())` checks and bounded string/list sizes.

## 2. "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Product Create**: Anonymous request creating `/products/hack-1`.
2. **Non-Admin Product Publish/Delete**: Standard customer updating `/products/swg-001` `activeStatus: false`.
3. **Unverified Admin Email Spoof**: User with `email: 'nyanviecoclean@gmail.com'` and `email_verified: false` writing `/products/swg-999`.
4. **Shadow Field Injection on Product**: Admin/client writing `isSystemVerified: true` inside `/products/swg-002`.
5. **Negative Selling Price / Price > MRP**: Product write with `discountPrice: -100` or `discountPrice > price`.
6. **Orphan Inventory Variant**: Creating `/inventory/orphan-1` referencing non-existent `productId: 'nonexistent-999'`.
7. **Cross-User Cart Read/Write**: Signed-in user `uidA` attempting to read or write `/users/uidB/cart/item-1`.
8. **Cross-User PII Snooping**: Signed-in user `uidA` reading `/users/uidB/private/info`.
9. **UID Spoofing on Wishlist**: User `uidA` writing `/users/uidA/wishlist/swg-001` with body `{ uid: 'uidB', ... }`.
10. **Client-Forged Timestamp**: Creating a cart or inquiry doc with `createdAt: '2020-01-01T00:00:00Z'` instead of server timestamp (`request.time`).
11. **Oversized ID Poisoning**: Document path `/products/<200-char-id>` bypassing `isValidId()`.
12. **Self-Granted Admin Escalation**: Customer creating `/admins/{ownUid}` to elevate privileges.
