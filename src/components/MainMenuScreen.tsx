import { Code2, Cpu, Dumbbell, LogOut, Settings, Users, Swords, User } from 'lucide-react';
import { audioManager } from '../audio/AudioManager';
import { ARENAS, ArenaId, FIGHTERS, FighterId } from '../game/types';
import { PencilIcon } from './CombatIcons';
import { StudioCredit } from './StudioCredit';

interface MainMenuScreenProps {
  playerName: string;
  selectedFighter: FighterId;
  selectedArena: ArenaId;
  onEditPlayerName: () => void;
  onPractice: () => void;
  onVsCpu: () => void;
  onMultiplayer: () => void;
  onCharacterSelect: () => void;
  onSettings: () => void;
  onAndroidSource: () => void;
  onExitGame: () => void;
}

export function MainMenuScreen({
  playerName,
  selectedFighter,
  selectedArena,
  onEditPlayerName,
  onPractice,
  onVsCpu,
  onMultiplayer,
  onCharacterSelect,
  onSettings,
  onAndroidSource,
  onExitGame,
}: MainMenuScreenProps) {
  const fighter = FIGHTERS[selectedFighter];
  const arena = ARENAS[selectedArena];

  const handleClick = (fn: () => void) => {
    audioManager.playMenuSelect();
    fn();
  };

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between p-6 md:p-9 pointer-events-none bg-gradient-to-r from-[#090b10]/92 via-[#090b10]/45 to-transparent">
      {/* Top profile & quiet metadata bar */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <div className="flex items-center gap-4 min-w-0">
          {/* Prominent Player Profile with Edit Pencil */}
          <div className="flex items-center gap-2.5 rounded border border-amber-400/40 bg-black/65 px-3 py-1.5 shadow-lg">
            <div className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/15 text-amber-300 shrink-0">
              <User className="w-3.5 h-3.5" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-[9px] font-mono uppercase tracking-[0.18em] text-amber-400/90">
                Player Profile
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm sm:text-base font-bold tracking-wider text-white uppercase truncate max-w-[160px] sm:max-w-[200px]">
                  {playerName}
                </span>
                <button
                  type="button"
                  onClick={() => handleClick(onEditPlayerName)}
                  title="Edit Player Name"
                  aria-label="Edit Player Name"
                  className="flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-white/10 text-amber-300 hover:border-amber-400 hover:bg-amber-500/25 hover:text-white transition-colors shrink-0 cursor-pointer"
                >
                  <PencilIcon size={12} />
                </button>
              </div>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-xs font-medium tracking-wider text-slate-300 uppercase">
            <span>Version 1.0</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Landscape 3D</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{arena.name}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleClick(onAndroidSource)}
          className="flex items-center gap-2 px-3 py-1.5 rounded border border-white/15 bg-black/55 hover:border-amber-400/60 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5 text-amber-400" />
          Android Source
        </button>
      </div>

      {/* Left vertical console menu anchor */}
      <div className="flex items-end justify-between gap-6">
        <div className="max-w-md w-full pointer-events-auto">
          <div className="mb-6">
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold italic tracking-tight leading-none text-white drop-shadow-[0_6px_18px_rgba(0,0,0,0.8)]">
              ULTIMATE
              <span className="block text-rose-500">FIGHTER 3D</span>
            </h1>
            <p className="mt-2.5 text-xs sm:text-sm text-slate-300 font-medium tracking-wide">
              Featured Fighter: <span className="text-white font-semibold">{fighter.name}</span>
              <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
              <span>{fighter.style}</span>
            </p>
          </div>

          <nav className="flex flex-col gap-2.5 w-72 sm:w-80" aria-label="Main Menu">
            <button
              type="button"
              onMouseEnter={() => audioManager.playMenuHover()}
              onClick={() => handleClick(onVsCpu)}
              className="metal-btn metal-btn-primary skew-plate px-5 py-3 text-left flex items-center gap-3.5 cursor-pointer"
            >
              <span className="unskew flex items-center gap-3.5 w-full">
                <Cpu className="w-4 h-4 text-white shrink-0" />
                <span className="font-display text-base font-bold tracking-wider text-white uppercase whitespace-nowrap">
                  Play VS Computer
                </span>
              </span>
            </button>

            <button
              type="button"
              onMouseEnter={() => audioManager.playMenuHover()}
              onClick={() => handleClick(onPractice)}
              className="metal-btn skew-plate px-5 py-2.5 text-left flex items-center gap-3.5 cursor-pointer"
            >
              <span className="unskew flex items-center gap-3.5 w-full">
                <Dumbbell className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-display text-sm font-bold tracking-wider text-slate-100 uppercase whitespace-nowrap">
                  Practice Mode
                </span>
              </span>
            </button>

            <button
              type="button"
              onMouseEnter={() => audioManager.playMenuHover()}
              onClick={() => handleClick(onMultiplayer)}
              className="metal-btn skew-plate px-5 py-2.5 text-left flex items-center gap-3.5 cursor-pointer"
            >
              <span className="unskew flex items-center gap-3.5 w-full">
                <Users className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="font-display text-sm font-bold tracking-wider text-slate-100 uppercase whitespace-nowrap">
                  LAN Multiplayer
                </span>
              </span>
            </button>

            <button
              type="button"
              onMouseEnter={() => audioManager.playMenuHover()}
              onClick={() => handleClick(onCharacterSelect)}
              className="metal-btn skew-plate px-5 py-2.5 text-left flex items-center gap-3.5 cursor-pointer"
            >
              <span className="unskew flex items-center gap-3.5 w-full">
                <Swords className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="font-display text-sm font-bold tracking-wider text-slate-100 uppercase whitespace-nowrap">
                  Character Select
                </span>
              </span>
            </button>

            <button
              type="button"
              onMouseEnter={() => audioManager.playMenuHover()}
              onClick={() => handleClick(onSettings)}
              className="metal-btn skew-plate px-5 py-2.5 text-left flex items-center gap-3.5 cursor-pointer"
            >
              <span className="unskew flex items-center gap-3.5 w-full">
                <Settings className="w-4 h-4 text-slate-300 shrink-0" />
                <span className="font-display text-sm font-bold tracking-wider text-slate-100 uppercase whitespace-nowrap">
                  Settings
                </span>
              </span>
            </button>

            <button
              type="button"
              onMouseEnter={() => audioManager.playMenuHover()}
              onClick={() => handleClick(onExitGame)}
              className="metal-btn skew-plate px-5 py-2 text-left flex items-center gap-3.5 cursor-pointer opacity-90 hover:opacity-100"
            >
              <span className="unskew flex items-center gap-3.5 w-full">
                <LogOut className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="font-display text-sm font-bold tracking-wider text-slate-200 uppercase whitespace-nowrap">
                  Exit Game
                </span>
              </span>
            </button>
          </nav>
        </div>

        {/* Bottom-right control hints & permanent studio branding */}
        <div className="flex flex-col items-end gap-2.5 text-right shrink-0">
          <div className="hidden md:block text-xs text-slate-400 leading-relaxed">
            <div className="font-medium text-slate-300">Keyboard Controls</div>
            <div className="font-mono text-[11px]">A/D Move · W/Space Jump · S Block</div>
            <div className="font-mono text-[11px]">J/K Punch · U/I Kick · L Special</div>
          </div>
          <StudioCredit className="text-[11px] opacity-90" />
        </div>
      </div>
    </div>
  );
}
