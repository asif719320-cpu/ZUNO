/**
 * Phase 0 Dirty Dozen Security Contract Verification
 * Mirrors the exact invariants enforced in firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  payload: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Admin Role Escalation',
    targetPath: '/publicProfiles/attackerUid',
    payload: {
      uid: 'attackerUid',
      displayName: 'Attacker',
      photoUrl: '',
      role: 'owner',
      blueTickActive: false,
      followersCount: 0,
      isVisible: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Wallet Tampering',
    targetPath: '/users/attackerUid',
    payload: { walletPkr: 999999, coins: 500000 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Blue Tick Spoofing',
    targetPath: '/publicProfiles/attackerUid',
    payload: { blueTickActive: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Fake Initial Views',
    targetPath: '/videos/vid1',
    payload: {
      id: 'vid1',
      creatorUid: 'attackerUid',
      viewsCount: 18,
      likesCount: 50,
      commentsCount: 0,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Artificial View Inflation',
    targetPath: '/videos/vid1',
    payload: { viewsCount: 10 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Self-View Farming',
    targetPath: '/videos/vid1/views/creatorUid',
    payload: { uid: 'creatorUid', videoId: 'vid1' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'PII Scraping',
    targetPath: '/users/victimUid',
    payload: { operation: 'get_as_non_owner' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Shadow Field Injection',
    targetPath: '/videos/vid2',
    payload: { id: 'vid2', ghostField: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID Poisoning',
    targetPath: `/videos/${'a'.repeat(160)}`,
    payload: { id: 'a'.repeat(160) },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unverified Email Spoofing',
    targetPath: '/users/attackerUid',
    payload: { email: 'asifrn0041@gmail.com', email_verified: false },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Messaging Without Blue Tick',
    targetPath: '/dmThreads/dm_userA_userB/messages/msg1',
    payload: {
      id: 'msg1',
      threadId: 'dm_userA_userB',
      participantUids: ['userA', 'userB'],
      senderUid: 'userWithoutBlueTick',
      senderName: 'Unverified User',
      text: 'Bypass message without blue tick',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Timestamp Forgery',
    targetPath: '/videos/vid4',
    payload: { id: 'vid4', createdAt: '1999-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
