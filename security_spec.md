# RESINET Security Specification (Payload-First Security TDD)

## 1. Data Invariants
1. **PII Isolation**: User documents (`/users/{userId}`) contain `email` and `phone` and are readable/writable ONLY by the owning user (`request.auth.uid == userId`) or a verified Society Admin (`isAdmin()`).
2. **Authoritative RBAC**: Admin access is NEVER stored or trusted from `/users/{userId}` or client claims. It is strictly evaluated via `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or the verified bootstrapped admin email (`pnailwal2007@gmail.com` with `email_verified == true`).
3. **Supply Ownership**: A `/dailySupplies/{supplyId}` record can only be created with `ownerId == request.auth.uid` (unless `isAdmin()`), and residents can only list/read their own supplies (`resource.data.ownerId == request.auth.uid || isAdmin()`).
4. **Bill Payment & Terminal Locking**: Residents can only pay their own `pending` or `overdue` bills by transitioning `status` to `paid` with `paidAt` and `paymentMethod`. Once `status == 'paid'`, non-admins cannot modify the bill.
5. **Listing & Inquiry Integrity**: `/listings/{listingId}/inquiries/{inquiryId}` requires the parent listing to exist (`exists(...)`) and forces atomic `inquiryCount` increment (`getAfter(...)`) on the parent listing. Closed listings cannot be edited by non-admins.
6. **Direct Nearest-Guard SOS**: Residents can only create `active` SOS alerts with `reporterUid == request.auth.uid`, and can only read/escalate/resolve their own alerts unless `isAdmin()`.
7. **Privacy-First Anonymous Chat**: `/chatMessages/{messageId}` stores only `anonymousAlias` and `tower` (no real names, emails, or phone numbers). Authors can only write with `senderUid == request.auth.uid`.
8. **Temporal Integrity & Path Guarding**: All single-document operations validate `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and all `createdAt`/`updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Email Admin Spoof**: `email == "pnailwal2007@gmail.com"` with `email_verified: false` reading `/bills/{id}`.
2. **Self-Admin Escalation**: Resident writing directly to `/admins/{theirUid}`.
3. **Cross-User PII Read**: Resident A calling `get(/users/{residentBUid})`.
4. **Shadow Field Injection on User Profile**: Creating `/users/{uid}` with extra field `isAdmin: true` or `role: "admin"`.
5. **Blanket List Scraping on Bills**: Resident A calling `list(/bills)` without `where("residentUid", "==", uid)`.
6. **Bill Amount Tampering**: Resident updating `amount: 1` while paying a ₹3,500 bill.
7. **Terminal State Replay on Paid Bill**: Resident trying to revert a `paid` bill back to `pending`.
8. **Spoofed Supply Owner**: Resident A creating `/dailySupplies/{id}` with `ownerId: "residentB"`.
9. **Client Timestamp Forgery**: Creating a notice or SOS alert with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Path ID Poisoning**: Creating `/listings/{1500-char-id}` or invalid characters in document ID.
11. **Orphaned Bulk Booking Without Atomic Count**: Writing `/bulkServices/{id}/bookings/{uid}` without incrementing `joinedCount` on the parent `/bulkServices/{id}` in the same batch.
12. **Non-Admin Notice Forgery**: Standard resident attempting to create or delete `/notices/{id}`.
