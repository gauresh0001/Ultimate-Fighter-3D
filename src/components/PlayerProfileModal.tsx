import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { audioManager } from '../audio/AudioManager';
import { MAX_PLAYER_NAME_LENGTH, validatePlayerName } from '../storage/SettingsRepository';

interface PlayerProfileModalProps {
  open: boolean;
  currentName: string;
  onSave: (newName: string) => void;
  onClose: () => void;
}

export function PlayerProfileModal({
  open,
  currentName,
  onSave,
  onClose,
}: PlayerProfileModalProps) {
  const [draft, setDraft] = useState(currentName);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(currentName);
      setError(null);
    }
  }, [open, currentName]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const liveValidation = validatePlayerName(draft);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validatePlayerName(draft);
    if (!result.valid) {
      setError(result.error ?? 'Invalid player name.');
      return;
    }
    audioManager.playMenuSelect();
    onSave(result.sanitized);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-player-name-title"
    >
      <div className="w-full max-w-md rounded-md border border-amber-400/40 bg-[#10141f] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3.5">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-amber-400">
              Player Profile
            </div>
            <h2
              id="edit-player-name-title"
              className="mt-0.5 font-display text-2xl font-bold italic uppercase tracking-wider text-white"
            >
              Edit Player Name
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              audioManager.playMenuSelect();
              onClose();
            }}
            className="rounded border border-white/15 bg-black/45 p-1.5 text-slate-300 transition-colors hover:border-white/40 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded border border-white/10 bg-black/35 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Current Name
            </span>
            <span className="font-display text-base font-bold tracking-wider text-amber-300 uppercase truncate">
              {currentName}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="player-name-input"
                className="text-xs font-medium uppercase tracking-wider text-slate-200"
              >
                New Player Name
              </label>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  draft.length >= MAX_PLAYER_NAME_LENGTH ? 'text-amber-400' : 'text-slate-400'
                }`}
              >
                {draft.length}/{MAX_PLAYER_NAME_LENGTH}
              </span>
            </div>
            <input
              id="player-name-input"
              type="text"
              value={draft}
              maxLength={MAX_PLAYER_NAME_LENGTH}
              autoFocus
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter fighter name"
              className="w-full rounded border border-white/20 bg-black/60 px-3.5 py-2.5 font-display text-lg font-semibold tracking-wide text-white placeholder-slate-500 outline-none focus:border-amber-400"
            />
            {error ? (
              <p className="text-xs font-medium text-rose-400">{error}</p>
            ) : !liveValidation.valid && draft.length > 0 ? (
              <p className="text-xs text-amber-300">{liveValidation.error}</p>
            ) : (
              <p className="text-[11px] text-slate-400">
                Letters, numbers, spaces, hyphens (-) and underscores (_). Saved automatically on this device.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                audioManager.playMenuSelect();
                onClose();
              }}
              className="metal-btn rounded-xs px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="metal-btn metal-btn-primary rounded-xs px-5 py-2 font-display text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
