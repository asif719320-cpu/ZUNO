import { useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Flower2,
  Gem,
  Gift,
  Heart,
  Plus,
  Rocket,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { GIFT_COMBO_OPTIONS, ZUNO_GIFT_CATALOG } from '../data/zunoData';
import { PayoutProvider, VirtualGiftItem } from '../types';

interface GiftPickerSheetProps {
  open: boolean;
  recipientHandle: string;
  userCoins: number;
  isUnlimitedCoins?: boolean;
  userWalletPkr: number;
  onClose: () => void;
  onTopUpWalletPkr: (amountPkr: number, method: string) => void;
  onBuyCoins: (coins: number, method: string) => { ok: boolean; error?: string };
  onOpenBuyCoins?: () => void;
  onSendGift: (
    recipientHandle: string,
    giftName: string,
    unitCoins: number,
    comboCount: number
  ) => boolean;
  onNotify?: (message: string) => void;
}

function renderGiftIcon(giftId: string) {
  switch (giftId) {
    case 'heart':
      return <Heart className="h-6 w-6 fill-rose-500 text-rose-400" />;
    case 'rose':
      return <Flower2 className="h-6 w-6 text-pink-400" />;
    case 'star':
      return <Sparkles className="h-6 w-6 text-[#00E5FF]" />;
    case 'gem':
      return <Gem className="h-6 w-6 text-cyan-300" />;
    case 'crown':
      return <Crown className="h-6 w-6 text-amber-400" />;
    case 'galaxy':
      return <Flame className="h-6 w-6 text-[#A78BFA]" />;
    case 'car':
      return <Rocket className="h-6 w-6 text-emerald-400" />;
    case 'lion':
      return <Trophy className="h-6 w-6 text-amber-300" />;
    default:
      return <Gift className="h-6 w-6 text-[#00E5FF]" />;
  }
}

const QUICK_COIN_PACKS = [8, 40, 80, 240, 400, 800];

export function GiftPickerSheet({
  open,
  recipientHandle,
  userCoins,
  isUnlimitedCoins = false,
  userWalletPkr,
  onClose,
  onTopUpWalletPkr,
  onBuyCoins,
  onOpenBuyCoins,
  onSendGift,
  onNotify,
}: GiftPickerSheetProps) {
  const [selectedGift, setSelectedGift] = useState<VirtualGiftItem>(
    ZUNO_GIFT_CATALOG[0]
  );
  const [comboCount, setComboCount] = useState<number>(1);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [rechargeMethod, setRechargeMethod] =
    useState<PayoutProvider>('Easypaisa');
  const [inlineMsg, setInlineMsg] = useState<string | null>(null);

  if (!open) return null;

  const totalCost = selectedGift.coins * comboCount;
  const canAfford = isUnlimitedCoins || userCoins >= totalCost;

  const handleSend = () => {
    if (!canAfford) {
      setRechargeOpen(true);
      setInlineMsg(
        `Need ${totalCost.toLocaleString()} Coins. Buy coins from your account below.`
      );
      return;
    }

    const ok = onSendGift(
      recipientHandle,
      selectedGift.name,
      selectedGift.coins,
      comboCount
    );
    if (ok) {
      const msg =
        comboCount > 1
          ? `Sent ${comboCount}x ${selectedGift.name} (${totalCost.toLocaleString()} Coins)!`
          : `Sent ${selectedGift.name} (${totalCost.toLocaleString()} Coins)!`;
      onNotify?.(msg);
      onClose();
    }
  };

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-label="Send creator gift and recharge coins"
    >
      <div className="max-h-[88%] overflow-y-auto rounded-t-3xl bg-[#0A112C] border-t border-[#8B5CF6]/55 p-4 sm:p-5 space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Gift className="h-4 w-4 text-[#00E5FF] shrink-0" />
            <span className="text-sm font-bold text-white truncate">
              Gift {recipientHandle}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRechargeOpen((p) => !p)}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl bg-[#121B42] border border-[#00E5FF]/50 px-2.5 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer"
            >
              <Coins className="h-3.5 w-3.5" />
              <span>
                {isUnlimitedCoins
                  ? '∞ Unlimited'
                  : `${userCoins.toLocaleString()} Coins`}
              </span>
              {!isUnlimitedCoins && <Plus className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close gifts"
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <p className="text-[11px] text-slate-400">
          Rs. 1,000 = 800 Coins · Recipient gets Rs. 0.70 (70 paisa) per coin automatically
        </p>

        {/* Inline Quick Buy Coins & Account Recharge Panel */}
        {rechargeOpen && (
          <div className="rounded-2xl bg-[#05091A] border border-[#00E5FF]/45 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-white">
                Account: Rs. {userWalletPkr.toLocaleString()} · Buy Coins
              </p>
              <div className="flex items-center gap-1">
                {(['Easypaisa', 'JazzCash'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRechargeMethod(m)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold border cursor-pointer ${
                      rechargeMethod === m
                        ? 'bg-[#00E5FF] border-[#00E5FF] text-[#05091A]'
                        : 'bg-[#121B42] border-slate-700 text-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {QUICK_COIN_PACKS.map((amt) => {
                const packPkr = Math.round(amt * 1.25 * 100) / 100;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      const res = onBuyCoins(amt, 'ZUNO Account');
                      if (res.ok) {
                        setInlineMsg(
                          `Paid Rs. ${packPkr.toLocaleString()} · +${amt.toLocaleString()} Coins added!`
                        );
                      } else {
                        setInlineMsg(
                          res.error || 'Recharge your PKR account below first.'
                        );
                      }
                      window.setTimeout(() => setInlineMsg(null), 2600);
                    }}
                    className="min-h-[38px] rounded-xl bg-[#121B42] border border-[#00E5FF]/35 px-1.5 py-1 text-[10px] font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer tabular-nums leading-tight"
                  >
                    <div>+{amt} Coins</div>
                    <div className="text-[9px] opacity-80">Rs. {packPkr}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800">
              <span className="text-[10px] text-slate-400">
                Top up PKR ({rechargeMethod}):
              </span>
              <div className="flex items-center gap-1">
                {[300, 500, 1000].map((topAmt) => (
                  <button
                    key={topAmt}
                    type="button"
                    onClick={() => {
                      onTopUpWalletPkr(topAmt, rechargeMethod);
                      setInlineMsg(
                        `Added Rs. ${topAmt.toLocaleString()} to account via ${rechargeMethod}.`
                      );
                      window.setTimeout(() => setInlineMsg(null), 2200);
                    }}
                    className="rounded-lg bg-[#0A112C] border border-slate-700 px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-[#00E5FF] hover:text-[#00E5FF] cursor-pointer"
                  >
                    +Rs. {topAmt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {inlineMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/40 px-3 py-2 text-[11px] font-semibold text-[#00E5FF]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>{inlineMsg}</span>
          </div>
        )}

        {/* Combo Multiplier Bar (x1, x5, x10, x25, x50, x100) */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#05091A] border border-slate-800 px-3 py-2">
          <span className="text-[11px] font-semibold text-slate-300 shrink-0">
            Combo:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {GIFT_COMBO_OPTIONS.map((qty) => (
              <button
                key={qty}
                type="button"
                onClick={() => setComboCount(qty)}
                className={`min-h-[28px] rounded-lg px-2.5 font-mono text-[11px] font-bold transition-colors cursor-pointer tabular-nums ${
                  comboCount === qty
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white'
                    : 'bg-[#121B42] text-slate-300 hover:text-white'
                }`}
              >
                {qty}x
              </button>
            ))}
          </div>
        </div>

        {/* TikTok-Style Tiered Coin Gift Grid */}
        <div className="grid grid-cols-4 gap-2">
          {ZUNO_GIFT_CATALOG.map((gift) => {
            const active = selectedGift.id === gift.id;
            return (
              <button
                key={gift.id}
                type="button"
                onClick={() => setSelectedGift(gift)}
                className={`flex flex-col items-center gap-1 rounded-2xl border p-2.5 text-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#182352] border-[#00E5FF] shadow-md shadow-[#00E5FF]/15'
                    : 'bg-[#121B42]/80 border-slate-800 hover:border-slate-600'
                }`}
              >
                {renderGiftIcon(gift.id)}
                <span className="text-[11px] font-semibold text-white leading-tight line-clamp-1">
                  {gift.name}
                </span>
                <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-[#00E5FF] tabular-nums">
                  <Coins className="h-2.5 w-2.5" />
                  {gift.coins}
                </span>
              </button>
            );
          })}
        </div>

        {/* Send / Quick Recharge / Buy Coins Bundles Action */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => {
              if (onOpenBuyCoins) {
                onClose();
                onOpenBuyCoins();
              } else {
                setRechargeOpen((p) => !p);
              }
            }}
            className="min-h-[44px] rounded-xl bg-[#121B42] border border-[#00E5FF]/40 px-3.5 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF]/15 cursor-pointer shrink-0"
          >
            Buy Coins
          </button>
          <button
            type="button"
            onClick={handleSend}
            className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#8B5CF6] via-[#EC4899] to-[#00E5FF] px-4 text-xs font-bold text-white shadow-lg cursor-pointer hover:opacity-95"
          >
            {canAfford
              ? `Send ${comboCount}x ${selectedGift.name} · ${totalCost.toLocaleString()} Coins`
              : `Insufficient Coins (Need ${totalCost.toLocaleString()}) — Buy`}
          </button>
        </div>
      </div>
    </div>
  );
}
