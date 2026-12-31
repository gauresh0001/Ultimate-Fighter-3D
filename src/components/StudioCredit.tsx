interface StudioCreditProps {
  className?: string;
}

/**
 * Permanent, consistent developer credit badge for GAURESH GAMES.
 * Designed as an unobtrusive metallic studio credit across non-combat screens.
 */
export function StudioCredit({ className = '' }: StudioCreditProps) {
  return (
    <div
      className={`pointer-events-none select-none font-display text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] text-slate-300/80 uppercase drop-shadow-[0_0_8px_rgba(248,250,252,0.18)] whitespace-nowrap ${className}`}
      aria-label="Developed by Gauresh Games"
    >
      DEVELOPED BY <span className="text-slate-100/95">GAURESH GAMES</span>
    </div>
  );
}
