import { useState } from 'react';
import {
  BadgeCheck,
  Bell,
  CheckCircle2,
  Clock,
  FlaskConical,
  Link2,
  Lock,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { BlueTickSubscription } from '../types';

interface BlueTickModalProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  userHandle: string;
  userWalletPkr: number;
  subscription: BlueTickSubscription;
  onTopUpWalletPkr: (amountPkr: number, method: string) => void;
  onApplyOrRenewBlueTick: (method: string, note: string) => boolean;
  onSimulateState: (mode: 'active' | 'expiring_3d' | 'expired') => void;
}

const VERIFIED_FEATURES = [
  {
    icon: MessageCircle,
    title: 'Inbox Messaging Unlocked (Full Privacy)',
    desc: 'Message anyone on ZUNO in Inbox anytime with strict 1-on-1 participant privacy & Safe Chat.',
  },
  {
    icon: BadgeCheck,
    title: 'Official Blue Tick Badge',
    desc: 'Verified check mark next to your name on Profile, Videos, Comments & Inbox.',
  },
  {
    icon: Lock,
    title: 'Full Privacy & Account Protection',
    desc: 'Private encrypted-path DMs, impersonation guard & priority Safety Center support.',
  },
  {
    icon: TrendingUp,
    title: 'Priority Boost & Creator Perks',
    desc: 'Instant auto-activation on Rs. 1,000 deposit, bio link unlock & higher discovery.',
  },
];

const PAYMENT_METHODS = ['JazzCash', 'Easypaisa', 'Bank / Card', 'ZUNO Wallet'];

export function BlueTickModal({
  open,
  onClose,
  userName,
  userHandle,
  userWalletPkr,
  subscription,
  onTopUpWalletPkr,
  onApplyOrRenewBlueTick,
  onSimulateState,
}: BlueTickModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<string>(
    subscription.paymentMethod || 'JazzCash'
  );
  const [requestNote, setRequestNote] = useState(
    'Verified ZUNO creator account applying for monthly Blue Tick.'
  );
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);

  if (!open) return null;

  const isActive = subscription.isActive && subscription.daysRemaining > 0;
  const isPending = subscription.reviewStatus === 'pending';
  const isRejected = subscription.reviewStatus === 'rejected';
  const isExpiringSoon = isActive && subscription.daysRemaining <= 3;
  const isExpired =
    subscription.reviewStatus === 'expired' ||
    (!isActive && !isPending && !isRejected && Boolean(subscription.lastRechargedAt));
  const hasEnoughBalance = userWalletPkr >= 1000;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    if (!hasEnoughBalance) {
      setTopUpOpen(true);
      setFeedbackMsg('Please recharge at least Rs. 1,000 into your ZUNO wallet first.');
      return;
    }
    const ok = onApplyOrRenewBlueTick(
      selectedMethod,
      requestNote.trim() || 'Blue Tick verification request.'
    );
    if (ok) {
      setFeedbackMsg(
        isActive
          ? 'Rs. 1,000 paid · Blue Tick extended for 30 days with full Inbox privacy!'
          : 'Rs. 1,000 paid · Blue Tick turned ON automatically! Inbox messaging unlocked with full privacy.'
      );
      window.setTimeout(() => setFeedbackMsg(null), 4000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-label="ZUNO Blue Tick Verification"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/40 shadow-2xl shadow-[#00E5FF]/15">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#060B22]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#00E5FF] to-[#3B82F6] text-[#05091A]">
              <BadgeCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">
                ZUNO Blue Tick · Rs. 1,000/mo
              </h2>
              <p className="text-xs text-[#00E5FF] truncate">
                {userName} ({userHandle})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Blue Tick dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Status Card */}
          <div
            className={`rounded-2xl border p-4 space-y-2 ${
              isPending
                ? 'bg-[#121B42] border-[#8B5CF6]/60'
                : isExpiringSoon
                ? 'bg-amber-500/10 border-amber-400/60'
                : isExpired || isRejected
                ? 'bg-rose-500/10 border-rose-500/50'
                : isActive
                ? 'bg-[#05091A] border-[#00E5FF]/50'
                : 'bg-[#05091A] border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                {isPending ? (
                  <>
                    <Clock className="h-4 w-4 text-[#A78BFA]" />
                    <span className="text-[#A78BFA]">
                      Pending Owner ID Review (Rs. 1,000 Paid)
                    </span>
                  </>
                ) : isExpiringSoon ? (
                  <>
                    <Bell className="h-4 w-4 text-amber-300" />
                    <span className="text-amber-300">
                      Expiring in {subscription.daysRemaining} Day
                      {subscription.daysRemaining === 1 ? '' : 's'}
                    </span>
                  </>
                ) : isRejected ? (
                  <>
                    <XCircle className="h-4 w-4 text-rose-400" />
                    <span className="text-rose-300">
                      Rejected by Owner (Rs. 1,000 Refunded)
                    </span>
                  </>
                ) : isExpired ? (
                  <>
                    <XCircle className="h-4 w-4 text-rose-400" />
                    <span className="text-rose-300">
                      30 Days Completed — Blue Tick Auto-Removed
                    </span>
                  </>
                ) : isActive ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#00E5FF]" />
                    <span className="text-[#00E5FF]">Blue Tick Verified</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-[#A78BFA]" />
                    <span>Instant Auto Blue Tick · Rs. 1,000 Deposit</span>
                  </>
                )}
              </span>

              <span className="font-mono text-xs font-bold text-white tabular-nums">
                {isActive ? `${subscription.daysRemaining} / 30 days` : 'Rs. 1,000 / mo'}
              </span>
            </div>

            {isPending && (
              <p className="text-xs text-slate-200 leading-relaxed">
                Rs. 1,000 has been deducted from your wallet and transferred to the
                App Wallet. Once Owner inspects and approves your ID, your Blue
                Tick will turn on for 30 days.
              </p>
            )}

            {isExpiringSoon && (
              <p className="text-xs text-amber-100 leading-relaxed">
                3-Day Advance Alert: Your Blue Tick expires in{' '}
                <strong>{subscription.daysRemaining} day(s)</strong>. Recharge{' '}
                <strong>Rs. 1,000</strong> from your wallet to continue — otherwise it
                automatically turns off after 30 days.
              </p>
            )}

            {isRejected && (
              <p className="text-xs text-rose-200 leading-relaxed">
                {subscription.adminNote ||
                  'Owner rejected this request and refunded Rs. 1,000 to your wallet.'}
              </p>
            )}

            {isExpired && (
              <p className="text-xs text-rose-200 leading-relaxed">
                30 days passed without a Rs. 1,000 renewal, so your Blue Tick was
                automatically removed. Pay Rs. 1,000 from your wallet and submit to
                Owner to verify again.
              </p>
            )}

            {isActive && !isExpiringSoon && (
              <p className="text-xs text-slate-300 leading-relaxed">
                Blue Tick is <strong className="text-[#00E5FF]">ON</strong> for{' '}
                <strong className="text-white">
                  {subscription.daysRemaining} more days
                </strong>
                . Inbox messaging is unlocked with full privacy. You will get an alert{' '}
                <strong className="text-[#00E5FF]">3 days before expiry</strong>.
              </p>
            )}
          </div>

          {/* User In-App PKR Wallet Balance & Quick Recharge */}
          <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-[#00E5FF]" />
                <div>
                  <p className="text-xs font-bold text-white">Your ZUNO Wallet</p>
                  <p className="text-[11px] text-slate-400">
                    Deducted Rs. 1,000 goes directly to App Wallet
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-mono text-base font-extrabold text-[#00E5FF] tabular-nums">
                  Rs. {userWalletPkr.toLocaleString()}
                </p>
                <button
                  type="button"
                  onClick={() => setTopUpOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A78BFA] hover:text-white cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Recharge Wallet
                </button>
              </div>
            </div>

            {(topUpOpen || !hasEnoughBalance) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#121B42]/70 border border-[#00E5FF]/30 p-2.5">
                <span className="text-[11px] text-slate-200">
                  Add PKR via {selectedMethod}:
                </span>
                <div className="flex items-center gap-1.5">
                  {[1000, 2000, 5000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        onTopUpWalletPkr(amt, selectedMethod);
                        setFeedbackMsg(
                          `Added Rs. ${amt.toLocaleString()} to your ZUNO Wallet via ${selectedMethod}.`
                        );
                        setTopUpOpen(false);
                      }}
                      className="min-h-[30px] rounded-lg bg-[#00E5FF] px-2.5 text-[11px] font-bold text-[#05091A] hover:bg-[#38ECFF] cursor-pointer"
                    >
                      +Rs. {amt.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {feedbackMsg && (
            <div
              role="status"
              className="rounded-xl bg-[#00E5FF]/15 border border-[#00E5FF]/60 px-3.5 py-2.5 text-xs font-bold text-[#00E5FF]"
            >
              {feedbackMsg}
            </div>
          )}

          {/* TikTok-Style Verified Blue Tick Features */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-200">
              Included in Rs. 1,000 / Month Blue Tick Plan
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {VERIFIED_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl bg-[#05091A] border border-slate-800/90 p-3 space-y-1"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <Icon className="h-4 w-4 shrink-0 text-[#00E5FF]" />
                      <span>{feat.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[#121B42]/60 border border-slate-800 px-3 py-2 text-[11px] text-slate-300">
              <Link2 className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />
              <span>
                Deposit Rs. 1,000 to turn Blue Tick ON automatically (or Admin can grant anytime). Includes full-privacy Inbox messaging.
              </span>
            </div>
          </div>

          {/* Apply / Renew Form (Deducts Rs. 1,000 -> Sends Request to Admin) */}
          {!isPending && (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl bg-[#121B42]/75 border border-[#00E5FF]/35 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  {isActive
                    ? 'Renew Blue Tick (Rs. 1,000 / 30 Days)'
                    : 'Deposit Rs. 1,000 · Auto-Activate Blue Tick'}
                </span>
                <span className="font-mono text-sm font-extrabold text-[#00E5FF] tabular-nums">
                  Rs. 1,000
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setSelectedMethod(method)}
                    className={`min-h-[34px] rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                      selectedMethod === method
                        ? 'bg-[#00E5FF] border-[#00E5FF] text-[#05091A]'
                        : 'bg-[#05091A] border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>

              {!isActive && (
                <textarea
                  rows={2}
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  placeholder="Optional note for your verified Blue Tick..."
                  className="w-full rounded-xl bg-[#05091A] border border-slate-700 p-3 text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none resize-none"
                />
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#00E5FF] via-[#3B82F6] to-[#8B5CF6] text-xs font-extrabold text-white shadow-lg shadow-[#00E5FF]/20 hover:opacity-95 cursor-pointer"
              >
                {!hasEnoughBalance
                  ? 'Wallet Low — Tap +Rs. 1,000 Recharge First'
                  : isActive
                  ? 'Pay Rs. 1,000 · Extend Blue Tick 30 Days'
                  : 'Pay Rs. 1,000 · Turn Blue Tick ON Instantly'}
              </button>
            </form>
          )}

          {/* Prototype Expiry & 3-Day Alert Tester */}
          <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
                <FlaskConical className="h-3.5 w-3.5 text-[#A78BFA]" />
                Test 3-Day Alert &amp; 30-Day Auto-Removal
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                <Clock className="h-3 w-3" />
                30-day cycle
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onSimulateState('active')}
                className={`min-h-[34px] rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  isActive && !isExpiringSoon
                    ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-[#00E5FF]'
                    : 'bg-[#0A112C] border-slate-700 text-slate-300'
                }`}
              >
                Active (30d)
              </button>
              <button
                type="button"
                onClick={() => onSimulateState('expiring_3d')}
                className={`min-h-[34px] rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  isExpiringSoon
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-[#0A112C] border-slate-700 text-slate-300'
                }`}
              >
                3 Days Left
              </button>
              <button
                type="button"
                onClick={() => onSimulateState('expired')}
                className={`min-h-[34px] rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  isExpired
                    ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                    : 'bg-[#0A112C] border-slate-700 text-slate-300'
                }`}
              >
                After 30d (Removed)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
