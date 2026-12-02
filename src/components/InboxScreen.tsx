import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Ban,
  Bell,
  CheckCheck,
  Flag,
  ImagePlus,
  Lock,
  MessageCircle,
  Radio,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { ASSETS } from '../data/zunoData';
import {
  buildDmThreadId,
  DirectMessageDoc,
  DirectThreadDoc,
} from '../firebase';
import {
  BlueTickSubscription,
  CreatorProfileTarget,
  LiveApprovalStatus,
  MessagePrivacyOption,
} from '../types';
import {
  maskProhibitedText,
  moderateChatMessage,
  moderateImageFile,
  ModerationPolicyMode,
  POLITE_QUICK_MESSAGES,
} from '../utils/safetyModeration';
import { compressImageFileToDataUrl } from '../utils/videoStorage';
import { MediaImage } from './MediaImage';

export interface InboxUserEntry {
  uid?: string;
  zunoId?: string;
  name: string;
  handle: string;
  avatar: string;
  role: string;
  blueTickActive?: boolean;
}

interface InboxScreenProps {
  liveStatus: LiveApprovalStatus;
  onOpenLive: () => void;
  onOpenProfile: () => void;
  currentUserUid?: string;
  currentUserName?: string;
  currentUserHandle?: string;
  whoCanMessage?: MessagePrivacyOption;
  followedHandles?: Set<string>;
  suspendedHandles?: Set<string>;
  removedHandles?: Set<string>;
  blueTick?: BlueTickSubscription;
  hasActiveBlueTick?: boolean;
  registeredUsers?: InboxUserEntry[];
  dmThreads?: DirectThreadDoc[];
  activeDmThreadId?: string | null;
  dmMessages?: DirectMessageDoc[];
  onSelectDmThread?: (threadId: string | null) => void;
  onSendDmMessage?: (params: {
    recipientUid: string;
    recipientName: string;
    threadId: string;
    threadExists: boolean;
    text: string;
    imageData?: string;
  }) => Promise<void>;
  onOpenBlueTick?: () => void;
  onOpenPrivacy?: () => void;
  onReportContent?: (payload: {
    targetType: 'user' | 'message';
    targetLabel: string;
    targetHandle: string;
    reason: string;
  }) => void;
  savedScrollTop?: number;
  onSaveScrollTop?: (scrollTop: number) => void;
  section?: 'messages' | 'activity';
  onSectionChange?: (section: 'messages' | 'activity') => void;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  onOpenCreatorProfile?: (target: CreatorProfileTarget) => void;
}

interface DirectChatEntry {
  id: string;
  sender: 'me' | 'them';
  text?: string;
  imageUrl?: string;
  time: string;
}

interface ChatContact {
  threadId: string;
  uid: string;
  zunoId?: string;
  name: string;
  handle: string;
  avatar: string;
  hasBlueTick: boolean;
  threadExists: boolean;
  lastMessageText: string;
  lastSenderUid: string;
  updatedMs: number;
  timeLabel: string;
}

function formatTs(ts?: Timestamp | null): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return '';
}

export function InboxScreen({
  liveStatus,
  onOpenLive,
  onOpenProfile,
  currentUserUid,
  currentUserName = 'Muhammad Asif',
  currentUserHandle = '',
  whoCanMessage = 'everyone',
  followedHandles,
  suspendedHandles,
  removedHandles,
  blueTick,
  hasActiveBlueTick,
  registeredUsers = [],
  dmThreads = [],
  activeDmThreadId = null,
  dmMessages = [],
  onSelectDmThread,
  onSendDmMessage,
  onOpenBlueTick,
  onOpenPrivacy,
  onReportContent,
  savedScrollTop,
  onSaveScrollTop,
  section: controlledSection,
  onSectionChange,
  searchQuery: controlledSearchQuery,
  onSearchQueryChange,
  onOpenCreatorProfile,
}: InboxScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  const [localSection, setLocalSection] = useState<'messages' | 'activity'>('messages');
  const section = controlledSection ?? localSection;
  const setSection = (s: 'messages' | 'activity') => {
    if (onSectionChange) onSectionChange(s);
    else setLocalSection(s);
  };

  const [localActiveThreadId, setLocalActiveThreadId] = useState<string | null>(null);
  const [blockedThreadIds, setBlockedThreadIds] = useState<Set<string>>(new Set());
  const [localFallbackMessages, setLocalFallbackMessages] = useState<
    Record<string, DirectChatEntry[]>
  >({});
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const searchQuery = controlledSearchQuery ?? localSearchQuery;
  const setSearchQuery = (q: string) => {
    if (onSearchQueryChange) onSearchQueryChange(q);
    else setLocalSearchQuery(q);
  };

  const [messageInput, setMessageInput] = useState('');
  const [policyMode, setPolicyMode] = useState<ModerationPolicyMode>('strict_block');
  const [blockedAlert, setBlockedAlert] = useState<string | null>(null);
  const [blockedCount, setBlockedCount] = useState<number>(0);
  const [showPhotoTray, setShowPhotoTray] = useState(false);
  const [scanningImage, setScanningImage] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);

  const blueTickUnlocked = Boolean(
    hasActiveBlueTick ?? (blueTick?.isActive && blueTick.daysRemaining > 0)
  );

  const effectiveActiveThreadId = onSelectDmThread
    ? activeDmThreadId
    : localActiveThreadId;

  const setSelectedThread = (threadId: string | null) => {
    if (onSelectDmThread) {
      onSelectDmThread(threadId);
    } else {
      setLocalActiveThreadId(threadId);
    }
  };

  useEffect(() => {
    if (
      !effectiveActiveThreadId &&
      listScrollRef.current &&
      typeof savedScrollTop === 'number' &&
      savedScrollTop > 0
    ) {
      listScrollRef.current.scrollTop = savedScrollTop;
    }
    // Restore list scroll when Inbox mounts or returns from a DM thread
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveActiveThreadId]);

  // Build real creator chat directory from all registered users + existing Firestore DM threads
  const chatContacts = useMemo<ChatContact[]>(() => {
    const threadByOtherUid = new Map<string, DirectThreadDoc>();
    dmThreads.forEach((t) => {
      if (!currentUserUid) return;
      const otherUid = t.participantUids.find((u) => u !== currentUserUid);
      if (otherUid) {
        threadByOtherUid.set(otherUid, t);
      }
    });

    const contacts: ChatContact[] = [];
    const seenUids = new Set<string>();

    registeredUsers.forEach((u) => {
      const uid = u.uid || '';
      if (!uid) return;
      if (currentUserUid && uid === currentUserUid) return;
      if (
        !currentUserUid &&
        currentUserHandle &&
        u.handle.toLowerCase() === currentUserHandle.toLowerCase()
      ) {
        return;
      }
      if (seenUids.has(uid)) return;
      seenUids.add(uid);

      if (removedHandles?.has(u.handle) || removedHandles?.has(u.name)) return;

      const thread = threadByOtherUid.get(uid);
      const threadId =
        thread?.id ||
        (currentUserUid ? buildDmThreadId(currentUserUid, uid) : `dm_${uid}`);
      const updatedMs =
        thread?.updatedAt instanceof Timestamp
          ? thread.updatedAt.toMillis()
          : 0;

      contacts.push({
        threadId,
        uid,
        zunoId: u.zunoId,
        name: u.name,
        handle: u.handle,
        avatar: u.avatar || ASSETS.creatorAvatar,
        hasBlueTick: Boolean(u.blueTickActive || u.role === 'owner'),
        threadExists: Boolean(thread),
        lastMessageText: thread?.lastMessageText || '',
        lastSenderUid: thread?.lastSenderUid || '',
        updatedMs,
        timeLabel: formatTs(thread?.updatedAt),
      });
    });

    // Also include any DM threads whose participant isn't in registeredUsers yet
    threadByOtherUid.forEach((thread, otherUid) => {
      if (seenUids.has(otherUid)) return;
      seenUids.add(otherUid);
      const updatedMs =
        thread.updatedAt instanceof Timestamp
          ? thread.updatedAt.toMillis()
          : 0;
      contacts.push({
        threadId: thread.id,
        uid: otherUid,
        name: 'ZUNO Creator',
        handle: otherUid.slice(0, 10),
        avatar: ASSETS.creatorAvatar,
        hasBlueTick: false,
        threadExists: true,
        lastMessageText: thread.lastMessageText || '',
        lastSenderUid: thread.lastSenderUid || '',
        updatedMs,
        timeLabel: formatTs(thread.updatedAt),
      });
    });

    return contacts.sort((a, b) => b.updatedMs - a.updatedMs);
  }, [dmThreads, registeredUsers, currentUserUid, currentUserHandle, removedHandles]);

  const activeContact = useMemo(
    () => chatContacts.find((c) => c.threadId === effectiveActiveThreadId) || null,
    [chatContacts, effectiveActiveThreadId]
  );

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chatContacts;
    return chatContacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q) ||
        (c.zunoId ? c.zunoId.toLowerCase().includes(q) : false)
    );
  }, [chatContacts, searchQuery]);

  const activeMessages = useMemo<DirectChatEntry[]>(() => {
    if (!activeContact) return [];
    if (onSendDmMessage && currentUserUid) {
      return dmMessages.map((m) => ({
        id: m.id,
        sender: m.senderUid === currentUserUid ? 'me' : 'them',
        text: m.text || undefined,
        imageUrl: m.imageData || undefined,
        time: formatTs(m.createdAt) || 'Just now',
      }));
    }
    return localFallbackMessages[activeContact.threadId] || [];
  }, [activeContact, dmMessages, localFallbackMessages, onSendDmMessage, currentUserUid]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeMessages.length, effectiveActiveThreadId]);

  const openThread = (threadId: string) => {
    setSelectedThread(threadId);
    setBlockedAlert(null);
    setShowPhotoTray(false);
  };

  const deliverSafeMessage = async (
    contact: ChatContact,
    payload: { text?: string; imageUrl?: string }
  ) => {
    if (!blueTickUnlocked) {
      setBlockedAlert(
        'Pehle Blue Tick lagayen (Rs. 1,000) — baghair Blue Tick ke message send nahi ho sakta.'
      );
      return;
    }

    if (onSendDmMessage && currentUserUid) {
      setSendingMsg(true);
      try {
        await onSendDmMessage({
          recipientUid: contact.uid,
          recipientName: contact.name,
          threadId: contact.threadId,
          threadExists: contact.threadExists,
          text: payload.text || '',
          imageData: payload.imageUrl,
        });
      } catch (err) {
        const msg =
          err instanceof Error && err.message.includes('PERMISSION_DENIED')
            ? 'Pehle Blue Tick lagayen — baghair active Blue Tick ke message send nahi ho sakta.'
            : 'Message send nahi ho saka. Dubara koshish karein.';
        setBlockedAlert(msg);
      } finally {
        setSendingMsg(false);
      }
      return;
    }

    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newMsg: DirectChatEntry = {
      id: `msg-${Date.now()}`,
      sender: 'me',
      text: payload.text,
      imageUrl: payload.imageUrl,
      time: nowTime,
    };
    setLocalFallbackMessages((prev) => ({
      ...prev,
      [contact.threadId]: [...(prev[contact.threadId] || []), newMsg],
    }));
  };

  const handleSendText = (rawText?: string) => {
    if (!activeContact) return;
    if (!blueTickUnlocked) {
      setBlockedAlert(
        'Pehle Blue Tick lagayen (Rs. 1,000) — us ke baad aap poori privacy ke saath Inbox mein kisi ko bhi message kar sakte hain.'
      );
      return;
    }
    if (blockedThreadIds.has(activeContact.threadId)) return;

    const candidate = typeof rawText === 'string' ? rawText : messageInput;
    const verdict = moderateChatMessage(candidate, policyMode);

    if (!verdict.allowed) {
      setBlockedAlert(
        verdict.reason ||
          'Blocked by ZUNO Safe Chat: Only respectful, safe messages are allowed.'
      );
      setBlockedCount((c) => c + 1);
      return;
    }

    if (verdict.action === 'mask') {
      setBlockedAlert(
        verdict.reason ||
          'Prohibited words were automatically masked before sending.'
      );
    } else {
      setBlockedAlert(null);
    }

    if (typeof rawText !== 'string') {
      setMessageInput('');
    }
    void deliverSafeMessage(activeContact, { text: verdict.sanitizedText });
  };

  const handlePickImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeContact) return;
    if (!blueTickUnlocked) {
      setBlockedAlert(
        'Pehle Blue Tick lagayen (Rs. 1,000) — baghair Blue Tick ke photo ya message send nahi ho sakta.'
      );
      return;
    }
    if (blockedThreadIds.has(activeContact.threadId)) return;

    setScanningImage(true);
    setBlockedAlert(null);

    const verdict = await moderateImageFile(file);
    if (!verdict.allowed) {
      setScanningImage(false);
      setBlockedAlert(
        verdict.reason ||
          'Blocked by Image Safety Shield: Inappropriate or dirty images cannot be sent.'
      );
      setBlockedCount((c) => c + 1);
      setShowPhotoTray(false);
      return;
    }

    const compressedDataUrl = await compressImageFileToDataUrl(file);
    setScanningImage(false);
    setShowPhotoTray(false);
    void deliverSafeMessage(activeContact, { imageUrl: compressedDataUrl });
  };

  const handleSendCleanPresetPhoto = (url: string) => {
    if (!activeContact || blockedThreadIds.has(activeContact.threadId)) return;
    if (!blueTickUnlocked) {
      setBlockedAlert(
        'Pehle Blue Tick lagayen (Rs. 1,000) — baghair Blue Tick ke message send nahi ho sakta.'
      );
      return;
    }
    setBlockedAlert(null);
    setShowPhotoTray(false);
    void deliverSafeMessage(activeContact, { imageUrl: url });
  };

  const handleSimulateUnsafeImageAttempt = () => {
    setShowPhotoTray(false);
    setBlockedCount((c) => c + 1);
    setBlockedAlert(
      'Blocked by Image Safety Shield: Explicit, nude, or inappropriate pictures are strictly blocked before sending on ZUNO.'
    );
  };

  const handleToggleBlockUser = (threadId: string) => {
    setBlockedThreadIds((prev) => {
      const next = new Set(prev);
      if (next.has(threadId)) next.delete(threadId);
      else next.add(threadId);
      return next;
    });
    setBlockedAlert(null);
  };

  const renderBlueTickGateNotification = (compact = false) => {
    if (blueTickUnlocked) return null;
    return (
      <div
        role="status"
        className={`${
          compact ? 'mx-3 mt-2.5' : 'mb-3'
        } rounded-2xl border border-[#00E5FF]/55 bg-gradient-to-r from-[#121B42] via-[#0A112C] to-[#1E1448] p-3.5 shadow-lg shadow-[#00E5FF]/10`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#00E5FF] to-[#8B5CF6] text-[#05091A]">
              <BadgeCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white leading-snug">
                Pehle Blue Tick lagayen · Baghair Blue Tick ke message send nahi hoga
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed mt-0.5">
                App mein Rs. 1,000 add karte hi Blue Tick automatic ON ho jayega — us ke baad aap{' '}
                <strong className="text-[#00E5FF]">poori privacy</strong> ke saath Inbox mein kisi ko bhi message share kar sakte hain.
              </p>
            </div>
          </div>
          {onOpenBlueTick && (
            <button
              type="button"
              onClick={onOpenBlueTick}
              className="shrink-0 rounded-xl bg-[#00E5FF] px-3 py-2 text-[11px] font-extrabold text-[#05091A] hover:bg-[#38ECFF] cursor-pointer"
            >
              Get Blue Tick
            </button>
          )}
        </div>
      </div>
    );
  };

  // ACTIVE CONVERSATION THREAD VIEW
  if (activeContact) {
    const isThreadBlocked = blockedThreadIds.has(activeContact.threadId);
    const isAdminSuspended = Boolean(
      suspendedHandles?.has(activeContact.handle) ||
        suspendedHandles?.has(activeContact.name)
    );
    const restrictedByPrivacy =
      whoCanMessage === 'nobody' ||
      (whoCanMessage === 'followers' &&
        Boolean(followedHandles) &&
        !followedHandles?.has(activeContact.uid) &&
        !followedHandles?.has(activeContact.handle) &&
        !followedHandles?.has(activeContact.name));
    const composerLocked =
      !blueTickUnlocked || isThreadBlocked || isAdminSuspended || restrictedByPrivacy;

    return (
      <div className="flex h-full flex-col bg-[#05091A]">
        {/* Chat Thread Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0A112C]/95 px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedThread(null);
                setBlockedAlert(null);
                setShowPhotoTray(false);
              }}
              aria-label="Back to inbox"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#121B42] text-white hover:bg-[#1A265C] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenCreatorProfile?.({
                  uid: activeContact.uid,
                  zunoId: activeContact.zunoId,
                  name: activeContact.name,
                  handle: activeContact.handle,
                  avatar: activeContact.avatar,
                })
              }
              className="flex items-center gap-3 min-w-0 text-left hover:opacity-90 cursor-pointer"
            >
              <MediaImage
                src={activeContact.avatar}
                alt={activeContact.name}
                className="h-10 w-10 shrink-0 rounded-full object-cover border border-[#00E5FF]/40"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-bold text-white hover:text-[#00E5FF] hover:underline truncate">
                    {activeContact.name}
                  </p>
                  {activeContact.hasBlueTick && (
                    <BadgeCheck
                      className="h-4 w-4 shrink-0 text-[#00E5FF]"
                      aria-label="Blue Tick Verified"
                    />
                  )}
                  <Lock
                    className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]"
                    aria-label="Full Privacy Protected"
                  />
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {isAdminSuspended
                    ? 'Suspended by Admin'
                    : isThreadBlocked
                    ? 'User blocked'
                    : activeContact.zunoId
                    ? `ID: ${activeContact.zunoId} · Tap name for profile`
                    : 'Private 1-on-1 Chat · Full Privacy Active'}
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onReportContent && (
              <button
                type="button"
                onClick={() => {
                  onReportContent({
                    targetType: 'user',
                    targetLabel: `Direct chat with ${activeContact.name}`,
                    targetHandle: activeContact.handle,
                    reason: 'Reported from Inbox conversation for Admin inspection',
                  });
                  setBlockedAlert(
                    `Reported ${activeContact.name} to the Admin Safety Center for review.`
                  );
                }}
                aria-label="Report user to Admin"
                className="flex min-h-[34px] items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/10 px-2.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5" />
                Report
              </button>
            )}

            <button
              type="button"
              onClick={() => handleToggleBlockUser(activeContact.threadId)}
              className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-semibold border cursor-pointer ${
                isThreadBlocked
                  ? 'border-[#00E5FF]/50 bg-[#121B42] text-[#00E5FF]'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              }`}
            >
              <Ban className="h-3.5 w-3.5" />
              {isThreadBlocked ? 'Unblock' : 'Block'}
            </button>
          </div>
        </div>

        {/* Top Notification Banner if Blue Tick NOT active */}
        {renderBlueTickGateNotification(true)}

        {/* Strict Full-Privacy & Safe Chat Policy Strip */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800/70 bg-[#080F28] px-4 py-2 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5 truncate">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />
            Only you &amp; {activeContact.name} can read this chat · Full Privacy
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setPolicyMode((m) =>
                  m === 'strict_block' ? 'auto_mask' : 'strict_block'
                )
              }
              className="rounded-md bg-[#121B42] border border-slate-700 px-2 py-0.5 text-[10px] font-semibold text-[#00E5FF] cursor-pointer"
            >
              {policyMode === 'strict_block' ? 'Strict Block' : 'Auto-Mask'}
            </button>
            {blockedCount > 0 && (
              <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                {blockedCount} blocked
              </span>
            )}
          </div>
        </div>

        {/* Messages Scroll Area */}
        <div
          ref={chatScrollRef}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-3"
        >
          {activeMessages.length === 0 && (
            <div className="rounded-2xl border border-slate-800 bg-[#0A112C]/80 p-4 text-center space-y-1.5">
              <Lock className="mx-auto h-5 w-5 text-[#00E5FF]" />
              <p className="text-xs font-bold text-white">
                Private Chat with {activeContact.name}
              </p>
              <p className="text-[11px] text-slate-400">
                {blueTickUnlocked
                  ? 'Your Blue Tick is active — send any message or safe photo with full privacy.'
                  : 'Pehle Blue Tick (Rs. 1,000) active karein, phir aap kisi ko bhi message bhej sakte hain.'}
              </p>
            </div>
          )}

          {activeMessages.map((msg) => {
            const isMe = msg.sender === 'me';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isMe
                      ? 'bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] text-white rounded-br-sm'
                      : 'bg-[#0A112C] border border-slate-800 text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {msg.imageUrl && (
                    <div className="mb-1.5 overflow-hidden rounded-xl border border-white/15">
                      <img
                        src={msg.imageUrl}
                        alt="Verified safe attachment"
                        className="max-h-48 w-full object-cover"
                      />
                      <div className="flex items-center gap-1 bg-[#05091A]/75 px-2 py-1 text-[10px] text-[#00E5FF]">
                        <ShieldCheck className="h-3 w-3" />
                        Private Safe Photo
                      </div>
                    </div>
                  )}
                  {msg.text && <p>{maskProhibitedText(msg.text).maskedText}</p>}
                </div>
                <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
                  <span>{msg.time}</span>
                  {isMe && <CheckCheck className="h-3 w-3 text-[#00E5FF]" />}
                </div>
              </div>
            );
          })}

          {isAdminSuspended && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-center text-xs text-rose-200">
              This account has been suspended by Admin Safety Center.
            </div>
          )}

          {!isAdminSuspended && restrictedByPrivacy && !isThreadBlocked && (
            <div className="rounded-2xl border border-[#8B5CF6]/40 bg-[#121B42] p-3 text-center text-xs text-slate-200 space-y-2">
              <p>
                {whoCanMessage === 'nobody'
                  ? 'Direct messaging is paused in your Privacy Settings.'
                  : `Privacy is set to Followers Only. Follow ${activeContact.name} to message.`}
              </p>
              {onOpenPrivacy && (
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#00E5FF] px-3 py-1 text-[11px] font-bold text-[#05091A] cursor-pointer"
                >
                  <Lock className="h-3 w-3" />
                  Privacy Settings
                </button>
              )}
            </div>
          )}

          {isThreadBlocked && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-center text-xs text-rose-200">
              You blocked {activeContact.name}. Unblock anytime to resume private messaging.
            </div>
          )}
        </div>

        {/* Blocked Safety Alert Banner */}
        {blockedAlert && (
          <div
            role="alert"
            className="mx-3 mb-2 flex items-start justify-between gap-2 rounded-2xl border border-rose-500/60 bg-rose-950/80 px-3.5 py-2.5 text-xs text-rose-100"
          >
            <div className="flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <p className="leading-snug">{blockedAlert}</p>
            </div>
            <button
              type="button"
              onClick={() => setBlockedAlert(null)}
              aria-label="Dismiss safety notice"
              className="text-rose-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Photo Attachment Safety Tray */}
        {showPhotoTray && !composerLocked && (
          <div className="mx-3 mb-2 rounded-2xl border border-[#38BDF8]/35 bg-[#0A112C] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                <ShieldCheck className="h-4 w-4 text-[#00E5FF]" />
                Safe Photo Shield Scanner
              </span>
              <button
                type="button"
                onClick={() => setShowPhotoTray(false)}
                aria-label="Close photo picker"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] px-3 text-xs font-bold text-[#05091A] cursor-pointer"
              >
                <ImagePlus className="h-4 w-4" />
                {scanningImage ? 'Scanning...' : 'Upload Photo'}
              </button>

              <button
                type="button"
                onClick={handleSimulateUnsafeImageAttempt}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Test Unsafe Block
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pt-1">
              {[
                { label: 'Neon Street', src: ASSETS.neonCity },
                { label: 'Synth Studio', src: ASSETS.synthStudio },
                { label: 'Dusk Plaza', src: ASSETS.skateDusk },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleSendCleanPresetPhoto(item.src)}
                  className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-700 bg-[#121B42] p-1.5 pr-2.5 text-[11px] font-medium text-slate-200 hover:border-[#00E5FF] cursor-pointer"
                >
                  <MediaImage
                    src={item.src}
                    alt={item.label}
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Locked Blue Tick Gate OR Active Composer */}
        {!blueTickUnlocked ? (
          <div className="shrink-0 border-t border-[#00E5FF]/35 bg-[#070C24] px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">
                  Messaging Locked — Blue Tick Required
                </p>
                <p className="text-[11px] text-slate-400">
                  Rs. 1,000 pay karte hi Blue Tick ON ho jayega aur message khul jayenge.
                </p>
              </div>
              {onOpenBlueTick && (
                <button
                  type="button"
                  onClick={onOpenBlueTick}
                  className="shrink-0 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] px-3.5 py-2.5 text-xs font-extrabold text-[#05091A] cursor-pointer"
                >
                  Activate Rs. 1,000
                </button>
              )}
            </div>
          </div>
        ) : (
          !composerLocked && (
            <div className="shrink-0 border-t border-slate-800/90 bg-[#070C24] px-3 pt-2.5 pb-3 space-y-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {POLITE_QUICK_MESSAGES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    disabled={sendingMsg}
                    onClick={() => handleSendText(phrase)}
                    className="shrink-0 rounded-xl border border-[#38BDF8]/30 bg-[#121B42] px-2.5 py-1 text-[11px] font-medium text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendText();
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => setShowPhotoTray((s) => !s)}
                  aria-label="Attach safe photo"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border cursor-pointer ${
                    showPhotoTray
                      ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                      : 'border-slate-700 bg-[#121B42] text-slate-300 hover:text-white'
                  }`}
                >
                  <ImagePlus className="h-4 w-4" />
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePickImageFile}
                  className="hidden"
                />

                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => {
                    setMessageInput(e.target.value);
                    if (blockedAlert) setBlockedAlert(null);
                  }}
                  placeholder={`Private message to ${activeContact.name}...`}
                  className="flex-1 min-h-[42px] rounded-xl bg-[#05091A] border border-slate-700 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={sendingMsg}
                  aria-label="Send private message"
                  className="flex min-h-[42px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A] cursor-pointer disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )
        )}
      </div>
    );
  }

  // MAIN INBOX VIEW (MESSAGES + ACTIVITY)
  return (
    <div
      ref={listScrollRef}
      onScroll={(e) => onSaveScrollTop?.(e.currentTarget.scrollTop)}
      className="flex h-full flex-col overflow-y-auto px-4 pt-4 pb-6 lg:px-8 lg:pt-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Inbox</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {blueTickUnlocked
              ? `Blue Tick Active (${currentUserName}) · Message anyone with full privacy`
              : 'Activate Blue Tick first to unlock private messaging'}
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold border ${
            blueTickUnlocked
              ? 'bg-[#0A112C] border-[#00E5FF]/40 text-[#00E5FF]'
              : 'bg-amber-500/10 border-amber-400/50 text-amber-300'
          }`}
        >
          {blueTickUnlocked ? (
            <>
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>Full Privacy On</span>
            </>
          ) : (
            <>
              <BadgeCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Blue Tick Needed</span>
            </>
          )}
        </div>
      </div>

      {/* Mandatory Top Notification When User Does NOT Have Blue Tick */}
      {renderBlueTickGateNotification(false)}

      {/* Blue Tick 3-Day Advance Expiry / Renewal Notification */}
      {blueTick && onOpenBlueTick && blueTickUnlocked &&
        blueTick.daysRemaining <= 3 &&
        blueTick.daysRemaining > 0 && (
          <button
            type="button"
            onClick={onOpenBlueTick}
            className="mb-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-400/60 bg-amber-500/10 p-3.5 text-left hover:border-amber-300 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#05091A]">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">
                  Blue Tick expiring in {blueTick.daysRemaining} day
                  {blueTick.daysRemaining === 1 ? '' : 's'}
                </p>
                <p className="text-xs text-slate-300 truncate mt-0.5">
                  Pay Rs. 1,000/month to keep Inbox messaging &amp; Blue Tick active.
                </p>
              </div>
            </div>
            <span className="rounded-lg bg-[#00E5FF] px-2.5 py-1 text-[11px] font-bold text-[#05091A] shrink-0">
              Rs. 1,000
            </span>
          </button>
        )}

      {/* Verified Full-Privacy Active Strip */}
      {blueTickUnlocked && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-[#0A112C] border border-[#00E5FF]/35 px-3.5 py-2.5 text-xs text-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <BadgeCheck className="h-4 w-4 shrink-0 text-[#00E5FF]" />
            <span className="truncate">
              Blue Tick Verified · Tap any ZUNO user below to chat privately
            </span>
          </div>
          <Sparkles className="h-4 w-4 shrink-0 text-[#A78BFA]" />
        </div>
      )}

      {/* System / Live Access Status Notification */}
      <button
        type="button"
        onClick={liveStatus === 'approved' ? onOpenLive : onOpenProfile}
        className="mb-4 flex w-full items-center justify-between gap-3 rounded-2xl bg-[#0A112C] border border-[#38BDF8]/30 p-3.5 text-left hover:border-[#00E5FF] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#00E5FF] text-[#05091A]">
            {liveStatus === 'approved' ? (
              <Radio className="h-5 w-5" />
            ) : (
              <Bell className="h-5 w-5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">
              {liveStatus === 'approved'
                ? 'Live Access Approved'
                : liveStatus === 'pending'
                ? 'Live Request Under Review'
                : liveStatus === 'rejected'
                ? 'Live Request Needs Changes'
                : 'Live Creator Eligibility'}
            </p>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {liveStatus === 'approved'
                ? 'Admin enabled your Live studio. Tap to go live.'
                : liveStatus === 'pending'
                ? 'Waiting for Admin inspection & approval.'
                : 'Requires 1,000+ followers, 30+ days account age & Admin approval.'}
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-[#00E5FF] shrink-0">
          {liveStatus === 'approved' ? 'Go Live' : 'View'}
        </span>
      </button>

      {/* Segmented Switch: Messages vs Activity */}
      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-[#0A112C] border border-slate-800 p-1">
        <button
          type="button"
          onClick={() => setSection('messages')}
          className={`flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            section === 'messages'
              ? 'bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>Messages</span>
          {dmThreads.length > 0 && (
            <span className="rounded-md bg-[#00E5FF] px-1.5 py-0.5 text-[10px] font-bold text-[#05091A] tabular-nums">
              {dmThreads.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSection('activity')}
          className={`flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            section === 'activity'
              ? 'bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          <span>Activity</span>
        </button>
      </div>

      {section === 'messages' ? (
        <div className="space-y-3">
          {/* Search Chats */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search creator name or ZUNO ID..."
              className="w-full min-h-[42px] rounded-xl bg-[#0A112C] border border-slate-800 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
            />
          </div>

          {/* Safety & Privacy Policy Notice */}
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#080F28] border border-[#38BDF8]/25 px-3.5 py-2.5 text-[11px] text-slate-300">
            <span className="leading-snug">
              {whoCanMessage === 'nobody'
                ? 'Messaging paused by Privacy Settings.'
                : whoCanMessage === 'followers'
                ? 'Followers-Only messaging active · Full privacy & Safe Chat on.'
                : 'Participant-only full privacy + Safe Chat blocks harassment & unsafe photos.'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {onOpenPrivacy && (
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="text-[10px] font-semibold text-[#00E5FF] hover:underline cursor-pointer"
                >
                  Privacy
                </button>
              )}
              {blockedCount > 0 && (
                <span className="font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                  {blockedCount} blocked
                </span>
              )}
            </div>
          </div>

          {/* Real Registered Creators & Direct Message Threads */}
          <div className="rounded-2xl bg-[#0A112C] border border-slate-800/90 divide-y divide-slate-800/80 overflow-hidden">
            {filteredContacts.map((contact) => {
              const isBlocked = blockedThreadIds.has(contact.threadId);
              const safeLastText = contact.lastMessageText
                ? maskProhibitedText(contact.lastMessageText).maskedText
                : '';
              const previewText = isBlocked
                ? 'Blocked creator'
                : safeLastText
                ? contact.lastSenderUid === currentUserUid
                  ? `You: ${safeLastText}`
                  : safeLastText
                : blueTickUnlocked
                ? 'Tap to send a private message'
                : 'Blue Tick required to send message';

              return (
                <div
                  key={contact.threadId}
                  role="button"
                  tabIndex={0}
                  onClick={() => openThread(contact.threadId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openThread(contact.threadId);
                    }
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCreatorProfile?.({
                          uid: contact.uid,
                          zunoId: contact.zunoId,
                          name: contact.name,
                          handle: contact.handle,
                          avatar: contact.avatar,
                        });
                      }}
                      aria-label={`View ${contact.name} profile`}
                      className="relative shrink-0 cursor-pointer"
                    >
                      <MediaImage
                        src={contact.avatar}
                        alt={contact.name}
                        className="h-11 w-11 rounded-full object-cover border border-slate-700 hover:border-[#00E5FF]"
                      />
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#05091A] border border-slate-700">
                        <Lock className="h-2.5 w-2.5 text-[#00E5FF]" />
                      </span>
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenCreatorProfile?.({
                              uid: contact.uid,
                              zunoId: contact.zunoId,
                              name: contact.name,
                              handle: contact.handle,
                              avatar: contact.avatar,
                            });
                          }}
                          className="text-sm font-semibold text-white hover:text-[#00E5FF] hover:underline truncate cursor-pointer"
                        >
                          {contact.name}
                        </button>
                        {contact.hasBlueTick && (
                          <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />
                        )}
                        {contact.zunoId && (
                          <span className="font-mono text-[10px] font-semibold text-[#00E5FF] shrink-0">
                            ID {contact.zunoId}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 truncate mt-0.5">
                        {previewText}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {contact.timeLabel && (
                      <span className="text-[11px] font-mono text-slate-500">
                        {contact.timeLabel}
                      </span>
                    )}
                    {!blueTickUnlocked && (
                      <span className="rounded-md bg-[#121B42] border border-[#00E5FF]/35 px-2 py-0.5 text-[10px] font-bold text-[#00E5FF]">
                        Locked
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredContacts.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-400">
                {searchQuery
                  ? `No ZUNO creators match "${searchQuery}".`
                  : 'Other ZUNO creators will appear here as soon as they create their account.'}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0A112C] border border-slate-800/90 p-6 text-center space-y-2">
          <Bell className="mx-auto h-6 w-6 text-[#00E5FF]" />
          <p className="text-sm font-semibold text-white">No New Notifications</p>
          <p className="text-xs text-slate-400">
            Real likes, comments, and Blue Tick updates from ZUNO users appear here.
          </p>
        </div>
      )}
    </div>
  );
}
