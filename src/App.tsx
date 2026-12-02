import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  BadgeCheck,
  BarChart3,
  Bell,
  Coins,
  Compass,
  Download,
  Home,
  MessageSquare,
  Monitor,
  Plus,
  ShieldCheck,
  Smartphone,
  User,
  WifiOff,
} from 'lucide-react';
import { AdminLiveReviewModal } from './components/AdminLiveReviewModal';
import { AuthModal } from './components/AuthModal';
import { BlueTickModal } from './components/BlueTickModal';
import { BuyCoinsModal } from './components/BuyCoinsModal';
import { CreateScreen } from './components/CreateScreen';
import { CreatorProfileScreen } from './components/CreatorProfileScreen';
import { CreatorWalletModal } from './components/CreatorWalletModal';
import { ExploreScreen } from './components/ExploreScreen';
import { HomeScreen } from './components/HomeScreen';
import { InboxScreen } from './components/InboxScreen';
import { InstallAppModal } from './components/InstallAppModal';
import { LiveScreen } from './components/LiveScreen';
import { OwnerPinGateModal } from './components/OwnerPinGateModal';
import { PrivacySettingsModal } from './components/PrivacySettingsModal';
import { ProfileScreen } from './components/ProfileScreen';
import { UserDashboardModal } from './components/UserDashboardModal';
import { ZunoAppIcon, ZunoWordmark } from './components/ZunoLogo';
import {
  ASSETS,
  INITIAL_FOLLOWERS,
  INITIAL_LIVE_REQUESTS,
  INITIAL_MANAGED_USERS,
  INITIAL_PRIVACY_SETTINGS,
  INITIAL_SAFETY_REPORTS,
  INITIAL_USER_POSTS,
  INITIAL_VIDEOS,
  INITIAL_WALLET_STATE,
} from './data/zunoData';
import {
  activateOwnBlueTickInFirestore,
  addCommentInFirestore,
  auth,
  buildDmThreadId,
  db,
  deleteVideoInFirestore,
  deriveFallbackZunoId,
  DirectMessageDoc,
  DirectThreadDoc,
  fetchUserLikedVideoIds,
  fetchVideoBlobFromFirestore,
  fetchVideoCommentsFromFirestore,
  grantCoinsInFirestore,
  handleFirestoreError,
  OperationType,
  PrivateUserDoc,
  PublicProfileDoc,
  publishVideoToFirestore,
  recordUniqueViewInFirestore,
  sendDirectMessageInFirestore,
  setBlueTickInFirestore,
  signOutFirebase,
  subscribeDmMessagesInFirestore,
  subscribeFollowersInFirestore,
  subscribeFollowingInFirestore,
  subscribeUserDmThreadsInFirestore,
  subscribeVideoCommentsInFirestore,
  syncUserProfileToFirestore,
  toggleFollowInFirestore,
  toggleLikeInFirestore,
  updatePublicProfileInFirestore,
} from './firebase';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import {
  AdminRevenueTransaction,
  AuthProvider,
  AuthUser,
  BlueTickRequestItem,
  BlueTickSubscription,
  BoundPayoutAccount,
  CreatorAccount,
  CreatorProfileTarget,
  CreatorWalletState,
  DuetSource,
  ExploreCategory,
  GiftSupporterRecord,
  LiveApprovalStatus,
  LiveRequestItem,
  ManagedUserAccount,
  PayoutProvider,
  PkrWithdrawalRecord,
  PrivacySettings,
  SafetyReportItem,
  UserEngagementLedger,
  UserRole,
  VideoPost,
  WalletTransactionRecord,
  WithdrawalReviewItem,
  ZunoTab,
} from './types';

interface NavSnapshot {
  tab: ZunoTab;
  activeVideoId: string;
  activeDmThreadId: string | null;
  homeFeedMode: 'foryou' | 'following';
  viewingCreator?: CreatorProfileTarget | null;
  profileSettingsOpen?: boolean;
  profilePeopleModal?: 'followers' | 'following' | null;
}
import {
  clearCachedVideoBlobs,
  deleteVideoBlob,
  extractThumbnailFromVideoUrl,
  getVideoBlob,
} from './utils/videoStorage';

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const CLEAN_STORAGE_VERSION_KEY = 'zuno_clean_v2';
const DUMMY_HANDLES = new Set([
  '@saad.friend',
  '@aria.zuno',
  '@kenji.frames',
  '@nadiasound',
  '@riku.roll',
  '@zara.atelier',
]);

const OWNER_EMAIL = 'asifrn0041@gmail.com';
const LEGACY_OWNER_HANDLES = new Set([
  '@asif.zuno',
  '@muhammad.asif',
  'asifrn0041@gmail.com',
]);

function isOwnerAccountRecord(u: {
  id?: string;
  email?: string;
  handle?: string;
  role?: string;
}): boolean {
  const emailLower = (u.email || '').trim().toLowerCase();
  const handleLower = (u.handle || '').trim().toLowerCase();
  return (
    u.id === 'usr-owner' ||
    u.role === 'owner' ||
    emailLower === OWNER_EMAIL ||
    emailLower === 'aria.zuno@gmail.com' ||
    LEGACY_OWNER_HANDLES.has(handleLower)
  );
}

function dedupeManagedUsers(list: ManagedUserAccount[]): ManagedUserAccount[] {
  let ownerAccount: ManagedUserAccount | null = null;
  const others: ManagedUserAccount[] = [];
  const seenKeys = new Set<string>();
  const seenUids = new Set<string>();

  for (const item of list) {
    if (
      item.email.trim().toLowerCase() === 'saad.friend@zuno.app' ||
      item.handle === '@saad.friend'
    ) {
      continue;
    }
    if (isOwnerAccountRecord(item)) {
      if (ownerAccount === null) {
        ownerAccount = {
          ...item,
          id: 'usr-owner',
          zunoId: item.zunoId || '100501',
          name: item.name || 'Muhammad Asif',
          handle: OWNER_EMAIL,
          email: OWNER_EMAIL,
          role: 'owner',
        };
      } else if (item.warnings?.length) {
        const currentOwner: ManagedUserAccount = ownerAccount;
        const mergedWarnings: string[] = Array.from(
          new Set<string>([...currentOwner.warnings, ...item.warnings])
        );
        ownerAccount = { ...currentOwner, warnings: mergedWarnings };
      }
      continue;
    }

    const uidKey = (item.uid || '').trim();
    const emailKey = item.email.trim().toLowerCase();
    const handleKey = item.handle.trim().toLowerCase();
    if (
      (uidKey && seenUids.has(uidKey)) ||
      (emailKey && seenKeys.has(emailKey)) ||
      (handleKey && seenKeys.has(handleKey))
    ) {
      continue;
    }
    if (uidKey) seenUids.add(uidKey);
    if (emailKey) seenKeys.add(emailKey);
    if (handleKey) seenKeys.add(handleKey);
    others.push({
      ...item,
      zunoId:
        item.zunoId ||
        deriveFallbackZunoId(item.uid || emailKey || handleKey || item.id),
      role: 'creator',
    });
  }

  return ownerAccount ? [ownerAccount, ...others] : others;
}

function ensureCleanV2(): void {
  try {
    if (window.localStorage.getItem(CLEAN_STORAGE_VERSION_KEY) === '1') return;
    const keysToClear = [
      'zuno_user_posts',
      'zuno_liked_ids',
      'zuno_saved_ids',
      'zuno_live_requests',
      'zuno_safety_reports',
      'zuno_wallet_state',
      'zuno_blue_ticks',
      'zuno_pkr_wallets',
      'zuno_user_coins',
      'zuno_admin_revenue_pkr',
      'zuno_admin_revenue_txs',
      'zuno_blue_tick_requests',
      'zuno_gift_supporters',
      'zuno_user_transactions',
      'zuno_blue_tick_alerts',
      'zuno_removed_handles',
      'zuno_user_ledgers',
      'zuno_user_withdrawals',
      'zuno_withdrawal_reviews',
      'zuno_owner_withdrawals',
    ];
    keysToClear.forEach((k) => window.localStorage.removeItem(k));

    const rawAuth = window.localStorage.getItem('zuno_auth_user');
    if (rawAuth) {
      try {
        const parsedAuth = JSON.parse(rawAuth) as AuthUser | null;
        if (parsedAuth?.email) {
          const emailLower = parsedAuth.email.trim().toLowerCase();
          if (emailLower === OWNER_EMAIL || emailLower === 'aria.zuno@gmail.com') {
            window.localStorage.setItem(
              'zuno_auth_user',
              JSON.stringify({
                ...parsedAuth,
                name: 'Muhammad Asif',
                handle: OWNER_EMAIL,
                email: OWNER_EMAIL,
              })
            );
          }
        }
      } catch {
        // ignore invalid stored auth
      }
    }

    const rawManaged = window.localStorage.getItem('zuno_managed_users');
    if (rawManaged) {
      try {
        const parsed = JSON.parse(rawManaged) as ManagedUserAccount[];
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((u) => {
            const emailLower = u.email.trim().toLowerCase();
            if (emailLower === OWNER_EMAIL || u.id === 'usr-owner') return true;
            return !DUMMY_HANDLES.has(u.handle) && emailLower !== 'saad.friend@zuno.app';
          });
          const cleaned = dedupeManagedUsers(
            filtered.map((u) => ({
              ...u,
              followersCount: 0,
              accountAgeDays: 1,
              warnings: [],
            }))
          );
          window.localStorage.setItem('zuno_managed_users', JSON.stringify(cleaned));
        }
      } catch {
        window.localStorage.removeItem('zuno_managed_users');
      }
    }

    window.localStorage.setItem(CLEAN_STORAGE_VERSION_KEY, '1');
  } catch {
    // Ignore storage access errors cleanly
  }
}

ensureCleanV2();

// One-time cleanup of legacy default '1234' PIN so Owner creates their own 4-digit code
try {
  if (window.localStorage.getItem('zuno_owner_pin_v3') !== '1') {
    const legacyPin = window.localStorage.getItem('zuno_owner_pin');
    if (legacyPin === '"1234"' || legacyPin === '1234') {
      window.localStorage.removeItem('zuno_owner_pin');
    }
    window.localStorage.setItem('zuno_owner_pin_v3', '1');
  }
} catch {
  // Ignore storage errors cleanly
}

// One-time cleanup of old broken camera clips that saved the stock neonCity placeholder without a real video
try {
  if (window.localStorage.getItem('zuno_clean_camera_v1') !== '1') {
    const rawPosts = window.localStorage.getItem('zuno_user_posts');
    if (rawPosts) {
      const parsed = JSON.parse(rawPosts) as VideoPost[];
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          (p) => !(p.thumbnail === ASSETS.neonCity && !p.videoUrl && !p.hasLocalVideo)
        );
        window.localStorage.setItem('zuno_user_posts', JSON.stringify(cleaned));
      }
    }
    window.localStorage.setItem('zuno_clean_camera_v1', '1');
  }
} catch {
  // Ignore storage errors cleanly
}

// One-time migration: unify Owner ID to single Gmail ID (asifrn0041@gmail.com) and remove duplicate IDs
try {
  if (window.localStorage.getItem('zuno_single_owner_id_v1') !== '1') {
    const mapHandle = (val: string) =>
      LEGACY_OWNER_HANDLES.has(val.trim().toLowerCase()) ? OWNER_EMAIL : val;

    const rawAuth = window.localStorage.getItem('zuno_auth_user');
    if (rawAuth) {
      const parsedAuth = JSON.parse(rawAuth) as AuthUser | null;
      if (parsedAuth && isOwnerAccountRecord(parsedAuth)) {
        window.localStorage.setItem(
          'zuno_auth_user',
          JSON.stringify({
            ...parsedAuth,
            name: 'Muhammad Asif',
            handle: OWNER_EMAIL,
            email: OWNER_EMAIL,
          })
        );
      }
    }

    const rawManaged = window.localStorage.getItem('zuno_managed_users');
    if (rawManaged) {
      const parsedManaged = JSON.parse(rawManaged) as ManagedUserAccount[];
      if (Array.isArray(parsedManaged)) {
        window.localStorage.setItem(
          'zuno_managed_users',
          JSON.stringify(dedupeManagedUsers(parsedManaged))
        );
      }
    }

    const rawPosts = window.localStorage.getItem('zuno_user_posts');
    if (rawPosts) {
      const parsedPosts = JSON.parse(rawPosts) as VideoPost[];
      if (Array.isArray(parsedPosts)) {
        const migratedPosts = parsedPosts.map((post) => ({
          ...post,
          creatorHandle: mapHandle(post.creatorHandle),
          comments: Array.isArray(post.comments)
            ? post.comments.map((c) => ({ ...c, handle: mapHandle(c.handle) }))
            : [],
        }));
        window.localStorage.setItem('zuno_user_posts', JSON.stringify(migratedPosts));
      }
    }

    const migrateNumberMap = (key: string) => {
      const raw = window.localStorage.getItem(key);
      if (!raw) return;
      const obj = JSON.parse(raw) as Record<string, number>;
      if (!obj || typeof obj !== 'object') return;
      const next: Record<string, number> = {};
      Object.entries(obj).forEach(([k, v]) => {
        const nk = mapHandle(k);
        next[nk] = (next[nk] ?? 0) + (Number(v) || 0);
      });
      window.localStorage.setItem(key, JSON.stringify(next));
    };

    const migrateArrayMap = <T,>(key: string) => {
      const raw = window.localStorage.getItem(key);
      if (!raw) return;
      const obj = JSON.parse(raw) as Record<string, T[]>;
      if (!obj || typeof obj !== 'object') return;
      const next: Record<string, T[]> = {};
      Object.entries(obj).forEach(([k, arr]) => {
        const nk = mapHandle(k);
        next[nk] = [...(next[nk] || []), ...(Array.isArray(arr) ? arr : [])];
      });
      window.localStorage.setItem(key, JSON.stringify(next));
    };

    const migrateObjectMap = <T,>(key: string) => {
      const raw = window.localStorage.getItem(key);
      if (!raw) return;
      const obj = JSON.parse(raw) as Record<string, T>;
      if (!obj || typeof obj !== 'object') return;
      const next: Record<string, T> = {};
      Object.entries(obj).forEach(([k, val]) => {
        const nk = mapHandle(k);
        if (!next[nk]) next[nk] = val;
      });
      window.localStorage.setItem(key, JSON.stringify(next));
    };

    migrateNumberMap('zuno_pkr_wallets');
    migrateNumberMap('zuno_user_coins');
    migrateArrayMap('zuno_user_withdrawals');
    migrateArrayMap('zuno_user_transactions');
    migrateObjectMap('zuno_blue_ticks');
    migrateObjectMap('zuno_bound_accounts');
    migrateObjectMap('zuno_user_pins');

    const rawLedgers = window.localStorage.getItem('zuno_user_ledgers');
    if (rawLedgers) {
      const obj = JSON.parse(rawLedgers) as Record<string, UserEngagementLedger>;
      if (obj && typeof obj === 'object') {
        const next: Record<string, UserEngagementLedger> = {};
        Object.entries(obj).forEach(([k, val]) => {
          const nk = mapHandle(k);
          next[nk] = {
            videosWatchedCount:
              (next[nk]?.videosWatchedCount ?? 0) + (val?.videosWatchedCount ?? 0),
          };
        });
        window.localStorage.setItem('zuno_user_ledgers', JSON.stringify(next));
      }
    }

    const rawLiveReqs = window.localStorage.getItem('zuno_live_requests');
    if (rawLiveReqs) {
      const arr = JSON.parse(rawLiveReqs) as LiveRequestItem[];
      if (Array.isArray(arr)) {
        window.localStorage.setItem(
          'zuno_live_requests',
          JSON.stringify(
            arr.map((r) => ({ ...r, creatorHandle: mapHandle(r.creatorHandle) }))
          )
        );
      }
    }

    const rawBtReqs = window.localStorage.getItem('zuno_blue_tick_requests');
    if (rawBtReqs) {
      const arr = JSON.parse(rawBtReqs) as BlueTickRequestItem[];
      if (Array.isArray(arr)) {
        window.localStorage.setItem(
          'zuno_blue_tick_requests',
          JSON.stringify(
            arr.map((r) => ({ ...r, creatorHandle: mapHandle(r.creatorHandle) }))
          )
        );
      }
    }

    const rawReports = window.localStorage.getItem('zuno_safety_reports');
    if (rawReports) {
      const arr = JSON.parse(rawReports) as SafetyReportItem[];
      if (Array.isArray(arr)) {
        window.localStorage.setItem(
          'zuno_safety_reports',
          JSON.stringify(
            arr.map((r) => ({
              ...r,
              targetHandle: mapHandle(r.targetHandle),
              reportedBy: mapHandle(r.reportedBy),
            }))
          )
        );
      }
    }

    const rawWr = window.localStorage.getItem('zuno_withdrawal_reviews');
    if (rawWr) {
      const arr = JSON.parse(rawWr) as WithdrawalReviewItem[];
      if (Array.isArray(arr)) {
        window.localStorage.setItem(
          'zuno_withdrawal_reviews',
          JSON.stringify(arr.map((r) => ({ ...r, userHandle: mapHandle(r.userHandle) })))
        );
      }
    }

    const rawGifts = window.localStorage.getItem('zuno_gift_supporters');
    if (rawGifts) {
      const arr = JSON.parse(rawGifts) as GiftSupporterRecord[];
      if (Array.isArray(arr)) {
        window.localStorage.setItem(
          'zuno_gift_supporters',
          JSON.stringify(
            arr.map((r) => ({
              ...r,
              handle: mapHandle(r.handle),
            }))
          )
        );
      }
    }

    window.localStorage.setItem('zuno_single_owner_id_v1', '1');
  }
} catch {
  // Ignore migration storage errors cleanly
}

// One-time cleanup: strip auto-generated titles, hashtags, and captions from saved posts
try {
  if (window.localStorage.getItem('zuno_strip_auto_meta_v1') !== '1') {
    const rawPosts = window.localStorage.getItem('zuno_user_posts');
    if (rawPosts) {
      const parsedPosts = JSON.parse(rawPosts) as VideoPost[];
      if (Array.isArray(parsedPosts)) {
        const cleanedPosts = parsedPosts.map((post) => {
          const nextTitle =
            post.title === 'ZUNO Video' || post.title === 'ZUNO Photo'
              ? ''
              : post.title;
          const nextCaption =
            post.caption === '#ZUNO #ForYou' ? '' : post.caption;
          const filteredCaptions = Array.isArray(post.captions)
            ? post.captions.filter(
                (line) =>
                  line !== 'Created on ZUNO.' &&
                  line !== 'Recorded live on ZUNO.' &&
                  !line.startsWith('Duetting with ')
              )
            : undefined;
          return {
            ...post,
            title: nextTitle,
            caption: nextCaption,
            creatorName:
              post.creatorHandle === OWNER_EMAIL
                ? 'Muhammad Asif'
                : post.creatorName,
            captions:
              filteredCaptions && filteredCaptions.length > 0
                ? filteredCaptions
                : undefined,
          };
        });
        window.localStorage.setItem('zuno_user_posts', JSON.stringify(cleanedPosts));
      }
    }
    window.localStorage.setItem('zuno_strip_auto_meta_v1', '1');
  }
} catch {
  // Ignore migration storage errors cleanly
}

function parseViewsLabel(label: string): number {
  const clean = label.trim().toUpperCase().replace(/,/g, '');
  if (clean.endsWith('M')) return Math.round(parseFloat(clean) * 1_000_000) || 0;
  if (clean.endsWith('K')) return Math.round(parseFloat(clean) * 1_000) || 0;
  return parseInt(clean, 10) || 0;
}

function formatCompactViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

const EMPTY_LEDGER: UserEngagementLedger = {
  videosWatchedCount: 0,
};

const BLUE_TICK_FEE_PKR = 1000;
const PKR_PER_COIN = 1.25; // Rs. 1,000 = 800 Coins
const DAY_MS = 86_400_000;

const DEFAULT_BLUE_TICK: BlueTickSubscription = {
  isActive: false,
  reviewStatus: 'not_requested',
  monthlyPricePkr: BLUE_TICK_FEE_PKR,
  daysRemaining: 0,
};

const OWNER_ACTIVE_BLUE_TICK: BlueTickSubscription = {
  isActive: true,
  reviewStatus: 'approved',
  monthlyPricePkr: BLUE_TICK_FEE_PKR,
  daysRemaining: 30,
  paymentMethod: 'Owner Verified',
};

const INITIAL_BLUE_TICKS: Record<string, BlueTickSubscription> = {};

const INITIAL_PKR_WALLETS: Record<string, number> = {};

const INITIAL_USER_COINS: Record<string, number> = {};

const INITIAL_GIFT_SUPPORTERS: GiftSupporterRecord[] = [];

const INITIAL_USER_TRANSACTIONS: Record<string, WalletTransactionRecord[]> = {};

const INITIAL_ADMIN_TXS: AdminRevenueTransaction[] = [];

const INITIAL_BLUE_TICK_REQUESTS: BlueTickRequestItem[] = [];

interface NavItem {
  id: Exclude<ZunoTab, 'live'>;
  label: string;
  icon: typeof Home;
}

// Exact 5 TikTok-style front navigation tabs with Plus (+) dead center
const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'create', label: 'Create', icon: Plus },
  { id: 'inbox', label: 'Inbox', icon: MessageSquare },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ZunoTab>('home');
  const [videos, setVideos] = useState<VideoPost[]>(INITIAL_VIDEOS);
  const [userPosts, setUserPosts] = useState<VideoPost[]>(() =>
    loadStored('zuno_user_posts', INITIAL_USER_POSTS)
  );
  const [activeVideoId, setActiveVideoId] = useState<string>(() => {
    try {
      const paramId = new URLSearchParams(window.location.search).get('video');
      return paramId || INITIAL_VIDEOS[0]?.id || '';
    } catch {
      return INITIAL_VIDEOS[0]?.id || '';
    }
  });
  const [likedIds, setLikedIds] = useState<Set<string>>(
    () => new Set(loadStored<string[]>('zuno_liked_ids', []))
  );
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(loadStored<string[]>('zuno_saved_ids', []))
  );
  const [accounts, setAccounts] = useState<CreatorAccount[]>(INITIAL_FOLLOWERS);
  const [phonePreview, setPhonePreview] = useState(false);

  const [authUser, setAuthUser] = useState<AuthUser | null>(() =>
    loadStored<AuthUser | null>('zuno_auth_user', null)
  );
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [publicProfilesList, setPublicProfilesList] = useState<PublicProfileDoc[]>([]);
  const [privateUsersList, setPrivateUsersList] = useState<PrivateUserDoc[]>([]);
  const [firestoreVideos, setFirestoreVideos] = useState<VideoPost[]>([]);
  const [dmThreads, setDmThreads] = useState<DirectThreadDoc[]>([]);
  const [activeDmThreadId, setActiveDmThreadId] = useState<string | null>(null);
  const [dmMessages, setDmMessages] = useState<DirectMessageDoc[]>([]);
  const [followingUids, setFollowingUids] = useState<string[]>([]);
  const [followerUids, setFollowerUids] = useState<string[]>([]);
  const hydratingVideoIdsRef = useRef<Set<string>>(new Set());
  const hasPromptedInitialAuthRef = useRef(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [installModalOpen, setInstallModalOpen] = useState(false);

  // Step-by-step Back Navigation History & Per-Screen State / Scroll Preservation
  const navHistoryRef = useRef<NavSnapshot[]>([]);
  const scrollPositionsRef = useRef<Record<string, number>>({
    home: 0,
    explore: 0,
    inbox: 0,
    profile: 0,
  });
  const [homeFeedMode, setHomeFeedMode] = useState<'foryou' | 'following'>('foryou');
  const [homeCommentsOpen, setHomeCommentsOpen] = useState(false);
  const [homeGiftOpen, setHomeGiftOpen] = useState(false);
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreCategory, setExploreCategory] = useState<ExploreCategory>('All');
  const [exploreHashtagId, setExploreHashtagId] = useState<string | null>(null);
  const [inboxSection, setInboxSection] = useState<'messages' | 'activity'>('messages');
  const [inboxSearchQuery, setInboxSearchQuery] = useState('');
  const [profileActiveTab, setProfileActiveTab] = useState<'posts' | 'saved' | 'liked'>('posts');
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false);
  const [profileMenuDrawerOpen, setProfileMenuDrawerOpen] = useState(false);
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [profileLiveGateOpen, setProfileLiveGateOpen] = useState(false);
  const [profilePeopleModal, setProfilePeopleModal] = useState<'followers' | 'following' | null>(null);
  const [viewingCreator, setViewingCreator] = useState<CreatorProfileTarget | null>(null);

  // Creator Live Eligibility & Admin Review Queue State
  const [userFollowersCount, setUserFollowersCount] = useState<number>(0);
  const [userAccountAgeDays, setUserAccountAgeDays] = useState<number>(1);
  const [liveRequests, setLiveRequests] = useState<LiveRequestItem[]>(() =>
    loadStored('zuno_live_requests', INITIAL_LIVE_REQUESTS)
  );
  const [safetyReports, setSafetyReports] = useState<SafetyReportItem[]>(() =>
    loadStored('zuno_safety_reports', INITIAL_SAFETY_REPORTS)
  );
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(() =>
    loadStored('zuno_privacy_settings', INITIAL_PRIVACY_SETTINGS)
  );
  const [walletState, setWalletState] = useState<CreatorWalletState>(() =>
    loadStored('zuno_wallet_state', INITIAL_WALLET_STATE)
  );
  const [managedUsers, setManagedUsers] = useState<ManagedUserAccount[]>(() => {
    const stored = loadStored('zuno_managed_users', INITIAL_MANAGED_USERS);
    return dedupeManagedUsers(stored);
  });
  const [removedHandlesList, setRemovedHandlesList] = useState<string[]>(() =>
    loadStored('zuno_removed_handles', [])
  );

  const [userLedgers, setUserLedgers] = useState<Record<string, UserEngagementLedger>>(
    () => loadStored('zuno_user_ledgers', {})
  );
  const [blueTickByHandle, setBlueTickByHandle] = useState<
    Record<string, BlueTickSubscription>
  >(() => loadStored('zuno_blue_ticks', INITIAL_BLUE_TICKS));
  const [userWalletPkrByHandle, setUserWalletPkrByHandle] = useState<
    Record<string, number>
  >(() => loadStored('zuno_pkr_wallets', INITIAL_PKR_WALLETS));
  const [userCoinsByHandle, setUserCoinsByHandle] = useState<
    Record<string, number>
  >(() => loadStored('zuno_user_coins', INITIAL_USER_COINS));
  const [adminRevenuePkr, setAdminRevenuePkr] = useState<number>(() =>
    loadStored('zuno_admin_revenue_pkr', 0)
  );
  const [adminRevenueTxs, setAdminRevenueTxs] = useState<
    AdminRevenueTransaction[]
  >(() => loadStored('zuno_admin_revenue_txs', INITIAL_ADMIN_TXS));
  const [blueTickRequests, setBlueTickRequests] = useState<
    BlueTickRequestItem[]
  >(() => loadStored('zuno_blue_tick_requests', INITIAL_BLUE_TICK_REQUESTS));
  const [boundAccountByHandle, setBoundAccountByHandle] = useState<
    Record<string, BoundPayoutAccount | null>
  >(() => loadStored('zuno_bound_accounts', {}));
  const [userPinByHandle, setUserPinByHandle] = useState<
    Record<string, string>
  >(() => loadStored('zuno_user_pins', {}));
  const [userWithdrawalsByHandle, setUserWithdrawalsByHandle] = useState<
    Record<string, PkrWithdrawalRecord[]>
  >(() => loadStored('zuno_user_withdrawals', {}));
  const [userTransactionsByHandle, setUserTransactionsByHandle] = useState<
    Record<string, WalletTransactionRecord[]>
  >(() => loadStored('zuno_user_transactions', INITIAL_USER_TRANSACTIONS));
  const [ownerBoundAccount, setOwnerBoundAccount] =
    useState<BoundPayoutAccount | null>(() =>
      loadStored('zuno_owner_bound_account', null)
    );
  const [ownerPin, setOwnerPin] = useState<string>(() =>
    loadStored('zuno_owner_pin', '')
  );
  const [ownerControlPin, setOwnerControlPin] = useState<string>(() =>
    loadStored('zuno_owner_control_pin', '')
  );
  const [ownerControlUnlocked, setOwnerControlUnlocked] = useState(false);
  const [ownerPinGateOpen, setOwnerPinGateOpen] = useState(false);
  const [ownerWithdrawals, setOwnerWithdrawals] = useState<
    PkrWithdrawalRecord[]
  >(() => loadStored('zuno_owner_withdrawals', []));
  const [withdrawalReviews, setWithdrawalReviews] = useState<
    WithdrawalReviewItem[]
  >(() => loadStored('zuno_withdrawal_reviews', []));
  const [giftSupporters, setGiftSupporters] = useState<GiftSupporterRecord[]>(
    () => loadStored('zuno_gift_supporters', INITIAL_GIFT_SUPPORTERS)
  );
  const [blueTickAlertDismissed, setBlueTickAlertDismissed] = useState(false);

  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<
    'users' | 'bluetick' | 'treasury' | 'reports' | 'live'
  >('users');
  const [blueTickModalOpen, setBlueTickModalOpen] = useState(false);
  const [dashboardModalOpen, setDashboardModalOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [buyCoinsModalOpen, setBuyCoinsModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [duetSource, setDuetSource] = useState<DuetSource | null>(null);

  // Debounced browser-local persistence ($0 cost, keeps mobile UI snappy while scrolling)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const serializablePosts = userPosts.map((post) => {
          const cleanPost = { ...post };
          if (cleanPost.videoUrl && cleanPost.videoUrl.startsWith('blob:')) {
            delete cleanPost.videoUrl;
          }
          if (cleanPost.audioCustomUrl && cleanPost.audioCustomUrl.startsWith('blob:')) {
            delete cleanPost.audioCustomUrl;
          }
          return cleanPost;
        });
        window.localStorage.setItem('zuno_user_posts', JSON.stringify(serializablePosts));
        window.localStorage.setItem('zuno_liked_ids', JSON.stringify(Array.from(likedIds)));
        window.localStorage.setItem('zuno_saved_ids', JSON.stringify(Array.from(savedIds)));
        window.localStorage.setItem('zuno_auth_user', JSON.stringify(authUser));
        window.localStorage.setItem('zuno_live_requests', JSON.stringify(liveRequests));
        window.localStorage.setItem('zuno_safety_reports', JSON.stringify(safetyReports));
        window.localStorage.setItem('zuno_privacy_settings', JSON.stringify(privacySettings));
        window.localStorage.setItem('zuno_wallet_state', JSON.stringify(walletState));
        window.localStorage.setItem('zuno_managed_users', JSON.stringify(managedUsers));
        window.localStorage.setItem('zuno_removed_handles', JSON.stringify(removedHandlesList));
        window.localStorage.setItem('zuno_user_ledgers', JSON.stringify(userLedgers));
        window.localStorage.setItem('zuno_blue_ticks', JSON.stringify(blueTickByHandle));
        window.localStorage.setItem('zuno_pkr_wallets', JSON.stringify(userWalletPkrByHandle));
        window.localStorage.setItem('zuno_user_coins', JSON.stringify(userCoinsByHandle));
        window.localStorage.setItem('zuno_admin_revenue_pkr', JSON.stringify(adminRevenuePkr));
        window.localStorage.setItem('zuno_admin_revenue_txs', JSON.stringify(adminRevenueTxs));
        window.localStorage.setItem('zuno_blue_tick_requests', JSON.stringify(blueTickRequests));
        window.localStorage.setItem('zuno_bound_accounts', JSON.stringify(boundAccountByHandle));
        window.localStorage.setItem('zuno_user_pins', JSON.stringify(userPinByHandle));
        window.localStorage.setItem('zuno_user_withdrawals', JSON.stringify(userWithdrawalsByHandle));
        window.localStorage.setItem('zuno_user_transactions', JSON.stringify(userTransactionsByHandle));
        window.localStorage.setItem('zuno_owner_bound_account', JSON.stringify(ownerBoundAccount));
        window.localStorage.setItem('zuno_owner_pin', JSON.stringify(ownerPin));
        window.localStorage.setItem('zuno_owner_control_pin', JSON.stringify(ownerControlPin));
        window.localStorage.setItem('zuno_owner_withdrawals', JSON.stringify(ownerWithdrawals));
        window.localStorage.setItem('zuno_withdrawal_reviews', JSON.stringify(withdrawalReviews));
        window.localStorage.setItem('zuno_gift_supporters', JSON.stringify(giftSupporters));
      } catch {
        // Ignore storage quota errors cleanly
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    userPosts,
    likedIds,
    savedIds,
    authUser,
    liveRequests,
    safetyReports,
    privacySettings,
    walletState,
    managedUsers,
    removedHandlesList,
    userLedgers,
    blueTickByHandle,
    userWalletPkrByHandle,
    userCoinsByHandle,
    adminRevenuePkr,
    adminRevenueTxs,
    blueTickRequests,
    boundAccountByHandle,
    userPinByHandle,
    userWithdrawalsByHandle,
    userTransactionsByHandle,
    ownerBoundAccount,
    ownerPin,
    ownerControlPin,
    ownerWithdrawals,
    withdrawalReviews,
    giftSupporters,
  ]);

  // Automatic 30-day Blue Tick expiry check (turns off & removes badge if not renewed)
  useEffect(() => {
    const checkBlueTickExpiries = () => {
      const now = Date.now();
      setBlueTickByHandle((prev) => {
        let changed = false;
        const next: Record<string, BlueTickSubscription> = { ...prev };
        Object.entries(prev).forEach(([handle, sub]) => {
          if (sub.isActive && sub.expiresAt) {
            if (now >= sub.expiresAt) {
              next[handle] = {
                ...sub,
                isActive: false,
                reviewStatus: 'expired',
                daysRemaining: 0,
              };
              changed = true;
            } else {
              const computedDays = Math.min(
                30,
                Math.max(1, Math.ceil((sub.expiresAt - now) / DAY_MS))
              );
              if (computedDays !== sub.daysRemaining) {
                next[handle] = { ...sub, daysRemaining: computedDays };
                changed = true;
              }
            }
          }
        });
        return changed ? next : prev;
      });
    };

    checkBlueTickExpiries();
    const timer = window.setInterval(checkBlueTickExpiries, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Rehydrate locally recorded/uploaded video Blobs from IndexedDB across reloads
  useEffect(() => {
    let active = true;
    const rehydrateVideos = async () => {
      const pendingPosts = userPosts.filter((p) => p.hasLocalVideo && !p.videoUrl);
      if (pendingPosts.length === 0) return;

      const resolved = new Map<string, { videoUrl: string; thumbnail?: string }>();
      for (const post of pendingPosts) {
        const blob = await getVideoBlob(post.id);
        if (!blob || !active) continue;
        const url = URL.createObjectURL(blob);
        let thumb = post.thumbnail;
        if (!thumb) {
          thumb = (await extractThumbnailFromVideoUrl(url)) || '';
        }
        resolved.set(post.id, { videoUrl: url, thumbnail: thumb });
      }

      if (!active || resolved.size === 0) return;
      setUserPosts((prev) =>
        prev.map((p) => {
          const patch = resolved.get(p.id);
          if (!patch) return p;
          return {
            ...p,
            videoUrl: patch.videoUrl,
            thumbnail: p.thumbnail || patch.thumbnail || '',
          };
        })
      );
    };

    void rehydrateVideos();
    return () => {
      active = false;
    };
    // Run once on mount to restore persisted IndexedDB video streams
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real Firebase Auth listener -> sync profile into Firestore
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setAuthUser(null);
        setPublicProfilesList([]);
        setPrivateUsersList([]);
        setFirestoreVideos([]);
        setDmThreads([]);
        setActiveDmThreadId(null);
        setDmMessages([]);
        setFollowingUids([]);
        setFollowerUids([]);
        setAuthReady(true);
        return;
      }

      try {
        const { publicProfile, privateUser } = await syncUserProfileToFirestore(fbUser);
        const email = (fbUser.email || privateUser.email || '').trim();
        const phone = (fbUser.phoneNumber || privateUser.phoneNumber || '').trim();
        const rawProviderId = fbUser.providerData[0]?.providerId || '';
        const provider: AuthProvider =
          rawProviderId === 'google.com'
            ? 'google'
            : rawProviderId === 'facebook.com'
            ? 'facebook'
            : rawProviderId === 'phone' || (!email && Boolean(phone))
            ? 'phone'
            : 'email';
        const isOwner =
          email.toLowerCase() === OWNER_EMAIL && fbUser.emailVerified;
        const resolvedName = isOwner
          ? publicProfile.displayName || 'Muhammad Asif'
          : publicProfile.displayName ||
            fbUser.displayName ||
            (email ? email.split('@')[0] : '') ||
            phone ||
            'ZUNO Creator';
        const resolvedHandle = isOwner ? OWNER_EMAIL : email || phone || fbUser.uid;
        setAuthUser({
          uid: fbUser.uid,
          zunoId:
            publicProfile.zunoId ||
            privateUser.zunoId ||
            (isOwner ? '100501' : deriveFallbackZunoId(fbUser.uid)),
          name: resolvedName,
          handle: resolvedHandle,
          email: isOwner ? OWNER_EMAIL : email,
          phoneNumber: phone || undefined,
          provider,
          avatar: publicProfile.photoUrl || fbUser.photoURL || ASSETS.creatorAvatar,
          bio: publicProfile.bio || '',
        });
      } catch (err) {
        console.error('Auth profile sync failed:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  // Automatically open Google Sign-In once at launch if user is not signed in yet
  useEffect(() => {
    if (authReady && !firebaseUser && !hasPromptedInitialAuthRef.current) {
      hasPromptedInitialAuthRef.current = true;
      setAuthInitialMode('login');
      setAuthModalOpen(true);
    }
  }, [authReady, firebaseUser]);

  // Firestore real-time listeners (guarded strictly by authReady && firebaseUser)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const profilesQuery = query(
      collection(db, 'publicProfiles'),
      where('isVisible', '==', true)
    );
    const unsubProfiles = onSnapshot(
      profilesQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as PublicProfileDoc)
          .sort((a, b) => {
            const aMs = a.createdAt instanceof Timestamp ? a.createdAt.toMillis() : 0;
            const bMs = b.createdAt instanceof Timestamp ? b.createdAt.toMillis() : 0;
            return bMs - aMs;
          });
        setPublicProfilesList(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
      }
    );

    const videosQuery = query(
      collection(db, 'videos'),
      where('isPublic', '==', true)
    );
    const unsubVideos = onSnapshot(
      videosQuery,
      (snap) => {
        setFirestoreVideos((prev) => {
          const prevById = new Map(prev.map((item) => [item.id, item]));
          const mapped = snap.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              const id = String(data.id || d.id);
              const existing = prevById.get(id);
              const createdTs = data.createdAt as Timestamp | null | undefined;
              const createdMs = createdTs instanceof Timestamp ? createdTs.toMillis() : Date.now();
              const viewsCount = Math.max(0, Number(data.viewsCount) || 0);
              const likesCount = Math.max(0, Number(data.likesCount) || 0);
              const commentsCount = Math.max(0, Number(data.commentsCount) || 0);
              const creatorUid = String(data.creatorUid || '');
              const creatorName = String(data.creatorName || 'ZUNO Creator');

              const post: VideoPost = {
                id,
                creatorUid,
                creatorName,
                creatorHandle: creatorUid === firebaseUser.uid ? (firebaseUser.email || creatorName) : creatorName,
                creatorAvatar: String(data.creatorAvatar || ASSETS.creatorAvatar),
                title: String(data.title || ''),
                caption: String(data.caption || ''),
                thumbnail: String(data.thumbnail || existing?.thumbnail || ''),
                videoUrl: existing?.videoUrl,
                chunkCount: Number(data.chunkCount) || 0,
                mimeType: data.mimeType ? String(data.mimeType) : 'video/webm',
                mediaType: data.mediaType === 'photo' ? 'photo' : 'video',
                durationSec: Number(data.durationSec) || 1,
                audioLabel: String(data.audioLabel || ''),
                audioTrackId: data.audioTrackId ? String(data.audioTrackId) : undefined,
                filterStyle: data.filterStyle ? String(data.filterStyle) : undefined,
                filterTint: data.filterTint ? String(data.filterTint) : undefined,
                viewsCount,
                viewsLabel: formatCompactViews(viewsCount),
                likesCount,
                commentsCount,
                savesCount: 0,
                category: 'Street',
                comments: existing?.comments || [],
                isFollowingFeed: existing?.isFollowingFeed ?? false,
              };
              return { createdMs, post };
            })
            .sort((a, b) => b.createdMs - a.createdMs)
            .map((entry) => entry.post);
          return mapped;
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'videos');
      }
    );

    const isOwnerLogin =
      (firebaseUser.email || '').trim().toLowerCase() === OWNER_EMAIL &&
      firebaseUser.emailVerified;

    let unsubUsers: () => void;
    if (isOwnerLogin) {
      unsubUsers = onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as PrivateUserDoc);
          setPrivateUsersList(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'users');
        }
      );
    } else {
      unsubUsers = onSnapshot(
        doc(db, 'users', firebaseUser.uid),
        (snap) => {
          if (snap.exists()) {
            setPrivateUsersList([snap.data() as PrivateUserDoc]);
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      );
    }

    const unsubDmThreads = subscribeUserDmThreadsInFirestore(
      firebaseUser.uid,
      setDmThreads
    );
    const unsubFollowing = subscribeFollowingInFirestore(
      firebaseUser.uid,
      setFollowingUids
    );
    const unsubFollowers = subscribeFollowersInFirestore(
      firebaseUser.uid,
      setFollowerUids
    );

    return () => {
      unsubProfiles();
      unsubVideos();
      unsubUsers();
      unsubDmThreads();
      unsubFollowing();
      unsubFollowers();
    };
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !activeDmThreadId) {
      setDmMessages([]);
      return;
    }
    const unsub = subscribeDmMessagesInFirestore(
      activeDmThreadId,
      firebaseUser.uid,
      setDmMessages
    );
    return () => unsub();
  }, [authReady, firebaseUser, activeDmThreadId]);

  const firestoreVideoIdsKey = useMemo(
    () => firestoreVideos.map((v) => v.id).join(','),
    [firestoreVideos]
  );

  // Sync user's liked video IDs from Firestore whenever the video list changes
  useEffect(() => {
    if (!authReady || !firebaseUser || !firestoreVideoIdsKey) return;
    let active = true;
    const ids = firestoreVideoIdsKey.split(',').filter(Boolean);
    void fetchUserLikedVideoIds(firebaseUser.uid, ids).then((likedSet) => {
      if (active) setLikedIds(likedSet);
    });
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser, firestoreVideoIdsKey]);

  // Live-sync comments for whichever shared Firestore video is currently active
  const isActiveFirestoreVideo = useMemo(
    () => firestoreVideos.some((v) => v.id === activeVideoId),
    [firestoreVideos, activeVideoId]
  );

  useEffect(() => {
    if (!authReady || !firebaseUser || !activeVideoId || !isActiveFirestoreVideo) {
      return;
    }
    const unsub = subscribeVideoCommentsInFirestore(activeVideoId, (liveComments) => {
      setFirestoreVideos((prev) =>
        prev.map((v) =>
          v.id === activeVideoId
            ? {
                ...v,
                comments: liveComments,
                commentsCount: Math.max(v.commentsCount || 0, liveComments.length),
              }
            : v
        )
      );
    });
    return () => unsub();
  }, [authReady, firebaseUser, activeVideoId, isActiveFirestoreVideo]);

  useEffect(() => {
    if (privateUsersList.length === 0) return;
    setUserCoinsByHandle((prev) => {
      const next = { ...prev };
      privateUsersList.forEach((u) => {
        const key = u.email || u.displayName || u.uid;
        if (key && typeof u.coins === 'number') {
          next[key] = u.coins;
        }
      });
      return next;
    });
  }, [privateUsersList]);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const OWNER_EMAILS = [OWNER_EMAIL];
  const rawHandle =
    authUser?.email || authUser?.phoneNumber || authUser?.handle || '@guest.zuno';
  const isOwnerEmail = Boolean(
    authUser?.email &&
      OWNER_EMAILS.includes(authUser.email.trim().toLowerCase()) &&
      (!firebaseUser || firebaseUser.emailVerified)
  );
  const currentUserHandle = isOwnerEmail ? OWNER_EMAIL : rawHandle;
  const currentManagedAccount = managedUsers.find(
    (u) =>
      u.handle.toLowerCase() === currentUserHandle.toLowerCase() ||
      u.email.toLowerCase() === currentUserHandle.toLowerCase()
  );
  const currentUserRole: UserRole = isOwnerEmail ? 'owner' : 'creator';
  const isOwnerAccount = isOwnerEmail;
  const isAdminOrOwner = isOwnerAccount;
  const currentUserWarnings = currentManagedAccount?.warnings || [];

  const currentUserRequest = liveRequests.find(
    (r) =>
      r.creatorHandle.toLowerCase() === currentUserHandle.toLowerCase() ||
      (currentUserHandle === OWNER_EMAIL && r.id === 'req-current-user')
  );
  const currentLiveStatus: LiveApprovalStatus =
    currentUserRequest?.status || 'not_requested';
  const pendingAdminCount =
    liveRequests.filter((r) => r.status === 'pending').length +
    blueTickRequests.filter((r) => r.status === 'pending').length +
    safetyReports.filter((r) => r.status === 'pending').length;

  const removedHandles = useMemo(
    () => new Set(removedHandlesList),
    [removedHandlesList]
  );

  const suspendedHandles = useMemo(() => {
    const set = new Set<string>();
    safetyReports.forEach((rep) => {
      if (rep.status === 'suspended') set.add(rep.targetHandle);
    });
    managedUsers.forEach((u) => {
      if (u.status === 'suspended') set.add(u.handle);
    });
    return set;
  }, [safetyReports, managedUsers]);

  const syncedManagedUsers = useMemo(() => {
    if (publicProfilesList.length === 0) return managedUsers;
    const privByUid = new Map(privateUsersList.map((u) => [u.uid, u]));
    const firestoreAccounts: ManagedUserAccount[] = publicProfilesList.map((pub) => {
      const priv = privByUid.get(pub.uid);
      const email = priv?.email || '';
      const isOwner =
        pub.role === 'owner' || email.trim().toLowerCase() === OWNER_EMAIL;
      return {
        id: isOwner ? 'usr-owner' : `usr-${pub.uid}`,
        uid: pub.uid,
        zunoId:
          pub.zunoId ||
          priv?.zunoId ||
          (isOwner ? '100501' : deriveFallbackZunoId(pub.uid)),
        name: pub.displayName || (isOwner ? 'Muhammad Asif' : 'ZUNO Creator'),
        handle: email || pub.displayName || pub.uid,
        email: email || `${pub.uid.slice(0, 8)}@zuno.app`,
        avatar: pub.photoUrl || ASSETS.creatorAvatar,
        bio: pub.bio || 'ZUNO Creator',
        role: isOwner ? 'owner' : 'creator',
        status: 'active',
        followersCount: pub.followersCount || 0,
        accountAgeDays: 1,
        warnings: [],
        joinedAt:
          pub.createdAt instanceof Timestamp
            ? pub.createdAt.toDate().toLocaleDateString()
            : 'Recently',
      };
    });
    return dedupeManagedUsers([...firestoreAccounts, ...managedUsers]);
  }, [publicProfilesList, privateUsersList, managedUsers]);

  const totalRegisteredUsersCount = syncedManagedUsers.length;

  const registeredUsersPreview = useMemo(() => {
    return syncedManagedUsers.map((u) => ({
      uid: u.uid,
      zunoId: u.zunoId || deriveFallbackZunoId(u.uid || u.handle || u.id),
      name: u.name,
      handle: u.email || u.handle,
      avatar: u.avatar,
      role: u.role,
      blueTickActive:
        u.role === 'owner' ||
        Boolean(
          u.uid &&
            publicProfilesList.find((p) => p.uid === u.uid)?.blueTickActive
        ),
    }));
  }, [syncedManagedUsers, publicProfilesList]);

  const allVideos = useMemo(() => {
    const map = new Map<string, VideoPost>();
    // Prefer Firestore shared videos across all users & devices, merging any local blob URLs
    const localById = new Map([...userPosts, ...videos].map((v) => [v.id, v]));
    firestoreVideos.forEach((fv) => {
      const localMatch = localById.get(fv.id);
      const creatorProfile = publicProfilesList.find((p) => p.uid === fv.creatorUid);
      const resolvedCreatorName = creatorProfile?.displayName || fv.creatorName;
      const resolvedCreatorHandle =
        fv.creatorUid === firebaseUser?.uid
          ? firebaseUser?.email || firebaseUser?.phoneNumber || resolvedCreatorName
          : resolvedCreatorName;
      const merged: VideoPost = {
        ...fv,
        creatorName: resolvedCreatorName,
        creatorHandle: resolvedCreatorHandle,
        creatorAvatar: creatorProfile?.photoUrl || fv.creatorAvatar,
        videoUrl: fv.videoUrl || localMatch?.videoUrl,
        thumbnail: fv.thumbnail || localMatch?.thumbnail || '',
        comments:
          fv.comments.length > 0 ? fv.comments : localMatch?.comments || [],
      };
      if (!removedHandles.has(merged.creatorHandle)) {
        map.set(merged.id, merged);
      }
    });
    if (!firebaseUser) {
      [...userPosts, ...videos].forEach((v) => {
        if (!map.has(v.id) && !removedHandles.has(v.creatorHandle)) {
          map.set(v.id, v);
        }
      });
    }
    return Array.from(map.values());
  }, [firestoreVideos, userPosts, videos, removedHandles, publicProfilesList, firebaseUser]);

  useEffect(() => {
    if (!activeVideoId && allVideos.length > 0) {
      setActiveVideoId(allVideos[0].id);
    }
  }, [activeVideoId, allVideos]);

  const profilePosts = useMemo(
    () =>
      allVideos.filter(
        (v) =>
          (firebaseUser?.uid && v.creatorUid === firebaseUser.uid) ||
          v.creatorHandle.toLowerCase() === currentUserHandle.toLowerCase()
      ),
    [allVideos, currentUserHandle, firebaseUser?.uid]
  );

  const currentUserLedger = userLedgers[currentUserHandle] || EMPTY_LEDGER;
  const currentUserWalletPkr = userWalletPkrByHandle[currentUserHandle] ?? 0;
  const currentUserCoins = userCoinsByHandle[currentUserHandle] ?? 0;
  const localBlueTick = blueTickByHandle[currentUserHandle] || DEFAULT_BLUE_TICK;
  const myPublicProfile = firebaseUser
    ? publicProfilesList.find((p) => p.uid === firebaseUser.uid)
    : undefined;
  const myPrivateUser = firebaseUser
    ? privateUsersList.find((u) => u.uid === firebaseUser.uid)
    : undefined;
  const hasFirestoreProfileDoc = Boolean(myPublicProfile || myPrivateUser);
  const firestoreBlueTickActive = Boolean(
    myPublicProfile?.blueTickActive || myPrivateUser?.blueTickActive
  );
  const currentBlueTick: BlueTickSubscription = isOwnerAccount
    ? OWNER_ACTIVE_BLUE_TICK
    : hasFirestoreProfileDoc
    ? firestoreBlueTickActive
      ? {
          ...localBlueTick,
          isActive: true,
          reviewStatus: 'approved',
          monthlyPricePkr: BLUE_TICK_FEE_PKR,
          daysRemaining:
            localBlueTick.daysRemaining > 0 ? localBlueTick.daysRemaining : 30,
          paymentMethod: localBlueTick.paymentMethod || 'ZUNO Verified',
        }
      : {
          ...localBlueTick,
          isActive: false,
          reviewStatus:
            localBlueTick.reviewStatus === 'approved'
              ? 'not_requested'
              : localBlueTick.reviewStatus,
          daysRemaining: 0,
        }
    : localBlueTick;
  const hasActiveBlueTick =
    currentBlueTick.isActive && currentBlueTick.daysRemaining > 0;
  const isBlueTickPending = currentBlueTick.reviewStatus === 'pending';
  const isBlueTickExpiringSoon =
    hasActiveBlueTick && currentBlueTick.daysRemaining <= 3;
  const isBlueTickExpired =
    currentBlueTick.reviewStatus === 'expired' ||
    (!hasActiveBlueTick &&
      !isBlueTickPending &&
      currentBlueTick.reviewStatus !== 'rejected' &&
      Boolean(currentBlueTick.lastRechargedAt));

  const verifiedHandles = useMemo(() => {
    const set = new Set<string>();
    publicProfilesList.forEach((pub) => {
      if (pub.blueTickActive) {
        set.add(pub.displayName);
        if (pub.role === 'owner') set.add(OWNER_EMAIL);
      }
    });
    Object.entries(blueTickByHandle).forEach(([handle, sub]) => {
      if (sub.isActive && sub.daysRemaining > 0) set.add(handle);
      else set.delete(handle);
    });
    if (isOwnerAccount) {
      set.add(OWNER_EMAIL);
    } else if (hasActiveBlueTick) {
      set.add(currentUserHandle);
    } else {
      set.delete(currentUserHandle);
    }
    return set;
  }, [
    blueTickByHandle,
    hasActiveBlueTick,
    currentUserHandle,
    isOwnerAccount,
    publicProfilesList,
  ]);

  const totalViewsCount = useMemo(
    () =>
      profilePosts.reduce(
        (sum, v) => sum + (v.viewsCount ?? parseViewsLabel(v.viewsLabel)),
        0
      ),
    [profilePosts]
  );

  const totalLikesCount = useMemo(
    () => profilePosts.reduce((sum, v) => sum + Math.max(0, v.likesCount), 0),
    [profilePosts]
  );

  const followedUids = useMemo(
    () => new Set(followingUids),
    [followingUids]
  );

  const effectiveMyFollowersCount = firebaseUser
    ? Math.max(followerUids.length, myPublicProfile?.followersCount ?? 0)
    : currentManagedAccount?.followersCount ?? userFollowersCount;

  const followedHandles = useMemo(() => {
    const set = new Set<string>();
    accounts.forEach((a) => {
      if (a.isFollowing) set.add(a.handle);
    });
    followingUids.forEach((uid) => {
      set.add(uid);
      const pub = publicProfilesList.find((p) => p.uid === uid);
      if (pub?.displayName) set.add(pub.displayName);
      const priv = privateUsersList.find((u) => u.uid === uid);
      if (priv?.email) set.add(priv.email);
      const managed = syncedManagedUsers.find((u) => u.uid === uid);
      if (managed?.handle) set.add(managed.handle);
      if (managed?.name) set.add(managed.name);
      allVideos.forEach((v) => {
        if (v.creatorUid === uid) {
          if (v.creatorHandle) set.add(v.creatorHandle);
          if (v.creatorName) set.add(v.creatorName);
        }
      });
    });
    return set;
  }, [
    accounts,
    followingUids,
    publicProfilesList,
    privateUsersList,
    syncedManagedUsers,
    allVideos,
  ]);

  const buildAccountForUid = useCallback(
    (uid: string, isFollowing: boolean): CreatorAccount => {
      const pub = publicProfilesList.find((p) => p.uid === uid);
      const priv = privateUsersList.find((u) => u.uid === uid);
      const managed = syncedManagedUsers.find((u) => u.uid === uid);
      const post = allVideos.find((v) => v.creatorUid === uid);
      const name =
        pub?.displayName ||
        managed?.name ||
        post?.creatorName ||
        'ZUNO Creator';
      const handle =
        priv?.email ||
        managed?.handle ||
        post?.creatorHandle ||
        name;
      const roleLabel =
        pub?.role === 'owner' || managed?.role === 'owner'
          ? 'Owner'
          : 'ZUNO Creator';
      const zunoId =
        pub?.zunoId ||
        priv?.zunoId ||
        managed?.zunoId ||
        (roleLabel === 'Owner' ? '100501' : deriveFallbackZunoId(uid));
      return {
        id: uid,
        uid,
        zunoId,
        name,
        handle,
        role: roleLabel,
        avatar:
          pub?.photoUrl ||
          managed?.avatar ||
          post?.creatorAvatar ||
          ASSETS.creatorAvatar,
        isFollowing,
      };
    },
    [publicProfilesList, privateUsersList, syncedManagedUsers, allVideos]
  );

  const followingAccounts = useMemo<CreatorAccount[]>(() => {
    if (!firebaseUser) {
      return accounts.filter((a) => a.isFollowing);
    }
    return followingUids.map((uid) => buildAccountForUid(uid, true));
  }, [firebaseUser, accounts, followingUids, buildAccountForUid]);

  const followerAccounts = useMemo<CreatorAccount[]>(() => {
    if (!firebaseUser) {
      return accounts;
    }
    return followerUids.map((uid) =>
      buildAccountForUid(uid, followedUids.has(uid))
    );
  }, [firebaseUser, accounts, followerUids, followedUids, buildAccountForUid]);

  const handleOpenAuth = (mode: 'login' | 'register') => {
    pushBrowserStep();
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  };

  const handleToggleLike = (id: string) => {
    if (!firebaseUser) {
      handleOpenAuth('login');
      return;
    }
    const currentlyLiked = likedIds.has(id);
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(id);
      else next.add(id);
      return next;
    });
    setFirestoreVideos((prev) =>
      prev.map((v) =>
        v.id === id
          ? { ...v, likesCount: Math.max(0, v.likesCount + (currentlyLiked ? -1 : 1)) }
          : v
      )
    );
    void toggleLikeInFirestore(id, firebaseUser.uid).catch((err) => {
      console.error('Like update failed:', err);
    });
  };

  const handleToggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleFollow = (handle: string, explicitTargetUid?: string) => {
    if (!firebaseUser) {
      handleOpenAuth('login');
      return;
    }

    const key = handle.trim().toLowerCase();
    const resolvedTargetUid =
      explicitTargetUid ||
      publicProfilesList.find(
        (p) =>
          p.uid === handle ||
          p.zunoId === handle ||
          (key && p.displayName.toLowerCase() === key)
      )?.uid ||
      syncedManagedUsers.find(
        (u) =>
          u.uid === handle ||
          (key &&
            (u.handle.toLowerCase() === key ||
              u.email.toLowerCase() === key ||
              u.name.toLowerCase() === key))
      )?.uid ||
      allVideos.find(
        (v) =>
          Boolean(v.creatorUid) &&
          key &&
          (v.creatorHandle.toLowerCase() === key ||
            v.creatorName.toLowerCase() === key)
      )?.creatorUid;

    if (resolvedTargetUid) {
      if (resolvedTargetUid === firebaseUser.uid) {
        return;
      }
      const wasFollowing = followedUids.has(resolvedTargetUid);
      setFollowingUids((prev) =>
        wasFollowing
          ? prev.filter((id) => id !== resolvedTargetUid)
          : [resolvedTargetUid, ...prev.filter((id) => id !== resolvedTargetUid)]
      );
      setPublicProfilesList((prev) =>
        prev.map((p) =>
          p.uid === resolvedTargetUid
            ? {
                ...p,
                followersCount: Math.max(
                  0,
                  (p.followersCount || 0) + (wasFollowing ? -1 : 1)
                ),
              }
            : p
        )
      );

      void toggleFollowInFirestore(firebaseUser.uid, resolvedTargetUid).catch(
        (err) => {
          console.error('Follow update failed:', err);
          setFollowingUids((prev) =>
            wasFollowing
              ? [resolvedTargetUid, ...prev.filter((id) => id !== resolvedTargetUid)]
              : prev.filter((id) => id !== resolvedTargetUid)
          );
          setPublicProfilesList((prev) =>
            prev.map((p) =>
              p.uid === resolvedTargetUid
                ? {
                    ...p,
                    followersCount: Math.max(
                      0,
                      (p.followersCount || 0) + (wasFollowing ? 1 : -1)
                    ),
                  }
                : p
            )
          );
        }
      );
      return;
    }

    setAccounts((prev) => {
      const exists = prev.some((a) => a.handle === handle);
      if (exists) {
        return prev.map((a) =>
          a.handle === handle ? { ...a, isFollowing: !a.isFollowing } : a
        );
      }
      return [
        ...prev,
        {
          id: `acc-${Date.now()}`,
          name: handle.replace('@', ''),
          handle,
          role: 'ZUNO Creator',
          avatar: ASSETS.creatorAvatar,
          isFollowing: true,
        },
      ];
    });
  };

  const handleLoadComments = useCallback(
    async (videoId: string) => {
      if (!firebaseUser) return;
      try {
        const loaded = await fetchVideoCommentsFromFirestore(videoId);
        setFirestoreVideos((prev) =>
          prev.map((v) =>
            v.id === videoId
              ? {
                  ...v,
                  comments: loaded,
                  commentsCount: Math.max(v.commentsCount || 0, loaded.length),
                }
              : v
          )
        );
      } catch (err) {
        console.error('Comments load failed:', err);
      }
    },
    [firebaseUser]
  );

  const handleAddComment = (videoId: string, text: string) => {
    if (!firebaseUser) {
      handleOpenAuth('login');
      return;
    }
    const cleanName =
      authUser?.name ||
      currentManagedAccount?.name ||
      firebaseUser.displayName ||
      'ZUNO User';
    void addCommentInFirestore(videoId, firebaseUser.uid, cleanName, text)
      .then((newComment) => {
        setFirestoreVideos((prev) =>
          prev.map((v) => {
            if (v.id !== videoId) return v;
            const alreadyPresent = v.comments.some((c) => c.id === newComment.id);
            const nextComments = alreadyPresent
              ? v.comments
              : [newComment, ...v.comments];
            return {
              ...v,
              commentsCount: Math.max(
                (v.commentsCount ?? v.comments.length) + (alreadyPresent ? 0 : 1),
                nextComments.length
              ),
              comments: nextComments,
            };
          })
        );
      })
      .catch((err) => {
        console.error('Add comment failed:', err);
      });
  };

  const handleTrackVideoView = useCallback(
    (videoId: string) => {
      if (!firebaseUser) return;
      const target = allVideos.find((v) => v.id === videoId);
      if (!target || target.creatorUid === firebaseUser.uid) return;

      void recordUniqueViewInFirestore(
        videoId,
        firebaseUser.uid,
        target.creatorUid
      ).then((counted) => {
        if (!counted) return;
        setUserLedgers((prev) => {
          const existing = prev[currentUserHandle] || EMPTY_LEDGER;
          return {
            ...prev,
            [currentUserHandle]: {
              ...existing,
              videosWatchedCount: existing.videosWatchedCount + 1,
            },
          };
        });
      });
    },
    [firebaseUser, allVideos, currentUserHandle]
  );

  const handleHydrateVideo = useCallback(async (video: VideoPost) => {
    if (
      video.videoUrl ||
      video.mediaType !== 'video' ||
      (video.chunkCount ?? 0) <= 0 ||
      hydratingVideoIdsRef.current.has(video.id)
    ) {
      return;
    }
    hydratingVideoIdsRef.current.add(video.id);
    try {
      const blob = await fetchVideoBlobFromFirestore(
        video.id,
        video.chunkCount || 0,
        video.mimeType || 'video/webm'
      );
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const thumb = video.thumbnail || (await extractThumbnailFromVideoUrl(url)) || '';
      setFirestoreVideos((prev) =>
        prev.map((v) =>
          v.id === video.id
            ? { ...v, videoUrl: url, thumbnail: v.thumbnail || thumb }
            : v
        )
      );
      setUserPosts((prev) =>
        prev.map((v) =>
          v.id === video.id
            ? { ...v, videoUrl: url, thumbnail: v.thumbnail || thumb }
            : v
        )
      );
    } catch (err) {
      console.error('Hydrate video failed:', err);
    } finally {
      hydratingVideoIdsRef.current.delete(video.id);
    }
  }, []);

  // Pre-hydrate top shared Firestore videos immediately so feed opens & scrolls fast
  useEffect(() => {
    if (!authReady || !firebaseUser || firestoreVideos.length === 0) return;
    firestoreVideos.slice(0, 3).forEach((v) => {
      if (v.mediaType === 'video' && !v.videoUrl && (v.chunkCount ?? 0) > 0) {
        void handleHydrateVideo(v);
      }
    });
  }, [authReady, firebaseUser, firestoreVideoIdsKey, firestoreVideos, handleHydrateVideo]);

  const handlePublishPost = async (newPost: VideoPost, videoBlob?: Blob | null) => {
    if (!firebaseUser) {
      handleOpenAuth('login');
      throw new Error('Please sign in first.');
    }
    const stampedPost: VideoPost = {
      ...newPost,
      creatorUid: firebaseUser.uid,
      creatorName:
        authUser?.name ||
        currentManagedAccount?.name ||
        firebaseUser.displayName ||
        'ZUNO Creator',
      creatorHandle: currentUserHandle,
      creatorAvatar:
        authUser?.avatar || currentManagedAccount?.avatar || ASSETS.creatorAvatar,
      viewsCount: 0,
      viewsLabel: '0',
      likesCount: 0,
      commentsCount: 0,
    };

    try {
      const meta = await publishVideoToFirestore(
        stampedPost,
        videoBlob || null,
        firebaseUser.uid
      );
      const syncedPost: VideoPost = {
        ...stampedPost,
        chunkCount: meta.chunkCount,
        mimeType: meta.mimeType,
        thumbnail: stampedPost.thumbnail || meta.thumbnail,
      };
      setUserPosts((prev) => [syncedPost, ...prev]);
      setFirestoreVideos((prev) => [syncedPost, ...prev]);
      setActiveVideoId(syncedPost.id);
    } catch (err) {
      console.error('Publish to Firestore failed:', err);
      throw err;
    }
  };

  const handleDeletePost = (postId: string) => {
    const target = allVideos.find((v) => v.id === postId);
    setUserPosts((prev) => prev.filter((p) => p.id !== postId));
    setVideos((prev) => prev.filter((p) => p.id !== postId));
    setFirestoreVideos((prev) => prev.filter((p) => p.id !== postId));
    setLikedIds((prev) => {
      const next = new Set(prev);
      next.delete(postId);
      return next;
    });
    setSavedIds((prev) => {
      const next = new Set(prev);
      next.delete(postId);
      return next;
    });
    void deleteVideoBlob(postId);
    if (firebaseUser && (!target?.creatorUid || target.creatorUid === firebaseUser.uid)) {
      void deleteVideoInFirestore(postId, target?.chunkCount || 0).catch((err) => {
        console.error('Delete video failed:', err);
      });
    }
  };

  const appendUserTransaction = (
    handle: string,
    tx: WalletTransactionRecord
  ) => {
    setUserTransactionsByHandle((prev) => ({
      ...prev,
      [handle]: [tx, ...(prev[handle] || [])].slice(0, 30),
    }));
  };

  const handleTopUpWalletPkr = (
    amountPkr: number,
    method: string,
    tid?: string
  ) => {
    setUserWalletPkrByHandle((prev) => ({
      ...prev,
      [currentUserHandle]:
        Math.round(((prev[currentUserHandle] ?? 0) + amountPkr) * 100) / 100,
    }));
    appendUserTransaction(currentUserHandle, {
      id: `utx-dep-${Date.now()}`,
      type: 'deposit',
      title: 'Wallet Deposit',
      method: tid ? `${method} · TID ${tid}` : method,
      amountPkr,
      status: 'Completed',
      date: 'Just now',
    });
  };

  const handleBuyCoins = (
    coins: number,
    method: string,
    externalAccountRef?: string
  ): { ok: boolean; error?: string } => {
    const pricePkr = Math.round(coins * PKR_PER_COIN * 100) / 100; // Rs. 1,000 = 800 Coins
    if (pricePkr <= 0 || coins <= 0) {
      return { ok: false, error: 'Invalid coin amount.' };
    }

    const isDirectMobileTransfer =
      method === 'Easypaisa' || method === 'JazzCash';

    if (!isDirectMobileTransfer && currentUserWalletPkr < pricePkr) {
      return {
        ok: false,
        error: `Insufficient account balance (Need Rs. ${pricePkr.toLocaleString()}). Transfer money via Easypaisa first.`,
      };
    }

    const buyerName =
      authUser?.name || currentManagedAccount?.name || 'ZUNO User';
    const methodLabel = externalAccountRef
      ? `${method} (${externalAccountRef})`
      : method;

    // 1. If paying from ZUNO Account wallet, deduct PKR from buyer's app wallet.
    // If paying directly via Easypaisa/JazzCash, log the incoming transfer into the app first.
    if (!isDirectMobileTransfer) {
      setUserWalletPkrByHandle((prev) => ({
        ...prev,
        [currentUserHandle]:
          Math.round(
            Math.max(0, (prev[currentUserHandle] ?? 0) - pricePkr) * 100
          ) / 100,
      }));
    } else {
      appendUserTransaction(currentUserHandle, {
        id: `utx-xfer-${Date.now()}`,
        type: 'deposit',
        title: `Transfer via ${method}`,
        method: methodLabel,
        amountPkr: pricePkr,
        status: 'Completed',
        date: 'Just now',
      });
    }

    // 2. Immediately transfer PKR into Owner's App Wallet
    setAdminRevenuePkr((prev) => Math.round((prev + pricePkr) * 100) / 100);
    setAdminRevenueTxs((prev) => [
      {
        id: `tx-coins-${Date.now()}`,
        fromHandle: currentUserHandle,
        fromName: buyerName,
        amountPkr: pricePkr,
        method: methodLabel,
        purpose: `Coin Purchase (${coins.toLocaleString()} Coins @ Rs. 1,000/800)`,
        createdAt: 'Just now',
      },
      ...prev,
    ]);

    // 3. Automatically credit Coins to buyer's Coin balance
    setUserCoinsByHandle((prev) => ({
      ...prev,
      [currentUserHandle]: (prev[currentUserHandle] ?? 0) + coins,
    }));

    // 4. Record Coin Purchase in buyer's Recent Transactions
    appendUserTransaction(currentUserHandle, {
      id: `utx-coin-${Date.now() + 1}`,
      type: 'withdrawal',
      title: `Bought ${coins.toLocaleString()} Coins`,
      method: `${methodLabel} · Rs. 1,000 = 800 Coins`,
      amountPkr: pricePkr,
      status: 'Completed',
      date: 'Just now',
    });

    return { ok: true };
  };

  const handleApplyOrRenewBlueTick = (method: string, note: string): boolean => {
    if (currentUserWalletPkr < BLUE_TICK_FEE_PKR) {
      return false;
    }

    const userName = authUser?.name || currentManagedAccount?.name || 'Muhammad Asif';
    const userAvatar =
      authUser?.avatar || currentManagedAccount?.avatar || ASSETS.creatorAvatar;
    const isActiveRenewal =
      currentBlueTick.isActive &&
      currentBlueTick.reviewStatus === 'approved' &&
      currentBlueTick.daysRemaining > 0;

    // 1. Deduct Rs. 1,000 from user's wallet
    setUserWalletPkrByHandle((prev) => ({
      ...prev,
      [currentUserHandle]: Math.max(
        0,
        (prev[currentUserHandle] ?? 0) - BLUE_TICK_FEE_PKR
      ),
    }));

    // 2. Credit Rs. 1,000 into App / Admin Revenue Wallet
    setAdminRevenuePkr((prev) => prev + BLUE_TICK_FEE_PKR);
    setAdminRevenueTxs((prev) => [
      {
        id: `tx-${Date.now()}`,
        fromHandle: currentUserHandle,
        fromName: userName,
        amountPkr: BLUE_TICK_FEE_PKR,
        method,
        purpose: isActiveRenewal
          ? 'Blue Tick 30-Day Renewal'
          : 'Blue Tick ID Review Application',
        createdAt: 'Just now',
      },
      ...prev,
    ]);

    if (isActiveRenewal) {
      setBlueTickByHandle((prev) => ({
        ...prev,
        [currentUserHandle]: {
          isActive: true,
          reviewStatus: 'approved',
          monthlyPricePkr: BLUE_TICK_FEE_PKR,
          daysRemaining: 30,
          expiresAt: Date.now() + 30 * DAY_MS,
          lastRechargedAt: 'Today',
          paymentMethod: method,
          adminNote: 'Renewed for 30 days.',
        },
      }));
      setBlueTickAlertDismissed(false);
      return true;
    }

    // 3. Automatically activate Blue Tick immediately upon Rs. 1,000 payment (no wait)
    const reqEntry: BlueTickRequestItem = {
      id: `bt-${currentUserHandle}-${Date.now()}`,
      creatorName: userName,
      creatorHandle: currentUserHandle,
      avatar: userAvatar,
      followersCount: effectiveMyFollowersCount,
      accountAgeDays: currentManagedAccount?.accountAgeDays ?? userAccountAgeDays,
      amountPaidPkr: BLUE_TICK_FEE_PKR,
      paymentMethod: method,
      note,
      submittedAt: 'Just now',
      status: 'approved',
      adminFeedback: 'Activated automatically upon Rs. 1,000 payment.',
    };

    setBlueTickRequests((prev) => [
      reqEntry,
      ...prev.filter((r) => !(r.creatorHandle === currentUserHandle && r.status === 'pending')),
    ]);

    setBlueTickByHandle((prev) => ({
      ...prev,
      [currentUserHandle]: {
        isActive: true,
        reviewStatus: 'approved',
        monthlyPricePkr: BLUE_TICK_FEE_PKR,
        daysRemaining: 30,
        expiresAt: Date.now() + 30 * DAY_MS,
        lastRechargedAt: 'Today',
        paymentMethod: method,
        adminNote: 'Blue Tick activated automatically after Rs. 1,000 deposit.',
      },
    }));

    if (firebaseUser) {
      void activateOwnBlueTickInFirestore(
        firebaseUser.uid,
        BLUE_TICK_FEE_PKR,
        method
      ).catch((err) => {
        console.error('Blue Tick Firestore activation failed:', err);
      });
    }

    setBlueTickAlertDismissed(false);
    return true;
  };

  const handleApproveBlueTick = (id: string, feedback?: string) => {
    const target = blueTickRequests.find((r) => r.id === id);
    if (!target) return;
    setBlueTickRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'approved',
              adminFeedback: feedback || 'ID verified and Blue Tick approved.',
            }
          : r
      )
    );
    setBlueTickByHandle((prev) => ({
      ...prev,
      [target.creatorHandle]: {
        isActive: true,
        reviewStatus: 'approved',
        monthlyPricePkr: BLUE_TICK_FEE_PKR,
        daysRemaining: 30,
        expiresAt: Date.now() + 30 * DAY_MS,
        lastRechargedAt: 'Today',
        paymentMethod: target.paymentMethod,
        adminNote: feedback || 'ID verified and Blue Tick approved by Admin.',
      },
    }));
    setBlueTickAlertDismissed(false);
  };

  const handleRejectBlueTick = (id: string, feedback?: string) => {
    const target = blueTickRequests.find((r) => r.id === id);
    if (!target || target.status === 'rejected') return;

    setBlueTickRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'rejected',
              adminFeedback:
                feedback || 'Declined by Admin — Rs. 1,000 refunded to wallet.',
            }
          : r
      )
    );
    setUserWalletPkrByHandle((prev) => ({
      ...prev,
      [target.creatorHandle]:
        (prev[target.creatorHandle] ?? 0) + target.amountPaidPkr,
    }));
    appendUserTransaction(target.creatorHandle, {
      id: `utx-ref-${Date.now()}`,
      type: 'deposit',
      title: 'Blue Tick Refund',
      method: target.paymentMethod,
      amountPkr: target.amountPaidPkr,
      status: 'Completed',
      date: 'Just now',
    });
    setAdminRevenuePkr((prev) => Math.max(0, prev - target.amountPaidPkr));
    setAdminRevenueTxs((prev) => [
      {
        id: `tx-refund-${Date.now()}`,
        fromHandle: target.creatorHandle,
        fromName: target.creatorName,
        amountPkr: -target.amountPaidPkr,
        method: target.paymentMethod,
        purpose: 'Blue Tick Declined (Refunded to User)',
        createdAt: 'Just now',
      },
      ...prev,
    ]);
    setBlueTickByHandle((prev) => ({
      ...prev,
      [target.creatorHandle]: {
        isActive: false,
        reviewStatus: 'rejected',
        monthlyPricePkr: BLUE_TICK_FEE_PKR,
        daysRemaining: 0,
        lastRechargedAt: undefined,
        paymentMethod: target.paymentMethod,
        adminNote:
          feedback || 'ID verification declined — Rs. 1,000 refunded to your wallet.',
      },
    }));
  };

  const handleRevokeBlueTick = (id: string) => {
    const target = blueTickRequests.find((r) => r.id === id);
    if (!target) return;
    setBlueTickRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: 'rejected', adminFeedback: 'Blue Tick removed by Admin.' }
          : r
      )
    );
    setBlueTickByHandle((prev) => ({
      ...prev,
      [target.creatorHandle]: {
        ...(prev[target.creatorHandle] || DEFAULT_BLUE_TICK),
        isActive: false,
        reviewStatus: 'expired',
        daysRemaining: 0,
        expiresAt: Date.now() - 1000,
        adminNote: 'Blue Tick removed by Admin.',
      },
    }));
  };

  const handleSimulateBlueTickState = (
    mode: 'active' | 'expiring_3d' | 'expired'
  ) => {
    setBlueTickAlertDismissed(false);
    setBlueTickByHandle((prev) => {
      const existing = prev[currentUserHandle] || DEFAULT_BLUE_TICK;
      if (mode === 'active') {
        return {
          ...prev,
          [currentUserHandle]: {
            ...existing,
            isActive: true,
            reviewStatus: 'approved',
            monthlyPricePkr: BLUE_TICK_FEE_PKR,
            daysRemaining: 30,
            expiresAt: Date.now() + 30 * DAY_MS,
            lastRechargedAt: existing.lastRechargedAt || 'Today',
          },
        };
      }
      if (mode === 'expiring_3d') {
        return {
          ...prev,
          [currentUserHandle]: {
            ...existing,
            isActive: true,
            reviewStatus: 'approved',
            monthlyPricePkr: BLUE_TICK_FEE_PKR,
            daysRemaining: 3,
            expiresAt: Date.now() + 3 * DAY_MS,
            lastRechargedAt: existing.lastRechargedAt || '27 days ago',
          },
        };
      }
      return {
        ...prev,
        [currentUserHandle]: {
          ...existing,
          isActive: false,
          reviewStatus: 'expired',
          monthlyPricePkr: BLUE_TICK_FEE_PKR,
          daysRemaining: 0,
          expiresAt: Date.now() - 1000,
          lastRechargedAt: existing.lastRechargedAt || '30 days ago',
        },
      };
    });
  };

  const pushBrowserStep = useCallback(() => {
    try {
      window.history.pushState({ zunoNav: true, ts: Date.now() }, '');
    } catch {
      // Ignore history restrictions in sandboxed frames
    }
  }, []);

  const navigateToTab = useCallback(
    (nextTab: ZunoTab, options?: { resetHomeScroll?: boolean }) => {
      if (nextTab === activeTab && !viewingCreator) {
        if (nextTab === 'inbox' && activeDmThreadId) {
          setActiveDmThreadId(null);
        }
        return;
      }
      navHistoryRef.current = [
        ...navHistoryRef.current.slice(-29),
        {
          tab: activeTab,
          activeVideoId,
          activeDmThreadId,
          homeFeedMode,
          viewingCreator,
        },
      ];
      if (options?.resetHomeScroll) {
        scrollPositionsRef.current.home = 0;
      }
      pushBrowserStep();
      setViewingCreator(null);
      setActiveTab(nextTab);
    },
    [
      activeTab,
      activeVideoId,
      activeDmThreadId,
      homeFeedMode,
      viewingCreator,
      pushBrowserStep,
    ]
  );

  const handleOpenCreatorProfile = useCallback(
    (target: CreatorProfileTarget) => {
      const targetHandleLower = (target.handle || '').trim().toLowerCase();
      const targetNameLower = (target.name || '').trim().toLowerCase();
      const isSelf =
        Boolean(firebaseUser?.uid && target.uid && target.uid === firebaseUser.uid) ||
        Boolean(authUser?.zunoId && target.zunoId && target.zunoId === authUser.zunoId) ||
        Boolean(
          targetHandleLower &&
            currentUserHandle &&
            targetHandleLower === currentUserHandle.toLowerCase()
        );

      if (isSelf) {
        setProfileSettingsOpen(false);
        setProfilePeopleModal(null);
        setViewingCreator(null);
        navigateToTab('profile');
        return;
      }

      if (
        viewingCreator &&
        ((target.uid && viewingCreator.uid === target.uid) ||
          (target.zunoId && viewingCreator.zunoId === target.zunoId) ||
          (targetNameLower &&
            viewingCreator.name.toLowerCase() === targetNameLower &&
            viewingCreator.handle.toLowerCase() === targetHandleLower))
      ) {
        return;
      }

      navHistoryRef.current = [
        ...navHistoryRef.current.slice(-29),
        {
          tab: activeTab,
          activeVideoId,
          activeDmThreadId,
          homeFeedMode,
          viewingCreator,
          profileSettingsOpen,
          profilePeopleModal,
        },
      ];
      pushBrowserStep();
      setProfileSettingsOpen(false);
      setProfilePeopleModal(null);
      setViewingCreator(target);
    },
    [
      firebaseUser?.uid,
      authUser?.zunoId,
      currentUserHandle,
      viewingCreator,
      activeTab,
      activeVideoId,
      activeDmThreadId,
      homeFeedMode,
      profileSettingsOpen,
      profilePeopleModal,
      pushBrowserStep,
      navigateToTab,
    ]
  );

  const handleMessageCreatorFromProfile = useCallback(
    (target: { uid?: string; name: string; handle: string }) => {
      const threadId =
        firebaseUser?.uid && target.uid
          ? buildDmThreadId(firebaseUser.uid, target.uid)
          : target.uid
          ? `dm_${target.uid}`
          : null;

      navHistoryRef.current = [
        ...navHistoryRef.current.slice(-29),
        {
          tab: activeTab,
          activeVideoId,
          activeDmThreadId,
          homeFeedMode,
          viewingCreator,
        },
      ];
      pushBrowserStep();
      setViewingCreator(null);
      if (threadId) {
        setActiveDmThreadId(threadId);
      } else {
        setActiveDmThreadId(null);
        setInboxSearchQuery(target.name);
      }
      setInboxSection('messages');
      setActiveTab('inbox');
    },
    [
      firebaseUser?.uid,
      activeTab,
      activeVideoId,
      activeDmThreadId,
      homeFeedMode,
      viewingCreator,
      pushBrowserStep,
    ]
  );

  const handleGoBack = useCallback(() => {
    // 1. Unwind topmost modal first
    if (authModalOpen) {
      setAuthModalOpen(false);
      return;
    }
    if (installModalOpen) {
      setInstallModalOpen(false);
      return;
    }
    if (ownerPinGateOpen) {
      setOwnerPinGateOpen(false);
      return;
    }
    if (adminModalOpen) {
      setAdminModalOpen(false);
      setOwnerControlUnlocked(false);
      return;
    }
    if (buyCoinsModalOpen) {
      setBuyCoinsModalOpen(false);
      return;
    }
    if (walletModalOpen) {
      setWalletModalOpen(false);
      return;
    }
    if (blueTickModalOpen) {
      setBlueTickModalOpen(false);
      return;
    }
    if (dashboardModalOpen) {
      setDashboardModalOpen(false);
      return;
    }
    if (privacyModalOpen) {
      setPrivacyModalOpen(false);
      return;
    }

    // 2. Unwind screen-level sheets & overlays one step at a time (only when not on another creator's profile)
    if (!viewingCreator) {
      if (activeTab === 'home') {
        if (homeCommentsOpen) {
          setHomeCommentsOpen(false);
          return;
        }
        if (homeGiftOpen) {
          setHomeGiftOpen(false);
          return;
        }
      }
      if (activeTab === 'inbox' && activeDmThreadId) {
        setActiveDmThreadId(null);
        return;
      }
      if (activeTab === 'profile') {
        if (profileEditOpen) {
          setProfileEditOpen(false);
          return;
        }
        if (profileLiveGateOpen) {
          setProfileLiveGateOpen(false);
          return;
        }
        if (profilePeopleModal) {
          setProfilePeopleModal(null);
          return;
        }
        if (profileSettingsOpen) {
          setProfileSettingsOpen(false);
          return;
        }
        if (profileMenuDrawerOpen) {
          setProfileMenuDrawerOpen(false);
          return;
        }
      }
    }

    // 3. Pop exactly one previous screen from actual navigation history
    if (activeTab === 'create' && !viewingCreator) {
      setDuetSource(null);
    }
    const prev = navHistoryRef.current.pop();
    if (prev) {
      setActiveVideoId(prev.activeVideoId);
      setActiveDmThreadId(prev.activeDmThreadId);
      setHomeFeedMode(prev.homeFeedMode);
      setViewingCreator(prev.viewingCreator ?? null);
      if (prev.profileSettingsOpen !== undefined) {
        setProfileSettingsOpen(prev.profileSettingsOpen);
      }
      if (prev.profilePeopleModal !== undefined) {
        setProfilePeopleModal(prev.profilePeopleModal);
      }
      setActiveTab(prev.tab);
      return;
    }

    // 4. Fallback when there is no previous screen
    if (viewingCreator) {
      setViewingCreator(null);
      return;
    }
    if (activeTab === 'live') {
      setActiveTab('profile');
    } else if (activeTab !== 'home') {
      setActiveTab('home');
    }
  }, [
    authModalOpen,
    installModalOpen,
    ownerPinGateOpen,
    adminModalOpen,
    buyCoinsModalOpen,
    walletModalOpen,
    blueTickModalOpen,
    dashboardModalOpen,
    privacyModalOpen,
    viewingCreator,
    activeTab,
    homeCommentsOpen,
    homeGiftOpen,
    activeDmThreadId,
    profileEditOpen,
    profileLiveGateOpen,
    profilePeopleModal,
    profileSettingsOpen,
    profileMenuDrawerOpen,
  ]);

  const handleGoBackRef = useRef(handleGoBack);
  handleGoBackRef.current = handleGoBack;

  useEffect(() => {
    const onPopState = () => {
      handleGoBackRef.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleWatchVideo = (id: string) => {
    setActiveVideoId(id);
    navigateToTab('home', { resetHomeScroll: true });
  };

  const handleDownloadClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setInstallModalOpen(true);
  };

  const handleChangeSimulatedStats = (followers: number, ageDays: number) => {
    setUserFollowersCount(followers);
    setUserAccountAgeDays(ageDays);
    setLiveRequests((prev) =>
      prev.map((r) =>
        r.id === 'req-current-user'
          ? {
              ...r,
              followersCount: followers,
              accountAgeDays: ageDays,
              status:
                followers < 1000 || ageDays < 30 ? 'not_requested' : r.status,
            }
          : r
      )
    );
  };

  const handleSubmitLiveRequest = (note: string) => {
    const newEntry: LiveRequestItem = {
      id: 'req-current-user',
      creatorName: authUser?.name || 'Muhammad Asif',
      creatorHandle: currentUserHandle,
      avatar: authUser?.avatar || ASSETS.creatorAvatar,
      followersCount: effectiveMyFollowersCount,
      accountAgeDays: userAccountAgeDays,
      postsCount: userPosts.length,
      note,
      submittedAt: 'Just now',
      status: 'pending',
    };
    setLiveRequests((prev) => {
      const exists = prev.some((r) => r.id === 'req-current-user');
      if (exists) {
        return prev.map((r) => (r.id === 'req-current-user' ? newEntry : r));
      }
      return [newEntry, ...prev];
    });
  };

  const handleAdminApprove = (id: string, feedback?: string) => {
    setLiveRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: 'approved', adminFeedback: feedback || 'Approved by Admin' }
          : r
      )
    );
  };

  const handleAdminReject = (id: string, feedback?: string) => {
    setLiveRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: 'rejected', adminFeedback: feedback }
          : r
      )
    );
    if (id === 'req-current-user' && activeTab === 'live') {
      setActiveTab('profile');
    }
  };

  const handleAdminRevoke = (id: string) => {
    setLiveRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: 'not_requested', adminFeedback: 'Live disabled by Admin.' }
          : r
      )
    );
    if (id === 'req-current-user' && activeTab === 'live') {
      setActiveTab('profile');
    }
  };

  const handleSubmitReport = (payload: {
    targetType: 'video' | 'user' | 'message';
    targetLabel: string;
    targetHandle: string;
    reason: string;
  }) => {
    const newReport: SafetyReportItem = {
      id: `rep-${Date.now()}`,
      ...payload,
      reportedBy: currentUserHandle,
      createdAt: 'Just now',
      status: 'pending',
    };
    setSafetyReports((prev) => [newReport, ...prev]);
  };

  const handleResolveReport = (
    id: string,
    status: 'warned' | 'suspended' | 'dismissed',
    adminNote?: string
  ) => {
    const targetReport = safetyReports.find((r) => r.id === id);
    setSafetyReports((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status, adminNote } : r))
    );
    if (targetReport) {
      if (status === 'warned') {
        const msg =
          adminNote || `Complaint warning: ${targetReport.reason}`;
        setManagedUsers((prev) =>
          prev.map((u) =>
            u.handle === targetReport.targetHandle
              ? { ...u, warnings: [...u.warnings, msg] }
              : u
          )
        );
      } else if (status === 'suspended') {
        setManagedUsers((prev) =>
          prev.map((u) =>
            u.handle === targetReport.targetHandle && u.role !== 'owner'
              ? { ...u, status: 'suspended' }
              : u
          )
        );
      }
    }
  };

  const handleToggleUserAdminRole = (_userId: string) => {
    // Only Owner exists; no admin role assignment
  };

  const handleWarnUser = (userId: string, warningText: string) => {
    setManagedUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, warnings: [...u.warnings, warningText] }
          : u
      )
    );
  };

  const handleToggleSuspendUser = (userId: string) => {
    setManagedUsers((prev) =>
      prev.map((u) => {
        if (u.id !== userId || u.role === 'owner') return u;
        return {
          ...u,
          status: u.status === 'suspended' ? 'active' : 'suspended',
        };
      })
    );
  };

  const handleRemoveUser = (userId: string) => {
    const target = managedUsers.find((u) => u.id === userId);
    if (!target || target.role === 'owner') return;
    setManagedUsers((prev) => prev.filter((u) => u.id !== userId));
    setRemovedHandlesList((prev) =>
      prev.includes(target.handle) ? prev : [...prev, target.handle]
    );
    setVideos((prev) =>
      prev.filter((v) => v.creatorHandle !== target.handle)
    );
    setUserPosts((prev) =>
      prev.filter((v) => v.creatorHandle !== target.handle)
    );
    setLiveRequests((prev) =>
      prev.filter((r) => r.creatorHandle !== target.handle)
    );
    if (authUser?.handle === target.handle) {
      setAuthUser(null);
    }
  };

  const handleAddUserAccount = (
    name: string,
    handle: string,
    _makeAdmin: boolean
  ) => {
    const normalizedHandle = handle.includes('@') ? handle.trim() : `@${handle.trim()}`;
    if (isOwnerAccountRecord({ handle: normalizedHandle, email: normalizedHandle })) {
      return;
    }
    const derivedEmail =
      normalizedHandle.includes('@') && !normalizedHandle.startsWith('@')
        ? normalizedHandle
        : `${normalizedHandle.replace('@', '')}@zuno.app`;

    setRemovedHandlesList((prev) =>
      prev.filter((h) => h !== normalizedHandle)
    );
    setManagedUsers((prev) => {
      const exists = prev.some(
        (u) =>
          u.handle.toLowerCase() === normalizedHandle.toLowerCase() ||
          u.email.toLowerCase() === derivedEmail.toLowerCase()
      );
      if (exists) {
        return dedupeManagedUsers(
          prev.map((u) =>
            (u.handle.toLowerCase() === normalizedHandle.toLowerCase() ||
              u.email.toLowerCase() === derivedEmail.toLowerCase()) &&
            u.role !== 'owner'
              ? {
                  ...u,
                  name,
                  role: 'creator',
                }
              : u
          )
        );
      }
      const created: ManagedUserAccount = {
        id: `usr-${Date.now()}`,
        zunoId: String(
          Math.max(100501, ...prev.map((u) => Number(u.zunoId) || 100501)) + 1
        ),
        name,
        handle: normalizedHandle,
        email: derivedEmail,
        avatar: ASSETS.creatorAvatar,
        bio: 'New ZUNO creator ID.',
        role: 'creator',
        status: 'active',
        followersCount: 0,
        accountAgeDays: 1,
        warnings: [],
        joinedAt: 'Just now',
      };
      return dedupeManagedUsers([prev[0], created, ...prev.slice(1)]);
    });
  };

  const handleAuthenticateUser = (user: AuthUser) => {
    const emailLower = user.email.trim().toLowerCase();
    const phoneTrimmed = (user.phoneNumber || '').trim();
    const primaryHandle = user.email.trim() || phoneTrimmed || user.handle.trim();
    const isOwnerLogin = emailLower !== '' && emailLower === OWNER_EMAIL;
    const matchedExisting = managedUsers.find(
      (u) =>
        (emailLower !== '' && u.email.toLowerCase() === emailLower) ||
        (primaryHandle !== '' && u.handle.toLowerCase() === primaryHandle.toLowerCase())
    );
    const nextSequentialZunoId = String(
      Math.max(100501, ...managedUsers.map((u) => Number(u.zunoId) || 100501)) + 1
    );
    const resolvedZunoId =
      user.zunoId ||
      matchedExisting?.zunoId ||
      (isOwnerLogin ? '100501' : nextSequentialZunoId);
    const resolvedUser: AuthUser = isOwnerLogin
      ? {
          ...user,
          zunoId: resolvedZunoId,
          name: 'Muhammad Asif',
          handle: OWNER_EMAIL,
          email: OWNER_EMAIL,
          avatar: matchedExisting?.avatar || user.avatar || ASSETS.creatorAvatar,
        }
      : matchedExisting
      ? {
          ...user,
          zunoId: resolvedZunoId,
          name: matchedExisting.name,
          handle: matchedExisting.email || matchedExisting.handle || primaryHandle,
          email: matchedExisting.email || user.email,
          avatar: matchedExisting.avatar || user.avatar,
        }
      : {
          ...user,
          zunoId: resolvedZunoId,
          handle: primaryHandle,
        };

    setAuthUser(resolvedUser);
    setOwnerControlUnlocked(false);
    setAdminModalOpen(false);
    setOwnerPinGateOpen(false);
    if (isOwnerLogin) {
      setBlueTickByHandle((prev) => ({
        ...prev,
        [OWNER_EMAIL]: OWNER_ACTIVE_BLUE_TICK,
      }));
    }
    setRemovedHandlesList((prev) =>
      prev.filter((h) => h !== resolvedUser.handle)
    );
    setManagedUsers((prev) => {
      const exists = prev.some(
        (u) =>
          u.handle.toLowerCase() === resolvedUser.handle.toLowerCase() ||
          u.email.toLowerCase() === resolvedUser.email.toLowerCase() ||
          (isOwnerLogin && isOwnerAccountRecord(u))
      );
      if (exists) {
        return dedupeManagedUsers(
          prev.map((u) => {
            if (
              u.handle.toLowerCase() === resolvedUser.handle.toLowerCase() ||
              u.email.toLowerCase() === resolvedUser.email.toLowerCase() ||
              (isOwnerLogin && isOwnerAccountRecord(u))
            ) {
              return {
                ...u,
                id: isOwnerLogin ? 'usr-owner' : u.id,
                zunoId: u.zunoId || resolvedZunoId,
                name: resolvedUser.name,
                handle: resolvedUser.handle,
                email: resolvedUser.email,
                role: isOwnerLogin ? 'owner' : 'creator',
              };
            }
            return u;
          })
        );
      }
      const newAccount: ManagedUserAccount = {
        id: isOwnerLogin ? 'usr-owner' : `usr-${Date.now()}`,
        zunoId: resolvedZunoId,
        name: resolvedUser.name,
        handle: resolvedUser.handle,
        email: resolvedUser.email,
        avatar: resolvedUser.avatar,
        bio: 'Creative filmmaker & community creator on ZUNO.',
        role: isOwnerLogin ? 'owner' : 'creator',
        status: 'active',
        followersCount: 0,
        accountAgeDays: 1,
        warnings: [],
        joinedAt: 'Just now',
      };
      return dedupeManagedUsers([...prev, newAccount]);
    });
  };

  const handleSendGift = (
    recipientHandle: string,
    giftName: string,
    unitCoins: number,
    comboCount: number
  ): boolean => {
    const totalCost = unitCoins * comboCount;
    if (totalCost <= 0 || (!isOwnerAccount && currentUserCoins < totalCost)) {
      return false;
    }

    // Exact 70 paisa (Rs. 0.70) per coin payout: automatically deducted from Owner's App Wallet -> Recipient PKR Wallet
    const creatorShare = Math.round(totalCost * 70) / 100;

    // 1. Deduct Coins from sender's Coin balance (Owner has unlimited coins)
    if (!isOwnerAccount) {
      setUserCoinsByHandle((prev) => ({
        ...prev,
        [currentUserHandle]: Math.max(0, (prev[currentUserHandle] ?? 0) - totalCost),
      }));
    }

    // 2. Credit Rs. 0.70 (70 paisa) per coin to recipient's PKR Wallet
    setUserWalletPkrByHandle((prev) => ({
      ...prev,
      [recipientHandle]:
        Math.round(((prev[recipientHandle] ?? 0) + creatorShare) * 100) / 100,
    }));

    setWalletState((prev) => ({
      ...prev,
      coinsBalance: prev.coinsBalance + totalCost,
      estimatedUsd: Number((prev.estimatedUsd + totalCost * 0.0036).toFixed(2)),
      giftsReceivedCount: prev.giftsReceivedCount + comboCount,
    }));

    if (creatorShare > 0) {
      appendUserTransaction(recipientHandle, {
        id: `utx-gift-${Date.now()}`,
        type: 'deposit',
        title: `Gift Received (${comboCount}x ${giftName})`,
        method: `From ${currentUserHandle} (Rs. 0.70/coin)`,
        amountPkr: creatorShare,
        status: 'Completed',
        date: 'Just now',
      });

      // 3. Automatically deduct Rs. 0.70/coin from Owner's App Wallet into recipient's account
      const recipientName =
        managedUsers.find((u) => u.handle === recipientHandle)?.name ||
        recipientHandle;
      setAdminRevenuePkr((prev) =>
        Math.round(Math.max(0, prev - creatorShare) * 100) / 100
      );
      setAdminRevenueTxs((prev) => [
        {
          id: `tx-gift-payout-${Date.now()}`,
          fromHandle: recipientHandle,
          fromName: recipientName,
          amountPkr: -creatorShare,
          method: 'Auto Gift Payout (70p/coin)',
          purpose: `${totalCost.toLocaleString()} Coins (${comboCount}x ${giftName}) from ${currentUserHandle}`,
          createdAt: 'Just now',
        },
        ...prev,
      ]);
    }

    // 4. Update Top Supporters Leaderboard
    const senderDisplayName =
      authUser?.name || currentManagedAccount?.name || 'ZUNO Supporter';
    setGiftSupporters((prev) => {
      const existing = prev.find((s) => s.handle === currentUserHandle);
      const updated = existing
        ? prev.map((s) =>
            s.handle === currentUserHandle
              ? {
                  ...s,
                  totalCoins: s.totalCoins + totalCost,
                  giftsCount: s.giftsCount + comboCount,
                }
              : s
          )
        : [
            ...prev,
            {
              handle: currentUserHandle,
              name: senderDisplayName,
              totalCoins: totalCost,
              giftsCount: comboCount,
            },
          ];
      return [...updated].sort((a, b) => b.totalCoins - a.totalCoins);
    });
    return true;
  };

  const handleBindUserPayoutAccount = (
    provider: PayoutProvider,
    accountTitle: string,
    accountNumber: string
  ) => {
    setBoundAccountByHandle((prev) => ({
      ...prev,
      [currentUserHandle]: {
        provider,
        accountTitle,
        accountNumber,
        boundAt: 'Today',
      },
    }));
  };

  const handleRemoveUserPayoutAccount = () => {
    setBoundAccountByHandle((prev) => ({
      ...prev,
      [currentUserHandle]: null,
    }));
  };

  const handleSetUserPin = (
    newPin: string,
    currentPin?: string
  ): { ok: boolean; error?: string } => {
    const existingPin = userPinByHandle[currentUserHandle];
    if (existingPin && currentPin !== existingPin) {
      return { ok: false, error: 'Current 4-digit PIN is incorrect.' };
    }
    if (!/^\d{4}$/.test(newPin)) {
      return { ok: false, error: 'PIN must be exactly 4 digits.' };
    }
    setUserPinByHandle((prev) => ({
      ...prev,
      [currentUserHandle]: newPin,
    }));
    return { ok: true };
  };

  const handleWithdrawUserPkr = (
    amountPkr: number,
    pin: string
  ): { ok: boolean; error?: string } => {
    const bound = boundAccountByHandle[currentUserHandle];
    const savedPin = userPinByHandle[currentUserHandle];
    if (!bound) {
      return { ok: false, error: 'Bind an Easypaisa or JazzCash account first.' };
    }
    if (!savedPin || pin !== savedPin) {
      return { ok: false, error: 'Incorrect 4-digit PIN — withdrawal blocked.' };
    }
    if (amountPkr < 500 || amountPkr > currentUserWalletPkr) {
      return {
        ok: false,
        error: 'Invalid withdrawal amount (min Rs. 500 up to available balance).',
      };
    }

    const needsOwnerReview = amountPkr >= 5000;
    const txId = `utx-wd-${Date.now()}`;

    setUserWalletPkrByHandle((prev) => ({
      ...prev,
      [currentUserHandle]:
        Math.round(Math.max(0, (prev[currentUserHandle] ?? 0) - amountPkr) * 100) /
        100,
    }));
    const record: PkrWithdrawalRecord = {
      id: `wd-${Date.now()}`,
      provider: bound.provider,
      accountNumber: bound.accountNumber,
      amountPkr,
      status: needsOwnerReview ? 'Processing' : 'Completed',
      date: 'Just now',
    };
    setUserWithdrawalsByHandle((prev) => ({
      ...prev,
      [currentUserHandle]: [record, ...(prev[currentUserHandle] || [])],
    }));
    appendUserTransaction(currentUserHandle, {
      id: txId,
      type: 'withdrawal',
      title: needsOwnerReview
        ? `Payout Review (${bound.provider})`
        : `Payout to ${bound.provider}`,
      method: bound.accountNumber,
      amountPkr,
      status: needsOwnerReview ? 'Processing' : 'Completed',
      date: 'Just now',
    });

    if (needsOwnerReview) {
      setWithdrawalReviews((prev) => [
        {
          id: `wr-${Date.now()}`,
          userHandle: currentUserHandle,
          userName: authUser?.name || currentManagedAccount?.name || 'ZUNO User',
          provider: bound.provider,
          accountNumber: bound.accountNumber,
          amountPkr,
          status: 'pending',
          submittedAt: 'Just now',
          txId,
        },
        ...prev,
      ]);
    }
    return { ok: true };
  };

  const handleApproveUserWithdrawal = (id: string) => {
    if (!isOwnerAccount) return;
    const target = withdrawalReviews.find((w) => w.id === id);
    if (!target || target.status !== 'pending') return;

    setWithdrawalReviews((prev) =>
      prev.map((w) => (w.id === id ? { ...w, status: 'approved' } : w))
    );
    setUserTransactionsByHandle((prev) => ({
      ...prev,
      [target.userHandle]: (prev[target.userHandle] || []).map((t) =>
        t.id === target.txId
          ? { ...t, status: 'Completed', title: `Payout to ${target.provider}` }
          : t
      ),
    }));
  };

  const handleRejectUserWithdrawal = (id: string) => {
    if (!isOwnerAccount) return;
    const target = withdrawalReviews.find((w) => w.id === id);
    if (!target || target.status !== 'pending') return;

    setWithdrawalReviews((prev) =>
      prev.map((w) => (w.id === id ? { ...w, status: 'rejected' } : w))
    );
    setUserWalletPkrByHandle((prev) => ({
      ...prev,
      [target.userHandle]:
        Math.round(((prev[target.userHandle] ?? 0) + target.amountPkr) * 100) /
        100,
    }));
    setUserTransactionsByHandle((prev) => ({
      ...prev,
      [target.userHandle]: [
        {
          id: `utx-wdref-${Date.now()}`,
          type: 'deposit',
          title: 'Payout Declined (Refunded)',
          method: target.provider,
          amountPkr: target.amountPkr,
          status: 'Completed',
          date: 'Just now',
        },
        ...(prev[target.userHandle] || []).map((t) =>
          t.id === target.txId ? { ...t, status: 'Failed' as const } : t
        ),
      ],
    }));
  };

  const handleBindOwnerAccount = (
    provider: PayoutProvider,
    accountTitle: string,
    accountNumber: string
  ) => {
    if (currentUserRole !== 'owner') return;
    setOwnerBoundAccount({
      provider,
      accountTitle,
      accountNumber,
      boundAt: 'Today',
    });
  };

  const handleRemoveOwnerAccount = () => {
    if (currentUserRole !== 'owner') return;
    setOwnerBoundAccount(null);
  };

  const handleSetOwnerPin = (
    newPin: string,
    currentPin?: string
  ): { ok: boolean; error?: string } => {
    if (currentUserRole !== 'owner') {
      return { ok: false, error: 'Only Primary Owner can change Owner Code.' };
    }
    if (ownerPin && currentPin !== ownerPin) {
      return { ok: false, error: 'Old Owner 4-digit code is incorrect.' };
    }
    if (!/^\d{4}$/.test(newPin)) {
      return { ok: false, error: 'Code must be exactly 4 digits.' };
    }
    setOwnerPin(newPin);
    setOwnerControlPin(newPin);
    return { ok: true };
  };

  const handleRequestOpenOwnerControl = (
    targetTab: 'users' | 'bluetick' | 'treasury' | 'reports' | 'live' = 'users'
  ) => {
    if (!isOwnerAccount) return;
    pushBrowserStep();
    setAdminInitialTab(targetTab);
    if (ownerControlUnlocked) {
      setAdminModalOpen(true);
      return;
    }
    setOwnerPinGateOpen(true);
  };

  const handleClearVideoCache = useCallback(async () => {
    const protectedLocalOnlyIds = new Set(
      allVideos
        .filter((v) => v.hasLocalVideo && (v.chunkCount ?? 0) === 0)
        .map((v) => v.id)
    );
    return clearCachedVideoBlobs(protectedLocalOnlyIds);
  }, [allVideos]);

  const handleSaveNewOwnerControlCode = (code: string) => {
    if (!isOwnerAccount || !/^\d{4}$/.test(code)) return;
    setOwnerControlPin(code);
    if (!ownerPin) {
      setOwnerPin(code);
    }
    setOwnerControlUnlocked(true);
    setOwnerPinGateOpen(false);
    setAdminModalOpen(true);
  };

  const handleVerifyOwnerControlCode = (code: string): boolean => {
    if (!isOwnerAccount || !ownerControlPin) return false;
    if (code === ownerControlPin) {
      setOwnerControlUnlocked(true);
      setOwnerPinGateOpen(false);
      setAdminModalOpen(true);
      return true;
    }
    return false;
  };

  const handleSignOutUser = () => {
    void signOutFirebase();
    setAuthUser(null);
    setOwnerControlUnlocked(false);
    setAdminModalOpen(false);
    setOwnerPinGateOpen(false);
  };

  const handleUpdateProfileName = (
    newName: string,
    newBio?: string,
    newAvatar?: string
  ) => {
    const cleanName = newName.trim();
    if (!cleanName) return;
    setAuthUser((prev) =>
      prev
        ? {
            ...prev,
            name: cleanName,
            bio: newBio ?? prev.bio,
            avatar: newAvatar ?? prev.avatar,
          }
        : prev
    );
    setManagedUsers((prev) =>
      prev.map((u) =>
        u.handle.toLowerCase() === currentUserHandle.toLowerCase() ||
        u.email.toLowerCase() === currentUserHandle.toLowerCase()
          ? {
              ...u,
              name: cleanName,
              bio: newBio ?? u.bio,
              avatar: newAvatar ?? u.avatar,
            }
          : u
      )
    );
    setUserPosts((prev) =>
      prev.map((p) =>
        p.creatorHandle.toLowerCase() === currentUserHandle.toLowerCase()
          ? {
              ...p,
              creatorName: cleanName,
              creatorAvatar: newAvatar ?? p.creatorAvatar,
            }
          : p
      )
    );
    if (firebaseUser) {
      void updatePublicProfileInFirestore(firebaseUser.uid, {
        displayName: cleanName,
        bio: newBio,
        photoUrl: newAvatar,
      }).catch((err) => {
        console.error('Profile update failed:', err);
      });
    }
  };

  const handleWithdrawOwnerTreasury = (
    amountPkr: number,
    pin: string
  ): { ok: boolean; error?: string } => {
    if (currentUserRole !== 'owner') {
      return {
        ok: false,
        error: 'Unauthorized: Only the Primary Owner can withdraw App Wallet funds.',
      };
    }
    if (!ownerBoundAccount) {
      return {
        ok: false,
        error: 'Save Owner Easypaisa or JazzCash account first.',
      };
    }
    if (pin !== ownerPin) {
      return { ok: false, error: 'Incorrect Owner 4-digit PIN.' };
    }
    if (Number.isNaN(amountPkr) || amountPkr < 100 || amountPkr > adminRevenuePkr) {
      return {
        ok: false,
        error: 'Enter an amount between Rs. 100 and App Wallet balance.',
      };
    }

    setAdminRevenuePkr(
      (prev) => Math.round(Math.max(0, prev - amountPkr) * 100) / 100
    );
    setAdminRevenueTxs((prev) => [
      {
        id: `tx-owner-wd-${Date.now()}`,
        fromHandle: currentUserHandle,
        fromName: 'Owner Withdrawal',
        amountPkr: -amountPkr,
        method: ownerBoundAccount.provider,
        purpose: `Withdrawn to ${ownerBoundAccount.accountNumber}`,
        createdAt: 'Just now',
      },
      ...prev,
    ]);
    setOwnerWithdrawals((prev) => [
      {
        id: `owd-${Date.now()}`,
        provider: ownerBoundAccount.provider,
        accountNumber: ownerBoundAccount.accountNumber,
        amountPkr,
        status: 'Completed',
        date: 'Just now',
      },
      ...prev,
    ]);
    return { ok: true };
  };

  const handleOwnerSendCoins = (
    targetHandle: string,
    coinsAmount: number
  ): { ok: boolean; error?: string } => {
    if (!isOwnerAccount) {
      return { ok: false, error: 'Unauthorized action.' };
    }
    const cleanCoins = Math.floor(coinsAmount);
    if (!targetHandle || !Number.isFinite(cleanCoins) || cleanCoins <= 0) {
      return { ok: false, error: 'Enter a valid coin amount (> 0).' };
    }
    const nextTotal = (userCoinsByHandle[targetHandle] ?? 0) + cleanCoins;
    setUserCoinsByHandle((prev) => ({
      ...prev,
      [targetHandle]: nextTotal,
    }));
    const targetUser = syncedManagedUsers.find(
      (u) =>
        u.handle.toLowerCase() === targetHandle.toLowerCase() ||
        u.email.toLowerCase() === targetHandle.toLowerCase()
    );
    if (targetUser?.uid) {
      void grantCoinsInFirestore(targetUser.uid, nextTotal).catch((err) => {
        console.error('Grant coins failed:', err);
      });
    }
    return { ok: true };
  };

  const handleSetUserBlueTick = (user: ManagedUserAccount, active: boolean) => {
    if (!isOwnerAccount || !user.uid) return;
    setBlueTickByHandle((prev) => ({
      ...prev,
      [user.handle]: active
        ? {
            isActive: true,
            reviewStatus: 'approved',
            monthlyPricePkr: BLUE_TICK_FEE_PKR,
            daysRemaining: 30,
            expiresAt: Date.now() + 30 * DAY_MS,
            lastRechargedAt: 'Today',
            paymentMethod: 'Owner Granted',
            adminNote: 'Blue Tick activated by Owner.',
          }
        : {
            isActive: false,
            reviewStatus: 'not_requested',
            monthlyPricePkr: BLUE_TICK_FEE_PKR,
            daysRemaining: 0,
            adminNote: 'Blue Tick removed by Owner.',
          },
    }));
    void setBlueTickInFirestore(user.uid, active).catch((err) => {
      console.error('Blue tick update failed:', err);
    });
  };

  const handleSendDmMessage = async (params: {
    recipientUid: string;
    recipientName: string;
    threadId: string;
    threadExists: boolean;
    text: string;
    imageData?: string;
  }) => {
    if (!firebaseUser) {
      handleOpenAuth('login');
      return;
    }
    if (!hasActiveBlueTick) {
      throw new Error('PERMISSION_DENIED: Blue Tick required before messaging.');
    }
    const senderName =
      authUser?.name || currentManagedAccount?.name || 'Muhammad Asif';
    await sendDirectMessageInFirestore({
      threadId: params.threadId,
      participantUids: [firebaseUser.uid, params.recipientUid],
      threadExists: params.threadExists,
      senderUid: firebaseUser.uid,
      senderName,
      text: params.text,
      imageData: params.imageData,
    });
  };

  const renderScreen = (inFrame: boolean) => {
    if (viewingCreator) {
      const targetNameLower = viewingCreator.name.trim().toLowerCase();
      const targetHandleLower = viewingCreator.handle.trim().toLowerCase();
      const matchedProfile = publicProfilesList.find(
        (p) =>
          (viewingCreator.uid && p.uid === viewingCreator.uid) ||
          (viewingCreator.zunoId && p.zunoId === viewingCreator.zunoId) ||
          (targetNameLower && p.displayName.toLowerCase() === targetNameLower)
      );
      const matchedManaged = syncedManagedUsers.find(
        (u) =>
          (viewingCreator.uid && u.uid === viewingCreator.uid) ||
          (matchedProfile && u.uid === matchedProfile.uid) ||
          (viewingCreator.zunoId && u.zunoId === viewingCreator.zunoId) ||
          (targetHandleLower && u.handle.toLowerCase() === targetHandleLower) ||
          (targetHandleLower && u.email.toLowerCase() === targetHandleLower) ||
          (targetNameLower && u.name.toLowerCase() === targetNameLower)
      );
      const targetUid =
        matchedProfile?.uid || matchedManaged?.uid || viewingCreator.uid;
      const creatorPosts = allVideos.filter((v) => {
        if (targetUid && v.creatorUid) return v.creatorUid === targetUid;
        const vh = v.creatorHandle.toLowerCase();
        const vn = v.creatorName.toLowerCase();
        return (
          (targetHandleLower && vh === targetHandleLower) ||
          (matchedManaged?.handle && vh === matchedManaged.handle.toLowerCase()) ||
          (targetNameLower && vn === targetNameLower)
        );
      });
      const resolvedName =
        matchedProfile?.displayName ||
        matchedManaged?.name ||
        creatorPosts[0]?.creatorName ||
        viewingCreator.name ||
        'ZUNO Creator';
      const resolvedHandle =
        matchedManaged?.handle ||
        viewingCreator.handle ||
        creatorPosts[0]?.creatorHandle ||
        resolvedName;
      const resolvedRole: UserRole =
        matchedProfile?.role || matchedManaged?.role || 'creator';
      const resolvedZunoId =
        matchedProfile?.zunoId ||
        matchedManaged?.zunoId ||
        viewingCreator.zunoId ||
        (resolvedRole === 'owner'
          ? '100501'
          : deriveFallbackZunoId(targetUid || resolvedHandle || resolvedName));
      const resolvedAvatar =
        matchedProfile?.photoUrl ||
        matchedManaged?.avatar ||
        viewingCreator.avatar ||
        creatorPosts[0]?.creatorAvatar ||
        ASSETS.creatorAvatar;
      const resolvedBio = matchedProfile?.bio || matchedManaged?.bio || '';
      const resolvedFollowers =
        targetUid && targetUid === firebaseUser?.uid
          ? Math.max(followerUids.length, matchedProfile?.followersCount ?? 0)
          : matchedProfile?.followersCount ?? matchedManaged?.followersCount ?? 0;
      const resolvedBlueTick = Boolean(
        matchedProfile?.blueTickActive ||
          resolvedRole === 'owner' ||
          verifiedHandles.has(resolvedHandle) ||
          verifiedHandles.has(resolvedName)
      );
      const followKey = creatorPosts[0]?.creatorHandle || resolvedHandle;
      const isFollowingCreator = Boolean(
        (targetUid && followedUids.has(targetUid)) ||
          followedHandles.has(followKey) ||
          followedHandles.has(resolvedHandle) ||
          followedHandles.has(resolvedName)
      );

      return (
        <CreatorProfileScreen
          uid={targetUid}
          zunoId={resolvedZunoId}
          name={resolvedName}
          handle={resolvedHandle}
          avatar={resolvedAvatar}
          bio={resolvedBio}
          role={resolvedRole}
          blueTickActive={resolvedBlueTick}
          followersCount={resolvedFollowers}
          creatorPosts={creatorPosts}
          isFollowing={isFollowingCreator}
          onBack={handleGoBack}
          onToggleFollow={() => handleToggleFollow(followKey, targetUid)}
          onOpenPost={handleWatchVideo}
          onMessageCreator={() =>
            handleMessageCreatorFromProfile({
              uid: targetUid,
              name: resolvedName,
              handle: resolvedHandle,
            })
          }
          isPhoneFrame={inFrame}
        />
      );
    }

    switch (activeTab) {
      case 'home':
        return (
          <HomeScreen
            videos={allVideos}
            activeVideoId={activeVideoId}
            onSelectVideo={setActiveVideoId}
            likedIds={likedIds}
            savedIds={savedIds}
            followedHandles={followedHandles}
            followedUids={followedUids}
            currentUserUid={firebaseUser?.uid}
            verifiedHandles={verifiedHandles}
            defaultAutoCaptions={privacySettings.autoCaptionsDefault}
            onToggleLike={handleToggleLike}
            onToggleSave={handleToggleSave}
            onToggleFollow={handleToggleFollow}
            onAddComment={handleAddComment}
            onStartDuet={(video) => {
              setDuetSource({
                title: video.title,
                handle: video.creatorHandle,
                thumbnail: video.thumbnail,
              });
              navigateToTab('create');
            }}
            onOpenCreatorProfile={handleOpenCreatorProfile}
            userCoins={currentUserCoins}
            isUnlimitedCoins={isOwnerAccount}
            userWalletPkr={currentUserWalletPkr}
            onTopUpWalletPkr={handleTopUpWalletPkr}
            onBuyCoins={handleBuyCoins}
            onOpenBuyCoins={() => {
              pushBrowserStep();
              setBuyCoinsModalOpen(true);
            }}
            onSendGift={handleSendGift}
            onTrackView={handleTrackVideoView}
            onHydrateVideo={handleHydrateVideo}
            onLoadComments={handleLoadComments}
            onOpenExplore={() => navigateToTab('explore')}
            onGoToCreate={() => navigateToTab('create')}
            feedMode={homeFeedMode}
            onFeedModeChange={setHomeFeedMode}
            commentsOpen={homeCommentsOpen}
            onCommentsOpenChange={(open) => {
              if (open && !homeCommentsOpen) pushBrowserStep();
              setHomeCommentsOpen(open);
            }}
            giftOpen={homeGiftOpen}
            onGiftOpenChange={(open) => {
              if (open && !homeGiftOpen) pushBrowserStep();
              setHomeGiftOpen(open);
            }}
            savedScrollTop={scrollPositionsRef.current.home}
            onSaveScrollTop={(top) => {
              scrollPositionsRef.current.home = top;
            }}
            isPhoneFrame={inFrame}
          />
        );
      case 'explore':
        return (
          <ExploreScreen
            videos={allVideos}
            creators={registeredUsersPreview}
            onWatchVideo={handleWatchVideo}
            onOpenCreatorProfile={handleOpenCreatorProfile}
            isPhoneFrame={inFrame}
            savedScrollTop={scrollPositionsRef.current.explore}
            onSaveScrollTop={(top) => {
              scrollPositionsRef.current.explore = top;
            }}
            query={exploreQuery}
            onQueryChange={setExploreQuery}
            selectedCategory={exploreCategory}
            onCategoryChange={setExploreCategory}
            selectedHashtagId={exploreHashtagId}
            onHashtagIdChange={setExploreHashtagId}
          />
        );
      case 'create':
        return (
          <CreateScreen
            onPublishPost={handlePublishPost}
            onGoToProfile={() => navigateToTab('profile')}
            onClose={handleGoBack}
            duetSource={duetSource}
            onClearDuet={() => setDuetSource(null)}
            defaultAutoCaptions={privacySettings.autoCaptionsDefault}
            currentUserHandle={currentUserHandle}
            currentUserName={authUser?.name || currentManagedAccount?.name || 'Muhammad Asif'}
            isPhoneFrame={inFrame}
          />
        );
      case 'inbox':
        return (
          <InboxScreen
            liveStatus={currentLiveStatus}
            currentUserUid={firebaseUser?.uid}
            currentUserName={authUser?.name || 'Muhammad Asif'}
            currentUserHandle={currentUserHandle}
            whoCanMessage={privacySettings.whoCanMessage}
            followedHandles={followedHandles}
            suspendedHandles={suspendedHandles}
            removedHandles={removedHandles}
            blueTick={currentBlueTick}
            hasActiveBlueTick={hasActiveBlueTick}
            registeredUsers={registeredUsersPreview}
            dmThreads={dmThreads}
            activeDmThreadId={activeDmThreadId}
            dmMessages={dmMessages}
            onSelectDmThread={(threadId) => {
              if (threadId && !activeDmThreadId) pushBrowserStep();
              setActiveDmThreadId(threadId);
            }}
            onSendDmMessage={handleSendDmMessage}
            onOpenBlueTick={() => {
              pushBrowserStep();
              setBlueTickModalOpen(true);
            }}
            onOpenPrivacy={() => {
              pushBrowserStep();
              setPrivacyModalOpen(true);
            }}
            onReportContent={handleSubmitReport}
            onOpenLive={() => {
              if (currentLiveStatus === 'approved') {
                navigateToTab('live');
              } else {
                navigateToTab('profile');
              }
            }}
            onOpenProfile={() => navigateToTab('profile')}
            savedScrollTop={scrollPositionsRef.current.inbox}
            onSaveScrollTop={(top) => {
              scrollPositionsRef.current.inbox = top;
            }}
            section={inboxSection}
            onSectionChange={setInboxSection}
            searchQuery={inboxSearchQuery}
            onSearchQueryChange={setInboxSearchQuery}
            onOpenCreatorProfile={handleOpenCreatorProfile}
          />
        );
      case 'live':
        if (currentLiveStatus !== 'approved') {
          return (
            <ProfileScreen
              userPosts={profilePosts}
              allVideos={allVideos}
              likedIds={likedIds}
              savedIds={savedIds}
              accounts={accounts}
              followerAccounts={followerAccounts}
              followingAccounts={followingAccounts}
              authUser={authUser}
              userFollowersCount={effectiveMyFollowersCount}
              userAccountAgeDays={
                currentManagedAccount?.accountAgeDays ?? userAccountAgeDays
              }
              currentUserRole={currentUserRole}
              currentUserWarnings={currentUserWarnings}
              liveStatus={currentLiveStatus}
              liveAdminFeedback={currentUserRequest?.adminFeedback}
              walletCoinsBalance={currentUserCoins}
              walletPkrBalance={currentUserWalletPkr}
              boundAccount={boundAccountByHandle[currentUserHandle] || null}
              officialDepositAccount={ownerBoundAccount}
              hasWalletPin={Boolean(userPinByHandle[currentUserHandle])}
              isPrivateAccount={privacySettings.isPrivateAccount}
              privacySettings={privacySettings}
              totalViewsCount={totalViewsCount}
              totalLikesCount={totalLikesCount}
              videosWatchedCount={currentUserLedger.videosWatchedCount}
              blueTick={currentBlueTick}
              totalRegisteredUsersCount={totalRegisteredUsersCount}
              registeredUsersPreview={registeredUsersPreview}
              onOpenBlueTick={() => {
                pushBrowserStep();
                setBlueTickModalOpen(true);
              }}
              onOpenDashboard={() => {
                pushBrowserStep();
                setDashboardModalOpen(true);
              }}
              onChangeSimulatedStats={handleChangeSimulatedStats}
              onSubmitLiveRequest={handleSubmitLiveRequest}
              onOpenLiveStudio={() => navigateToTab('live')}
              onOpenAdminPanel={() => handleRequestOpenOwnerControl('users')}
              onOpenOwnerWalletSettings={() =>
                handleRequestOpenOwnerControl('treasury')
              }
              onOpenWallet={() => {
                pushBrowserStep();
                setWalletModalOpen(true);
              }}
              onOpenBuyCoins={() => {
                pushBrowserStep();
                setBuyCoinsModalOpen(true);
              }}
              onOpenPrivacy={() => {
                pushBrowserStep();
                setPrivacyModalOpen(true);
              }}
              onUpdatePrivacySettings={setPrivacySettings}
              onClearVideoCache={handleClearVideoCache}
              onSubmitReport={handleSubmitReport}
              onOpenInstallApp={handleDownloadClick}
              onOpenAuth={handleOpenAuth}
              onSignOut={handleSignOutUser}
              onToggleAccountFollow={handleToggleFollow}
              onOpenPost={handleWatchVideo}
              onDeletePost={handleDeletePost}
              onUpdateProfileName={handleUpdateProfileName}
              onGoToCreate={() => navigateToTab('create')}
              isPhoneFrame={inFrame}
              savedScrollTop={scrollPositionsRef.current.profile}
              onSaveScrollTop={(top) => {
                scrollPositionsRef.current.profile = top;
              }}
              activeTab={profileActiveTab}
              onActiveTabChange={setProfileActiveTab}
              settingsOpen={profileSettingsOpen}
              onSettingsOpenChange={(open) => {
                if (open && !profileSettingsOpen) pushBrowserStep();
                setProfileSettingsOpen(open);
              }}
              menuDrawerOpen={profileMenuDrawerOpen}
              onMenuDrawerOpenChange={(open) => {
                if (open && !profileMenuDrawerOpen) pushBrowserStep();
                setProfileMenuDrawerOpen(open);
              }}
              editOpen={profileEditOpen}
              onEditOpenChange={(open) => {
                if (open && !profileEditOpen) pushBrowserStep();
                setProfileEditOpen(open);
              }}
              liveGateOpen={profileLiveGateOpen}
              onLiveGateOpenChange={(open) => {
                if (open && !profileLiveGateOpen) pushBrowserStep();
                setProfileLiveGateOpen(open);
              }}
              peopleModal={profilePeopleModal}
              onPeopleModalChange={(modal) => {
                if (modal && !profilePeopleModal) pushBrowserStep();
                setProfilePeopleModal(modal);
              }}
              onOpenCreatorProfile={handleOpenCreatorProfile}
            />
          );
        }
        return (
          <LiveScreen
            isPhoneFrame={inFrame}
            currentUserHandle={currentUserHandle}
            userCoins={currentUserCoins}
            isUnlimitedCoins={isOwnerAccount}
            userWalletPkr={currentUserWalletPkr}
            giftSupporters={giftSupporters}
            onTopUpWalletPkr={handleTopUpWalletPkr}
            onBuyCoins={handleBuyCoins}
            onOpenBuyCoins={() => {
              pushBrowserStep();
              setBuyCoinsModalOpen(true);
            }}
            onSendGift={handleSendGift}
            onBack={handleGoBack}
          />
        );
      case 'profile':
        return (
          <ProfileScreen
            userPosts={profilePosts}
            allVideos={allVideos}
            likedIds={likedIds}
            savedIds={savedIds}
            accounts={accounts}
            followerAccounts={followerAccounts}
            followingAccounts={followingAccounts}
            authUser={authUser}
            userFollowersCount={effectiveMyFollowersCount}
            userAccountAgeDays={
              currentManagedAccount?.accountAgeDays ?? userAccountAgeDays
            }
            currentUserRole={currentUserRole}
            currentUserWarnings={currentUserWarnings}
            liveStatus={currentLiveStatus}
            liveAdminFeedback={currentUserRequest?.adminFeedback}
            walletCoinsBalance={currentUserCoins}
            walletPkrBalance={currentUserWalletPkr}
            boundAccount={boundAccountByHandle[currentUserHandle] || null}
            officialDepositAccount={ownerBoundAccount}
            hasWalletPin={Boolean(userPinByHandle[currentUserHandle])}
            isPrivateAccount={privacySettings.isPrivateAccount}
            privacySettings={privacySettings}
            totalViewsCount={totalViewsCount}
            totalLikesCount={totalLikesCount}
            videosWatchedCount={currentUserLedger.videosWatchedCount}
            blueTick={currentBlueTick}
            totalRegisteredUsersCount={totalRegisteredUsersCount}
            registeredUsersPreview={registeredUsersPreview}
            onOpenBlueTick={() => {
              pushBrowserStep();
              setBlueTickModalOpen(true);
            }}
            onOpenDashboard={() => {
              pushBrowserStep();
              setDashboardModalOpen(true);
            }}
            onChangeSimulatedStats={handleChangeSimulatedStats}
            onSubmitLiveRequest={handleSubmitLiveRequest}
            onOpenLiveStudio={() => navigateToTab('live')}
            onOpenAdminPanel={() => handleRequestOpenOwnerControl('users')}
            onOpenOwnerWalletSettings={() =>
              handleRequestOpenOwnerControl('treasury')
            }
            onOpenWallet={() => {
              pushBrowserStep();
              setWalletModalOpen(true);
            }}
            onOpenBuyCoins={() => {
              pushBrowserStep();
              setBuyCoinsModalOpen(true);
            }}
            onOpenPrivacy={() => {
              pushBrowserStep();
              setPrivacyModalOpen(true);
            }}
            onUpdatePrivacySettings={setPrivacySettings}
            onClearVideoCache={handleClearVideoCache}
            onSubmitReport={handleSubmitReport}
            onOpenInstallApp={handleDownloadClick}
            onOpenAuth={handleOpenAuth}
            onSignOut={handleSignOutUser}
            onToggleAccountFollow={handleToggleFollow}
            onOpenPost={handleWatchVideo}
            onDeletePost={handleDeletePost}
            onUpdateProfileName={handleUpdateProfileName}
            onGoToCreate={() => navigateToTab('create')}
            isPhoneFrame={inFrame}
            savedScrollTop={scrollPositionsRef.current.profile}
            onSaveScrollTop={(top) => {
              scrollPositionsRef.current.profile = top;
            }}
            activeTab={profileActiveTab}
            onActiveTabChange={setProfileActiveTab}
            settingsOpen={profileSettingsOpen}
            onSettingsOpenChange={(open) => {
              if (open && !profileSettingsOpen) pushBrowserStep();
              setProfileSettingsOpen(open);
            }}
            menuDrawerOpen={profileMenuDrawerOpen}
            onMenuDrawerOpenChange={(open) => {
              if (open && !profileMenuDrawerOpen) pushBrowserStep();
              setProfileMenuDrawerOpen(open);
            }}
            editOpen={profileEditOpen}
            onEditOpenChange={(open) => {
              if (open && !profileEditOpen) pushBrowserStep();
              setProfileEditOpen(open);
            }}
            liveGateOpen={profileLiveGateOpen}
            onLiveGateOpenChange={(open) => {
              if (open && !profileLiveGateOpen) pushBrowserStep();
              setProfileLiveGateOpen(open);
            }}
            peopleModal={profilePeopleModal}
            onPeopleModalChange={(modal) => {
              if (modal && !profilePeopleModal) pushBrowserStep();
              setProfilePeopleModal(modal);
            }}
            onOpenCreatorProfile={handleOpenCreatorProfile}
          />
        );
    }
  };

  const renderMobileBottomBar = () => (
    <nav
      aria-label="Primary mobile navigation"
      className="grid h-16 shrink-0 grid-cols-5 items-center border-t border-slate-800/90 bg-[#05091A]/95 px-2 backdrop-blur-md"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        const isCreate = item.id === 'create';

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => navigateToTab(item.id)}
            aria-current={active ? 'page' : undefined}
            aria-label={item.label}
            className="flex min-h-[44px] flex-col items-center justify-center gap-1 cursor-pointer"
          >
            {isCreate ? (
              <span
                className={`flex h-9 w-12 items-center justify-center rounded-xl p-[2px] transition-transform active:scale-95 ${
                  active
                    ? 'bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6]'
                    : 'bg-gradient-to-r from-[#00E5FF] via-[#6366F1] to-[#EC4899]'
                }`}
              >
                <span className="flex h-full w-full items-center justify-center rounded-[10px] bg-white text-[#05091A]">
                  <Icon className="h-5 w-5 stroke-[2.75]" />
                </span>
              </span>
            ) : (
              <>
                <Icon
                  className={`h-5 w-5 transition-colors ${
                    active ? 'text-[#00E5FF]' : 'text-slate-400'
                  }`}
                />
                <span
                  className={`text-[10px] font-medium tracking-tight ${
                    active ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  {item.label}
                </span>
              </>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="zuno-ambient-bg flex h-[100dvh] w-full overflow-hidden text-[#F8FAFC]">
      {/* Desktop Navigation Rail */}
      <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-800/80 lg:bg-[#060B22]/90 lg:backdrop-blur-md lg:p-5">
        <div>
          <div className="mb-7 flex items-center gap-3 px-1">
            <ZunoAppIcon className="h-12 w-12 shrink-0" />
            <ZunoWordmark showTagline size="lg" />
          </div>

          <nav aria-label="Main navigation" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full min-h-[46px] items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#8B5CF6]/25 to-[#00E5FF]/15 text-white border border-[#00E5FF]/50'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      active ? 'text-[#00E5FF]' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account, Role-Gated Admin Tab, Dashboard, Download & Viewport Actions */}
        <div className="space-y-2.5 border-t border-slate-800/80 pt-4">
          {isAdminOrOwner && (
            <button
              type="button"
              onClick={() => handleRequestOpenOwnerControl('users')}
              className="flex w-full min-h-[42px] items-center justify-between rounded-xl bg-[#121B42] border border-[#00E5FF]/50 px-3.5 text-xs font-bold text-white hover:border-[#00E5FF] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#00E5FF]" />
                Owner Control
              </span>
              {pendingAdminCount > 0 && (
                <span className="font-mono text-[11px] text-[#00E5FF] tabular-nums">
                  {pendingAdminCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              pushBrowserStep();
              setDashboardModalOpen(true);
            }}
            className="flex w-full min-h-[42px] items-center justify-between rounded-xl bg-[#0A112C] border border-[#8B5CF6]/45 px-3.5 text-xs font-bold text-white hover:border-[#00E5FF] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#00E5FF]" />
              My Dashboard
            </span>
            <span className="font-mono text-[11px] text-[#00E5FF] tabular-nums">
              {formatCompactViews(totalViewsCount)} views
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              pushBrowserStep();
              setBuyCoinsModalOpen(true);
            }}
            className="flex w-full min-h-[42px] items-center justify-between rounded-xl bg-gradient-to-r from-[#8B5CF6]/20 to-[#00E5FF]/15 border border-[#00E5FF]/45 px-3.5 text-xs font-bold text-white hover:border-[#00E5FF] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Coins className="h-4 w-4 text-[#00E5FF]" />
              Buy Coins
            </span>
            <span className="font-mono text-[11px] text-[#00E5FF] tabular-nums">
              {isOwnerAccount ? '∞ Unlimited' : `${currentUserCoins.toLocaleString()} Coins`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              pushBrowserStep();
              setBlueTickModalOpen(true);
            }}
            className={`flex w-full min-h-[42px] items-center justify-between rounded-xl border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
              isBlueTickExpiringSoon
                ? 'bg-amber-500/15 border-amber-400 text-amber-200 hover:bg-amber-500/25'
                : isBlueTickExpired
                ? 'bg-rose-500/15 border-rose-400 text-rose-200 hover:bg-rose-500/25'
                : isBlueTickPending
                ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/60 text-[#C4B5FD] hover:bg-[#8B5CF6]/25'
                : hasActiveBlueTick
                ? 'bg-[#00E5FF]/15 border-[#00E5FF]/50 text-[#00E5FF] hover:bg-[#00E5FF]/25'
                : 'bg-[#0A112C] border-[#38BDF8]/40 text-white hover:border-[#00E5FF]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <BadgeCheck className="h-4 w-4" />
              Blue Tick (Rs. 1,000)
            </span>
            <span className="font-mono text-[11px] tabular-nums">
              {isBlueTickPending
                ? 'Reviewing'
                : hasActiveBlueTick
                ? `${currentBlueTick.daysRemaining}d left`
                : isBlueTickExpired
                ? 'Expired'
                : 'Apply'}
            </span>
          </button>

          {authUser ? (
            <div className="rounded-xl bg-[#121B42]/80 border border-[#00E5FF]/30 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{authUser.name}</p>
                <p className="text-[11px] text-[#00E5FF] truncate">
                  {authUser.email || authUser.handle}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOutUser}
                className="text-[11px] font-semibold text-slate-300 hover:text-white shrink-0 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : null}

          {!isInstalled && (
            <button
              type="button"
              onClick={handleDownloadClick}
              className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#00E5FF]/15 border border-[#00E5FF]/50 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Download ZUNO App
            </button>
          )}

          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#05091A] p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setPhonePreview(false)}
              className={`min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                !phonePreview
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Full
            </button>
            <button
              type="button"
              onClick={() => setPhonePreview(true)}
              className={`min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                phonePreview
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Android
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {phonePreview ? (
          <div className="hidden lg:flex flex-1 items-center justify-center p-6 overflow-hidden">
            <div className="flex h-full max-h-[820px] w-[390px] flex-col overflow-hidden rounded-[40px] border-[6px] border-[#1D2B64] bg-[#05091A] shadow-2xl shadow-[#00E5FF]/10">
              <div className="flex h-11 shrink-0 items-center justify-between border-b border-slate-800/80 bg-[#070D26] px-4">
                <div className="flex items-center gap-2">
                  <ZunoAppIcon className="h-7 w-7" />
                  <ZunoWordmark size="sm" />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadClick}
                    aria-label="Download ZUNO app"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#121B42] text-[#00E5FF] hover:bg-[#00E5FF]/20 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-hidden">{renderScreen(true)}</div>
              {renderMobileBottomBar()}
            </div>
          </div>
        ) : null}

        {/* Responsive Full-Viewport Workspace */}
        <div
          className={`flex-1 flex-col overflow-hidden ${
            phonePreview ? 'flex lg:hidden' : 'flex'
          }`}
        >
          <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-800/80 bg-[#060B22]/95 px-3.5 backdrop-blur-md lg:hidden">
            <div className="flex items-center gap-2">
              <ZunoAppIcon className="h-7 w-7" />
              <ZunoWordmark size="sm" />
            </div>
          </header>

          {privacySettings.notificationsEnabled !== false &&
            (isBlueTickExpiringSoon || isBlueTickExpired) &&
            !blueTickAlertDismissed && (
            <div
              role="alert"
              className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 text-xs ${
                isBlueTickExpiringSoon
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
                  : 'border-rose-500/50 bg-rose-500/15 text-rose-100'
              }`}
            >
              <button
                type="button"
                onClick={() => setBlueTickModalOpen(true)}
                className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
              >
                <Bell
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isBlueTickExpiringSoon ? 'text-amber-300' : 'text-rose-300'
                  }`}
                />
                <span className="truncate font-semibold">
                  {isBlueTickExpiringSoon
                    ? `Blue Tick expires in ${currentBlueTick.daysRemaining} day${
                        currentBlueTick.daysRemaining === 1 ? '' : 's'
                      } — Recharge Rs. 1,000 to keep verified badge`
                    : 'Blue Tick expired & removed — Recharge Rs. 1,000 to restore'}
                </span>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setBlueTickModalOpen(true)}
                  className="rounded-lg bg-[#00E5FF] px-2.5 py-1 text-[11px] font-bold text-[#05091A] cursor-pointer"
                >
                  Recharge
                </button>
                <button
                  type="button"
                  onClick={() => setBlueTickAlertDismissed(true)}
                  aria-label="Dismiss Blue Tick alert"
                  className="px-1.5 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                >
                  ×
                </button>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-hidden">{renderScreen(false)}</div>
          <div className="lg:hidden">{renderMobileBottomBar()}</div>
        </div>
      </main>

      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#05091A] shadow-lg">
          <WifiOff className="h-3.5 w-3.5" />
          Offline Mode — Cached content active
        </div>
      )}

      {/* Auth, Download & Separate Admin Inspection Modals */}
      <AuthModal
        open={authModalOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticate={handleAuthenticateUser}
      />

      <InstallAppModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onInstall={install}
      />

      <OwnerPinGateModal
        open={ownerPinGateOpen && isAdminOrOwner}
        ownerEmail={authUser?.email || 'asifrn0041@gmail.com'}
        hasCodeSet={Boolean(ownerControlPin)}
        onClose={() => setOwnerPinGateOpen(false)}
        onSaveNewCode={handleSaveNewOwnerControlCode}
        onVerifyCode={handleVerifyOwnerControlCode}
      />

      <AdminLiveReviewModal
        open={adminModalOpen && isAdminOrOwner && ownerControlUnlocked}
        initialTab={adminInitialTab}
        onClose={() => {
          setAdminModalOpen(false);
          setOwnerControlUnlocked(false);
        }}
        currentRole={currentUserRole}
        currentHandle={currentUserHandle}
        managedUsers={syncedManagedUsers}
        allVideos={allVideos}
        requests={liveRequests}
        blueTickRequests={blueTickRequests}
        adminRevenuePkr={adminRevenuePkr}
        adminRevenueTxs={adminRevenueTxs}
        ownerBoundAccount={ownerBoundAccount}
        ownerHasPin={Boolean(ownerPin)}
        ownerWithdrawals={ownerWithdrawals}
        withdrawalReviews={withdrawalReviews}
        userCoinsByHandle={userCoinsByHandle}
        reports={safetyReports}
        onToggleUserAdminRole={handleToggleUserAdminRole}
        onWarnUser={handleWarnUser}
        onToggleSuspendUser={handleToggleSuspendUser}
        onRemoveUser={handleRemoveUser}
        onAddUserAccount={handleAddUserAccount}
        onVisitVideo={handleWatchVideo}
        onVisitProfile={(user) =>
          handleOpenCreatorProfile({
            uid: user.uid,
            zunoId: user.zunoId,
            name: user.name,
            handle: user.handle,
            avatar: user.avatar,
          })
        }
        onApprove={handleAdminApprove}
        onReject={handleAdminReject}
        onRevoke={handleAdminRevoke}
        onApproveBlueTick={handleApproveBlueTick}
        onRejectBlueTick={handleRejectBlueTick}
        onRevokeBlueTick={handleRevokeBlueTick}
        onBindOwnerAccount={handleBindOwnerAccount}
        onRemoveOwnerAccount={handleRemoveOwnerAccount}
        onSetOwnerPin={handleSetOwnerPin}
        onWithdrawOwnerTreasury={handleWithdrawOwnerTreasury}
        onOwnerSendCoins={handleOwnerSendCoins}
        onApproveUserWithdrawal={handleApproveUserWithdrawal}
        onRejectUserWithdrawal={handleRejectUserWithdrawal}
        onResolveReport={handleResolveReport}
        onSetUserBlueTick={handleSetUserBlueTick}
      />

      <UserDashboardModal
        open={dashboardModalOpen}
        onClose={() => setDashboardModalOpen(false)}
        userName={authUser?.name || currentManagedAccount?.name || 'Muhammad Asif'}
        userHandle={currentUserHandle}
        activeVideosCount={profilePosts.length}
        totalViews={totalViewsCount}
        totalLikes={totalLikesCount}
        videosWatchedCount={currentUserLedger.videosWatchedCount}
      />

      <CreatorWalletModal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        wallet={walletState}
        userWalletPkr={currentUserWalletPkr}
        userCoins={currentUserCoins}
        isUnlimitedCoins={isOwnerAccount}
        boundAccount={boundAccountByHandle[currentUserHandle] || null}
        officialDepositAccount={ownerBoundAccount}
        hasPin={Boolean(userPinByHandle[currentUserHandle])}
        recentTransactions={userTransactionsByHandle[currentUserHandle] || []}
        onTopUpWalletPkr={handleTopUpWalletPkr}
        onBindAccount={handleBindUserPayoutAccount}
        onRemoveAccount={handleRemoveUserPayoutAccount}
        onSetPin={handleSetUserPin}
        onWithdrawPkr={handleWithdrawUserPkr}
        onOpenBuyCoins={() => setBuyCoinsModalOpen(true)}
        totalViewsLabel={formatCompactViews(totalViewsCount)}
      />

      <BuyCoinsModal
        open={buyCoinsModalOpen}
        onClose={() => setBuyCoinsModalOpen(false)}
        currentWalletPkr={currentUserWalletPkr}
        currentCoins={currentUserCoins}
        isUnlimitedCoins={isOwnerAccount}
        boundAccount={boundAccountByHandle[currentUserHandle] || null}
        officialDepositAccount={ownerBoundAccount}
        onPurchaseCoins={handleBuyCoins}
        onTopUpWalletPkr={handleTopUpWalletPkr}
        onBindAccount={handleBindUserPayoutAccount}
      />

      <PrivacySettingsModal
        open={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
        settings={privacySettings}
        onUpdate={setPrivacySettings}
      />

      <BlueTickModal
        open={blueTickModalOpen}
        onClose={() => setBlueTickModalOpen(false)}
        userName={authUser?.name || currentManagedAccount?.name || 'Muhammad Asif'}
        userHandle={currentUserHandle}
        userWalletPkr={currentUserWalletPkr}
        subscription={currentBlueTick}
        onTopUpWalletPkr={handleTopUpWalletPkr}
        onApplyOrRenewBlueTick={handleApplyOrRenewBlueTick}
        onSimulateState={handleSimulateBlueTickState}
      />
    </div>
  );
}
