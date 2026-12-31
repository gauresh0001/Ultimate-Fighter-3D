import { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../audio/AudioManager';

interface StartupSequenceProps {
  onComplete: () => void;
}

type IntroPhase =
  | 'black_open'
  | 'studio_reveal'
  | 'studio_presents'
  | 'studio_fade_out'
  | 'logo_dark'
  | 'logo_reveal'
  | 'logo_fade_out'
  | 'done';

/**
 * Two-stage cinematic studio startup experience:
 * 1) GAURESH GAMES / PRESENTS (~4.6s)
 * 2) ULTIMATE FIGHTER 3D metallic logo reveal (~4.6s)
 * Automatically finishes into the Main Menu and never blocks on autoplay audio.
 */
export function StartupSequence({ onComplete }: StartupSequenceProps) {
  const [phase, setPhase] = useState<IntroPhase>('black_open');
  const completedRef = useRef(false);
  const sweepActive = phase === 'studio_reveal' || phase === 'studio_presents';

  const sparks = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        left: `${18 + ((i * 37) % 64)}%`,
        bottom: `${16 + ((i * 19) % 28)}%`,
        size: 2 + (i % 3),
        drift: `${(i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 8)}px`,
        dur: `${1.8 + (i % 4) * 0.35}s`,
        delay: `${(i % 5) * 0.18}s`,
      })),
    [],
  );

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setPhase('done');
    onComplete();
  };

  useEffect(() => {
    const timers: number[] = [];
    const schedule = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    // SCREEN 1: GAURESH GAMES PRESENTS (0.0s -> 4.6s)
    schedule(950, () => {
      setPhase('studio_reveal');
      audioManager.playStudioIntro();
    });
    schedule(1450, () => {
      audioManager.playStudioSweep();
    });
    schedule(1850, () => {
      setPhase('studio_presents');
    });
    schedule(3950, () => {
      setPhase('studio_fade_out');
    });

    // SCREEN 2: ULTIMATE FIGHTER 3D ANIMATED LOGO (4.6s -> 9.2s)
    schedule(4650, () => {
      setPhase('logo_dark');
    });
    schedule(5050, () => {
      setPhase('logo_reveal');
      audioManager.playLogoWhoosh();
    });
    schedule(5650, () => {
      audioManager.playLogoImpact();
    });
    schedule(8350, () => {
      setPhase('logo_fade_out');
    });

    // Transition cleanly to Main Menu
    schedule(9150, () => {
      finish();
    });

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const isScreen1 =
    phase === 'black_open' ||
    phase === 'studio_reveal' ||
    phase === 'studio_presents' ||
    phase === 'studio_fade_out';

  const isScreen2 =
    phase === 'logo_dark' || phase === 'logo_reveal' || phase === 'logo_fade_out';

  return (
    <div
      className={`fixed inset-0 z-50 bg-black flex items-center justify-center overflow-hidden transition-opacity duration-700 ${
        phase === 'logo_fade_out' || phase === 'done' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      onPointerDown={() => {
        // Unlocks Web Audio cleanly on first user touch/click without blocking animation
        audioManager.unlock();
      }}
      role="presentation"
    >
      {/* SCREEN 1: GAURESH GAMES PRESENTS */}
      {isScreen1 && (
        <div className="relative flex flex-col items-center justify-center text-center px-6">
          {/* Soft radial glow without costly GPU blur filter */}
          <div
            className={`absolute w-[460px] h-[200px] pointer-events-none transition-opacity duration-1000 ${
              phase === 'studio_reveal' || phase === 'studio_presents'
                ? 'opacity-100'
                : 'opacity-0'
            }`}
            style={{
              background:
                'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(251, 191, 36, 0.16) 0%, rgba(251, 191, 36, 0) 72%)',
            }}
          />
          <h1
            className={`relative font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-[0.28em] uppercase transition-all duration-1000 ${
              sweepActive ? 'studio-metal-text studio-light-sweep' : 'text-slate-100'
            } ${
              phase === 'studio_reveal' || phase === 'studio_presents'
                ? 'opacity-100 scale-100'
                : 'opacity-0 scale-[0.97]'
            }`}
          >
            GAURESH GAMES
          </h1>
          <div
            className={`relative mt-4 font-display text-xs sm:text-sm tracking-[0.55em] text-amber-300/85 uppercase transition-all duration-700 ${
              phase === 'studio_presents' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
            }`}
          >
            PRESENTS
          </div>
        </div>
      )}

      {/* SCREEN 2: ULTIMATE FIGHTER 3D ANIMATED LOGO */}
      {isScreen2 && (
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-black">
          {/* Subtle crimson cinematic atmosphere */}
          <div
            className={`absolute inset-0 transition-opacity duration-1000 ${
              phase === 'logo_reveal' ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              background:
                'radial-gradient(ellipse 68% 54% at 50% 52%, rgba(159, 18, 57, 0.34) 0%, rgba(28, 8, 16, 0.85) 52%, #000000 100%)',
            }}
          />

          {/* Controlled subtle energy sparks */}
          {phase === 'logo_reveal' && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {sparks.map((sp, i) => (
                <span
                  key={i}
                  className="studio-spark absolute rounded-full bg-amber-300"
                  style={
                    {
                      left: sp.left,
                      bottom: sp.bottom,
                      width: `${sp.size}px`,
                      height: `${sp.size}px`,
                      '--spark-drift': sp.drift,
                      '--spark-dur': sp.dur,
                      '--spark-delay': sp.delay,
                      boxShadow: '0 0 8px rgba(244, 63, 94, 0.85)',
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          {/* 3D metallic title lockup with light sweep */}
          <div
            className={`relative px-8 py-4 text-center overflow-hidden transition-all duration-700 ease-out ${
              phase === 'logo_reveal'
                ? 'opacity-100 scale-100'
                : phase === 'logo_dark'
                  ? 'opacity-0 scale-110'
                  : 'opacity-0 scale-95'
            }`}
          >
            <div className="font-display text-5xl sm:text-6xl md:text-7xl font-bold italic tracking-wider leading-[0.95] uppercase">
              <span className="block logo-steel-text">ULTIMATE</span>
              <span className="block mt-1">
                <span className="logo-steel-text">FIGHTER </span>
                <span className="logo-red-text">3D</span>
              </span>
            </div>
            {/* Light sweep glint */}
            {phase === 'logo_reveal' && (
              <div className="logo-sweep-bar pointer-events-none absolute inset-y-0 left-0 w-1/2" />
            )}
          </div>
        </div>
      )}

      {/* Subtle corner skip button so players are never locked out */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          audioManager.playMenuSelect();
          finish();
        }}
        className="absolute bottom-5 right-6 text-[11px] font-display tracking-[0.2em] text-slate-400/75 hover:text-slate-100 uppercase transition-colors cursor-pointer"
      >
        Skip
      </button>
    </div>
  );
}
