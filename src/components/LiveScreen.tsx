import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Crown,
  Eye,
  Gift,
  Heart,
  Mic,
  MicOff,
  Radio,
  Send,
  ShieldAlert,
  Square,
  Star,
} from 'lucide-react';
import { ASSETS, INITIAL_LIVE_CHAT, LIVE_CHANNELS } from '../data/zunoData';
import { ExploreCategory, GiftSupporterRecord, LiveChatMessage } from '../types';
import { maskProhibitedText, moderateChatMessage } from '../utils/safetyModeration';
import { GiftPickerSheet } from './GiftPickerSheet';
import { MediaImage } from './MediaImage';

interface LiveScreenProps {
  isPhoneFrame: boolean;
  currentUserHandle?: string;
  userCoins: number;
  isUnlimitedCoins?: boolean;
  userWalletPkr: number;
  giftSupporters?: GiftSupporterRecord[];
  onTopUpWalletPkr: (amountPkr: number, method: string) => void;
  onBuyCoins: (coins: number, method: string) => { ok: boolean; error?: string };
  onOpenBuyCoins: () => void;
  onSendGift: (
    recipientHandle: string,
    giftName: string,
    unitCoins: number,
    comboCount: number
  ) => boolean;
  onBack?: () => void;
}

const STREAM_TOPICS: Exclude<ExploreCategory, 'All'>[] = [
  'Music',
  'Nightlife',
  'Design',
  'Street',
];

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function LiveScreen({
  isPhoneFrame,
  currentUserHandle = '@creator.zuno',
  userCoins,
  isUnlimitedCoins = false,
  userWalletPkr,
  giftSupporters = [],
  onTopUpWalletPkr,
  onBuyCoins,
  onOpenBuyCoins,
  onSendGift,
  onBack,
}: LiveScreenProps) {
  const [mode, setMode] = useState<'watch' | 'host'>('host');
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [streamTitle, setStreamTitle] = useState('Late Night Synth & UI Q&A');
  const [streamTopic, setStreamTopic] =
    useState<Exclude<ExploreCategory, 'All'>>('Music');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [viewerCount, setViewerCount] = useState(0);
  const [heartPulseCount, setHeartPulseCount] = useState(0);
  const [giftBurst, setGiftBurst] = useState<string | null>(null);

  const [selectedChannelId, setSelectedChannelId] = useState(LIVE_CHANNELS[0]?.id || '');
  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>(INITIAL_LIVE_CHAT);
  const [chatInput, setChatInput] = useState('');
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [giftOpen, setGiftOpen] = useState(false);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    let active = true;
    let currentStream: MediaStream | null = null;
    const startLiveCam = async () => {
      if (mode !== 'host' || !cameraOn || !navigator.mediaDevices?.getUserMedia) {
        setLiveStream((prev) => {
          prev?.getTracks().forEach((t) => t.stop());
          return null;
        });
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'user' } },
          audio: micOn,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        currentStream = stream;
        setLiveStream(stream);
      } catch {
        setLiveStream(null);
      }
    };
    void startLiveCam();
    return () => {
      active = false;
      currentStream?.getTracks().forEach((t) => t.stop());
    };
  }, [mode, cameraOn, micOn]);

  useEffect(() => {
    const el = liveVideoRef.current;
    if (el && liveStream) {
      el.srcObject = liveStream;
      el.play().catch(() => {});
    }
  }, [liveStream]);

  useEffect(() => {
    if (!isBroadcasting) {
      setElapsedSec(0);
      return;
    }
    const interval = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      setViewerCount((prev) => prev + (Math.random() > 0.55 ? 3 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isBroadcasting]);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const verdict = moderateChatMessage(chatInput, 'auto_mask');
    if (!verdict.allowed) {
      setChatNotice(
        verdict.reason ||
          'Blocked: Hate speech, harassment, or prohibited keywords cannot be sent.'
      );
      return;
    }
    setChatNotice(verdict.action === 'mask' ? verdict.reason || null : null);
    setChatMessages((prev) => [
      ...prev.slice(-8),
      {
        id: `chat-${Date.now()}`,
        user: currentUserHandle,
        text: verdict.sanitizedText,
        isHost: mode === 'host',
      },
    ]);
    setChatInput('');
  };

  const activeChannel =
    LIVE_CHANNELS.find((c) => c.id === selectedChannelId) || LIVE_CHANNELS[0] || null;

  const streamPreview =
    mode === 'host'
      ? ASSETS.liveStreamer
      : activeChannel?.previewImage || ASSETS.liveStreamer;
  const hostHandle =
    mode === 'host'
      ? currentUserHandle
      : activeChannel?.hostHandle || currentUserHandle;
  const hostAvatar =
    mode === 'host'
      ? ASSETS.creatorAvatar
      : activeChannel?.hostAvatar || ASSETS.creatorAvatar;

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 pt-3 pb-6 lg:px-8 lg:pt-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[36px] px-3 rounded-xl bg-[#0A112C] border border-slate-800 text-xs font-semibold text-slate-200 hover:border-[#00E5FF] cursor-pointer"
            >
              Back
            </button>
          )}
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">Live Studio</h1>
            <p className="text-xs text-slate-400">
              Owner approved creator broadcast room
            </p>
          </div>
        </div>

        <div
          className="flex items-center gap-1 rounded-xl bg-[#0A112C] p-1 border border-slate-800"
          role="tablist"
          aria-label="Live mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'watch'}
            onClick={() => setMode('watch')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'watch'
                ? 'bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Watch Live
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'host'}
            onClick={() => setMode('host')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'host'
                ? 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Go Live
          </button>
        </div>
      </div>

      <div
        className={`grid gap-6 ${
          isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
        }`}
      >
        {/* Main Live Stream Frame matching 4th phone in screenshot */}
        <div className={isPhoneFrame ? '' : 'lg:col-span-6'}>
          <div className="relative mx-auto aspect-[9/15] max-w-[360px] overflow-hidden rounded-3xl bg-[#0A112C] border border-[#8B5CF6]/40 shadow-2xl shadow-[#8B5CF6]/15">
            {mode === 'host' && !cameraOn ? (
              <div className="flex h-full w-full flex-col items-center justify-center bg-[#05091A] text-slate-400">
                <CameraOff className="h-10 w-10 text-slate-500 mb-2" />
                <p className="text-xs font-medium">Camera paused</p>
              </div>
            ) : mode === 'host' && liveStream ? (
              <video
                ref={liveVideoRef}
                autoPlay
                muted
                playsInline
                className="h-full w-full object-cover -scale-x-100"
              />
            ) : (
              <MediaImage
                src={streamPreview}
                alt={hostHandle}
                className="h-full w-full object-cover"
              />
            )}

            {/* Top Live Header */}
            <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 rounded-full bg-[#05091A]/75 border border-white/15 pl-1 pr-3 py-1 backdrop-blur-md">
                <MediaImage
                  src={hostAvatar}
                  alt={hostHandle}
                  className="h-7 w-7 rounded-full object-cover"
                />
                <span className="text-xs font-semibold text-white truncate max-w-[100px]">
                  {hostHandle}
                </span>
                <span className="rounded-md bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  LIVE
                </span>
              </div>

              <div className="flex items-center gap-1.5 rounded-full bg-[#05091A]/75 border border-white/15 px-3 py-1.5 text-[11px] font-mono tabular-nums text-white backdrop-blur-md">
                <Eye className="h-3.5 w-3.5 text-[#00E5FF]" />
                {mode === 'host'
                  ? isBroadcasting
                    ? viewerCount.toLocaleString()
                    : 'Ready'
                  : activeChannel
                  ? `${(activeChannel.viewers / 1000).toFixed(1)}K`
                  : '0'}
              </div>
            </div>

            {mode === 'host' && isBroadcasting && (
              <div className="absolute top-14 left-3 z-10 rounded-lg bg-[#05091A]/80 border border-[#00E5FF]/50 px-2.5 py-1 font-mono text-[11px] text-[#00E5FF] tabular-nums">
                {formatTimer(elapsedSec)}
              </div>
            )}

            {/* Overlaid Semi-Transparent Live Chat + Bottom Bar */}
            <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#050814]/95 via-[#050814]/70 to-transparent pt-16 px-3.5 pb-3.5">
              {/* Scrolling Chat Overlay */}
              <div className="mb-3 max-h-36 overflow-y-auto space-y-1.5 pr-10">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-[#05091A]/55 backdrop-blur-xs px-2.5 py-1.5 text-xs leading-snug border border-white/5"
                  >
                    <span
                      className={`font-semibold mr-1.5 ${
                        msg.isHost ? 'text-[#00E5FF]' : 'text-[#C4B5FD]'
                      }`}
                    >
                      {msg.user}
                    </span>
                    <span className="text-slate-100">
                      {maskProhibitedText(msg.text).maskedText}
                    </span>
                  </div>
                ))}
              </div>

              {chatNotice && (
                <div className="mb-2 flex items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-950/85 px-2.5 py-1.5 text-[11px] text-rose-100">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span className="truncate">{chatNotice}</span>
                </div>
              )}

              {/* Bottom Chat & Gift Action Row */}
              <form onSubmit={handleSendChat} className="flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => {
                    setChatInput(e.target.value);
                    if (chatNotice) setChatNotice(null);
                  }}
                  placeholder="Say something..."
                  className="flex-1 min-h-[40px] rounded-full bg-[#121B42]/85 border border-white/15 px-3.5 text-xs text-white placeholder:text-slate-300 backdrop-blur-md focus:border-[#00E5FF] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Send live chat"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00E5FF] text-[#05091A] cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeartPulseCount((c) => c + 1)}
                  aria-label="Send heart reaction"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#121B42]/90 border border-white/15 text-[#EC4899] cursor-pointer active:scale-90 transition-transform"
                >
                  <Heart className="h-4 w-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={() => setGiftOpen(true)}
                  aria-label="Send live gift"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#EC4899] text-white cursor-pointer"
                >
                  <Gift className="h-4 w-4" />
                </button>
              </form>

              {heartPulseCount > 0 && (
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300 px-1">
                  <span className="inline-flex items-center gap-1">
                    <Crown className="h-3 w-3 text-[#00E5FF]" />
                    Top Supporters Active
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#EC4899]">
                    <Star className="h-3 w-3 fill-current" />+{heartPulseCount} Likes
                  </span>
                </div>
              )}
            </div>

            {giftBurst && (
              <div className="pointer-events-none absolute top-20 left-1/2 z-20 -translate-x-1/2 animate-bounce rounded-2xl bg-gradient-to-r from-[#8B5CF6] via-[#EC4899] to-[#00E5FF] p-[1.5px] shadow-xl">
                <div className="flex items-center gap-2 rounded-[14px] bg-[#060B22]/95 px-3.5 py-2 text-xs font-bold text-white whitespace-nowrap">
                  <Gift className="h-4 w-4 text-[#00E5FF]" />
                  <span>{giftBurst}</span>
                </div>
              </div>
            )}

            <GiftPickerSheet
              open={giftOpen}
              recipientHandle={hostHandle}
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
                  setChatMessages((prev) => [
                    ...prev.slice(-8),
                    {
                      id: `gift-${Date.now()}`,
                      user: currentUserHandle,
                      text: `sent ${combo}x ${giftName} (${unitCoins * combo} Coins)`,
                      isHost: false,
                    },
                  ]);
                }
                return ok;
              }}
            />
          </div>
        </div>

        {/* Right Column: Active Rooms or Host Controls */}
        <div className={`flex flex-col gap-4 ${isPhoneFrame ? '' : 'lg:col-span-6'}`}>
          {mode === 'host' ? (
            <div className="rounded-2xl bg-[#0A112C] border border-slate-800/90 p-5 space-y-4">
              <h2 className="text-sm font-bold text-white">Host Broadcast Controls</h2>

              <div>
                <label
                  htmlFor="live-title"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Stream Title
                </label>
                <input
                  id="live-title"
                  type="text"
                  value={streamTitle}
                  onChange={(e) => setStreamTitle(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#121B42] border border-slate-700/80 px-3.5 text-sm text-white focus:border-[#00E5FF] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Category
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {STREAM_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setStreamTopic(topic)}
                      className={`min-h-[38px] rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        streamTopic === topic
                          ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
                          : 'bg-[#121B42] border-slate-700/70 text-slate-300'
                      }`}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCameraOn((prev) => !prev)}
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    cameraOn
                      ? 'bg-[#121B42] border-slate-700 text-white'
                      : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                  }`}
                >
                  {cameraOn ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
                  {cameraOn ? 'Camera On' : 'Camera Off'}
                </button>

                <button
                  type="button"
                  onClick={() => setMicOn((prev) => !prev)}
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    micOn
                      ? 'bg-[#121B42] border-slate-700 text-white'
                      : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                  }`}
                >
                  {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                  {micOn ? 'Mic On' : 'Muted'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsBroadcasting((prev) => !prev)}
                className={`w-full min-h-[48px] rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-opacity cursor-pointer ${
                  isBroadcasting
                    ? 'bg-rose-600 text-white'
                    : 'bg-gradient-to-r from-[#8B5CF6] via-[#6366F1] to-[#00E5FF] text-white'
                }`}
              >
                {isBroadcasting ? (
                  <>
                    <Square className="h-4 w-4 fill-current" />
                    End Live Preview
                  </>
                ) : (
                  <>
                    <Radio className="h-4 w-4" />
                    Start Live Preview
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-white">Live Rooms Now</h2>
              {LIVE_CHANNELS.length === 0 ? (
                <div className="rounded-2xl bg-[#0A112C] border border-slate-800/90 p-5 text-center text-xs text-slate-400">
                  No live broadcasts right now.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {LIVE_CHANNELS.map((ch) => {
                    const selected = ch.id === activeChannel?.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setSelectedChannelId(ch.id)}
                        className={`flex items-center gap-3.5 rounded-2xl p-3 text-left border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#121B42] border-[#00E5FF]/80'
                            : 'bg-[#0A112C] border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <MediaImage
                          src={ch.previewImage}
                          alt={ch.title}
                          className="h-16 w-12 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-white truncate">{ch.title}</p>
                          <p className="text-xs text-slate-400 truncate mt-1">
                            {ch.hostHandle} <span aria-hidden="true">·</span>{' '}
                            {ch.viewers.toLocaleString()} watching
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Top Supporters Leaderboard (Free Engagement Feature) */}
          <div className="rounded-2xl bg-[#0A112C] border border-slate-800/90 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 inline-flex items-center gap-1.5">
                <Crown className="h-3.5 w-3.5 text-amber-400" />
                Top Supporters Leaderboard
              </h3>
              <span className="text-[11px] font-semibold text-[#00E5FF]">
                Live Rank
              </span>
            </div>
            <div className="space-y-1.5">
              {giftSupporters.length === 0 ? (
                <p className="rounded-xl bg-[#05091A] border border-slate-800/80 px-3 py-3 text-center text-xs text-slate-400">
                  No gifts sent yet.
                </p>
              ) : (
                giftSupporters.slice(0, 5).map((sup, idx) => (
                  <div
                    key={sup.handle}
                    className="flex items-center justify-between rounded-xl bg-[#05091A] border border-slate-800/80 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-extrabold ${
                          idx === 0
                            ? 'bg-amber-400 text-[#05091A]'
                            : idx === 1
                            ? 'bg-slate-300 text-[#05091A]'
                            : idx === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-[#121B42] text-slate-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">
                          {sup.handle}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {sup.giftsCount} gift{sup.giftsCount === 1 ? '' : 's'} sent
                        </p>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-[#00E5FF] shrink-0">
                      {sup.totalCoins.toLocaleString()} Coins
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
