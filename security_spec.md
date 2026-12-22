# CASHIER PRO Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every business record under `/businesses/{businessId}/records/{recordId}` belongs strictly to `{businessId}` and is readable/writable only by the business `ownerId` or an active document in `/businesses/{businessId}/members/{request.auth.uid}`.
2. **PII Isolation**: `/userProfiles/{uid}` contains email and phone PII and is readable/writable only by `request.auth.uid == uid`.
3. **Immutable Ownership & Timestamps**: `ownerId`, `businessId`, `createdBy`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal server `request.time`.
4. **No Self-Assigned Privileges**: Users cannot create or mutate a `BusinessMember` record to grant themselves `owner` or `manager` privileges unless they are the business `ownerId`.
5. **Terminal State Protection**: Completed voided records (`status == 'voided'`) cannot be mutated back to active by non-owners.
6. **Size & Type Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and all string fields enforce explicit `.size()` bounds. No shadow fields allowed (`keys().hasOnly(...)`).

## 2. Dirty Dozen Attack Payloads
1. **Identity Spoofing on Profile**: Create `/userProfiles/alice` as `bob` -> DENIED.
2. **Shadow Field Injection on Profile**: Create `/userProfiles/bob` with extra `isAdmin: true` -> DENIED.
3. **Cross-Tenant Business Read**: Read `/businesses/bizA` as user not owner or member -> DENIED.
4. **Owner Hijack Update**: Update `/businesses/bizA` changing `ownerId` to attacker UID -> DENIED.
5. **Self-Assigned Owner Role**: Cashier creates `/businesses/bizA/members/cashier` with `role: 'owner'` -> DENIED.
6. **Unauthenticated List Scrape**: List `/businesses/bizA/records` without auth -> DENIED.
7. **Cross-Tenant Record Injection**: Create record under `/businesses/bizA/records/rec1` with `businessId: 'bizB'` -> DENIED.
8. **CreatedBy Forgery**: Create record with `createdBy: 'otherUser'` -> DENIED.
9. **Client Timestamp Forgery**: Create record with fake past `createdAt` instead of `request.time` -> DENIED.
10. **ID Poisoning**: Create doc with 300-char ID or invalid characters -> DENIED.
11. **Oversized String DoS**: Create Business with 500-char `name` -> DENIED.
12. **Unverified Email Admin Escalation**: Attempt write with `email_verified: false` -> DENIED.
