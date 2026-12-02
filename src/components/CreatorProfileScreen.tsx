import { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Copy,
  Grid,
  MessageCircle,
  Play,
  Share2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { ASSETS } from '../data/zunoData';
import { UserRole, VideoPost } from '../types';
import { MediaImage } from './MediaImage';

interface CreatorProfileScreenProps {
  uid?: string;
  zunoId: string;
  name: string;
  handle: string;
  avatar: string;
  bio?: string;
  role: UserRole;
  blueTickActive: boolean;
  followersCount: number;
  creatorPosts: VideoPost[];
  isFollowing: boolean;
  onBack: () => void;
  onToggleFollow: () => void;
  onOpenPost: (videoId: string) => void;
  onMessageCreator?: () => void;
  isPhoneFrame: boolean;
}

export function CreatorProfileScreen({
  zunoId,
  name,
  handle,
  avatar,
  bio,
  role,
  blueTickActive,
  followersCount,
  creatorPosts,
  isFollowing,
  onBack,
  onToggleFollow,
  onOpenPost,
  onMessageCreator,
  isPhoneFrame,
}: CreatorProfileScreenProps) {
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2200);
  };

  const totalLikesCount = creatorPosts.reduce(
    (sum, p) => sum + Math.max(0, p.likesCount || 0),
    0
  );

  const handleShareCreator = async () => {
    const shareUrl = window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${name} on ZUNO`,
          text: `Check out ${name} (ID: ${zunoId}) on ZUNO`,
          url: shareUrl,
        });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast(`${name}'s ZUNO link copied!`);
        return;
      }
    } catch {
      // Ignore cancel or clipboard restriction
    }
    showToast('Ready to share ZUNO profile');
  };

  const displayHandle =
    handle && handle.trim().toLowerCase() !== name.trim().toLowerCase()
      ? handle
      : '';

  return (
    <div className="relative flex h-full flex-col overflow-y-auto px-4 pt-3 pb-6 lg:px-8 lg:pt-5 bg-[#05091A]">
      {/* Top Bar with Step-by-Step Back Button & Share */}
      <div className="flex items-center justify-between gap-2 pb-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <span className="text-sm font-bold text-white truncate max-w-[200px]">
          {name}
        </span>

        <button
          type="button"
          onClick={() => void handleShareCreator()}
          aria-label="Share creator profile"
          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Share2 className="h-4 w-4" />
        </button>
      </div>

      {/* Creator Profile Hero */}
      <div className="flex flex-col items-center text-center pb-5 border-b border-slate-800/80">
        <div className="relative h-24 w-24 rounded-full p-[3px] bg-gradient-to-tr from-[#8B5CF6] via-[#6366F1] to-[#00E5FF] shadow-lg shadow-[#8B5CF6]/25">
          <MediaImage
            src={avatar || ASSETS.creatorAvatar}
            alt={name}
            className="h-full w-full rounded-full object-cover border-2 border-[#05091A]"
          />
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5">
          <h1 className="text-xl font-bold text-white">{name}</h1>
          {(blueTickActive || role === 'owner') && (
            <BadgeCheck
              className="h-4 w-4 fill-[#00E5FF] text-[#05091A]"
              aria-label="Verified Blue Tick"
            />
          )}
        </div>

        {displayHandle && (
          <p className="text-xs font-medium text-slate-400 mt-0.5">{displayHandle}</p>
        )}

        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(zunoId);
            showToast(`ZUNO ID ${zunoId} copied!`);
          }}
          className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#00E5FF] hover:text-white cursor-pointer"
        >
          <span>ID: {zunoId}</span>
          <Copy className="h-3 w-3" />
        </button>

        {/* 3-Column Real Stats */}
        <div className="mt-4 grid w-full max-w-xs grid-cols-3 gap-2">
          <div className="rounded-xl py-1.5">
            <p className="font-mono text-base font-bold text-white tabular-nums">
              {creatorPosts.length}
            </p>
            <p className="text-[11px] text-slate-400">Posts</p>
          </div>
          <div className="rounded-xl py-1.5">
            <p className="font-mono text-base font-bold text-white tabular-nums">
              {followersCount.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-400">Followers</p>
          </div>
          <div className="rounded-xl py-1.5">
            <p className="font-mono text-base font-bold text-white tabular-nums">
              {totalLikesCount.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-400">Likes</p>
          </div>
        </div>

        {/* Follow & Message Actions */}
        <div className="mt-3.5 flex items-center justify-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onToggleFollow}
            className={`min-h-[40px] px-5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              isFollowing
                ? 'bg-[#121B42] border border-slate-700 text-white hover:border-[#00E5FF]'
                : 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A] hover:opacity-95'
            }`}
          >
            {isFollowing ? (
              <>
                <UserCheck className="h-3.5 w-3.5 text-[#00E5FF]" />
                Following
              </>
            ) : (
              <>
                <UserPlus className="h-3.5 w-3.5" />
                Follow
              </>
            )}
          </button>

          {onMessageCreator && (
            <button
              type="button"
              onClick={onMessageCreator}
              className="min-h-[40px] px-5 rounded-xl bg-[#121B42] border border-[#00E5FF]/50 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF]/15 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Message
            </button>
          )}
        </div>

        {bio && bio.trim() && (
          <p className="mt-3 max-w-sm text-xs text-slate-300 leading-relaxed">
            {bio.trim()}
          </p>
        )}
      </div>

      {/* Posts Section Header */}
      <div className="my-3.5 flex items-center gap-2 text-xs font-semibold text-[#00E5FF]">
        <Grid className="h-4 w-4" />
        <span>Videos &amp; Posts ({creatorPosts.length})</span>
      </div>

      {/* Creator Videos Grid */}
      {creatorPosts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-[#0A112C] p-8 text-center">
          <p className="text-sm font-semibold text-white">No posts yet</p>
          <p className="text-xs text-slate-400 mt-1">
            {name} hasn&apos;t uploaded any public videos yet.
          </p>
        </div>
      ) : (
        <div
          className={`grid gap-2.5 ${
            isPhoneFrame ? 'grid-cols-2' : 'grid-cols-3 lg:grid-cols-4'
          }`}
        >
          {creatorPosts.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => onOpenPost(post.id)}
              className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-[#0A112C] border border-slate-800/90 hover:border-[#00E5FF]/80 text-left cursor-pointer"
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
          ))}
        </div>
      )}

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-[#0A112C] border border-[#00E5FF]/60 px-4 py-2 text-xs font-semibold text-white shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
