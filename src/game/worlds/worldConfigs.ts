import {
  ClimbWallDef,
  DangerousAnimalDef,
  GuardianDef,
  MapId,
  PowerUpDefinition,
  PuzzleDef,
  RopeSwingDef,
  SecretLocationDef,
  TreasureDefinition,
  WorldStageConfig,
  ZipLineDef,
} from '@/src/types/game';
import {
  getActiveLayoutSeed,
  getActiveTerrainMap,
  getRiverCenterX,
  getTerrainHeight,
  getTerrainLayout,
  TerrainLayoutParams,
  WATER_LEVEL,
} from '@/src/world/terrain/terrainMath';

export interface LandmarkDef {
  id: string;
  label: string;
  x: number;
  z: number;
  kind: 'ruins' | 'temple' | 'waterfall' | 'cave' | 'mountain' | 'camp';
}

export interface MapBundle {
  layoutSeed: number;
  config: WorldStageConfig;
  treasures: TreasureDefinition[];
  powerUps: PowerUpDefinition[];
  secrets: SecretLocationDef[];
  puzzles: PuzzleDef[];
  climbWalls: ClimbWallDef[];
  zipLines: ZipLineDef[];
  ropeSwings: RopeSwingDef[];
  wildlifeSpawns: DangerousAnimalDef[];
  landmarks: LandmarkDef[];
  guardian: GuardianDef;
  bridgeCenterX: number;
  bridgeZ: number;
  northFordZ: number;
  southFordZ: number;
  divePoolZ: number;
  templePos: [number, number, number];
  nwRuinsPos: [number, number, number];
  archPos: [number, number, number];
  grottoPos: [number, number, number];
  watchtowerPos: [number, number, number];
  shrinePos: [number, number, number];
  secretClearingPos: [number, number, number];
  grovePuzzlePos: [number, number, number];
  overlookPos: [number, number, number];
  mountainPos: [number, number, number];
  rampBasePos: [number, number, number];
  wfBankPos: [number, number, number];
}

export const BRIDGE_SPAN_HALF = 13.0;
export const BRIDGE_DECK_Y = 4.55;
export const BRIDGE_PLANK_COUNT = 28;
export const TEMPLE_SUMMIT_REL_Y = 6.0;

function ptY(xz: [number, number], mapId: MapId, seed: number, dy = 0): [number, number, number] {
  return [xz[0], getTerrainHeight(xz[0], xz[1], mapId, seed) + dy, xz[1]];
}

function buildWildlifeForWorld(
  mapId: MapId,
  seed: number,
  layout: TerrainLayoutParams,
  templePos: [number, number, number]
): DangerousAnimalDef[] {
  const rxSouth = getRiverCenterX(layout.ropeSouthZ + 10, mapId, seed);
  const rxNorth = getRiverCenterX(layout.ropeNorthZ - 8, mapId, seed);
  const croc1Side = layout.sideSign;
  const croc2Side = layout.sideSign === -1 ? 1 : -1;

  const apexSpecies =
    mapId === 'desert' ? 'scorpion' : mapId === 'frozen' ? 'wolf' : 'tiger';
  const apexName =
    mapId === 'desert'
      ? 'Giant Dune Scorpion'
      : mapId === 'frozen'
        ? 'Frostmane Wolf'
        : mapId === 'volcanic'
          ? 'Ashland Saber-Tiger'
          : mapId === 'ancient'
            ? 'Royal Citadel Tiger'
            : 'Bengal Jungle Tiger';

  const apex1X = (layout.grovePuzzleXZ[0] + layout.archXZ[0]) * 0.5;
  const apex1Z = (layout.grovePuzzleXZ[1] + layout.archXZ[1]) * 0.5;
  const templeGuardX = templePos[0] + (layout.sideSign === -1 ? -12 : 12);
  const templeGuardZ = templePos[2] + (templePos[2] > 0 ? -10 : 10);

  const snake1X = (layout.overlookXZ[0] + layout.safeZoneXZ[0]) * 0.5;
  const snake1Z = (layout.overlookXZ[1] + layout.safeZoneXZ[1]) * 0.5;
  const snake2X = (layout.secretClearingXZ[0] + layout.overlookXZ[0]) * 0.5;
  const snake2Z = (layout.secretClearingXZ[1] + layout.overlookXZ[1]) * 0.5;

  const croc1X = rxSouth + croc1Side * 11;
  const croc1Z = layout.ropeSouthZ + 10;
  const croc2X = rxNorth + croc2Side * 10;
  const croc2Z = layout.ropeNorthZ - 8;

  const boarX = layout.nwRuinsXZ[0] + (layout.nwRuinsXZ[0] > 0 ? -8 : 8);
  const boarZ = layout.nwRuinsXZ[1] + (layout.nwRuinsXZ[1] > 0 ? -7 : 7);

  const eagleX = (layout.mountainPeakXZ[0] + layout.shrineXZ[0]) * 0.5;
  const eagleZ = (layout.mountainPeakXZ[1] + layout.shrineXZ[1]) * 0.5;

  return [
    {
      id: `${mapId}-apex-1`,
      name: apexName,
      species: apexSpecies,
      position: [apex1X, getTerrainHeight(apex1X, apex1Z, mapId, seed), apex1Z],
      patrolRadius: 11,
      aggroRadius: 5.8,
      maxHealth: mapId === 'ancient' ? 115 : 90,
      attackDamage: mapId === 'ancient' ? 18 : 14,
      moveSpeed: 6.4,
      rewardCoins: 30,
    },
    {
      id: `${mapId}-apex-2`,
      name: `${apexName} (East)`,
      species: apexSpecies,
      position: [templeGuardX, getTerrainHeight(templeGuardX, templeGuardZ, mapId, seed), templeGuardZ],
      patrolRadius: 10,
      aggroRadius: 5.8,
      maxHealth: mapId === 'ancient' ? 120 : 95,
      attackDamage: 15,
      moveSpeed: 6.6,
      rewardCoins: 35,
    },
    {
      id: `${mapId}-snake-1`,
      name: mapId === 'desert' ? 'Desert Cobra' : mapId === 'frozen' ? 'Ice Adder' : 'Emerald Viper',
      species: 'snake',
      position: [snake1X, getTerrainHeight(snake1X, snake1Z, mapId, seed), snake1Z],
      patrolRadius: 8,
      aggroRadius: 10,
      maxHealth: 45,
      attackDamage: 10,
      moveSpeed: 4.5,
      rewardCoins: 18,
      guardTreasureId: 'treasure-idol',
    },
    {
      id: `${mapId}-snake-2`,
      name: 'Sanctuary Viper',
      species: 'snake',
      position: [snake2X, getTerrainHeight(snake2X, snake2Z, mapId, seed), snake2Z],
      patrolRadius: 6,
      aggroRadius: 9,
      maxHealth: 50,
      attackDamage: 11,
      moveSpeed: 4.6,
      rewardCoins: 20,
    },
    {
      id: `${mapId}-croc-1`,
      name: mapId === 'volcanic' ? 'Obsidian Salamander' : 'Riverbank Crocodile',
      species: 'crocodile',
      position: [croc1X, getTerrainHeight(croc1X, croc1Z, mapId, seed), croc1Z],
      patrolRadius: 9,
      aggroRadius: 11,
      maxHealth: 85,
      attackDamage: 14,
      moveSpeed: 4.9,
      rewardCoins: 25,
    },
    {
      id: `${mapId}-croc-2`,
      name: 'Grotto Crocodile',
      species: 'crocodile',
      position: [croc2X, getTerrainHeight(croc2X, croc2Z, mapId, seed), croc2Z],
      patrolRadius: 9,
      aggroRadius: 11,
      maxHealth: 85,
      attackDamage: 14,
      moveSpeed: 4.9,
      rewardCoins: 25,
    },
    {
      id: `${mapId}-boar-1`,
      name: mapId === 'frozen' ? 'Tundra Tusk Boar' : 'Razorback Wild Boar',
      species: 'boar',
      position: [boarX, getTerrainHeight(boarX, boarZ, mapId, seed), boarZ],
      patrolRadius: 10,
      aggroRadius: 12,
      maxHealth: 70,
      attackDamage: 12,
      moveSpeed: 6.8,
      rewardCoins: 22,
      guardTreasureId: 'treasure-crown',
    },
    {
      id: `${mapId}-eagle-1`,
      name: mapId === 'frozen' ? 'Glacier Sea Eagle' : 'Highland Golden Eagle',
      species: 'eagle',
      position: [eagleX, getTerrainHeight(eagleX, eagleZ, mapId, seed) + 3.5, eagleZ],
      patrolRadius: 12,
      aggroRadius: 15,
      maxHealth: 55,
      attackDamage: 11,
      moveSpeed: 7.4,
      rewardCoins: 24,
      guardTreasureId: 'treasure-medallion',
    },
  ];
}

function elevateZipEndpoints(
  startXZ: [number, number],
  endXZ: [number, number],
  baseStartY: number,
  baseEndY: number,
  mapId: MapId,
  seed: number,
  minClearance = 4.6
): { start: [number, number, number]; end: [number, number, number] } {
  let maxDeficit = 0;
  const samples = 24;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = startXZ[0] + (endXZ[0] - startXZ[0]) * t;
    const z = startXZ[1] + (endXZ[1] - startXZ[1]) * t;
    const lineY = baseStartY + (baseEndY - baseStartY) * t;
    const groundY = Math.max(getTerrainHeight(x, z, mapId, seed), WATER_LEVEL);
    const deficit = groundY + minClearance - lineY;
    if (deficit > maxDeficit) {
      maxDeficit = deficit;
    }
  }
  return {
    start: [startXZ[0], baseStartY + maxDeficit, startXZ[1]],
    end: [endXZ[0], baseEndY + maxDeficit, endXZ[1]],
  };
}

function buildMapBundle(mapId: MapId, seed: number): MapBundle {
  const layout = getTerrainLayout(mapId, seed);
  const bridgeCenterX = getRiverCenterX(layout.bridgeZ, mapId, seed);
  const templePos = ptY(layout.templeXZ, mapId, seed);
  const nwRuinsPos = ptY(layout.nwRuinsXZ, mapId, seed);
  const archPos = ptY(layout.archXZ, mapId, seed);
  const grottoPos = ptY(layout.grottoXZ, mapId, seed);
  const watchtowerPos = ptY(layout.watchtowerXZ, mapId, seed);
  const shrinePos = ptY(layout.shrineXZ, mapId, seed);
  const secretClearingPos = ptY(layout.secretClearingXZ, mapId, seed);
  const grovePuzzlePos = ptY(layout.grovePuzzleXZ, mapId, seed);
  const overlookPos = ptY(layout.overlookXZ, mapId, seed);
  const mountainPos = ptY(layout.mountainPeakXZ, mapId, seed);
  const rampBasePos = ptY(layout.rampBaseXZ, mapId, seed);
  const wfBankPos = ptY(layout.wfBankXZ, mapId, seed);
  const guardianPos = ptY(layout.guardianXZ, mapId, seed);

  const playerGroundY = getTerrainHeight(layout.safeZoneXZ[0], layout.safeZoneXZ[1], mapId, seed);
  const playerSpawn: [number, number, number] = [
    layout.safeZoneXZ[0],
    playerGroundY,
    layout.safeZoneXZ[1],
  ];
  const aiSpawn = ptY(layout.aiSpawnXZ, mapId, seed, 0);
  const safeZoneCenter: [number, number, number] = [
    layout.safeZoneXZ[0],
    playerGroundY,
    layout.safeZoneXZ[1],
  ];

  const divePoolX = getRiverCenterX(layout.divePoolZ, mapId, seed);

  const configs: Record<MapId, WorldStageConfig> = {
    jungle: {
      id: 'jungle',
      worldNumber: 1,
      stageNumber: 1,
      title: 'Mysterious Jungle',
      subtitle: 'Ancient Canopy & Waterfall Caverns',
      biomeDescription:
        'Lush rainforest split by a roaring waterfall canyon, hidden grotto caves, and dangerous wildlife.',
      worldSize: 240,
      winningScoreTarget: 12,
      matchDurationSeconds: 300,
      playerSpawn,
      aiSpawn,
      safeZoneCenter,
      safeZoneRadius: 9.0,
      skyColor: '#6ec6db',
      fogColor: '#76b5ad',
      waterColor: '#167c80',
      groundTint: '#3e7c2d',
      foliagePalette: ['#236928', '#33822f', '#1c5422', '#479636'],
      accentColor: '#f59e0b',
      unlockRequirementLabel: 'Unlocked by Default',
    },
    desert: {
      id: 'desert',
      worldNumber: 2,
      stageNumber: 1,
      title: 'Desert Kingdom',
      subtitle: 'Golden Dunes, Pyramids & Underground Tombs',
      biomeDescription:
        'Sun-baked sand dunes, stepped pharaonic pyramids, desert storms, oasis waters, and sunken sanctuaries.',
      worldSize: 240,
      winningScoreTarget: 12,
      matchDurationSeconds: 300,
      playerSpawn,
      aiSpawn,
      safeZoneCenter,
      safeZoneRadius: 9.0,
      skyColor: '#f5be6b',
      fogColor: '#e2b578',
      waterColor: '#0e95ad',
      groundTint: '#dfb068',
      foliagePalette: ['#4a8532', '#649a3d', '#3a6b27', '#86a444'],
      accentColor: '#fbbf24',
      unlockRequirementLabel: 'Win World 1 (Mysterious Jungle) to unlock',
    },
    frozen: {
      id: 'frozen',
      worldNumber: 3,
      stageNumber: 1,
      title: 'Frozen Kingdom',
      subtitle: 'Snow Peaks, Slippery Ice & Glacial Caverns',
      biomeDescription:
        'Alpine snow peaks, slippery frozen rivers, open ice-diving holes, blizzards, and frost caves.',
      worldSize: 240,
      winningScoreTarget: 12,
      matchDurationSeconds: 300,
      playerSpawn,
      aiSpawn,
      safeZoneCenter,
      safeZoneRadius: 9.0,
      skyColor: '#9fd4f5',
      fogColor: '#b8dcf0',
      waterColor: '#1f83b0',
      groundTint: '#e6f3fa',
      foliagePalette: ['#1c4d45', '#2a685b', '#3a7d70', '#dcebf5'],
      accentColor: '#38bdf8',
      unlockRequirementLabel: 'Win World 2 (Desert Kingdom) to unlock',
    },
    volcanic: {
      id: 'volcanic',
      worldNumber: 4,
      stageNumber: 1,
      title: 'Volcanic Kingdom',
      subtitle: 'Active Caldera, Magma Rivers & Lava Caves',
      biomeDescription:
        'Glowing lava rivers, fragile canyon crossings, obsidian ridges, falling volcanic boulders, and magma tubes.',
      worldSize: 240,
      winningScoreTarget: 12,
      matchDurationSeconds: 300,
      playerSpawn,
      aiSpawn,
      safeZoneCenter,
      safeZoneRadius: 9.0,
      skyColor: '#6d3b3e',
      fogColor: '#562d2a',
      waterColor: '#f97316',
      groundTint: '#2f292c',
      foliagePalette: ['#3b2a2a', '#4f3028', '#261e21', '#9a3412'],
      accentColor: '#fb7185',
      unlockRequirementLabel: 'Win World 3 (Frozen Kingdom) to unlock',
    },
    ancient: {
      id: 'ancient',
      worldNumber: 5,
      stageNumber: 1,
      title: 'Ancient Kingdom',
      subtitle: 'Forgotten Citadel, Royal Sanctuaries & Guardians',
      biomeDescription:
        'Abandoned stone metropolis, towering castle citadels, ancient royal sanctuaries, and legendary artifacts.',
      worldSize: 240,
      winningScoreTarget: 14,
      matchDurationSeconds: 330,
      playerSpawn,
      aiSpawn,
      safeZoneCenter,
      safeZoneRadius: 9.0,
      skyColor: '#6276a8',
      fogColor: '#55658c',
      waterColor: '#1d567a',
      groundTint: '#596e62',
      foliagePalette: ['#376351', '#5a7f64', '#9e8848', '#8c693e'],
      accentColor: '#c084fc',
      unlockRequirementLabel: 'Win World 4 (Volcanic Kingdom) to unlock',
    },
  };

  const prefix =
    mapId === 'desert'
      ? 'Pharaoh '
      : mapId === 'frozen'
        ? 'Glacial '
        : mapId === 'volcanic'
          ? 'Obsidian '
          : mapId === 'ancient'
            ? 'Imperial '
            : '';

  const treasures: TreasureDefinition[] = [
    {
      id: 'treasure-crown',
      name: `${prefix}Golden Crown`,
      description: 'Hammered sun-gold circlet from the Sunken Plaza.',
      position: [nwRuinsPos[0], nwRuinsPos[1] + 1.2, nwRuinsPos[2] - 2],
      value: 2,
      rarity: 'rare',
      accentColor: '#38bdf8',
      shape: 'crown',
    },
    {
      id: 'treasure-idol',
      name: `${prefix}Emerald Idol`,
      description: 'Carved jade guardian of the overlook shrine.',
      position: [overlookPos[0], overlookPos[1] + 1.2, overlookPos[2]],
      value: 1,
      rarity: 'common',
      accentColor: '#2ee58d',
      shape: 'idol',
    },
    {
      id: 'treasure-diamond',
      name: `${prefix}Royal Diamond`,
      description: 'Prism-cut relic sealed by an ancient glyph lock.',
      position: [grovePuzzlePos[0], grovePuzzlePos[1] + 1.2, grovePuzzlePos[2]],
      value: 3,
      rarity: 'epic',
      accentColor: '#c084fc',
      shape: 'diamond',
      lockedByPuzzleId: 'puzzle-glyph-west',
      isChest: true,
    },
    {
      id: 'treasure-ruby',
      name: `${prefix}Sun Altar Ruby`,
      description: 'Legendary crimson relic sealed atop the Grand Temple.',
      position: [templePos[0], templePos[1] + TEMPLE_SUMMIT_REL_Y + 1.35, templePos[2]],
      value: 5,
      rarity: 'legendary',
      accentColor: '#fbbf24',
      shape: 'ruby',
      lockedByPuzzleId: 'puzzle-temple-altar',
      isChest: true,
    },
    {
      id: 'treasure-skull',
      name: `${prefix}Crystal Skull`,
      description: 'Quartz artifact hidden inside the Waterfall Grotto.',
      position: [grottoPos[0], grottoPos[1] + 1.2, grottoPos[2]],
      value: 3,
      rarity: 'epic',
      accentColor: '#a855f7',
      shape: 'skull',
      isSecretBonus: true,
    },
    {
      id: 'treasure-compass',
      name: `${prefix}Star Astrolabe`,
      description: 'Cartographer relic in the Watchtower Ruins.',
      position: [watchtowerPos[0], watchtowerPos[1] + 1.2, watchtowerPos[2]],
      value: 2,
      rarity: 'rare',
      accentColor: '#38bdf8',
      shape: 'compass',
    },
    {
      id: 'treasure-medallion',
      name: `${prefix}King's Medallion`,
      description: 'Royal seal resting upon the Mountain Peak.',
      position: [mountainPos[0], mountainPos[1] + 1.2, mountainPos[2]],
      value: 2,
      rarity: 'rare',
      accentColor: '#38bdf8',
      shape: 'medallion',
    },
    {
      id: 'treasure-relic',
      name: `${prefix}Canyon Scepter`,
      description: 'Ceremonial scepter at the Canyon Rim Shrine.',
      position: [shrinePos[0], shrinePos[1] + 1.2, shrinePos[2]],
      value: 1,
      rarity: 'common',
      accentColor: '#34d399',
      shape: 'relic',
    },
    {
      id: 'treasure-underwater',
      name: mapId === 'volcanic' ? 'Obsidian Caldera Core' : `${prefix}Sunken Pearl Chest`,
      description:
        mapId === 'volcanic'
          ? 'Crystallized volcanic pearl resting along the obsidian river bank.'
          : 'Submerged on the deep riverbed — dive underwater [Q] to claim!',
      position:
        mapId === 'volcanic'
          ? [
              divePoolX + 12,
              getTerrainHeight(divePoolX + 12, layout.divePoolZ, mapId, seed) + 1.2,
              layout.divePoolZ,
            ]
          : [divePoolX, WATER_LEVEL - 2.6, layout.divePoolZ],
      value: 3,
      rarity: 'epic',
      accentColor: '#38bdf8',
      shape: 'diamond',
      isChest: true,
      isUnderwater: mapId !== 'volcanic',
    },
    {
      id: 'treasure-underground-cave',
      name: `${prefix}Abyssal Chalice`,
      description: 'Hidden along the misty waterfall basin cliffs to the north.',
      position: [wfBankPos[0], wfBankPos[1] + 1.2, wfBankPos[2]],
      value: 3,
      rarity: 'epic',
      accentColor: '#c084fc',
      shape: 'idol',
      isSecretBonus: true,
    },
    {
      id: 'treasure-underground-vault',
      name: `${prefix}Sovereign Vault Chest`,
      description: 'Hidden royal chest resting within the ancient standing stone sanctuary.',
      position: [secretClearingPos[0], secretClearingPos[1] + 1.15, secretClearingPos[2]],
      value: 5,
      rarity: 'legendary',
      accentColor: '#fbbf24',
      shape: 'crown',
      isChest: true,
      isSecretBonus: true,
    },
    {
      id: 'treasure-guardian',
      name: `${prefix}Guardian Heart Chest`,
      description: 'Ancient gilded reliquary fiercely guarded by the Sanctum Sentinel.',
      position: [guardianPos[0], guardianPos[1] + 1.25, guardianPos[2]],
      value: mapId === 'ancient' ? 6 : 5,
      rarity: mapId === 'ancient' ? 'mythic' : 'legendary',
      accentColor: mapId === 'ancient' ? '#fb7185' : '#fbbf24',
      shape: 'crown',
      lockedByGuardian: true,
      isChest: true,
    },
  ];

  const [pu1, pu2, pu3] = layout.powerUpXZs;
  const powerUps: PowerUpDefinition[] = [
    {
      id: 'pu-speed',
      type: 'speed',
      label: 'Speed Boost',
      position: ptY(pu1, mapId, seed, 1.15),
      duration: 10,
      color: '#22d3ee',
    },
    {
      id: 'pu-detector',
      type: 'detector',
      label: 'Treasure Detector',
      position: ptY(pu2, mapId, seed, 1.15),
      duration: 14,
      color: '#facc15',
    },
    {
      id: 'pu-shield',
      type: 'shield',
      label: 'Protective Shield',
      position: ptY(pu3, mapId, seed, 1.15),
      duration: 14,
      color: '#60a5fa',
    },
  ];

  const secrets: SecretLocationDef[] = [
    {
      id: 'secret-grotto',
      name: 'Crystal Waterfall Grotto',
      clue: 'Follow the northern river mist behind the cliff boulders.',
      position: grottoPos,
      radius: 10,
      bonusTreasureId: 'treasure-skull',
    },
    {
      id: 'secret-underground-cave',
      name: 'Waterfall Mist Basin',
      clue: 'Explore the rocky terrace beside the northern waterfall basin.',
      position: wfBankPos,
      radius: 10,
      bonusTreasureId: 'treasure-underground-cave',
    },
    {
      id: 'secret-vault',
      name: 'Hidden Relic Sanctuary',
      clue: 'Search the ancient standing stone sanctuary clearing to unseal the Sovereign Vault Chest.',
      position: secretClearingPos,
      radius: 9.5,
      bonusTreasureId: 'treasure-underground-vault',
    },
  ];

  const puzzles: PuzzleDef[] = [
    {
      id: 'puzzle-glyph-west',
      kind: 'glyph_dial',
      title: 'Whispering Grove Cipher',
      hint: 'Match the 3 rotating stone rings to the dynamic stone inscription.',
      position: grovePuzzlePos,
      targetCode: [1, 3, 2],
      unlocksTreasureId: 'treasure-diamond',
    },
    {
      id: 'puzzle-temple-altar',
      kind: 'sequence',
      title: 'Sun Temple Seal',
      hint: 'Activate the astral runes in the exact order shown on the temple inscription.',
      position: [templePos[0], templePos[1] + TEMPLE_SUMMIT_REL_Y, templePos[2]],
      targetCode: [2, 1, 3],
      unlocksTreasureId: 'treasure-ruby',
    },
  ];

  const climbWalls: ClimbWallDef[] = [
    {
      id: 'climb-temple-east',
      position: [templePos[0] + 10.2, templePos[1], templePos[2]],
      height: 6.2,
      rotY: -Math.PI / 2,
    },
    {
      id: 'climb-peak-north',
      position: [
        mountainPos[0],
        getTerrainHeight(mountainPos[0], mountainPos[2] - 10, mapId, seed),
        mountainPos[2] - 10,
      ],
      height: 5.5,
      rotY: 0,
    },
  ];

  const peakZip = elevateZipEndpoints(
    [mountainPos[0] - layout.sideSign * 2, mountainPos[2] - 3],
    [shrinePos[0], shrinePos[2]],
    mountainPos[1] + 4.4,
    shrinePos[1] + 3.4,
    mapId,
    seed,
    4.6
  );
  const towerZip = elevateZipEndpoints(
    [watchtowerPos[0] - 2.5, watchtowerPos[2] + (watchtowerPos[2] < templePos[2] ? 5 : -5)],
    [templePos[0] + 4.5, templePos[2] + (watchtowerPos[2] < templePos[2] ? -12.2 : 12.2)],
    watchtowerPos[1] + 4.6,
    getTerrainHeight(
      templePos[0] + 4.5,
      templePos[2] + (watchtowerPos[2] < templePos[2] ? -12.2 : 12.2),
      mapId,
      seed
    ) + 3.8,
    mapId,
    seed,
    4.8
  );
  const canyonZipZ = layout.bridgeZ >= 0 ? layout.bridgeZ - 14 : layout.bridgeZ + 14;
  const canyonZipX = getRiverCenterX(canyonZipZ, mapId, seed);
  const canyonZip = elevateZipEndpoints(
    [canyonZipX - 18, canyonZipZ],
    [canyonZipX + 18, canyonZipZ],
    getTerrainHeight(canyonZipX - 18, canyonZipZ, mapId, seed) + 4.8,
    getTerrainHeight(canyonZipX + 18, canyonZipZ, mapId, seed) + 4.2,
    mapId,
    seed,
    4.6
  );

  const zipLines: ZipLineDef[] = [
    {
      id: 'zip-peak-to-shrine',
      label: 'Peak-to-Shrine Zip-Line',
      start: peakZip.start,
      end: peakZip.end,
    },
    {
      id: 'zip-tower-to-temple',
      label: 'Watchtower-to-Temple Zip-Line',
      start: towerZip.start,
      end: towerZip.end,
    },
    {
      id: 'zip-canyon-cross',
      label: 'Canyon Express Zip-Line',
      start: canyonZip.start,
      end: canyonZip.end,
    },
  ];

  const ropeSwings: RopeSwingDef[] = [];

  const guardian: GuardianDef = {
    id: `guardian-${mapId}`,
    name:
      mapId === 'desert'
        ? 'Sandstone Colossi'
        : mapId === 'frozen'
          ? 'Glacier Titan'
          : mapId === 'volcanic'
            ? 'Obsidian Warden'
            : mapId === 'ancient'
              ? 'Imperial Citadel Sentinel'
              : 'Ancient Jungle Guardian',
    position: guardianPos,
    patrolRadius: 7.5,
    maxHealth: mapId === 'ancient' ? 200 : 160,
    attackDamage: mapId === 'ancient' ? 25 : 22,
    protectsTreasureId: 'treasure-guardian',
    rewardCoins: 90,
  };

  const landmarks: LandmarkDef[] = [
    { id: 'lm-start', label: 'Camp Safe Zone', x: layout.safeZoneXZ[0], z: layout.safeZoneXZ[1], kind: 'camp' },
    { id: 'lm-ruins-nw', label: 'Sunken Plaza', x: layout.nwRuinsXZ[0], z: layout.nwRuinsXZ[1], kind: 'ruins' },
    { id: 'lm-waterfall', label: 'Waterfall Basin', x: layout.wfBankXZ[0], z: layout.wfBankXZ[1], kind: 'waterfall' },
    { id: 'lm-temple', label: 'Grand Temple', x: layout.templeXZ[0], z: layout.templeXZ[1], kind: 'temple' },
    { id: 'lm-tower', label: 'Watchtower', x: layout.watchtowerXZ[0], z: layout.watchtowerXZ[1], kind: 'ruins' },
    { id: 'lm-peak', label: 'High Peak', x: layout.mountainPeakXZ[0], z: layout.mountainPeakXZ[1], kind: 'mountain' },
    { id: 'lm-tomb', label: 'Relic Sanctuary', x: layout.secretClearingXZ[0], z: layout.secretClearingXZ[1], kind: 'cave' },
  ];

  return {
    layoutSeed: seed,
    config: configs[mapId],
    treasures,
    powerUps,
    secrets,
    puzzles,
    climbWalls,
    zipLines,
    ropeSwings,
    wildlifeSpawns: buildWildlifeForWorld(mapId, seed, layout, templePos),
    landmarks,
    guardian,
    bridgeCenterX,
    bridgeZ: layout.bridgeZ,
    northFordZ: layout.northFordZ,
    southFordZ: layout.southFordZ,
    divePoolZ: layout.divePoolZ,
    templePos,
    nwRuinsPos,
    archPos,
    grottoPos,
    watchtowerPos,
    shrinePos,
    secretClearingPos,
    grovePuzzlePos,
    overlookPos,
    mountainPos,
    rampBasePos,
    wfBankPos,
  };
}

const BUNDLE_CACHE = new Map<string, MapBundle>();

export function getMapBundle(mapId: MapId, seed?: number): MapBundle {
  const effectiveSeed =
    seed !== undefined ? seed : mapId === getActiveTerrainMap() ? getActiveLayoutSeed() : 1;
  const key = `${mapId}:${effectiveSeed}`;
  let bundle = BUNDLE_CACHE.get(key);
  if (!bundle) {
    bundle = buildMapBundle(mapId, effectiveSeed);
    if (BUNDLE_CACHE.size > 40) {
      const firstKey = BUNDLE_CACHE.keys().next().value;
      if (firstKey) BUNDLE_CACHE.delete(firstKey);
    }
    BUNDLE_CACHE.set(key, bundle);
  }
  return bundle;
}

export const WORLD_MAPS: Record<MapId, MapBundle> = {
  jungle: getMapBundle('jungle', 1),
  desert: getMapBundle('desert', 1),
  frozen: getMapBundle('frozen', 1),
  volcanic: getMapBundle('volcanic', 1),
  ancient: getMapBundle('ancient', 1),
};
