import { Bell, Captions, Lock, MessageSquareLock, ShieldCheck, Users, X } from 'lucide-react';
import { MessagePrivacyOption, PrivacySettings } from '../types';

interface PrivacySettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: PrivacySettings;
  onUpdate: (next: PrivacySettings) => void;
}

const MESSAGE_OPTIONS: {
  id: MessagePrivacyOption;
  label: string;
  desc: string;
}[] = [
  {
    id: 'everyone',
    label: 'Everyone (Safe Chat Filtered)',
    desc: 'Anyone can say Hello with auto-moderation active',
  },
  {
    id: 'followers',
    label: 'Followers Only',
    desc: 'Only creators you follow can message you',
  },
  {
    id: 'nobody',
    label: 'No One (Pause DMs)',
    desc: 'Turn off all direct messages for maximum privacy',
  },
];

export function PrivacySettingsModal({
  open,
  onClose,
  settings,
  onUpdate,
}: PrivacySettingsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-label="Privacy and Messaging Controls"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0A112C] border border-[#38BDF8]/35 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#00E5FF] text-[#05091A]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-white">Privacy &amp; Safety</h2>
              <p className="text-xs text-slate-400">
                Control who can message or follow your account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy settings"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Private Account Toggle */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#05091A] border border-slate-800 p-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <Lock className="h-4 w-4 shrink-0 text-[#00E5FF]" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Private Account</p>
              <p className="text-[11px] text-slate-400">
                Approve followers before they see your posts
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.isPrivateAccount}
            onClick={() =>
              onUpdate({ ...settings, isPrivateAccount: !settings.isPrivateAccount })
            }
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
              settings.isPrivateAccount ? 'bg-[#00E5FF]' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-[#05091A] transition-transform ${
                settings.isPrivateAccount ? 'translate-x-5' : ''
              }`}
            />
          </button>
        </div>

        {/* Auto-Captions Default Toggle */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#05091A] border border-slate-800 p-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <Captions className="h-4 w-4 shrink-0 text-[#8B5CF6]" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Auto-Captions (CC)</p>
              <p className="text-[11px] text-slate-400">
                Show synced captions on videos by default
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoCaptionsDefault}
            onClick={() =>
              onUpdate({
                ...settings,
                autoCaptionsDefault: !settings.autoCaptionsDefault,
              })
            }
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
              settings.autoCaptionsDefault ? 'bg-[#8B5CF6]' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white transition-transform ${
                settings.autoCaptionsDefault ? 'translate-x-5' : ''
              }`}
            />
          </button>
        </div>

        {/* Notifications & Alerts Toggle */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#05091A] border border-slate-800 p-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <Bell className="h-4 w-4 shrink-0 text-[#00E5FF]" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Notifications &amp; Alerts</p>
              <p className="text-[11px] text-slate-400">
                Show Blue Tick expiry, gift &amp; system alerts
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.notificationsEnabled !== false}
            onClick={() =>
              onUpdate({
                ...settings,
                notificationsEnabled: settings.notificationsEnabled === false,
              })
            }
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
              settings.notificationsEnabled !== false ? 'bg-[#00E5FF]' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-[#05091A] transition-transform ${
                settings.notificationsEnabled !== false ? 'translate-x-5' : ''
              }`}
            />
          </button>
        </div>

        {/* Who Can Message Me */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <MessageSquareLock className="h-3.5 w-3.5 text-[#00E5FF]" />
            <span>Who Can Message Me</span>
          </div>

          <div className="space-y-2">
            {MESSAGE_OPTIONS.map((opt) => {
              const active = settings.whoCanMessage === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ ...settings, whoCanMessage: opt.id })}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#00E5FF] bg-[#121B42]'
                      : 'border-slate-800 bg-[#05091A] hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">{opt.label}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</p>
                  </div>
                  <Users
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[#00E5FF]' : 'text-slate-600'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-xs font-bold text-[#05091A] cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
