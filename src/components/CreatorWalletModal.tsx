import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowDownToLine,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Download,
  Eye,
  Gift,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  BoundPayoutAccount,
  CreatorWalletState,
  PayoutProvider,
  WalletTransactionRecord,
} from '../types';

interface CreatorWalletModalProps {
  open: boolean;
  onClose: () => void;
  wallet: CreatorWalletState;
  userWalletPkr: number;
  userCoins: number;
  isUnlimitedCoins?: boolean;
  boundAccount: BoundPayoutAccount | null;
  officialDepositAccount?: BoundPayoutAccount | null;
  hasPin: boolean;
  recentTransactions: WalletTransactionRecord[];
  onTopUpWalletPkr: (amountPkr: number, method: string, tid?: string) => void;
  onBindAccount: (
    provider: PayoutProvider,
    accountTitle: string,
    accountNumber: string
  ) => void;
  onRemoveAccount: () => void;
  onSetPin: (newPin: string, currentPin?: string) => { ok: boolean; error?: string };
  onWithdrawPkr: (
    amountPkr: number,
    pin: string
  ) => { ok: boolean; error?: string };
  onOpenBuyCoins?: () => void;
  totalViewsLabel: string;
}

const PROVIDERS: PayoutProvider[] = ['Easypaisa', 'JazzCash'];

function formatPkr(value: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildTransactionsCsv(transactions: WalletTransactionRecord[]): string {
  const header = ['ID', 'Type', 'Title', 'Method', 'Amount (PKR)', 'Status', 'Date'];
  const rows = transactions.map((tx) => [
    escapeCsvCell(tx.id),
    escapeCsvCell(tx.type === 'deposit' ? 'Deposit' : 'Withdrawal'),
    escapeCsvCell(tx.title),
    escapeCsvCell(tx.method),
    escapeCsvCell(tx.type === 'deposit' ? tx.amountPkr : -tx.amountPkr),
    escapeCsvCell(tx.status),
    escapeCsvCell(tx.date),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function CreatorWalletModal({
  open,
  onClose,
  wallet,
  userWalletPkr,
  userCoins,
  isUnlimitedCoins = false,
  boundAccount,
  officialDepositAccount = null,
  hasPin,
  recentTransactions,
  onTopUpWalletPkr,
  onBindAccount,
  onRemoveAccount,
  onSetPin,
  onWithdrawPkr,
  onOpenBuyCoins,
  totalViewsLabel,
}: CreatorWalletModalProps) {
  const [rechargeProvider, setRechargeProvider] =
    useState<PayoutProvider>('Easypaisa');
  const [rechargeNumber, setRechargeNumber] = useState(
    boundAccount?.accountNumber || ''
  );
  const [rechargeCustomAmt, setRechargeCustomAmt] = useState('');
  const [rechargeTid, setRechargeTid] = useState('');
  const [copiedReceiving, setCopiedReceiving] = useState(false);

  useEffect(() => {
    if (open) {
      setRechargeNumber(boundAccount?.accountNumber || '');
    }
  }, [open, boundAccount]);

  // Bind Easypaisa / JazzCash account form
  const [bindProvider, setBindProvider] = useState<PayoutProvider>('Easypaisa');
  const [bindTitle, setBindTitle] = useState('');
  const [bindNumber, setBindNumber] = useState('');

  // 4-Digit PIN Setup / Change
  const [pinSetupInput, setPinSetupInput] = useState('');
  const [pinConfirmInput, setPinConfirmInput] = useState('');
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [changePinOpen, setChangePinOpen] = useState(false);

  // Withdraw form
  const [withdrawAmount, setWithdrawAmount] = useState('500');
  const [withdrawPin, setWithdrawPin] = useState('');

  // Recent transactions filter & CSV export feedback
  const [txFilter, setTxFilter] = useState<'all' | 'deposit' | 'withdrawal'>('all');
  const [csvCopied, setCsvCopied] = useState(false);

  const [notice, setNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  if (!open) return null;

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 3200);
  };

  const handleBindSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNum = bindNumber.replace(/\D/g, '');
    if (!bindTitle.trim() || cleanNum.length < 10) {
      showNotice(
        'err',
        'Enter account holder name and a valid 11-digit Easypaisa/JazzCash number.'
      );
      return;
    }
    onBindAccount(bindProvider, bindTitle.trim(), cleanNum);
    setBindTitle('');
    setBindNumber('');
    showNotice(
      'ok',
      `${bindProvider} account (${cleanNum}) saved permanently. Only you can remove it.`
    );
  };

  const handleSavePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinSetupInput)) {
      showNotice('err', 'PIN must be exactly 4 digits (0-9).');
      return;
    }
    if (pinSetupInput !== pinConfirmInput) {
      showNotice('err', '4-digit PIN confirmation does not match.');
      return;
    }
    const res = onSetPin(pinSetupInput, hasPin ? currentPinInput : undefined);
    if (!res.ok) {
      showNotice('err', res.error || 'Could not update PIN.');
      return;
    }
    setPinSetupInput('');
    setPinConfirmInput('');
    setCurrentPinInput('');
    setChangePinOpen(false);
    showNotice('ok', '4-digit withdrawal PIN saved.');
  };

  const parsedWithdraw = Number(withdrawAmount);
  const canAttemptWithdraw =
    Boolean(boundAccount) &&
    hasPin &&
    !Number.isNaN(parsedWithdraw) &&
    parsedWithdraw >= 500 &&
    parsedWithdraw <= userWalletPkr &&
    /^\d{4}$/.test(withdrawPin);

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!boundAccount) {
      showNotice('err', 'Add your Easypaisa or JazzCash account first.');
      return;
    }
    if (!hasPin) {
      showNotice('err', 'Set your 4-digit security PIN before withdrawing.');
      return;
    }
    if (!/^\d{4}$/.test(withdrawPin)) {
      showNotice('err', 'Enter your 4-digit numeric withdrawal PIN.');
      return;
    }
    const res = onWithdrawPkr(Math.floor(parsedWithdraw), withdrawPin);
    if (!res.ok) {
      showNotice('err', res.error || 'Withdrawal failed.');
      return;
    }
    const finalAmt = Math.floor(parsedWithdraw);
    setWithdrawPin('');
    showNotice(
      'ok',
      finalAmt >= 5000
        ? `Rs. ${finalAmt.toLocaleString()} submitted for payout review (Processing).`
        : `Rs. ${finalAmt.toLocaleString()} withdrawn to ${boundAccount.provider} (${boundAccount.accountNumber}).`
    );
  };

  const filteredTxs = recentTransactions.filter((tx) =>
    txFilter === 'all' ? true : tx.type === txFilter
  );

  const handleCopyCsv = async () => {
    if (filteredTxs.length === 0) return;
    const csv = buildTransactionsCsv(filteredTxs);
    try {
      await navigator.clipboard.writeText(csv);
      setCsvCopied(true);
      window.setTimeout(() => setCsvCopied(false), 2000);
      showNotice('ok', `Copied ${filteredTxs.length} transaction(s) as CSV.`);
    } catch {
      showNotice('err', 'Clipboard access unavailable in this browser.');
    }
  };

  const handleDownloadCsv = () => {
    if (filteredTxs.length === 0) return;
    const csv = buildTransactionsCsv(filteredTxs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zuno-transactions-${txFilter}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice('ok', `Downloaded ${filteredTxs.length} transaction(s) as CSV.`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-label="Creator Wallet, Easypaisa and JazzCash Payouts"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/35 shadow-2xl shadow-[#8B5CF6]/20">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#060B22]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#00E5FF] text-[#05091A]">
              <Wallet className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-white">
                ZUNO Wallet &amp; Payouts
              </h2>
              <p className="text-xs text-slate-400">
                Rs. 1,000 = 800 Coins · Easypaisa &amp; JazzCash · 4-Digit PIN Lock
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close creator wallet"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Primary ZUNO PKR & Coins Balance + Recharge */}
          <div className="rounded-2xl bg-gradient-to-br from-[#121B42] via-[#172152] to-[#0B1230] border border-[#00E5FF]/45 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Available ZUNO Wallet Balance
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#00E5FF]/15 px-2 py-0.5 text-[11px] font-semibold text-[#00E5FF]">
                <TrendingUp className="h-3 w-3" />
                {isUnlimitedCoins ? '∞ Unlimited' : `${userCoins.toLocaleString()} Coins`}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-3xl font-extrabold text-white tabular-nums">
                  Rs. {formatPkr(userWalletPkr)}
                </p>
                <span className="text-[11px] text-slate-400">
                  For Gifts, Blue Tick &amp; Withdrawals
                </span>
              </div>
              {onOpenBuyCoins && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBuyCoins();
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] px-3 text-xs font-bold text-[#05091A] hover:opacity-95 cursor-pointer shrink-0"
                >
                  <Coins className="h-3.5 w-3.5" />
                  Buy Coins
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
              <span className="text-[11px] font-semibold text-slate-300">
                Transfer Money to ZUNO Wallet:
              </span>
              <div className="flex items-center gap-1.5">
                {PROVIDERS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setRechargeProvider(p)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                      rechargeProvider === p
                        ? 'bg-[#00E5FF] border-[#00E5FF] text-[#05091A]'
                        : 'bg-[#0A112C] border-slate-700 text-slate-300'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {officialDepositAccount ? (
              <div className="rounded-xl bg-[#05091A] border border-emerald-400/35 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                <div className="min-w-0">
                  <p className="font-semibold text-emerald-300">
                    1. Send {officialDepositAccount.provider} to ZUNO ({officialDepositAccount.accountTitle})
                  </p>
                  <p className="font-mono text-white font-bold">
                    {officialDepositAccount.accountNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        officialDepositAccount.accountNumber
                      );
                      setCopiedReceiving(true);
                      window.setTimeout(() => setCopiedReceiving(false), 1800);
                    } catch {
                      // ignore clipboard error
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 border border-emerald-400/45 px-2.5 py-1 text-[10px] font-bold text-emerald-300 cursor-pointer shrink-0"
                >
                  {copiedReceiving ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedReceiving ? 'Copied' : 'Copy'}
                </button>
              </div>
            ) : (
              <p className="text-[10px] text-slate-400">
                {boundAccount
                  ? `Linked Account: ${boundAccount.provider} · ${boundAccount.accountNumber} (${boundAccount.accountTitle})`
                  : 'Link your Easypaisa/JazzCash account below, or enter your number & TID to add money to your ZUNO Wallet.'}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {[100, 300, 500, 1000, 2000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    const cleanNum = (
                      rechargeNumber ||
                      boundAccount?.accountNumber ||
                      ''
                    ).replace(/\D/g, '');
                    if (cleanNum.length < 10) {
                      showNotice(
                        'err',
                        `First link or enter your 11-digit ${rechargeProvider} number below.`
                      );
                      return;
                    }
                    const label = `${rechargeProvider} (${cleanNum})`;
                    onTopUpWalletPkr(amt, label, rechargeTid.trim() || undefined);
                    setRechargeTid('');
                    showNotice(
                      'ok',
                      `Rs. ${amt.toLocaleString()} added to your ZUNO Wallet via ${label}. Now tap Buy Coins!`
                    );
                  }}
                  className="min-h-[34px] rounded-xl bg-[#05091A] border border-[#00E5FF]/40 px-2.5 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer"
                >
                  +Rs. {amt.toLocaleString()}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <input
                type="tel"
                inputMode="numeric"
                maxLength={13}
                value={rechargeNumber}
                onChange={(e) => setRechargeNumber(e.target.value)}
                placeholder={`Your ${rechargeProvider} (03XX...)`}
                className="min-h-[36px] rounded-xl bg-[#05091A] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
              />
              <input
                type="number"
                min={10}
                value={rechargeCustomAmt}
                onChange={(e) => setRechargeCustomAmt(e.target.value)}
                placeholder="Amount (Rs.)"
                className="min-h-[36px] rounded-xl bg-[#05091A] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
              />
              <input
                type="text"
                value={rechargeTid}
                onChange={(e) => setRechargeTid(e.target.value)}
                placeholder="TID / Ref (optional)"
                className="min-h-[36px] rounded-xl bg-[#05091A] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const cleanNum = (
                  rechargeNumber ||
                  boundAccount?.accountNumber ||
                  ''
                ).replace(/\D/g, '');
                const amt = Math.round(Number(rechargeCustomAmt) * 100) / 100;
                if (cleanNum.length < 10) {
                  showNotice(
                    'err',
                    `Enter or save your 11-digit ${rechargeProvider} mobile number.`
                  );
                  return;
                }
                if (Number.isNaN(amt) || amt < 10) {
                  showNotice('err', 'Enter an amount of at least Rs. 10.');
                  return;
                }
                const label = `${rechargeProvider} (${cleanNum})`;
                onTopUpWalletPkr(amt, label, rechargeTid.trim() || undefined);
                setRechargeCustomAmt('');
                setRechargeTid('');
                showNotice(
                  'ok',
                  `Rs. ${formatPkr(amt)} added to your ZUNO Wallet via ${label}. You can now buy coins!`
                );
              }}
              className="w-full min-h-[38px] rounded-xl bg-emerald-500 px-3 text-xs font-bold text-[#05091A] hover:opacity-95 cursor-pointer"
            >
              Add Money to ZUNO Wallet via {rechargeProvider}
            </button>
          </div>

          {/* 3-Column Metrics */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3">
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Coins className="h-3.5 w-3.5 text-[#00E5FF]" />
                Your Coins
              </span>
              <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                {isUnlimitedCoins ? '∞ Unlimited' : userCoins.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3">
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Eye className="h-3.5 w-3.5 text-[#8B5CF6]" />
                Views
              </span>
              <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                {totalViewsLabel}
              </p>
            </div>
            <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3">
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Gift className="h-3.5 w-3.5 text-[#EC4899]" />
                Gifts
              </span>
              <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                {wallet.giftsReceivedCount}
              </p>
            </div>
          </div>

          {notice && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                notice.type === 'ok'
                  ? 'border-[#00E5FF]/50 bg-[#00E5FF]/10 text-[#00E5FF]'
                  : 'border-rose-500/60 bg-rose-500/15 text-rose-200'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice.text}</span>
            </div>
          )}

          {/* 1. User's Linked Easypaisa / JazzCash Account inside App */}
          <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Your Linked Easypaisa / JazzCash Account
              </h3>
              {boundAccount && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  Saved Permanently
                </span>
              )}
            </div>

            {boundAccount ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0A112C] border border-[#00E5FF]/40 p-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white">
                    {boundAccount.provider} · {boundAccount.accountTitle}
                  </p>
                  <p className="font-mono text-xs text-[#00E5FF] mt-0.5">
                    {boundAccount.accountNumber}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Saved {boundAccount.boundAt} · Stays locked until you remove it
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onRemoveAccount();
                    showNotice('ok', 'Saved withdrawal account removed.');
                  }}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-rose-600/20 border border-rose-500/50 px-3 text-xs font-bold text-rose-200 hover:bg-rose-600/35 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleBindSubmit} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {PROVIDERS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setBindProvider(p)}
                      className={`min-h-[36px] rounded-xl text-xs font-bold border cursor-pointer ${
                        bindProvider === p
                          ? 'border-[#00E5FF] bg-[#121B42] text-[#00E5FF]'
                          : 'border-slate-800 bg-[#0A112C] text-slate-300'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={bindTitle}
                    onChange={(e) => setBindTitle(e.target.value)}
                    placeholder="Account holder name"
                    className="min-h-[40px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={13}
                    value={bindNumber}
                    onChange={(e) => setBindNumber(e.target.value)}
                    placeholder={`${bindProvider} number (03XX...)`}
                    className="min-h-[40px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[40px] rounded-xl bg-[#121B42] border border-[#00E5FF]/50 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer"
                >
                  Save {bindProvider} Account Permanently
                </button>
              </form>
            )}
          </div>

          {/* 2. 4-Digit Security PIN Setup / Status */}
          <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#00E5FF]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  4-Digit Security PIN
                </h3>
              </div>
              {hasPin && (
                <button
                  type="button"
                  onClick={() => setChangePinOpen((v) => !v)}
                  className="text-[11px] font-bold text-[#00E5FF] hover:underline cursor-pointer"
                >
                  {changePinOpen ? 'Cancel' : 'Change PIN'}
                </button>
              )}
            </div>

            {hasPin && !changePinOpen ? (
              <div className="flex items-center gap-2 rounded-xl bg-[#0A112C] border border-emerald-400/35 px-3 py-2.5 text-xs text-emerald-200">
                <Lock className="h-4 w-4 text-emerald-300 shrink-0" />
                <span>
                  4-digit PIN protection enabled — required for every withdrawal.
                </span>
              </div>
            ) : (
              <form onSubmit={handleSavePinSubmit} className="space-y-2">
                {hasPin && changePinOpen && (
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={currentPinInput}
                    onChange={(e) =>
                      setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="Current 4-digit PIN"
                    className="w-full min-h-[38px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                  />
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinSetupInput}
                    onChange={(e) =>
                      setPinSetupInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="New 4-digit PIN"
                    className="min-h-[38px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinConfirmInput}
                    onChange={(e) =>
                      setPinConfirmInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="Confirm 4-digit PIN"
                    className="min-h-[38px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[38px] rounded-xl bg-[#8B5CF6] text-xs font-bold text-white hover:opacity-95 cursor-pointer"
                >
                  {hasPin ? 'Update 4-Digit PIN' : 'Set 4-Digit PIN'}
                </button>
              </form>
            )}
          </div>

          {/* 3. Withdraw PKR to Saved Easypaisa / JazzCash (Requires 4-Digit PIN) */}
          <form
            onSubmit={handleWithdrawSubmit}
            className="rounded-2xl bg-[#05091A] border border-slate-800 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Withdraw to {boundAccount ? boundAccount.provider : 'Easypaisa / JazzCash'}
              </h3>
              <span className="text-[10px] font-semibold text-slate-400">
                Min Rs. 500
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={500}
                max={Math.max(500, userWalletPkr)}
                step="10"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="Min Rs. 500"
                className="min-h-[40px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white focus:border-[#00E5FF] focus:outline-none"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={withdrawPin}
                onChange={(e) =>
                  setWithdrawPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
                placeholder="Enter 4-digit PIN"
                className="min-h-[40px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!canAttemptWithdraw}
              className={`w-full min-h-[42px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 ${
                canAttemptWithdraw
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A] cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <ArrowDownToLine className="h-4 w-4" />
              {boundAccount
                ? `Withdraw Rs. ${Number(withdrawAmount || 0).toLocaleString()} to ${boundAccount.provider}`
                : 'Save Easypaisa / JazzCash Account First'}
            </button>
          </form>

          {/* Recent Transactions (Deposits & Withdrawals) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Recent Transactions
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyCsv}
                  disabled={filteredTxs.length === 0}
                  aria-label="Copy transaction history as CSV"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#05091A] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#00E5FF]/60 hover:text-[#00E5FF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {csvCopied ? (
                    <Check className="h-3 w-3 text-emerald-300" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {csvCopied ? 'Copied' : 'Copy CSV'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  disabled={filteredTxs.length === 0}
                  aria-label="Download transaction history as CSV"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#00E5FF]/40 bg-[#05091A] px-2 py-1 text-[11px] font-semibold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  Download CSV
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-[#05091A] border border-slate-800 p-0.5 w-fit">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'deposit', label: 'Deposits' },
                  { id: 'withdrawal', label: 'Withdrawals' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTxFilter(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    txFilter === tab.id
                      ? 'bg-[#121B42] text-[#00E5FF]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl bg-[#05091A] border border-slate-800 divide-y divide-slate-800/80 overflow-hidden">
              {filteredTxs.length === 0 ? (
                <p className="px-3.5 py-4 text-xs text-slate-500 text-center">
                  No {txFilter === 'all' ? 'transactions' : `${txFilter}s`} recorded yet.
                </p>
              ) : (
                filteredTxs.map((tx) => {
                  const isDeposit = tx.type === 'deposit';
                  const statusTone =
                    tx.status === 'Completed'
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : tx.status === 'Processing'
                      ? 'bg-violet-500/15 border-violet-400/35 text-violet-300'
                      : 'bg-rose-500/15 border-rose-400/35 text-rose-300';

                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                            isDeposit
                              ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
                              : 'bg-[#00E5FF]/10 border-[#00E5FF]/30 text-[#00E5FF]'
                          }`}
                        >
                          {isDeposit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">
                            {tx.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {tx.method} · {tx.date}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 space-y-0.5">
                        <p
                          className={`font-mono font-bold tabular-nums ${
                            isDeposit ? 'text-emerald-300' : 'text-[#00E5FF]'
                          }`}
                        >
                          {isDeposit ? '+' : '-'}Rs. {formatPkr(tx.amountPkr)}
                        </p>
                        <span
                          className={`inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${statusTone}`}
                        >
                          {tx.status}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
