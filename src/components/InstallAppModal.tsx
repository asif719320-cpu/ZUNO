import { useState } from 'react';
import { Check, Copy, Download, Share2, Smartphone, X } from 'lucide-react';
import { ZunoAppIcon } from './ZunoLogo';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstall: () => Promise<boolean>;
}

export function InstallAppModal({
  open,
  onClose,
  isInstallable,
  isInstalled,
  isIOS,
  onInstall,
}: InstallAppModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [installDone, setInstallDone] = useState(false);

  if (!open) return null;

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleDirectInstall = async () => {
    const ok = await onInstall();
    if (ok) {
      setInstallDone(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-label="Download ZUNO App"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/35 p-5 space-y-4 shadow-2xl shadow-[#00E5FF]/15">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ZunoAppIcon className="h-11 w-11 shrink-0" />
            <div>
              <h2 className="text-base font-bold text-white">Download ZUNO</h2>
              <p className="text-xs text-slate-400">Install directly onto your device</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isInstalled || installDone ? (
          <div className="rounded-2xl bg-[#121B42] border border-[#00E5FF]/50 p-4 flex items-center gap-3">
            <Check className="h-5 w-5 text-[#00E5FF] shrink-0" />
            <p className="text-xs font-medium text-white">
              ZUNO is installed and ready on your home screen.
            </p>
          </div>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={handleDirectInstall}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#8B5CF6] via-[#6366F1] to-[#00E5FF] text-sm font-bold text-white shadow-lg shadow-[#8B5CF6]/30 inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 transition-opacity"
          >
            <Download className="h-4 w-4" />
            Download & Install ZUNO
          </button>
        ) : (
          <div className="rounded-2xl bg-[#121B42]/80 border border-slate-700/70 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00E5FF]">
              <Smartphone className="h-4 w-4" />
              <span>{isIOS ? 'Install on iPhone / iPad' : 'Install on Android Mobile'}</span>
            </div>
            {isIOS ? (
              <ol className="space-y-1.5 text-xs text-slate-200 list-decimal list-inside">
                <li>Open this ZUNO link directly in Safari.</li>
                <li>Tap the Share icon in the browser toolbar.</li>
                <li>Choose &ldquo;Add to Home Screen&rdquo; and tap Add.</li>
              </ol>
            ) : (
              <ol className="space-y-1.5 text-xs text-slate-200 list-decimal list-inside">
                <li>Open this link in Google Chrome (not WhatsApp browser).</li>
                <li>Tap Chrome&apos;s top-right menu (⋮).</li>
                <li>Tap &ldquo;Install app&rdquo; or &ldquo;Add to Home screen&rdquo; → Install.</li>
              </ol>
            )}
            <a
              href={shareUrl || '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-xs font-bold text-[#05091A] inline-flex items-center justify-center gap-2 hover:opacity-95"
            >
              <Download className="h-4 w-4" />
              Open in Browser to Install
            </a>
          </div>
        )}

        <div className="rounded-2xl bg-[#05091A] border border-slate-800 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 font-medium inline-flex items-center gap-1.5">
              <Share2 className="h-3.5 w-3.5 text-[#8B5CF6]" />
              Shareable App Link
            </span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E5FF] hover:underline cursor-pointer"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedLink ? 'Link Copied' : 'Copy Link'}
            </button>
          </div>
          <p className="truncate font-mono text-[11px] text-slate-300 select-all">
            {shareUrl || 'https://zuno.app'}
          </p>
        </div>
      </div>
    </div>
  );
}
