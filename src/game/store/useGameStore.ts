import { create } from 'zustand';
import {
  AchievementId,
  ActivePowerUpState,
  CharacterAnimState,
  CharacterCustomization,
  DangerousAnimalRuntime,
  DynamicEventType,
  FloatingDamageEvent,
  FlyingRewardEvent,
  GameMode,
  GamePhase,
  GameSettings,
  MapId,
  MatchCoinBreakdown,
  MatchOutcome,
  MatchRecord,
  NotificationItem,
  PlayerCareerStats,
  PowerUpRuntime,
  PowerUpType,
  ProjectileRuntime,
  SaveGameData,
  TreasureRarity,
  TreasureRuntime,
  TutorialStageId,
  WeaponId,
} from '@/src/types/game';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import {
  getActiveLayoutSeed,
  getTerrainHeight,
  setActiveTerrainLayout,
  setActiveTerrainMap,
} from '@/src/world/terrain/terrainMath';
import {
  createDefaultSettings,
  getNextWorldId,
  loadSaveData,
  resetAllSaveData,
  WORLD_ORDER,
  writeSaveData,
} from '@/src/game/progression/saveSystem';
import {
  getAIWeaponForDifficulty,
  getEffectiveWeaponDef,
  getWeaponDef,
  getWeaponUpgradeCost,
  MAX_WEAPON_UPGRADE,
} from '@/src/game/weapons/weaponCatalog';

export const CHARACTER_PRESETS: Record<
  CharacterCustomization['presetId'],
  { label: string; tagline: string; config: CharacterCustomization }
> = {
  aria: {
    label: 'Aria Vance',
    tagline: 'Expedition Archaeologist',
    config: {
      presetId: 'aria',
      skinTone: '#dfa983',
      hairStyle: 'ponytail',
      hairColor: '#3b2416',
      outfitColor: '#2b5d8f',
      trouserColor: '#3d3528',
      backpackStyle: 'expedition',
      accessory: 'hat',
    },
  },
  marcus: {
    label: 'Marcus Thorne',
    tagline: 'Canyon Pathfinder',
    config: {
      presetId: 'marcus',
      skinTone: '#8d5534',
      hairStyle: 'cropped',
      hairColor: '#1b1715',
      outfitColor: '#2f6b47',
      trouserColor: '#2e2a25',
      backpackStyle: 'tactical',
      accessory: 'goggles',
    },
  },
  elena: {
    label: 'Elena Morales',
    tagline: 'Relic Cartographer',
    config: {
      presetId: 'elena',
      skinTone: '#c88d65',
      hairStyle: 'braided',
      hairColor: '#241712',
      outfitColor: '#b45309',
      trouserColor: '#37322d',
      backpackStyle: 'leather',
      accessory: 'bandana',
    },
  },
  kael: {
    label: 'Kaelen Reed',
    tagline: 'Expedition Pathfinder',
    config: {
      presetId: 'kael',
      skinTone: '#b87c58',
      hairStyle: 'adventurer',
      hairColor: '#2b1d14',
      outfitColor: '#8c5c36',
      trouserColor: '#595047',
      backpackStyle: 'expedition',
      accessory: 'none',
    },
  },
};

export const RIVAL_CUSTOMIZATION: CharacterCustomization = {
  presetId: 'marcus',
  skinTone: '#b87c58',
  hairStyle: 'adventurer',
  hairColor: '#191616',
  outfitColor: '#991b1b',
  trouserColor: '#1f2328',
  backpackStyle: 'tactical',
  accessory: 'goggles',
};

const RARITY_COINS: Record<TreasureRarity, number> = {
  common: 10,
  rare: 20,
  epic: 35,
  legendary: 60,
  mythic: 100,
};

const initialSave = loadSaveData();
setActiveTerrainLayout(initialSave.settings.selectedMap, 1);
const initialMap = getMapBundle(initialSave.settings.selectedMap, 1);

/**
 * High-frequency mutable state updated at 60fps inside useFrame without React re-renders.
 */
export const runtimeState = {
  playerPos: [...initialMap.config.playerSpawn] as [number, number, number],
  playerVel: [0, 0, 0] as [number, number, number],
  playerYaw: 0,
  playerAnim: 'fall' as CharacterAnimState,
  playerLandedOnce: false,
  playerLandLockTimer: 0,
  playerGrounded: false,
  playerCrouching: false,
  playerSwimming: false,
  playerDiving: false,
  playerClimbing: false,
  playerSliding: false,
  playerSwinging: false,
  playerZipping: false,
  playerOnIce: false,
  playerSurface: 'grass' as 'grass' | 'stone' | 'wood' | 'water',
  playerInSafeZone: false,
  playerNeedsTeleport: false,
  isUnderground: false,
  oxygen: 100,
  cameraYaw: Math.PI * 0.18,
  cameraPitch: 0.34,
  cameraDistance: 7.5,

  activeRopeId: null as string | null,
  activeRopeAngle: 0,

  aiPos: [...initialMap.config.aiSpawn] as [number, number, number],
  aiVel: [0, 0, 0] as [number, number, number],
  aiYaw: 0,
  aiAnim: 'idle' as CharacterAnimState,
  aiTargetTreasureId: null as string | null,
  aiPathIndex: 0,
  aiNeedsTeleport: false,

  guardianPos: [...initialMap.guardian.position] as [number, number, number],
  guardianHealth: initialMap.guardian.maxHealth,
  guardianDead: false,
  guardianBodyHandle: null as number | null,

  wildlifePositions: {} as Record<string, [number, number, number]>,

  tutorialProgressFlags: {
    moved: false,
    sprinted: false,
    jumped: false,
    crouched: false,
    swam: false,
    dived: false,
    climbed: false,
    zipped: false,
    attacked: false,
    collectedTreasure: false,
    usedDetector: false,
  },

  timeOfDay: 0.27,
  projectiles: [] as ProjectileRuntime[],
  damagePopups: [] as FloatingDamageEvent[],
  flyingRewards: [] as FlyingRewardEvent[],

  nearbyTreasureId: null as string | null,
  nearbyPrompt: null as string | null,
  shakeIntensity: 0,
  hitFlash: 0,
  hitMarkerTimer: 0,
  hitMarkerCrit: false,
  dashCooldown: 0,
  dashActiveTimer: 0,
  focusCooldown: 0,
  focusPulseRemaining: 0,
  focusPulseWaveAge: -1,
  lastPlayerTreasureTime: -999,
  playerTreasureCombo: 0,
  lastCombatAt: 0,
  matchPointPlayerAnnounced: false,
  matchPointAiAnnounced: false,
  vfxEvents: [] as {
    id: number;
    kind: 'slash' | 'dash' | 'land' | 'impact';
    pos: [number, number, number];
    yaw: number;
    color: string;
    scale?: number;
  }[],
};

let projSeq = 1;
let dmgPopupSeq = 1;
let vfxSeq = 1;
let flyingRewardSeq = 1;

export function pushFlyingReward(
  screenX: number,
  screenY: number,
  coins: number,
  points: number,
  color: string
): void {
  runtimeState.flyingRewards.push({
    id: flyingRewardSeq++,
    screenX,
    screenY,
    coins,
    points,
    color,
    createdAt: performance.now(),
  });
  if (runtimeState.flyingRewards.length > 12) {
    runtimeState.flyingRewards.shift();
  }
}

export function pushVfxEvent(
  kind: 'slash' | 'dash' | 'land' | 'impact',
  pos: [number, number, number],
  yaw: number,
  color: string,
  scale = 1
): void {
  runtimeState.vfxEvents.push({
    id: vfxSeq++,
    kind,
    pos: [pos[0], pos[1], pos[2]],
    yaw,
    color,
    scale,
  });
  if (runtimeState.vfxEvents.length > 24) {
    runtimeState.vfxEvents.shift();
  }
}

export function spawnProjectileRuntime(p: Omit<ProjectileRuntime, 'id'>): void {
  runtimeState.projectiles.push({ ...p, id: projSeq++ });
}

export function pushDamagePopup(
  position: [number, number, number],
  amount: number,
  target: FloatingDamageEvent['target']
): void {
  runtimeState.damagePopups.push({
    id: dmgPopupSeq++,
    position: [position[0], position[1] + 2.05, position[2]],
    amount,
    target,
    createdAt: performance.now(),
  });
  if (runtimeState.damagePopups.length > 18) {
    runtimeState.damagePopups.shift();
  }
}

export function resetRuntimePositions(mapId: MapId, seed?: number): void {
  if (seed !== undefined) {
    setActiveTerrainLayout(mapId, seed);
  } else {
    setActiveTerrainMap(mapId);
  }
  const effectiveSeed = seed ?? getActiveLayoutSeed();
  const bundle = getMapBundle(mapId, effectiveSeed);
  const pSpawn = bundle.config.playerSpawn;
  const aSpawn = bundle.config.aiSpawn;

  runtimeState.playerPos[0] = pSpawn[0];
  runtimeState.playerPos[1] = pSpawn[1];
  runtimeState.playerPos[2] = pSpawn[2];
  runtimeState.playerVel[0] = 0;
  runtimeState.playerVel[1] = 0;
  runtimeState.playerVel[2] = 0;
  runtimeState.playerYaw = 0;
  runtimeState.playerAnim = 'fall';
  runtimeState.playerLandedOnce = false;
  runtimeState.playerLandLockTimer = 0;
  runtimeState.playerGrounded = false;
  runtimeState.playerCrouching = false;
  runtimeState.playerSwimming = false;
  runtimeState.playerDiving = false;
  runtimeState.playerClimbing = false;
  runtimeState.playerSliding = false;
  runtimeState.playerSwinging = false;
  runtimeState.playerZipping = false;
  runtimeState.playerOnIce = false;
  runtimeState.playerInSafeZone = false;
  runtimeState.playerNeedsTeleport = false;
  runtimeState.isUnderground = false;
  runtimeState.oxygen = 100;
  runtimeState.cameraYaw = Math.PI * 0.2;
  runtimeState.cameraPitch = 0.34;
  runtimeState.activeRopeId = null;
  runtimeState.activeRopeAngle = 0;

  runtimeState.aiPos[0] = aSpawn[0];
  runtimeState.aiPos[1] = getTerrainHeight(aSpawn[0], aSpawn[2], mapId);
  runtimeState.aiPos[2] = aSpawn[2];
  runtimeState.aiVel[0] = 0;
  runtimeState.aiVel[1] = 0;
  runtimeState.aiVel[2] = 0;
  runtimeState.aiYaw = 0;
  runtimeState.aiAnim = 'idle';
  runtimeState.aiTargetTreasureId = null;
  runtimeState.aiPathIndex = 0;
  runtimeState.aiNeedsTeleport = false;

  runtimeState.guardianPos[0] = bundle.guardian.position[0];
  runtimeState.guardianPos[1] = bundle.guardian.position[1];
  runtimeState.guardianPos[2] = bundle.guardian.position[2];
  runtimeState.guardianHealth = bundle.guardian.maxHealth;
  runtimeState.guardianDead = false;
  runtimeState.guardianBodyHandle = null;

  const wp: Record<string, [number, number, number]> = {};
  bundle.wildlifeSpawns.forEach((w) => {
    wp[w.id] = [...w.position] as [number, number, number];
  });
  runtimeState.wildlifePositions = wp;

  runtimeState.timeOfDay = 0.27;
  runtimeState.projectiles = [];
  runtimeState.damagePopups = [];
  runtimeState.flyingRewards = [];

  runtimeState.nearbyTreasureId = null;
  runtimeState.shakeIntensity = 0;
  runtimeState.hitFlash = 0;
  runtimeState.hitMarkerTimer = 0;
  runtimeState.hitMarkerCrit = false;
  runtimeState.dashCooldown = 0;
  runtimeState.dashActiveTimer = 0;
  runtimeState.focusCooldown = 0;
  runtimeState.focusPulseRemaining = 0;
  runtimeState.focusPulseWaveAge = -1;
  runtimeState.lastPlayerTreasureTime = -999;
  runtimeState.playerTreasureCombo = 0;
  runtimeState.lastCombatAt = 0;
  runtimeState.matchPointPlayerAnnounced = false;
  runtimeState.matchPointAiAnnounced = false;
  runtimeState.vfxEvents = [];
}

function generateCodeForPuzzle(puzzleId: string): number[] {
  if (puzzleId === 'puzzle-temple-altar') {
    const arr = [1, 2, 3];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  const code = [
    Math.floor(Math.random() * 4),
    Math.floor(Math.random() * 4),
    Math.floor(Math.random() * 4),
  ];
  if (code[0] === 0 && code[1] === 0 && code[2] === 0) {
    code[Math.floor(Math.random() * 3)] = 1 + Math.floor(Math.random() * 3);
  }
  return code;
}

function createRandomPuzzleCodes(): Record<string, number[]> {
  return {
    'puzzle-glyph-west': generateCodeForPuzzle('puzzle-glyph-west'),
    'puzzle-temple-altar': generateCodeForPuzzle('puzzle-temple-altar'),
  };
}

export type MenuModalId =
  | 'none'
  | 'settings'
  | 'controls'
  | 'credits'
  | 'character'
  | 'map_select'
  | 'achievements'
  | 'shop'
  | 'mission';

interface GameStoreState {
  phase: GamePhase;
  gameMode: GameMode;
  matchId: number;
  layoutSeed: number;
  outcome: MatchOutcome;
  countdownValue: number;
  timeRemaining: number;
  matchElapsed: number;
  worldLoaded: boolean;
  loadProgress: number;
  loadStage: string;

  playerScore: number;
  aiScore: number;
  playerTreasures: string[];
  aiTreasures: string[];
  treasures: TreasureRuntime[];
  powerUps: PowerUpRuntime[];
  activePowerUp: ActivePowerUpState | null;

  solvedPuzzles: string[];
  activePuzzleId: string | null;
  puzzleCodes: Record<string, number[]>;
  discoveredSecrets: string[];

  activeEvent: DynamicEventType;
  eventTimer: number;
  nextEventCooldown: number;

  // Health, Oxygen, Combat & Respawning
  health: number;
  maxHealth: number;
  aiHealth: number;
  aiMaxHealth: number;
  stamina: number;
  maxStamina: number;
  oxygen: number;
  invulnerableTimer: number;
  playerDead: boolean;
  playerRespawnTimer: number;
  playerSpawnProtection: number;
  aiDead: boolean;
  aiRespawnTimer: number;
  aiSpawnProtection: number;
  playerAttackCooldown: number;
  aiAttackCooldown: number;
  weaponAmmo: number | null;
  inSafeZone: boolean;

  // Guardian & Wildlife
  guardianHealth: number;
  guardianMaxHealth: number;
  guardianDefeated: boolean;
  wildlife: DangerousAnimalRuntime[];
  wildlifeKillsMatch: number;

  // Persistent Wallet, Worlds & Save
  hasExistingSave: boolean;
  coins: number;
  totalCoinsEarned: number;
  ownedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  weaponUpgrades: Partial<Record<WeaponId, number>>;
  unlockedWorlds: MapId[];
  completedWorlds: MapId[];
  bestScoresByWorld: Partial<Record<MapId, number>>;
  matchRecords: MatchRecord[];
  newlyUnlockedWorld: MapId | null;
  matchCoinsEarned: number;
  matchCoinBreakdown: MatchCoinBreakdown;
  awardedEventIds: Record<string, true>;

  // Tutorial System
  tutorialCompleted: boolean;
  tutorialStageReached: TutorialStageId;
  tutorialStage: TutorialStageId;
  tutorialPaused: boolean;
  tutorialChecklist: Record<string, boolean>;

  // Combat Match Stats
  playerKills: number;
  aiKills: number;
  damageDealt: number;
  damageTaken: number;
  hitsLanded: number;
  combatBanner: string | null;
  combatBannerTimer: number;

  playerHasLanded: boolean;
  nearbyPrompt: string | null;

  notifications: NotificationItem[];
  settings: GameSettings;
  customization: CharacterCustomization;
  careerStats: PlayerCareerStats;
  matchNewlyUnlocked: AchievementId[];
  activeMenuModal: MenuModalId;

  setWorldLoaded: (loaded: boolean) => void;
  setLoadProgress: (progress: number, stage?: string) => void;
  setMenuModal: (modal: MenuModalId) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  restoreDefaultSettings: () => void;
  updateCustomization: (partial: Partial<CharacterCustomization>) => void;
  selectCharacterPreset: (presetId: CharacterCustomization['presetId']) => void;

  // Save & Game Modes
  continueGame: () => void;
  startNewGameCampaign: () => void;
  resetAllProgress: (preserveSettings?: boolean) => void;
  startTutorial: (stage?: TutorialStageId) => void;
  setTutorialStage: (stage: TutorialStageId) => void;
  toggleTutorialPause: () => void;
  completeTutorialStep: (stepKey: string) => void;
  finishTutorial: () => void;
  skipTutorial: () => void;
  startPracticeArena: (mapId?: MapId) => void;

  // Shop & Wallet
  buyWeapon: (weaponId: WeaponId) => { ok: boolean; reason?: string };
  upgradeWeapon: (weaponId: WeaponId) => { ok: boolean; reason?: string; newLevel?: number };
  equipWeapon: (weaponId: WeaponId) => boolean;
  refillAmmo: () => void;
  grantCoins: (
    amount: number,
    category: keyof MatchCoinBreakdown,
    eventId: string,
    reasonLabel?: string
  ) => boolean;

  // Match Lifecycle
  startMatch: () => void;
  skipCharacterIntro: () => void;
  beginCountdown: () => void;
  setCountdownValue: (val: number) => void;
  startPlaying: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  returnToMainMenu: () => void;
  restartMatch: () => void;
  setPlayerLanded: () => void;
  setNearbyPrompt: (prompt: string | null) => void;
  setInSafeZone: (inside: boolean) => void;
  setOxygen: (oxygen: number) => void;

  // Gameplay & Combat
  claimTreasure: (treasureId: string, collector: 'player' | 'ai') => boolean;
  openPuzzle: (puzzleId: string) => void;
  closePuzzle: () => void;
  solvePuzzle: (puzzleId: string, by?: 'player' | 'ai') => void;
  discoverSecret: (secretId: string, by?: 'player' | 'ai') => void;
  collectPowerUp: (powerUpId: string) => PowerUpType | null;
  tickPowerUps: (dt: number) => void;
  tickMatchTimer: (dt: number) => void;
  tickCombatAndRespawns: (dt: number) => void;
  triggerDynamicEvent: (event: DynamicEventType) => void;
  damagePlayer: (amount: number, reason: string, byAI?: boolean) => void;
  damageAI: (amount: number, weaponId: WeaponId) => boolean;
  damageGuardian: (amount: number, by?: 'player' | 'ai') => boolean;
  damageWildlife: (animalId: string, amount: number, by?: 'player' | 'ai') => boolean;
  setPlayerAttackCooldown: (cd: number, consumeAmmo?: boolean) => void;
  setAIAttackCooldown: (cd: number) => void;
  setPlayerStats: (health: number, stamina: number) => void;
  healPlayer: (amount: number) => void;
  grantDodgeInvuln: (duration: number) => void;
  pushNotification: (message: string, tone: NotificationItem['tone']) => void;
  endMatch: (outcome: MatchOutcome) => void;
}

let notifSeq = 1;

function createInitialTreasures(mapId: MapId, seed?: number): TreasureRuntime[] {
  return getMapBundle(mapId, seed).treasures.map((t) => ({
    ...t,
    collectedBy: null,
    collectedAt: null,
    unlocked: !t.lockedByPuzzleId && !t.lockedByGuardian,
    spawned: !t.isSecretBonus,
  }));
}

function createInitialPowerUps(mapId: MapId, seed?: number): PowerUpRuntime[] {
  return getMapBundle(mapId, seed).powerUps.map((p) => ({
    ...p,
    available: true,
    respawnTimer: 0,
  }));
}

function createInitialWildlife(mapId: MapId, seed?: number): DangerousAnimalRuntime[] {
  return getMapBundle(mapId, seed).wildlifeSpawns.map((w) => ({
    id: w.id,
    health: w.maxHealth,
    maxHealth: w.maxHealth,
    dead: false,
    respawnTimer: 0,
    pos: [...w.position] as [number, number, number],
  }));
}

function createNextLayoutSeed(matchId: number, prevSeed: number): number {
  let next = ((Date.now() % 899999) + 100 + matchId * 137) % 900000;
  if (next < 10) next += 100;
  if (next === prevSeed) next += 17;
  return next;
}

function persistStoreSnapshot(state: GameStoreState, markExisting = true): void {
  const payload: SaveGameData = {
    version: 2,
    hasExistingSave: markExisting ? true : state.hasExistingSave,
    coins: state.coins,
    totalCoinsEarned: state.totalCoinsEarned,
    ownedWeapons: state.ownedWeapons,
    equippedWeapon: state.equippedWeapon,
    weaponUpgrades: state.weaponUpgrades,
    unlockedWorlds: state.unlockedWorlds,
    completedWorlds: state.completedWorlds,
    careerStats: state.careerStats,
    bestScoresByWorld: state.bestScoresByWorld,
    matchRecords: state.matchRecords,
    settings: state.settings,
    customization: state.customization,
    tutorialCompleted: state.tutorialCompleted,
    tutorialStageReached: state.tutorialStageReached,
  };
  writeSaveData(payload);
}

function recordMatchResult(
  outcome: MatchOutcome,
  playerScore: number,
  matchElapsed: number,
  aiDifficulty: GameSettings['aiDifficulty'],
  currentStats: PlayerCareerStats
): { nextStats: PlayerCareerStats; unlocked: AchievementId[] } {
  const next: PlayerCareerStats = {
    ...currentStats,
    matchesPlayed: currentStats.matchesPlayed + 1,
    matchesWon: currentStats.matchesWon + (outcome === 'victory' ? 1 : 0),
    personalBestScore: Math.max(currentStats.personalBestScore, playerScore),
    fastestWinSeconds:
      outcome === 'victory'
        ? currentStats.fastestWinSeconds === null
          ? Math.round(matchElapsed)
          : Math.min(currentStats.fastestWinSeconds, Math.round(matchElapsed))
        : currentStats.fastestWinSeconds,
    unlockedAchievements: [...currentStats.unlockedAchievements],
  };

  const newly: AchievementId[] = [];
  const grant = (id: AchievementId) => {
    if (!next.unlockedAchievements.includes(id)) {
      next.unlockedAchievements.push(id);
      newly.push(id);
    }
  };

  if (outcome === 'victory' && matchElapsed <= 150) grant('speed_collector');
  if (outcome === 'victory' && aiDifficulty === 'hard') grant('jungle_champion');

  return { nextStats: next, unlocked: newly };
}

function getMatchBonusCoins(outcome: MatchOutcome): number {
  if (outcome === 'victory') return 150;
  if (outcome === 'draw') return 45;
  return 25;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: 'menu',
  gameMode: 'match',
  matchId: 1,
  layoutSeed: 1,
  outcome: null,
  countdownValue: 3,
  timeRemaining: initialMap.config.matchDurationSeconds,
  matchElapsed: 0,
  worldLoaded: false,
  loadProgress: 12,
  loadStage: 'Initializing WebGL Renderer & Physics Engine...',

  playerScore: 0,
  aiScore: 0,
  playerTreasures: [],
  aiTreasures: [],
  treasures: createInitialTreasures(initialSave.settings.selectedMap, 1),
  powerUps: createInitialPowerUps(initialSave.settings.selectedMap, 1),
  activePowerUp: null,

  solvedPuzzles: [],
  activePuzzleId: null,
  puzzleCodes: createRandomPuzzleCodes(),
  discoveredSecrets: [],

  activeEvent: 'none',
  eventTimer: 0,
  nextEventCooldown: 20,

  health: 100,
  maxHealth: 100,
  aiHealth: 100,
  aiMaxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  oxygen: 100,
  invulnerableTimer: 0,
  playerDead: false,
  playerRespawnTimer: 0,
  playerSpawnProtection: 0,
  aiDead: false,
  aiRespawnTimer: 0,
  aiSpawnProtection: 0,
  playerAttackCooldown: 0,
  aiAttackCooldown: 0,
  weaponAmmo: getEffectiveWeaponDef(
    initialSave.equippedWeapon,
    initialSave.weaponUpgrades[initialSave.equippedWeapon] ?? 1
  ).maxAmmo,
  inSafeZone: false,

  guardianHealth: initialMap.guardian.maxHealth,
  guardianMaxHealth: initialMap.guardian.maxHealth,
  guardianDefeated: false,
  wildlife: createInitialWildlife(initialSave.settings.selectedMap),
  wildlifeKillsMatch: 0,

  hasExistingSave: initialSave.hasExistingSave,
  coins: initialSave.coins,
  totalCoinsEarned: initialSave.totalCoinsEarned,
  ownedWeapons: initialSave.ownedWeapons,
  equippedWeapon: initialSave.equippedWeapon,
  weaponUpgrades: initialSave.weaponUpgrades,
  unlockedWorlds: initialSave.unlockedWorlds,
  completedWorlds: initialSave.completedWorlds,
  bestScoresByWorld: initialSave.bestScoresByWorld,
  matchRecords: initialSave.matchRecords,
  newlyUnlockedWorld: null,
  matchCoinsEarned: 0,
  matchCoinBreakdown: { treasures: 0, combat: 0, challenges: 0, matchBonus: 0 },
  awardedEventIds: {},

  tutorialCompleted: initialSave.tutorialCompleted,
  tutorialStageReached: initialSave.tutorialStageReached,
  tutorialStage: 1,
  tutorialPaused: false,
  tutorialChecklist: {},

  playerKills: 0,
  aiKills: 0,
  damageDealt: 0,
  damageTaken: 0,
  hitsLanded: 0,
  combatBanner: null,
  combatBannerTimer: 0,

  playerHasLanded: false,
  nearbyPrompt: null,

  notifications: [],
  settings: initialSave.settings,
  customization: initialSave.customization,
  careerStats: initialSave.careerStats,
  matchNewlyUnlocked: [],
  activeMenuModal: 'none',

  setWorldLoaded: (loaded) => set({ worldLoaded: loaded }),
  setLoadProgress: (progress, stage) =>
    set((state) => ({
      loadProgress: Math.max(state.loadProgress, Math.min(100, progress)),
      loadStage: stage ?? state.loadStage,
    })),
  setMenuModal: (modal) => set({ activeMenuModal: modal }),

  updateSettings: (partial) => {
    set((state) => {
      const next = { ...state.settings, ...partial };
      if (partial.selectedMap && partial.selectedMap !== state.settings.selectedMap) {
        resetRuntimePositions(partial.selectedMap, state.layoutSeed);
      }
      return { settings: next };
    });
    persistStoreSnapshot(get(), get().hasExistingSave);
  },

  restoreDefaultSettings: () => {
    const currentMap = get().settings.selectedMap;
    const defaults = createDefaultSettings();
    defaults.selectedMap = get().unlockedWorlds.includes(currentMap) ? currentMap : 'jungle';
    set({ settings: defaults });
    persistStoreSnapshot(get(), get().hasExistingSave);
  },

  updateCustomization: (partial) => {
    set((state) => ({
      customization: { ...state.customization, ...partial },
    }));
    persistStoreSnapshot(get(), get().hasExistingSave);
  },

  selectCharacterPreset: (presetId) => {
    set({
      customization: { ...CHARACTER_PRESETS[presetId].config },
    });
    persistStoreSnapshot(get(), get().hasExistingSave);
  },

  continueGame: () => {
    const state = get();
    const latestWorld =
      state.unlockedWorlds.includes(state.settings.selectedMap)
        ? state.settings.selectedMap
        : state.unlockedWorlds[state.unlockedWorlds.length - 1] ?? 'jungle';
    if (latestWorld !== state.settings.selectedMap) {
      get().updateSettings({ selectedMap: latestWorld });
    }
    get().startMatch();
  },

  startNewGameCampaign: () => {
    const fresh = resetAllSaveData(true);
    const prev = get();
    const newSeed = createNextLayoutSeed(prev.matchId + 1, prev.layoutSeed);
    resetRuntimePositions('jungle', newSeed);
    const bundle = getMapBundle('jungle', newSeed);
    set({
      hasExistingSave: true,
      layoutSeed: newSeed,
      coins: fresh.coins,
      totalCoinsEarned: 0,
      ownedWeapons: fresh.ownedWeapons,
      equippedWeapon: fresh.equippedWeapon,
      weaponUpgrades: {},
      unlockedWorlds: ['jungle'],
      completedWorlds: [],
      bestScoresByWorld: {},
      matchRecords: [],
      careerStats: fresh.careerStats,
      tutorialCompleted: false,
      tutorialStageReached: 1,
      settings: { ...fresh.settings, selectedMap: 'jungle' },
      guardianHealth: bundle.guardian.maxHealth,
      guardianMaxHealth: bundle.guardian.maxHealth,
      wildlife: createInitialWildlife('jungle', newSeed),
    });
    persistStoreSnapshot(get(), true);
    get().startMatch();
  },

  resetAllProgress: (preserveSettings = true) => {
    const fresh = resetAllSaveData(preserveSettings);
    resetRuntimePositions(fresh.settings.selectedMap, get().layoutSeed);
    set({
      hasExistingSave: false,
      coins: fresh.coins,
      totalCoinsEarned: 0,
      ownedWeapons: fresh.ownedWeapons,
      equippedWeapon: fresh.equippedWeapon,
      weaponUpgrades: {},
      unlockedWorlds: ['jungle'],
      completedWorlds: [],
      bestScoresByWorld: {},
      matchRecords: [],
      careerStats: fresh.careerStats,
      settings: fresh.settings,
      customization: fresh.customization,
      tutorialCompleted: false,
      tutorialStageReached: 1,
      newlyUnlockedWorld: null,
    });
  },

  startTutorial: (stage = 1) => {
    const mapId: MapId = 'jungle';
    const curState = get();
    const newSeed = createNextLayoutSeed(curState.matchId + 1, curState.layoutSeed);
    resetRuntimePositions(mapId, newSeed);
    runtimeState.playerLandedOnce = true;
    Object.keys(runtimeState.tutorialProgressFlags).forEach((k) => {
      (runtimeState.tutorialProgressFlags as Record<string, boolean>)[k] = false;
    });
    const bundle = getMapBundle(mapId, newSeed);
    const equippedDef = getEffectiveWeaponDef(
      curState.equippedWeapon,
      curState.weaponUpgrades[curState.equippedWeapon] ?? 1
    );
    set((state) => ({
      phase: 'playing',
      gameMode: 'tutorial',
      matchId: state.matchId + 1,
      layoutSeed: newSeed,
      outcome: null,
      timeRemaining: 9999,
      matchElapsed: 0,
      playerScore: 0,
      aiScore: 0,
      playerTreasures: [],
      aiTreasures: [],
      treasures: createInitialTreasures(mapId, newSeed),
      powerUps: createInitialPowerUps(mapId, newSeed),
      activePowerUp: null,
      solvedPuzzles: [],
      activePuzzleId: null,
      puzzleCodes: createRandomPuzzleCodes(),
      discoveredSecrets: [],
      activeEvent: 'none',
      eventTimer: 0,
      health: 100,
      aiHealth: 100,
      stamina: 100,
      oxygen: 100,
      invulnerableTimer: 0,
      playerDead: false,
      playerRespawnTimer: 0,
      playerSpawnProtection: 0,
      aiDead: false,
      aiRespawnTimer: 0,
      aiSpawnProtection: 0,
      playerAttackCooldown: 0,
      aiAttackCooldown: 0,
      weaponAmmo: equippedDef.maxAmmo,
      inSafeZone: true,
      guardianHealth: bundle.guardian.maxHealth,
      guardianMaxHealth: bundle.guardian.maxHealth,
      guardianDefeated: false,
      wildlife: createInitialWildlife(mapId, newSeed),
      wildlifeKillsMatch: 0,
      tutorialStage: stage,
      tutorialStageReached: Math.max(state.tutorialStageReached, stage) as TutorialStageId,
      tutorialPaused: false,
      tutorialChecklist: {},
      playerHasLanded: true,
      nearbyPrompt: null,
      notifications: [
        {
          id: notifSeq++,
          message: `Tutorial Stage ${stage} started! Follow the guided objectives.`,
          tone: 'info',
          timestamp: Date.now(),
        },
      ],
      settings: { ...state.settings, selectedMap: 'jungle' },
      activeMenuModal: 'none',
    }));
  },

  setTutorialStage: (stage) => {
    set((state) => ({
      tutorialStage: stage,
      tutorialStageReached: Math.max(state.tutorialStageReached, stage) as TutorialStageId,
      tutorialPaused: false,
    }));
    persistStoreSnapshot(get(), true);
  },

  toggleTutorialPause: () =>
    set((state) => ({ tutorialPaused: !state.tutorialPaused })),

  completeTutorialStep: (stepKey) => {
    set((state) => {
      if (state.tutorialChecklist[stepKey]) return state;
      return {
        tutorialChecklist: { ...state.tutorialChecklist, [stepKey]: true },
      };
    });
  },

  finishTutorial: () => {
    const state = get();
    const bonusGranted = !state.tutorialCompleted;
    set({
      tutorialCompleted: true,
      tutorialStageReached: 6,
      hasExistingSave: true,
    });
    if (bonusGranted) {
      get().grantCoins(50, 'challenges', `tutorial:complete:${state.matchId}`, 'Tutorial Mastery');
    } else {
      persistStoreSnapshot(get(), true);
    }
    get().returnToMainMenu();
  },

  skipTutorial: () => {
    set({ hasExistingSave: true });
    persistStoreSnapshot(get(), true);
    get().returnToMainMenu();
  },

  startPracticeArena: (mapId) => {
    const curState = get();
    const chosenMap = mapId ?? curState.settings.selectedMap;
    const newSeed = createNextLayoutSeed(curState.matchId + 1, curState.layoutSeed);
    resetRuntimePositions(chosenMap, newSeed);
    runtimeState.playerLandedOnce = true;
    const bundle = getMapBundle(chosenMap, newSeed);
    const equippedDef = getEffectiveWeaponDef(
      curState.equippedWeapon,
      curState.weaponUpgrades[curState.equippedWeapon] ?? 1
    );
    set((state) => ({
      phase: 'playing',
      gameMode: 'practice',
      matchId: state.matchId + 1,
      layoutSeed: newSeed,
      outcome: null,
      timeRemaining: 9999,
      matchElapsed: 0,
      playerScore: 0,
      aiScore: 0,
      playerTreasures: [],
      aiTreasures: [],
      treasures: createInitialTreasures(chosenMap, newSeed),
      powerUps: createInitialPowerUps(chosenMap, newSeed),
      activePowerUp: null,
      solvedPuzzles: [],
      activePuzzleId: null,
      puzzleCodes: createRandomPuzzleCodes(),
      discoveredSecrets: [],
      activeEvent: 'none',
      eventTimer: 0,
      health: 100,
      aiHealth: 100,
      stamina: 100,
      oxygen: 100,
      invulnerableTimer: 0,
      playerDead: false,
      playerRespawnTimer: 0,
      playerSpawnProtection: 0,
      aiDead: false,
      aiRespawnTimer: 0,
      aiSpawnProtection: 0,
      playerAttackCooldown: 0,
      aiAttackCooldown: 0,
      weaponAmmo: equippedDef.maxAmmo,
      inSafeZone: true,
      guardianHealth: bundle.guardian.maxHealth,
      guardianMaxHealth: bundle.guardian.maxHealth,
      guardianDefeated: false,
      wildlife: createInitialWildlife(chosenMap, newSeed),
      wildlifeKillsMatch: 0,
      playerHasLanded: true,
      nearbyPrompt: null,
      notifications: [
        {
          id: notifSeq++,
          message: `Practice Arena (${bundle.config.title}) — Free exploration & combat training!`,
          tone: 'info',
          timestamp: Date.now(),
        },
      ],
      settings: { ...state.settings, selectedMap: chosenMap },
      activeMenuModal: 'none',
    }));
  },

  buyWeapon: (weaponId) => {
    const state = get();
    const def = getWeaponDef(weaponId);
    if (state.ownedWeapons.includes(weaponId)) {
      return { ok: false, reason: 'Already owned' };
    }
    if (state.coins < def.price) {
      return { ok: false, reason: 'Insufficient coins' };
    }

    const nextCoins = state.coins - def.price;
    const nextOwned: WeaponId[] = [...state.ownedWeapons, weaponId];
    const effective = getEffectiveWeaponDef(weaponId, state.weaponUpgrades[weaponId] ?? 1);
    const notif: NotificationItem = {
      id: notifSeq++,
      message: `Purchased & equipped ${def.name} (-${def.price} coins)!`,
      tone: 'coins',
      timestamp: Date.now(),
    };

    set({
      hasExistingSave: true,
      coins: nextCoins,
      ownedWeapons: nextOwned,
      equippedWeapon: weaponId,
      weaponAmmo: effective.maxAmmo,
      playerAttackCooldown: 0,
      notifications: [notif, ...state.notifications].slice(0, 5),
    });
    persistStoreSnapshot(get(), true);
    return { ok: true };
  },

  upgradeWeapon: (weaponId) => {
    const state = get();
    if (!state.ownedWeapons.includes(weaponId)) {
      return { ok: false, reason: 'Must own weapon first' };
    }
    const currentLevel = state.weaponUpgrades[weaponId] ?? 1;
    if (currentLevel >= MAX_WEAPON_UPGRADE) {
      return { ok: false, reason: 'Max upgrade reached' };
    }
    const cost = getWeaponUpgradeCost(weaponId, currentLevel);
    if (state.coins < cost) {
      return { ok: false, reason: 'Insufficient coins' };
    }
    const newLevel = currentLevel + 1;
    const nextUpgrades = { ...state.weaponUpgrades, [weaponId]: newLevel };
    const effective = getEffectiveWeaponDef(weaponId, newLevel);
    const notif: NotificationItem = {
      id: notifSeq++,
      message: `Upgraded ${effective.name} to Lv.${newLevel} (-${cost} coins)!`,
      tone: 'coins',
      timestamp: Date.now(),
    };
    set({
      hasExistingSave: true,
      coins: state.coins - cost,
      weaponUpgrades: nextUpgrades,
      weaponAmmo: state.equippedWeapon === weaponId ? effective.maxAmmo : state.weaponAmmo,
      notifications: [notif, ...state.notifications].slice(0, 5),
    });
    persistStoreSnapshot(get(), true);
    return { ok: true, newLevel };
  },

  equipWeapon: (weaponId) => {
    const state = get();
    if (!state.ownedWeapons.includes(weaponId)) return false;
    const def = getEffectiveWeaponDef(weaponId, state.weaponUpgrades[weaponId] ?? 1);
    set({
      hasExistingSave: true,
      equippedWeapon: weaponId,
      weaponAmmo: def.maxAmmo,
      playerAttackCooldown: 0,
    });
    persistStoreSnapshot(get(), true);
    return true;
  },

  refillAmmo: () => {
    const state = get();
    const def = getEffectiveWeaponDef(
      state.equippedWeapon,
      state.weaponUpgrades[state.equippedWeapon] ?? 1
    );
    if (def.maxAmmo !== null && state.weaponAmmo !== def.maxAmmo) {
      set({ weaponAmmo: def.maxAmmo });
    }
  },

  grantCoins: (amount, category, eventId, reasonLabel) => {
    if (amount <= 0) return false;
    const state = get();
    if (state.gameMode === 'practice') return false;
    if (state.awardedEventIds[eventId]) return false;

    const nextCoins = state.coins + amount;
    const nextTotal = state.totalCoinsEarned + amount;
    const nextAwarded = { ...state.awardedEventIds, [eventId]: true as const };
    const nextBreakdown: MatchCoinBreakdown = {
      ...state.matchCoinBreakdown,
      [category]: state.matchCoinBreakdown[category] + amount,
    };

    const nextNotifs = reasonLabel
      ? [
          {
            id: notifSeq++,
            message: `+${amount} Coins (${reasonLabel})`,
            tone: 'coins' as const,
            timestamp: Date.now(),
          },
          ...state.notifications,
        ].slice(0, 5)
      : state.notifications;

    set({
      hasExistingSave: true,
      coins: nextCoins,
      totalCoinsEarned: nextTotal,
      matchCoinsEarned: state.matchCoinsEarned + amount,
      matchCoinBreakdown: nextBreakdown,
      awardedEventIds: nextAwarded,
      notifications: nextNotifs,
    });
    persistStoreSnapshot(get(), true);
    return true;
  },

  startMatch: () => {
    const curState = get();
    const mapId = curState.settings.selectedMap;
    const newSeed = createNextLayoutSeed(curState.matchId + 1, curState.layoutSeed);
    resetRuntimePositions(mapId, newSeed);
    const bundle = getMapBundle(mapId, newSeed);
    const equippedDef = getEffectiveWeaponDef(
      curState.equippedWeapon,
      curState.weaponUpgrades[curState.equippedWeapon] ?? 1
    );
    set((state) => ({
      phase: 'character_intro',
      gameMode: 'match',
      matchId: state.matchId + 1,
      layoutSeed: newSeed,
      outcome: null,
      newlyUnlockedWorld: null,
      countdownValue: 3,
      timeRemaining: bundle.config.matchDurationSeconds,
      matchElapsed: 0,
      playerScore: 0,
      aiScore: 0,
      playerTreasures: [],
      aiTreasures: [],
      treasures: createInitialTreasures(mapId, newSeed),
      powerUps: createInitialPowerUps(mapId, newSeed),
      activePowerUp: null,
      solvedPuzzles: [],
      activePuzzleId: null,
      puzzleCodes: createRandomPuzzleCodes(),
      discoveredSecrets: [],
      activeEvent: 'none',
      eventTimer: 0,
      nextEventCooldown: state.settings.mapDifficulty === 'hard' ? 15 : 21,
      health: 100,
      aiHealth: 100,
      stamina: 100,
      oxygen: 100,
      invulnerableTimer: 0,
      playerDead: false,
      playerRespawnTimer: 0,
      playerSpawnProtection: 0,
      aiDead: false,
      aiRespawnTimer: 0,
      aiSpawnProtection: 0,
      playerAttackCooldown: 0,
      aiAttackCooldown: 0,
      weaponAmmo: equippedDef.maxAmmo,
      inSafeZone: false,
      guardianHealth: bundle.guardian.maxHealth,
      guardianMaxHealth: bundle.guardian.maxHealth,
      guardianDefeated: false,
      wildlife: createInitialWildlife(mapId, newSeed),
      wildlifeKillsMatch: 0,
      matchCoinsEarned: 0,
      matchCoinBreakdown: { treasures: 0, combat: 0, challenges: 0, matchBonus: 0 },
      awardedEventIds: {},
      playerKills: 0,
      aiKills: 0,
      damageDealt: 0,
      damageTaken: 0,
      hitsLanded: 0,
      combatBanner: null,
      combatBannerTimer: 0,
      playerHasLanded: false,
      nearbyPrompt: null,
      notifications: [],
      matchNewlyUnlocked: [],
      hasExistingSave: true,
      activeMenuModal: 'none',
    }));
    persistStoreSnapshot(get(), true);
  },

  skipCharacterIntro: () => {
    if (get().phase === 'character_intro') {
      set({ phase: 'intro' });
    }
  },

  beginCountdown: () => set({ phase: 'countdown', countdownValue: 3 }),
  setCountdownValue: (val) => set({ countdownValue: val }),
  startPlaying: () => set({ phase: 'playing' }),

  pauseGame: () => {
    const { phase } = get();
    if (phase === 'playing') {
      set({ phase: 'paused', activeMenuModal: 'none', activePuzzleId: null });
    }
  },

  resumeGame: () => {
    const { phase } = get();
    if (phase === 'paused') {
      set({ phase: 'playing', activeMenuModal: 'none' });
    }
  },

  returnToMainMenu: () => {
    const state = get();
    resetRuntimePositions(state.settings.selectedMap, state.layoutSeed);
    set({
      phase: 'menu',
      gameMode: 'match',
      outcome: null,
      activeMenuModal: 'none',
      activePuzzleId: null,
      nearbyPrompt: null,
      activeEvent: 'none',
      playerDead: false,
      aiDead: false,
    });
  },

  restartMatch: () => {
    const mode = get().gameMode;
    if (mode === 'practice') {
      get().startPracticeArena(get().settings.selectedMap);
    } else if (mode === 'tutorial') {
      get().startTutorial(1);
    } else {
      get().startMatch();
    }
  },

  setPlayerLanded: () => {
    if (!get().playerHasLanded) {
      set({ playerHasLanded: true });
    }
  },

  setNearbyPrompt: (prompt) => {
    if (get().nearbyPrompt !== prompt) {
      set({ nearbyPrompt: prompt });
    }
  },

  setInSafeZone: (inside) => {
    const state = get();
    runtimeState.playerInSafeZone = inside;
    if (state.inSafeZone !== inside) {
      set({ inSafeZone: inside });
    }
  },

  setOxygen: (oxygen) => {
    const clamped = Math.max(0, Math.min(100, oxygen));
    runtimeState.oxygen = clamped;
    if (Math.abs(get().oxygen - clamped) > 0.9 || clamped === 100 || clamped === 0) {
      set({ oxygen: clamped });
    }
  },

  claimTreasure: (treasureId, collector) => {
    const state = get();
    if (state.phase !== 'playing') return false;
    if (collector === 'player' && state.playerDead) return false;
    if (collector === 'ai' && state.aiDead) return false;

    const target = state.treasures.find((t) => t.id === treasureId);
    if (!target || target.collectedBy !== null || !target.unlocked || !target.spawned) {
      return false;
    }

    const updatedTreasures = state.treasures.map((t) =>
      t.id === treasureId
        ? { ...t, collectedBy: collector, collectedAt: state.matchElapsed }
        : t
    );

    const newPlayerScore =
      collector === 'player' ? state.playerScore + target.value : state.playerScore;
    const newAiScore =
      collector === 'ai' ? state.aiScore + target.value : state.aiScore;

    const tag = `[${target.rarity.toUpperCase()} +${target.value}] ${target.name}`;
    const newPlayerTreasures =
      collector === 'player' ? [...state.playerTreasures, tag] : state.playerTreasures;
    const newAiTreasures =
      collector === 'ai' ? [...state.aiTreasures, tag] : state.aiTreasures;

    if (collector === 'player') {
      runtimeState.tutorialProgressFlags.collectedTreasure = true;
    }

    const bundle = getMapBundle(state.settings.selectedMap);
    const winningScoreTarget = bundle.config.winningScoreTarget;
    const allSpawnedCollected = updatedTreasures
      .filter((t) => t.spawned)
      .every((t) => t.collectedBy !== null);

    const matchEndedByScore =
      state.gameMode === 'match' &&
      (newPlayerScore >= winningScoreTarget ||
        newAiScore >= winningScoreTarget ||
        allSpawnedCollected);

    let nextCoins = state.coins;
    let nextTotalEarned = state.totalCoinsEarned;
    let nextMatchCoins = state.matchCoinsEarned;
    const nextBreakdown = { ...state.matchCoinBreakdown };
    const nextAwarded = { ...state.awardedEventIds };

    let extraBonusCoins = 0;
    const bonusLabels: string[] = [];

    if (collector === 'player' && state.gameMode !== 'practice') {
      const tEventId = `match:${state.matchId}:treasure:${treasureId}`;
      if (!nextAwarded[tEventId]) {
        const reward = RARITY_COINS[target.rarity] ?? 10;
        nextAwarded[tEventId] = true;

        // Speed Loot Combo: consecutive relic within 22s
        if (state.matchElapsed - runtimeState.lastPlayerTreasureTime <= 22) {
          runtimeState.playerTreasureCombo = Math.min(4, runtimeState.playerTreasureCombo + 1);
          const comboCoins = 8 + runtimeState.playerTreasureCombo * 2;
          extraBonusCoins += comboCoins;
          bonusLabels.push(`Speed Loot x${runtimeState.playerTreasureCombo} +${comboCoins}`);
        } else {
          runtimeState.playerTreasureCombo = 1;
        }
        runtimeState.lastPlayerTreasureTime = state.matchElapsed;

        // Close Rival Snatch Bonus: claimed within 16m of active Rival
        if (state.gameMode === 'match' && !state.aiDead) {
          const distToRival = Math.hypot(
            target.position[0] - runtimeState.aiPos[0],
            target.position[2] - runtimeState.aiPos[2]
          );
          if (distToRival < 16) {
            extraBonusCoins += 15;
            bonusLabels.push('Rival Snatch +15');
          }
        }

        const totalTreasureCoins = reward + extraBonusCoins;
        nextCoins += totalTreasureCoins;
        nextTotalEarned += totalTreasureCoins;
        nextMatchCoins += totalTreasureCoins;
        nextBreakdown.treasures += totalTreasureCoins;
      }
    }

    let nextCareer = state.careerStats;
    const newly: AchievementId[] = [...state.matchNewlyUnlocked];
    if (collector === 'player' && state.gameMode === 'match') {
      nextCareer = {
        ...state.careerStats,
        totalTreasuresCollected: state.careerStats.totalTreasuresCollected + 1,
        rareOrHigherCollected:
          state.careerStats.rareOrHigherCollected + (target.rarity !== 'common' ? 1 : 0),
        legendaryCollected:
          state.careerStats.legendaryCollected +
          (target.rarity === 'legendary' || target.rarity === 'mythic' ? 1 : 0),
        unlockedAchievements: [...state.careerStats.unlockedAchievements],
      };
      if (!nextCareer.unlockedAchievements.includes('first_treasure')) {
        nextCareer.unlockedAchievements.push('first_treasure');
        newly.push('first_treasure');
      }
      if (
        (target.rarity === 'legendary' || target.rarity === 'mythic') &&
        !nextCareer.unlockedAchievements.includes('legendary_hunter')
      ) {
        nextCareer.unlockedAchievements.push('legendary_hunter');
        newly.push('legendary_hunter');
      }
    }

    const coinNote =
      collector === 'player' && state.gameMode !== 'practice'
        ? ` (+${(RARITY_COINS[target.rarity] ?? 10) + extraBonusCoins} Coins${
            bonusLabels.length > 0 ? ` · ${bonusLabels.join(', ')}` : ''
          })`
        : '';
    const msg =
      collector === 'player'
        ? `Claimed ${target.name} (+${target.value} pts)${coinNote}!`
        : `Rival claimed ${target.name} (+${target.value} pts)!`;

    const newNotif: NotificationItem = {
      id: notifSeq++,
      message: msg,
      tone: collector === 'player' ? 'player' : 'ai',
      timestamp: Date.now(),
    };

    const nextNotifs: NotificationItem[] = [newNotif, ...state.notifications];

    // Match-point tension banner
    let nextBanner = state.combatBanner;
    let nextBannerTimer = state.combatBannerTimer;
    if (state.gameMode === 'match' && !matchEndedByScore) {
      if (
        collector === 'player' &&
        newPlayerScore >= winningScoreTarget - 2 &&
        !runtimeState.matchPointPlayerAnnounced
      ) {
        runtimeState.matchPointPlayerAnnounced = true;
        const rem = Math.max(1, winningScoreTarget - newPlayerScore);
        nextBanner = `FINAL STRETCH · ONLY ${rem} PT${rem === 1 ? '' : 'S'} TO WIN!`;
        nextBannerTimer = 3.5;
      } else if (
        collector === 'ai' &&
        newAiScore >= winningScoreTarget - 2 &&
        !runtimeState.matchPointAiAnnounced
      ) {
        runtimeState.matchPointAiAnnounced = true;
        const rem = Math.max(1, winningScoreTarget - newAiScore);
        nextBanner = `ALERT · RIVAL NEEDS ${rem} PT${rem === 1 ? '' : 'S'} TO WIN!`;
        nextBannerTimer = 3.5;
      }
    }

    set({
      treasures: updatedTreasures,
      playerScore: newPlayerScore,
      aiScore: newAiScore,
      playerTreasures: newPlayerTreasures,
      aiTreasures: newAiTreasures,
      coins: nextCoins,
      totalCoinsEarned: nextTotalEarned,
      matchCoinsEarned: nextMatchCoins,
      matchCoinBreakdown: nextBreakdown,
      awardedEventIds: nextAwarded,
      careerStats: nextCareer,
      matchNewlyUnlocked: newly,
      combatBanner: nextBanner,
      combatBannerTimer: nextBannerTimer,
      notifications: nextNotifs.slice(0, 5),
    });

    if (matchEndedByScore) {
      const outcome: MatchOutcome =
        newPlayerScore >= winningScoreTarget
          ? 'victory'
          : newAiScore >= winningScoreTarget
            ? 'defeat'
            : newPlayerScore > newAiScore
              ? 'victory'
              : newAiScore > newPlayerScore
                ? 'defeat'
                : 'draw';
      get().endMatch(outcome);
      return true;
    }

    if (collector === 'player' && state.gameMode !== 'practice') {
      persistStoreSnapshot(get(), true);
    }

    return true;
  },

  openPuzzle: (puzzleId) => {
    const state = get();
    if (state.phase !== 'playing' || state.playerDead || state.solvedPuzzles.includes(puzzleId)) {
      return;
    }
    if (document.pointerLockElement) document.exitPointerLock?.();
    set({
      activePuzzleId: puzzleId,
      puzzleCodes: {
        ...state.puzzleCodes,
        [puzzleId]: generateCodeForPuzzle(puzzleId),
      },
    });
  },

  closePuzzle: () => set({ activePuzzleId: null }),

  solvePuzzle: (puzzleId, by = 'player') => {
    const state = get();
    if (state.solvedPuzzles.includes(puzzleId)) return;

    const updatedSolved = [...state.solvedPuzzles, puzzleId];

    const updatedTreasures = state.treasures.map((t) =>
      t.lockedByPuzzleId === puzzleId ? { ...t, unlocked: true } : t
    );

    if (by === 'ai') {
      const notif: NotificationItem = {
        id: notifSeq++,
        message: 'Rival cracked an ancient puzzle lock — sealed relic is open!',
        tone: 'ai',
        timestamp: Date.now(),
      };
      set({
        solvedPuzzles: updatedSolved,
        treasures: updatedTreasures,
        notifications: [notif, ...state.notifications].slice(0, 5),
      });
      return;
    }

    const nextCareer: PlayerCareerStats = {
      ...state.careerStats,
      puzzlesSolved: state.careerStats.puzzlesSolved + (state.gameMode === 'match' ? 1 : 0),
      unlockedAchievements: [...state.careerStats.unlockedAchievements],
    };
    const newly = [...state.matchNewlyUnlocked];
    if (!nextCareer.unlockedAchievements.includes('puzzle_master')) {
      nextCareer.unlockedAchievements.push('puzzle_master');
      newly.push('puzzle_master');
    }

    const notif: NotificationItem = {
      id: notifSeq++,
      message: 'Ancient mechanism unlocked! Sealed relic claimable (+45 Coins).',
      tone: 'secret',
      timestamp: Date.now(),
    };

    set({
      solvedPuzzles: updatedSolved,
      treasures: updatedTreasures,
      activePuzzleId: null,
      careerStats: nextCareer,
      matchNewlyUnlocked: newly,
      notifications: [notif, ...state.notifications].slice(0, 5),
    });

    get().grantCoins(45, 'challenges', `match:${state.matchId}:puzzle:${puzzleId}`, 'Cipher Solved');
  },

  discoverSecret: (secretId, by = 'player') => {
    const state = get();
    if (state.discoveredSecrets.includes(secretId)) return;
    const bundle = getMapBundle(state.settings.selectedMap);
    const sec = bundle.secrets.find((s) => s.id === secretId);
    if (!sec) return;

    const updatedTreasures = state.treasures.map((t) =>
      t.id === sec.bonusTreasureId ? { ...t, spawned: true, unlocked: true } : t
    );

    if (by === 'ai') {
      const notif: NotificationItem = {
        id: notifSeq++,
        message: `Rival discovered ${sec.name}!`,
        tone: 'ai',
        timestamp: Date.now(),
      };
      set({
        discoveredSecrets: [...state.discoveredSecrets, secretId],
        treasures: updatedTreasures,
        notifications: [notif, ...state.notifications].slice(0, 5),
      });
      return;
    }

    const nextCareer: PlayerCareerStats = {
      ...state.careerStats,
      secretsDiscovered: state.careerStats.secretsDiscovered + (state.gameMode === 'match' ? 1 : 0),
      unlockedAchievements: [...state.careerStats.unlockedAchievements],
    };
    const newly = [...state.matchNewlyUnlocked];
    if (!nextCareer.unlockedAchievements.includes('secret_explorer')) {
      nextCareer.unlockedAchievements.push('secret_explorer');
      newly.push('secret_explorer');
    }

    const notif: NotificationItem = {
      id: notifSeq++,
      message: `Secret Discovered: ${sec.name}! (+30 Coins)`,
      tone: 'secret',
      timestamp: Date.now(),
    };

    set({
      discoveredSecrets: [...state.discoveredSecrets, secretId],
      treasures: updatedTreasures,
      careerStats: nextCareer,
      matchNewlyUnlocked: newly,
      notifications: [notif, ...state.notifications].slice(0, 5),
    });

    get().grantCoins(30, 'challenges', `match:${state.matchId}:secret:${secretId}`, 'Secret Found');
  },

  collectPowerUp: (powerUpId) => {
    const state = get();
    if (state.phase !== 'playing' || state.playerDead) return null;
    const target = state.powerUps.find((p) => p.id === powerUpId);
    if (!target || !target.available) return null;

    runtimeState.tutorialProgressFlags.usedDetector = true;

    const updated = state.powerUps.map((p) =>
      p.id === powerUpId ? { ...p, available: false, respawnTimer: 32 } : p
    );

    const nextCareer = {
      ...state.careerStats,
      powerUpsUsed: state.careerStats.powerUpsUsed + 1,
    };

    const newNotif: NotificationItem = {
      id: notifSeq++,
      message: `${target.label} activated (${target.duration}s)`,
      tone: 'powerup',
      timestamp: Date.now(),
    };

    set({
      powerUps: updated,
      activePowerUp: {
        type: target.type,
        remaining: target.duration,
        duration: target.duration,
      },
      careerStats: nextCareer,
      notifications: [newNotif, ...state.notifications].slice(0, 5),
    });
    persistStoreSnapshot(get(), true);
    return target.type;
  },

  tickPowerUps: (dt) => {
    const state = get();
    if (state.phase !== 'playing') return;

    let powerUpsChanged = false;
    const nextPowerUps = state.powerUps.map((p) => {
      if (!p.available) {
        const nextTimer = p.respawnTimer - dt;
        powerUpsChanged = true;
        if (nextTimer <= 0) {
          return { ...p, available: true, respawnTimer: 0 };
        }
        return { ...p, respawnTimer: nextTimer };
      }
      return p;
    });

    let nextActive = state.activePowerUp;
    let activeChanged = false;
    if (nextActive) {
      const rem = nextActive.remaining - dt;
      activeChanged = true;
      nextActive = rem > 0 ? { ...nextActive, remaining: rem } : null;
    }

    const nextInvuln = Math.max(0, state.invulnerableTimer - dt);
    if (powerUpsChanged || activeChanged || nextInvuln !== state.invulnerableTimer) {
      set({
        powerUps: powerUpsChanged ? nextPowerUps : state.powerUps,
        activePowerUp: activeChanged ? nextActive : state.activePowerUp,
        invulnerableTimer: nextInvuln,
      });
    }
  },

  tickCombatAndRespawns: (dt) => {
    const state = get();
    if (state.phase !== 'playing') return;

    runtimeState.timeOfDay = (runtimeState.timeOfDay + dt / 120) % 1;

    let changed = false;
    const updates: Partial<GameStoreState> = {};

    if (state.playerAttackCooldown > 0) {
      updates.playerAttackCooldown = Math.max(0, state.playerAttackCooldown - dt);
      changed = true;
    }
    if (state.aiAttackCooldown > 0) {
      updates.aiAttackCooldown = Math.max(0, state.aiAttackCooldown - dt);
      changed = true;
    }
    if (state.playerSpawnProtection > 0) {
      updates.playerSpawnProtection = Math.max(0, state.playerSpawnProtection - dt);
      changed = true;
    }
    if (state.aiSpawnProtection > 0) {
      updates.aiSpawnProtection = Math.max(0, state.aiSpawnProtection - dt);
      changed = true;
    }
    if (state.combatBannerTimer > 0) {
      const rem = Math.max(0, state.combatBannerTimer - dt);
      updates.combatBannerTimer = rem;
      if (rem <= 0) updates.combatBanner = null;
      changed = true;
    }

    // Wildlife respawn ticking
    const bundle = getMapBundle(state.settings.selectedMap);
    let wildlifeRespawned = false;
    const nextWildlife = state.wildlife.map((w) => {
      if (!w.dead) return w;
      const rem = w.respawnTimer - dt;
      wildlifeRespawned = true;
      if (rem <= 0) {
        const spawnDef = bundle.wildlifeSpawns.find((d) => d.id === w.id);
        const resetPos: [number, number, number] = spawnDef
          ? [...spawnDef.position]
          : [...w.pos];
        runtimeState.wildlifePositions[w.id] = resetPos;
        return {
          ...w,
          dead: false,
          health: w.maxHealth,
          respawnTimer: 0,
          pos: resetPos,
        };
      }
      return { ...w, respawnTimer: rem };
    });
    if (wildlifeRespawned) {
      updates.wildlife = nextWildlife;
      changed = true;
    }

    // Player Respawn Timer
    if (state.playerDead) {
      const rem = state.playerRespawnTimer - dt;
      changed = true;
      if (rem <= 0) {
        const pSpawn = bundle.config.playerSpawn;
        const groundY = getTerrainHeight(pSpawn[0], pSpawn[2], state.settings.selectedMap) + 0.92;
        runtimeState.playerPos[0] = pSpawn[0];
        runtimeState.playerPos[1] = groundY;
        runtimeState.playerPos[2] = pSpawn[2];
        runtimeState.playerVel[0] = 0;
        runtimeState.playerVel[1] = 0;
        runtimeState.playerVel[2] = 0;
        runtimeState.oxygen = 100;
        runtimeState.playerNeedsTeleport = true;

        updates.playerDead = false;
        updates.playerRespawnTimer = 0;
        updates.health = state.maxHealth;
        updates.stamina = state.maxStamina;
        updates.oxygen = 100;
        updates.playerSpawnProtection = 3.0;
        updates.weaponAmmo = getEffectiveWeaponDef(
          state.equippedWeapon,
          state.weaponUpgrades[state.equippedWeapon] ?? 1
        ).maxAmmo;
        updates.combatBanner = 'RESPAWNED — 3s Protection Active!';
        updates.combatBannerTimer = 2.6;
        updates.notifications = [
          {
            id: notifSeq++,
            message: 'Respawned at Camp with full health & 3s spawn protection!',
            tone: 'info' as const,
            timestamp: Date.now(),
          },
          ...state.notifications,
        ].slice(0, 5);
      } else {
        updates.playerRespawnTimer = rem;
      }
    }

    // AI Respawn Timer
    if (state.aiDead) {
      const rem = state.aiRespawnTimer - dt;
      changed = true;
      if (rem <= 0) {
        const aSpawn = bundle.config.aiSpawn;
        const groundY = getTerrainHeight(aSpawn[0], aSpawn[2], state.settings.selectedMap) + 1.0;
        runtimeState.aiPos[0] = aSpawn[0];
        runtimeState.aiPos[1] = groundY;
        runtimeState.aiPos[2] = aSpawn[2];
        runtimeState.aiVel[0] = 0;
        runtimeState.aiVel[1] = 0;
        runtimeState.aiVel[2] = 0;
        runtimeState.aiNeedsTeleport = true;

        updates.aiDead = false;
        updates.aiRespawnTimer = 0;
        updates.aiHealth = state.aiMaxHealth;
        updates.aiSpawnProtection = 3.0;
        updates.notifications = [
          {
            id: notifSeq++,
            message: 'AI Rival respawned and resumed the hunt!',
            tone: 'ai' as const,
            timestamp: Date.now(),
          },
          ...(updates.notifications ?? state.notifications),
        ].slice(0, 5);
      } else {
        updates.aiRespawnTimer = rem;
      }
    }

    if (changed) {
      set(updates);
    }
  },

  triggerDynamicEvent: (event) => {
    const state = get();
    const mapId = state.settings.selectedMap;
    const labels: Record<DynamicEventType, string> = {
      none: '',
      fog: 'Dense Fog Bank rolls in — vision obscured (-10% speed)!',
      rain: 'Sudden Rainstorm! Visibility drops & slick ground slows movement (-15%)!',
      sandstorm: 'Blinding Sandstorm sweeps the dunes (-22% speed, heavy wind)!',
      snowstorm: 'Howling Blizzard strikes! Freezing wind & low visibility (-20% speed)!',
      eruption: 'Volcanic Eruption! Ash haze (-14% speed) & falling magma rocks!',
      golden_treasure: 'Golden Surge! Bonus Legendary Relic spawned near the Bridge!',
      earthquake: 'Tectonic Tremor! Unsteady ground (-12% speed) & falling rocks!',
      night: 'Solar Eclipse Twilight descends — vision reduced!',
    };

    let nextTreasures = state.treasures;
    if (event === 'golden_treasure') {
      const exists = state.treasures.some((t) => t.id === 'treasure-event-bonus');
      if (!exists) {
        const bundle = getMapBundle(mapId, state.layoutSeed);
        const bx = bundle.bridgeCenterX;
        const bz = bundle.bridgeZ + 10;
        const bonusY = getTerrainHeight(bx - 16, bz, mapId, state.layoutSeed) + 1.3;
        nextTreasures = [
          ...state.treasures,
          {
            id: 'treasure-event-bonus',
            name: 'Celestial Golden Chest',
            description: 'Temporary golden event treasure.',
            position: [bx - 16, bonusY, bz],
            value: 4,
            rarity: 'legendary',
            accentColor: '#fde047',
            shape: 'crown',
            collectedBy: null,
            collectedAt: null,
            unlocked: true,
            spawned: true,
            isChest: true,
          },
        ];
      }
    }

    if (event === 'earthquake' || event === 'eruption') {
      runtimeState.shakeIntensity = 0.5;
    }

    const notif: NotificationItem = {
      id: notifSeq++,
      message: labels[event],
      tone: 'event',
      timestamp: Date.now(),
    };

    set({
      activeEvent: event,
      eventTimer: event === 'earthquake' || event === 'eruption' ? 16 : 26,
      treasures: nextTreasures,
      notifications: [notif, ...state.notifications].slice(0, 5),
    });
  },

  tickMatchTimer: (dt) => {
    const state = get();
    if (state.phase !== 'playing') return;

    const nextElapsed = state.matchElapsed + dt;
    let nextEvent = state.activeEvent;
    let nextEventTimer = state.eventTimer;
    let nextCooldown = state.nextEventCooldown;

    // Run dynamic weather events in both Match and Practice Arena (keep Tutorial calm)
    if (state.gameMode !== 'tutorial') {
      if (nextEvent !== 'none') {
        nextEventTimer -= dt;
        if (nextEventTimer <= 0) {
          nextEvent = 'none';
          nextEventTimer = 0;
          nextCooldown = state.settings.mapDifficulty === 'hard' ? 18 : 26;
        }
      } else {
        nextCooldown -= dt;
        if (nextCooldown <= 0) {
          const mapId = state.settings.selectedMap;
          const biomeWeather: DynamicEventType =
            mapId === 'desert'
              ? 'sandstorm'
              : mapId === 'frozen'
                ? 'snowstorm'
                : mapId === 'volcanic'
                  ? 'eruption'
                  : 'rain';
          // Weighted toward sudden atmospheric/visibility storms + fog
          const pool: DynamicEventType[] =
            state.gameMode === 'practice'
              ? ['fog', 'rain', biomeWeather, 'fog', biomeWeather]
              : [
                  'fog',
                  'fog',
                  'rain',
                  biomeWeather,
                  biomeWeather,
                  'night',
                  'earthquake',
                  'golden_treasure',
                ];
          const chosen = pool[Math.floor(Math.random() * pool.length)];
          get().triggerDynamicEvent(chosen);
          return;
        }
      }
    }

    if (state.gameMode !== 'match') {
      set({
        matchElapsed: nextElapsed,
        activeEvent: nextEvent,
        eventTimer: nextEventTimer,
        nextEventCooldown: nextCooldown,
      });
      return;
    }

    const nextRemaining = Math.max(0, state.timeRemaining - dt);

    if (nextRemaining <= 0) {
      const outcome: MatchOutcome =
        state.playerScore > state.aiScore
          ? 'victory'
          : state.aiScore > state.playerScore
            ? 'defeat'
            : 'draw';

      get().endMatch(outcome);
      return;
    }

    set({
      timeRemaining: nextRemaining,
      matchElapsed: nextElapsed,
      activeEvent: nextEvent,
      eventTimer: nextEventTimer,
      nextEventCooldown: nextCooldown,
    });
  },

  damagePlayer: (amount, reason, byAI = false) => {
    const state = get();
    if (
      state.phase !== 'playing' ||
      state.playerDead ||
      state.playerSpawnProtection > 0 ||
      state.invulnerableTimer > 0
    ) {
      return;
    }
    if (byAI && state.inSafeZone) return;

    const modeMult = state.gameMode === 'tutorial' ? 0.35 : state.gameMode === 'practice' ? 0.5 : 1.0;
    const mapMult = byAI
      ? 1.0
      : state.settings.mapDifficulty === 'hard'
        ? 1.35
        : state.settings.mapDifficulty === 'easy'
          ? 0.65
          : 1.0;
    const finalDmg = Math.max(1, Math.round(amount * mapMult * modeMult));

    if (state.activePowerUp?.type === 'shield') {
      const notif: NotificationItem = {
        id: notifSeq++,
        message: `Shield absorbed ${reason}!`,
        tone: 'powerup',
        timestamp: Date.now(),
      };
      set({
        invulnerableTimer: 0.9,
        notifications: [notif, ...state.notifications].slice(0, 5),
      });
      return;
    }

    const nextHealth = Math.max(0, state.health - finalDmg);
    runtimeState.shakeIntensity = 0.42;
    runtimeState.hitFlash = 1.0;
    if (reason !== 'Drowning' && reason !== 'Molten Lava') {
      runtimeState.lastCombatAt = performance.now();
    }
    pushDamagePopup(runtimeState.playerPos, finalDmg, 'player');

    if (nextHealth <= 0) {
      const notif: NotificationItem = {
        id: notifSeq++,
        message: `Defeated by ${reason}! Respawning at Camp...`,
        tone: 'warning',
        timestamp: Date.now(),
      };
      set({
        health: 0,
        playerDead: true,
        playerRespawnTimer: 3.5,
        aiKills: byAI ? state.aiKills + 1 : state.aiKills,
        damageTaken: state.damageTaken + finalDmg,
        combatBanner: `YOU WERE DEFEATED BY ${reason.toUpperCase()}!`,
        combatBannerTimer: 3.2,
        notifications: [notif, ...state.notifications].slice(0, 5),
      });
    } else {
      const notif: NotificationItem = {
        id: notifSeq++,
        message: `-${finalDmg} HP (${reason})`,
        tone: 'warning',
        timestamp: Date.now(),
      };
      set({
        health: nextHealth,
        damageTaken: state.damageTaken + finalDmg,
        invulnerableTimer: byAI ? 0.25 : 0.9,
        notifications: [notif, ...state.notifications].slice(0, 5),
      });
    }
  },

  damageAI: (amount, weaponId) => {
    const state = get();
    if (state.phase !== 'playing' || state.aiDead || state.aiSpawnProtection > 0) {
      return false;
    }
    const finalDmg = Math.max(1, Math.round(amount));
    const nextAiHp = Math.max(0, state.aiHealth - finalDmg);
    pushDamagePopup(runtimeState.aiPos, finalDmg, 'ai');
    runtimeState.tutorialProgressFlags.attacked = true;
    runtimeState.lastCombatAt = performance.now();
    runtimeState.hitMarkerTimer = 0.24;
    runtimeState.hitMarkerCrit = nextAiHp <= 0;

    const weaponName = getWeaponDef(weaponId).name;

    if (nextAiHp <= 0) {
      const nextKills = state.playerKills + 1;
      const notif: NotificationItem = {
        id: notifSeq++,
        message: `Rival defeated with ${weaponName}! (+50 Coins)`,
        tone: 'combat',
        timestamp: Date.now(),
      };
      set({
        aiHealth: 0,
        aiDead: true,
        aiRespawnTimer: 4.0,
        playerKills: nextKills,
        damageDealt: state.damageDealt + finalDmg,
        hitsLanded: state.hitsLanded + 1,
        combatBanner: 'RIVAL DEFEATED! (+50 COINS)',
        combatBannerTimer: 3.0,
        notifications: [notif, ...state.notifications].slice(0, 5),
      });
      get().grantCoins(50, 'combat', `match:${state.matchId}:rival_ko:${nextKills}`, 'Rival KO');
      return true;
    } else {
      set({
        aiHealth: nextAiHp,
        damageDealt: state.damageDealt + finalDmg,
        hitsLanded: state.hitsLanded + 1,
      });
      return true;
    }
  },

  damageGuardian: (amount, by = 'player') => {
    const state = get();
    if (state.phase !== 'playing' || state.guardianDefeated || runtimeState.guardianDead) {
      return false;
    }
    const finalDmg = Math.max(1, Math.round(amount));
    const nextHp = Math.max(0, state.guardianHealth - finalDmg);
    runtimeState.guardianHealth = nextHp;
    if (by === 'player') {
      runtimeState.tutorialProgressFlags.attacked = true;
      runtimeState.lastCombatAt = performance.now();
      runtimeState.hitMarkerTimer = 0.26;
      runtimeState.hitMarkerCrit = true;
    }
    pushDamagePopup(runtimeState.guardianPos, finalDmg, 'guardian');

    if (nextHp <= 0) {
      runtimeState.guardianDead = true;
      const bundle = getMapBundle(state.settings.selectedMap);
      const updatedTreasures = state.treasures.map((t) =>
        t.id === bundle.guardian.protectsTreasureId ? { ...t, unlocked: true } : t
      );

      const notif: NotificationItem = {
        id: notifSeq++,
        message:
          by === 'player'
            ? `${bundle.guardian.name} defeated! Guardian Heart Chest unsealed (+${bundle.guardian.rewardCoins} Coins)!`
            : `Rival vanquished ${bundle.guardian.name} and unsealed the Guardian Heart Chest!`,
        tone: by === 'player' ? 'combat' : 'ai',
        timestamp: Date.now(),
      };

      set({
        guardianHealth: 0,
        guardianDefeated: true,
        treasures: updatedTreasures,
        damageDealt: by === 'player' ? state.damageDealt + finalDmg : state.damageDealt,
        hitsLanded: by === 'player' ? state.hitsLanded + 1 : state.hitsLanded,
        combatBanner: `${bundle.guardian.name.toUpperCase()} VANQUISHED!`,
        combatBannerTimer: 3.5,
        notifications: [notif, ...state.notifications].slice(0, 5),
      });
      if (by === 'player') {
        get().grantCoins(
          bundle.guardian.rewardCoins,
          'challenges',
          `match:${state.matchId}:guardian`,
          'Guardian Slain'
        );
      }
      return true;
    }

    set({
      guardianHealth: nextHp,
      damageDealt: by === 'player' ? state.damageDealt + finalDmg : state.damageDealt,
      hitsLanded: by === 'player' ? state.hitsLanded + 1 : state.hitsLanded,
    });
    return true;
  },

  damageWildlife: (animalId, amount, by = 'player') => {
    const state = get();
    if (state.phase !== 'playing') return false;
    const target = state.wildlife.find((w) => w.id === animalId);
    if (!target || target.dead) return false;

    const finalDmg = Math.max(1, Math.round(amount));
    const nextHp = Math.max(0, target.health - finalDmg);
    const hitPos = runtimeState.wildlifePositions[animalId] ?? target.pos;
    pushDamagePopup(hitPos, finalDmg, 'wildlife');

    if (by === 'player') {
      runtimeState.tutorialProgressFlags.attacked = true;
      runtimeState.lastCombatAt = performance.now();
      runtimeState.hitMarkerTimer = 0.22;
      runtimeState.hitMarkerCrit = nextHp <= 0;
    }

    const bundle = getMapBundle(state.settings.selectedMap);
    const def = bundle.wildlifeSpawns.find((d) => d.id === animalId);

    if (nextHp <= 0) {
      const nextWildlife = state.wildlife.map((w) =>
        w.id === animalId ? { ...w, health: 0, dead: true, respawnTimer: 26 } : w
      );
      const nextKillsMatch = state.wildlifeKillsMatch + (by === 'player' ? 1 : 0);
      const nextTotalWildlife = state.careerStats.wildlifeDefeated + (by === 'player' ? 1 : 0);
      const nextUnlockedAch = [...state.careerStats.unlockedAchievements];
      const newly = [...state.matchNewlyUnlocked];
      if (by === 'player' && nextTotalWildlife >= 5 && !nextUnlockedAch.includes('wildlife_survivor')) {
        nextUnlockedAch.push('wildlife_survivor');
        newly.push('wildlife_survivor');
      }

      const notif: NotificationItem = {
        id: notifSeq++,
        message:
          by === 'player'
            ? `Defeated ${def?.name ?? 'Wild Predator'}! (+${def?.rewardCoins ?? 20} Coins)`
            : `AI Rival defeated ${def?.name ?? 'Wild Predator'}.`,
        tone: 'combat',
        timestamp: Date.now(),
      };

      set({
        wildlife: nextWildlife,
        wildlifeKillsMatch: nextKillsMatch,
        damageDealt: by === 'player' ? state.damageDealt + finalDmg : state.damageDealt,
        hitsLanded: by === 'player' ? state.hitsLanded + 1 : state.hitsLanded,
        careerStats: {
          ...state.careerStats,
          wildlifeDefeated: nextTotalWildlife,
          unlockedAchievements: nextUnlockedAch,
        },
        matchNewlyUnlocked: newly,
        notifications: [notif, ...state.notifications].slice(0, 5),
      });

      if (by === 'player') {
        get().grantCoins(
          def?.rewardCoins ?? 20,
          'combat',
          `match:${state.matchId}:wildlife:${animalId}:${nextKillsMatch}`,
          def?.name ?? 'Wildlife Hunt'
        );
      }
      return true;
    }

    set({
      wildlife: state.wildlife.map((w) =>
        w.id === animalId ? { ...w, health: nextHp } : w
      ),
      damageDealt: by === 'player' ? state.damageDealt + finalDmg : state.damageDealt,
      hitsLanded: by === 'player' ? state.hitsLanded + 1 : state.hitsLanded,
    });
    return true;
  },

  setPlayerAttackCooldown: (cd, consumeAmmo = false) => {
    const state = get();
    if (cd > 0.05) runtimeState.tutorialProgressFlags.attacked = true;
    set({
      playerAttackCooldown: cd,
      weaponAmmo:
        consumeAmmo && state.weaponAmmo !== null ? Math.max(0, state.weaponAmmo - 1) : state.weaponAmmo,
    });
  },

  setAIAttackCooldown: (cd) => set({ aiAttackCooldown: cd }),

  setPlayerStats: (health, stamina) => {
    const state = get();
    if (state.playerDead) return;
    if (Math.abs(state.health - health) > 0.25 || Math.abs(state.stamina - stamina) > 0.4) {
      set({ health, stamina });
    }
  },

  healPlayer: (amount) => {
    const state = get();
    if (state.playerDead || amount <= 0) return;
    const nextHp = Math.min(state.maxHealth, state.health + amount);
    if (nextHp !== state.health) {
      set({ health: nextHp });
    }
  },

  grantDodgeInvuln: (duration) => {
    const state = get();
    if (duration > state.invulnerableTimer) {
      set({ invulnerableTimer: duration });
    }
  },

  pushNotification: (message, tone) =>
    set((state) => ({
      notifications: [
        { id: notifSeq++, message, tone, timestamp: Date.now() },
        ...state.notifications,
      ].slice(0, 5),
    })),

  endMatch: (outcome) => {
    const state = get();
    if (state.phase === 'ended') return;
    if (state.gameMode !== 'match') {
      get().returnToMainMenu();
      return;
    }

    if (outcome) {
      get().grantCoins(
        getMatchBonusCoins(outcome),
        'matchBonus',
        `match:${state.matchId}:end`,
        outcome === 'victory' ? 'Victory Bonus' : 'Match Reward'
      );
    }

    const fresh = get();
    const currentMap = fresh.settings.selectedMap;
    const res = recordMatchResult(
      outcome,
      fresh.playerScore,
      fresh.matchElapsed,
      fresh.settings.aiDifficulty,
      fresh.careerStats
    );

    const nextCompleted = [...fresh.completedWorlds];
    const nextUnlocked = [...fresh.unlockedWorlds];
    let newlyUnlockedWorld: MapId | null = null;

    if (outcome === 'victory') {
      if (!nextCompleted.includes(currentMap)) nextCompleted.push(currentMap);
      const nextWorld = getNextWorldId(currentMap);
      if (nextWorld && !nextUnlocked.includes(nextWorld)) {
        nextUnlocked.push(nextWorld);
        newlyUnlockedWorld = nextWorld;
      }
    }

    const newly = [...fresh.matchNewlyUnlocked];
    res.unlocked.forEach((a) => {
      if (!newly.includes(a)) newly.push(a);
    });
    if (
      WORLD_ORDER.every((w) => nextUnlocked.includes(w)) &&
      !res.nextStats.unlockedAchievements.includes('world_conqueror')
    ) {
      res.nextStats.unlockedAchievements.push('world_conqueror');
      if (!newly.includes('world_conqueror')) newly.push('world_conqueror');
    }

    const prevBest = fresh.bestScoresByWorld[currentMap] ?? 0;
    const nextBestScores = {
      ...fresh.bestScoresByWorld,
      [currentMap]: Math.max(prevBest, fresh.playerScore),
    };

    const record: MatchRecord = {
      id: `m-${fresh.matchId}-${Date.now()}`,
      dateIso: new Date().toISOString(),
      mapId: currentMap,
      outcome: outcome ?? 'draw',
      playerScore: fresh.playerScore,
      aiScore: fresh.aiScore,
      durationSeconds: Math.round(fresh.matchElapsed),
      coinsEarned: fresh.matchCoinsEarned,
    };

    set({
      phase: 'ended',
      outcome,
      hasExistingSave: true,
      careerStats: res.nextStats,
      unlockedWorlds: nextUnlocked,
      completedWorlds: nextCompleted,
      bestScoresByWorld: nextBestScores,
      matchRecords: [record, ...fresh.matchRecords].slice(0, 20),
      newlyUnlockedWorld,
      matchNewlyUnlocked: newly,
    });
    persistStoreSnapshot(get(), true);
  },
}));

export function getAIWeaponIdForCurrentSettings(): WeaponId {
  return getAIWeaponForDifficulty(useGameStore.getState().settings.aiDifficulty);
}
