# Security Specification & Payload-First TDD

## 1. Data Invariants

1. **Identity Integrity**: Every document in `units`, `visitors`, and `maintenanceFees` must have `ownerUid == request.auth.uid` on creation, and `ownerUid` is immutable after creation.
2. **Relational Referential Integrity**: A `VisitorEntry` (`visitors/{visitorId}`) and a `MaintenanceFee` (`maintenanceFees/{feeId}`) cannot be created without an existing `unitId` in `/units/{unitId}` owned by the same `ownerUid` (or created by an admin).
3. **Strict Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on every update. `createdAt` is immutable.
4. **PII Isolation**: `users/{userId}` documents contain PII (`email`) and are readable/writable only by the owner (`request.auth.uid == userId`) or a verified admin.
5. **No Self-Escalation**: Users cannot create or modify documents in `/admins/{adminId}` unless they are the bootstrapped verified admin (`pgharrish@gmail.com`).
6. **Terminal State Locking**:
   - A `VisitorEntry` with `status == 'checked_out'` cannot be updated by non-admins.
   - A `MaintenanceFee` with `status == 'paid'` or `status == 'waived'` cannot be updated by non-admins.
7. **Zero-Trust Queries**: Every `allow list` rule evaluates `resource.data` directly (no `get()` or `exists()` calls inside `list` rules, and no blanket `allow list: if isSignedIn()`).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated Write**: `create` on `/visitors/v1` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: `create` on `/units/u1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Owner Spoofing on Create**: `create` on `/units/u1` with `ownerUid: "victim_uid"` while `auth.uid == "attacker_uid"` -> `PERMISSION_DENIED`.
4. **Orphaned Visitor (Missing Unit)**: `create` on `/visitors/v1` referencing `unitId: "nonexistent_unit"` -> `PERMISSION_DENIED`.
5. **Cross-Tenant Unit Hijack**: `create` on `/visitors/v1` referencing a `unitId` owned by another user -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: `create` or `update` on `/maintenanceFees/f1` containing an extra `"isAdminApproved": true` field -> `PERMISSION_DENIED`.
7. **ID Poisoning**: `create` on `/units/invalid$id!@#` or 200-char ID -> `PERMISSION_DENIED`.
8. **Payload Exhaustion (Denial of Wallet)**: `create` on `/visitors/v1` with a 50,000-character `notes` string -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: `create` on `/maintenanceFees/f1` with a backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Terminal State Mutation**: `update` on `/visitors/v1` where existing `status == 'checked_out'` attempting to revert `status` to `'checked_in'` -> `PERMISSION_DENIED`.
11. **Paid Invoice Tampering**: `update` on `/maintenanceFees/f1` where existing `status == 'paid'` attempting to reduce `paidCents` -> `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: `list` on `/units` or `/visitors` without `where('ownerUid', '==', auth.uid)` (or `residentEmail`) -> `PERMISSION_DENIED`.
