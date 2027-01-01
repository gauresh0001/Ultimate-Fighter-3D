import { useState } from 'react';
import { ArrowLeft, Check, Copy, Gamepad2, Radio, Users, Wifi } from 'lucide-react';
import { audioManager } from '../audio/AudioManager';
import { StudioCredit } from './StudioCredit';
import {
  ARENA_LIST,
  ArenaId,
  FIGHTER_LIST,
  FIGHTERS,
  FighterId,
  NetworkRoomState,
} from '../game/types';

import { PencilIcon } from './CombatIcons';

interface MultiplayerScreenProps {
  mode: 'hub' | 'lobby';
  playerName: string;
  room: NetworkRoomState | null;
  role: 'host' | 'guest' | null;
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
  latencyMs: number | null;
  errorMessage: string | null;
  defaultFighter: FighterId;
  defaultArena: ArenaId;
  onEditPlayerName: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onSelectFighter: (id: FighterId, arenaId?: ArenaId) => void;
  onToggleReady: (ready: boolean) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onLocal2P: () => void;
  onBack: () => void;
}

export function MultiplayerScreen({
  mode,
  playerName,
  room,
  role,
  status,
  latencyMs,
  errorMessage,
  defaultArena,
  onEditPlayerName,
  onCreateRoom,
  onJoinRoom,
  onSelectFighter,
  onToggleReady,
  onStartMatch,
  onLeaveRoom,
  onLocal2P,
  onBack,
}: MultiplayerScreenProps) {
  const [joinCode, setJoinCode] = useState('');
  const [manualHost, setManualHost] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopy = (text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  if (mode === 'lobby' && room && role) {
    const isHost = role === 'host';
    const selfReady = isHost ? room.host.ready : Boolean(room.guest?.ready);
    const canStart = isHost && Boolean(room.guest) && room.host.ready && Boolean(room.guest?.ready);
    const hostSpec = FIGHTERS[room.host.fighterId];
    const guestSpec = room.guest ? FIGHTERS[room.guest.fighterId] : null;

    return (
      <div className="fixed inset-0 z-10 flex flex-col justify-between p-5 bg-[#090b10]/88">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              audioManager.playMenuSelect();
              onLeaveRoom();
            }}
            className="flex items-center gap-2 px-3 py-1.5 rounded border border-white/15 bg-black/60 hover:border-white/35 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Leave Room
          </button>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-black/65 border border-amber-400/40 rounded px-3 py-1">
              <span className="text-[11px] text-slate-400 uppercase tracking-wide">Room Code</span>
              <span className="font-mono text-base font-bold text-amber-400 tracking-widest tabular-nums">
                {room.code}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(room.code)}
                className="text-slate-300 hover:text-white cursor-pointer"
                aria-label="Copy room code"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="text-xs font-mono text-slate-300 tabular-nums flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-sky-400" />
              {latencyMs !== null ? `${latencyMs} ms` : status}
            </div>
          </div>
        </div>

        {/* Two player lobby slots */}
        <div className="grid grid-cols-2 gap-6 my-4 flex-1 min-h-0">
          {/* Player 1 — Host */}
          <div className="bg-[#111520] border border-rose-500/40 rounded-md p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="font-display text-xs tracking-widest text-rose-400 font-bold uppercase">
                    Player 1 — Host {isHost ? '(You)' : ''}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-display text-xl font-bold text-amber-300 uppercase truncate max-w-[190px]">
                      {room.host.playerName || 'PLAYER 1'}
                    </span>
                    {isHost && (
                      <button
                        type="button"
                        onClick={onEditPlayerName}
                        title="Edit Player Name"
                        aria-label="Edit Player Name"
                        className="p-1 rounded border border-white/15 bg-white/10 text-amber-300 hover:border-amber-400 cursor-pointer"
                      >
                        <PencilIcon size={11} />
                      </button>
                    )}
                  </div>
                  <div className="text-xs font-mono text-white/85 uppercase tracking-wider">
                    Fighter: {hostSpec.name}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded text-[11px] font-display font-bold uppercase tracking-wider ${
                    room.host.ready
                      ? 'bg-emerald-600/90 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {room.host.ready ? 'Ready' : 'Picking'}
                </span>
              </div>
              <div className="text-xs text-slate-400 mb-4">
                {hostSpec.style} · ATK {hostSpec.attackRating} · SPD {hostSpec.speedRating} · DEF {hostSpec.defenseRating}
              </div>

              {isHost && (
                <>
                  <div className="text-[11px] text-slate-400 uppercase tracking-wider mb-1.5">Select Fighter</div>
                  <div className="grid grid-cols-4 gap-1.5 mb-3">
                    {FIGHTER_LIST.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          audioManager.playMenuSelect();
                          onSelectFighter(f.id, room.arenaId);
                        }}
                        className={`py-2 rounded-xs border text-xs font-display font-bold cursor-pointer ${
                          room.host.fighterId === f.id
                            ? 'border-rose-400 bg-rose-600 text-white'
                            : 'border-white/15 bg-black/40 text-slate-300 hover:border-white/35'
                        }`}
                      >
                        {f.name}
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-400 uppercase tracking-wider mb-1.5">Arena</div>
                  <div className="flex gap-2">
                    {ARENA_LIST.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          audioManager.playMenuSelect();
                          onSelectFighter(room.host.fighterId, a.id);
                        }}
                        className={`flex-1 py-1.5 rounded-xs border text-xs font-display font-bold cursor-pointer ${
                          room.arenaId === a.id
                            ? 'border-amber-400 bg-amber-500 text-black'
                            : 'border-white/15 bg-black/40 text-slate-300'
                        }`}
                      >
                        {a.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-400 flex items-center justify-between font-mono">
              <span>Host LAN IP: {room.lanIp}</span>
              <span>Status: {room.guest ? '2/2 Connected' : 'Waiting for P2'}</span>
            </div>
          </div>

          {/* Player 2 — Guest */}
          <div className="bg-[#111520] border border-sky-500/40 rounded-md p-4 flex flex-col justify-between">
            {room.guest && guestSpec ? (
              <>
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="font-display text-xs tracking-widest text-sky-400 font-bold uppercase">
                        Player 2 — Guest {!isHost ? '(You)' : ''}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-display text-xl font-bold text-sky-200 uppercase truncate max-w-[190px]">
                          {room.guest.playerName || 'PLAYER 2'}
                        </span>
                        {!isHost && (
                          <button
                            type="button"
                            onClick={onEditPlayerName}
                            title="Edit Player Name"
                            aria-label="Edit Player Name"
                            className="p-1 rounded border border-white/15 bg-white/10 text-sky-300 hover:border-sky-400 cursor-pointer"
                          >
                            <PencilIcon size={11} />
                          </button>
                        )}
                      </div>
                      <div className="text-xs font-mono text-white/85 uppercase tracking-wider">
                        Fighter: {guestSpec.name}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded text-[11px] font-display font-bold uppercase tracking-wider ${
                        room.guest.ready
                          ? 'bg-emerald-600/90 text-white'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {room.guest.ready ? 'Ready' : 'Picking'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mb-4">
                    {guestSpec.style} · ATK {guestSpec.attackRating} · SPD {guestSpec.speedRating} · DEF {guestSpec.defenseRating}
                  </div>

                  {!isHost && (
                    <>
                      <div className="text-[11px] text-slate-400 uppercase tracking-wider mb-1.5">Select Fighter</div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {FIGHTER_LIST.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              audioManager.playMenuSelect();
                              onSelectFighter(f.id);
                            }}
                            className={`py-2 rounded-xs border text-xs font-display font-bold cursor-pointer ${
                              room.guest?.fighterId === f.id
                                ? 'border-sky-400 bg-sky-600 text-white'
                                : 'border-white/15 bg-black/40 text-slate-300 hover:border-white/35'
                            }`}
                          >
                            {f.name}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-400 font-mono">
                  Arena locked to: {room.arenaId === 'night_city' ? 'Night City' : 'Martial Arts Temple'}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                <Radio className="w-8 h-8 text-sky-400" />
                <div className="font-display text-lg font-bold text-white tracking-wider">
                  Waiting for Player 2
                </div>
                <p className="text-xs text-slate-400 max-w-xs">
                  Share room code <span className="font-mono text-amber-400 font-bold">{room.code}</span> with another player opening this app to join your lobby.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer action bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <StudioCredit className="opacity-75" />
            {errorMessage && <span className="text-xs text-rose-400 font-medium truncate">{errorMessage}</span>}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                audioManager.playMenuSelect();
                onToggleReady(!selfReady);
              }}
              className={`px-6 py-2.5 rounded-xs font-display text-sm font-bold tracking-wider uppercase border cursor-pointer ${
                selfReady
                  ? 'border-emerald-400 bg-emerald-700 text-white'
                  : 'border-white/25 bg-slate-800 text-slate-100 hover:border-amber-400'
              }`}
            >
              {selfReady ? 'Ready ✓' : 'Mark Ready'}
            </button>

            {isHost && (
              <button
                type="button"
                disabled={!canStart}
                onClick={() => {
                  audioManager.playMenuSelect();
                  onStartMatch();
                }}
                className={`px-7 py-2.5 rounded-xs font-display text-sm font-bold tracking-wider uppercase cursor-pointer ${
                  canStart
                    ? 'metal-btn metal-btn-primary text-white'
                    : 'bg-slate-900 border border-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                Start Match
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between p-5 md:p-7 bg-[#090b10]/92">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            audioManager.playMenuSelect();
            onBack();
          }}
          className="flex items-center gap-2 px-3 py-1.5 rounded border border-white/15 bg-black/60 hover:border-white/35 text-xs font-medium text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Menu
        </button>
        <h2 className="font-display text-xl md:text-2xl font-bold italic tracking-wider text-white uppercase">
          Multiplayer Lobby
        </h2>
        <div className="flex items-center gap-2 text-xs font-mono text-amber-300">
          <span className="uppercase tracking-wider truncate max-w-[140px]">{playerName}</span>
          <button
            type="button"
            onClick={onEditPlayerName}
            title="Edit Player Name"
            aria-label="Edit Player Name"
            className="p-1 rounded border border-white/15 bg-black/50 text-amber-300 hover:border-amber-400 cursor-pointer"
          >
            <PencilIcon size={11} />
          </button>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">
            {defaultArena === 'night_city' ? 'Night City' : 'Temple'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-5 my-5 flex-1 min-h-0">
        {/* CREATE ROOM */}
        <div className="bg-[#111520] border border-white/12 rounded-md p-5 flex flex-col justify-between">
          <div>
            <Users className="w-7 h-7 text-rose-400 mb-3" />
            <h3 className="font-display text-xl font-bold text-white tracking-wider uppercase">
              Create Room
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Host a 2-player match with a unique 6-digit room code. You stay authoritative over combat hit detection and health sync.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioManager.playMenuSelect();
              onCreateRoom();
            }}
            className="metal-btn metal-btn-primary w-full py-2.5 rounded-xs font-display text-sm font-bold tracking-wider text-white uppercase cursor-pointer"
          >
            Create Room
          </button>
        </div>

        {/* JOIN ROOM */}
        <div className="bg-[#111520] border border-white/12 rounded-md p-5 flex flex-col justify-between">
          <div>
            <Wifi className="w-7 h-7 text-sky-400 mb-3" />
            <h3 className="font-display text-xl font-bold text-white tracking-wider uppercase">
              Join Room
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 mb-3">
              Enter the host&apos;s 6-digit code to connect and choose your fighter.
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit room code"
              className="w-full px-3 py-2 rounded-xs bg-black/60 border border-white/20 text-center font-mono text-lg tracking-widest text-amber-400 focus:outline-none focus:border-sky-400 mb-2"
            />
            <input
              type="text"
              value={manualHost}
              onChange={(e) => setManualHost(e.target.value)}
              placeholder="Optional host IP (Android LAN fallback)"
              className="w-full px-3 py-1.5 rounded-xs bg-black/40 border border-white/10 text-[11px] font-mono text-slate-300 focus:outline-none focus:border-sky-400/60"
            />
          </div>
          <button
            type="button"
            disabled={joinCode.length !== 6}
            onClick={() => {
              audioManager.playMenuSelect();
              onJoinRoom(joinCode);
            }}
            className={`w-full py-2.5 rounded-xs font-display text-sm font-bold tracking-wider uppercase cursor-pointer ${
              joinCode.length === 6
                ? 'metal-btn text-white border-sky-400/70'
                : 'bg-slate-900 border border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            Join Room
          </button>
        </div>

        {/* LOCAL 2P SAME DEVICE */}
        <div className="bg-[#111520] border border-white/12 rounded-md p-5 flex flex-col justify-between">
          <div>
            <Gamepad2 className="w-7 h-7 text-amber-400 mb-3" />
            <h3 className="font-display text-xl font-bold text-white tracking-wider uppercase">
              Local 2-Player
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Play offline instantly on one keyboard without networking.
            </p>
            <div className="mt-3 text-[11px] font-mono text-slate-300 space-y-1 bg-black/40 p-2.5 rounded border border-white/10">
              <div>P1: A/D Move · W Jump · S Block · J/K/U/I/L</div>
              <div>P2: ◀/▶ Move · ▲ Jump · ▼ Block · 1/2/3/4/5</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              audioManager.playMenuSelect();
              onLocal2P();
            }}
            className="metal-btn w-full py-2.5 rounded-xs font-display text-sm font-bold tracking-wider text-amber-300 uppercase cursor-pointer"
          >
            Play Local 2P
          </button>
        </div>
      </div>

      <div className="text-xs text-slate-400 flex items-center justify-between gap-4">
        <span className="truncate">
          {errorMessage ? (
            <span className="text-rose-400 font-medium">{errorMessage}</span>
          ) : (
            'In web preview, rooms sync via real-time WebSockets on port 3000.'
          )}
        </span>
        <StudioCredit className="opacity-75 shrink-0" />
      </div>
    </div>
  );
}
