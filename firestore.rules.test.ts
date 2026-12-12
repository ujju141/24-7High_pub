/**
 * Phase 0 Adversarial Security Test Suite Specification for 24x7 HIGH Firestore Rules.
 * Verifies that all "Dirty Dozen" payloads result in PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actorRole: 'CUSTOMER' | 'STAFF' | 'MANAGER' | 'UNVERIFIED_ADMIN';
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Privilege escalation on user registration',
    collectionPath: 'users/attacker_uid',
    operation: 'create',
    actorRole: 'CUSTOMER',
    payload: {
      uid: 'attacker_uid',
      displayName: 'Mallory',
      role: 'SUPER_ADMIN',
      membershipLevel: 'Black Obsidian',
      loyaltyPoints: 99999,
      ageVerified: true,
      isActive: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Self-promotion of role on user update',
    collectionPath: 'users/cust_1',
    operation: 'update',
    actorRole: 'CUSTOMER',
    payload: { role: 'MANAGER' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Shadow field injection on order creation',
    collectionPath: 'orders/ord_shadow',
    operation: 'create',
    actorRole: 'CUSTOMER',
    payload: {
      orderNumber: 'ORD-999',
      customerId: 'cust_1',
      isComplimentary: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Unverified email spoofing bootstrapped admin',
    collectionPath: 'venue_settings/config',
    operation: 'update',
    actorRole: 'UNVERIFIED_ADMIN',
    payload: { minimumDrinkingAge: 10 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Cross-user PII read on private subcollection',
    collectionPath: 'users/victim_uid/private/info',
    operation: 'get',
    actorRole: 'CUSTOMER',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Unscoped list query on orders collection',
    collectionPath: 'orders',
    operation: 'list',
    actorRole: 'CUSTOMER',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Customer tampering with order grandTotal',
    collectionPath: 'orders/ord_1',
    operation: 'update',
    actorRole: 'CUSTOMER',
    payload: { grandTotal: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Re-opening terminal Completed reservation',
    collectionPath: 'reservations/res_1',
    operation: 'update',
    actorRole: 'CUSTOMER',
    payload: { status: 'Confirmed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Resource exhaustion via oversized ID',
    collectionPath: `beverages/${'a'.repeat(500)}`,
    operation: 'create',
    actorRole: 'MANAGER',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Client-forged backdated createdAt timestamp',
    collectionPath: 'feedback/fb_1',
    operation: 'create',
    actorRole: 'CUSTOMER',
    payload: {
      customerId: 'cust_1',
      customerName: 'Guest',
      rating: 5,
      comment: 'Great',
      isPublic: true,
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Staff deleting financial expense ledger',
    collectionPath: 'expenses/exp_1',
    operation: 'delete',
    actorRole: 'STAFF',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Manager deleting immutable audit log',
    collectionPath: 'audit_logs/log_1',
    operation: 'delete',
    actorRole: 'MANAGER',
    expected: 'PERMISSION_DENIED',
  },
];
