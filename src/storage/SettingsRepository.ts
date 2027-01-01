import {
  ArenaId,
  DifficultyLevel,
  FighterId,
  GameSettings,
  GRAPHICS_PRESETS,
  GraphicsQuality,
} from '../game/types';

const SETTINGS_KEY = 'uf3d_settings_v1';
const PROFILE_KEY = 'uf3d_profile_v1';

export const MAX_PLAYER_NAME_LENGTH = 16;

export interface NameValidationResult {
  valid: boolean;
  sanitized: string;
  error?: string;
}

export function validatePlayerName(raw: string): NameValidationResult {
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  if (collapsed.length === 0) {
    return { valid: false, sanitized: '', error: 'Player name cannot be empty.' };
  }
  if (collapsed.length > MAX_PLAYER_NAME_LENGTH) {
    return {
      valid: false,
      sanitized: collapsed.slice(0, MAX_PLAYER_NAME_LENGTH),
      error: `Maximum length is ${MAX_PLAYER_NAME_LENGTH} characters.`,
    };
  }
  if (!/^[A-Za-z0-9 _-]+$/.test(collapsed)) {
    return {
      valid: false,
      sanitized: collapsed,
      error: 'Use only letters, numbers, spaces, - or _.',
    };
  }
  return { valid: true, sanitized: collapsed };
}

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

export function detectRecommendedQuality(): GraphicsQuality {
  if (typeof navigator === 'undefined') return 'medium';
  const nav = navigator as NavigatorWithMemory;
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const isSmallTouch =
    typeof window !== 'undefined' &&
    (navigator.maxTouchPoints > 0 || window.innerWidth <= 900);

  if (cores <= 2 || memory <= 2) return 'low';
  if (cores <= 4 || memory <= 4 || isSmallTouch) return 'medium';
  return 'high';
}

export function buildPresetSettings(quality: GraphicsQuality): GameSettings {
  return {
    musicVolume: 0.35,
    sfxVolume: 0.72,
    muted: false,
    graphicsQuality: quality,
    ...GRAPHICS_PRESETS[quality],
    showTouchControls: 'auto',
    roundTimeSeconds: 99,
    roundsToWin: 2,
  };
}

export const DEFAULT_SETTINGS: GameSettings = buildPresetSettings('medium');

export interface PlayerProfile {
  playerName: string;
  p1Fighter: FighterId;
  p2Fighter: FighterId;
  arenaId: ArenaId;
  difficulty: DifficultyLevel;
}

export const DEFAULT_PROFILE: PlayerProfile = {
  playerName: 'PLAYER 1',
  p1Fighter: 'blaze',
  p2Fighter: 'shadow',
  arenaId: 'night_city',
  difficulty: 'medium',
};

export function loadSettings(): GameSettings {
  const recommended = buildPresetSettings(detectRecommendedQuality());
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return recommended;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...recommended,
      ...parsed,
      musicVolume: clamp01(parsed.musicVolume ?? recommended.musicVolume),
      sfxVolume: clamp01(parsed.sfxVolume ?? recommended.sfxVolume),
    };
  } catch {
    return recommended;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const checkedName = validatePlayerName(String(parsed.playerName ?? ''));
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      playerName: checkedName.valid ? checkedName.sanitized : DEFAULT_PROFILE.playerName,
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));
}
