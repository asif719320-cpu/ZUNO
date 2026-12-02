import { useEffect, useMemo, useRef, useState } from 'react';
import { BadgeCheck, Flame, Hash, Play, RefreshCw, Search, TrendingUp, X } from 'lucide-react';
import { ASSETS } from '../data/zunoData';
import { CreatorProfileTarget, ExploreCategory, UserRole, VideoPost } from '../types';
import { MediaImage } from './MediaImage';

interface ExploreCreatorItem {
  uid?: string;
  zunoId?: string;
  name: string;
  handle: string;
  avatar: string;
  role: UserRole;
  blueTickActive?: boolean;
}

interface ExploreScreenProps {
  videos: VideoPost[];
  creators?: ExploreCreatorItem[];
  onWatchVideo: (id: string) => void;
  onOpenCreatorProfile?: (target: CreatorProfileTarget) => void;
  isPhoneFrame: boolean;
  savedScrollTop?: number;
  onSaveScrollTop?: (scrollTop: number) => void;
  query?: string;
  onQueryChange?: (q: string) => void;
  selectedCategory?: ExploreCategory;
  onCategoryChange?: (c: ExploreCategory) => void;
  selectedHashtagId?: string | null;
  onHashtagIdChange?: (id: string | null) => void;
}

interface TrendingHashtag {
  id: string;
  tag: string;
  topic: string;
  category: Exclude<ExploreCategory, 'All'>;
  viewsLabel: string;
  growthLabel: string;
  matchKeyword: string;
}

const CATEGORIES: ExploreCategory[] = ['All', 'Music', 'Street', 'Design', 'Nightlife'];

const BASE_TRENDING_HASHTAGS: TrendingHashtag[] = [];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function ExploreScreen({
  videos,
  creators = [],
  onWatchVideo,
  onOpenCreatorProfile,
  isPhoneFrame,
  savedScrollTop,
  onSaveScrollTop,
  query: controlledQuery,
  onQueryChange,
  selectedCategory: controlledCategory,
  onCategoryChange,
  selectedHashtagId: controlledHashtagId,
  onHashtagIdChange,
}: ExploreScreenProps) {
  const [localQuery, setLocalQuery] = useState('');
  const [localSelectedCategory, setLocalSelectedCategory] =
    useState<ExploreCategory>('All');
  const [localSelectedHashtagId, setLocalSelectedHashtagId] = useState<string | null>(
    null
  );
  const [trendingHashtags, setTrendingHashtags] = useState<TrendingHashtag[]>([]);
  const [loadingTrends, setLoadingTrends] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const query = controlledQuery ?? localQuery;
  const setQuery = (q: string) => {
    if (onQueryChange) onQueryChange(q);
    else setLocalQuery(q);
  };

  const selectedCategory = controlledCategory ?? localSelectedCategory;
  const setSelectedCategory = (c: ExploreCategory) => {
    if (onCategoryChange) onCategoryChange(c);
    else setLocalSelectedCategory(c);
  };

  const selectedHashtagId =
    controlledHashtagId !== undefined ? controlledHashtagId : localSelectedHashtagId;
  const setSelectedHashtagId = (id: string | null) => {
    if (onHashtagIdChange) onHashtagIdChange(id);
    else setLocalSelectedHashtagId(id);
  };

  useEffect(() => {
    if (scrollRef.current && typeof savedScrollTop === 'number' && savedScrollTop > 0) {
      scrollRef.current.scrollTop = savedScrollTop;
    }
    // Restore only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Extract any user-published #hashtags from live feed videos and merge with popular topics
  useEffect(() => {
    let active = true;
    setLoadingTrends(true);

    const timer = window.setTimeout(() => {
      if (!active) return;

      const discoveredTags = new Map<string, TrendingHashtag>();
      BASE_TRENDING_HASHTAGS.forEach((item) => {
        discoveredTags.set(item.tag.toLowerCase(), item);
      });

      videos.forEach((video) => {
        const matches = video.caption.match(/#[a-zA-Z0-9_]+/g) || [];
        matches.forEach((rawTag) => {
          const normalized = rawTag.toLowerCase();
          if (!discoveredTags.has(normalized)) {
            discoveredTags.set(normalized, {
              id: `tag-live-${normalized.replace('#', '')}`,
              tag: rawTag,
              topic: `${video.category} · Community trend`,
              category: video.category,
              viewsLabel: video.viewsLabel,
              growthLabel: 'New',
              matchKeyword: normalized.replace('#', ''),
            });
          }
        });
      });

      const list = Array.from(discoveredTags.values());
      if (refreshTick > 0) {
        // Rotate slight ordering on manual refresh to reflect live topic updates
        const rotated = [...list.slice(1), list[0]].filter(Boolean);
        setTrendingHashtags(rotated);
      } else {
        setTrendingHashtags(list);
      }
      setLoadingTrends(false);
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [videos, refreshTick]);

  const activeHashtag = useMemo(
    () => trendingHashtags.find((t) => t.id === selectedHashtagId) || null,
    [trendingHashtags, selectedHashtagId]
  );

  const matchingCreators = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return creators.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q) ||
        (c.zunoId ? c.zunoId.toLowerCase().includes(q) : false)
    );
  }, [creators, query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return videos.filter((video) => {
      const matchesCategory =
        selectedCategory === 'All' || video.category === selectedCategory;
      if (!matchesCategory) return false;

      if (activeHashtag) {
        const kw = activeHashtag.matchKeyword.toLowerCase();
        const tagLower = activeHashtag.tag.toLowerCase();
        const matchesHashtag =
          video.category === activeHashtag.category ||
          video.title.toLowerCase().includes(kw) ||
          video.caption.toLowerCase().includes(kw) ||
          video.caption.toLowerCase().includes(tagLower);
        if (!matchesHashtag) return false;
      }

      if (!q) return true;
      return (
        video.title.toLowerCase().includes(q) ||
        video.caption.toLowerCase().includes(q) ||
        video.audioLabel.toLowerCase().includes(q) ||
        video.creatorHandle.toLowerCase().includes(q) ||
        video.creatorName.toLowerCase().includes(q) ||
        video.category.toLowerCase().includes(q)
      );
    });
  }, [videos, query, selectedCategory, activeHashtag]);

  const handleSelectHashtag = (item: TrendingHashtag) => {
    if (selectedHashtagId === item.id) {
      setSelectedHashtagId(null);
      return;
    }
    setSelectedHashtagId(item.id);
    setSelectedCategory(item.category);
  };

  return (
    <div
      ref={scrollRef}
      onScroll={(e) => onSaveScrollTop?.(e.currentTarget.scrollTop)}
      className="flex h-full flex-col overflow-y-auto px-4 pt-4 pb-6 lg:px-8 lg:pt-6"
    >
      <div className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-white">Explore</h1>
        <p className="text-xs text-slate-400 mt-1">
          Discover trending hashtags, music sessions, and creator showcases
        </p>
      </div>

      {/* Search Bar */}
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search creators, #hashtags, topics, or sounds"
          aria-label="Search videos"
          className="w-full min-h-[44px] rounded-2xl bg-[#0C1228] border border-slate-800 pl-10 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-[#00E5FF] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Matching Creator IDs when searching */}
      {matchingCreators.length > 0 && (
        <section aria-label="Matching ZUNO Creators" className="mb-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            ZUNO Members ({matchingCreators.length})
          </p>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {matchingCreators.map((creator) => (
              <button
                key={creator.uid || creator.handle}
                type="button"
                onClick={() =>
                  onOpenCreatorProfile?.({
                    uid: creator.uid,
                    zunoId: creator.zunoId,
                    name: creator.name,
                    handle: creator.handle,
                    avatar: creator.avatar,
                  })
                }
                className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-slate-800 bg-[#0C1228] px-3 py-2 text-left hover:border-[#00E5FF] transition-colors cursor-pointer"
              >
                <MediaImage
                  src={creator.avatar || ASSETS.creatorAvatar}
                  alt={creator.name}
                  className="h-9 w-9 rounded-full object-cover border border-[#00E5FF]/40 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-white truncate max-w-[130px]">
                      {creator.name}
                    </span>
                    {(creator.blueTickActive || creator.role === 'owner') && (
                      <BadgeCheck className="h-3.5 w-3.5 fill-[#00E5FF] text-[#05091A] shrink-0" />
                    )}
                  </div>
                  <p className="text-[10px] font-mono text-[#00E5FF] truncate">
                    {creator.zunoId ? `ID: ${creator.zunoId}` : creator.handle}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Trending Hashtags Section */}
      <section aria-label="Trending Hashtags" className="mb-5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#121B42] border border-[#00E5FF]/40 text-[#00E5FF]">
              <Flame className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-white">Trending Hashtags</h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeHashtag && (
              <button
                type="button"
                onClick={() => {
                  setSelectedHashtagId(null);
                  setSelectedCategory('All');
                }}
                className="min-h-[30px] rounded-lg bg-[#121B42] border border-[#00E5FF]/40 px-2.5 text-[11px] font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/15 cursor-pointer"
              >
                Clear {activeHashtag.tag}
              </button>
            )}
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              aria-label="Refresh trending hashtags"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0C1228] border border-slate-800 text-slate-300 hover:border-[#00E5FF]/60 hover:text-[#00E5FF] transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingTrends ? 'animate-spin text-[#00E5FF]' : ''}`}
              />
            </button>
          </div>
        </div>

        {loadingTrends && trendingHashtags.length === 0 ? (
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="h-[82px] w-48 shrink-0 animate-pulse rounded-2xl bg-[#0C1228] border border-slate-800/80 p-3"
              />
            ))}
          </div>
        ) : (
          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1.5">
            {trendingHashtags.map((item) => {
              const isSelected = selectedHashtagId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectHashtag(item)}
                  aria-pressed={isSelected}
                  className={`group flex w-48 shrink-0 flex-col justify-between rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#121B42] border-[#00E5FF] shadow-lg shadow-[#00E5FF]/10'
                      : 'bg-[#0C1228] border-slate-800/90 hover:border-[#8B5CF6]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-white truncate">
                      <Hash className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />
                      <span className="truncate">{item.tag.replace(/^#/, '')}</span>
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-[#05091A] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#00E5FF] tabular-nums shrink-0">
                      <TrendingUp className="h-2.5 w-2.5" />
                      {item.growthLabel}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-400 line-clamp-1">
                    {item.topic}
                  </p>

                  <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-slate-300 tabular-nums">
                    <span className="text-[#A78BFA] font-sans font-semibold">
                      {item.category}
                    </span>
                    <span>{item.viewsLabel} views</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Category Tabs */}
      <div
        className="mb-5 flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Video categories"
      >
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSelectedCategory(category);
                if (activeHashtag && activeHashtag.category !== category && category !== 'All') {
                  setSelectedHashtagId(null);
                }
                if (category === 'All') {
                  setSelectedHashtagId(null);
                }
              }}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#070B19]'
                  : 'bg-[#0C1228] text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Video Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-[#0C1228] p-8 text-center">
          <p className="text-sm font-semibold text-white">No matching videos found</p>
          <p className="text-xs text-slate-400 mt-1 mb-4">
            Try clearing your search or switching to All categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
              setSelectedHashtagId(null);
            }}
            className="min-h-[40px] px-4 rounded-xl bg-[#00E5FF] text-xs font-semibold text-[#070B19] hover:bg-[#38ECFF] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          className={`grid gap-3.5 ${
            isPhoneFrame
              ? 'grid-cols-2'
              : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
          }`}
        >
          {filtered.map((video) => (
            <div
              key={video.id}
              className="group flex flex-col text-left rounded-2xl bg-[#0C1228] border border-slate-800/80 overflow-hidden hover:border-[#00E5FF]/60 transition-colors"
            >
              <button
                type="button"
                onClick={() => onWatchVideo(video.id)}
                className="flex flex-col text-left cursor-pointer"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#131C3B]">
                  {!video.thumbnail && video.videoUrl ? (
                    <video
                      src={video.videoUrl}
                      muted
                      playsInline
                      preload="metadata"
                      style={
                        video.filterStyle ? { filter: video.filterStyle } : undefined
                      }
                      className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                        video.filterClass || ''
                      }`}
                    />
                  ) : (
                    <MediaImage
                      src={video.thumbnail}
                      alt={video.title}
                      fallbackTitle={video.title}
                      style={
                        video.filterStyle ? { filter: video.filterStyle } : undefined
                      }
                      className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                        video.filterClass || ''
                      }`}
                    />
                  )}
                  {video.filterTint && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{ backgroundColor: video.filterTint }}
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#050814]/90 to-transparent" />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-mono text-white tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Play className="h-3 w-3 fill-current text-[#00E5FF]" />
                      {video.viewsLabel}
                    </span>
                    <span>{formatDuration(video.durationSec)}</span>
                  </div>
                </div>
                {(video.title || video.caption) && (
                  <div className="px-3 pt-3">
                    <h2 className="text-sm font-semibold text-white line-clamp-1">
                      {video.title || video.caption}
                    </h2>
                  </div>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenCreatorProfile?.({
                    uid: video.creatorUid,
                    name: video.creatorName || video.creatorHandle,
                    handle: video.creatorHandle,
                    avatar: video.creatorAvatar,
                  })
                }
                className={`px-3 pb-3 ${
                  video.title || video.caption ? 'pt-1' : 'pt-3'
                } text-left text-xs text-slate-400 hover:text-[#00E5FF] hover:underline truncate cursor-pointer`}
              >
                {video.creatorName || video.creatorHandle}
                {video.creatorHandle && video.creatorHandle !== video.creatorName
                  ? ` · ${video.creatorHandle}`
                  : ''}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
