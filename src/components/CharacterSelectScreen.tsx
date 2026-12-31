import { ArrowLeft, MapPin, Play } from 'lucide-react';
import { audioManager } from '../audio/AudioManager';
import { StudioCredit } from './StudioCredit';
import {
  ARENA_LIST,
  ArenaId,
  DifficultyLevel,
  FIGHTER_LIST,
  FIGHTERS,
  FighterId,
} from '../game/types';

interface CharacterSelectScreenProps {
  p1Fighter: FighterId;
  p2Fighter: FighterId;
  arenaId: ArenaId;
  difficulty: DifficultyLevel;
  launchTarget: 'cpu' | 'practice' | 'local2p' | 'browse';
  onChangeP1: (id: FighterId) => void;
  onChangeP2: (id: FighterId) => void;
  onChangeArena: (id: ArenaId) => void;
  onChangeDifficulty: (d: DifficultyLevel) => void;
  onStartFight: (target: 'cpu' | 'practice' | 'local2p') => void;
  onBack: () => void;
}

export function CharacterSelectScreen({
  p1Fighter,
  p2Fighter,
  arenaId,
  difficulty,
  launchTarget,
  onChangeP1,
  onChangeP2,
  onChangeArena,
  onChangeDifficulty,
  onStartFight,
  onBack,
}: CharacterSelectScreenProps) {
  const f1 = FIGHTERS[p1Fighter];
  const f2 = FIGHTERS[p2Fighter];

  const renderStatBar = (label: string, value: number, colorClass: string) => (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="w-12 text-slate-400 font-medium">{label}</span>
      <div className="flex-1 h-1.5 bg-white/10 rounded-xs overflow-hidden">
        <div
          className={`h-full transition-all duration-200 ${colorClass}`}
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="w-7 text-right font-mono tabular-nums text-slate-200">{value}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between p-4 md:p-6 pointer-events-none bg-gradient-to-t from-[#090b10]/95 via-transparent to-[#090b10]/85">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <button
          type="button"
          onClick={() => {
            audioManager.playMenuSelect();
            onBack();
          }}
          className="flex items-center gap-2 px-3 py-1.5 rounded border border-white/15 bg-black/60 hover:border-white/35 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Menu
        </button>

        <h2 className="font-display text-xl md:text-2xl font-bold italic tracking-wider text-white uppercase">
          Fighter Selection
        </h2>

        {/* Arena selector */}
        <div className="flex items-center gap-1.5 bg-black/60 border border-white/15 rounded p-1">
          <MapPin className="w-3.5 h-3.5 text-amber-400 ml-1.5 shrink-0" />
          {ARENA_LIST.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                audioManager.playMenuSelect();
                onChangeArena(a.id);
              }}
              className={`px-2.5 py-1 text-[11px] font-display font-bold tracking-wide rounded-xs transition-colors whitespace-nowrap cursor-pointer ${
                arenaId === a.id
                  ? 'bg-amber-500 text-black'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {a.id === 'night_city' ? 'Night City' : 'Temple'}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom selection dock (keeps center 3D fighters completely clear!) */}
      <div className="pointer-events-auto flex flex-col gap-3">
        {/* Dual fighter stats strip */}
        <div className="grid grid-cols-2 gap-4 md:gap-12">
          <div className="bg-[#0d111a]/88 border border-rose-500/35 rounded p-3">
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="font-display text-lg font-bold text-white tracking-wider">{f1.name}</span>
              <span className="text-[11px] text-rose-400 font-medium">{f1.style}</span>
            </div>
            <div className="space-y-1">
              {renderStatBar('Attack', f1.attackRating, 'bg-rose-500')}
              {renderStatBar('Speed', f1.speedRating, 'bg-amber-400')}
              {renderStatBar('Defense', f1.defenseRating, 'bg-sky-400')}
            </div>
          </div>

          <div className="bg-[#0d111a]/88 border border-sky-500/35 rounded p-3">
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="font-display text-lg font-bold text-white tracking-wider">{f2.name}</span>
              <span className="text-[11px] text-sky-400 font-medium">
                {launchTarget === 'cpu' ? `AI · ${difficulty.toUpperCase()}` : f2.style}
              </span>
            </div>
            <div className="space-y-1">
              {renderStatBar('Attack', f2.attackRating, 'bg-rose-500')}
              {renderStatBar('Speed', f2.speedRating, 'bg-amber-400')}
              {renderStatBar('Defense', f2.defenseRating, 'bg-sky-400')}
            </div>
          </div>
        </div>

        {/* Roster pickers + difficulty + confirm */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0d111a]/92 border border-white/15 rounded p-2.5">
          {/* P1 Picker */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-display font-bold text-rose-400 tracking-wider mr-1">P1</span>
            {FIGHTER_LIST.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  audioManager.playMenuSelect();
                  onChangeP1(f.id);
                }}
                className={`px-3 py-1.5 rounded-xs border text-xs font-display font-bold tracking-wide cursor-pointer transition-colors whitespace-nowrap ${
                  p1Fighter === f.id
                    ? 'border-rose-400 bg-rose-600 text-white'
                    : 'border-white/15 bg-slate-900/80 text-slate-300 hover:border-white/35'
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>

          {/* AI Difficulty */}
          {(launchTarget === 'cpu' || launchTarget === 'browse') && (
            <div className="flex items-center gap-1 bg-black/50 p-1 rounded border border-white/10">
              {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    audioManager.playMenuSelect();
                    onChangeDifficulty(d);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-display font-bold uppercase rounded-xs cursor-pointer transition-colors ${
                    difficulty === d ? 'bg-slate-200 text-black' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}

          {/* P2 Picker */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-display font-bold text-sky-400 tracking-wider mr-1">
              {launchTarget === 'practice' ? 'DUMMY' : 'P2'}
            </span>
            {FIGHTER_LIST.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  audioManager.playMenuSelect();
                  onChangeP2(f.id);
                }}
                className={`px-3 py-1.5 rounded-xs border text-xs font-display font-bold tracking-wide cursor-pointer transition-colors whitespace-nowrap ${
                  p2Fighter === f.id
                    ? 'border-sky-400 bg-sky-600 text-white'
                    : 'border-white/15 bg-slate-900/80 text-slate-300 hover:border-white/35'
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {launchTarget === 'browse' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playMenuSelect();
                    onStartFight('practice');
                  }}
                  className="metal-btn px-4 py-2 rounded-xs font-display text-xs font-bold tracking-wider text-amber-300 uppercase cursor-pointer whitespace-nowrap"
                >
                  Practice
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playMenuSelect();
                    onStartFight('cpu');
                  }}
                  className="metal-btn metal-btn-primary px-5 py-2 rounded-xs font-display text-xs font-bold tracking-wider text-white uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Fight CPU
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  audioManager.playMenuSelect();
                  onStartFight(launchTarget);
                }}
                className="metal-btn metal-btn-primary px-6 py-2 rounded-xs font-display text-sm font-bold tracking-wider text-white uppercase flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                {launchTarget === 'practice'
                  ? 'Start Practice'
                  : launchTarget === 'local2p'
                    ? 'Start Local 2P'
                    : 'Start Match'}
              </button>
            )}
          </div>
        </div>
        <div className="flex justify-end pr-0.5 -mt-1">
          <StudioCredit className="opacity-70" />
        </div>
      </div>
    </div>
  );
}
