# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Default Deny**: Any collection not explicitly matched under `/databases/{database}/documents` is denied for all reads and writes.
2. **Admin Authorization**: Only verified admin accounts (`request.auth.token.email == 'adnan76541ashik@gmail.com' && request.auth.token.email_verified == true` or `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` with `email_verified == true`) can create, update, or delete `siteConfig`, `offers`, `winners`, `faqs`, `admins`, or approve/edit `reviews`.
3. **Public Read Filtering**: Public visitors may read active `offers` (`active == true`), verified/dispatched `winners` (`status in ['Verified', 'Dispatched']`), approved `reviews` (`approved == true`), active `faqs` (`active == true`), and `siteConfig/main`. Inactive/draft items and pending reviews are only readable by admins.
4. **PII & Role Isolation**: `/admins/{adminId}` contains admin emails and roles; reads are strictly restricted to the owning UID (`request.auth.uid == adminId`) or an existing verified admin. Users cannot self-assign admin privileges.
5. **Immutable Audit Fields & Server Timestamps**: `createdAt` is immutable on update and must equal `request.time` on create; `updatedAt` must equal `request.time` on create/update. `Review.authorId` must equal `request.auth.uid` on create and remain immutable on update.
6. **Strict Schema & Boundary Enforcement**: Every document write validates exact keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), strict types, bounded string lengths, regex IDs (`^[a-zA-Z0-9_\-]+$`), and bounded arrays (`bannerAnnouncements.size() <= 10`, `trustBadges.size() <= 6`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Offer Create**: Anonymous client attempts `create` on `/offers/offer-1` -> Expect `PERMISSION_DENIED`.
2. **Non-Admin Offer Update**: Signed-in non-admin user attempts `update` on `/offers/offer-1` -> Expect `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Signed-in user with `email: 'adnan76541ashik@gmail.com'` and `email_verified: false` attempts write on `/siteConfig/main` -> Expect `PERMISSION_DENIED`.
4. **Self-Assigned Admin Escalation**: Signed-in non-admin attempts `create` on `/admins/{ownUid}` with `role: 'admin'` -> Expect `PERMISSION_DENIED`.
5. **Shadow Field Injection on Offer**: Verified admin sends `create` on `/offers/offer-2` with extra field `isFeaturedHack: true` -> Expect `PERMISSION_DENIED`.
6. **Oversized String / Resource Poisoning**: Verified admin sends `create` on `/offers/offer-3` with `desc` of 2,000 chars (> 400 max) -> Expect `PERMISSION_DENIED`.
7. **Invalid Path Variable ID**: Verified admin sends `create` on `/offers/bad$id!with*symbols` -> Expect `PERMISSION_DENIED`.
8. **Client-Forged Timestamp**: Verified admin sends `create` on `/offers/offer-4` with `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()` -> Expect `PERMISSION_DENIED`.
9. **Immutable createdAt Tampering**: Verified admin updates `/offers/offer-1` and tries to alter `createdAt` -> Expect `PERMISSION_DENIED`.
10. **Non-Admin Approving Own Review**: Signed-in verified regular user creates `/reviews/rev-1` with `approved: true` -> Expect `PERMISSION_DENIED`.
11. **Identity Spoofing on Review**: Signed-in verified regular user creates `/reviews/rev-2` with `authorId: 'other-user-uid'` -> Expect `PERMISSION_DENIED`.
12. **Unbounded Array / PII Scrape**: Verified admin updates `/siteConfig/main` with 25 `bannerAnnouncements` (> 10 max), or non-admin attempts `list` on `/admins` -> Expect `PERMISSION_DENIED`.
