# SURAKSHA AI — Security Specification

## Data Invariants
1. Every document lives under `/users/{userId}/...` and is strictly isolated to the authenticated, email-verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. User profile documents store PII (`email`) exclusively inside `/users/{userId}/private/info` with `role` fixed to `"analyst"` (no self-assigned admin escalation).
3. Incidents, registered perceptual assets, and SHA-256 audit events must carry `ownerId == request.auth.uid`, which is immutable after creation.
4. No original images or videos are ever stored in Firestore; only 16-hex-character `dHash` / `aHash` strings and bounded metadata are accepted.
5. Audit events are append-only (`allow update: if false`) so historical hash-chain records cannot be silently rewritten in Firestore.
6. All string lengths, array sizes, IDs, hashes, and server timestamps (`request.time`) are strictly enforced in rules.

## Dirty Dozen Adversarial Payloads (Must All Be Denied)
1. Unauthenticated read on `/users/{uid}/incidents` -> DENIED (global gate + `isOwner`).
2. Cross-user read on `/users/{otherUid}/private/info` -> DENIED (`request.auth.uid != userId`).
3. Unverified email write (`email_verified: false`) to `/users/{uid}/incidents/inc-1` -> DENIED (`isVerified()`).
4. Role escalation on profile creation (`role: "admin"`) -> DENIED (`data.role == 'analyst'`).
5. Shadow field injection on profile update (`isVerified: true`) -> DENIED (`hasOnly` + `affectedKeys().hasOnly`).
6. Identity spoofing on incident create (`ownerId: "victim-uid"`) -> DENIED (`data.ownerId == request.auth.uid`).
7. ID poisoning on create (`/users/{uid}/incidents/<150-char string>`) -> DENIED (`isValidId`).
8. Unbounded complaint draft payload (`complaintDraft` > 12,000 chars) -> DENIED (`.size() <= 12000`).
9. Client-spoofed `createdAt` timestamp on create -> DENIED (`data.createdAt == request.time`).
10. Overwriting an immutable `ownerId` or `createdAt` during incident update -> DENIED (`incoming().ownerId == existing().ownerId`).
11. Mutating an existing audit event (`update` on `/users/{uid}/auditEvents/evt-1`) -> DENIED (`allow update: if false`).
12. Invalid perceptual hash format on asset create (`dHash: "not-a-hash"`) -> DENIED (regex `^[0-9a-fA-F]{16}$`).
