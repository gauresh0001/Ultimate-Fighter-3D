import { useRef, useState } from 'react';
import {
  FIGHTER_ULTIMATES,
  FighterId,
  FighterRuntimeInput,
  getEnergyStateLabel,
} from '../game/types';
import {
  BlockIcon,
  HeavyKickIcon,
  HeavyPunchIcon,
  JumpIcon,
  KickIcon,
  PunchIcon,
  SpecialIcon,
} from '../components/CombatIcons';

interface TouchControlsProps {
  inputRef: React.MutableRefObject<FighterRuntimeInput>;
  fighterId: FighterId;
  energy: number;
  specialActive: boolean;
  visible: boolean;
  onTriggerSpecial?: () => void;
}

export function TouchControls({
  inputRef,
  fighterId,
  energy,
  specialActive,
  visible,
  onTriggerSpecial,
}: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [pressedBtn, setPressedBtn] = useState<Record<string, boolean>>({});
  const padRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);

  // Track joystick & button jump/block independently so multi-touch never cancels either
  const joyJumpRef = useRef(false);
  const joyBlockRef = useRef(false);
  const btnJumpRef = useRef(false);
  const btnBlockRef = useRef(false);

  if (!visible) return null;

  const ultimate = FIGHTER_ULTIMATES[fighterId];
  const clampedEnergy = Math.max(0, Math.min(100, energy));
  // Use Math.floor so 99.6% never falsely lights up as READY before real 100%
  const energyPct = Math.floor(clampedEnergy);
  const energyState = getEnergyStateLabel(energyPct);
  const canSpecial = energyPct >= 100;

  const syncJumpBlock = () => {
    inputRef.current.jump = joyJumpRef.current || btnJumpRef.current;
    inputRef.current.block = joyBlockRef.current || btnBlockRef.current;
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.35;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setKnobOffset({ x: ox, y: oy });

    const nx = ox / maxR;
    const ny = oy / maxR;
    inputRef.current.moveX = Math.abs(nx) < 0.14 ? 0 : Math.max(-1, Math.min(1, nx));
    // Smooth diagonal / up-jump / down-block support
    joyJumpRef.current = ny < -0.58;
    joyBlockRef.current = ny > 0.62;
    syncJumpBlock();
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setJoyActive(false);
    setKnobOffset({ x: 0, y: 0 });
    inputRef.current.moveX = 0;
    joyJumpRef.current = false;
    joyBlockRef.current = false;
    syncJumpBlock();
  };

  const bindAction = (key: keyof Omit<FighterRuntimeInput, 'moveX'>) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setPressedBtn((prev) => ({ ...prev, [key]: true }));
      if (key === 'jump') {
        btnJumpRef.current = true;
        syncJumpBlock();
      } else if (key === 'block') {
        btnBlockRef.current = true;
        syncJumpBlock();
      } else {
        inputRef.current[key] = true;
        if (key === 'special') onTriggerSpecial?.();
      }
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      setPressedBtn((prev) => ({ ...prev, [key]: false }));
      if (key === 'jump') {
        btnJumpRef.current = false;
        syncJumpBlock();
      } else if (key === 'block') {
        btnBlockRef.current = false;
        syncJumpBlock();
      } else {
        inputRef.current[key] = false;
      }
    },
    onPointerCancel: () => {
      setPressedBtn((prev) => ({ ...prev, [key]: false }));
      if (key === 'jump') {
        btnJumpRef.current = false;
        syncJumpBlock();
      } else if (key === 'block') {
        btnBlockRef.current = false;
        syncJumpBlock();
      } else {
        inputRef.current[key] = false;
      }
    },
  });

  const energyBarGradient = canSpecial
    ? `linear-gradient(90deg, ${ultimate.auraPrimary}, ${ultimate.auraSecondary}, #fef08a)`
    : energyPct >= 76
      ? `linear-gradient(90deg, ${ultimate.auraPrimary}, ${ultimate.auraSecondary})`
      : energyPct >= 51
        ? `linear-gradient(90deg, #0284c7, ${ultimate.auraSecondary})`
        : energyPct >= 26
          ? 'linear-gradient(90deg, #0369a1, #38bdf8)'
          : 'linear-gradient(90deg, #334155, #64748b)';

  const baseBtnStyle =
    'touch-btn relative rounded-full border flex flex-col items-center justify-center transition-transform select-none';

  return (
    <div className="fixed inset-x-0 bottom-3 sm:bottom-4 px-4 sm:px-6 z-20 flex items-end justify-between pointer-events-none">
      {/* LEFT SIDE: Professional Circular Virtual Joystick */}
      <div className="pointer-events-auto flex flex-col items-center gap-1.5">
        <div
          ref={padRef}
          className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 flex items-center justify-center touch-btn transition-colors ${
            joyActive
              ? 'border-amber-400/75 bg-slate-950/65 shadow-[0_0_22px_rgba(245,158,11,0.25)]'
              : 'border-white/25 bg-slate-950/50 shadow-[0_6px_20px_rgba(0,0,0,0.55)]'
          }`}
          onPointerDown={(e) => {
            e.preventDefault();
            joyPointerId.current = e.pointerId;
            setJoyActive(true);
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
          {/* Outer metallic bevel ring */}
          <div className="absolute inset-2 rounded-full border border-white/12 bg-gradient-to-b from-white/5 to-transparent" />
          <div className="absolute inset-6 rounded-full border border-dashed border-white/10" />

          {/* Directional chevrons (CSS triangles, no emoji) */}
          <span className="absolute top-2.5 h-0 w-0 border-l-[4px] border-r-[4px] border-b-[6px] border-l-transparent border-r-transparent border-b-white/35" />
          <span className="absolute bottom-2.5 h-0 w-0 border-l-[4px] border-r-[4px] border-t-[6px] border-l-transparent border-r-transparent border-t-white/35" />
          <span className="absolute left-2.5 h-0 w-0 border-t-[4px] border-b-[4px] border-r-[6px] border-t-transparent border-b-transparent border-r-white/40" />
          <span className="absolute right-2.5 h-0 w-0 border-t-[4px] border-b-[4px] border-l-[6px] border-t-transparent border-b-transparent border-l-white/40" />

          {/* Thumbstick cap */}
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 border-amber-300/75 bg-gradient-to-b from-slate-500/90 via-slate-700/95 to-slate-900 shadow-[inset_0_2px_4px_rgba(255,255,255,0.28),0_4px_12px_rgba(0,0,0,0.7)] flex items-center justify-center"
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          >
            <div className="w-5 h-5 rounded-full border border-white/25 bg-black/35" />
          </div>
        </div>
      </div>

      {/* RIGHT SIDE: Energy Bar + Ergonomic Multi-Touch Fighting Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* Dedicated Special Ability Energy Loading Bar */}
        <div className="w-64 sm:w-72 rounded border border-white/20 bg-black/68 px-2.5 py-1.5 shadow-lg">
          <div className="flex items-center justify-between text-[10px] font-display font-bold tracking-wider uppercase mb-1">
            <span
              style={{
                color: canSpecial ? '#fde047' : energyPct >= 51 ? ultimate.auraSecondary : '#94a3b8',
              }}
              className={canSpecial ? 'animate-pulse' : ''}
            >
              {canSpecial ? 'SPECIAL ABILITY READY' : energyState}
            </span>
            <span className="font-mono tabular-nums text-white">{energyPct}%</span>
          </div>
          <div className="relative h-2.5 w-full rounded-xs overflow-hidden border border-white/15 bg-slate-950/90">
            <div
              className={`h-full transition-all duration-150 ${canSpecial ? 'energy-shimmer' : ''}`}
              style={{
                width: `${energyPct}%`,
                backgroundImage: energyBarGradient,
                boxShadow: canSpecial ? `0 0 12px ${ultimate.auraSecondary}` : 'none',
              }}
            />
            {/* Quarter tick dividers */}
            <span className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-black/45" />
            <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-black/45" />
            <span className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-black/45" />
          </div>
        </div>

        {/* Arcade Action Cluster with Custom Vector SVG Icons */}
        <div className="flex items-end gap-2 sm:gap-2.5">
          {/* Enlarged Metallic Special Ability Button */}
          <div className="flex flex-col items-center mr-1">
            {canSpecial && (
              <span
                className="mb-1 rounded-xs px-1.5 py-0.5 text-[9px] font-display font-bold uppercase tracking-widest text-slate-950 shadow-md animate-pulse"
                style={{ backgroundColor: '#fde047' }}
              >
                Ready
              </span>
            )}
            <button
              type="button"
              {...bindAction('special')}
              aria-label="Special Ability"
              className={`${baseBtnStyle} w-[68px] h-[68px] sm:w-[76px] sm:h-[76px] border-2 ${
                canSpecial ? 'special-ready-pulse' : ''
              } ${pressedBtn.special ? 'scale-90' : ''}`}
              style={{
                borderColor: canSpecial
                  ? '#fde047'
                  : specialActive
                    ? ultimate.auraSecondary
                    : 'rgba(255,255,255,0.22)',
                background: canSpecial
                  ? `radial-gradient(circle at 35% 30%, ${ultimate.auraSecondary}, ${ultimate.auraPrimary} 68%, #0f172a 100%)`
                  : specialActive
                    ? `radial-gradient(circle at 35% 30%, ${ultimate.auraSecondary}, #0f172a 85%)`
                    : 'radial-gradient(circle at 35% 28%, #334155 0%, #0f172a 80%)',
                boxShadow: canSpecial
                  ? `0 0 22px ${ultimate.auraSecondary}, inset 0 2px 4px rgba(255,255,255,0.5)`
                  : 'inset 0 2px 3px rgba(255,255,255,0.16), 0 6px 14px rgba(0,0,0,0.65)',
                color: canSpecial || specialActive ? '#ffffff' : 'rgba(226,232,240,0.42)',
                ['--aura-glow' as string]: ultimate.auraSecondary,
              }}
            >
              <SpecialIcon size={34} />
              <span className="text-[8px] font-display font-bold tracking-wider uppercase leading-none -mt-0.5">
                {canSpecial ? 'ULT' : `${energyPct}%`}
              </span>
            </button>
          </div>

          {/* 3x2 Attack / Defense Button Pad */}
          <div className="grid grid-cols-3 gap-2">
            {/* Row 1: Jump, Block, Heavy Punch */}
            <button
              type="button"
              {...bindAction('jump')}
              aria-label="Jump"
              className={`${baseBtnStyle} w-13 h-13 sm:w-14 sm:h-14 border-slate-300/45 bg-gradient-to-b from-slate-700/80 to-slate-900/90 text-slate-100 shadow-[inset_0_1px_2px_rgba(255,255,255,0.22),0_4px_10px_rgba(0,0,0,0.6)] ${
                pressedBtn.jump ? 'scale-90 brightness-125' : ''
              }`}
            >
              <JumpIcon size={22} />
              <span className="text-[8px] font-display font-bold uppercase tracking-wider leading-none mt-0.5 text-slate-300">
                Jump
              </span>
            </button>

            <button
              type="button"
              {...bindAction('block')}
              aria-label="Block"
              className={`${baseBtnStyle} w-13 h-13 sm:w-14 sm:h-14 border-sky-400/65 bg-gradient-to-b from-sky-800/80 to-slate-950/90 text-sky-100 shadow-[inset_0_1px_2px_rgba(125,211,252,0.32),0_4px_10px_rgba(0,0,0,0.6)] ${
                pressedBtn.block ? 'scale-90 brightness-125' : ''
              }`}
            >
              <BlockIcon size={20} />
              <span className="text-[8px] font-display font-bold uppercase tracking-wider leading-none mt-0.5 text-sky-200">
                Block
              </span>
            </button>

            <button
              type="button"
              {...bindAction('heavyPunch')}
              aria-label="Heavy Punch"
              className={`${baseBtnStyle} w-13 h-13 sm:w-14 sm:h-14 border-red-400/75 bg-gradient-to-b from-red-700/85 to-red-950/95 text-white shadow-[inset_0_1px_2px_rgba(254,202,202,0.32),0_4px_10px_rgba(0,0,0,0.6)] ${
                pressedBtn.heavyPunch ? 'scale-90 brightness-125' : ''
              }`}
            >
              <HeavyPunchIcon size={23} />
              <span className="text-[8px] font-display font-bold uppercase tracking-wider leading-none mt-0.5 text-red-100">
                H.P
              </span>
            </button>

            {/* Row 2: Light Punch, Light Kick, Heavy Kick */}
            <button
              type="button"
              {...bindAction('punch')}
              aria-label="Punch"
              className={`${baseBtnStyle} w-13 h-13 sm:w-14 sm:h-14 border-rose-400/75 bg-gradient-to-b from-rose-600/85 to-rose-950/95 text-white shadow-[inset_0_1px_2px_rgba(255,228,230,0.3),0_4px_10px_rgba(0,0,0,0.6)] ${
                pressedBtn.punch ? 'scale-90 brightness-125' : ''
              }`}
            >
              <PunchIcon size={22} />
              <span className="text-[8px] font-display font-bold uppercase tracking-wider leading-none mt-0.5 text-rose-100">
                LP
              </span>
            </button>

            <button
              type="button"
              {...bindAction('kick')}
              aria-label="Kick"
              className={`${baseBtnStyle} w-13 h-13 sm:w-14 sm:h-14 border-amber-400/75 bg-gradient-to-b from-amber-600/85 to-amber-950/95 text-white shadow-[inset_0_1px_2px_rgba(254,243,199,0.32),0_4px_10px_rgba(0,0,0,0.6)] ${
                pressedBtn.kick ? 'scale-90 brightness-125' : ''
              }`}
            >
              <KickIcon size={22} />
              <span className="text-[8px] font-display font-bold uppercase tracking-wider leading-none mt-0.5 text-amber-100">
                LK
              </span>
            </button>

            <button
              type="button"
              {...bindAction('heavyKick')}
              aria-label="Heavy Kick"
              className={`${baseBtnStyle} w-13 h-13 sm:w-14 sm:h-14 border-orange-300/80 bg-gradient-to-b from-orange-600/85 to-orange-950/95 text-white shadow-[inset_0_1px_2px_rgba(255,237,213,0.35),0_4px_10px_rgba(0,0,0,0.6)] ${
                pressedBtn.heavyKick ? 'scale-90 brightness-125' : ''
              }`}
            >
              <HeavyKickIcon size={23} />
              <span className="text-[8px] font-display font-bold uppercase tracking-wider leading-none mt-0.5 text-orange-100">
                H.K
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
