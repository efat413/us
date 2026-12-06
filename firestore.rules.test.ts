/**
 * Security rules test suite covering the "Dirty Dozen" adversarial payloads
 * documented in security_spec.md.
 *
 * Run against Firebase Emulator Suite (`@firebase/rules-unit-testing`) when available.
 */
export interface DirtyDozenTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'list' | 'get';
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Offer Create',
    collection: 'offers/offer-1',
    operation: 'create',
    auth: null,
    payload: { name: 'Hack Offer', active: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Non-Admin Offer Update',
    collection: 'offers/offer-1',
    operation: 'update',
    auth: { uid: 'user-123', email: 'visitor@example.com', email_verified: true },
    payload: { name: 'Hijacked Offer' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Admin Email Spoof',
    collection: 'siteConfig/main',
    operation: 'update',
    auth: { uid: 'spoof-1', email: 'adnan76541ashik@gmail.com', email_verified: false },
    payload: { brandName: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Self-Assigned Admin Escalation',
    collection: 'admins/user-123',
    operation: 'create',
    auth: { uid: 'user-123', email: 'visitor@example.com', email_verified: true },
    payload: { email: 'visitor@example.com', role: 'admin', addedBy: 'user-123' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Field Injection on Offer',
    collection: 'offers/offer-2',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'adnan76541ashik@gmail.com', email_verified: true },
    payload: { name: 'Valid', isFeaturedHack: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Oversized String / Resource Poisoning',
    collection: 'offers/offer-3',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'adnan76541ashik@gmail.com', email_verified: true },
    payload: { desc: 'x'.repeat(2000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invalid Path Variable ID',
    collection: 'offers/bad$id!with*symbols',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'adnan76541ashik@gmail.com', email_verified: true },
    payload: { name: 'Valid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-Forged Timestamp',
    collection: 'offers/offer-4',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'adnan76541ashik@gmail.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable createdAt Tampering',
    collection: 'offers/offer-1',
    operation: 'update',
    auth: { uid: 'admin-1', email: 'adnan76541ashik@gmail.com', email_verified: true },
    payload: { createdAt: '2021-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-Admin Approving Own Review',
    collection: 'reviews/rev-1',
    operation: 'create',
    auth: { uid: 'user-123', email: 'visitor@example.com', email_verified: true },
    payload: { authorId: 'user-123', approved: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Identity Spoofing on Review',
    collection: 'reviews/rev-2',
    operation: 'create',
    auth: { uid: 'user-123', email: 'visitor@example.com', email_verified: true },
    payload: { authorId: 'other-user-uid', approved: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unbounded Array or PII Scrape',
    collection: 'admins',
    operation: 'list',
    auth: { uid: 'user-123', email: 'visitor@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
