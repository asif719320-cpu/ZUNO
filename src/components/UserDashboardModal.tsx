import {
  BarChart3,
  Eye,
  Film,
  Heart,
  Infinity as InfinityIcon,
  PlayCircle,
  X,
} from 'lucide-react';

interface UserDashboardModalProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  userHandle: string;
  activeVideosCount: number;
  totalViews: number;
  totalLikes: number;
  videosWatchedCount: number;
}

function formatStat(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export function UserDashboardModal({
  open,
  onClose,
  userName,
  userHandle,
  activeVideosCount,
  totalViews,
  totalLikes,
  videosWatchedCount,
}: UserDashboardModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-label="User and Viewer Dashboard"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/35 shadow-2xl shadow-[#8B5CF6]/20">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#060B22]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#00E5FF] to-[#8B5CF6] text-[#05091A]">
              <BarChart3 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">
                {userName} Dashboard
              </h2>
              <p className="text-xs text-[#00E5FF] truncate">
                {userHandle} · Creator &amp; Viewer Live Stats
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Primary Views & Likes Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#05091A] border border-[#00E5FF]/40 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Total Views</span>
                <Eye className="h-4 w-4 text-[#00E5FF]" />
              </div>
              <p className="font-mono text-2xl font-extrabold text-white tabular-nums">
                {formatStat(totalViews)}
              </p>
              <p className="text-[11px] text-slate-400">
                Live views across all uploaded posts
              </p>
            </div>

            <div className="rounded-2xl bg-[#05091A] border border-[#EC4899]/40 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Total Likes</span>
                <Heart className="h-4 w-4 text-[#EC4899]" />
              </div>
              <p className="font-mono text-2xl font-extrabold text-white tabular-nums">
                {formatStat(totalLikes)}
              </p>
              <p className="text-[11px] text-slate-400">
                Live likes across all uploaded posts
              </p>
            </div>
          </div>

          {/* Viewer Watched & Unlimited Saved Videos */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#121B42]/70 border border-slate-800 p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Videos Watched</span>
                <PlayCircle className="h-4 w-4 text-[#00E5FF]" />
              </div>
              <p className="font-mono text-xl font-bold text-white tabular-nums">
                {videosWatchedCount.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400">
                Viewer plays counted live
              </p>
            </div>

            <div className="rounded-2xl bg-[#121B42]/70 border border-[#00E5FF]/30 p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Saved Videos</span>
                <Film className="h-4 w-4 text-[#A78BFA]" />
              </div>
              <p className="font-mono text-xl font-bold text-white tabular-nums">
                {activeVideosCount.toLocaleString()}
              </p>
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00E5FF]">
                <InfinityIcon className="h-3.5 w-3.5" />
                Unlimited uploads kept
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
