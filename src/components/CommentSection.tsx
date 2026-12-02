import { useState } from 'react';
import { Send, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { CommentItem, CreatorProfileTarget } from '../types';
import {
  maskProhibitedText,
  moderateChatMessage,
  ModerationPolicyMode,
  POLITE_QUICK_COMMENTS,
} from '../utils/safetyModeration';

interface CommentSectionProps {
  comments: CommentItem[];
  totalCount: number;
  onAddComment: (text: string) => void;
  variant: 'sheet' | 'panel';
  creatorHandle?: string;
  onClose?: () => void;
  onOpenCreatorProfile?: (target: CreatorProfileTarget) => void;
}

export function CommentSection({
  comments,
  totalCount,
  onAddComment,
  variant,
  creatorHandle,
  onClose,
  onOpenCreatorProfile,
}: CommentSectionProps) {
  const [commentInput, setCommentInput] = useState('');
  const [policyMode, setPolicyMode] = useState<ModerationPolicyMode>('auto_mask');
  const [moderationNotice, setModerationNotice] = useState<{
    type: 'blocked' | 'masked';
    text: string;
  } | null>(null);

  const handleSubmit = (raw?: string) => {
    const candidate = typeof raw === 'string' ? raw : commentInput;
    const verdict = moderateChatMessage(candidate, policyMode);

    if (!verdict.allowed) {
      setModerationNotice({
        type: 'blocked',
        text:
          verdict.reason ||
          'Blocked: Prohibited keywords, hate speech, or harassment cannot be posted.',
      });
      return;
    }

    onAddComment(verdict.sanitizedText);
    if (typeof raw !== 'string') {
      setCommentInput('');
    }

    if (verdict.action === 'mask') {
      setModerationNotice({
        type: 'masked',
        text:
          verdict.reason ||
          'Prohibited keywords were automatically masked for community safety.',
      });
    } else {
      setModerationNotice(null);
    }
  };

  return (
    <div
      className={
        variant === 'sheet'
          ? 'flex max-h-[75%] flex-col rounded-t-3xl bg-[#0A112C] border-t border-[#38BDF8]/30'
          : 'flex flex-1 flex-col rounded-2xl bg-[#0A112C]/90 border border-slate-800/90 overflow-hidden min-h-0'
      }
    >
      {/* Header with Safe Comments Indicator & Mode Switch */}
      <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-semibold text-white truncate">
            Comments ({totalCount})
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#121B42] border border-[#00E5FF]/35 px-1.5 py-0.5 text-[10px] font-semibold text-[#00E5FF]">
            <ShieldCheck className="h-3 w-3" />
            Protected
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setPolicyMode((m) => (m === 'auto_mask' ? 'strict_block' : 'auto_mask'))
            }
            title="Toggle borderline word handling (Hate speech & harassment are always blocked)"
            className="min-h-[28px] rounded-lg bg-[#121B42] border border-slate-700 px-2 text-[10px] font-semibold text-slate-200 hover:border-[#00E5FF] cursor-pointer"
          >
            {policyMode === 'auto_mask' ? 'Auto-Mask' : 'Strict Block'}
          </button>

          {variant === 'panel' && creatorHandle && (
            <button
              type="button"
              onClick={() =>
                onOpenCreatorProfile?.({
                  name: creatorHandle,
                  handle: creatorHandle,
                })
              }
              className="text-xs text-slate-400 hover:text-[#00E5FF] hover:underline hidden xl:inline cursor-pointer"
            >
              {creatorHandle}
            </button>
          )}

          {variant === 'sheet' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comments"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Comments List with Render-Time Automatic Masking */}
      <div className="flex-1 overflow-y-auto px-5 py-3.5 space-y-3.5">
        {comments.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            No comments yet. Share a respectful comment below.
          </p>
        ) : (
          comments.map((comment) => {
            const { maskedText, wasMasked } = maskProhibitedText(comment.text);
            return (
              <div key={comment.id} className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCreatorProfile?.({
                        name: comment.author || comment.handle,
                        handle: comment.handle || comment.author,
                      })
                    }
                    className="inline-flex items-center gap-1.5 hover:text-[#00E5FF] hover:underline cursor-pointer"
                  >
                    {variant === 'panel' && (
                      <span className="font-semibold text-slate-100 hover:text-[#00E5FF]">
                        {comment.author}
                      </span>
                    )}
                    <span
                      className={
                        variant === 'sheet'
                          ? 'font-semibold text-slate-100 hover:text-[#00E5FF]'
                          : 'text-slate-400'
                      }
                    >
                      {comment.handle}
                    </span>
                  </button>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-400">{comment.timeAgo}</span>
                  {wasMasked && (
                    <span className="text-[10px] text-amber-300 font-medium">
                      (Masked)
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">{maskedText}</p>
              </div>
            );
          })
        )}
      </div>

      {/* Moderation Feedback Banner */}
      {moderationNotice && (
        <div
          role="alert"
          className={`mx-3.5 mb-2 flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
            moderationNotice.type === 'blocked'
              ? 'border-rose-500/60 bg-rose-950/80 text-rose-100'
              : 'border-amber-500/50 bg-amber-950/70 text-amber-100'
          }`}
        >
          <div className="flex items-start gap-2">
            <ShieldAlert
              className={`h-4 w-4 shrink-0 mt-0.5 ${
                moderationNotice.type === 'blocked' ? 'text-rose-400' : 'text-amber-300'
              }`}
            />
            <p className="leading-snug">{moderationNotice.text}</p>
          </div>
          <button
            type="button"
            onClick={() => setModerationNotice(null)}
            aria-label="Dismiss moderation notice"
            className="text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Quick Polite Comment Chips + Input Form */}
      <div className="border-t border-slate-800 bg-[#05091A]/90 px-4 py-2.5 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {POLITE_QUICK_COMMENTS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleSubmit(chip)}
              className="shrink-0 rounded-lg border border-[#38BDF8]/25 bg-[#121B42] px-2.5 py-1 text-[11px] font-medium text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={commentInput}
            onChange={(e) => {
              setCommentInput(e.target.value);
              if (moderationNotice) setModerationNotice(null);
            }}
            placeholder="Write a respectful comment..."
            className="flex-1 min-h-[40px] rounded-xl bg-[#121B42] border border-slate-700/80 px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-[#00E5FF] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send comment"
            className="flex min-h-[40px] min-w-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A] font-bold cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
