import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  Columns2,
  Gift,
  Heart,
  MessageCircle,
  Music,
  MoreVertical,
  Pause,
  Play,
  Plus,
  Search,
  Share2,
  Sparkles,
} from 'lucide-react';
import { CreatorProfileTarget, VideoPost } from '../types';
import { musicEngine } from '../utils/royaltyFreeAudio';
import { CommentSection } from './CommentSection';
import { GiftPickerSheet } from './GiftPickerSheet';
import { MediaImage } from './MediaImage';

interface HomeScreenProps {
  videos: VideoPost[];
  activeVideoId: string;
  onSelectVideo: (id: string) => void;
  likedIds: Set<string>;
  savedIds: Set<string>;
  followedHandles: Set<string>;
  followedUids?: Set<string>;
  currentUserUid?: string;
  verifiedHandles?: Set<string>;
  defaultAutoCaptions: boolean;
  onToggleLike: (id: string) => void;
  onToggleSave: (id: string) => void;
  onToggleFollow: (handle: string, creatorUid?: string) => void;
  onAddComment: (videoId: string, text: string) => void;
  onStartDuet: (video: VideoPost) => void;
  onOpenCreatorProfile?: (target: CreatorProfileTarget) => void;
  userCoins: number;
  isUnlimitedCoins?: boolean;
  userWalletPkr: number;
  onTopUpWalletPkr: (amountPkr: number, method: string) => void;
  onBuyCoins: (coins: number, method: string) => { ok: boolean; error?: string };
  onOpenBuyCoins: () => void;
  onSendGift: (
    recipientHandle: string,
    giftName: string,
    unitCoins: number,
    comboCount: number
  ) => boolean;
  onTrackView?: (videoId: string) => void;
  onHydrateVideo?: (video: VideoPost) => void;
  onLoadComments?: (videoId: string) => void;
  onOpenExplore: () => void;
  onGoToCreate?: () => void;
  feedMode?: 'foryou' | 'following';
  onFeedModeChange?: (mode: 'foryou' | 'following') => void;
  commentsOpen?: boolean;
  onCommentsOpenChange?: (open: boolean) => void;
  giftOpen?: boolean;
  onGiftOpenChange?: (open: boolean) => void;
  savedScrollTop?: number;
  onSaveScrollTop?: (scrollTop: number) => void;
  isPhoneFrame: boolean;
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function HomeScreen({
  videos,
  activeVideoId,
  onSelectVideo,
  likedIds,
  savedIds,
  followedHandles,
  followedUids,
  currentUserUid,
  verifiedHandles,
  defaultAutoCaptions,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onAddComment,
  onStartDuet,
  onOpenCreatorProfile,
  userCoins,
  isUnlimitedCoins = false,
  userWalletPkr,
  onTopUpWalletPkr,
  onBuyCoins,
  onOpenBuyCoins,
  onSendGift,
  onTrackView,
  onHydrateVideo,
  onLoadComments,
  onOpenExplore,
  onGoToCreate,
  feedMode: controlledFeedMode,
  onFeedModeChange,
  commentsOpen: controlledCommentsOpen,
  onCommentsOpenChange,
  giftOpen: controlledGiftOpen,
  onGiftOpenChange,
  savedScrollTop,
  onSaveScrollTop,
  isPhoneFrame,
}: HomeScreenProps) {
  const [localFeedMode, setLocalFeedMode] = useState<'foryou' | 'following'>('foryou');
  const feedMode = controlledFeedMode ?? localFeedMode;
  const setFeedMode = (mode: 'foryou' | 'following') => {
    if (onFeedModeChange) onFeedModeChange(mode);
    else setLocalFeedMode(mode);
  };

  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [localCommentsOpen, setLocalCommentsOpen] = useState(false);
  const commentsOpen = controlledCommentsOpen ?? localCommentsOpen;
  const setCommentsOpen = (open: boolean) => {
    if (onCommentsOpenChange) onCommentsOpenChange(open);
    else setLocalCommentsOpen(open);
  };

  const [localGiftOpen, setLocalGiftOpen] = useState(false);
  const giftOpen = controlledGiftOpen ?? localGiftOpen;
  const setGiftOpen = (open: boolean) => {
    if (onGiftOpenChange) onGiftOpenChange(open);
    else setLocalGiftOpen(open);
  };

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [giftBurst, setGiftBurst] = useState<string | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState<number | null>(null);
  const [shareBonus, setShareBonus] = useState<Record<string, number>>({});
  const [actionMenuVideoId, setActionMenuVideoId] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const customAudioRef = useRef<HTMLAudioElement | null>(null);
  const internalSelectedIdRef = useRef<string | null>(null);
  const initialScrollAppliedRef = useRef(false);

  const visibleVideos =
    feedMode === 'following'
      ? videos.filter(
          (v) =>
            v.isFollowingFeed ||
            (v.creatorUid && followedUids?.has(v.creatorUid)) ||
            followedHandles.has(v.creatorHandle) ||
            followedHandles.has(v.creatorName)
        )
      : videos;

  const fallbackPool = visibleVideos.length > 0 ? visibleVideos : videos;
  const currentIndex = Math.max(
    0,
    fallbackPool.findIndex((v) => v.id === activeVideoId)
  );
  const currentVideo = fallbackPool[currentIndex] || fallbackPool[0];
  const hasPlayableVideo = Boolean(
    currentVideo?.videoUrl && currentVideo.mediaType !== 'photo'
  );

  const trackViewRef = useRef(onTrackView);
  trackViewRef.current = onTrackView;
  const hydrateVideoRef = useRef(onHydrateVideo);
  hydrateVideoRef.current = onHydrateVideo;
  const loadCommentsRef = useRef(onLoadComments);
  loadCommentsRef.current = onLoadComments;
  const selectVideoRef = useRef(onSelectVideo);
  selectVideoRef.current = onSelectVideo;
  const saveScrollRef = useRef(onSaveScrollTop);
  saveScrollRef.current = onSaveScrollTop;
  const sessionViewedRef = useRef<Set<string>>(new Set());

  // Restore saved scroll position or scroll to externally selected video on mount / change
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !currentVideo) return;

    if (!initialScrollAppliedRef.current) {
      initialScrollAppliedRef.current = true;
      if (typeof savedScrollTop === 'number' && savedScrollTop > 0) {
        container.scrollTop = savedScrollTop;
        return;
      }
      const slide = slideRefs.current.get(currentVideo.id);
      if (slide) {
        container.scrollTop = slide.offsetTop;
      }
      return;
    }

    if (internalSelectedIdRef.current === activeVideoId) {
      internalSelectedIdRef.current = null;
      return;
    }

    const slide = slideRefs.current.get(activeVideoId);
    if (slide) {
      slide.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [activeVideoId, currentVideo, savedScrollTop]);

  // Smooth IntersectionObserver to switch active video as the user scrolls vertically
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || fallbackPool.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestId: string | null = null;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            if (entry.intersectionRatio > bestRatio) {
              bestRatio = entry.intersectionRatio;
              bestId = (entry.target as HTMLElement).dataset.videoId || null;
            }
          }
        }
        if (bestId && bestId !== activeVideoId) {
          internalSelectedIdRef.current = bestId;
          selectVideoRef.current(bestId);
        }
      },
      {
        root: container,
        threshold: [0.55, 0.75, 0.95],
      }
    );

    fallbackPool.forEach((item) => {
      const el = slideRefs.current.get(item.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [fallbackPool, activeVideoId]);

  useEffect(() => {
    setElapsedSec(0);
    setVideoDurationSec(null);
    setIsPlaying(true);
  }, [currentVideo?.id, hasPlayableVideo]);

  // Pre-hydrate current video + next 2 upcoming videos in background for fast scrolling
  useEffect(() => {
    const targets = [
      fallbackPool[currentIndex],
      fallbackPool[currentIndex + 1],
      fallbackPool[currentIndex + 2],
    ];
    for (const target of targets) {
      if (
        target &&
        target.mediaType === 'video' &&
        !target.videoUrl &&
        (target.chunkCount ?? 0) > 0
      ) {
        hydrateVideoRef.current?.(target);
      }
    }
  }, [currentIndex, fallbackPool]);

  useEffect(() => {
    if (!isPlaying || !currentVideo?.id) return;
    if (elapsedSec < 2) return;
    if (sessionViewedRef.current.has(currentVideo.id)) return;
    sessionViewedRef.current.add(currentVideo.id);
    trackViewRef.current?.(currentVideo.id);
  }, [isPlaying, elapsedSec, currentVideo?.id]);

  useEffect(() => {
    if (commentsOpen && currentVideo?.id) {
      loadCommentsRef.current?.(currentVideo.id);
    }
  }, [commentsOpen, currentVideo?.id]);

  useEffect(() => {
    const el = activeVideoRef.current;
    if (!el || !hasPlayableVideo) return;
    if (isPlaying) {
      el.muted = false;
      el.volume = 1;
      el.play().catch(() => {
        // Browser may block unmuted autoplay before first user gesture; play visual stream and unmute on first touch/click
        el.muted = true;
        el.play().catch(() => {});
      });
    } else {
      el.pause();
    }
  }, [isPlaying, hasPlayableVideo, currentVideo?.id, currentVideo?.videoUrl]);

  useEffect(() => {
    const unlockMediaOnGesture = () => {
      musicEngine.unlock();
      if (!isPlaying) return;
      const vid = activeVideoRef.current;
      if (vid) {
        vid.muted = false;
        vid.volume = 1;
        if (vid.paused) {
          void vid.play().catch(() => {});
        }
      }
      if (currentVideo?.audioCustomUrl && customAudioRef.current && customAudioRef.current.paused) {
        void customAudioRef.current.play().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', unlockMediaOnGesture, { passive: true });
    window.addEventListener('touchstart', unlockMediaOnGesture, { passive: true });
    window.addEventListener('keydown', unlockMediaOnGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockMediaOnGesture);
      window.removeEventListener('touchstart', unlockMediaOnGesture);
      window.removeEventListener('keydown', unlockMediaOnGesture);
    };
  }, [isPlaying, currentVideo?.id, currentVideo?.audioCustomUrl]);

  useEffect(() => {
    if (isPlaying && currentVideo?.audioTrackId) {
      if (customAudioRef.current) customAudioRef.current.pause();
      musicEngine.start(currentVideo.audioTrackId, 0.25);
    } else if (isPlaying && currentVideo?.audioCustomUrl && customAudioRef.current) {
      musicEngine.stop();
      customAudioRef.current.src = currentVideo.audioCustomUrl;
      customAudioRef.current.loop = true;
      customAudioRef.current.muted = false;
      customAudioRef.current.volume = 1;
      void customAudioRef.current.play().catch(() => {});
    } else {
      musicEngine.stop();
      if (customAudioRef.current) customAudioRef.current.pause();
    }
    return () => {
      musicEngine.stop();
    };
  }, [
    isPlaying,
    currentVideo?.id,
    currentVideo?.audioTrackId,
    currentVideo?.audioCustomUrl,
  ]);

  useEffect(() => {
    if (!isPlaying || !currentVideo || hasPlayableVideo) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => (prev + 1 >= currentVideo.durationSec ? 0 : prev + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, currentVideo, hasPlayableVideo]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2200);
  };

  const handleShareVideo = async (target: VideoPost | undefined = currentVideo) => {
    if (!target) return;
    const shareUrlObj = new URL(window.location.href);
    shareUrlObj.searchParams.set('video', target.id);
    const shareUrl = shareUrlObj.toString();

    const shareData: ShareData = {
      title: target.title || target.creatorName || target.creatorHandle,
      text: target.title
        ? `${target.creatorName || target.creatorHandle}: ${target.title}`
        : `${target.creatorName || target.creatorHandle}`,
      url: shareUrl,
    };

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(shareData);
        setShareBonus((prev) => ({
          ...prev,
          [target.id]: (prev[target.id] || 0) + 1,
        }));
        showToast('Video shared');
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareBonus((prev) => ({
          ...prev,
          [target.id]: (prev[target.id] || 0) + 1,
        }));
        showToast('Video URL copied to clipboard');
        return;
      }
    } catch {
      // Fallback toast below if clipboard permission denied in iframe
    }

    showToast('Share URL ready');
  };

  if (!currentVideo) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center bg-[#05091A]">
        <div className="max-w-xs rounded-3xl bg-[#0A112C] border border-[#38BDF8]/25 p-6 space-y-4 shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#121B42] border border-[#00E5FF]/40 text-[#00E5FF]">
            <Sparkles className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white">No Videos Yet</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your feed is completely clean. Record or upload your first video to get started.
            </p>
          </div>
          {onGoToCreate && (
            <button
              type="button"
              onClick={onGoToCreate}
              className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-xs font-bold text-[#05091A] hover:opacity-95 cursor-pointer"
            >
              Create Video
            </button>
          )}
        </div>
      </div>
    );
  }

  const displayCommentsCount = Math.max(
    currentVideo.commentsCount || 0,
    currentVideo.comments.length
  );

  return (
    <div
      className={`relative flex h-full w-full ${
        isPhoneFrame ? 'flex-col' : 'flex-col lg:flex-row lg:gap-6 lg:p-6'
      }`}
    >
      {/* Primary Vertical Snap-Scrolling Video Stage */}
      <div
        className={`relative flex-1 overflow-hidden bg-[#05091A] ${
          isPhoneFrame
            ? 'h-full w-full'
            : 'mx-auto h-full w-full max-w-[440px] lg:mx-0 lg:max-w-[420px] lg:rounded-3xl lg:border lg:border-[#38BDF8]/25 lg:shadow-2xl lg:shadow-[#8B5CF6]/15'
        }`}
      >
        {/* Top Feed Overlay: For You | Following | Explore + Search (clean below For You) */}
        <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 pt-3 pb-7 bg-gradient-to-b from-[#05091A]/85 via-[#05091A]/40 to-transparent">
          <div className="w-10" aria-hidden="true" />

          <div
            className="pointer-events-auto flex items-center gap-5"
            role="tablist"
            aria-label="Home video feed"
          >
            <button
              type="button"
              role="tab"
              aria-selected={feedMode === 'foryou'}
              onClick={() => setFeedMode('foryou')}
              className={`relative pb-1.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                feedMode === 'foryou' ? 'text-white' : 'text-slate-300/80 hover:text-white'
              }`}
            >
              For You
              {feedMode === 'foryou' && (
                <span className="absolute bottom-0 left-1 right-1 h-0.5 rounded-full bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6]" />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={feedMode === 'following'}
              onClick={() => setFeedMode('following')}
              className={`relative pb-1.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                feedMode === 'following' ? 'text-white' : 'text-slate-300/80 hover:text-white'
              }`}
            >
              Following
              {feedMode === 'following' && (
                <span className="absolute bottom-0 left-1 right-1 h-0.5 rounded-full bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6]" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenExplore}
              className="pb-1.5 text-sm font-semibold text-slate-300/80 hover:text-[#00E5FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explore
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenExplore}
            aria-label="Search Explore"
            className="pointer-events-auto flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-white hover:text-[#00E5FF] transition-colors cursor-pointer"
          >
            <Search className="h-5 w-5 drop-shadow" />
          </button>
        </div>

        {/* Smooth Vertical Snap Scroll Feed */}
        <div
          ref={scrollContainerRef}
          onScroll={(e) => saveScrollRef.current?.(e.currentTarget.scrollTop)}
          className="h-full w-full overflow-y-auto snap-y snap-mandatory overscroll-y-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="Vertical video feed"
        >
          {fallbackPool.map((item, idx) => {
            const isActiveSlide = item.id === currentVideo.id;
            const shouldMountVideo =
              Math.abs(idx - currentIndex) <= 1 &&
              Boolean(item.videoUrl && item.mediaType !== 'photo');
            const isLiked = likedIds.has(item.id);
            const isSaved = savedIds.has(item.id);
            const isFollowing = Boolean(
              (item.creatorUid && followedUids?.has(item.creatorUid)) ||
                followedHandles.has(item.creatorHandle) ||
                followedHandles.has(item.creatorName)
            );
            const displayLikes = Math.max(0, item.likesCount);
            const itemCommentsCount = Math.max(
              item.commentsCount || 0,
              item.comments.length
            );
            const effectiveDuration = Math.max(
              1,
              isActiveSlide ? videoDurationSec ?? item.durationSec : item.durationSec
            );
            const itemElapsed = isActiveSlide ? elapsedSec : 0;
            const progressPct = Math.min(100, (itemElapsed / effectiveDuration) * 100);

            const captionPool =
              item.captions && item.captions.length > 0 ? item.captions : [item.caption];
            const activeCaptionIndex =
              Math.floor((itemElapsed / effectiveDuration) * captionPool.length) %
              captionPool.length;
            const activeCaptionLine = captionPool[activeCaptionIndex];

            return (
              <div
                key={item.id}
                data-video-id={item.id}
                ref={(el) => {
                  if (el) slideRefs.current.set(item.id, el);
                  else slideRefs.current.delete(item.id);
                }}
                className="relative h-full w-full shrink-0 snap-start snap-always overflow-hidden bg-[#05091A]"
              >
                {/* Interactive Video Frame (Single or Split-Screen Duet) */}
                <button
                  type="button"
                  onClick={() => {
                    if (isActiveSlide) setIsPlaying((prev) => !prev);
                    else onSelectVideo(item.id);
                  }}
                  aria-label={isActiveSlide && isPlaying ? 'Pause video' : 'Play video'}
                  className="relative block h-full w-full text-left focus:outline-none cursor-pointer"
                >
                  {item.duetSource ? (
                    <div className="grid h-full w-full grid-cols-2">
                      <div className="relative h-full w-full overflow-hidden">
                        {shouldMountVideo ? (
                          <video
                            ref={isActiveSlide ? activeVideoRef : undefined}
                            src={item.videoUrl}
                            poster={item.thumbnail || undefined}
                            autoPlay={isActiveSlide}
                            loop
                            muted={!isActiveSlide}
                            playsInline
                            preload="metadata"
                            style={
                              item.filterStyle ? { filter: item.filterStyle } : undefined
                            }
                            onLoadedMetadata={(e) => {
                              if (!isActiveSlide) return;
                              const dur = e.currentTarget.duration;
                              if (Number.isFinite(dur) && dur > 0) {
                                setVideoDurationSec(dur);
                              }
                            }}
                            onTimeUpdate={(e) => {
                              if (isActiveSlide) setElapsedSec(e.currentTarget.currentTime);
                            }}
                            className={`h-full w-full object-cover ${
                              item.filterClass || ''
                            } ${!isActiveSlide || isPlaying ? '' : 'brightness-90'}`}
                          />
                        ) : (
                          <MediaImage
                            src={item.thumbnail}
                            alt={item.title}
                            fallbackTitle={item.title}
                            style={
                              item.filterStyle ? { filter: item.filterStyle } : undefined
                            }
                            className={`h-full w-full object-cover ${
                              item.filterClass || ''
                            }`}
                          />
                        )}
                        {item.filterTint && (
                          <div
                            className="pointer-events-none absolute inset-0"
                            style={{ backgroundColor: item.filterTint }}
                          />
                        )}
                      </div>
                      <MediaImage
                        src={item.duetSource.thumbnail}
                        alt={item.duetSource.title}
                        fallbackTitle={item.duetSource.title}
                        className="h-full w-full object-cover border-l border-[#00E5FF]/40"
                      />
                    </div>
                  ) : shouldMountVideo ? (
                    <div className="relative h-full w-full overflow-hidden">
                      <video
                        ref={isActiveSlide ? activeVideoRef : undefined}
                        src={item.videoUrl}
                        poster={item.thumbnail || undefined}
                        autoPlay={isActiveSlide}
                        loop
                        muted={!isActiveSlide}
                        playsInline
                        preload="metadata"
                        style={item.filterStyle ? { filter: item.filterStyle } : undefined}
                        onLoadedMetadata={(e) => {
                          if (!isActiveSlide) return;
                          const dur = e.currentTarget.duration;
                          if (Number.isFinite(dur) && dur > 0) {
                            setVideoDurationSec(dur);
                          }
                        }}
                        onTimeUpdate={(e) => {
                          if (isActiveSlide) setElapsedSec(e.currentTarget.currentTime);
                        }}
                        className={`h-full w-full object-cover ${
                          item.filterClass || ''
                        } ${!isActiveSlide || isPlaying ? '' : 'brightness-90'}`}
                      />
                      {item.filterTint && (
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{ backgroundColor: item.filterTint }}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="relative h-full w-full overflow-hidden">
                      <MediaImage
                        src={item.thumbnail}
                        alt={item.title}
                        fallbackTitle={item.title}
                        style={item.filterStyle ? { filter: item.filterStyle } : undefined}
                        className={`h-full w-full object-cover transition-transform duration-500 ${
                          item.filterClass || ''
                        } ${isActiveSlide && !isPlaying ? 'brightness-90' : ''}`}
                      />
                      {item.filterTint && (
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{ backgroundColor: item.filterTint }}
                        />
                      )}
                    </div>
                  )}

                  {item.mediaType === 'video' &&
                    !item.videoUrl &&
                    (item.chunkCount ?? 0) > 0 && (
                      <span className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 rounded-full bg-[#05091A]/85 border border-[#00E5FF]/50 px-3 py-1 text-[11px] font-semibold text-[#00E5FF] backdrop-blur-md">
                        Loading video...
                      </span>
                    )}

                  {isActiveSlide && !isPlaying && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0A112C]/85 border border-[#00E5FF]/60 text-[#00E5FF] backdrop-blur-md">
                        <Play className="h-7 w-7 translate-x-0.5 fill-current" />
                      </span>
                    </span>
                  )}
                </button>

                {/* Right-Side Action Column (Avatar+Follow, Heart, Comment, Share, Duet, Gift, Save) */}
                <div className="absolute right-3 bottom-16 z-20 flex flex-col items-center gap-2.5">
                  <div className="relative mb-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCreatorProfile?.({
                          uid: item.creatorUid,
                          name: item.creatorName || item.creatorHandle,
                          handle: item.creatorHandle,
                          avatar: item.creatorAvatar,
                        });
                      }}
                      aria-label={`Open ${item.creatorName || item.creatorHandle} profile`}
                      className="block h-12 w-12 rounded-full p-[2px] bg-gradient-to-tr from-[#8B5CF6] to-[#00E5FF] hover:scale-105 transition-transform cursor-pointer"
                    >
                      <MediaImage
                        src={item.creatorAvatar}
                        alt={item.creatorName}
                        className="h-full w-full rounded-full object-cover border border-[#05091A]"
                      />
                    </button>
                    {(!currentUserUid || !item.creatorUid || item.creatorUid !== currentUserUid) && (
                      <button
                        type="button"
                        onClick={() => onToggleFollow(item.creatorHandle, item.creatorUid)}
                        aria-label={isFollowing ? 'Unfollow creator' : 'Follow creator'}
                        className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 flex h-5 w-5 items-center justify-center rounded-full border border-[#05091A] text-white text-[10px] font-bold transition-colors cursor-pointer ${
                          isFollowing
                            ? 'bg-[#00E5FF] text-[#05091A]'
                            : 'bg-gradient-to-r from-[#8B5CF6] to-[#EC4899]'
                        }`}
                      >
                        {isFollowing ? '✓' : <Plus className="h-3 w-3 stroke-[3]" />}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleLike(item.id)}
                    aria-label={isLiked ? 'Unlike video' : 'Like video'}
                    className="flex flex-col items-center gap-0.5 min-w-[40px] cursor-pointer group"
                  >
                    <Heart
                      className={`h-6 w-6 drop-shadow transition-transform group-active:scale-90 ${
                        isLiked
                          ? 'fill-[#EC4899] text-[#EC4899]'
                          : 'fill-white/95 text-white'
                      }`}
                    />
                    <span className="font-mono text-[10px] font-semibold text-white tabular-nums drop-shadow">
                      {formatCompact(displayLikes)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isActiveSlide) onSelectVideo(item.id);
                      setCommentsOpen(true);
                    }}
                    aria-label="Open comments"
                    className="flex flex-col items-center gap-0.5 min-w-[44px] cursor-pointer group"
                  >
                    <MessageCircle className="h-6 w-6 fill-white/95 text-white drop-shadow transition-transform group-active:scale-90" />
                    <span className="font-mono text-[11px] font-semibold text-white tabular-nums drop-shadow">
                      {formatCompact(itemCommentsCount)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareVideo(item)}
                    aria-label="Share video"
                    className="flex flex-col items-center gap-0.5 min-w-[44px] cursor-pointer group"
                  >
                    <Share2 className="h-5 w-5 text-white drop-shadow transition-transform group-active:scale-90" />
                    <span className="font-mono text-[11px] font-semibold text-white tabular-nums drop-shadow">
                      {formatCompact(shareBonus[item.id] || 0)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartDuet(item)}
                    aria-label="Duet with this video"
                    className="flex flex-col items-center gap-0.5 min-w-[44px] cursor-pointer group"
                  >
                    <Columns2 className="h-6 w-6 text-white drop-shadow transition-transform group-active:scale-90" />
                    <span className="text-[10px] font-semibold text-white drop-shadow">Duet</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isActiveSlide) onSelectVideo(item.id);
                      setGiftOpen(true);
                    }}
                    aria-label="Send gift"
                    className="flex flex-col items-center gap-0.5 min-w-[44px] cursor-pointer group"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#EC4899] text-white shadow-lg shadow-[#8B5CF6]/40 transition-transform group-active:scale-90">
                      <Gift className="h-5 w-5" />
                    </span>
                    <span className="text-[10px] font-semibold text-white drop-shadow">Gift</span>
                  </button>

                  <div className="relative flex flex-col items-center">
                    <button
                      type="button"
                      onClick={() => setActionMenuVideoId((id) => id === item.id ? null : item.id)}
                      aria-label="More video actions"
                      aria-expanded={actionMenuVideoId === item.id}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/60"
                    >
                      <MoreVertical className="h-6 w-6" />
                    </button>
                    {actionMenuVideoId === item.id && (
                      <div className="absolute right-10 bottom-0 z-40 min-w-40 overflow-hidden rounded-xl border border-white/15 bg-[#0A112C]/95 py-1 text-left shadow-xl backdrop-blur-md">
                        <button
                          type="button"
                          onClick={() => { onToggleSave(item.id); setActionMenuVideoId(null); }}
                          className="block w-full px-4 py-2.5 text-left text-xs font-semibold text-white hover:bg-white/10"
                        >
                          {isSaved ? 'Remove from Saved' : 'Save video'}
                        </button>
                        <button
                          type="button"
                          onClick={() => { onStartDuet(item); setActionMenuVideoId(null); }}
                          className="block w-full px-4 py-2.5 text-left text-xs font-semibold text-white hover:bg-white/10"
                        >
                          Duet
                        </button>
                        <button
                          type="button"
                          onClick={() => { void handleShareVideo(item); setActionMenuVideoId(null); }}
                          className="block w-full px-4 py-2.5 text-left text-xs font-semibold text-white hover:bg-white/10"
                        >
                          Share
                        </button>
                        <div className="border-t border-white/10 px-4 py-2.5 text-xs text-slate-500">
                          Repost — coming soon
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Default Auto-Captions if enabled in settings */}
                {defaultAutoCaptions && isActiveSlide && activeCaptionLine && (
                  <div className="pointer-events-none absolute inset-x-12 bottom-36 z-20 flex justify-center">
                    <span className="rounded-xl bg-[#05091A]/85 border border-[#00E5FF]/35 px-3.5 py-1.5 text-center text-xs font-semibold text-white backdrop-blur-md shadow-lg">
                      {activeCaptionLine}
                    </span>
                  </div>
                )}

                {/* Bottom Metadata Scrim */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#050814]/95 via-[#050814]/65 to-transparent pt-20 pb-3 px-4">
                  <div className="pointer-events-auto pr-16">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCreatorProfile?.({
                          uid: item.creatorUid,
                          name: item.creatorName || item.creatorHandle,
                          handle: item.creatorHandle,
                          avatar: item.creatorAvatar,
                        })
                      }
                      aria-label={`View ${item.creatorName || item.creatorHandle} ID`}
                      className="flex items-center gap-1.5 mb-1 flex-wrap text-left hover:underline cursor-pointer"
                    >
                      <span className="text-sm font-bold text-white drop-shadow hover:text-[#00E5FF] transition-colors">
                        {item.creatorName || item.creatorHandle}
                      </span>
                      {(!verifiedHandles || verifiedHandles.has(item.creatorHandle)) && (
                        <BadgeCheck className="h-4 w-4 fill-[#00E5FF] text-[#05091A] shrink-0" />
                      )}
                      {item.creatorHandle &&
                        item.creatorHandle !== item.creatorName && (
                          <span className="text-xs font-medium text-slate-300/90 drop-shadow">
                            {item.creatorHandle}
                          </span>
                        )}
                    </button>

                    {(item.title || item.caption) && (
                      <p className="text-xs text-slate-100 leading-relaxed line-clamp-2 mb-1.5">
                        {item.title}
                        {item.title && item.caption && <span aria-hidden="true"> · </span>}
                        {item.caption}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-200">
                      <div className="flex items-center gap-2 min-w-0">
                        {item.audioLabel ? (
                          <span className="inline-flex items-center gap-1.5 text-[#00E5FF] font-medium truncate">
                            <Music className="h-3 w-3 shrink-0" />
                            <span className="truncate">{item.audioLabel}</span>
                          </span>
                        ) : null}
                      </div>
                      <span className="font-mono tabular-nums text-slate-300 shrink-0">
                        {formatSec(itemElapsed)} / {formatSec(effectiveDuration)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full bg-gradient-to-r from-[#8B5CF6] via-[#6366F1] to-[#00E5FF] transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <audio ref={customAudioRef} className="hidden" />

        {/* Toast Notification */}
        {toastMsg && (
          <div className="absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-xl bg-[#0A112C]/95 border border-[#00E5FF]/60 px-4 py-2 text-xs font-semibold text-[#00E5FF] shadow-lg whitespace-nowrap">
            {toastMsg}
          </div>
        )}

        {/* Comments Bottom Sheet */}
        {commentsOpen && (
          <div
            className="absolute inset-0 z-30 flex flex-col justify-end bg-black/60 backdrop-blur-xs"
            role="dialog"
            aria-label="Video comments"
          >
            <CommentSection
              variant="sheet"
              comments={currentVideo.comments}
              totalCount={displayCommentsCount}
              onAddComment={(text) => onAddComment(currentVideo.id, text)}
              onClose={() => setCommentsOpen(false)}
              onOpenCreatorProfile={onOpenCreatorProfile}
            />
          </div>
        )}

        {/* Floating Gift Celebration Burst */}
        {giftBurst && (
          <div className="pointer-events-none absolute top-28 left-1/2 z-30 -translate-x-1/2 animate-bounce rounded-2xl bg-gradient-to-r from-[#8B5CF6] via-[#EC4899] to-[#00E5FF] p-[1.5px] shadow-xl shadow-[#EC4899]/35">
            <div className="flex items-center gap-2 rounded-[14px] bg-[#060B22]/95 px-4 py-2 text-xs font-bold text-white whitespace-nowrap">
              <Gift className="h-4 w-4 text-[#00E5FF]" />
              <span>{giftBurst}</span>
            </div>
          </div>
        )}

        {/* Gift Picker Sheet */}
        <GiftPickerSheet
          open={giftOpen}
          recipientHandle={currentVideo.creatorHandle}
          userCoins={userCoins}
          isUnlimitedCoins={isUnlimitedCoins}
          userWalletPkr={userWalletPkr}
          onClose={() => setGiftOpen(false)}
          onTopUpWalletPkr={onTopUpWalletPkr}
          onBuyCoins={onBuyCoins}
          onOpenBuyCoins={onOpenBuyCoins}
          onSendGift={(recipient, giftName, unitCoins, combo) => {
            const ok = onSendGift(recipient, giftName, unitCoins, combo);
            if (ok) {
              setGiftBurst(`${combo}x ${giftName} → ${recipient}`);
              window.setTimeout(() => setGiftBurst(null), 2600);
            }
            return ok;
          }}
          onNotify={showToast}
        />
      </div>

      {/* Desktop Companion Panel */}
      {!isPhoneFrame && (
        <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:gap-5 lg:overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
            <div>
              <h1 className="text-xl font-bold text-white">Up Next on Home</h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Scroll or select any video to preview in the ZUNO player
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleShareVideo(currentVideo)}
                aria-label="Share current video URL"
                className="inline-flex items-center gap-2 rounded-xl bg-[#121B42] border border-[#00E5FF]/40 px-3.5 py-2 text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/15 transition-colors cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#121B42] border border-[#38BDF8]/30 px-4 py-2 text-xs font-semibold text-slate-100 hover:border-[#00E5FF] transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5 text-[#00E5FF]" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-[#00E5FF]" />
                )}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {fallbackPool.map((item) => {
              const selected = item.id === currentVideo.id;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectVideo(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectVideo(item.id);
                    }
                  }}
                  className={`flex items-center gap-3 rounded-2xl p-2.5 text-left transition-colors border cursor-pointer ${
                    selected
                      ? 'bg-[#121B42] border-[#00E5FF]/80'
                      : 'bg-[#0A112C]/90 border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl">
                    <MediaImage
                      src={item.thumbnail}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    {(item.title || item.caption) && (
                      <p className="text-sm font-semibold text-white truncate">
                        {item.title || item.caption}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCreatorProfile?.({
                          uid: item.creatorUid,
                          name: item.creatorName || item.creatorHandle,
                          handle: item.creatorHandle,
                          avatar: item.creatorAvatar,
                        });
                      }}
                      className="block max-w-full text-left text-xs text-slate-400 hover:text-[#00E5FF] hover:underline truncate mt-0.5 cursor-pointer"
                    >
                      {item.creatorName || item.creatorHandle}
                    </button>
                    <p className="font-mono text-[11px] text-slate-400 tabular-nums mt-1.5">
                      {formatSec(item.durationSec)} · {item.viewsLabel} views
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <CommentSection
            variant="panel"
            comments={currentVideo.comments}
            totalCount={displayCommentsCount}
            creatorHandle={currentVideo.creatorHandle}
            onAddComment={(text) => onAddComment(currentVideo.id, text)}
            onOpenCreatorProfile={onOpenCreatorProfile}
          />
        </div>
      )}
    </div>
  );
}
