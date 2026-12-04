import {
  AchievementId,
  CharacterCustomization,
  GameSettings,
  KeyBindings,
  MapId,
  MatchRecord,
  PlayerCareerStats,
  SaveGameData,
  TutorialStageId,
  WeaponId,
} from '@/src/types/game';
import { WEAPON_MAP } from '@/src/game/weapons/weaponCatalog';

export const SAVE_STORAGE_KEY = 'thwk_save_v2';
const LEGACY_WALLET_KEY = 'thwk_wallet_v1';
const LEGACY_STATS_KEY = 'thwk_career_stats_v1';

export const WORLD_ORDER: MapId[] = ['jungle', 'desert', 'frozen', 'volcanic', 'ancient'];

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  jump: 'Space',
  crouch: 'KeyC',
  dive: 'KeyQ',
  interact: 'KeyE',
  attack: 'KeyF',
  shop: 'KeyB',
};

export function createDefaultSettings(): GameSettings {
  return {
    graphicsQuality: 'high',
    shadowQuality: 'high',
    textureQuality: 'high',
    viewDistance: 'far',
    resolutionScale: 1.0,
    fullscreen: false,
    masterVolume: 1.0,
    sfxVolume: 0.75,
    musicVolume: 0.68,
    envVolume: 0.55,
    mouseSensitivity: 1.0,
    cameraSensitivity: 1.0,
    invertY: false,
    aiDifficulty: 'normal',
    mapDifficulty: 'normal',
    selectedMap: 'jungle',
    muted: false,
    showMiniMap: true,
    miniMapRotate: false,
    showTutorialHints: true,
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
  };
}

export function createDefaultCustomization(): CharacterCustomization {
  return {
    presetId: 'kael',
    skinTone: '#b87c58',
    hairStyle: 'adventurer',
    hairColor: '#2b1d14',
    outfitColor: '#8c5c36',
    trouserColor: '#595047',
    backpackStyle: 'expedition',
    accessory: 'none',
  };
}

export function createDefaultCareerStats(): PlayerCareerStats {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    totalTreasuresCollected: 0,
    rareOrHigherCollected: 0,
    legendaryCollected: 0,
    puzzlesSolved: 0,
    secretsDiscovered: 0,
    powerUpsUsed: 0,
    wildlifeDefeated: 0,
    fastestWinSeconds: null,
    personalBestScore: 0,
    unlockedAchievements: [],
  };
}

export function createDefaultSaveData(hasExistingSave = false): SaveGameData {
  return {
    version: 2,
    hasExistingSave,
    coins: 60,
    totalCoinsEarned: 0,
    ownedWeapons: ['wooden_sword'],
    equippedWeapon: 'wooden_sword',
    weaponUpgrades: {},
    unlockedWorlds: ['jungle'],
    completedWorlds: [],
    careerStats: createDefaultCareerStats(),
    bestScoresByWorld: {},
    matchRecords: [],
    settings: createDefaultSettings(),
    customization: createDefaultCustomization(),
    tutorialCompleted: false,
    tutorialStageReached: 1,
  };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(raw: Partial<GameSettings> | undefined): GameSettings {
  const def = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return def;

  const validWorlds = new Set<MapId>(WORLD_ORDER);
  const kb: KeyBindings = { ...DEFAULT_KEY_BINDINGS };
  if (raw.keyBindings && typeof raw.keyBindings === 'object') {
    (Object.keys(DEFAULT_KEY_BINDINGS) as (keyof KeyBindings)[]).forEach((act) => {
      const val = raw.keyBindings?.[act];
      if (typeof val === 'string' && val.length > 0 && val.length < 24) {
        kb[act] = val;
      }
    });
  }

  return {
    graphicsQuality:
      raw.graphicsQuality === 'low' ||
      raw.graphicsQuality === 'medium' ||
      raw.graphicsQuality === 'high' ||
      raw.graphicsQuality === 'ultra'
        ? raw.graphicsQuality
        : def.graphicsQuality,
    shadowQuality:
      raw.shadowQuality === 'off' ||
      raw.shadowQuality === 'low' ||
      raw.shadowQuality === 'medium' ||
      raw.shadowQuality === 'high'
        ? raw.shadowQuality
        : def.shadowQuality,
    textureQuality:
      raw.textureQuality === 'low' ||
      raw.textureQuality === 'medium' ||
      raw.textureQuality === 'high'
        ? raw.textureQuality
        : def.textureQuality,
    viewDistance:
      raw.viewDistance === 'near' ||
      raw.viewDistance === 'medium' ||
      raw.viewDistance === 'far' ||
      raw.viewDistance === 'ultra'
        ? raw.viewDistance
        : def.viewDistance,
    resolutionScale: clampNum(raw.resolutionScale, 0.65, 1.0, def.resolutionScale),
    fullscreen: typeof raw.fullscreen === 'boolean' ? raw.fullscreen : def.fullscreen,
    masterVolume: clampNum(raw.masterVolume, 0, 1, def.masterVolume),
    sfxVolume: clampNum(raw.sfxVolume, 0, 1, def.sfxVolume),
    musicVolume: clampNum(raw.musicVolume, 0, 1, def.musicVolume),
    envVolume: clampNum(raw.envVolume, 0, 1, def.envVolume),
    mouseSensitivity: clampNum(raw.mouseSensitivity, 0.3, 2.5, def.mouseSensitivity),
    cameraSensitivity: clampNum(raw.cameraSensitivity, 0.3, 2.5, def.cameraSensitivity),
    invertY: typeof raw.invertY === 'boolean' ? raw.invertY : def.invertY,
    aiDifficulty:
      raw.aiDifficulty === 'easy' || raw.aiDifficulty === 'normal' || raw.aiDifficulty === 'hard'
        ? raw.aiDifficulty
        : def.aiDifficulty,
    mapDifficulty:
      raw.mapDifficulty === 'easy' || raw.mapDifficulty === 'normal' || raw.mapDifficulty === 'hard'
        ? raw.mapDifficulty
        : def.mapDifficulty,
    selectedMap: raw.selectedMap && validWorlds.has(raw.selectedMap) ? raw.selectedMap : def.selectedMap,
    muted: typeof raw.muted === 'boolean' ? raw.muted : def.muted,
    showMiniMap: typeof raw.showMiniMap === 'boolean' ? raw.showMiniMap : def.showMiniMap,
    miniMapRotate: typeof raw.miniMapRotate === 'boolean' ? raw.miniMapRotate : def.miniMapRotate,
    showTutorialHints:
      typeof raw.showTutorialHints === 'boolean' ? raw.showTutorialHints : def.showTutorialHints,
    keyBindings: kb,
  };
}

function sanitizeSaveData(parsed: Partial<SaveGameData>): SaveGameData {
  const def = createDefaultSaveData(true);
  const validWorldsSet = new Set<MapId>(WORLD_ORDER);

  const validOwned: WeaponId[] = Array.isArray(parsed.ownedWeapons)
    ? parsed.ownedWeapons.filter((w): w is WeaponId => typeof w === 'string' && w in WEAPON_MAP)
    : ['wooden_sword'];
  if (!validOwned.includes('wooden_sword')) validOwned.unshift('wooden_sword');

  const equipped: WeaponId =
    parsed.equippedWeapon && validOwned.includes(parsed.equippedWeapon)
      ? parsed.equippedWeapon
      : 'wooden_sword';

  const unlockedWorlds = Array.isArray(parsed.unlockedWorlds)
    ? Array.from(
        new Set([
          'jungle' as MapId,
          ...parsed.unlockedWorlds.filter((w): w is MapId => validWorldsSet.has(w)),
        ])
      )
    : ['jungle' as MapId];

  const completedWorlds = Array.isArray(parsed.completedWorlds)
    ? Array.from(new Set(parsed.completedWorlds.filter((w): w is MapId => validWorldsSet.has(w))))
    : [];

  const rawStats = (parsed.careerStats ?? {}) as Partial<PlayerCareerStats>;
  const defStats = createDefaultCareerStats();
  const careerStats: PlayerCareerStats = {
    ...defStats,
    matchesPlayed: Math.max(0, Math.floor(clampNum(rawStats.matchesPlayed, 0, 1e6, 0))),
    matchesWon: Math.max(0, Math.floor(clampNum(rawStats.matchesWon, 0, 1e6, 0))),
    totalTreasuresCollected: Math.max(
      0,
      Math.floor(clampNum(rawStats.totalTreasuresCollected, 0, 1e6, 0))
    ),
    rareOrHigherCollected: Math.max(
      0,
      Math.floor(clampNum(rawStats.rareOrHigherCollected, 0, 1e6, 0))
    ),
    legendaryCollected: Math.max(0, Math.floor(clampNum(rawStats.legendaryCollected, 0, 1e6, 0))),
    puzzlesSolved: Math.max(0, Math.floor(clampNum(rawStats.puzzlesSolved, 0, 1e6, 0))),
    secretsDiscovered: Math.max(0, Math.floor(clampNum(rawStats.secretsDiscovered, 0, 1e6, 0))),
    powerUpsUsed: Math.max(0, Math.floor(clampNum(rawStats.powerUpsUsed, 0, 1e6, 0))),
    wildlifeDefeated: Math.max(0, Math.floor(clampNum(rawStats.wildlifeDefeated, 0, 1e6, 0))),
    fastestWinSeconds:
      typeof rawStats.fastestWinSeconds === 'number' && Number.isFinite(rawStats.fastestWinSeconds)
        ? Math.max(1, Math.round(rawStats.fastestWinSeconds))
        : null,
    personalBestScore: Math.max(0, Math.floor(clampNum(rawStats.personalBestScore, 0, 1e5, 0))),
    unlockedAchievements: Array.isArray(rawStats.unlockedAchievements)
      ? (Array.from(new Set(rawStats.unlockedAchievements)) as AchievementId[])
      : [],
  };

  const bestScoresByWorld: Partial<Record<MapId, number>> = {};
  if (parsed.bestScoresByWorld && typeof parsed.bestScoresByWorld === 'object') {
    WORLD_ORDER.forEach((w) => {
      const score = parsed.bestScoresByWorld?.[w];
      if (typeof score === 'number' && Number.isFinite(score) && score >= 0) {
        bestScoresByWorld[w] = Math.floor(score);
      }
    });
  }

  const matchRecords: MatchRecord[] = Array.isArray(parsed.matchRecords)
    ? parsed.matchRecords
        .filter((r) => r && typeof r === 'object' && validWorldsSet.has(r.mapId))
        .slice(0, 20)
    : [];

  const settings = sanitizeSettings(parsed.settings);
  if (!unlockedWorlds.includes(settings.selectedMap)) {
    settings.selectedMap = unlockedWorlds[unlockedWorlds.length - 1] ?? 'jungle';
  }

  const stageRaw = parsed.tutorialStageReached;
  const tutorialStageReached: TutorialStageId =
    stageRaw === 1 || stageRaw === 2 || stageRaw === 3 || stageRaw === 4 || stageRaw === 5 || stageRaw === 6
      ? stageRaw
      : 1;

  const weaponUpgrades: Partial<Record<WeaponId, number>> = {};
  if (parsed.weaponUpgrades && typeof parsed.weaponUpgrades === 'object') {
    Object.entries(parsed.weaponUpgrades).forEach(([k, val]) => {
      if (k in WEAPON_MAP && typeof val === 'number' && Number.isFinite(val)) {
        const clamped = Math.max(1, Math.min(3, Math.floor(val)));
        if (clamped > 1) weaponUpgrades[k as WeaponId] = clamped;
      }
    });
  }

  return {
    version: 2,
    hasExistingSave: typeof parsed.hasExistingSave === 'boolean' ? parsed.hasExistingSave : true,
    coins: Math.max(0, Math.floor(clampNum(parsed.coins, 0, 1e7, def.coins))),
    totalCoinsEarned: Math.max(0, Math.floor(clampNum(parsed.totalCoinsEarned, 0, 1e7, 0))),
    ownedWeapons: Array.from(new Set(validOwned)),
    equippedWeapon: equipped,
    weaponUpgrades,
    unlockedWorlds,
    completedWorlds,
    careerStats,
    bestScoresByWorld,
    matchRecords,
    settings,
    customization: {
      ...createDefaultCustomization(),
      ...(parsed.customization ?? {}),
    },
    tutorialCompleted: Boolean(parsed.tutorialCompleted),
    tutorialStageReached,
  };
}

export function loadSaveData(): SaveGameData {
  if (typeof window === 'undefined') return createDefaultSaveData(false);
  try {
    const rawV2 = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<SaveGameData>;
      return sanitizeSaveData(parsed);
    }

    // Migrate legacy v1 wallet + career stats if present
    const legacyWalletRaw = window.localStorage.getItem(LEGACY_WALLET_KEY);
    const legacyStatsRaw = window.localStorage.getItem(LEGACY_STATS_KEY);
    if (legacyWalletRaw || legacyStatsRaw) {
      const wParsed = legacyWalletRaw ? JSON.parse(legacyWalletRaw) : {};
      const sParsed = legacyStatsRaw ? JSON.parse(legacyStatsRaw) : {};
      const migrated = sanitizeSaveData({
        hasExistingSave: true,
        coins: wParsed.coins,
        totalCoinsEarned: wParsed.totalCoinsEarned,
        ownedWeapons: wParsed.ownedWeapons,
        equippedWeapon: wParsed.equippedWeapon,
        careerStats: sParsed,
      });
      writeSaveData(migrated);
      return migrated;
    }

    return createDefaultSaveData(false);
  } catch {
    return createDefaultSaveData(false);
  }
}

export function writeSaveData(data: SaveGameData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    // Also mirror wallet keys so older checks remain synchronized
    window.localStorage.setItem(
      LEGACY_WALLET_KEY,
      JSON.stringify({
        coins: data.coins,
        ownedWeapons: data.ownedWeapons,
        equippedWeapon: data.equippedWeapon,
        totalCoinsEarned: data.totalCoinsEarned,
      })
    );
    window.localStorage.setItem(LEGACY_STATS_KEY, JSON.stringify(data.careerStats));
  } catch {
    // Ignore storage quota / restricted iframe storage errors
  }
}

export function resetAllSaveData(preserveSettings = false): SaveGameData {
  const prev = loadSaveData();
  const fresh = createDefaultSaveData(false);
  if (preserveSettings) {
    fresh.settings = { ...prev.settings, selectedMap: 'jungle' };
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_WALLET_KEY);
      window.localStorage.removeItem(LEGACY_STATS_KEY);
    } catch {
      // ignore
    }
  }
  if (preserveSettings) {
    writeSaveData(fresh);
  }
  return fresh;
}

export function getNextWorldId(current: MapId): MapId | null {
  const idx = WORLD_ORDER.indexOf(current);
  if (idx < 0 || idx >= WORLD_ORDER.length - 1) return null;
  return WORLD_ORDER[idx + 1];
}
