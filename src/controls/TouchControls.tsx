import { useRef, useState } from 'react';
import { FighterRuntimeInput } from '../game/types';

interface TouchControlsProps {
  inputRef: React.MutableRefObject<FighterRuntimeInput>;
  energy: number;
  visible: boolean;
}

export function TouchControls({ inputRef, energy, visible }: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);

  if (!visible) return null;

  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setKnobOffset({ x: ox, y: oy });
    inputRef.current.moveX = Math.max(-1, Math.min(1, ox / maxR));
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    inputRef.current.moveX = 0;
  };

  const bindAction = (key: keyof Omit<FighterRuntimeInput, 'moveX'>) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      inputRef.current[key] = true;
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      inputRef.current[key] = false;
    },
    onPointerCancel: () => {
      inputRef.current[key] = false;
    },
  });

  const canSpecial = energy >= 50;

  return (
    <div className="fixed inset-x-0 bottom-3 px-5 z-20 flex items-end justify-between pointer-events-none">
      {/* LEFT SIDE: Virtual Joystick */}
      <div
        ref={padRef}
        className="pointer-events-auto relative w-28 h-28 rounded-full border-2 border-white/25 bg-black/45 flex items-center justify-center touch-btn"
        onPointerDown={(e) => {
          e.preventDefault();
          joyPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
        onPointerCancel={resetJoystick}
        aria-label="Movement Joystick"
      >
        <div className="absolute inset-3 rounded-full border border-white/10" />
        <span className="absolute left-2 text-[10px] font-mono text-white/40">◀</span>
        <span className="absolute right-2 text-[10px] font-mono text-white/40">▶</span>
        <div
          className="w-12 h-12 rounded-full border border-amber-400/70 bg-gradient-to-b from-slate-600 to-slate-800 shadow-lg"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* RIGHT SIDE: Ergonomic Multi-Touch Fighting Buttons */}
      <div className="pointer-events-auto grid grid-cols-4 gap-2 items-end">
        <button
          type="button"
          {...bindAction('special')}
          className={`touch-btn col-span-2 h-11 rounded-lg border font-display text-xs tracking-wider font-bold uppercase transition-colors ${
            canSpecial
              ? 'border-amber-400 bg-amber-600/85 text-white shadow-lg shadow-amber-900/40'
              : 'border-white/15 bg-black/45 text-white/40'
          }`}
        >
          Special {canSpecial ? '★' : `${Math.round(energy)}%`}
        </button>
        <button
          type="button"
          {...bindAction('jump')}
          className="touch-btn h-11 rounded-lg border border-white/25 bg-slate-800/85 text-xs font-display tracking-wider font-bold text-slate-100 uppercase"
        >
          Jump
        </button>
        <button
          type="button"
          {...bindAction('block')}
          className="touch-btn h-11 rounded-lg border border-sky-400/50 bg-sky-900/80 text-xs font-display tracking-wider font-bold text-sky-100 uppercase"
        >
          Block
        </button>

        <button
          type="button"
          {...bindAction('punch')}
          className="touch-btn w-14 h-14 rounded-full border-2 border-rose-400/70 bg-rose-700/85 text-[11px] font-display font-bold tracking-wide text-white uppercase shadow-md"
        >
          LP
        </button>
        <button
          type="button"
          {...bindAction('heavyPunch')}
          className="touch-btn w-14 h-14 rounded-full border-2 border-red-300/80 bg-red-800/90 text-[11px] font-display font-bold tracking-wide text-white uppercase shadow-md"
        >
          HP
        </button>
        <button
          type="button"
          {...bindAction('kick')}
          className="touch-btn w-14 h-14 rounded-full border-2 border-amber-400/70 bg-amber-700/85 text-[11px] font-display font-bold tracking-wide text-white uppercase shadow-md"
        >
          LK
        </button>
        <button
          type="button"
          {...bindAction('heavyKick')}
          className="touch-btn w-14 h-14 rounded-full border-2 border-orange-300/80 bg-orange-800/90 text-[11px] font-display font-bold tracking-wide text-white uppercase shadow-md"
        >
          HK
        </button>
      </div>
    </div>
  );
}
