export type GamePhase =
  | 'menu'
  | 'character_intro'
  | 'intro'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'ended';

export type GameMode = 'match' | 'tutorial' | 'practice';

export type MatchOutcome = 'victory' | 'defeat' | 'draw' | null;

export type AIDifficulty = 'easy' | 'normal' | 'hard';
export type MapDifficulty = 'easy' | 'normal' | 'hard';
export type MapId = 'jungle' | 'desert' | 'frozen' | 'volcanic' | 'ancient';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';
export type TextureQuality = 'low' | 'medium' | 'high';
export type ViewDistancePreset = 'near' | 'medium' | 'far' | 'ultra';

export type PowerUpType = 'speed' | 'detector' | 'shield';
export type TreasureRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type WeaponRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type WeaponId =
  | 'wooden_sword'
  | 'iron_sword'
  | 'battle_axe'
  | 'bow'
  | 'crossbow'
  | 'magic_staff'
  | 'dragon_slayer_sword'
  | 'shadow_blade'
  | 'thunder_axe'
  | 'phoenix_bow'
  | 'crystal_crossbow'
  | 'inferno_staff'
  | 'lightning_sword'
  | 'royal_guardian_blade'
  | 'mythic_dragon_spear'
  | 'celestial_sword';

export type WeaponKind = 'melee' | 'ranged';

export type WeaponAbilityType =
  | 'none'
  | 'cleave_aoe'
  | 'lifesteal'
  | 'chain_lightning'
  | 'burn_aoe'
  | 'pierce_crit'
  | 'celestial_smite';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  rarity: WeaponRarity;
  kind: WeaponKind;
  damage: number;
  attackCooldown: number;
  range: number;
  projectileSpeed: number;
  maxAmmo: number | null;
  price: number;
  upgradeCostBase: number;
  abilityType: WeaponAbilityType;
  abilityName: string;
  abilityDesc: string;
  description: string;
  accentColor: string;
}

export interface WalletSaveData {
  coins: number;
  ownedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  weaponUpgrades: Partial<Record<WeaponId, number>>;
  totalCoinsEarned: number;
}

export interface MatchCoinBreakdown {
  treasures: number;
  combat: number;
  challenges: number;
  matchBonus: number;
}

export interface ProjectileRuntime {
  id: number;
  owner: 'player' | 'ai';
  weaponId: WeaponId;
  pos: [number, number, number];
  vel: [number, number, number];
  damage: number;
  rangeRemaining: number;
  color: string;
  abilityType?: WeaponAbilityType;
}

export interface FloatingDamageEvent {
  id: number;
  position: [number, number, number];
  amount: number;
  target: 'player' | 'ai' | 'guardian' | 'wildlife';
  createdAt: number;
}

export interface FlyingRewardEvent {
  id: number;
  screenX: number;
  screenY: number;
  coins: number;
  points: number;
  color: string;
  createdAt: number;
}

export interface GuardianDef {
  id: string;
  name: string;
  position: [number, number, number];
  patrolRadius: number;
  maxHealth: number;
  attackDamage: number;
  protectsTreasureId: string;
  rewardCoins: number;
}

export type WildlifeSpecies =
  | 'tiger'
  | 'snake'
  | 'crocodile'
  | 'boar'
  | 'eagle'
  | 'scorpion'
  | 'wolf';

export interface DangerousAnimalDef {
  id: string;
  name: string;
  species: WildlifeSpecies;
  position: [number, number, number];
  patrolRadius: number;
  aggroRadius: number;
  maxHealth: number;
  attackDamage: number;
  moveSpeed: number;
  rewardCoins: number;
  guardTreasureId?: string;
}

export interface DangerousAnimalRuntime {
  id: string;
  health: number;
  maxHealth: number;
  dead: boolean;
  respawnTimer: number;
  pos: [number, number, number];
}

export interface ZipLineDef {
  id: string;
  label: string;
  start: [number, number, number];
  end: [number, number, number];
}

export type DynamicEventType =
  | 'none'
  | 'fog'
  | 'rain'
  | 'sandstorm'
  | 'snowstorm'
  | 'eruption'
  | 'golden_treasure'
  | 'earthquake'
  | 'night';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'collect'
  | 'crouch'
  | 'climb'
  | 'swim'
  | 'dive'
  | 'slide'
  | 'swing'
  | 'zipline'
  | 'openChest'
  | 'puzzle'
  | 'damage'
  | 'victory'
  | 'defeat'
  | 'attackMelee'
  | 'attackRanged'
  | 'death';

export type HairstyleId = 'adventurer' | 'ponytail' | 'cropped' | 'braided';
export type AccessoryId = 'hat' | 'goggles' | 'bandana' | 'none';
export type BackpackStyleId = 'expedition' | 'leather' | 'tactical';

export interface CharacterCustomization {
  presetId: 'aria' | 'marcus' | 'elena' | 'kael';
  skinTone: string;
  hairStyle: HairstyleId;
  hairColor: string;
  outfitColor: string;
  trouserColor: string;
  backpackStyle: BackpackStyleId;
  accessory: AccessoryId;
}

export type KeyAction =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'sprint'
  | 'jump'
  | 'crouch'
  | 'dive'
  | 'interact'
  | 'attack'
  | 'shop';

export type KeyBindings = Record<KeyAction, string>;

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  shadowQuality: ShadowQuality;
  textureQuality: TextureQuality;
  viewDistance: ViewDistancePreset;
  resolutionScale: number;
  fullscreen: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  envVolume: number;
  mouseSensitivity: number;
  cameraSensitivity: number;
  invertY: boolean;
  aiDifficulty: AIDifficulty;
  mapDifficulty: MapDifficulty;
  selectedMap: MapId;
  muted: boolean;
  showMiniMap: boolean;
  miniMapRotate: boolean;
  showTutorialHints: boolean;
  keyBindings: KeyBindings;
}

export interface TreasureDefinition {
  id: string;
  name: string;
  description: string;
  position: [number, number, number];
  value: number;
  rarity: TreasureRarity;
  accentColor: string;
  shape: 'crown' | 'idol' | 'diamond' | 'ruby' | 'skull' | 'compass' | 'medallion' | 'relic';
  lockedByPuzzleId?: string;
  lockedByGuardian?: boolean;
  isSecretBonus?: boolean;
  isChest?: boolean;
  isUnderwater?: boolean;
}

export interface TreasureRuntime extends TreasureDefinition {
  collectedBy: 'player' | 'ai' | null;
  collectedAt: number | null;
  unlocked: boolean;
  spawned: boolean;
}

export interface PowerUpDefinition {
  id: string;
  type: PowerUpType;
  label: string;
  position: [number, number, number];
  duration: number;
  color: string;
}

export interface PowerUpRuntime extends PowerUpDefinition {
  available: boolean;
  respawnTimer: number;
}

export interface ActivePowerUpState {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface SecretLocationDef {
  id: string;
  name: string;
  clue: string;
  position: [number, number, number];
  radius: number;
  bonusTreasureId: string;
}

export interface PuzzleDef {
  id: string;
  kind: 'glyph_dial' | 'sequence' | 'chest_lock';
  title: string;
  hint: string;
  position: [number, number, number];
  targetCode: number[];
  unlocksTreasureId: string;
}

export interface ClimbWallDef {
  id: string;
  position: [number, number, number];
  height: number;
  rotY: number;
}

export interface RopeSwingDef {
  id: string;
  anchor: [number, number, number];
  length: number;
  directionAngle: number;
}

export interface NotificationItem {
  id: number;
  message: string;
  tone: 'player' | 'ai' | 'powerup' | 'warning' | 'info' | 'secret' | 'event' | 'combat' | 'coins';
  timestamp: number;
}

export interface WorldStageConfig {
  id: MapId;
  worldNumber: number;
  stageNumber: number;
  title: string;
  subtitle: string;
  biomeDescription: string;
  worldSize: number;
  winningScoreTarget: number;
  playerSpawn: [number, number, number];
  aiSpawn: [number, number, number];
  safeZoneCenter: [number, number, number];
  safeZoneRadius: number;
  matchDurationSeconds: number;
  skyColor: string;
  fogColor: string;
  waterColor: string;
  groundTint: string;
  foliagePalette: string[];
  accentColor: string;
  unlockRequirementLabel: string;
}

export type AchievementId =
  | 'first_treasure'
  | 'secret_explorer'
  | 'puzzle_master'
  | 'legendary_hunter'
  | 'speed_collector'
  | 'jungle_champion'
  | 'wildlife_survivor'
  | 'world_conqueror';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
}

export interface PlayerCareerStats {
  matchesPlayed: number;
  matchesWon: number;
  totalTreasuresCollected: number;
  rareOrHigherCollected: number;
  legendaryCollected: number;
  puzzlesSolved: number;
  secretsDiscovered: number;
  powerUpsUsed: number;
  wildlifeDefeated: number;
  fastestWinSeconds: number | null;
  personalBestScore: number;
  unlockedAchievements: AchievementId[];
}

export interface MatchRecord {
  id: string;
  dateIso: string;
  mapId: MapId;
  outcome: Exclude<MatchOutcome, null>;
  playerScore: number;
  aiScore: number;
  durationSeconds: number;
  coinsEarned: number;
}

export type TutorialStageId = 1 | 2 | 3 | 4 | 5 | 6;

export interface SaveGameData {
  version: number;
  hasExistingSave: boolean;
  coins: number;
  totalCoinsEarned: number;
  ownedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  weaponUpgrades: Partial<Record<WeaponId, number>>;
  unlockedWorlds: MapId[];
  completedWorlds: MapId[];
  careerStats: PlayerCareerStats;
  bestScoresByWorld: Partial<Record<MapId, number>>;
  matchRecords: MatchRecord[];
  settings: GameSettings;
  customization: CharacterCustomization;
  tutorialCompleted: boolean;
  tutorialStageReached: TutorialStageId;
}
