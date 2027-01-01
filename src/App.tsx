import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { audioManager } from './audio/AudioManager';
import { AndroidSourceScreen } from './components/AndroidSourceScreen';
import { CharacterSelectScreen } from './components/CharacterSelectScreen';
import { CombatHud } from './components/CombatHud';
import { MainMenuScreen } from './components/MainMenuScreen';
import { MultiplayerScreen } from './components/MultiplayerScreen';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { SettingsScreen } from './components/SettingsScreen';
import { StartupSequence } from './components/StartupSequence';
import { StudioCredit } from './components/StudioCredit';
import { TouchControls } from './controls/TouchControls';
import { CombatEngine } from './game/CombatEngine';
import {
  ArenaId,
  DifficultyLevel,
  EMPTY_INPUT,
  FighterId,
  FighterRuntimeInput,
  GameSettings,
  MatchSnapshot,
  NetworkRoomState,
  PracticeOptions,
  ScreenMode,
} from './game/types';
import { GameViewport } from './graphics/GameViewport';
import { multiplayerClient } from './network/MultiplayerClient';
import {
  loadProfile,
  loadSettings,
  saveProfile,
  saveSettings,
} from './storage/SettingsRepository';

const INITIAL_PRACTICE: PracticeOptions = {
  stationaryDummy: true,
  unlimitedPlayerHealth: true,
  unlimitedDummyHealth: true,
};

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [profile, setProfile] = useState(() => loadProfile());
  const [screen, setScreen] = useState<ScreenMode>('menu');
  const [selectTarget, setSelectTarget] = useState<'cpu' | 'practice' | 'local2p' | 'browse'>('browse');
  const [practiceOptions, setPracticeOptions] = useState<PracticeOptions>(INITIAL_PRACTICE);
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [isPortrait, setIsPortrait] = useState(false);
  const [tripoRevision, setTripoRevision] = useState(0);
  const [showStartup, setShowStartup] = useState(true);
  const [isExited, setIsExited] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Multiplayer room state
  const [netStatus, setNetStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [room, setRoom] = useState<NetworkRoomState | null>(null);
  const [role, setRole] = useState<'host' | 'guest' | null>(null);
  const [netError, setNetError] = useState<string | null>(null);
  const [disconnectMessage, setDisconnectMessage] = useState<string | null>(null);

  const engineRef = useRef<CombatEngine | null>(null);
  const p1InputRef = useRef<FighterRuntimeInput>({ ...EMPTY_INPUT });
  const p2InputRef = useRef<FighterRuntimeInput>({ ...EMPTY_INPUT });

  // Detect touch capability for auto touch controls
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  // Keep permanent landscape prompt if opened on tall portrait viewport
  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 680);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  // Sync audio manager with settings and screen mode
  useEffect(() => {
    audioManager.configure(settings.musicVolume, settings.sfxVolume, settings.muted);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (showStartup || isExited) {
      audioManager.setMusicMode('none');
      return;
    }
    const inCombat =
      screen === 'practice' ||
      screen === 'cpu' ||
      screen === 'online_match' ||
      screen === 'local2p';
    audioManager.setMusicMode(inCombat ? 'battle' : 'menu');
  }, [screen, showStartup, isExited]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  // Wire WebSocket multiplayer events
  useEffect(() => {
    multiplayerClient.setEvents({
      onStatus: (st) => setNetStatus(st),
      onLatency: (ms) => setLatencyMs(ms),
      onRoomUpdate: (nextRole, nextRoom) => {
        setRole(nextRole);
        setRoom(nextRoom);
        setNetError(null);
      },
      onMatchStart: ({ hostFighter, guestFighter, hostName, guestName, arenaId }) => {
        setDisconnectMessage(null);
        setProfile((prev) => ({
          ...prev,
          p1Fighter: hostFighter,
          p2Fighter: guestFighter,
          arenaId,
        }));
        const engine = new CombatEngine({
          mode: 'online',
          p1Fighter: hostFighter,
          p2Fighter: guestFighter,
          p1Name: hostName,
          p2Name: guestName,
          arenaId,
          difficulty: profile.difficulty,
          roundTimeSeconds: settings.roundTimeSeconds,
          roundsToWin: settings.roundsToWin,
          practiceOptions: INITIAL_PRACTICE,
        });
        engineRef.current = engine;
        setSnapshot(engine.getSnapshot());
        setScreen('online_match');
      },
      onGuestInput: (input) => {
        if (multiplayerClient.role === 'host') {
          p2InputRef.current = { ...input };
        }
      },
      onHostState: (remoteSnap) => {
        if (multiplayerClient.role === 'guest' && engineRef.current) {
          engineRef.current.applyRemoteSnapshot(remoteSnap);
          setSnapshot(remoteSnap);
        }
      },
      onPeerDisconnected: (msg) => {
        if (engineRef.current) {
          engineRef.current.phase = 'paused';
        }
        setDisconnectMessage(msg);
      },
      onError: (msg) => setNetError(msg),
    });

    return () => {
      multiplayerClient.disconnect();
    };
  }, [profile.difficulty, settings.roundTimeSeconds, settings.roundsToWin]);

  // Keyboard bindings for P1 (WASD + J/K/U/I/L) and Local P2 (Arrows + 1/2/3/4/5)
  useEffect(() => {
    const isCombatScreen =
      screen === 'practice' ||
      screen === 'cpu' ||
      screen === 'online_match' ||
      screen === 'local2p';
    if (!isCombatScreen) {
      p1InputRef.current = { ...EMPTY_INPUT };
      p2InputRef.current = { ...EMPTY_INPUT };
      return;
    }

    const keys = new Set<string>();
    const syncKeys = () => {
      const targetLocal =
        screen === 'online_match' && role === 'guest' ? p2InputRef.current : p1InputRef.current;

      const left = keys.has('KeyA') || (screen !== 'local2p' && keys.has('ArrowLeft'));
      const right = keys.has('KeyD') || (screen !== 'local2p' && keys.has('ArrowRight'));
      targetLocal.moveX = (right ? 1 : 0) - (left ? 1 : 0);
      targetLocal.jump = keys.has('KeyW') || keys.has('Space') || (screen !== 'local2p' && keys.has('ArrowUp'));
      targetLocal.block = keys.has('KeyS') || (screen !== 'local2p' && keys.has('ArrowDown'));
      targetLocal.punch = keys.has('KeyJ');
      targetLocal.heavyPunch = keys.has('KeyK');
      targetLocal.kick = keys.has('KeyU');
      targetLocal.heavyKick = keys.has('KeyI');
      targetLocal.special = keys.has('KeyL');

      if (screen === 'local2p') {
        const p2Left = keys.has('ArrowLeft');
        const p2Right = keys.has('ArrowRight');
        p2InputRef.current.moveX = (p2Right ? 1 : 0) - (p2Left ? 1 : 0);
        p2InputRef.current.jump = keys.has('ArrowUp');
        p2InputRef.current.block = keys.has('ArrowDown');
        p2InputRef.current.punch = keys.has('Digit1') || keys.has('Numpad1');
        p2InputRef.current.heavyPunch = keys.has('Digit2') || keys.has('Numpad2');
        p2InputRef.current.kick = keys.has('Digit3') || keys.has('Numpad3');
        p2InputRef.current.heavyKick = keys.has('Digit4') || keys.has('Numpad4');
        p2InputRef.current.special = keys.has('Digit5') || keys.has('Numpad5');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'Escape' && engineRef.current) {
        engineRef.current.phase =
          engineRef.current.phase === 'paused' ? 'fighting' : 'paused';
        setSnapshot(engineRef.current.getSnapshot());
        return;
      }
      audioManager.unlock();
      if (e.code === 'KeyL' && engineRef.current) {
        engineRef.current.queueSpecial(screen === 'online_match' && role === 'guest' ? 2 : 1);
      }
      if ((e.code === 'Digit5' || e.code === 'Numpad5') && screen === 'local2p' && engineRef.current) {
        engineRef.current.queueSpecial(2);
      }
      keys.add(e.code);
      syncKeys();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      syncKeys();
    };

    const onBlur = () => {
      keys.clear();
      syncKeys();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen, role]);

  const startLocalMatch = useCallback(
    (mode: 'practice' | 'cpu' | 'local2p') => {
      setDisconnectMessage(null);
      const engine = new CombatEngine({
        mode,
        p1Fighter: profile.p1Fighter,
        p2Fighter: profile.p2Fighter,
        p1Name: profile.playerName,
        p2Name: mode === 'cpu' ? 'CPU' : mode === 'practice' ? 'DUMMY' : 'PLAYER 2',
        arenaId: profile.arenaId,
        difficulty: profile.difficulty,
        roundTimeSeconds: settings.roundTimeSeconds,
        roundsToWin: settings.roundsToWin,
        practiceOptions,
      });
      engineRef.current = engine;
      setSnapshot(engine.getSnapshot());
      setScreen(mode);
    },
    [profile, settings.roundTimeSeconds, settings.roundsToWin, practiceOptions],
  );

  const handleSavePlayerName = (newName: string) => {
    setProfile((prev) => ({ ...prev, playerName: newName }));
    setProfileModalOpen(false);
    setSaveToast(`Player name updated to ${newName}`);
    window.setTimeout(() => setSaveToast(null), 2600);

    if (engineRef.current) {
      if (screen === 'online_match' && role === 'guest') {
        engineRef.current.setPlayerNames(engineRef.current.p1.playerName, newName);
      } else {
        engineRef.current.setPlayerNames(newName, engineRef.current.p2.playerName);
      }
      setSnapshot(engineRef.current.getSnapshot());
    }
    multiplayerClient.updateName(newName);
  };

  const handleUpdatePractice = (patch: Partial<PracticeOptions>) => {
    setPracticeOptions((prev) => {
      const next = { ...prev, ...patch };
      if (engineRef.current) {
        engineRef.current.config.practiceOptions = next;
      }
      return next;
    });
  };

  const handleCreateRoom = async () => {
    setNetError(null);
    setDisconnectMessage(null);
    try {
      await multiplayerClient.createRoom(profile.p1Fighter, profile.arenaId, profile.playerName);
      setScreen('lobby');
    } catch {
      setNetError('Could not connect to multiplayer room server.');
    }
  };

  const handleJoinRoom = async (code: string) => {
    setNetError(null);
    setDisconnectMessage(null);
    try {
      await multiplayerClient.joinRoom(code, profile.p2Fighter, profile.playerName);
      setScreen('lobby');
    } catch {
      setNetError('Could not join room. Verify the 6-digit code.');
    }
  };

  const handleLeaveRoom = () => {
    multiplayerClient.leaveRoom();
    setRoom(null);
    setRole(null);
    setNetError(null);
    setDisconnectMessage(null);
    setScreen('multiplayer');
  };

  const handleReturnMenu = () => {
    if (screen === 'online_match' || screen === 'lobby') {
      multiplayerClient.leaveRoom();
      setRoom(null);
      setRole(null);
    }
    engineRef.current = null;
    setSnapshot(null);
    setDisconnectMessage(null);
    setScreen('menu');
  };

  const inCombat =
    screen === 'practice' ||
    screen === 'cpu' ||
    screen === 'online_match' ||
    screen === 'local2p';

  const viewportMode =
    screen === 'select'
      ? 'showcase_select'
      : inCombat
        ? 'combat'
        : 'showcase_menu';

  const showTouch =
    inCombat &&
    snapshot?.phase !== 'match_over' &&
    snapshot?.phase !== 'paused' &&
    (settings.showTouchControls === 'always' ||
      (settings.showTouchControls === 'auto' && isTouchDevice));

  const tryLockLandscape = () => {
    const orient = screenOrientationApi();
    if (orient?.lock) {
      void orient.lock('landscape').catch(() => {});
    }
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#090b10]"
      onPointerDown={() => {
        audioManager.unlock();
        tryLockLandscape();
      }}
    >
      {/* Persistent 3D WebGL Arena Viewport */}
      <GameViewport
        mode={viewportMode}
        arenaId={screen === 'lobby' && room ? room.arenaId : profile.arenaId}
        p1Fighter={profile.p1Fighter}
        p2Fighter={profile.p2Fighter}
        settings={settings}
        tripoRevision={tripoRevision}
        engineRef={engineRef}
        p1InputRef={p1InputRef}
        p2InputRef={p2InputRef}
        isOnlineHost={screen === 'online_match' && role === 'host'}
        isOnlineGuest={screen === 'online_match' && role === 'guest'}
        onSnapshot={(snap) => setSnapshot(snap)}
        onHostBroadcast={(snap) => multiplayerClient.sendHostState(snap)}
        onGuestSendInput={(input) => multiplayerClient.sendGuestInput(input)}
      />

      {/* Permanent Landscape Enforcement Prompt on narrow portrait phones */}
      {isPortrait && (
        <div className="fixed inset-0 z-[60] bg-[#090b10] flex flex-col items-center justify-center p-6 text-center gap-4">
          <RotateCw className="w-12 h-12 text-amber-400" />
          <h1 className="font-display text-2xl font-bold text-white uppercase tracking-wider">
            Rotate to Landscape
          </h1>
          <p className="text-sm text-slate-400 max-w-xs">
            Ultimate Fighter 3D is designed exclusively for landscape orientation. Please rotate your device sideways to play.
          </p>
        </div>
      )}

      {/* One-time Cinematic Startup Sequence (never replays on menu return) */}
      {showStartup && !isExited && (
        <StartupSequence onComplete={() => setShowStartup(false)} />
      )}

      {/* Clean Exit Screen (safe alternative to window.close in web/iframe) */}
      {isExited && (
        <div className="fixed inset-0 z-50 bg-[#050608] flex flex-col items-center justify-between p-8 text-center">
          <div aria-hidden="true" />
          <div className="flex flex-col items-center gap-4">
            <h1 className="font-display text-4xl sm:text-5xl font-bold italic tracking-wider text-white uppercase">
              ULTIMATE <span className="text-rose-500">FIGHTER 3D</span>
            </h1>
            <p className="text-sm text-slate-400">
              Game session closed. Relaunch anytime to return to the arena.
            </p>
            <button
              type="button"
              onClick={() => {
                audioManager.playMenuSelect();
                setIsExited(false);
                setScreen('menu');
              }}
              className="mt-2 metal-btn metal-btn-primary px-6 py-2.5 rounded-xs font-display text-sm font-bold tracking-wider text-white uppercase flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Relaunch Game
            </button>
          </div>
          <StudioCredit className="text-[11px] opacity-85" />
        </div>
      )}

      {screen === 'menu' && (
        <MainMenuScreen
          playerName={profile.playerName}
          selectedFighter={profile.p1Fighter}
          selectedArena={profile.arenaId}
          onEditPlayerName={() => setProfileModalOpen(true)}
          onPractice={() => {
            setSelectTarget('practice');
            setScreen('select');
          }}
          onVsCpu={() => {
            setSelectTarget('cpu');
            setScreen('select');
          }}
          onMultiplayer={() => {
            setNetError(null);
            setScreen('multiplayer');
          }}
          onCharacterSelect={() => {
            setSelectTarget('browse');
            setScreen('select');
          }}
          onSettings={() => setScreen('settings')}
          onAndroidSource={() => setScreen('android_source')}
          onExitGame={() => {
            audioManager.setMusicMode('none');
            setIsExited(true);
          }}
        />
      )}

      {screen === 'select' && (
        <CharacterSelectScreen
          p1Fighter={profile.p1Fighter}
          p2Fighter={profile.p2Fighter}
          arenaId={profile.arenaId}
          difficulty={profile.difficulty}
          launchTarget={selectTarget}
          onChangeP1={(id: FighterId) => setProfile((p) => ({ ...p, p1Fighter: id }))}
          onChangeP2={(id: FighterId) => setProfile((p) => ({ ...p, p2Fighter: id }))}
          onChangeArena={(id: ArenaId) => setProfile((p) => ({ ...p, arenaId: id }))}
          onChangeDifficulty={(d: DifficultyLevel) => setProfile((p) => ({ ...p, difficulty: d }))}
          onStartFight={(target) => startLocalMatch(target)}
          onBack={() => setScreen('menu')}
        />
      )}

      {(screen === 'multiplayer' || screen === 'lobby') && (
        <MultiplayerScreen
          mode={screen === 'lobby' ? 'lobby' : 'hub'}
          playerName={profile.playerName}
          room={room}
          role={role}
          status={netStatus}
          latencyMs={latencyMs}
          errorMessage={netError}
          defaultFighter={profile.p1Fighter}
          defaultArena={profile.arenaId}
          onEditPlayerName={() => setProfileModalOpen(true)}
          onCreateRoom={() => void handleCreateRoom()}
          onJoinRoom={(code) => void handleJoinRoom(code)}
          onSelectFighter={(id, arenaId) => multiplayerClient.selectFighter(id, arenaId)}
          onToggleReady={(ready) => multiplayerClient.setReady(ready)}
          onStartMatch={() => multiplayerClient.startMatch()}
          onLeaveRoom={handleLeaveRoom}
          onLocal2P={() => {
            setSelectTarget('local2p');
            setScreen('select');
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          settings={settings}
          onChange={setSettings}
          onTripoChanged={() => setTripoRevision((r) => r + 1)}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'android_source' && (
        <AndroidSourceScreen onBack={() => setScreen('menu')} />
      )}

      {inCombat && snapshot && (
        <>
          <CombatHud
            snapshot={snapshot}
            roundsToWin={settings.roundsToWin}
            practiceOptions={practiceOptions}
            latencyMs={latencyMs}
            disconnectMessage={disconnectMessage}
            onUpdatePractice={handleUpdatePractice}
            onResetPositions={() => engineRef.current?.resetPositions()}
            onRestartMatch={() => {
              if (screen === 'online_match') {
                multiplayerClient.requestRematch();
                setScreen('lobby');
              } else {
                engineRef.current?.restartMatch();
                if (engineRef.current) setSnapshot(engineRef.current.getSnapshot());
              }
            }}
            onTogglePause={() => {
              if (!engineRef.current) return;
              engineRef.current.phase =
                engineRef.current.phase === 'paused' ? 'fighting' : 'paused';
              setSnapshot(engineRef.current.getSnapshot());
            }}
            onReturnMenu={handleReturnMenu}
          />
          <TouchControls
            inputRef={screen === 'online_match' && role === 'guest' ? p2InputRef : p1InputRef}
            fighterId={
              screen === 'online_match' && role === 'guest'
                ? snapshot.p2.id
                : snapshot.p1.id
            }
            energy={
              screen === 'online_match' && role === 'guest'
                ? snapshot.p2.energy
                : snapshot.p1.energy
            }
            specialActive={
              screen === 'online_match' && role === 'guest'
                ? snapshot.p2.specialPhase !== 'none'
                : snapshot.p1.specialPhase !== 'none'
            }
            onTriggerSpecial={() => {
              engineRef.current?.queueSpecial(screen === 'online_match' && role === 'guest' ? 2 : 1);
            }}
            visible={showTouch}
          />
        </>
      )}

      {/* Player Profile Name Editor Modal */}
      <PlayerProfileModal
        open={profileModalOpen}
        currentName={profile.playerName}
        onSave={handleSavePlayerName}
        onClose={() => setProfileModalOpen(false)}
      />

      {/* Save Confirmation Toast */}
      {saveToast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[70] pointer-events-none rounded border border-emerald-400/60 bg-[#0b1f18]/95 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-emerald-300 shadow-2xl">
          {saveToast}
        </div>
      )}
    </div>
  );
}

function screenOrientationApi(): { lock?: (o: string) => Promise<void> } | null {
  return (window.screen?.orientation as unknown as { lock?: (o: string) => Promise<void> }) || null;
}
