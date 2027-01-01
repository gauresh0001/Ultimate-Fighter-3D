export type FighterId = 'blaze' | 'shadow' | 'titan' | 'nova';
export type ArenaId = 'night_city' | 'temple';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type GraphicsQuality = 'low' | 'medium' | 'high';

export type ScreenMode =
  | 'menu'
  | 'select'
  | 'practice'
  | 'cpu'
  | 'multiplayer'
  | 'lobby'
  | 'online_match'
  | 'local2p'
  | 'settings'
  | 'android_source';

export type AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'back'
  | 'punch'
  | 'heavy_punch'
  | 'kick'
  | 'heavy_kick'
  | 'special'
  | 'block'
  | 'jump'
  | 'jump_attack'
  | 'hit'
  | 'knockback'
  | 'ko'
  | 'victory';

export type AttackType = 'punch' | 'heavy_punch' | 'kick' | 'heavy_kick' | 'special' | 'jump_attack';

export type SpecialPhase = 'none' | 'prep' | 'charge' | 'burst' | 'attack' | 'recovery';

export type AuraIntensityState = 'off' | 'idle' | 'move' | 'run' | 'attack' | 'heavy' | 'special';

export type EnergyStateLabel = 'LOW ENERGY' | 'CHARGING' | 'HIGH ENERGY' | 'ALMOST READY' | 'READY';

export function getEnergyStateLabel(energy: number): EnergyStateLabel {
  const e = Math.round(energy);
  if (e >= 100) return 'READY';
  if (e >= 76) return 'ALMOST READY';
  if (e >= 51) return 'HIGH ENERGY';
  if (e >= 26) return 'CHARGING';
  return 'LOW ENERGY';
}

export interface FighterUltimateSpec {
  name: string;
  auraLabel: string;
  auraPrimary: string;
  auraSecondary: string;
  particleColor: string;
  prepDuration: number;
  chargeDuration: number;
  burstDuration: number;
  attackDuration: number;
  recoveryDuration: number;
  hitCount: number;
  totalDamage: number;
  knockback: number;
  range: number;
}

export const FIGHTER_ULTIMATES: Record<FighterId, FighterUltimateSpec> = {
  blaze: {
    name: 'INFERNO STRIKE',
    auraLabel: 'Fire Aura',
    auraPrimary: '#ef4444',
    auraSecondary: '#f97316',
    particleColor: '#fb923c',
    prepDuration: 0.24,
    chargeDuration: 0.28,
    burstDuration: 0.2,
    attackDuration: 0.56,
    recoveryDuration: 0.34,
    hitCount: 1,
    totalDamage: 28,
    knockback: 9.5,
    range: 3.8,
  },
  shadow: {
    name: 'SHADOW DASH',
    auraLabel: 'Dark Purple Aura',
    auraPrimary: '#7c3aed',
    auraSecondary: '#c084fc',
    particleColor: '#d8b4fe',
    prepDuration: 0.22,
    chargeDuration: 0.26,
    burstDuration: 0.18,
    attackDuration: 0.68,
    recoveryDuration: 0.3,
    hitCount: 3,
    totalDamage: 27,
    knockback: 8.6,
    range: 4.5,
  },
  titan: {
    name: 'EARTHQUAKE SMASH',
    auraLabel: 'Golden Earth Aura',
    auraPrimary: '#d97706',
    auraSecondary: '#fbbf24',
    particleColor: '#fde047',
    prepDuration: 0.28,
    chargeDuration: 0.32,
    burstDuration: 0.22,
    attackDuration: 0.6,
    recoveryDuration: 0.38,
    hitCount: 1,
    totalDamage: 32,
    knockback: 10.8,
    range: 4.4,
  },
  nova: {
    name: 'LIGHTNING KICK',
    auraLabel: 'Blue Lightning Aura',
    auraPrimary: '#0284c7',
    auraSecondary: '#38bdf8',
    particleColor: '#7dd3fc',
    prepDuration: 0.22,
    chargeDuration: 0.26,
    burstDuration: 0.18,
    attackDuration: 0.64,
    recoveryDuration: 0.32,
    hitCount: 2,
    totalDamage: 28,
    knockback: 9.2,
    range: 4.0,
  },
};

export interface FighterSpec {
  id: FighterId;
  name: string;
  title: string;
  style: string;
  description: string;
  attackRating: number; // 0-100
  speedRating: number;  // 0-100
  defenseRating: number; // 0-100
  moveSpeed: number;    // units/sec
  jumpVelocity: number;
  damageMultiplier: number;
  defenseReduction: number; // e.g. 0.0 - 0.18 passive mitigation
  scale: { width: number; height: number; bulk: number };
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    skin: string;
    hair: string;
    metal: string;
    glow: string;
  };
}

export const FIGHTERS: Record<FighterId, FighterSpec> = {
  blaze: {
    id: 'blaze',
    name: 'BLAZE',
    title: 'Balanced Martial Artist',
    style: 'Dragon Karate',
    description: 'Disciplined striker with crisp jabs, lunging straights, and Inferno Strike.',
    attackRating: 78,
    speedRating: 76,
    defenseRating: 74,
    moveSpeed: 5.1,
    jumpVelocity: 9.6,
    damageMultiplier: 1.0,
    defenseReduction: 0.05,
    scale: { width: 1.0, height: 1.0, bulk: 1.0 },
    palette: {
      primary: '#b91c1c',
      secondary: '#181a20',
      accent: '#f59e0b',
      skin: '#d9a47f',
      hair: '#141210',
      metal: '#64748b',
      glow: '#f97316',
    },
  },
  shadow: {
    id: 'shadow',
    name: 'SHADOW',
    title: 'Stealth Shinobi',
    style: 'Night Fang Ninjutsu',
    description: 'Blistering speed, rapid strike chains, and the Shadow Dash multi-hit ultimate.',
    attackRating: 72,
    speedRating: 95,
    defenseRating: 60,
    moveSpeed: 6.2,
    jumpVelocity: 10.6,
    damageMultiplier: 0.94,
    defenseReduction: 0.0,
    scale: { width: 0.94, height: 0.98, bulk: 0.88 },
    palette: {
      primary: '#1e1b2e',
      secondary: '#5b21b6',
      accent: '#a855f7',
      skin: '#c8a596',
      hair: '#0f1018',
      metal: '#475569',
      glow: '#c084fc',
    },
  },
  titan: {
    id: 'titan',
    name: 'TITAN',
    title: 'Heavyweight Brawler',
    style: 'Iron Forged Boxing',
    description: 'Armored powerhouse built for crushing blows and Earthquake Smash shockwaves.',
    attackRating: 96,
    speedRating: 52,
    defenseRating: 92,
    moveSpeed: 4.1,
    jumpVelocity: 8.6,
    damageMultiplier: 1.2,
    defenseReduction: 0.14,
    scale: { width: 1.24, height: 1.08, bulk: 1.32 },
    palette: {
      primary: '#334155',
      secondary: '#11151d',
      accent: '#d97706',
      skin: '#a97452',
      hair: '#241c17',
      metal: '#94a3b8',
      glow: '#fbbf24',
    },
  },
  nova: {
    id: 'nova',
    name: 'NOVA',
    title: 'Aerial Kickboxer',
    style: 'Tempest Taekwondo',
    description: 'Long-reach spinning kicks and the airborne Lightning Kick ultimate.',
    attackRating: 80,
    speedRating: 88,
    defenseRating: 70,
    moveSpeed: 5.7,
    jumpVelocity: 10.4,
    damageMultiplier: 1.02,
    defenseReduction: 0.04,
    scale: { width: 0.9, height: 0.97, bulk: 0.84 },
    palette: {
      primary: '#0369a1',
      secondary: '#e2e8f0',
      accent: '#38bdf8',
      skin: '#e0b494',
      hair: '#1f2937',
      metal: '#cbd5e1',
      glow: '#38bdf8',
    },
  },
};

export const FIGHTER_LIST: FighterSpec[] = [
  FIGHTERS.blaze,
  FIGHTERS.shadow,
  FIGHTERS.titan,
  FIGHTERS.nova,
];

export interface ArenaSpec {
  id: ArenaId;
  name: string;
  subtitle: string;
  accent: string;
}

export const ARENAS: Record<ArenaId, ArenaSpec> = {
  night_city: {
    id: 'night_city',
    name: 'NIGHT CITY',
    subtitle: 'Helipad Skyline Rooftop',
    accent: '#38bdf8',
  },
  temple: {
    id: 'temple',
    name: 'MARTIAL ARTS TEMPLE',
    subtitle: 'Dusk Stone Courtyard',
    accent: '#f59e0b',
  },
};

export const ARENA_LIST: ArenaSpec[] = [ARENAS.night_city, ARENAS.temple];

export interface AttackFrameData {
  baseDamage: number;
  startup: number;   // seconds before hitbox turns active
  active: number;    // seconds hitbox stays active
  recovery: number;  // seconds after active before neutral
  range: number;     // reach along X axis
  knockback: number;
  hitstun: number;
  energyGain: number;
  energyCost: number;
}

export const ATTACK_DATA: Record<AttackType, AttackFrameData> = {
  punch: {
    baseDamage: 5,
    startup: 0.07,
    active: 0.09,
    recovery: 0.14,
    range: 1.85,
    knockback: 2.0,
    hitstun: 0.24,
    energyGain: 14,
    energyCost: 0,
  },
  heavy_punch: {
    baseDamage: 10,
    startup: 0.14,
    active: 0.12,
    recovery: 0.24,
    range: 2.1,
    knockback: 4.8,
    hitstun: 0.38,
    energyGain: 22,
    energyCost: 0,
  },
  kick: {
    baseDamage: 8,
    startup: 0.11,
    active: 0.11,
    recovery: 0.2,
    range: 2.3,
    knockback: 3.4,
    hitstun: 0.3,
    energyGain: 18,
    energyCost: 0,
  },
  heavy_kick: {
    baseDamage: 12,
    startup: 0.18,
    active: 0.13,
    recovery: 0.3,
    range: 2.5,
    knockback: 6.2,
    hitstun: 0.45,
    energyGain: 26,
    energyCost: 0,
  },
  special: {
    baseDamage: 28,
    startup: 0.72, // superseded dynamically by FIGHTER_ULTIMATES phases
    active: 0.56,
    recovery: 0.32,
    range: 4.0,
    knockback: 9.2,
    hitstun: 0.62,
    energyGain: 0,
    energyCost: 100,
  },
  jump_attack: {
    baseDamage: 9,
    startup: 0.06,
    active: 0.26,
    recovery: 0.16,
    range: 2.2,
    knockback: 4.2,
    hitstun: 0.34,
    energyGain: 18,
    energyCost: 0,
  },
};

export const ARENA_HALF_WIDTH = 7.4;
export const MAX_HEALTH = 100;
export const MAX_ENERGY = 100;
export const BLOCK_DAMAGE_FACTOR = 0.3; // 70% damage reduction while blocking

export interface FighterRuntimeInput {
  moveX: number; // -1 to 1
  jump: boolean;
  block: boolean;
  punch: boolean;
  heavyPunch: boolean;
  kick: boolean;
  heavyKick: boolean;
  special: boolean;
}

export const EMPTY_INPUT: FighterRuntimeInput = {
  moveX: 0,
  jump: false,
  block: false,
  punch: false,
  heavyPunch: false,
  kick: false,
  heavyKick: false,
  special: false,
};

export interface FighterState {
  id: FighterId;
  playerName: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  health: number;
  displayHealth: number; // trailing bar for hit damage feedback
  energy: number;
  energyReady: boolean;
  state: AnimState;
  stateTime: number;
  activeAttack: AttackType | null;
  attackVariant: number; // cycles jab/straight/uppercut & front/side/roundhouse
  attackHitApplied: boolean;
  specialHitsApplied: number;
  specialPhase: SpecialPhase;
  specialTimer: number;
  specialDuration: number;
  auraIntensity: AuraIntensityState;
  auraLevel: number; // smoothed 0..2 intensity multiplier for rendering
  attackCooldown: number;
  hitstun: number;
  comboCount: number;
  comboTimer: number;
  lastDamageDealt: number;
  damageFlash: number;
  roundsWon: number;
}

export type MatchPhase = 'countdown' | 'fighting' | 'round_over' | 'match_over' | 'paused';

export interface CombatEvent {
  type:
    | 'hit'
    | 'block'
    | 'ko'
    | 'jump'
    | 'land'
    | 'special'
    | 'special_charge'
    | 'special_burst'
    | 'special_ultimate'
    | 'energy_ready'
    | 'countdown'
    | 'fight'
    | 'victory';
  x: number;
  y: number;
  damage?: number;
  blocked?: boolean;
  attacker?: 1 | 2;
  fighterId?: FighterId;
  attackType?: AttackType;
  combo?: number;
  countdownVal?: number;
}

export interface PracticeOptions {
  stationaryDummy: boolean;
  unlimitedPlayerHealth: boolean;
  unlimitedDummyHealth: boolean;
}

export type TierOption = 'off' | 'low' | 'medium' | 'high';
export type TextureQuality = 'low' | 'medium' | 'high';
export type RenderScale = 0.65 | 0.85 | 1.0;

export interface GameSettings {
  musicVolume: number; // 0-1
  sfxVolume: number;   // 0-1
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  shadowQuality: TierOption;
  aoQuality: TierOption;
  bloomQuality: TierOption;
  hdrEnvironment: boolean;
  textureQuality: TextureQuality;
  renderScale: RenderScale;
  effectsQuality: GraphicsQuality;
  showTouchControls: 'auto' | 'always' | 'off';
  roundTimeSeconds: number;
  roundsToWin: number;
}

export const GRAPHICS_PRESETS: Record<
  GraphicsQuality,
  Pick<
    GameSettings,
    'shadowQuality' | 'aoQuality' | 'bloomQuality' | 'hdrEnvironment' | 'textureQuality' | 'renderScale' | 'effectsQuality'
  >
> = {
  low: {
    shadowQuality: 'off',
    aoQuality: 'off',
    bloomQuality: 'off',
    hdrEnvironment: false,
    textureQuality: 'low',
    renderScale: 0.65,
    effectsQuality: 'low',
  },
  medium: {
    shadowQuality: 'medium',
    aoQuality: 'low',
    bloomQuality: 'medium',
    hdrEnvironment: true,
    textureQuality: 'medium',
    renderScale: 0.85,
    effectsQuality: 'medium',
  },
  high: {
    shadowQuality: 'high',
    aoQuality: 'high',
    bloomQuality: 'high',
    hdrEnvironment: true,
    textureQuality: 'high',
    renderScale: 1.0,
    effectsQuality: 'high',
  },
};

export interface MatchSnapshot {
  p1: FighterState;
  p2: FighterState;
  round: number;
  timer: number;
  phase: MatchPhase;
  countdownValue: number;
  winner: 1 | 2 | 'draw' | null;
  statusBanner: string;
  arenaId: ArenaId;
  mode: 'practice' | 'cpu' | 'online' | 'local2p';
  lastHitText: string;
  practiceDamageTotal: number;
  burstFlashColor: string | null;
  activeUltimateBanner: { fighterId: FighterId; title: string; playerName: string } | null;
}

export interface NetworkRoomState {
  code: string;
  arenaId: ArenaId;
  status: 'waiting' | 'lobby' | 'countdown' | 'playing' | 'paused' | 'ended';
  host: { fighterId: FighterId; playerName: string; ready: boolean; connected: boolean };
  guest: { fighterId: FighterId; playerName: string; ready: boolean; connected: boolean } | null;
  lanIp: string;
}
