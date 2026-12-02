export type ZunoTab = 'home' | 'explore' | 'create' | 'inbox' | 'profile' | 'live';

export type ExploreCategory = 'All' | 'Music' | 'Street' | 'Design' | 'Nightlife';

export type MediaFilter = 'Original' | 'Navy Dusk' | 'Violet Haze' | 'Neon Crisp';

export type AuthProvider = 'google' | 'facebook' | 'email' | 'phone';

export type LiveApprovalStatus = 'not_requested' | 'pending' | 'approved' | 'rejected';

export type UserRole = 'owner' | 'admin' | 'creator';

export interface ManagedUserAccount {
  id: string;
  uid?: string;
  zunoId?: string;
  name: string;
  handle: string;
  email: string;
  avatar: string;
  bio: string;
  role: UserRole;
  status: 'active' | 'suspended';
  followersCount: number;
  accountAgeDays: number;
  warnings: string[];
  joinedAt: string;
}

export interface UserEngagementLedger {
  videosWatchedCount: number;
}

export type BlueTickReviewStatus =
  | 'not_requested'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'expired';

export interface BlueTickSubscription {
  isActive: boolean;
  reviewStatus: BlueTickReviewStatus;
  monthlyPricePkr: number;
  daysRemaining: number;
  expiresAt?: number;
  lastRechargedAt?: string;
  paymentMethod?: string;
  adminNote?: string;
}

export interface BlueTickRequestItem {
  id: string;
  creatorName: string;
  creatorHandle: string;
  avatar: string;
  followersCount: number;
  accountAgeDays: number;
  amountPaidPkr: number;
  paymentMethod: string;
  note: string;
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  adminFeedback?: string;
}

export interface AdminRevenueTransaction {
  id: string;
  fromHandle: string;
  fromName: string;
  amountPkr: number;
  method: string;
  purpose: string;
  createdAt: string;
}

export type MessagePrivacyOption = 'everyone' | 'followers' | 'nobody';

export interface PrivacySettings {
  isPrivateAccount: boolean;
  whoCanMessage: MessagePrivacyOption;
  autoCaptionsDefault: boolean;
  notificationsEnabled?: boolean;
  appLanguage?: 'en' | 'ur';
}

export interface DuetSource {
  title: string;
  handle: string;
  thumbnail: string;
}

export type PayoutProvider = 'Easypaisa' | 'JazzCash';

export interface BoundPayoutAccount {
  provider: PayoutProvider;
  accountTitle: string;
  accountNumber: string;
  boundAt: string;
}

export interface PkrWithdrawalRecord {
  id: string;
  provider: PayoutProvider;
  accountNumber: string;
  amountPkr: number;
  status: 'Completed' | 'Processing';
  date: string;
}

export interface WalletTransactionRecord {
  id: string;
  type: 'deposit' | 'withdrawal';
  title: string;
  method: string;
  amountPkr: number;
  status: 'Completed' | 'Processing' | 'Failed';
  date: string;
}

export interface WithdrawalReviewItem {
  id: string;
  userHandle: string;
  userName: string;
  provider: PayoutProvider;
  accountNumber: string;
  amountPkr: number;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  txId: string;
}

export interface GiftSupporterRecord {
  handle: string;
  name: string;
  totalCoins: number;
  giftsCount: number;
}

export interface VirtualGiftItem {
  id: string;
  name: string;
  coins: number;
  tier: 'basic' | 'popular' | 'luxury';
}

export interface PayoutRecord {
  id: string;
  method: string;
  accountLabel: string;
  amountUsd: number;
  status: 'Processing' | 'Completed';
  date: string;
}

export interface CreatorWalletState {
  coinsBalance: number;
  estimatedUsd: number;
  giftsReceivedCount: number;
  payoutHistory: PayoutRecord[];
}

export interface SafetyReportItem {
  id: string;
  targetType: 'video' | 'user' | 'message';
  targetLabel: string;
  targetHandle: string;
  reason: string;
  reportedBy: string;
  createdAt: string;
  status: 'pending' | 'warned' | 'suspended' | 'dismissed';
  adminNote?: string;
}

export interface LiveRequestItem {
  id: string;
  creatorName: string;
  creatorHandle: string;
  avatar: string;
  followersCount: number;
  accountAgeDays: number;
  postsCount: number;
  note: string;
  submittedAt: string;
  status: LiveApprovalStatus;
  adminFeedback?: string;
}

export interface AuthUser {
  uid?: string;
  zunoId?: string;
  name: string;
  handle: string;
  email: string;
  phoneNumber?: string;
  provider: AuthProvider;
  avatar: string;
  bio?: string;
}

export interface CommentItem {
  id: string;
  author: string;
  handle: string;
  text: string;
  timeAgo: string;
}

export interface VideoPost {
  id: string;
  creatorUid?: string;
  title: string;
  caption: string;
  creatorName: string;
  creatorHandle: string;
  creatorAvatar: string;
  thumbnail: string;
  videoUrl?: string;
  hasLocalVideo?: boolean;
  chunkCount?: number;
  mimeType?: string;
  mediaType: 'video' | 'photo';
  category: Exclude<ExploreCategory, 'All'>;
  durationSec: number;
  audioLabel: string;
  audioTrackId?: string;
  audioCustomUrl?: string;
  viewsLabel: string;
  viewsCount?: number;
  likesCount: number;
  commentsCount: number;
  savesCount: number;
  isFollowingFeed: boolean;
  filterClass?: string;
  filterStyle?: string;
  filterTint?: string;
  captions?: string[];
  duetSource?: DuetSource;
  comments: CommentItem[];
}

export interface CreatorAccount {
  id: string;
  uid?: string;
  zunoId?: string;
  name: string;
  handle: string;
  role: string;
  avatar: string;
  isFollowing: boolean;
}

export interface LiveChatMessage {
  id: string;
  user: string;
  text: string;
  isHost?: boolean;
}

export interface LiveChannel {
  id: string;
  hostName: string;
  hostHandle: string;
  hostAvatar: string;
  title: string;
  category: Exclude<ExploreCategory, 'All'>;
  viewers: number;
  previewImage: string;
}

export interface CreatorProfileTarget {
  uid?: string;
  zunoId?: string;
  name: string;
  handle: string;
  avatar?: string;
}

