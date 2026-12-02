# ZUNO Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity & Email Verification**: Every write requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **PII Isolation & Private DMs**: Private user emails and wallet balances live strictly in `/users/{userId}` (readable only by owner `uid` or verified Primary Owner `asifrn0041@gmail.com`). Private `/dmThreads/{threadId}` and `/dmThreads/{threadId}/messages/{messageId}` are readable ONLY by the two `participantUids`.
3. **Blue Tick Activation Integrity**: Regular users start with `blueTickActive == false` and may ONLY activate `blueTickActive == true` atomically paired with an immutable `/blueTickPayments/{paymentId}` receipt (`amountPkr >= 1000`), or when granted by the verified Primary Owner/Admin.
4. **Blue Tick Messaging Gate**: Sending a DM message in `/dmThreads/{threadId}` or `/dmThreads/{threadId}/messages/{messageId}` strictly requires `blueTickActive == true` on `/publicProfiles/{request.auth.uid}` (or verified Admin).
5. **Zero Fake Views & Zero Fake Likes**: Videos MUST start with `likesCount == 0`, `viewsCount == 0`, `commentsCount == 0`.
6. **Immutable Ownership & Timestamps**: `uid`, `creatorUid`, `authorUid`, `senderUid`, and `createdAt` (`request.time` on create) are strictly immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Role Escalation**: Creator creates `/publicProfiles/{uid}` with `role: "owner"` -> `PERMISSION_DENIED`.
2. **Wallet Tampering**: Creator updates `/users/{uid}` setting `walletPkr: 999999` -> `PERMISSION_DENIED`.
3. **Unpaid Blue Tick Spoofing**: Creator updates `/publicProfiles/{uid}` setting `blueTickActive: true` without an atomic `/blueTickPayments/{paymentId}` (`amountPkr >= 1000`) -> `PERMISSION_DENIED`.
4. **Fake Initial Views**: Creator publishes `/videos/{id}` with `viewsCount: 18, likesCount: 50` -> `PERMISSION_DENIED`.
5. **Artificial View Inflation**: User updates `/videos/{id}` incrementing `viewsCount` by `+10` without writing `/views/{uid}` -> `PERMISSION_DENIED`.
6. **Self-View Farming**: Video creator attempts to create `/videos/{id}/views/{creatorUid}` -> `PERMISSION_DENIED`.
7. **PII & DM Snooping**: Non-participant user runs `get` or `list` on `/users/{otherUid}` or `/dmThreads/{threadId}` -> `PERMISSION_DENIED`.
8. **Shadow Field Injection**: Payload adds `"isVerified": true` or `"ghostField": 1` on `/videos/{id}` create -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Creating `/videos/{hugeId}` with 200-char or invalid-char ID -> `PERMISSION_DENIED`.
10. **Email Spoofing**: Token has `email: "asifrn0041@gmail.com"` with `email_verified: false` -> `PERMISSION_DENIED`.
11. **Messaging Without Blue Tick**: User with `blueTickActive == false` attempts to create `/dmThreads/{threadId}/messages/{msgId}` -> `PERMISSION_DENIED`.
12. **Timestamp Forgery**: User creates `/videos/{id}` or `/dmThreads/{id}/messages/{msgId}` with client-forged `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
