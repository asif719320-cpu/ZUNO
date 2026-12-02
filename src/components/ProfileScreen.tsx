import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  Bell,
  Bookmark,
  Calendar,
  Camera,
  Captions,
  CheckCircle2,
  ChevronRight,
  Coins,
  Copy,
  Download,
  FileText,
  Film,
  Flag,
  Globe,
  Grid,
  Heart,
  KeyRound,
  Landmark,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Pencil,
  Play,
  Plus,
  Radio,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { ASSETS } from '../data/zunoData';
import {
  AuthUser,
  BlueTickSubscription,
  BoundPayoutAccount,
  CreatorAccount,
  CreatorProfileTarget,
  LiveApprovalStatus,
  PrivacySettings,
  UserRole,
  VideoPost,
} from '../types';
import {
  compressImageFileToDataUrl,
  getMediaCacheStats,
  shrinkThumbnailForFirestore,
} from '../utils/videoStorage';
import { MediaImage } from './MediaImage';

interface RegisteredUserPreview {
  uid?: string;
  zunoId?: string;
  name: string;
  handle: string;
  avatar: string;
  role: UserRole;
  blueTickActive?: boolean;
}

interface ProfileScreenProps {
  userPosts: VideoPost[];
  allVideos: VideoPost[];
  likedIds: Set<string>;
  savedIds: Set<string>;
  accounts: CreatorAccount[];
  followerAccounts?: CreatorAccount[];
  followingAccounts?: CreatorAccount[];
  authUser: AuthUser | null;
  userFollowersCount: number;
  userAccountAgeDays: number;
  currentUserRole: UserRole;
  currentUserWarnings?: string[];
  liveStatus: LiveApprovalStatus;
  liveAdminFeedback?: string;
  walletCoinsBalance: number;
  walletPkrBalance: number;
  boundAccount?: BoundPayoutAccount | null;
  officialDepositAccount?: BoundPayoutAccount | null;
  hasWalletPin?: boolean;
  isPrivateAccount: boolean;
  privacySettings: PrivacySettings;
  totalViewsCount: number;
  totalLikesCount: number;
  videosWatchedCount: number;
  blueTick: BlueTickSubscription;
  totalRegisteredUsersCount?: number;
  registeredUsersPreview?: RegisteredUserPreview[];
  onOpenBlueTick: () => void;
  onOpenDashboard: () => void;
  onChangeSimulatedStats?: (followers: number, ageDays: number) => void;
  onSubmitLiveRequest: (note: string) => void;
  onOpenLiveStudio: () => void;
  onOpenAdminPanel: () => void;
  onOpenOwnerWalletSettings?: () => void;
  onOpenWallet: () => void;
  onOpenBuyCoins: () => void;
  onOpenPrivacy: () => void;
  onUpdatePrivacySettings: (next: PrivacySettings) => void;
  onClearVideoCache?: () => Promise<{ removedCount: number; freedBytes: number }>;
  onSubmitReport?: (payload: {
    targetType: 'video' | 'user' | 'message';
    targetLabel: string;
    targetHandle: string;
    reason: string;
  }) => void;
  onOpenInstallApp?: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onSignOut: () => void;
  onToggleAccountFollow: (handle: string, targetUid?: string) => void;
  onOpenPost: (id: string) => void;
  onDeletePost?: (id: string) => void;
  onUpdateProfileName?: (name: string, bio?: string, avatar?: string) => void;
  onGoToCreate: () => void;
  isPhoneFrame: boolean;
  savedScrollTop?: number;
  onSaveScrollTop?: (scrollTop: number) => void;
  activeTab?: 'posts' | 'saved' | 'liked';
  onActiveTabChange?: (tab: 'posts' | 'saved' | 'liked') => void;
  settingsOpen?: boolean;
  onSettingsOpenChange?: (open: boolean) => void;
  menuDrawerOpen?: boolean;
  onMenuDrawerOpenChange?: (open: boolean) => void;
  editOpen?: boolean;
  onEditOpenChange?: (open: boolean) => void;
  liveGateOpen?: boolean;
  onLiveGateOpenChange?: (open: boolean) => void;
  peopleModal?: 'followers' | 'following' | null;
  onPeopleModalChange?: (modal: 'followers' | 'following' | null) => void;
  onOpenCreatorProfile?: (target: CreatorProfileTarget) => void;
}

export function ProfileScreen({
  userPosts,
  allVideos,
  likedIds,
  savedIds,
  accounts,
  followerAccounts,
  followingAccounts,
  authUser,
  userFollowersCount,
  userAccountAgeDays,
  currentUserRole,
  currentUserWarnings = [],
  liveStatus,
  liveAdminFeedback,
  walletCoinsBalance,
  walletPkrBalance,
  boundAccount = null,
  officialDepositAccount = null,
  hasWalletPin = false,
  isPrivateAccount,
  privacySettings,
  totalViewsCount,
  totalLikesCount,
  videosWatchedCount,
  blueTick,
  totalRegisteredUsersCount = 1,
  registeredUsersPreview = [],
  onOpenBlueTick,
  onOpenDashboard,
  onSubmitLiveRequest,
  onOpenLiveStudio,
  onOpenAdminPanel,
  onOpenOwnerWalletSettings,
  onOpenWallet,
  onOpenBuyCoins,
  onOpenPrivacy,
  onUpdatePrivacySettings,
  onClearVideoCache,
  onSubmitReport,
  onOpenInstallApp,
  onOpenAuth,
  onSignOut,
  onToggleAccountFollow,
  onOpenPost,
  onDeletePost,
  onUpdateProfileName,
  onGoToCreate,
  isPhoneFrame,
  savedScrollTop,
  onSaveScrollTop,
  activeTab: controlledActiveTab,
  onActiveTabChange,
  settingsOpen: controlledSettingsOpen,
  onSettingsOpenChange,
  menuDrawerOpen: controlledMenuDrawerOpen,
  onMenuDrawerOpenChange,
  editOpen: controlledEditOpen,
  onEditOpenChange,
  liveGateOpen: controlledLiveGateOpen,
  onLiveGateOpenChange,
  peopleModal: controlledPeopleModal,
  onPeopleModalChange,
  onOpenCreatorProfile,
}: ProfileScreenProps) {
  const [localActiveTab, setLocalActiveTab] = useState<'posts' | 'saved' | 'liked'>('posts');
  const activeTab = controlledActiveTab ?? localActiveTab;
  const setActiveTab = (tab: 'posts' | 'saved' | 'liked') => {
    if (onActiveTabChange) onActiveTabChange(tab);
    else setLocalActiveTab(tab);
  };

  const [localPeopleModal, setLocalPeopleModal] = useState<'followers' | 'following' | null>(null);
  const peopleModal =
    controlledPeopleModal !== undefined ? controlledPeopleModal : localPeopleModal;
  const setPeopleModal = (val: 'followers' | 'following' | null) => {
    if (onPeopleModalChange) onPeopleModalChange(val);
    else setLocalPeopleModal(val);
  };

  const [localEditOpen, setLocalEditOpen] = useState(false);
  const editOpen = controlledEditOpen ?? localEditOpen;
  const setEditOpen = (val: boolean) => {
    if (onEditOpenChange) onEditOpenChange(val);
    else setLocalEditOpen(val);
  };

  const [localLiveGateOpen, setLocalLiveGateOpen] = useState(false);
  const liveGateOpen = controlledLiveGateOpen ?? localLiveGateOpen;
  const setLiveGateOpen = (val: boolean) => {
    if (onLiveGateOpenChange) onLiveGateOpenChange(val);
    else setLocalLiveGateOpen(val);
  };

  const [localMenuDrawerOpen, setLocalMenuDrawerOpen] = useState(false);
  const menuDrawerOpen = controlledMenuDrawerOpen ?? localMenuDrawerOpen;
  const setMenuDrawerOpen = (val: boolean) => {
    if (onMenuDrawerOpenChange) onMenuDrawerOpenChange(val);
    else setLocalMenuDrawerOpen(val);
  };

  const [localSettingsOpen, setLocalSettingsOpen] = useState(false);
  const settingsOpen = controlledSettingsOpen ?? localSettingsOpen;
  const setSettingsOpen = (val: boolean) => {
    if (onSettingsOpenChange) onSettingsOpenChange(val);
    else setLocalSettingsOpen(val);
  };

  const [accountSectionExpanded, setAccountSectionExpanded] = useState(false);
  const [securityInfoOpen, setSecurityInfoOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState('');
  const [policiesOpen, setPoliciesOpen] = useState(false);
  const [cacheStats, setCacheStats] = useState<{ count: number; totalBytes: number }>({
    count: 0,
    totalBytes: 0,
  });
  const [clearingCache, setClearingCache] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const profileScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (
      profileScrollRef.current &&
      typeof savedScrollTop === 'number' &&
      savedScrollTop > 0
    ) {
      profileScrollRef.current.scrollTop = savedScrollTop;
    }
    // Restore only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!settingsOpen) return;
    let active = true;
    void getMediaCacheStats().then((stats) => {
      if (active) setCacheStats(stats);
    });
    return () => {
      active = false;
    };
  }, [settingsOpen]);

  const [requestNote, setRequestNote] = useState(
    'Hosting weekly music production & creative Q&A sessions.'
  );
  const [displayName, setDisplayName] = useState(authUser?.name || 'Guest Creator');
  const [bio, setBio] = useState(authUser?.bio || '');
  const [editAvatar, setEditAvatar] = useState(authUser?.avatar || ASSETS.creatorAvatar);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const activeName = authUser ? authUser.name : displayName;
  const activeHandle = authUser ? authUser.email || authUser.handle : '@guest.zuno';
  const activeBio = (authUser?.bio ?? bio).trim();
  const savedPosts = allVideos.filter((v) => savedIds.has(v.id));
  const likedPosts = allVideos.filter((v) => likedIds.has(v.id));
  const effectiveFollowingAccounts =
    followingAccounts ?? accounts.filter((a) => a.isFollowing);
  const effectiveFollowerAccounts = followerAccounts ?? accounts;
  const followingCount = effectiveFollowingAccounts.length;
  const effectiveFollowersCount = Math.max(
    userFollowersCount,
    effectiveFollowerAccounts.length
  );

  const meetsFollowers = effectiveFollowersCount >= 1000;
  const meetsAge = userAccountAgeDays >= 30;
  const canRequestLive = meetsFollowers && meetsAge;

  const displayedList =
    activeTab === 'posts'
      ? userPosts
      : activeTab === 'saved'
      ? savedPosts
      : likedPosts;

  const showToast = (msg: string) => {
    setShareToast(msg);
    window.setTimeout(() => setShareToast(null), 2400);
  };

  const handleShareProfile = async () => {
    const shareUrl = window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${activeName} on ZUNO`,
          text: `Watch ${activeName}'s videos on ZUNO`,
          url: shareUrl,
        });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('ZUNO profile & app link copied!');
        return;
      }
    } catch {
      // ignore user cancel or clipboard denial
    }
    showToast('Ready to share ZUNO link');
  };

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRequestLive) return;
    onSubmitLiveRequest(
      requestNote.trim() || 'Requesting Live creator access for ZUNO streams.'
    );
  };

  return (
    <div
      ref={profileScrollRef}
      onScroll={(e) => onSaveScrollTop?.(e.currentTarget.scrollTop)}
      className="relative flex h-full flex-col overflow-y-auto px-4 pt-3 pb-6 lg:px-8 lg:pt-5"
    >
      {/* Minimal TikTok-style Top Action Bar */}
      <div className="flex items-center justify-between gap-2 pb-2">
        <button
          type="button"
          onClick={onGoToCreate}
          aria-label="Create new video"
          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Plus className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleShareProfile}
            aria-label="Share profile"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMenuDrawerOpen(true)}
            aria-label="Open menu and settings"
            className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Clean Minimal Profile Front Page */}
      <div className="flex flex-col items-center text-center pb-5 border-b border-slate-800/80">
        <div className="relative h-24 w-24 rounded-full p-[3px] bg-gradient-to-tr from-[#8B5CF6] via-[#6366F1] to-[#00E5FF] shadow-lg shadow-[#8B5CF6]/25">
          <MediaImage
            src={authUser?.avatar || ASSETS.creatorAvatar}
            alt={activeName}
            className="h-full w-full rounded-full object-cover border-2 border-[#05091A]"
          />
          <button
            type="button"
            onClick={onGoToCreate}
            aria-label="Upload video or photo"
            className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#00E5FF] border-2 border-[#05091A] text-[#05091A] shadow cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.75]" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5">
          <h1 className="text-xl font-bold text-white">{activeName}</h1>
          {blueTick.isActive && blueTick.daysRemaining > 0 && (
            <BadgeCheck
              className="h-4 w-4 fill-[#00E5FF] text-[#05091A]"
              aria-label="Verified Blue Tick"
            />
          )}
          {isPrivateAccount && (
            <Lock
              className="h-3.5 w-3.5 text-[#A78BFA]"
              aria-label="Private account"
            />
          )}
        </div>
        <p className="text-xs font-medium text-slate-400 mt-0.5">{activeHandle}</p>
        {authUser?.zunoId && (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(authUser.zunoId || '');
              showToast(`ZUNO ID ${authUser.zunoId} copied!`);
            }}
            className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#00E5FF] hover:text-white cursor-pointer"
          >
            <span>ID: {authUser.zunoId}</span>
            <Copy className="h-3 w-3" />
          </button>
        )}

        {/* 3-Column Real Stats: Following | Followers | Likes */}
        <div className="mt-4 grid w-full max-w-xs grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setPeopleModal('following')}
            className="rounded-xl py-1.5 hover:bg-white/5 transition-colors cursor-pointer"
          >
            <p className="font-mono text-base font-bold text-white tabular-nums">
              {followingCount}
            </p>
            <p className="text-[11px] text-slate-400">Following</p>
          </button>

          <button
            type="button"
            onClick={() => setPeopleModal('followers')}
            className="rounded-xl py-1.5 hover:bg-white/5 transition-colors cursor-pointer"
          >
            <p className="font-mono text-base font-bold text-white tabular-nums">
              {effectiveFollowersCount.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-400">Followers</p>
          </button>

          <div className="rounded-xl py-1.5">
            <p className="font-mono text-base font-bold text-white tabular-nums">
              {totalLikesCount.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-400">Likes</p>
          </div>
        </div>

        {/* Clean Compact Front Actions (TikTok style) */}
        <div className="mt-3.5 flex items-center justify-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setDisplayName(activeName);
              setBio(activeBio);
              setEditAvatar(authUser?.avatar || ASSETS.creatorAvatar);
              setEditOpen(true);
            }}
            className="min-h-[38px] px-4 rounded-xl bg-[#121B42] border border-slate-700/80 text-xs font-semibold text-white hover:border-[#00E5FF] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5 text-[#00E5FF]" />
            Edit profile
          </button>

          <button
            type="button"
            onClick={handleShareProfile}
            className="min-h-[38px] px-4 rounded-xl bg-[#121B42] border border-slate-700/80 text-xs font-semibold text-white hover:border-[#00E5FF] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5 text-[#00E5FF]" />
            Share profile
          </button>

          {currentUserRole === 'owner' && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="min-h-[38px] px-4 rounded-xl bg-[#0A112C] border border-[#00E5FF]/55 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF]/15 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Owner Control
            </button>
          )}
        </div>

        {activeBio && (
          <p className="mt-3 max-w-sm text-xs text-slate-300 leading-relaxed">{activeBio}</p>
        )}

        {/* Only show urgent system alerts if needed */}
        {blueTick.isActive && blueTick.daysRemaining > 0 && blueTick.daysRemaining <= 3 && (
          <div
            role="alert"
            className="mt-3.5 w-full max-w-md rounded-2xl border border-amber-400/60 bg-amber-500/10 p-3 text-left flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Blue Tick expiring in {blueTick.daysRemaining}d
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenBlueTick}
              className="min-h-[32px] shrink-0 rounded-xl bg-amber-400 px-3 text-[11px] font-bold text-[#05091A] cursor-pointer"
            >
              Renew
            </button>
          </div>
        )}

        {currentUserWarnings.length > 0 && (
          <div
            role="alert"
            className="mt-3 w-full max-w-md rounded-2xl border border-amber-400/50 bg-amber-500/10 px-4 py-2.5 text-left"
          >
            <p className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Owner Notice ({currentUserWarnings.length})
            </p>
            <p className="mt-0.5 text-xs text-amber-100">
              {currentUserWarnings[currentUserWarnings.length - 1]}
            </p>
          </div>
        )}
      </div>

      {/* Content Tabs: Posts | Saved | Liked */}
      <div
        className="grid grid-cols-3 gap-2 my-3.5"
        role="tablist"
        aria-label="Profile media tabs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'posts'}
          onClick={() => setActiveTab('posts')}
          className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
            activeTab === 'posts'
              ? 'bg-[#121B42] border-[#00E5FF] text-[#00E5FF]'
              : 'bg-[#0A112C] border-slate-800 text-slate-300 hover:text-white'
          }`}
        >
          <Grid className="h-3.5 w-3.5" />
          Posts ({userPosts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'saved'}
          onClick={() => setActiveTab('saved')}
          className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
            activeTab === 'saved'
              ? 'bg-[#121B42] border-[#00E5FF] text-[#00E5FF]'
              : 'bg-[#0A112C] border-slate-800 text-slate-300 hover:text-white'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" />
          Saved ({savedPosts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'liked'}
          onClick={() => setActiveTab('liked')}
          className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
            activeTab === 'liked'
              ? 'bg-[#121B42] border-[#00E5FF] text-[#00E5FF]'
              : 'bg-[#0A112C] border-slate-800 text-slate-300 hover:text-white'
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
          Liked ({likedPosts.length})
        </button>
      </div>

      {/* Media Grid */}
      {displayedList.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-[#0A112C] p-8 text-center">
          <p className="text-sm font-semibold text-white">No {activeTab} items yet</p>
          <p className="text-xs text-slate-400 mt-1">
            {activeTab === 'posts'
              ? 'Create a photo or video upload to see it here.'
              : `Tap ${activeTab === 'saved' ? 'Bookmark' : 'Like'} on Home videos to populate this tab.`}
          </p>
        </div>
      ) : (
        <div
          className={`grid gap-2.5 ${
            isPhoneFrame ? 'grid-cols-2' : 'grid-cols-3 lg:grid-cols-4'
          }`}
        >
          {displayedList.map((post) => (
            <div
              key={post.id}
              className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-[#0A112C] border border-slate-800/90 hover:border-[#00E5FF]/80"
            >
              <button
                type="button"
                onClick={() => onOpenPost(post.id)}
                className="h-full w-full text-left cursor-pointer"
              >
                {!post.thumbnail && post.videoUrl ? (
                  <video
                    src={post.videoUrl}
                    muted
                    playsInline
                    preload="metadata"
                    style={post.filterStyle ? { filter: post.filterStyle } : undefined}
                    className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                      post.filterClass || ''
                    }`}
                  />
                ) : (
                  <MediaImage
                    src={post.thumbnail}
                    alt={post.title || 'ZUNO Clip'}
                    fallbackTitle={post.title || 'ZUNO Clip'}
                    style={post.filterStyle ? { filter: post.filterStyle } : undefined}
                    className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                      post.filterClass || ''
                    }`}
                  />
                )}
                {post.filterTint && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ backgroundColor: post.filterTint }}
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#050814]/95 via-[#050814]/50 to-transparent p-2.5 pt-8">
                  {(post.title || post.caption) && (
                    <p className="text-[11px] font-semibold text-white truncate">
                      {post.title || post.caption}
                    </p>
                  )}
                  <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-slate-300 tabular-nums">
                    <Play className="h-3 w-3 text-[#00E5FF] fill-current" />
                    <span>{post.viewsLabel}</span>
                  </div>
                </div>
              </button>

              {activeTab === 'posts' && onDeletePost && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeletePost(post.id);
                  }}
                  aria-label={`Delete ${post.title || 'post'}`}
                  className="absolute top-2 right-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-[#05091A]/80 border border-white/15 text-slate-300 hover:border-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {shareToast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-[#0A112C] border border-[#00E5FF]/60 px-4 py-2 text-xs font-semibold text-white shadow-lg"
        >
          {shareToast}
        </div>
      )}

      {/* TikTok-style 3-Line Menu Drawer (☰) */}
      {menuDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
          role="dialog"
          aria-label="Profile menu"
          onClick={() => setMenuDrawerOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-[310px] flex-col bg-[#080E27] border-l border-slate-800 shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800">
              <span className="text-sm font-bold text-white">Menu</span>
              <button
                type="button"
                onClick={() => setMenuDrawerOpen(false)}
                aria-label="Close menu"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-5 text-sm">
              {/* Assets */}
              <div className="space-y-1">
                <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Assets · Easypaisa &amp; JazzCash
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMenuDrawerOpen(false);
                    onOpenWallet();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-left text-white hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Wallet className="h-4 w-4 shrink-0 text-[#00E5FF]" />
                    <span className="min-w-0">
                      <span className="block font-medium">
                        Balance (Easypaisa / JazzCash)
                      </span>
                      <span className="block text-[11px] text-slate-400 truncate">
                        {boundAccount
                          ? `${boundAccount.provider} · ${boundAccount.accountNumber}`
                          : 'Tap to add Easypaisa / JazzCash'}
                      </span>
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-[#00E5FF] shrink-0 font-mono">
                    Rs. {walletPkrBalance.toLocaleString()}
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuDrawerOpen(false);
                    onOpenBuyCoins();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-left text-white hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Coins className="h-4 w-4 shrink-0 text-[#00E5FF]" />
                    <span className="min-w-0">
                      <span className="block font-medium">Buy Coins</span>
                      <span className="block text-[11px] text-slate-400">
                        Easypaisa · JazzCash · Wallet
                      </span>
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-400 shrink-0">
                    {currentUserRole === 'owner' ? '∞ Unlimited' : `${walletCoinsBalance.toLocaleString()} Coins`}
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>
              </div>

              {/* Personal tools */}
              <div className="space-y-1 border-t border-slate-800/80 pt-4">
                <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Personal tools
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setMenuDrawerOpen(false);
                    onOpenDashboard();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-left text-white hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <BarChart3 className="h-4 w-4 text-[#A78BFA]" />
                    <span className="font-medium">Activity center</span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    {totalViewsCount} views
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuDrawerOpen(false);
                    onOpenBlueTick();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-left text-white hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <BadgeCheck className="h-4 w-4 text-[#00E5FF]" />
                    <span className="font-medium">Blue Tick (Rs. 1,000)</span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    {blueTick.isActive ? `${blueTick.daysRemaining}d` : 'Apply'}
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuDrawerOpen(false);
                    if (onOpenInstallApp) onOpenInstallApp();
                    else void handleShareProfile();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-left text-white hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Download className="h-4 w-4 text-[#00E5FF]" />
                    <span className="font-medium">Install / Share ZUNO App</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              </div>

              {/* Creator & owner tools */}
              <div className="space-y-1 border-t border-slate-800/80 pt-4">
                <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Creator &amp; control tools
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setMenuDrawerOpen(false);
                    if (liveStatus === 'approved') onOpenLiveStudio();
                    else setLiveGateOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-left text-white hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Radio className="h-4 w-4 text-[#00E5FF]" />
                    <span className="font-medium">
                      {liveStatus === 'approved' ? 'Go Live Studio' : 'Live Access'}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                {currentUserRole === 'owner' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuDrawerOpen(false);
                        onOpenAdminPanel();
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-left text-white hover:bg-white/5 cursor-pointer"
                    >
                      <span className="flex items-center gap-3">
                        <ShieldCheck className="h-4 w-4 text-[#00E5FF]" />
                        <span className="font-medium">Owner Control</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#00E5FF]">
                        {totalRegisteredUsersCount} IDs
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </span>
                    </button>
                    {onOpenOwnerWalletSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuDrawerOpen(false);
                          onOpenOwnerWalletSettings();
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-left text-white hover:bg-white/5 cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Landmark className="h-4 w-4 shrink-0 text-emerald-300" />
                          <span className="min-w-0">
                            <span className="block font-medium">
                              Owner Receiving Account
                            </span>
                            <span className="block text-[11px] text-slate-400 truncate">
                              {officialDepositAccount
                                ? `${officialDepositAccount.provider} · ${officialDepositAccount.accountNumber}`
                                : 'Set official Easypaisa / JazzCash'}
                            </span>
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuDrawerOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-left text-white hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Shield className="h-4 w-4 text-slate-200" />
                    <span className="font-medium">Settings and privacy</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TikTok-style Full Settings and Privacy View */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#05091A] text-white overflow-y-auto"
          role="dialog"
          aria-label="Settings and privacy"
        >
          <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-800 bg-[#05091A]/95 px-4 py-3.5 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label="Back to profile"
              className="flex h-9 w-9 items-center justify-center rounded-full text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h2 className="text-base font-bold text-white">Settings and privacy</h2>
          </div>

          <div className="mx-auto w-full max-w-xl p-4 space-y-5">
            {/* Registered Users Highlight Counter */}
            <div className="rounded-2xl border border-[#00E5FF]/35 bg-[#0A112C] p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00E5FF]/15 text-[#00E5FF]">
                  <Users className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-300">
                    Total Registered ZUNO IDs
                  </p>
                  <p className="text-lg font-bold font-mono text-white tabular-nums">
                    {totalRegisteredUsersCount}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      {totalRegisteredUsersCount === 1 ? 'person joined' : 'people joined'}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccountSectionExpanded((v) => !v)}
                className="rounded-xl bg-[#121B42] border border-slate-700 px-3 py-1.5 text-xs font-semibold text-[#00E5FF] cursor-pointer shrink-0"
              >
                {accountSectionExpanded ? 'Hide IDs' : 'View IDs'}
              </button>
            </div>

            {accountSectionExpanded && (
              <div className="rounded-2xl border border-slate-800 bg-[#0A112C] divide-y divide-slate-800/80 overflow-hidden">
                {registeredUsersPreview.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400">
                    Sign in with Phone, Email, Google, or Facebook to sync registered friend IDs across devices.
                  </p>
                ) : (
                  registeredUsersPreview.map((u, idx) => (
                    <button
                      key={u.uid || u.handle || idx}
                      type="button"
                      onClick={() =>
                        onOpenCreatorProfile?.({
                          uid: u.uid,
                          zunoId: u.zunoId,
                          name: u.name,
                          handle: u.handle,
                          avatar: u.avatar,
                        })
                      }
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MediaImage
                          src={u.avatar || ASSETS.creatorAvatar}
                          alt={u.name}
                          className="h-8 w-8 rounded-full object-cover border border-slate-700 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="text-xs font-semibold text-white hover:text-[#00E5FF] hover:underline truncate">
                              {u.name}
                            </p>
                            {u.blueTickActive && (
                              <BadgeCheck className="h-3.5 w-3.5 fill-[#00E5FF] text-[#05091A] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 truncate">
                            {u.zunoId ? `ID: ${u.zunoId} · ${u.handle}` : u.handle}
                          </p>
                        </div>
                      </div>
                      <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#00E5FF] shrink-0">
                        {u.role}
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Account Section */}
            <div className="space-y-1.5">
              <p className="px-1 text-xs font-semibold text-slate-400">Account</p>
              <div className="rounded-2xl border border-slate-800 bg-[#0A112C] divide-y divide-slate-800/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAccountSectionExpanded((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <UserCheck className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">Account</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span className="truncate max-w-[160px] font-mono">
                      {authUser?.zunoId ? `ID: ${authUser.zunoId}` : activeHandle}
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenPrivacy();
                  }}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Lock className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">Privacy</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => setSecurityInfoOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <ShieldCheck className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">Security &amp; permissions</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                {securityInfoOpen && (
                  <div className="bg-[#060B22] px-4 py-3 text-xs text-slate-300 space-y-2">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#00E5FF]">
                        Verified Firebase Authentication Active
                      </p>
                      <p>
                        Phone OTP, Email &amp; Password, Google, and Facebook logins verify securely via Firebase before unlocking your ZUNO profile and shared videos.
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                      <span>
                        Withdrawal 4-Digit PIN:{' '}
                        <strong className={hasWalletPin ? 'text-emerald-300' : 'text-amber-300'}>
                          {hasWalletPin ? 'Active' : 'Not set'}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          onOpenWallet();
                        }}
                        className="font-semibold text-[#00E5FF] hover:underline cursor-pointer"
                      >
                        {hasWalletPin ? 'Manage PIN' : 'Set PIN'}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleShareProfile()}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Share2 className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">Share profile</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              </div>
            </div>

            {/* Payments & Payouts (Easypaisa / JazzCash) */}
            <div className="space-y-1.5">
              <p className="px-1 text-xs font-semibold text-slate-400">
                {privacySettings.appLanguage === 'ur'
                  ? 'ادائیگیاں اور نکاسی · Easypaisa & JazzCash'
                  : 'Payments & Payouts · Easypaisa & JazzCash'}
              </p>
              <div className="rounded-2xl border border-slate-800 bg-[#0A112C] divide-y divide-slate-800/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenWallet();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Wallet className="h-4 w-4 shrink-0 text-[#00E5FF]" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        Easypaisa / JazzCash Account
                      </span>
                      <span className="block text-[11px] text-slate-400 truncate">
                        {boundAccount
                          ? `${boundAccount.provider} · ${boundAccount.accountNumber} (${boundAccount.accountTitle})`
                          : 'Not linked — Add account for deposits & withdrawals'}
                      </span>
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-xs font-semibold text-[#00E5FF] shrink-0">
                    {boundAccount ? 'Saved' : 'Add'}
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenWallet();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <KeyRound className="h-4 w-4 shrink-0 text-[#A78BFA]" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        Withdrawal 4-Digit PIN
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        Required for Easypaisa &amp; JazzCash cashouts (Min Rs. 500)
                      </span>
                    </span>
                  </span>
                  <span
                    className={`flex items-center gap-1 text-xs font-semibold shrink-0 ${
                      hasWalletPin ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {hasWalletPin ? 'Active' : 'Set PIN'}
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenBuyCoins();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Coins className="h-4 w-4 shrink-0 text-[#00E5FF]" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        Buy Coins &amp; Add Money
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        Rs. {walletPkrBalance.toLocaleString()} balance · Rs. 1,000 = 800 Coins
                      </span>
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-300 shrink-0 font-mono">
                    {currentUserRole === 'owner'
                      ? '∞'
                      : `${walletCoinsBalance.toLocaleString()}`}
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </span>
                </button>

                {currentUserRole === 'owner' && onOpenOwnerWalletSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenOwnerWalletSettings();
                    }}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Landmark className="h-4 w-4 shrink-0 text-emerald-300" />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">
                          Owner Official Receiving Account
                        </span>
                        <span className="block text-[11px] text-slate-400 truncate">
                          {officialDepositAccount
                            ? `${officialDepositAccount.provider} · ${officialDepositAccount.accountNumber}`
                            : 'Set official Easypaisa / JazzCash for app deposits'}
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                )}
              </div>
            </div>

            {/* Content & Display Section */}
            <div className="space-y-1.5">
              <p className="px-1 text-xs font-semibold text-slate-400">
                {privacySettings.appLanguage === 'ur'
                  ? 'مواد، نوٹیفکیشن اور زبان'
                  : 'Content, Notifications & Display'}
              </p>
              <div className="rounded-2xl border border-slate-800 bg-[#0A112C] divide-y divide-slate-800/70 overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <span className="flex items-center gap-3 min-w-0">
                    <Bell className="h-4 w-4 shrink-0 text-slate-300" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">Notifications</span>
                      <span className="block text-[11px] text-slate-400">
                        Blue Tick expiry, gifts &amp; system alerts
                      </span>
                    </span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Toggle notifications"
                    aria-checked={privacySettings.notificationsEnabled !== false}
                    onClick={() =>
                      onUpdatePrivacySettings({
                        ...privacySettings,
                        notificationsEnabled:
                          privacySettings.notificationsEnabled === false,
                      })
                    }
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                      privacySettings.notificationsEnabled !== false
                        ? 'bg-[#00E5FF]'
                        : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-[#05091A] transition-transform ${
                        privacySettings.notificationsEnabled !== false
                          ? 'translate-x-5'
                          : ''
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <span className="flex items-center gap-3 min-w-0">
                    <Captions className="h-4 w-4 shrink-0 text-slate-300" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        Auto-Captions (CC)
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        Show captions on feed videos by default
                      </span>
                    </span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Toggle auto-captions"
                    aria-checked={privacySettings.autoCaptionsDefault}
                    onClick={() =>
                      onUpdatePrivacySettings({
                        ...privacySettings,
                        autoCaptionsDefault: !privacySettings.autoCaptionsDefault,
                      })
                    }
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                      privacySettings.autoCaptionsDefault
                        ? 'bg-[#8B5CF6]'
                        : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                        privacySettings.autoCaptionsDefault ? 'translate-x-5' : ''
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onUpdatePrivacySettings({
                      ...privacySettings,
                      appLanguage:
                        privacySettings.appLanguage === 'ur' ? 'en' : 'ur',
                    })
                  }
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Globe className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">Language / زبان</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[#00E5FF]">
                    {privacySettings.appLanguage === 'ur' ? 'اردو (Urdu)' : 'English'}
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    if (liveStatus === 'approved') onOpenLiveStudio();
                    else setLiveGateOpen(true);
                  }}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Radio className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">LIVE</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenDashboard();
                  }}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <BarChart3 className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">Activity center</span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    {videosWatchedCount} watched
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenBlueTick();
                  }}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <BadgeCheck className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">Blue Tick Verification</span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    {blueTick.isActive ? `${blueTick.daysRemaining}d` : 'Rs. 1,000'}
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>

                {currentUserRole === 'owner' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenAdminPanel();
                    }}
                    className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <ShieldCheck className="h-4 w-4 text-[#00E5FF]" />
                      <span className="text-sm font-medium">Owner Control</span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                )}
              </div>
            </div>

            {/* Cache & App Section */}
            <div className="space-y-1.5">
              <p className="px-1 text-xs font-semibold text-slate-400">
                {privacySettings.appLanguage === 'ur'
                  ? 'اسٹوریج اور ایپ'
                  : 'Cache & App'}
              </p>
              <div className="rounded-2xl border border-slate-800 bg-[#0A112C] divide-y divide-slate-800/70 overflow-hidden">
                {onOpenInstallApp && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenInstallApp();
                    }}
                    className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <Smartphone className="h-4 w-4 text-slate-300" />
                      <span className="text-sm font-medium">Install ZUNO App</span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                )}

                <button
                  type="button"
                  disabled={clearingCache}
                  onClick={async () => {
                    if (!onClearVideoCache) {
                      showToast('Cache verified.');
                      return;
                    }
                    setClearingCache(true);
                    try {
                      const res = await onClearVideoCache();
                      const stats = await getMediaCacheStats();
                      setCacheStats(stats);
                      const freedMb = (res.freedBytes / (1024 * 1024)).toFixed(1);
                      showToast(
                        res.removedCount > 0
                          ? `Cleared ${res.removedCount} cached video(s) (${freedMb} MB freed)`
                          : 'Video cache is already clean.'
                      );
                    } finally {
                      setClearingCache(false);
                    }
                  }}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer disabled:opacity-60"
                >
                  <span className="flex items-center gap-3">
                    <Film className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">
                      {clearingCache ? 'Clearing cache...' : 'Free up space (Video Cache)'}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-400 font-mono">
                    {cacheStats.totalBytes > 0
                      ? `${(cacheStats.totalBytes / (1024 * 1024)).toFixed(1)} MB`
                      : 'Clean'}
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>
              </div>
            </div>

            {/* Support & About Section */}
            <div className="space-y-1.5">
              <p className="px-1 text-xs font-semibold text-slate-400">
                {privacySettings.appLanguage === 'ur'
                  ? 'مدد اور پالیسیاں'
                  : 'Support & About'}
              </p>
              <div className="rounded-2xl border border-slate-800 bg-[#0A112C] divide-y divide-slate-800/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setReportOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Flag className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">Report a problem</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                {reportOpen && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = reportText.trim();
                      if (!clean) return;
                      onSubmitReport?.({
                        targetType: 'user',
                        targetLabel: 'App / Settings Feedback',
                        targetHandle: activeHandle,
                        reason: clean,
                      });
                      setReportText('');
                      setReportOpen(false);
                      showToast('Report sent to Owner Control.');
                    }}
                    className="bg-[#060B22] p-4 space-y-2.5"
                  >
                    <textarea
                      rows={2}
                      value={reportText}
                      onChange={(e) => setReportText(e.target.value)}
                      placeholder="Describe the issue or feedback for ZUNO Owner..."
                      className="w-full rounded-xl bg-[#0A112C] border border-slate-700 p-3 text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none resize-none"
                    />
                    <button
                      type="submit"
                      disabled={!reportText.trim()}
                      className="w-full min-h-[38px] rounded-xl bg-[#00E5FF] text-xs font-bold text-[#05091A] disabled:opacity-50 cursor-pointer"
                    >
                      Send Report
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  onClick={() => setPoliciesOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-slate-300" />
                    <span className="text-sm font-medium">Terms &amp; Payout Policies</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                {policiesOpen && (
                  <div className="bg-[#060B22] px-4 py-3 text-xs text-slate-300 space-y-1.5 leading-relaxed">
                    <p>• Phone OTP, Email, Google &amp; Facebook Sign-In verify your account across devices via Firebase Auth.</p>
                    <p>• Coins rate: Rs. 1,000 = 800 Coins. Gift creator share: Rs. 0.70 per coin.</p>
                    <p>• Easypaisa &amp; JazzCash withdrawals require your 4-digit PIN (min Rs. 500).</p>
                    <p>• Live streaming unlocks at 1,000 followers &amp; 30+ days with Owner approval.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Auth Footer */}
            {authUser ? (
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  onSignOut();
                }}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-sm font-bold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  onOpenAuth('login');
                }}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-sm font-bold text-[#05091A] cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                Sign in / Log in
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live Eligibility & Request to Admin Sheet */}
      {liveGateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-label="Live Streaming Access Request"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/35 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Radio className="h-5 w-5 text-[#00E5FF]" />
                <h2 className="text-base font-bold text-white">Live Access Request</h2>
              </div>
              <button
                type="button"
                onClick={() => setLiveGateOpen(false)}
                aria-label="Close live access dialog"
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Live streaming unlocks once you have at least <strong>1,000 followers</strong>, your account is <strong>30+ days old</strong>, and the <strong>Owner approves</strong> your request.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div
                className={`rounded-2xl p-3 border ${
                  meetsFollowers
                    ? 'bg-[#05091A] border-[#00E5FF]/40'
                    : 'bg-[#05091A] border-rose-500/40'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-[#00E5FF]" />
                    Followers
                  </span>
                  {meetsFollowers ? (
                    <CheckCircle2 className="h-4 w-4 text-[#00E5FF]" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-400" />
                  )}
                </div>
                <p className="font-mono text-base font-bold text-white tabular-nums">
                  {effectiveFollowersCount.toLocaleString()} / 1,000
                </p>
              </div>

              <div
                className={`rounded-2xl p-3 border ${
                  meetsAge
                    ? 'bg-[#05091A] border-[#00E5FF]/40'
                    : 'bg-[#05091A] border-rose-500/40'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#8B5CF6]" />
                    Account Age
                  </span>
                  {meetsAge ? (
                    <CheckCircle2 className="h-4 w-4 text-[#00E5FF]" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-400" />
                  )}
                </div>
                <p className="font-mono text-base font-bold text-white tabular-nums">
                  {userAccountAgeDays} / 30 days
                </p>
              </div>
            </div>

            {liveStatus === 'pending' ? (
              <div className="rounded-2xl bg-[#121B42] border border-[#8B5CF6]/50 p-4 space-y-2">
                <p className="text-xs font-bold text-[#A78BFA]">Request Sent to Owner</p>
                <p className="text-xs text-slate-300">
                  Your account is queued for Owner inspection and approval.
                </p>
                {currentUserRole === 'owner' && (
                  <button
                    type="button"
                    onClick={() => {
                      setLiveGateOpen(false);
                      onOpenAdminPanel();
                    }}
                    className="w-full min-h-[40px] rounded-xl bg-[#00E5FF] text-xs font-bold text-[#05091A] cursor-pointer"
                  >
                    Open Owner Control
                  </button>
                )}
              </div>
            ) : liveStatus === 'rejected' ? (
              <div className="rounded-2xl bg-rose-500/10 border border-rose-400/40 p-4 space-y-2">
                <p className="text-xs font-bold text-rose-300">Request Rejected</p>
                <p className="text-xs text-slate-200">
                  {liveAdminFeedback || 'Please meet requirements and submit again.'}
                </p>
                {canRequestLive && (
                  <button
                    type="button"
                    onClick={() => onSubmitLiveRequest(requestNote)}
                    className="w-full min-h-[40px] rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-xs font-bold text-[#05091A] cursor-pointer"
                  >
                    Re-submit Request to Owner
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="space-y-3">
                <textarea
                  rows={2}
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  placeholder="Tell Owner what you plan to stream..."
                  className="w-full rounded-xl bg-[#05091A] border border-slate-700 p-3 text-xs text-white focus:border-[#00E5FF] focus:outline-none resize-none"
                />
                <button
                  type="submit"
                  disabled={!canRequestLive}
                  className={`w-full min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 ${
                    canRequestLive
                      ? 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A] cursor-pointer'
                      : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {!canRequestLive && <Lock className="h-3.5 w-3.5" />}
                  {canRequestLive
                    ? 'Send Live Request to Owner'
                    : 'Locked (Need 1,000+ Followers & 30+ Days)'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Followers / Following Modal */}
      {peopleModal && (() => {
        const modalList =
          peopleModal === 'following'
            ? effectiveFollowingAccounts
            : effectiveFollowerAccounts;
        return (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4"
            role="dialog"
            aria-label={peopleModal === 'followers' ? 'Followers' : 'Following'}
          >
            <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/30 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
                <h2 className="text-base font-bold text-white capitalize">
                  {peopleModal} ({modalList.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setPeopleModal(null)}
                  aria-label="Close list"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-800/70">
                {modalList.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-white">
                      {peopleModal === 'following'
                        ? 'Not following anyone yet'
                        : 'No followers yet'}
                    </p>
                    <p className="text-xs text-slate-400">
                      {peopleModal === 'following'
                        ? 'Tap + or Follow on any creator to see them here.'
                        : 'When other ZUNO members follow you, they will appear here automatically.'}
                    </p>
                  </div>
                ) : (
                  modalList.map((acc) => (
                    <div
                      key={acc.uid || acc.id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPeopleModal(null);
                          onOpenCreatorProfile?.({
                            uid: acc.uid,
                            zunoId: acc.zunoId,
                            name: acc.name,
                            handle: acc.handle,
                            avatar: acc.avatar,
                          });
                        }}
                        className="flex items-center gap-3 min-w-0 text-left hover:opacity-90 cursor-pointer"
                      >
                        <MediaImage
                          src={acc.avatar}
                          alt={acc.name}
                          className="h-10 w-10 rounded-full object-cover shrink-0 border border-slate-700"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white hover:text-[#00E5FF] hover:underline truncate">
                            {acc.name}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {acc.zunoId ? `ID: ${acc.zunoId}` : acc.handle}{' '}
                            <span aria-hidden="true">·</span> {acc.role}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleAccountFollow(acc.handle, acc.uid)}
                        className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          acc.isFollowing
                            ? 'bg-[#121B42] border border-slate-700 text-slate-200 hover:border-slate-500'
                            : 'bg-[#00E5FF] text-[#05091A] hover:bg-[#38ECFF]'
                        }`}
                      >
                        {acc.isFollowing
                          ? 'Following'
                          : peopleModal === 'followers'
                          ? 'Follow Back'
                          : 'Follow'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-label="Edit profile"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/30 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Edit Profile</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Close edit profile"
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Profile Picture Picker */}
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <div className="relative h-20 w-20 rounded-full p-[2px] bg-gradient-to-tr from-[#8B5CF6] to-[#00E5FF]">
                <MediaImage
                  src={editAvatar || ASSETS.creatorAvatar}
                  alt="Profile photo preview"
                  className="h-full w-full rounded-full object-cover border-2 border-[#05091A]"
                />
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setAvatarBusy(true);
                  try {
                    const dataUrl = await compressImageFileToDataUrl(file);
                    const compact = await shrinkThumbnailForFirestore(dataUrl, 70_000);
                    if (compact) {
                      setEditAvatar(compact);
                    }
                  } finally {
                    setAvatarBusy(false);
                  }
                }}
              />
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#121B42] border border-[#00E5FF]/45 px-3.5 text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/15 cursor-pointer disabled:opacity-60"
              >
                <Camera className="h-3.5 w-3.5" />
                {avatarBusy ? 'Processing photo...' : 'Change photo'}
              </button>
            </div>

            <div>
              <label
                htmlFor="edit-name"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Display Name
              </label>
              <input
                id="edit-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#121B42] border border-slate-700 px-3.5 text-sm text-white focus:border-[#00E5FF] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-bio"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Bio
              </label>
              <textarea
                id="edit-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl bg-[#121B42] border border-slate-700 p-3.5 text-sm text-white focus:border-[#00E5FF] focus:outline-none resize-none"
              />
            </div>

            <button
              type="button"
              disabled={avatarBusy}
              onClick={() => {
                const trimmedName = displayName.trim();
                if (trimmedName) {
                  onUpdateProfileName?.(trimmedName, bio.trim(), editAvatar);
                }
                setEditOpen(false);
              }}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-sm font-bold text-[#05091A] cursor-pointer disabled:opacity-60"
            >
              Save Changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
