import {
  CreatorAccount,
  CreatorWalletState,
  LiveChannel,
  LiveChatMessage,
  LiveRequestItem,
  ManagedUserAccount,
  PrivacySettings,
  SafetyReportItem,
  VideoPost,
  VirtualGiftItem,
} from '../types';

export const ASSETS = {
  neonCity: '/src/assets/images/zuno_video_neon_city_1795793071077.jpg',
  synthStudio: '/src/assets/images/zuno_video_synth_studio_1795793071516.jpg',
  skateDusk: '/src/assets/images/zuno_video_skate_dusk_1795793071559.jpg',
  cyberFashion: '/src/assets/images/zuno_explore_cyber_fashion_1795793072380.jpg',
  liveStreamer: '/src/assets/images/zuno_live_streamer_1795793073255.jpg',
  creatorAvatar: '/src/assets/images/zuno_creator_avatar_1795793072615.jpg',
};

export const INITIAL_VIDEOS: VideoPost[] = [];

export const INITIAL_USER_POSTS: VideoPost[] = [];

export const INITIAL_FOLLOWERS: CreatorAccount[] = [];

export const LIVE_CHANNELS: LiveChannel[] = [];

export const INITIAL_LIVE_CHAT: LiveChatMessage[] = [];

export const INITIAL_LIVE_REQUESTS: LiveRequestItem[] = [];

export const INITIAL_PRIVACY_SETTINGS: PrivacySettings = {
  isPrivateAccount: false,
  whoCanMessage: 'everyone',
  autoCaptionsDefault: true,
  notificationsEnabled: true,
  appLanguage: 'en',
};

export const INITIAL_WALLET_STATE: CreatorWalletState = {
  coinsBalance: 0,
  estimatedUsd: 0,
  giftsReceivedCount: 0,
  payoutHistory: [],
};

export const INITIAL_SAFETY_REPORTS: SafetyReportItem[] = [];

export const INITIAL_MANAGED_USERS: ManagedUserAccount[] = [
  {
    id: 'usr-owner',
    zunoId: '100501',
    name: 'Muhammad Asif',
    handle: 'asifrn0041@gmail.com',
    email: 'asifrn0041@gmail.com',
    avatar: ASSETS.creatorAvatar,
    bio: 'ZUNO Creator.',
    role: 'owner',
    status: 'active',
    followersCount: 0,
    accountAgeDays: 1,
    warnings: [],
    joinedAt: 'Today',
  },
];

export const ZUNO_GIFT_CATALOG: VirtualGiftItem[] = [
  { id: 'heart', name: 'Heart', coins: 1, tier: 'basic' },
  { id: 'rose', name: 'Neon Rose', coins: 5, tier: 'basic' },
  { id: 'star', name: 'Neon Star', coins: 25, tier: 'basic' },
  { id: 'gem', name: 'Glow Gem', coins: 50, tier: 'popular' },
  { id: 'crown', name: 'Cosmic Crown', coins: 100, tier: 'popular' },
  { id: 'galaxy', name: 'Galaxy Heart', coins: 250, tier: 'popular' },
  { id: 'car', name: 'Cyber Ride', coins: 500, tier: 'luxury' },
  { id: 'lion', name: 'ZUNO Lion', coins: 1000, tier: 'luxury' },
];

export const GIFT_COMBO_OPTIONS = [1, 5, 10, 25, 50, 100] as const;
