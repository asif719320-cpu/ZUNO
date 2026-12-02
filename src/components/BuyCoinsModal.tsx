import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { BoundPayoutAccount, PayoutProvider } from '../types';

interface CoinBundle {
  id: string;
  coins: number;
  pricePkr: number;
  badge?: string;
  subtitle: string;
}

const COIN_BUNDLES: CoinBundle[] = [
  {
    id: 'bundle-8',
    coins: 8,
    pricePkr: 10,
    subtitle: 'Minimum Pack · 8 Coins',
  },
  {
    id: 'bundle-80',
    coins: 80,
    pricePkr: 100,
    subtitle: 'Starter Pack · 80 Coins',
  },
  {
    id: 'bundle-240',
    coins: 240,
    pricePkr: 300,
    subtitle: 'Rs. 300 = 240 Coins',
  },
  {
    id: 'bundle-400',
    coins: 400,
    pricePkr: 500,
    badge: 'Popular',
    subtitle: 'Rs. 500 = 400 Coins',
  },
  {
    id: 'bundle-800',
    coins: 800,
    pricePkr: 1000,
    badge: 'Best Choice',
    subtitle: 'Rs. 1,000 = 800 Coins',
  },
  {
    id: 'bundle-2000',
    coins: 2000,
    pricePkr: 2500,
    badge: 'VIP Pack',
    subtitle: 'Rs. 2,500 = 2,000 Coins',
  },
];

const PAYMENT_METHODS = ['ZUNO Account', 'Easypaisa', 'JazzCash'] as const;

interface BuyCoinsModalProps {
  open: boolean;
  onClose: () => void;
  currentWalletPkr: number;
  currentCoins: number;
  isUnlimitedCoins?: boolean;
  boundAccount?: BoundPayoutAccount | null;
  officialDepositAccount?: BoundPayoutAccount | null;
  onPurchaseCoins: (
    coins: number,
    method: string,
    externalAccountRef?: string
  ) => { ok: boolean; error?: string };
  onTopUpWalletPkr: (amountPkr: number, method: string, tid?: string) => void;
  onBindAccount?: (
    provider: PayoutProvider,
    accountTitle: string,
    accountNumber: string
  ) => void;
}

function formatCoinsOrPkr(value: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function BuyCoinsModal({
  open,
  onClose,
  currentWalletPkr,
  currentCoins,
  isUnlimitedCoins = false,
  boundAccount = null,
  officialDepositAccount = null,
  onPurchaseCoins,
  onTopUpWalletPkr,
  onBindAccount,
}: BuyCoinsModalProps) {
  const [selectedBundle, setSelectedBundle] = useState<CoinBundle>(
    COIN_BUNDLES[3]
  );
  const [customPkrInput, setCustomPkrInput] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof PAYMENT_METHODS)[number]>('ZUNO Account');
  const [accountRef, setAccountRef] = useState(
    boundAccount?.accountNumber || ''
  );
  const [accountHolderName, setAccountHolderName] = useState(
    boundAccount?.accountTitle || ''
  );

  useEffect(() => {
    if (open) {
      setAccountRef(boundAccount?.accountNumber || '');
      setAccountHolderName(boundAccount?.accountTitle || '');
      setErrorMsg(null);
    }
  }, [open, boundAccount]);
  const [transferAmountInput, setTransferAmountInput] = useState('');
  const [transferTid, setTransferTid] = useState('');
  const [copiedOfficial, setCopiedOfficial] = useState(false);
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    coins: number;
    pricePkr: number;
    method: string;
    refId: string;
  } | null>(null);

  if (!open) return null;

  const parsedCustomPkr = Number(customPkrInput);
  const useCustom =
    customPkrInput.trim() !== '' &&
    !Number.isNaN(parsedCustomPkr) &&
    parsedCustomPkr >= 5;
  const activePricePkr = useCustom
    ? Math.round(parsedCustomPkr * 100) / 100
    : selectedBundle.pricePkr;
  const activeCoins = useCustom
    ? Math.round(parsedCustomPkr * 0.8 * 100) / 100
    : selectedBundle.coins;
  const isDirectMobilePay =
    paymentMethod === 'Easypaisa' || paymentMethod === 'JazzCash';
  const hasEnoughBalance =
    isDirectMobilePay || currentWalletPkr >= activePricePkr;

  const cleanMobileNumber = accountRef.replace(/\D/g, '');

  const handleTransferToWallet = (amountOverride?: number) => {
    setErrorMsg(null);
    const amt =
      amountOverride ?? Math.round(Number(transferAmountInput) * 100) / 100;
    if (cleanMobileNumber.length < 10) {
      setErrorMsg(
        'Enter your 11-digit Easypaisa/JazzCash mobile number to link & transfer money into your ZUNO Wallet.'
      );
      return;
    }
    if (Number.isNaN(amt) || amt < 10) {
      setErrorMsg('Enter an amount of at least Rs. 10 to transfer into your wallet.');
      return;
    }
    const providerLabel: PayoutProvider =
      paymentMethod === 'JazzCash' ? 'JazzCash' : 'Easypaisa';

    if (!boundAccount && onBindAccount) {
      onBindAccount(
        providerLabel,
        accountHolderName.trim() || `${providerLabel} User`,
        cleanMobileNumber
      );
    }

    const labelWithRef = `${providerLabel} (${cleanMobileNumber})`;
    onTopUpWalletPkr(amt, labelWithRef, transferTid.trim() || undefined);
    setTransferAmountInput('');
    setTransferTid('');
    setPaymentMethod('ZUNO Account');
    setTransferFeedback(
      `Rs. ${formatCoinsOrPkr(amt)} added to your ZUNO Wallet from ${labelWithRef}. Select a bundle below to buy coins!`
    );
    window.setTimeout(() => setTransferFeedback(null), 3500);
  };

  const handleConfirmPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;
    setErrorMsg(null);
    setReceipt(null);

    if (customPkrInput.trim() !== '' && !useCustom) {
      setErrorMsg('Minimum custom amount is Rs. 5 (4 Coins).');
      return;
    }

    if (isDirectMobilePay && cleanMobileNumber.length < 10) {
      setErrorMsg(
        `Please enter your 11-digit ${paymentMethod} mobile number (e.g. 03001234567).`
      );
      return;
    }

    if (!isDirectMobilePay && currentWalletPkr < activePricePkr) {
      setErrorMsg(
        `Insufficient ZUNO Account balance (Need Rs. ${formatCoinsOrPkr(activePricePkr)}). Transfer money via Easypaisa below or select Easypaisa directly.`
      );
      return;
    }

    setIsProcessing(true);
    window.setTimeout(() => {
      const res = onPurchaseCoins(
        activeCoins,
        paymentMethod,
        isDirectMobilePay ? cleanMobileNumber : undefined
      );
      setIsProcessing(false);
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not complete coin purchase.');
        return;
      }
      setReceipt({
        coins: activeCoins,
        pricePkr: activePricePkr,
        method: isDirectMobilePay
          ? `${paymentMethod} (${cleanMobileNumber})`
          : paymentMethod,
        refId: `EP-${Math.floor(100000 + Math.random() * 900000)}`,
      });
      setCustomPkrInput('');
    }, 350);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-label="Buy ZUNO Coins"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/40 shadow-2xl shadow-[#8B5CF6]/25">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#060B22]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#00E5FF] to-[#8B5CF6] text-[#05091A]">
              <Coins className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-white">Buy ZUNO Coins</h2>
              <p className="text-xs text-slate-400">
                Rs. 1,000 = 800 Coins (Rs. 1.25/coin) · Instant credit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Buy Coins modal"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleConfirmPurchase}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          {/* Current Account Balance + Coin Balance */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#05091A] border border-[#00E5FF]/35 px-3.5 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                <Wallet className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span>Account Balance</span>
              </div>
              <p className="mt-1 font-mono text-lg font-extrabold text-white tabular-nums">
                Rs. {formatCoinsOrPkr(currentWalletPkr)}
              </p>
            </div>

            <div className="rounded-2xl bg-[#05091A] border border-[#8B5CF6]/45 px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Coins className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>Your Coins</span>
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  Auto
                </span>
              </div>
              <p className="mt-1 font-mono text-lg font-extrabold text-[#00E5FF] tabular-nums">
                {isUnlimitedCoins ? '∞ Unlimited' : formatCoinsOrPkr(currentCoins)}
              </p>
            </div>
          </div>

          {isUnlimitedCoins && (
            <div className="rounded-2xl bg-[#00E5FF]/10 border border-[#00E5FF]/40 p-3 text-xs text-[#00E5FF] font-semibold">
              Unlimited Coins (∞) active on this account for sending gifts.
            </div>
          )}

          {receipt && (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/50 p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  +{receipt.coins.toLocaleString()} Coins Received Automatically!
                </span>
              </div>
              <p className="text-slate-300">
                Rs. {receipt.pricePkr.toLocaleString()} paid via {receipt.method} ·{' '}
                <span className="font-mono text-white">{receipt.refId}</span>
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-500/50 p-3 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
              <span>{errorMsg}</span>
            </div>
          )}

          {transferFeedback && (
            <div className="rounded-2xl bg-[#00E5FF]/10 border border-[#00E5FF]/45 p-3 text-xs text-[#00E5FF] font-semibold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{transferFeedback}</span>
            </div>
          )}

          {/* Step 1: Transfer Money via Easypaisa into ZUNO Wallet */}
          <div className="rounded-2xl bg-[#05091A] border border-emerald-400/40 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-emerald-300">
                Step 1: Transfer via Easypaisa → ZUNO Wallet
              </p>
              <span className="text-[10px] font-semibold text-slate-400">
                {boundAccount ? `Linked: ${boundAccount.accountNumber}` : 'Link & Deposit'}
              </span>
            </div>

            {officialDepositAccount && (
              <div className="rounded-xl bg-[#0A112C] border border-emerald-400/35 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                <div className="min-w-0">
                  <p className="text-[10px] text-emerald-300 font-semibold">
                    Send {officialDepositAccount.provider} to ZUNO ({officialDepositAccount.accountTitle})
                  </p>
                  <p className="font-mono font-bold text-white">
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
                      setCopiedOfficial(true);
                      window.setTimeout(() => setCopiedOfficial(false), 1800);
                    } catch {
                      // ignore clipboard error
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 border border-emerald-400/45 px-2.5 py-1 text-[10px] font-bold text-emerald-300 cursor-pointer shrink-0"
                >
                  {copiedOfficial ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedOfficial ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="tel"
                inputMode="numeric"
                maxLength={13}
                value={accountRef}
                onChange={(e) => {
                  setAccountRef(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Your Easypaisa (03XXXXXXXXX)"
                className="min-h-[36px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              {!boundAccount ? (
                <input
                  type="text"
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  placeholder="Account holder name"
                  className="min-h-[36px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              ) : (
                <input
                  type="text"
                  value={transferTid}
                  onChange={(e) => setTransferTid(e.target.value)}
                  placeholder="Easypaisa TID (optional)"
                  className="min-h-[36px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[100, 300, 500, 1000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleTransferToWallet(amt)}
                  className="min-h-[32px] rounded-xl bg-[#0A112C] border border-emerald-400/45 px-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-400 hover:text-[#05091A] transition-colors cursor-pointer"
                >
                  +Rs. {amt.toLocaleString()}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={10}
                value={transferAmountInput}
                onChange={(e) => setTransferAmountInput(e.target.value)}
                placeholder="Custom Rs. (min 10)"
                className="flex-1 min-h-[36px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleTransferToWallet()}
                className="min-h-[36px] rounded-xl bg-emerald-500 px-3 text-xs font-bold text-[#05091A] hover:opacity-95 cursor-pointer shrink-0"
              >
                Add to Wallet
              </button>
            </div>
          </div>

          {/* Coin Bundles Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Select Coin Bundle
              </p>
              <span className="text-[10px] font-semibold text-[#00E5FF]">
                1,000=800 · 500=400 · 300=240
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {COIN_BUNDLES.map((bundle) => {
                const active = !useCustom && selectedBundle.id === bundle.id;
                return (
                  <button
                    key={bundle.id}
                    type="button"
                    onClick={() => {
                      setSelectedBundle(bundle);
                      setCustomPkrInput('');
                      setReceipt(null);
                      setErrorMsg(null);
                    }}
                    className={`relative flex flex-col items-start justify-between rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#162154] border-[#00E5FF] shadow-lg shadow-[#00E5FF]/15'
                        : 'bg-[#05091A] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    {bundle.badge && (
                      <span className="mb-1.5 inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                        <Sparkles className="h-2.5 w-2.5" />
                        {bundle.badge}
                      </span>
                    )}
                    <div className="flex items-center gap-1.5">
                      <Coins className="h-4 w-4 text-[#00E5FF] shrink-0" />
                      <span className="font-mono text-base font-extrabold text-white tabular-nums">
                        {bundle.coins.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                      {bundle.subtitle}
                    </p>
                    <p className="mt-2 font-mono text-xs font-bold text-[#00E5FF] tabular-nums">
                      Rs. {bundle.pricePkr.toLocaleString()}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Custom PKR Amount Calculator (exact 0.8 Coins per Rs. 1) */}
            <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="custom-pkr-coins"
                  className="block text-[11px] font-semibold text-slate-300 mb-1"
                >
                  Custom PKR (min Rs. 5 = 4 Coins)
                </label>
                <input
                  id="custom-pkr-coins"
                  type="number"
                  min={5}
                  step="5"
                  value={customPkrInput}
                  onChange={(e) => {
                    setCustomPkrInput(e.target.value);
                    setReceipt(null);
                    setErrorMsg(null);
                  }}
                  placeholder="e.g. 50, 300, 500, 1000"
                  className="w-full min-h-[36px] rounded-xl bg-[#0A112C] border border-slate-700 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
                />
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] text-slate-400">You Get</p>
                <p className="font-mono text-sm font-extrabold text-[#00E5FF] tabular-nums">
                  {useCustom
                    ? `${formatCoinsOrPkr(activeCoins)} Coins`
                    : `${selectedBundle.coins.toLocaleString()} Coins`}
                </p>
              </div>
            </div>
          </div>

          {/* Payment Source */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Payment Method (Easypaisa / App Balance)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(method);
                    setErrorMsg(null);
                  }}
                  className={`min-h-[38px] rounded-xl border px-2 text-xs font-bold transition-colors cursor-pointer ${
                    paymentMethod === method
                      ? 'bg-[#121B42] border-[#00E5FF] text-[#00E5FF]'
                      : 'bg-[#05091A] border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>

            {paymentMethod !== 'ZUNO Account' && (
              <input
                type="tel"
                inputMode="numeric"
                maxLength={13}
                value={accountRef}
                onChange={(e) => {
                  setAccountRef(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder={`Enter ${paymentMethod} number (03XXXXXXXXX)`}
                className="w-full min-h-[40px] rounded-xl bg-[#05091A] border border-slate-700 px-3.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
              />
            )}
          </div>

          {/* Checkout CTA */}
          <button
            type="submit"
            disabled={isProcessing || !hasEnoughBalance}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#8B5CF6] via-[#3B82F6] to-[#00E5FF] text-sm font-bold text-white shadow-lg inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing Rs. {formatCoinsOrPkr(activePricePkr)}...
              </>
            ) : (
              <>
                <CreditCard className="h-4 w-4" />
                Pay Rs. {formatCoinsOrPkr(activePricePkr)} ({paymentMethod}) → Get{' '}
                {formatCoinsOrPkr(activeCoins)} Coins
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
