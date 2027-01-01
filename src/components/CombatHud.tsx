import { Pause, Play, RotateCcw, Home, SlidersHorizontal, Wifi } from 'lucide-react';
import { useState } from 'react';
import { audioManager } from '../audio/AudioManager';
import {
  FIGHTERS,
  FIGHTER_ULTIMATES,
  getEnergyStateLabel,
  MatchSnapshot,
  PracticeOptions,
} from '../game/types';

interface CombatHudProps {
  snapshot: MatchSnapshot;
  roundsToWin: number;
  practiceOptions: PracticeOptions;
  latencyMs: number | null;
  disconnectMessage: string | null;
  onUpdatePractice: (patch: Partial<PracticeOptions>) => void;
  onResetPositions: () => void;
  onRestartMatch: () => void;
  onTogglePause: () => void;
  onReturnMenu: () => void;
}

export function CombatHud({
  snapshot,
  roundsToWin,
  practiceOptions,
  latencyMs,
  disconnectMessage,
  onUpdatePractice,
  onResetPositions,
  onRestartMatch,
  onTogglePause,
  onReturnMenu,
}: CombatHudProps) {
  const [practiceOpen, setPracticeOpen] = useState(false);

  const f1 = FIGHTERS[snapshot.p1.id];
  const f2 = FIGHTERS[snapshot.p2.id];
  const u1 = FIGHTER_ULTIMATES[snapshot.p1.id];
  const u2 = FIGHTER_ULTIMATES[snapshot.p2.id];
  const p1EnergyPct = Math.floor(Math.max(0, Math.min(100, snapshot.p1.energy)));
  const p2EnergyPct = Math.floor(Math.max(0, Math.min(100, snapshot.p2.energy)));
  const p1Ready = p1EnergyPct >= 100;
  const p2Ready = p2EnergyPct >= 100;
  const isPractice = snapshot.mode === 'practice';
  const isOnline = snapshot.mode === 'online';
  const isPaused = snapshot.phase === 'paused';
  const isMatchOver = snapshot.phase === 'match_over';

  const renderRoundPips = (won: number, color: string, alignRight = false) => (
    <div className={`flex items-center gap-1.5 ${alignRight ? 'justify-end' : ''}`}>
      {Array.from({ length: roundsToWin }).map((_, idx) => (
        <span
          key={idx}
          className={`w-3 h-3 rounded-full border ${
            idx < won ? `${color} border-white/80` : 'bg-black/50 border-white/25'
          }`}
        />
      ))}
    </div>
  );

  const activeUltimate = snapshot.activeUltimateBanner;
  const activeUltSpec = activeUltimate ? FIGHTER_ULTIMATES[activeUltimate.fighterId] : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Screen Burst Flash Overlay during Special Burst */}
      {snapshot.burstFlashColor && (
        <div
          className="fixed inset-0 z-0 pointer-events-none burst-flash"
          style={{
            background: `radial-gradient(circle at center, ${snapshot.burstFlashColor}55 0%, ${snapshot.burstFlashColor}22 45%, transparent 78%)`,
          }}
        />
      )}

      {/* TOP FIGHTING HUD */}
      <div className="relative z-10 p-3 md:p-4 bg-gradient-to-b from-black/82 via-black/38 to-transparent">
        <div className="flex items-start gap-3 md:gap-5 max-w-6xl mx-auto">
          {/* Player 1 Name + Health + Energy */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display text-sm md:text-base font-bold tracking-wider text-amber-300 uppercase truncate">
                  {snapshot.p1.playerName || 'PLAYER 1'}
                </span>
                <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-wider text-slate-300/90 shrink-0">
                  {f1.name}
                </span>
                {!isPractice && renderRoundPips(snapshot.p1.roundsWon, 'bg-amber-400')}
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-200 shrink-0">
                {Math.round(snapshot.p1.health)} HP
              </span>
            </div>
            <div className="relative h-4 md:h-5 bg-black/75 border border-white/25 skew-plate overflow-hidden">
              <div
                className="absolute inset-y-0 right-0 bg-amber-400/90 transition-all duration-150"
                style={{ width: `${Math.max(0, Math.min(100, snapshot.p1.displayHealth))}%` }}
              />
              <div
                className={`absolute inset-y-0 right-0 transition-all duration-75 ${
                  snapshot.p1.damageFlash > 0.2
                    ? 'bg-white'
                    : 'bg-gradient-to-l from-rose-500 to-rose-700'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, snapshot.p1.health))}%` }}
              />
            </div>
            {/* Special Energy (0-100%) */}
            <div className="mt-1 flex items-center gap-2">
              <div className="flex-1 h-2 bg-black/75 border border-white/15 overflow-hidden">
                <div
                  className={`h-full transition-all duration-120 ${p1Ready ? 'energy-shimmer' : ''}`}
                  style={{
                    width: `${p1EnergyPct}%`,
                    backgroundImage: p1Ready
                      ? `linear-gradient(90deg, ${u1.auraPrimary}, ${u1.auraSecondary}, #fef08a)`
                      : `linear-gradient(90deg, #0284c7, ${u1.auraSecondary})`,
                  }}
                />
              </div>
              <span
                className={`font-mono text-[10px] tabular-nums w-20 text-right font-semibold ${
                  p1Ready ? 'text-yellow-300 animate-pulse' : 'text-slate-300'
                }`}
              >
                {p1Ready ? 'READY 100%' : `${p1EnergyPct}% · ${getEnergyStateLabel(p1EnergyPct).split(' ')[0]}`}
              </span>
            </div>
          </div>

          {/* Center Round Timer */}
          <div className="w-18 md:w-22 shrink-0 flex flex-col items-center">
            <div className="w-full py-1 bg-black/82 border border-amber-400/55 rounded-xs text-center shadow-md">
              <div className="font-display text-2xl md:text-3xl font-bold leading-none text-white tabular-nums">
                {isPractice ? '∞' : String(snapshot.timer).padStart(2, '0')}
              </div>
            </div>
            <div className="mt-1 text-[10px] font-display font-bold tracking-widest text-amber-400 uppercase">
              {isPractice ? 'Practice' : `Round ${snapshot.round}`}
            </div>
          </div>

          {/* Player 2 Name + Health + Energy */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1 gap-2">
              <span className="font-mono text-xs tabular-nums text-slate-200 shrink-0">
                {Math.round(snapshot.p2.health)} HP
              </span>
              <div className="flex items-center gap-2 min-w-0 justify-end">
                {!isPractice && renderRoundPips(snapshot.p2.roundsWon, 'bg-sky-400', true)}
                <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-wider text-slate-300/90 shrink-0">
                  {f2.name}
                </span>
                <span className="font-display text-sm md:text-base font-bold tracking-wider text-sky-300 uppercase truncate">
                  {snapshot.p2.playerName || f2.name}
                </span>
              </div>
            </div>
            <div className="relative h-4 md:h-5 bg-black/75 border border-white/25 skew-plate overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-amber-400/90 transition-all duration-150"
                style={{ width: `${Math.max(0, Math.min(100, snapshot.p2.displayHealth))}%` }}
              />
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-75 ${
                  snapshot.p2.damageFlash > 0.2
                    ? 'bg-white'
                    : 'bg-gradient-to-r from-sky-500 to-sky-700'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, snapshot.p2.health))}%` }}
              />
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`font-mono text-[10px] tabular-nums w-20 font-semibold ${
                  p2Ready ? 'text-yellow-300 animate-pulse' : 'text-sky-300'
                }`}
              >
                {p2Ready ? 'READY 100%' : `${p2EnergyPct}% · ${getEnergyStateLabel(p2EnergyPct).split(' ')[0]}`}
              </span>
              <div className="flex-1 h-2 bg-black/75 border border-white/15 overflow-hidden">
                <div
                  className={`h-full ml-auto transition-all duration-120 ${p2Ready ? 'energy-shimmer' : ''}`}
                  style={{
                    width: `${p2EnergyPct}%`,
                    backgroundImage: p2Ready
                      ? `linear-gradient(270deg, ${u2.auraPrimary}, ${u2.auraSecondary}, #fef08a)`
                      : `linear-gradient(270deg, #0284c7, ${u2.auraSecondary})`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Utility row: Pause, Online latency, Practice toggle, Damage readout */}
        <div className="max-w-6xl mx-auto mt-2 flex items-center justify-between pointer-events-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audioManager.playMenuSelect();
                onTogglePause();
              }}
              className="px-2.5 py-1 rounded border border-white/20 bg-black/60 hover:border-white/40 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <Pause className="w-3 h-3" />
              Pause
            </button>
            {isPractice && (
              <>
                <button
                  type="button"
                  onClick={() => setPracticeOpen((v) => !v)}
                  className="px-2.5 py-1 rounded border border-amber-400/50 bg-black/60 text-xs text-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  Training Options
                </button>
                <button
                  type="button"
                  onClick={onResetPositions}
                  className="px-2.5 py-1 rounded border border-white/20 bg-black/60 text-xs text-slate-200 cursor-pointer"
                >
                  Reset Positions
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            {isPractice && (
              <span className="text-amber-300 tabular-nums">
                Total DMG: {snapshot.practiceDamageTotal}
              </span>
            )}
            {isOnline && (
              <span className="text-sky-300 flex items-center gap-1 tabular-nums">
                <Wifi className="w-3 h-3" />
                {latencyMs !== null ? `${latencyMs} ms` : 'LAN Sync'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Animated Side Combo Counters */}
      {snapshot.phase === 'fighting' && snapshot.p1.comboCount >= 2 && (
        <div
          key={`p1-combo-${snapshot.p1.comboCount}`}
          className="fixed left-5 top-28 z-10 pointer-events-none combo-pop"
        >
          <div className="skew-plate rounded-xs border-l-4 border-amber-400 bg-black/68 px-3.5 py-1.5 shadow-xl">
            <div className="unskew flex items-baseline gap-1.5">
              <span className="font-display text-3xl sm:text-4xl font-bold italic text-amber-300 leading-none tabular-nums">
                {snapshot.p1.comboCount}
              </span>
              <span className="font-display text-xs font-bold uppercase tracking-widest text-white">
                Hit Combo
              </span>
            </div>
          </div>
        </div>
      )}
      {snapshot.phase === 'fighting' && snapshot.p2.comboCount >= 2 && (
        <div
          key={`p2-combo-${snapshot.p2.comboCount}`}
          className="fixed right-5 top-28 z-10 pointer-events-none combo-pop"
        >
          <div className="skew-plate rounded-xs border-r-4 border-sky-400 bg-black/68 px-3.5 py-1.5 shadow-xl">
            <div className="unskew flex items-baseline gap-1.5">
              <span className="font-display text-3xl sm:text-4xl font-bold italic text-sky-300 leading-none tabular-nums">
                {snapshot.p2.comboCount}
              </span>
              <span className="font-display text-xs font-bold uppercase tracking-widest text-white">
                Hit Combo
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Practice Mode collapsible options drawer */}
      {isPractice && practiceOpen && (
        <div className="pointer-events-auto fixed top-24 left-4 z-30 w-64 bg-[#0d111a]/95 border border-white/20 rounded-md p-3.5 space-y-2.5 text-xs">
          <div className="font-display font-bold uppercase tracking-wider text-amber-400">
            Practice Controls
          </div>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-slate-200">Stationary Dummy</span>
            <input
              type="checkbox"
              checked={practiceOptions.stationaryDummy}
              onChange={(e) => onUpdatePractice({ stationaryDummy: e.target.checked })}
              className="accent-amber-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-slate-200">Unlimited Player HP</span>
            <input
              type="checkbox"
              checked={practiceOptions.unlimitedPlayerHealth}
              onChange={(e) => onUpdatePractice({ unlimitedPlayerHealth: e.target.checked })}
              className="accent-amber-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-slate-200">Unlimited Dummy HP</span>
            <input
              type="checkbox"
              checked={practiceOptions.unlimitedDummyHealth}
              onChange={(e) => onUpdatePractice({ unlimitedDummyHealth: e.target.checked })}
              className="accent-amber-400"
            />
          </label>
          <div className="pt-2 border-t border-white/10 text-[10px] font-mono text-slate-400 leading-relaxed">
            Move: A/D · Jump: W/Space · Block: S<br />
            LP: J (5) · HP: K (10) · LK: U (8)<br />
            HK: I (12) · Special: L (100%)
          </div>
          <button
            type="button"
            onClick={() => {
              onRestartMatch();
              setPracticeOpen(false);
            }}
            className="w-full py-1.5 rounded bg-slate-800 border border-white/20 text-slate-100 font-display font-bold uppercase cursor-pointer"
          >
            Restart Practice
          </button>
        </div>
      )}

      {/* CENTER COMBAT BANNERS (Ultimate Title, Countdown, K.O., Hit/Combo feedback) */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center">
        {activeUltimate && activeUltSpec && !isPaused && !isMatchOver && (
          <div className="ultimate-banner-in mb-4 flex flex-col items-center">
            <div
              className="skew-plate border-y-2 bg-black/78 px-8 py-2 shadow-2xl"
              style={{ borderColor: activeUltSpec.auraSecondary }}
            >
              <div className="unskew text-center">
                <div
                  className="text-[10px] font-mono uppercase tracking-[0.28em]"
                  style={{ color: activeUltSpec.particleColor }}
                >
                  {activeUltimate.playerName} · Ultimate Attack
                </div>
                <div
                  className="font-display text-3xl sm:text-5xl font-bold italic uppercase tracking-wider text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)]"
                  style={{ textShadow: `0 0 22px ${activeUltSpec.auraSecondary}` }}
                >
                  {activeUltimate.title}
                </div>
              </div>
            </div>
          </div>
        )}
        {snapshot.statusBanner && !isMatchOver && !isPaused && !isPractice && (
          <div className="font-display text-5xl md:text-7xl font-bold italic tracking-wider text-amber-400 drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)] uppercase">
            {snapshot.statusBanner}
          </div>
        )}
        {snapshot.lastHitText && snapshot.phase === 'fighting' && !activeUltimate && (
          <div className="mt-2 font-display text-xl md:text-2xl font-bold italic tracking-wider text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)]">
            {snapshot.lastHitText}
          </div>
        )}
      </div>

      {/* Disconnect Banner */}
      {disconnectMessage && (
        <div className="pointer-events-auto fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#111520] border border-rose-500/50 rounded-md p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="font-display text-2xl font-bold text-rose-400 uppercase tracking-wider">
              Connection Lost
            </h3>
            <p className="text-sm text-slate-300">{disconnectMessage}</p>
            <button
              type="button"
              onClick={onReturnMenu}
              className="metal-btn metal-btn-primary w-full py-2.5 rounded-xs font-display text-sm font-bold text-white uppercase cursor-pointer"
            >
              Return to Main Menu
            </button>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {isPaused && !disconnectMessage && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#111520] border border-white/20 rounded-md p-6 w-80 text-center space-y-3">
            <h3 className="font-display text-3xl font-bold italic text-white uppercase tracking-wider mb-3">
              Paused
            </h3>
            <button
              type="button"
              onClick={onTogglePause}
              className="metal-btn metal-btn-primary w-full py-2.5 rounded-xs font-display text-sm font-bold text-white uppercase flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Resume
            </button>
            <button
              type="button"
              onClick={onRestartMatch}
              className="metal-btn w-full py-2.5 rounded-xs font-display text-sm font-bold text-slate-100 uppercase flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Restart Match
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="metal-btn w-full py-2.5 rounded-xs font-display text-sm font-bold text-slate-300 uppercase flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Main Menu
            </button>
          </div>
        </div>
      )}

      {/* Victory / Defeat Match Over Overlay */}
      {isMatchOver && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-black/72 flex items-center justify-center p-4">
          <div className="bg-[#111520] border border-amber-400/50 rounded-md p-7 w-96 text-center space-y-4">
            <div className="font-display text-xs font-bold tracking-widest text-amber-400 uppercase">
              Match Complete
            </div>
            <h3 className="font-display text-3xl sm:text-4xl font-bold italic text-white uppercase tracking-wider">
              {snapshot.winner === 1
                ? `${snapshot.p1.playerName || f1.name} Wins!`
                : snapshot.winner === 2
                  ? `${snapshot.p2.playerName || f2.name} Wins!`
                  : 'Draw Match'}
            </h3>
            {snapshot.winner !== 'draw' && (
              <p className="text-xs font-mono uppercase tracking-widest text-amber-300/90 -mt-2">
                {snapshot.winner === 1 ? f1.name : f2.name}
              </p>
            )}
            <p className="text-xs font-mono text-slate-400 tabular-nums">
              Final Score: {snapshot.p1.roundsWon} — {snapshot.p2.roundsWon}
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={onRestartMatch}
                className="metal-btn metal-btn-primary w-full py-2.5 rounded-xs font-display text-sm font-bold text-white uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Rematch
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="metal-btn w-full py-2.5 rounded-xs font-display text-sm font-bold text-slate-200 uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spacer for bottom touch controls */}
      <div className="h-4" />
    </div>
  );
}
