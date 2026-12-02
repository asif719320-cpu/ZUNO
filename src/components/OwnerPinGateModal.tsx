import { useEffect, useState } from 'react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';

interface OwnerPinGateModalProps {
  open: boolean;
  ownerEmail: string;
  hasCodeSet: boolean;
  onClose: () => void;
  onSaveNewCode: (code: string) => void;
  onVerifyCode: (code: string) => boolean;
}

export function OwnerPinGateModal({
  open,
  ownerEmail,
  hasCodeSet,
  onClose,
  onSaveNewCode,
  onVerifyCode,
}: OwnerPinGateModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [confirmCodeInput, setConfirmCodeInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCodeInput('');
      setConfirmCodeInput('');
      setErrorMsg(null);
    }
  }, [open, hasCodeSet]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!/^\d{4}$/.test(codeInput)) {
      setErrorMsg('Please enter an exact 4-digit numeric code (0-9).');
      return;
    }

    if (!hasCodeSet) {
      if (codeInput !== confirmCodeInput) {
        setErrorMsg('Both 4-digit codes must match.');
        return;
      }
      onSaveNewCode(codeInput);
      return;
    }

    const ok = onVerifyCode(codeInput);
    if (!ok) {
      setErrorMsg('Incorrect 4-digit code. Owner Control Panel stays hidden.');
      setCodeInput('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-label="Owner Control 4-Digit Security Lock"
    >
      <div className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#00E5FF]/45 p-5 shadow-2xl shadow-[#00E5FF]/15 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#00E5FF] text-[#05091A]">
              {hasCodeSet ? (
                <Lock className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                {hasCodeSet ? 'Owner Control Locked' : 'Set 4-Digit Owner Code'}
              </h2>
              <p className="text-[11px] text-[#00E5FF] truncate">{ownerEmail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Owner lock dialog"
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {hasCodeSet
            ? 'Enter your 4-digit security code to open the Owner Control Panel.'
            : 'Create your own 4-digit code for this Gmail account. Your Owner Control Panel will stay hidden until you enter this code.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label
              htmlFor="owner-gate-code"
              className="block text-[11px] font-semibold text-slate-300 mb-1"
            >
              {hasCodeSet ? '4-Digit Owner Code' : 'Create 4-Digit Code'}
            </label>
            <input
              id="owner-gate-code"
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={4}
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                setErrorMsg(null);
              }}
              placeholder="••••"
              className="w-full min-h-[46px] rounded-xl bg-[#05091A] border border-slate-700 px-4 text-center font-mono text-xl font-bold tracking-[0.5em] text-white placeholder:text-slate-600 focus:border-[#00E5FF] focus:outline-none"
            />
          </div>

          {!hasCodeSet && (
            <div>
              <label
                htmlFor="owner-gate-confirm"
                className="block text-[11px] font-semibold text-slate-300 mb-1"
              >
                Confirm 4-Digit Code
              </label>
              <input
                id="owner-gate-confirm"
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmCodeInput}
                onChange={(e) => {
                  setConfirmCodeInput(
                    e.target.value.replace(/\D/g, '').slice(0, 4)
                  );
                  setErrorMsg(null);
                }}
                placeholder="••••"
                className="w-full min-h-[46px] rounded-xl bg-[#05091A] border border-slate-700 px-4 text-center font-mono text-xl font-bold tracking-[0.5em] text-white placeholder:text-slate-600 focus:border-[#00E5FF] focus:outline-none"
              />
            </div>
          )}

          {errorMsg && (
            <p className="rounded-xl bg-rose-500/15 border border-rose-500/50 px-3 py-2 text-xs font-semibold text-rose-200">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-xs font-bold text-[#05091A] inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            {hasCodeSet
              ? 'Unlock Owner Control'
              : 'Save Code & Open Owner Control'}
          </button>
        </form>
      </div>
    </div>
  );
}
