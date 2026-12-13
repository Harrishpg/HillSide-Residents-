/**
 * Payload-First Security Test Suite Specification ("Dirty Dozen")
 * Verifies that all 12 adversarial payloads fail against firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'list' | 'get';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const dirtyDozenTests: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated visitor creation',
    collection: 'visitors/v_unauth',
    operation: 'create',
    auth: null,
    payload: { visitorName: 'Eve', status: 'checked_in' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email unit creation',
    collection: 'units/u_unverified',
    operation: 'create',
    auth: { uid: 'user_1', email: 'unverified@example.com', email_verified: false },
    payload: { ownerUid: 'user_1', unitNumber: '1A' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Owner spoofing on unit create',
    collection: 'units/u_spoof',
    operation: 'create',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { ownerUid: 'victim_uid', unitNumber: '2B' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Orphaned visitor referencing missing unitId',
    collection: 'visitors/v_orphan',
    operation: 'create',
    auth: { uid: 'user_1', email: 'mgr@example.com', email_verified: true },
    payload: { ownerUid: 'user_1', unitId: 'missing_unit_999', visitorName: 'Bob' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-tenant unit hijack on visitor create',
    collection: 'visitors/v_hijack',
    operation: 'create',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { ownerUid: 'attacker_uid', unitId: 'victim_unit_1', visitorName: 'Mallory' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow field injection on maintenance fee',
    collection: 'maintenanceFees/f_shadow',
    operation: 'create',
    auth: { uid: 'user_1', email: 'mgr@example.com', email_verified: true },
    payload: { ownerUid: 'user_1', unitId: 'unit_1', isAdminApproved: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID poisoning with invalid characters',
    collection: 'units/unit$bad!id',
    operation: 'create',
    auth: { uid: 'user_1', email: 'mgr@example.com', email_verified: true },
    payload: { ownerUid: 'user_1', unitNumber: '3C' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Payload size exhaustion in visitor notes',
    collection: 'visitors/v_exhaust',
    operation: 'create',
    auth: { uid: 'user_1', email: 'mgr@example.com', email_verified: true },
    payload: { ownerUid: 'user_1', notes: 'x'.repeat(50000) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client timestamp forgery on maintenance fee',
    collection: 'maintenanceFees/f_time',
    operation: 'create',
    auth: { uid: 'user_1', email: 'mgr@example.com', email_verified: true },
    payload: { ownerUid: 'user_1', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal state reversal on checked-out visitor',
    collection: 'visitors/v_checked_out',
    operation: 'update',
    auth: { uid: 'user_1', email: 'mgr@example.com', email_verified: true },
    payload: { status: 'checked_in' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Paid invoice tampering',
    collection: 'maintenanceFees/f_paid',
    operation: 'update',
    auth: { uid: 'user_1', email: 'mgr@example.com', email_verified: true },
    payload: { paidCents: 0, status: 'pending' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket unguarded list query on units',
    collection: 'units',
    operation: 'list',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
