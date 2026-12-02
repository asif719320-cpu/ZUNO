import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  BadgeCheck,
  Ban,
  Calendar,
  CheckCircle2,
  Coins,
  Crown,
  Eye,
  Flag,
  KeyRound,
  Lock,
  Play,
  PowerOff,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminRevenueTransaction,
  BlueTickRequestItem,
  BoundPayoutAccount,
  LiveRequestItem,
  ManagedUserAccount,
  PayoutProvider,
  PkrWithdrawalRecord,
  SafetyReportItem,
  UserRole,
  VideoPost,
  WithdrawalReviewItem,
} from '../types';
import { MediaImage } from './MediaImage';

function formatPkr(value: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

interface AdminLiveReviewModalProps {
  open: boolean;
  initialTab?: 'users' | 'bluetick' | 'treasury' | 'reports' | 'live';
  onClose: () => void;
  currentRole: UserRole;
  currentHandle: string;
  managedUsers: ManagedUserAccount[];
  allVideos: VideoPost[];
  requests: LiveRequestItem[];
  blueTickRequests: BlueTickRequestItem[];
  adminRevenuePkr: number;
  adminRevenueTxs: AdminRevenueTransaction[];
  ownerBoundAccount: BoundPayoutAccount | null;
  ownerHasPin: boolean;
  ownerWithdrawals: PkrWithdrawalRecord[];
  withdrawalReviews?: WithdrawalReviewItem[];
  userCoinsByHandle?: Record<string, number>;
  reports: SafetyReportItem[];
  onToggleUserAdminRole: (userId: string) => void;
  onWarnUser: (userId: string, warningText: string) => void;
  onToggleSuspendUser: (userId: string) => void;
  onRemoveUser: (userId: string) => void;
  onAddUserAccount: (name: string, handle: string, makeAdmin: boolean) => void;
  onVisitVideo: (videoId: string) => void;
  onVisitProfile?: (user: ManagedUserAccount) => void;
  onApprove: (id: string, feedback?: string) => void;
  onReject: (id: string, feedback?: string) => void;
  onRevoke: (id: string) => void;
  onApproveBlueTick: (id: string, feedback?: string) => void;
  onRejectBlueTick: (id: string, feedback?: string) => void;
  onRevokeBlueTick: (id: string) => void;
  onBindOwnerAccount: (
    provider: PayoutProvider,
    accountTitle: string,
    accountNumber: string
  ) => void;
  onRemoveOwnerAccount: () => void;
  onSetOwnerPin: (newPin: string, currentPin?: string) => { ok: boolean; error?: string };
  onWithdrawOwnerTreasury: (
    amountPkr: number,
    pin: string
  ) => { ok: boolean; error?: string };
  onOwnerSendCoins?: (
    targetHandle: string,
    coins: number
  ) => { ok: boolean; error?: string };
  onApproveUserWithdrawal?: (id: string) => void;
  onRejectUserWithdrawal?: (id: string) => void;
  onResolveReport: (
    id: string,
    status: 'warned' | 'suspended' | 'dismissed',
    adminNote?: string
  ) => void;
  onSetUserBlueTick?: (user: ManagedUserAccount, active: boolean) => void;
}

export function AdminLiveReviewModal({
  open,
  initialTab = 'users',
  onClose,
  currentRole,
  currentHandle,
  managedUsers,
  allVideos,
  requests,
  blueTickRequests,
  adminRevenuePkr,
  adminRevenueTxs,
  ownerBoundAccount,
  ownerHasPin,
  ownerWithdrawals,
  withdrawalReviews = [],
  userCoinsByHandle = {},
  reports,
  onToggleUserAdminRole,
  onWarnUser,
  onToggleSuspendUser,
  onRemoveUser,
  onAddUserAccount,
  onVisitVideo,
  onVisitProfile,
  onApprove,
  onReject,
  onRevoke,
  onApproveBlueTick,
  onRejectBlueTick,
  onRevokeBlueTick,
  onBindOwnerAccount,
  onRemoveOwnerAccount,
  onSetOwnerPin,
  onWithdrawOwnerTreasury,
  onOwnerSendCoins,
  onApproveUserWithdrawal,
  onRejectUserWithdrawal,
  onResolveReport,
  onSetUserBlueTick,
}: AdminLiveReviewModalProps) {
  const [adminTab, setAdminTab] = useState<
    'users' | 'bluetick' | 'treasury' | 'reports' | 'live'
  >(initialTab);

  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(
    managedUsers.find((u) => u.role !== 'owner')?.id || managedUsers[0]?.id || null
  );

  useEffect(() => {
    if (open) {
      setAdminTab(initialTab);
      setSelectedUserId((prev) => {
        if (prev && managedUsers.some((u) => u.id === prev && u.role !== 'owner')) {
          return prev;
        }
        return (
          managedUsers.find((u) => u.role !== 'owner')?.id ||
          managedUsers[0]?.id ||
          null
        );
      });
    }
  }, [open, initialTab, managedUsers]);
  const [warningInput, setWarningInput] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const [addFormOpen, setAddFormOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(
    requests[0]?.id || null
  );
  const [selectedBlueTickId, setSelectedBlueTickId] = useState<string | null>(
    blueTickRequests[0]?.id || null
  );
  const [selectedReportId, setSelectedReportId] = useState<string | null>(
    reports[0]?.id || null
  );
  const [reviewNote, setReviewNote] = useState('');
  const [blueTickNote, setBlueTickNote] = useState('');
  const [reportAdminNote, setReportAdminNote] = useState('');

  // Owner-only App Wallet state
  const [ownerProvider, setOwnerProvider] = useState<PayoutProvider>('Easypaisa');
  const [ownerTitle, setOwnerTitle] = useState('');
  const [ownerNumber, setOwnerNumber] = useState('');
  const [ownerWithdrawAmt, setOwnerWithdrawAmt] = useState('1000');
  const [ownerWithdrawPin, setOwnerWithdrawPin] = useState('');
  const [ownerPinChangeOpen, setOwnerPinChangeOpen] = useState(false);
  const [ownerCurPin, setOwnerCurPin] = useState('');
  const [ownerNewPin, setOwnerNewPin] = useState('');
  const [treasuryNotice, setTreasuryNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [giftTargetHandle, setGiftTargetHandle] = useState<string>(
    managedUsers.find((u) => u.role !== 'owner')?.handle || ''
  );
  const [giftCoinsInput, setGiftCoinsInput] = useState<string>('5000');
  const [userCoinSendNotice, setUserCoinSendNotice] = useState<string | null>(null);

  const isOwner = currentRole === 'owner';

  const visibleManagedUsers = useMemo(
    () => (isOwner ? managedUsers : managedUsers.filter((u) => u.role !== 'owner')),
    [managedUsers, isOwner]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return visibleManagedUsers;
    return visibleManagedUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        (u.zunoId ? u.zunoId.toLowerCase().includes(q) : false)
    );
  }, [visibleManagedUsers, userSearch]);

  if (!open) return null;

  const selectedUser =
    filteredUsers.find((u) => u.id === selectedUserId) ||
    filteredUsers.find((u) => u.role !== 'owner') ||
    filteredUsers[0] ||
    visibleManagedUsers[0] ||
    null;

  const selectedUserPosts = selectedUser
    ? allVideos.filter(
        (v) =>
          (selectedUser.uid && v.creatorUid === selectedUser.uid) ||
          v.creatorHandle.toLowerCase() === selectedUser.handle.toLowerCase() ||
          v.creatorName.toLowerCase() === selectedUser.name.toLowerCase()
      )
    : [];

  const selected =
    requests.find((r) => r.id === selectedId) || requests[0] || null;
  const selectedBlueTick =
    blueTickRequests.find((r) => r.id === selectedBlueTickId) ||
    blueTickRequests[0] ||
    null;
  const selectedReport =
    reports.find((r) => r.id === selectedReportId) || reports[0] || null;

  const meetsFollowers = selected ? selected.followersCount >= 1000 : false;
  const meetsAge = selected ? selected.accountAgeDays >= 30 : false;
  const isEligible = meetsFollowers && meetsAge;

  const pendingLiveCount = requests.filter((r) => r.status === 'pending').length;
  const pendingBlueTickCount = blueTickRequests.filter(
    (r) => r.status === 'pending'
  ).length;
  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;

  const handleVisitHandleFromReport = (handle: string) => {
    const found = visibleManagedUsers.find((u) => u.handle === handle);
    if (found) {
      setSelectedUserId(found.id);
      setConfirmRemoveId(null);
      setAdminTab('users');
    }
  };

  const handleCreateIdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const rawHandle = newHandle.trim() || newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '.');
    const normalizedHandle = rawHandle.includes('@') ? rawHandle : `@${rawHandle}`;
    onAddUserAccount(newName.trim(), normalizedHandle, false);
    setNewName('');
    setNewHandle('');
    setAddFormOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-label="ZUNO Owner Control"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/35 shadow-2xl shadow-[#8B5CF6]/20">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#060B22]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#00E5FF] text-[#05091A]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-white">
                  ZUNO Owner Control
                </h2>
                <span className="rounded-md bg-[#121B42] border border-[#00E5FF]/40 px-2 py-0.5 text-[10px] font-bold uppercase text-[#00E5FF]">
                  Owner Access · {currentHandle}
                </span>
                <span className="rounded-md bg-emerald-500/15 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300 tabular-nums">
                  {visibleManagedUsers.length} Registered ID{visibleManagedUsers.length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                Inspect registered IDs, send coins, grant Blue Tick, inspect complaints &amp; manage App Wallet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin tab"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 5-Tab Admin Switcher */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 border-b border-slate-800 bg-[#070C24] px-5 py-2.5">
          <button
            type="button"
            onClick={() => setAdminTab('users')}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              adminTab === 'users'
                ? 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A]'
                : 'bg-[#0A112C] text-slate-300 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Users</span>
            <span className="rounded-md bg-[#05091A]/80 px-1.5 py-0.5 text-[10px] font-bold text-[#00E5FF] tabular-nums">
              {visibleManagedUsers.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('bluetick')}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              adminTab === 'bluetick'
                ? 'bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#05091A]'
                : 'bg-[#0A112C] text-slate-300 hover:text-white'
            }`}
          >
            <BadgeCheck className="h-3.5 w-3.5" />
            <span>Blue Tick</span>
            {pendingBlueTickCount > 0 && (
              <span className="rounded-md bg-[#05091A]/85 px-1.5 py-0.5 text-[10px] font-bold text-[#00E5FF] tabular-nums">
                {pendingBlueTickCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('treasury')}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              adminTab === 'treasury'
                ? 'bg-gradient-to-r from-emerald-400 to-[#00E5FF] text-[#05091A]'
                : 'bg-[#0A112C] text-slate-300 hover:text-white'
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>App Wallet</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('reports')}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              adminTab === 'reports'
                ? 'bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white'
                : 'bg-[#0A112C] text-slate-300 hover:text-white'
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Reports</span>
            {pendingReportsCount > 0 && (
              <span className="rounded-md bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                {pendingReportsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('live')}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              adminTab === 'live'
                ? 'bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] text-white'
                : 'bg-[#0A112C] text-slate-300 hover:text-white'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Live</span>
            {pendingLiveCount > 0 && (
              <span className="rounded-md bg-[#00E5FF] px-1.5 py-0.5 text-[10px] font-bold text-[#05091A] tabular-nums">
                {pendingLiveCount}
              </span>
            )}
          </button>
        </div>

        {/* TAB 1: USERS & ADMINS (VISIT ID, WARN, REMOVE, ASSIGN ADMIN) */}
        {adminTab === 'users' && (
          <div className="grid flex-1 overflow-hidden grid-cols-1 md:grid-cols-12">
            {/* Left Directory List */}
            <div className="md:col-span-5 flex flex-col border-b md:border-b-0 md:border-r border-slate-800 max-h-64 md:max-h-full overflow-hidden">
              <div className="p-3 border-b border-slate-800 space-y-2 bg-[#080E27]">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search ZUNO ID, name or @handle..."
                      className="w-full min-h-[36px] rounded-xl bg-[#05091A] border border-slate-700 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddFormOpen((v) => !v)}
                    aria-label="Add or promote friend ID"
                    className="flex min-h-[36px] items-center gap-1 rounded-xl bg-[#121B42] border border-[#00E5FF]/40 px-2.5 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer shrink-0"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add ID
                  </button>
                </div>

                {addFormOpen && (
                  <form
                    onSubmit={handleCreateIdSubmit}
                    className="rounded-xl bg-[#05091A] border border-[#8B5CF6]/50 p-2.5 space-y-2"
                  >
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="User full name (e.g. Bilal Khan)"
                      className="w-full min-h-[34px] rounded-lg bg-[#0A112C] border border-slate-700 px-2.5 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newHandle}
                      onChange={(e) => setNewHandle(e.target.value)}
                      placeholder="@handle (optional)"
                      className="w-full min-h-[34px] rounded-lg bg-[#0A112C] border border-slate-700 px-2.5 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="w-full min-h-[34px] rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-xs font-bold text-[#05091A] cursor-pointer"
                    >
                      Save Account ID
                    </button>
                  </form>
                )}
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
                {filteredUsers.map((user) => {
                  const active = selectedUser?.id === user.id;
                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => {
                        setSelectedUserId(user.id);
                        setConfirmRemoveId(null);
                        setWarningInput('');
                      }}
                      className={`flex w-full items-center justify-between gap-2.5 px-4 py-3 text-left transition-colors cursor-pointer ${
                        active ? 'bg-[#121B42]' : 'hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MediaImage
                          src={user.avatar}
                          alt={user.name}
                          className="h-10 w-10 rounded-full object-cover shrink-0 border border-slate-700"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-white truncate">
                              {user.name}
                            </p>
                            {user.role === 'owner' && (
                              <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                            )}
                            {user.role === 'admin' && (
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 truncate">
                            {user.zunoId ? `ID: ${user.zunoId} · ${user.handle}` : user.handle}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-0.5 shrink-0">
                        <span
                          className={`text-[10px] font-bold uppercase ${
                            user.role === 'owner'
                              ? 'text-amber-300'
                              : user.role === 'admin'
                              ? 'text-[#00E5FF]'
                              : 'text-slate-400'
                          }`}
                        >
                          {user.role}
                        </span>
                        {user.status === 'suspended' ? (
                          <span className="text-[10px] font-semibold text-rose-400">
                            Suspended
                          </span>
                        ) : user.warnings.length > 0 ? (
                          <span className="text-[10px] font-semibold text-amber-300">
                            {user.warnings.length} warn
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Selected ID Inspection & Controls */}
            <div className="md:col-span-7 overflow-y-auto p-5 space-y-4">
              {selectedUser ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <MediaImage
                        src={selectedUser.avatar}
                        alt={selectedUser.name}
                        className="h-14 w-14 rounded-full object-cover border-2 border-[#00E5FF]/60"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-white">
                            {selectedUser.name}
                          </h3>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                              selectedUser.role === 'owner'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                                : selectedUser.role === 'admin'
                                ? 'bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/40'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {selectedUser.role}
                          </span>
                        </div>
                        <p className="text-xs text-[#00E5FF] mt-0.5">
                          {selectedUser.zunoId ? `ZUNO ID: ${selectedUser.zunoId} · ` : ''}
                          {selectedUser.handle.toLowerCase() === selectedUser.email.toLowerCase()
                            ? selectedUser.email
                            : `${selectedUser.handle} · ${selectedUser.email}`}
                        </p>
                      </div>
                    </div>

                    {selectedUser.role === 'owner' ? (
                      <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl bg-amber-500/10 border border-amber-400/35 px-3 text-[11px] font-bold text-amber-300">
                        <Crown className="h-3.5 w-3.5" />
                        Owner ID (Single Account)
                      </span>
                    ) : onVisitProfile ? (
                      <button
                        type="button"
                        onClick={() => {
                          onVisitProfile(selectedUser);
                          onClose();
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#121B42] border border-[#00E5FF]/40 px-3 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Visit Profile
                      </button>
                    ) : null}
                  </div>

                  {/* Inspected ID Profile Summary & Metrics */}
                  <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3.5 space-y-2.5">
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {selectedUser.bio}
                    </p>
                    <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/80 text-center">
                      <div>
                        <p className="font-mono text-sm font-bold text-white tabular-nums">
                          {selectedUser.followersCount.toLocaleString()}
                        </p>
                        <p className="text-[10px] text-slate-400">Followers</p>
                      </div>
                      <div>
                        <p className="font-mono text-sm font-bold text-white tabular-nums">
                          {selectedUser.accountAgeDays}d
                        </p>
                        <p className="text-[10px] text-slate-400">Account Age</p>
                      </div>
                      <div>
                        <p className="font-mono text-sm font-bold text-white tabular-nums">
                          {selectedUserPosts.length}
                        </p>
                        <p className="text-[10px] text-slate-400">Posts</p>
                      </div>
                    </div>
                  </div>

                  {/* Owner-Only Unlimited Coins Grant */}
                  {isOwner && selectedUser.role !== 'owner' && (
                    <>

                      {onOwnerSendCoins && (
                        <div className="rounded-2xl bg-[#05091A] border border-[#00E5FF]/40 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                              <Coins className="h-3.5 w-3.5 text-[#00E5FF]" />
                              Send Unlimited Coins → {selectedUser.handle}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-[#00E5FF]">
                              Current: {(userCoinsByHandle[selectedUser.handle] ?? 0).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {[500, 1000, 5000, 25000].map((qty) => (
                              <button
                                key={qty}
                                type="button"
                                onClick={() => {
                                  const res = onOwnerSendCoins(selectedUser.handle, qty);
                                  if (res.ok) {
                                    setUserCoinSendNotice(
                                      `Sent +${qty.toLocaleString()} Coins to ${selectedUser.handle}.`
                                    );
                                    window.setTimeout(() => setUserCoinSendNotice(null), 2600);
                                  }
                                }}
                                className="min-h-[32px] rounded-lg bg-[#121B42] border border-[#00E5FF]/40 px-2.5 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] cursor-pointer"
                              >
                                +{qty.toLocaleString()}
                              </button>
                            ))}
                            <div className="flex items-center gap-1.5 ml-auto">
                              <input
                                type="number"
                                min={1}
                                value={giftCoinsInput}
                                onChange={(e) => setGiftCoinsInput(e.target.value)}
                                placeholder="Any amount"
                                className="w-24 min-h-[32px] rounded-lg bg-[#0A112C] border border-slate-700 px-2 font-mono text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const amt = Math.floor(Number(giftCoinsInput));
                                  if (!amt || amt <= 0) return;
                                  const res = onOwnerSendCoins(selectedUser.handle, amt);
                                  if (res.ok) {
                                    setUserCoinSendNotice(
                                      `Sent +${amt.toLocaleString()} Coins to ${selectedUser.handle}.`
                                    );
                                    window.setTimeout(() => setUserCoinSendNotice(null), 2600);
                                  }
                                }}
                                className="min-h-[32px] rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] px-3 text-[11px] font-bold text-[#05091A] cursor-pointer"
                              >
                                Send
                              </button>
                            </div>
                          </div>
                          {userCoinSendNotice && (
                            <p className="text-[11px] font-semibold text-emerald-300">
                              {userCoinSendNotice}
                            </p>
                          )}
                        </div>
                      )}

                      {onSetUserBlueTick && selectedUser.uid && (
                        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#05091A] border border-slate-800 px-3.5 py-2.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                            <BadgeCheck className="h-4 w-4 text-[#00E5FF]" />
                            Verified Blue Tick (Cross-Device)
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSetUserBlueTick(selectedUser, true)}
                              className="min-h-[30px] rounded-lg bg-[#00E5FF]/15 border border-[#00E5FF]/50 px-2.5 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] cursor-pointer"
                            >
                              Activate
                            </button>
                            <button
                              type="button"
                              onClick={() => onSetUserBlueTick(selectedUser, false)}
                              className="min-h-[30px] rounded-lg bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* Visit User's Posts */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <Eye className="h-3.5 w-3.5 text-[#00E5FF]" />
                      Visit {selectedUser.handle} Posts ({selectedUserPosts.length})
                    </p>
                    {selectedUserPosts.length === 0 ? (
                      <p className="text-xs text-slate-500 rounded-xl bg-[#05091A] border border-slate-800 px-3 py-2.5">
                        This ID has not published any videos or photos yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {selectedUserPosts.map((post) => (
                          <button
                            key={post.id}
                            type="button"
                            onClick={() => {
                              onVisitVideo(post.id);
                              onClose();
                            }}
                            className="flex items-center gap-2.5 rounded-xl bg-[#05091A] border border-slate-800 p-2 text-left hover:border-[#00E5FF] transition-colors cursor-pointer"
                          >
                            <MediaImage
                              src={post.thumbnail}
                              alt={post.title}
                              className="h-12 w-10 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white truncate">
                                {post.title}
                              </p>
                              <p className="text-[10px] text-[#00E5FF] inline-flex items-center gap-1 mt-0.5">
                                <Play className="h-2.5 w-2.5 fill-current" />
                                Visit Post
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Existing Warnings Log */}
                  {selectedUser.warnings.length > 0 && (
                    <div className="rounded-2xl bg-amber-500/10 border border-amber-400/40 p-3 space-y-1.5">
                      <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Warnings Sent ({selectedUser.warnings.length})
                      </p>
                      <ul className="space-y-1 text-xs text-amber-100">
                        {selectedUser.warnings.map((w, idx) => (
                          <li key={idx}>• {w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Warn / Suspend / Remove Controls (for non-owner IDs) */}
                  {selectedUser.role !== 'owner' && (
                    <div className="space-y-3 border-t border-slate-800 pt-3">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const msg =
                            warningInput.trim() ||
                            'Official Owner Warning: Please follow ZUNO community safety rules.';
                          onWarnUser(selectedUser.id, msg);
                          setWarningInput('');
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={warningInput}
                          onChange={(e) => setWarningInput(e.target.value)}
                          placeholder="Write warning message for this ID..."
                          className="flex-1 min-h-[40px] rounded-xl bg-[#05091A] border border-slate-700 px-3 text-xs text-white focus:border-amber-400 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="min-h-[40px] px-3.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-xs font-bold text-amber-200 hover:bg-amber-500/30 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Warn ID
                        </button>
                      </form>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleSuspendUser(selectedUser.id)}
                          className={`min-h-[42px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border cursor-pointer ${
                            selectedUser.status === 'suspended'
                              ? 'bg-[#00E5FF]/15 border-[#00E5FF]/50 text-[#00E5FF]'
                              : 'bg-[#121B42] border-amber-400/40 text-amber-200 hover:bg-amber-500/15'
                          }`}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          {selectedUser.status === 'suspended'
                            ? 'Restore ID'
                            : 'Suspend ID'}
                        </button>

                        {confirmRemoveId === selectedUser.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onRemoveUser(selectedUser.id);
                              setConfirmRemoveId(null);
                              setSelectedUserId(null);
                            }}
                            className="min-h-[42px] rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-500 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Confirm Remove ID
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(selectedUser.id)}
                            className="min-h-[42px] rounded-xl bg-rose-600/20 border border-rose-500/50 text-xs font-bold text-rose-200 hover:bg-rose-600/35 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove ID
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-400">Select an account ID to inspect.</p>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: COMPLAINTS & SAFETY REPORTS */}
        {adminTab === 'reports' && (
          <div className="grid flex-1 overflow-hidden grid-cols-1 md:grid-cols-12">
            {/* Reports Queue List */}
            <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-slate-800 overflow-y-auto divide-y divide-slate-800/70 max-h-56 md:max-h-full">
              {reports.map((rep) => {
                const active = selectedReport?.id === rep.id;
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => {
                      setSelectedReportId(rep.id);
                      setReportAdminNote(rep.adminNote || '');
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#121B42]' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {rep.targetHandle}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {rep.targetType.toUpperCase()} · {rep.reason}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-semibold capitalize shrink-0 ${
                        rep.status === 'pending'
                          ? 'text-amber-300'
                          : rep.status === 'suspended'
                          ? 'text-rose-400'
                          : rep.status === 'warned'
                          ? 'text-[#A78BFA]'
                          : 'text-[#00E5FF]'
                      }`}
                    >
                      {rep.status}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Report Inspection Detail */}
            <div className="md:col-span-7 overflow-y-auto p-5 space-y-4">
              {selectedReport ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400">
                        <ShieldAlert className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          {selectedReport.targetLabel}
                        </h3>
                        <p className="text-xs text-[#00E5FF]">
                          {selectedReport.targetHandle} · {selectedReport.createdAt}
                        </p>
                      </div>
                    </div>
                    {visibleManagedUsers.some(
                      (u) => u.handle === selectedReport.targetHandle
                    ) && (
                      <button
                        type="button"
                        onClick={() =>
                          handleVisitHandleFromReport(selectedReport.targetHandle)
                        }
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#121B42] border border-[#00E5FF]/40 px-3 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Visit ID
                      </button>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#121B42]/70 border border-slate-800 p-3.5 space-y-1.5 text-xs">
                    <p className="text-slate-400">
                      Complaint filed by{' '}
                      <span className="text-white font-semibold">
                        {selectedReport.reportedBy}
                      </span>{' '}
                      ({selectedReport.targetType})
                    </p>
                    <p className="text-sm text-white">{selectedReport.reason}</p>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-report-note"
                      className="block text-xs font-semibold text-slate-300 mb-1.5"
                    >
                      Owner Moderation Note
                    </label>
                    <input
                      id="admin-report-note"
                      type="text"
                      value={reportAdminNote}
                      onChange={(e) => setReportAdminNote(e.target.value)}
                      placeholder="Document warning or suspension reason..."
                      className="w-full min-h-[40px] rounded-xl bg-[#05091A] border border-slate-700 px-3.5 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onResolveReport(
                          selectedReport.id,
                          'warned',
                          reportAdminNote.trim() || 'Warning issued by Owner.'
                        )
                      }
                      className="min-h-[42px] rounded-xl bg-[#121B42] border border-amber-400/50 text-xs font-bold text-amber-200 hover:bg-amber-500/15 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Warn
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onResolveReport(
                          selectedReport.id,
                          'suspended',
                          reportAdminNote.trim() ||
                            'Account suspended for safety violation.'
                        )
                      }
                      className="min-h-[42px] rounded-xl bg-rose-600/25 border border-rose-500/60 text-xs font-bold text-rose-200 hover:bg-rose-600/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Suspend
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onResolveReport(
                          selectedReport.id,
                          'dismissed',
                          reportAdminNote.trim() || 'No violation found.'
                        )
                      }
                      className="min-h-[42px] rounded-xl bg-[#05091A] border border-slate-700 text-xs font-semibold text-slate-300 hover:border-[#00E5FF] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-400">No complaints queued.</p>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: LIVE APPROVALS */}
        {adminTab === 'live' && (
          <div className="grid flex-1 overflow-hidden grid-cols-1 md:grid-cols-12">
            {/* Request Queue List */}
            <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-slate-800 overflow-y-auto divide-y divide-slate-800/70 max-h-56 md:max-h-full">
              {requests.map((req) => {
                const active = selected?.id === req.id;
                const eligible = req.followersCount >= 1000 && req.accountAgeDays >= 30;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(req.id);
                      setReviewNote(req.adminFeedback || '');
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#121B42]' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MediaImage
                        src={req.avatar}
                        alt={req.creatorName}
                        className="h-10 w-10 rounded-full object-cover shrink-0 border border-slate-700"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {req.creatorHandle}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400 tabular-nums truncate">
                          {req.followersCount.toLocaleString()} flw · {req.accountAgeDays}d
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-[11px] font-semibold capitalize shrink-0 ${
                        req.status === 'approved'
                          ? 'text-[#00E5FF]'
                          : req.status === 'pending'
                          ? 'text-[#A78BFA]'
                          : req.status === 'rejected'
                          ? 'text-rose-400'
                          : eligible
                          ? 'text-slate-300'
                          : 'text-slate-500'
                      }`}
                    >
                      {req.status === 'not_requested' ? 'Draft' : req.status}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Inspection & Approval Detail Pane */}
            <div className="md:col-span-7 overflow-y-auto p-5 space-y-4">
              {selected ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <MediaImage
                        src={selected.avatar}
                        alt={selected.creatorName}
                        className="h-12 w-12 rounded-full object-cover border border-[#00E5FF]/50"
                      />
                      <div>
                        <h3 className="text-base font-bold text-white">
                          {selected.creatorName}
                        </h3>
                        <p className="text-xs text-[#00E5FF]">
                          {selected.creatorHandle} <span aria-hidden="true">·</span>{' '}
                          {selected.submittedAt}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold uppercase text-slate-300">
                      {selected.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className={`rounded-2xl p-3.5 border ${
                        meetsFollowers
                          ? 'bg-[#05091A] border-[#00E5FF]/40'
                          : 'bg-[#05091A] border-rose-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[#00E5FF]" />
                          Followers
                        </span>
                        {meetsFollowers ? (
                          <CheckCircle2 className="h-4 w-4 text-[#00E5FF]" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-400" />
                        )}
                      </div>
                      <p className="font-mono text-lg font-bold text-white tabular-nums">
                        {selected.followersCount.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Min required: 1,000
                      </p>
                    </div>

                    <div
                      className={`rounded-2xl p-3.5 border ${
                        meetsAge
                          ? 'bg-[#05091A] border-[#00E5FF]/40'
                          : 'bg-[#05091A] border-rose-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#8B5CF6]" />
                          Account Age
                        </span>
                        {meetsAge ? (
                          <CheckCircle2 className="h-4 w-4 text-[#00E5FF]" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-400" />
                        )}
                      </div>
                      <p className="font-mono text-lg font-bold text-white tabular-nums">
                        {selected.accountAgeDays} days
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Min required: 30 days
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#121B42]/70 border border-slate-800 p-3.5">
                    <p className="text-xs font-semibold text-slate-300 mb-1">
                      Creator Request Note ({selected.postsCount} posts)
                    </p>
                    <p className="text-sm text-white leading-relaxed">{selected.note}</p>
                  </div>

                  {!isEligible && (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-200">
                      This account has not met the 1,000 followers and 30-day age rule yet.
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="admin-review-note"
                      className="block text-xs font-semibold text-slate-300 mb-1.5"
                    >
                      Owner Review Note (optional)
                    </label>
                    <input
                      id="admin-review-note"
                      type="text"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Add inspection comment for creator..."
                      className="w-full min-h-[40px] rounded-xl bg-[#05091A] border border-slate-700 px-3.5 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={!isEligible}
                      onClick={() =>
                        onApprove(selected.id, reviewNote.trim() || undefined)
                      }
                      className={`flex-1 min-w-[150px] min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-opacity ${
                        isEligible
                          ? 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A] cursor-pointer hover:opacity-95'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Radio className="h-4 w-4" />
                      {selected.status === 'approved'
                        ? 'Live Enabled'
                        : 'Approve & Enable Live'}
                    </button>

                    {selected.status === 'approved' ? (
                      <button
                        type="button"
                        onClick={() => onRevoke(selected.id)}
                        className="min-h-[44px] px-4 rounded-xl bg-rose-600/20 border border-rose-400/50 text-xs font-semibold text-rose-200 hover:bg-rose-600/30 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <PowerOff className="h-4 w-4" />
                        Turn Off Live
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onReject(
                            selected.id,
                            reviewNote.trim() || 'Requirements not met.'
                          )
                        }
                        className="min-h-[44px] px-4 rounded-xl bg-[#121B42] border border-rose-400/40 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-400">No requests in the queue.</p>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: BLUE TICK APPROVALS & ADMIN PKR WALLET */}
        {adminTab === 'bluetick' && (
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* App / Admin Treasury Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#080E27] px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00E5FF]/15 border border-[#00E5FF]/40 text-[#00E5FF]">
                  <Wallet className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    ZUNO App Wallet Balance
                  </p>
                  <p className="font-mono text-lg font-extrabold text-[#00E5FF] tabular-nums">
                    Rs. {adminRevenuePkr.toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {adminRevenueTxs.slice(0, 2).map((tx) => (
                  <div
                    key={tx.id}
                    className="rounded-xl bg-[#05091A] border border-slate-800 px-3 py-1.5 text-slate-300"
                  >
                    <span className="font-semibold text-white">{tx.fromHandle}</span>{' '}
                    <span
                      className={`font-mono font-bold ${
                        tx.amountPkr >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {tx.amountPkr >= 0 ? `+Rs. ${tx.amountPkr.toLocaleString()}` : `-Rs. ${Math.abs(tx.amountPkr).toLocaleString()}`}
                    </span>{' '}
                    <span className="text-slate-400">({tx.method})</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid flex-1 overflow-hidden grid-cols-1 md:grid-cols-12">
              {/* Left Request Queue */}
              <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-slate-800 overflow-y-auto divide-y divide-slate-800/70 max-h-56 md:max-h-full">
                {blueTickRequests.map((req) => {
                  const active = selectedBlueTick?.id === req.id;
                  return (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => {
                        setSelectedBlueTickId(req.id);
                        setBlueTickNote(req.adminFeedback || '');
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                        active ? 'bg-[#121B42]' : 'hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MediaImage
                          src={req.avatar}
                          alt={req.creatorName}
                          className="h-10 w-10 rounded-full object-cover shrink-0 border border-slate-700"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate inline-flex items-center gap-1">
                            <span>{req.creatorHandle}</span>
                            {req.status === 'approved' && (
                              <BadgeCheck className="h-3.5 w-3.5 text-[#00E5FF] shrink-0" />
                            )}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400 tabular-nums truncate">
                            Rs. {req.amountPaidPkr.toLocaleString()} · {req.paymentMethod}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-semibold capitalize shrink-0 ${
                          req.status === 'approved'
                            ? 'text-[#00E5FF]'
                            : req.status === 'pending'
                            ? 'text-amber-300'
                            : 'text-rose-400'
                        }`}
                      >
                        {req.status}
                      </span>
                    </button>
                  );
                })}
                {blueTickRequests.length === 0 && (
                  <p className="p-4 text-xs text-slate-400">
                    No Blue Tick requests yet.
                  </p>
                )}
              </div>

              {/* Right Blue Tick Inspection Pane */}
              <div className="md:col-span-7 overflow-y-auto p-5 space-y-4">
                {selectedBlueTick ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <MediaImage
                          src={selectedBlueTick.avatar}
                          alt={selectedBlueTick.creatorName}
                          className="h-12 w-12 rounded-full object-cover border border-[#00E5FF]/50"
                        />
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-white inline-flex items-center gap-1.5">
                            <span>{selectedBlueTick.creatorName}</span>
                            {selectedBlueTick.status === 'approved' && (
                              <BadgeCheck className="h-4 w-4 text-[#00E5FF]" />
                            )}
                          </h3>
                          <p className="text-xs text-[#00E5FF] truncate">
                            {selectedBlueTick.creatorHandle} · {selectedBlueTick.submittedAt}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleVisitHandleFromReport(selectedBlueTick.creatorHandle)
                        }
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#121B42] border border-[#00E5FF]/40 px-3 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF]/15 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Visit ID
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3">
                        <p className="text-[11px] text-slate-400">Fee Received</p>
                        <p className="font-mono text-sm font-bold text-emerald-300 mt-0.5 tabular-nums">
                          Rs. {selectedBlueTick.amountPaidPkr.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3">
                        <p className="text-[11px] text-slate-400">Followers</p>
                        <p className="font-mono text-sm font-bold text-white mt-0.5 tabular-nums">
                          {selectedBlueTick.followersCount.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3">
                        <p className="text-[11px] text-slate-400">Account Age</p>
                        <p className="font-mono text-sm font-bold text-white mt-0.5 tabular-nums">
                          {selectedBlueTick.accountAgeDays} days
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#121B42]/70 border border-slate-800 p-3.5">
                      <p className="text-xs font-semibold text-slate-300 mb-1">
                        Verification Request Note ({selectedBlueTick.paymentMethod})
                      </p>
                      <p className="text-sm text-white leading-relaxed">
                        {selectedBlueTick.note}
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-bluetick-note"
                        className="block text-xs font-semibold text-slate-300 mb-1.5"
                      >
                        Owner Review Feedback (optional)
                      </label>
                      <input
                        id="admin-bluetick-note"
                        type="text"
                        value={blueTickNote}
                        onChange={(e) => setBlueTickNote(e.target.value)}
                        placeholder="Add ID review note for the user..."
                        className="w-full min-h-[40px] rounded-xl bg-[#05091A] border border-slate-700 px-3.5 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onApproveBlueTick(
                            selectedBlueTick.id,
                            blueTickNote.trim() || undefined
                          )
                        }
                        className="flex-1 min-w-[160px] min-h-[44px] rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-xs font-bold text-[#05091A] inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer"
                      >
                        <BadgeCheck className="h-4 w-4" />
                        {selectedBlueTick.status === 'approved'
                          ? 'Blue Tick Approved (30d)'
                          : 'Approve Blue Tick (30d)'}
                      </button>

                      {selectedBlueTick.status === 'approved' ? (
                        <button
                          type="button"
                          onClick={() => onRevokeBlueTick(selectedBlueTick.id)}
                          className="min-h-[44px] px-4 rounded-xl bg-rose-600/20 border border-rose-400/50 text-xs font-semibold text-rose-200 hover:bg-rose-600/30 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <PowerOff className="h-4 w-4" />
                          Remove Blue Tick
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={selectedBlueTick.status === 'rejected'}
                          onClick={() =>
                            onRejectBlueTick(
                              selectedBlueTick.id,
                              blueTickNote.trim() ||
                                'ID verification declined — Rs. 1,000 refunded to wallet.'
                            )
                          }
                          className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold ${
                            selectedBlueTick.status === 'rejected'
                              ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                              : 'bg-[#121B42] border-rose-400/40 text-rose-300 hover:bg-rose-500/15 cursor-pointer'
                          }`}
                        >
                          {selectedBlueTick.status === 'rejected'
                            ? 'Rejected (Refunded)'
                            : 'Reject & Refund Rs. 1,000'}
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-400">
                    Select a Blue Tick application to review the user&apos;s ID.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: OWNER-ONLY APP TREASURY WALLET & EASYPAISA/JAZZCASH WITHDRAWALS */}
        {adminTab === 'treasury' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* App Wallet Revenue Banner */}
            <div className="rounded-2xl bg-gradient-to-br from-[#121B42] via-[#152459] to-[#08102B] border border-[#00E5FF]/45 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  ZUNO App Treasury Balance
                </p>
                <p className="font-mono text-3xl font-extrabold text-[#00E5FF] mt-1 tabular-nums">
                  Rs. {formatPkr(adminRevenuePkr)}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Blue Tick Rs. 1,000 + Coin Purchases (Rs. 1,000 = 800 Coins) − Auto Rs. 0.70/coin Gift Payouts
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border ${
                  isOwner
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                {isOwner ? 'Owner Withdrawal Authority' : 'Owner Only'}
              </span>
            </div>

            {treasuryNotice && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                  treasuryNotice.type === 'ok'
                    ? 'border-[#00E5FF]/50 bg-[#00E5FF]/10 text-[#00E5FF]'
                    : 'border-rose-500/60 bg-rose-500/15 text-rose-200'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{treasuryNotice.text}</span>
              </div>
            )}

            {!isOwner ? (
              <div className="rounded-2xl bg-rose-500/10 border border-rose-500/45 p-5 text-center space-y-2">
                <Lock className="h-7 w-7 text-rose-400 mx-auto" />
                <h3 className="text-sm font-bold text-white">
                  Owner Permission Required
                </h3>
                <p className="text-xs text-rose-200 max-w-md mx-auto leading-relaxed">
                  Only the Primary Owner can bind Easypaisa / JazzCash accounts or withdraw funds from the ZUNO App Wallet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Owner Permanent Easypaisa / JazzCash Account */}
                <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Owner Easypaisa / JazzCash
                    </h3>
                    {ownerBoundAccount && (
                      <span className="rounded-md bg-emerald-500/15 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        Saved Permanently
                      </span>
                    )}
                  </div>

                  {ownerBoundAccount ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0A112C] border border-[#00E5FF]/40 p-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          {ownerBoundAccount.provider} · {ownerBoundAccount.accountTitle}
                        </p>
                        <p className="font-mono text-xs text-[#00E5FF] mt-0.5">
                          {ownerBoundAccount.accountNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveOwnerAccount();
                          setTreasuryNotice({
                            type: 'ok',
                            text: 'Owner payout account removed.',
                          });
                        }}
                        className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl bg-rose-600/20 border border-rose-500/50 px-2.5 text-xs font-bold text-rose-200 hover:bg-rose-600/35 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const clean = ownerNumber.replace(/\D/g, '');
                        if (!ownerTitle.trim() || clean.length < 10) {
                          setTreasuryNotice({
                            type: 'err',
                            text: 'Enter Owner name and valid 11-digit Easypaisa/JazzCash number.',
                          });
                          return;
                        }
                        onBindOwnerAccount(ownerProvider, ownerTitle.trim(), clean);
                        setOwnerTitle('');
                        setOwnerNumber('');
                        setTreasuryNotice({
                          type: 'ok',
                          text: `Owner ${ownerProvider} (${clean}) saved permanently.`,
                        });
                      }}
                      className="space-y-2"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        {(['Easypaisa', 'JazzCash'] as const).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setOwnerProvider(p)}
                            className={`min-h-[34px] rounded-xl text-xs font-bold border cursor-pointer ${
                              ownerProvider === p
                                ? 'border-[#00E5FF] bg-[#121B42] text-[#00E5FF]'
                                : 'border-slate-800 bg-[#0A112C] text-slate-300'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={ownerTitle}
                        onChange={(e) => setOwnerTitle(e.target.value)}
                        placeholder="Owner account title"
                        className="w-full min-h-[38px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={13}
                        value={ownerNumber}
                        onChange={(e) => setOwnerNumber(e.target.value)}
                        placeholder={`${ownerProvider} number (03XX...)`}
                        className="w-full min-h-[38px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="w-full min-h-[38px] rounded-xl bg-[#121B42] border border-[#00E5FF]/50 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer"
                      >
                        Save Owner {ownerProvider} Permanently
                      </button>
                    </form>
                  )}

                  {/* Owner 4-Digit PIN Control */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                        <KeyRound className="h-3.5 w-3.5 text-[#00E5FF]" />
                        {ownerHasPin ? 'Owner 4-Digit PIN Active' : 'Set Owner 4-Digit PIN'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setOwnerPinChangeOpen((v) => !v)}
                        className="text-[11px] font-bold text-[#00E5FF] hover:underline cursor-pointer"
                      >
                        {ownerPinChangeOpen ? 'Cancel' : 'Change PIN'}
                      </button>
                    </div>
                    {ownerPinChangeOpen && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const res = onSetOwnerPin(
                            ownerNewPin,
                            ownerHasPin ? ownerCurPin : undefined
                          );
                          if (!res.ok) {
                            setTreasuryNotice({
                              type: 'err',
                              text: res.error || 'Could not update Owner Code.',
                            });
                            return;
                          }
                          setOwnerCurPin('');
                          setOwnerNewPin('');
                          setOwnerPinChangeOpen(false);
                          setTreasuryNotice({
                            type: 'ok',
                            text: 'Owner 4-digit security & Control Panel code updated.',
                          });
                        }}
                        className={`grid gap-1.5 ${
                          ownerHasPin ? 'grid-cols-3' : 'grid-cols-2'
                        }`}
                      >
                        {ownerHasPin && (
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={ownerCurPin}
                            onChange={(e) =>
                              setOwnerCurPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                            }
                            placeholder="Old Code"
                            className="min-h-[34px] rounded-lg bg-[#0A112C] border border-slate-700 px-2 font-mono text-xs text-white"
                          />
                        )}
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={ownerNewPin}
                          onChange={(e) =>
                            setOwnerNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder="New 4-digit"
                          className="min-h-[34px] rounded-lg bg-[#0A112C] border border-slate-700 px-2 font-mono text-xs text-white"
                        />
                        <button
                          type="submit"
                          className="min-h-[34px] rounded-lg bg-[#8B5CF6] text-xs font-bold text-white cursor-pointer"
                        >
                          Save
                        </button>
                      </form>
                    )}
                    <p className="text-[10px] text-slate-400">
                      Your personal 4-digit Owner Code protects Control Panel access &amp; withdrawals.
                    </p>
                  </div>
                </div>

                {/* Owner Withdraw Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const amt = Math.floor(Number(ownerWithdrawAmt));
                    const res = onWithdrawOwnerTreasury(amt, ownerWithdrawPin);
                    if (!res.ok) {
                      setTreasuryNotice({
                        type: 'err',
                        text: res.error || 'Owner withdrawal failed.',
                      });
                      return;
                    }
                    setOwnerWithdrawPin('');
                    setTreasuryNotice({
                      type: 'ok',
                      text: `Rs. ${amt.toLocaleString()} sent to Owner ${
                        ownerBoundAccount?.provider || ''
                      } (${ownerBoundAccount?.accountNumber || ''}).`,
                    });
                  }}
                  className="rounded-2xl bg-[#05091A] border border-slate-800 p-4 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Withdraw App Funds (Owner Only)
                    </h3>
                    <div>
                      <label
                        htmlFor="owner-withdraw-amt"
                        className="block text-[11px] text-slate-400 mb-1"
                      >
                        Amount (Rs.)
                      </label>
                      <input
                        id="owner-withdraw-amt"
                        type="number"
                        min={100}
                        max={Math.max(100, adminRevenuePkr)}
                        value={ownerWithdrawAmt}
                        onChange={(e) => setOwnerWithdrawAmt(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="owner-withdraw-pin"
                        className="block text-[11px] text-slate-400 mb-1"
                      >
                        Owner 4-Digit Security PIN
                      </label>
                      <input
                        id="owner-withdraw-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={ownerWithdrawPin}
                        onChange={(e) =>
                          setOwnerWithdrawPin(
                            e.target.value.replace(/\D/g, '').slice(0, 4)
                          )
                        }
                        placeholder="Enter your 4-digit code"
                        className="w-full min-h-[40px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      !ownerBoundAccount ||
                      adminRevenuePkr < 100 ||
                      !/^\d{4}$/.test(ownerWithdrawPin)
                    }
                    className={`w-full min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 ${
                      ownerBoundAccount &&
                      adminRevenuePkr >= 100 &&
                      /^\d{4}$/.test(ownerWithdrawPin)
                        ? 'bg-gradient-to-r from-emerald-400 to-[#00E5FF] text-[#05091A] cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <ArrowDownToLine className="h-4 w-4" />
                    {ownerBoundAccount
                      ? `Withdraw to Owner ${ownerBoundAccount.provider}`
                      : 'Bind Owner Easypaisa / JazzCash First'}
                  </button>
                </form>
              </div>
            )}

            {/* Incoming & Owner Withdrawal Transactions (Owner Only) */}
            {isOwner && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Incoming App Revenue
                  </h4>
                  <div className="rounded-2xl bg-[#05091A] border border-slate-800 divide-y divide-slate-800/80 max-h-48 overflow-y-auto">
                    {adminRevenueTxs.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {tx.fromHandle} · {tx.purpose}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {tx.method} · {tx.createdAt}
                          </p>
                        </div>
                        <span
                          className={`font-mono font-bold shrink-0 ml-2 ${
                            tx.amountPkr >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {tx.amountPkr >= 0
                            ? `+Rs. ${formatPkr(tx.amountPkr)}`
                            : `-Rs. ${formatPkr(Math.abs(tx.amountPkr))}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Owner Withdrawals
                  </h4>
                  <div className="rounded-2xl bg-[#05091A] border border-slate-800 divide-y divide-slate-800/80 max-h-48 overflow-y-auto">
                    {ownerWithdrawals.length > 0 ? (
                      ownerWithdrawals.map((w) => (
                        <div
                          key={w.id}
                          className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-white">
                              {w.provider} · {w.accountNumber}
                            </p>
                            <p className="text-[11px] text-slate-400">{w.date}</p>
                          </div>
                          <span className="font-mono font-bold text-[#00E5FF]">
                            Rs. {w.amountPkr.toLocaleString()}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="px-3.5 py-3 text-xs text-slate-500">
                        No Owner withdrawals yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Owner -> User Unlimited Coin Transfer */}
            {isOwner && onOwnerSendCoins && (
              <div className="rounded-2xl bg-[#05091A] border border-[#00E5FF]/40 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
                    <Coins className="h-4 w-4 text-[#00E5FF]" />
                    Send Coins to User (Unlimited Supply)
                  </span>
                  {giftTargetHandle && (
                    <span className="font-mono text-[11px] text-[#00E5FF]">
                      Balance: {(userCoinsByHandle[giftTargetHandle] ?? 0).toLocaleString()} Coins
                    </span>
                  )}
                </div>
                {managedUsers.filter((u) => u.role !== 'owner').length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No other user accounts yet. Add or register a user first to send coins.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={giftTargetHandle}
                      onChange={(e) => setGiftTargetHandle(e.target.value)}
                      className="min-h-[38px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                    >
                      {managedUsers
                        .filter((u) => u.role !== 'owner')
                        .map((u) => (
                          <option key={u.id} value={u.handle}>
                            {u.name} ({u.handle})
                          </option>
                        ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={giftCoinsInput}
                      onChange={(e) => setGiftCoinsInput(e.target.value)}
                      placeholder="Coins amount"
                      className="min-h-[38px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Math.floor(Number(giftCoinsInput));
                        if (!amt || amt <= 0) {
                          setTreasuryNotice({
                            type: 'err',
                            text: 'Enter a valid coin amount.',
                          });
                          return;
                        }
                        const res = onOwnerSendCoins(giftTargetHandle, amt);
                        if (res.ok) {
                          setTreasuryNotice({
                            type: 'ok',
                            text: `Sent +${amt.toLocaleString()} Coins to ${giftTargetHandle}.`,
                          });
                        } else {
                          setTreasuryNotice({
                            type: 'err',
                            text: res.error || 'Could not send coins.',
                          });
                        }
                      }}
                      className="min-h-[38px] rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-xs font-bold text-[#05091A] cursor-pointer"
                    >
                      Send Unlimited Coins
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* User Payout Anti-Fraud Review Queue (Rs. 5,000+) */}
            {isOwner && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    User Large Payout Reviews (Rs. 5,000+)
                  </h4>
                  <span className="text-[11px] font-semibold text-amber-300">
                    {withdrawalReviews.filter((w) => w.status === 'pending').length} Pending
                  </span>
                </div>
                <div className="rounded-2xl bg-[#05091A] border border-slate-800 divide-y divide-slate-800/80 overflow-hidden">
                  {withdrawalReviews.length > 0 ? (
                    withdrawalReviews.map((wr) => (
                      <div
                        key={wr.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white">
                            {wr.userHandle} · Rs. {wr.amountPkr.toLocaleString()}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {wr.provider} ({wr.accountNumber}) · {wr.submittedAt}
                          </p>
                        </div>
                        {wr.status === 'pending' ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onApproveUserWithdrawal?.(wr.id)}
                              className="rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/35 cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => onRejectUserWithdrawal?.(wr.id)}
                              className="rounded-lg bg-rose-500/20 border border-rose-400/50 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/35 cursor-pointer"
                            >
                              Reject &amp; Refund
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`text-[11px] font-bold capitalize ${
                              wr.status === 'approved'
                                ? 'text-emerald-300'
                                : 'text-rose-300'
                            }`}
                          >
                            {wr.status}
                          </span>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="px-3.5 py-3 text-xs text-slate-500">
                      No large payouts pending review. Payouts under Rs. 5,000 complete automatically (min Rs. 500).
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
