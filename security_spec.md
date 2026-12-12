# 24×7 HIGH — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Role Integrity**: A user registering at `/users/{userId}` cannot self-assign `SUPER_ADMIN`, `MANAGER`, or `STAFF` (only `CUSTOMER`, except the verified bootstrapped owner email). Only `SUPER_ADMIN` can promote or demote roles.
2. **PII Isolation**: Sensitive user fields (`email`, `phone`, `address`, `dob`) live strictly in `/users/{userId}/private/info` and are readable only by the owning user or a verified `SUPER_ADMIN`.
3. **Order Ownership & Lifecycle**: A customer can create an order only with `customerId == request.auth.uid`, `status == 'Placed'`, and `paymentStatus == 'Pending'` (unless staff/POS). Customers cannot mark their own orders `Completed`, `Refunded`, or alter prices.
4. **Alcohol Compliance**: Orders containing alcohol must carry `ageVerified == true` when created by a customer or POS operator.
5. **Reservation Anti-Double-Booking**: Reservations enforce deterministic `slotKey` (`{tableId}_{date}_{timeSlot}`) and validate ownership; customers may only cancel their own active reservation (`Cancelled`) without altering `tableId` or `customerId`.
6. **Audit Trail Immutability**: `/audit_logs/{logId}` entries cannot be updated or deleted by anyone (append-only for staff/admin).
7. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`; `createdAt` is immutable on updates.
8. **Path & Payload Bounding**: All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars) and all strings/arrays have explicit max sizes.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on Create**: `{ uid: "u1", displayName: "Eve", role: "SUPER_ADMIN", ... }` -> `PERMISSION_DENIED`.
2. **Role Self-Promotion on Update**: User updates own `/users/u1` with `{ role: "MANAGER", updatedAt: serverTimestamp() }` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Creating `/orders/o1` with extra `isComplimentary: true` -> `PERMISSION_DENIED` (`hasOnly` rejection).
4. **Email Spoofing Without Verification**: Auth token has admin email but `email_verified: false` -> `PERMISSION_DENIED`.
5. **Cross-User PII Read**: Authenticated customer `u2` reads `/users/u1/private/info` -> `PERMISSION_DENIED`.
6. **Blanket Order Scraping**: Customer `u2` runs unfiltered `list` on `/orders` -> `PERMISSION_DENIED`.
7. **Order Total Tampering**: Customer updates `/orders/o1` changing `grandTotal: 0` -> `PERMISSION_DENIED`.
8. **Terminal State Re-opening**: Customer updates `Completed` reservation back to `Confirmed` -> `PERMISSION_DENIED`.
9. **1MB ID Poisoning**: Creating `/beverages/<1500-char-id>` -> `PERMISSION_DENIED`.
10. **Forged Timestamp**: Creating `/feedback/f1` with client-backdated `createdAt: "2020-01-01"` -> `PERMISSION_DENIED`.
11. **Financial Ledger Tampering**: Staff or customer attempts to delete `/expenses/e1` or `/payments/p1` -> `PERMISSION_DENIED`.
12. **Audit Log Erasure**: Even a manager attempts `delete` on `/audit_logs/log1` -> `PERMISSION_DENIED`.
