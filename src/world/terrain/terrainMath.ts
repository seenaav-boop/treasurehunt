import { createRng, fbm2D } from '@/src/utils/rng';
import { MapId } from '@/src/types/game';

export const WORLD_PLAYABLE_HALF = 120; // 240 x 240m playable area
export const WORLD_RENDER_HALF = 165; // Extended perimeter skirt
export const WATER_LEVEL = -1.35;
export const UNDERGROUND_FLOOR_Y = -26.0;

export interface TerrainLayoutParams {
  mapId: MapId;
  seed: number;
  sideSign: 1 | -1; // -1 = Player camp West / Temple East, +1 = Player camp East / Temple West
  riverDir: 1 | -1;
  riverShift: number;
  riverAmp1: number;
  riverFreq1: number;
  riverPhase1: number;
  riverAmp2: number;
  riverFreq2: number;
  riverPhase2: number;

  bridgeZ: number;
  northFordZ: number;
  southFordZ: number;
  divePoolZ: number;
  ropeNorthZ: number;
  ropeSouthZ: number;

  safeZoneXZ: [number, number];
  aiSpawnXZ: [number, number];
  templeXZ: [number, number];
  mountainPeakXZ: [number, number];
  rampBaseXZ: [number, number];
  nwRuinsXZ: [number, number];
  watchtowerXZ: [number, number];
  grottoXZ: [number, number];
  secretClearingXZ: [number, number];
  guardianXZ: [number, number];
  grovePuzzleXZ: [number, number];
  overlookXZ: [number, number];
  shrineXZ: [number, number];
  archXZ: [number, number];
  wfBankXZ: [number, number];
  powerUpXZs: [[number, number], [number, number], [number, number]];
}

let activeMapId: MapId = 'jungle';
let activeLayoutSeed = 1;

const LAYOUT_CACHE = new Map<string, TerrainLayoutParams>();

function mapBaseOffset(mapId: MapId): number {
  switch (mapId) {
    case 'desert':
      return 503;
    case 'frozen':
      return 727;
    case 'volcanic':
      return 953;
    case 'ancient':
      return 1283;
    case 'jungle':
    default:
      return 197;
  }
}

function evalRiverX(p: Pick<
  TerrainLayoutParams,
  'riverDir' | 'riverShift' | 'riverAmp1' | 'riverFreq1' | 'riverPhase1' | 'riverAmp2' | 'riverFreq2' | 'riverPhase2'
>, z: number): number {
  const raw =
    p.riverDir *
      (Math.sin(z * p.riverFreq1 + p.riverPhase1) * p.riverAmp1 +
        Math.cos(z * p.riverFreq2 + p.riverPhase2) * p.riverAmp2) +
    p.riverShift;
  return Math.max(-24, Math.min(24, raw));
}

function pickBankSpot(
  rng: () => number,
  riverP: Pick<
    TerrainLayoutParams,
    'riverDir' | 'riverShift' | 'riverAmp1' | 'riverFreq1' | 'riverPhase1' | 'riverAmp2' | 'riverFreq2' | 'riverPhase2'
  >,
  side: 1 | -1,
  zMin: number,
  zMax: number,
  riverDistMin: number,
  riverDistMax: number,
  minPairDist: number,
  placed: [number, number][]
): [number, number] {
  let bestSpot: [number, number] | null = null;
  let bestScore = -Infinity;

  for (let attempt = 0; attempt < 90; attempt++) {
    const z = zMin + rng() * (zMax - zMin);
    const rx = evalRiverX(riverP, z);
    const offset = riverDistMin + rng() * (riverDistMax - riverDistMin);
    const x = rx + side * offset;
    if (x < -86 || x > 86 || z < -80 || z > 84) continue;
    if (Math.abs(x - rx) < riverDistMin) continue;

    let nearest = Infinity;
    for (const [px, pz] of placed) {
      const d = Math.hypot(x - px, z - pz);
      if (d < nearest) nearest = d;
    }

    if (nearest >= minPairDist) {
      return [Math.round(x * 10) / 10, Math.round(z * 10) / 10];
    }
    if (nearest > bestScore) {
      bestScore = nearest;
      bestSpot = [Math.round(x * 10) / 10, Math.round(z * 10) / 10];
    }
  }

  if (bestSpot) return bestSpot;
  const fallbackZ = (zMin + zMax) * 0.5;
  const rx = evalRiverX(riverP, fallbackZ);
  const fallbackX = Math.max(-84, Math.min(84, rx + side * riverDistMin));
  return [Math.round(fallbackX * 10) / 10, Math.round(fallbackZ * 10) / 10];
}

export function getTerrainLayout(
  mapId: MapId = activeMapId,
  seed: number = activeLayoutSeed
): TerrainLayoutParams {
  const key = `${mapId}:${seed}`;
  const cached = LAYOUT_CACHE.get(key);
  if (cached) return cached;

  const rng = createRng(mapBaseOffset(mapId) * 1009 + seed * 7919 + 42);
  const sideSign: 1 | -1 = rng() < 0.5 ? -1 : 1;
  const campSide: 1 | -1 = sideSign; // -1 when sideSign=-1 (West), +1 when sideSign=+1 (East)
  const templeSide: 1 | -1 = (sideSign === -1 ? 1 : -1);

  const riverBaseShift =
    mapId === 'desert'
      ? -4
      : mapId === 'frozen'
        ? 4
        : mapId === 'volcanic'
          ? -3
          : mapId === 'ancient'
            ? 3
            : 0;

  const riverCore = {
    riverDir: (rng() < 0.5 ? 1 : -1) as 1 | -1,
    riverShift: riverBaseShift + (rng() - 0.5) * 14,
    riverAmp1: 10 + rng() * 6,
    riverFreq1: 0.017 + rng() * 0.008,
    riverPhase1: rng() * Math.PI * 2,
    riverAmp2: 2.2 + rng() * 3.4,
    riverFreq2: 0.01 + rng() * 0.007,
    riverPhase2: rng() * Math.PI * 2,
  };

  // Distinct river crossing Z coordinates per world + seed with guaranteed >= 11m separation
  const northFordZ = Math.round((-62 + rng() * 12) * 10) / 10; // [-62, -50]
  const ropeNorthZ = Math.round((-39 + rng() * 9) * 10) / 10; // [-39, -30]
  const bridgeZ = Math.round((-10 + rng() * 20) * 10) / 10; // [-10, +10]
  const divePoolZ =
    bridgeZ >= 0
      ? Math.round((-19 + rng() * 4) * 10) / 10 // [-19, -15]
      : Math.round((15 + rng() * 4) * 10) / 10; // [15, 19]
  const ropeSouthZ = Math.round((31 + rng() * 11) * 10) / 10; // [31, 42]
  const southFordZ = Math.round((64 + rng() * 15) * 10) / 10; // [64, 79]

  const placed: [number, number][] = [];
  // Protect bridge approach zones on both banks so landmarks never sit inside bridge ramps
  const bridgeX = evalRiverX(riverCore, bridgeZ);
  const bridgeWestZone: [number, number] = [bridgeX - 18, bridgeZ];
  const bridgeEastZone: [number, number] = [bridgeX + 18, bridgeZ];
  const avoidWithBridge: [number, number][] = [bridgeWestZone, bridgeEastZone];

  const campSouth = rng() < 0.5;
  const safeZoneXZ = pickBankSpot(
    rng,
    riverCore,
    campSide,
    campSouth ? 26 : -66,
    campSouth ? 64 : -26,
    38,
    60,
    22,
    avoidWithBridge
  );
  placed.push(safeZoneXZ);

  // Place AI Spawn in the opposite Z-half (and varied bank) with wide separation from player camp
  const aiCampSide: 1 | -1 = rng() < 0.65 ? campSide : templeSide;
  const aiSpawnXZ = pickBankSpot(
    rng,
    riverCore,
    aiCampSide,
    campSouth ? -64 : 26,
    campSouth ? -26 : 64,
    36,
    60,
    28,
    [...avoidWithBridge, safeZoneXZ]
  );
  placed.push(aiSpawnXZ);

  // Grand Temple / Pyramid / Castle Citadel (needs generous clearance)
  const templeZMin = rng() < 0.5 ? -36 : -14;
  const templeXZ = pickBankSpot(
    rng,
    riverCore,
    templeSide,
    templeZMin,
    templeZMin + 44,
    36,
    58,
    30,
    [...avoidWithBridge, ...placed]
  );
  placed.push(templeXZ);

  // Mountain Peak + climbable inward ramp
  const peakInSouth = templeXZ[1] < 5;
  const mountainPeakXZ = pickBankSpot(
    rng,
    riverCore,
    templeSide,
    peakInSouth ? 30 : -62,
    peakInSouth ? 72 : -26,
    40,
    64,
    32,
    [...avoidWithBridge, ...placed]
  );
  placed.push(mountainPeakXZ);

  // Ramp faces inward toward center trail/river bank so player can climb up smoothly
  const rampBaseX = Math.max(
    -82,
    Math.min(82, mountainPeakXZ[0] - templeSide * (22 + rng() * 5))
  );
  const rampBaseZ = Math.max(
    -76,
    Math.min(78, mountainPeakXZ[1] + (mountainPeakXZ[1] > 0 ? -14 : 14))
  );
  const rampBaseXZ: [number, number] = [
    Math.round(rampBaseX * 10) / 10,
    Math.round(rampBaseZ * 10) / 10,
  ];

  // Sunken Plaza Ruins (camp side, opposite Z band from safeZone)
  const nwRuinsXZ = pickBankSpot(
    rng,
    riverCore,
    campSide,
    campSouth ? -72 : 24,
    campSouth ? -24 : 72,
    38,
    62,
    26,
    [...avoidWithBridge, ...placed]
  );
  placed.push(nwRuinsXZ);

  // Watchtower Ruins (temple side, north or south opposite mountain)
  const watchtowerXZ = pickBankSpot(
    rng,
    riverCore,
    templeSide,
    peakInSouth ? -74 : 26,
    peakInSouth ? -32 : 74,
    42,
    68,
    24,
    [...avoidWithBridge, ...placed]
  );
  placed.push(watchtowerXZ);

  // Hidden Crystal Waterfall Grotto (near northern cliffs)
  const grottoXZ = pickBankSpot(
    rng,
    riverCore,
    templeSide,
    -78,
    -60,
    22,
    38,
    22,
    [...avoidWithBridge, ...placed]
  );
  placed.push(grottoXZ);

  // Open Hidden Relic Sanctuary (replaces old vault building, on camp side)
  const secretClearingXZ = pickBankSpot(
    rng,
    riverCore,
    campSide,
    campSouth ? 48 : -76,
    campSouth ? 80 : -44,
    30,
    56,
    22,
    [...avoidWithBridge, ...placed]
  );
  placed.push(secretClearingXZ);

  // Guardian Arena clearing
  const guardianSide: 1 | -1 = rng() < 0.5 ? templeSide : campSide;
  const guardianXZ = pickBankSpot(
    rng,
    riverCore,
    guardianSide,
    -42,
    42,
    24,
    42,
    24,
    [...avoidWithBridge, ...placed]
  );
  placed.push(guardianXZ);

  // Whispering Grove Cipher Puzzle + Diamond Chest
  const grovePuzzleXZ = pickBankSpot(
    rng,
    riverCore,
    campSide,
    -52,
    48,
    22,
    40,
    20,
    [...avoidWithBridge, ...placed]
  );
  placed.push(grovePuzzleXZ);

  // Canyon Rim Shrine (near mountain peak / ramp)
  const shrineXZ = pickBankSpot(
    rng,
    riverCore,
    templeSide,
    peakInSouth ? 18 : -54,
    peakInSouth ? 56 : -16,
    24,
    38,
    18,
    [...avoidWithBridge, ...placed]
  );
  placed.push(shrineXZ);

  // Southern / Northern Overlook Idol
  const overlookXZ = pickBankSpot(
    rng,
    riverCore,
    campSide,
    campSouth ? 54 : -78,
    campSouth ? 82 : -52,
    22,
    44,
    18,
    [...avoidWithBridge, ...placed]
  );
  placed.push(overlookXZ);

  // Gateway Archway
  const archXZ = pickBankSpot(
    rng,
    riverCore,
    campSide,
    -28,
    28,
    26,
    44,
    18,
    [...avoidWithBridge, ...placed]
  );
  placed.push(archXZ);

  // Waterfall Basin Bank Secret
  const wfX = evalRiverX(riverCore, -84);
  const wfBankZ = Math.round((-76 + (rng() - 0.5) * 6) * 10) / 10;
  const wfBankSide: 1 | -1 = wfX > 0 ? -1 : 1;
  const wfBankXZ: [number, number] = [
    Math.round(Math.max(-80, Math.min(80, wfX + wfBankSide * (16 + rng() * 4))) * 10) / 10,
    wfBankZ,
  ];
  placed.push(wfBankXZ);

  // 3 Power-Up Orbs at clear trail hubs
  const pu1 = pickBankSpot(rng, riverCore, campSide, -20, 40, 20, 38, 16, [...avoidWithBridge, ...placed]);
  placed.push(pu1);
  const pu2 = pickBankSpot(rng, riverCore, campSide, -45, 25, 18, 32, 16, [...avoidWithBridge, ...placed]);
  placed.push(pu2);
  const pu3 = pickBankSpot(rng, riverCore, templeSide, -25, 35, 20, 36, 16, [...avoidWithBridge, ...placed]);
  placed.push(pu3);

  const layout: TerrainLayoutParams = {
    mapId,
    seed,
    sideSign,
    ...riverCore,
    bridgeZ,
    northFordZ,
    southFordZ,
    divePoolZ,
    ropeNorthZ,
    ropeSouthZ,
    safeZoneXZ,
    aiSpawnXZ,
    templeXZ,
    mountainPeakXZ,
    rampBaseXZ,
    nwRuinsXZ,
    watchtowerXZ,
    grottoXZ,
    secretClearingXZ,
    guardianXZ,
    grovePuzzleXZ,
    overlookXZ,
    shrineXZ,
    archXZ,
    wfBankXZ,
    powerUpXZs: [pu1, pu2, pu3],
  };

  if (LAYOUT_CACHE.size > 40) {
    const firstKey = LAYOUT_CACHE.keys().next().value;
    if (firstKey) LAYOUT_CACHE.delete(firstKey);
  }
  LAYOUT_CACHE.set(key, layout);
  return layout;
}

export function setActiveTerrainMap(mapId: MapId): void {
  activeMapId = mapId;
}

export function setActiveTerrainLayout(mapId: MapId, seed: number): void {
  activeMapId = mapId;
  activeLayoutSeed = seed;
}

export function getActiveTerrainMap(): MapId {
  return activeMapId;
}

export function getActiveLayoutSeed(): number {
  return activeLayoutSeed;
}

export function getRiverCenterX(
  z: number,
  mapId: MapId = activeMapId,
  seed: number = mapId === activeMapId ? activeLayoutSeed : 1
): number {
  const layout = getTerrainLayout(mapId, seed);
  return evalRiverX(layout, z);
}

function smoothFalloff(dist: number, innerR: number, outerR: number): number {
  if (dist <= innerR) return 1;
  if (dist >= outerR) return 0;
  const t = (dist - innerR) / (outerR - innerR);
  return 1 - t * t * (3 - 2 * t);
}

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/**
 * Deterministic terrain heightfield shared between visual mesh, Rapier TrimeshCollider,
 * props placement, bridge anchors, mini-map rendering, and AI pathfinding across all 5 worlds.
 */
export function getTerrainHeight(
  x: number,
  z: number,
  mapId: MapId = activeMapId,
  seed: number = mapId === activeMapId ? activeLayoutSeed : 1
): number {
  const layout = getTerrainLayout(mapId, seed);
  const seedOffset = mapBaseOffset(mapId) + (seed % 997) * 13;

  let h =
    fbm2D(x * 0.014, z * 0.014, 4, 2.0, 0.5, 42 + seedOffset) *
      (mapId === 'volcanic'
        ? 6.4
        : mapId === 'frozen'
          ? 6.0
          : mapId === 'desert'
            ? 4.4
            : mapId === 'ancient'
              ? 4.8
              : 5.2) +
    fbm2D(x * 0.045, z * 0.045, 2, 2.1, 0.45, 108 + seedOffset) * 1.1 +
    2.4;

  if (mapId === 'desert') {
    h += Math.sin(x * 0.055 + z * 0.028) * 2.15 + Math.cos(x * 0.025 - z * 0.04) * 1.1;
  } else if (mapId === 'frozen') {
    h += Math.abs(Math.sin(x * 0.036 + 0.5) * Math.cos(z * 0.034)) * 3.1 - 0.3;
  } else if (mapId === 'volcanic') {
    h += Math.abs(Math.sin(x * 0.046) * Math.cos(z * 0.042)) * 2.9 + Math.sin(x * 0.09) * 0.45;
  } else if (mapId === 'ancient') {
    h += Math.round(Math.sin(x * 0.032) * Math.cos(z * 0.032) * 2.8) * 0.65;
  } else {
    h += Math.sin(x * 0.035) * Math.cos(z * 0.03) * 1.35;
  }

  // Northern cliff plateau & waterfall/lava-fall source
  if (z < -86) {
    const cliffT = smoothFalloff(-z, 86, 97);
    h += (1 - cliffT) * 12.8;
  }

  // Dynamic Mountain Peak & climbable ramp
  const [mpx, mpz] = layout.mountainPeakXZ;
  const [rbx, rbz] = layout.rampBaseXZ;
  const mtnDist = Math.hypot(x - mpx, z - mpz);
  if (mtnDist < 32) {
    const mtnFactor = smoothFalloff(mtnDist, 6.5, 32);
    h += mtnFactor * (mapId === 'volcanic' || mapId === 'frozen' ? 10.8 : 8.8);
  }
  const rampDist = distToSegment(x, z, rbx, rbz, mpx, mpz);
  if (rampDist < 6.5) {
    const rdx = mpx - rbx;
    const rdz = mpz - rbz;
    const rLenSq = rdx * rdx + rdz * rdz || 1;
    const t = Math.min(1, Math.max(0, ((x - rbx) * rdx + (z - rbz) * rdz) / rLenSq));
    const targetH = 3.2 + t * (mapId === 'volcanic' || mapId === 'frozen' ? 10.2 : 8.4);
    const blend = smoothFalloff(rampDist, 2.5, 6.5);
    h = h * (1 - blend) + targetH * blend;
  }

  // Flat clearings for each dynamic landmark
  const clearings: [number, number, number, number, number][] = [
    [layout.safeZoneXZ[0], layout.safeZoneXZ[1], 7, 14, 3.2],
    [layout.aiSpawnXZ[0], layout.aiSpawnXZ[1], 6, 13, 3.0],
    [layout.nwRuinsXZ[0], layout.nwRuinsXZ[1], 10, 18, 3.4],
    [layout.templeXZ[0], layout.templeXZ[1], 13, 22, 3.6],
    [layout.watchtowerXZ[0], layout.watchtowerXZ[1], 8, 15, 4.8],
    [layout.grottoXZ[0], layout.grottoXZ[1], 6, 12, 2.8],
    [layout.secretClearingXZ[0], layout.secretClearingXZ[1], 6, 12, 2.9],
    [layout.guardianXZ[0], layout.guardianXZ[1], 7, 13, 3.1],
    [layout.grovePuzzleXZ[0], layout.grovePuzzleXZ[1], 5, 11, 3.1],
    [layout.shrineXZ[0], layout.shrineXZ[1], 5, 11, 3.2],
    [layout.overlookXZ[0], layout.overlookXZ[1], 4.5, 10, 3.0],
    [layout.archXZ[0], layout.archXZ[1], 5, 11, 3.0],
  ];

  for (const [cx, cz, innerR, outerR, targetY] of clearings) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < outerR) {
      const blend = smoothFalloff(d, innerR, outerR);
      h = h * (1 - blend) + targetY * blend;
    }
  }

  // River / Ice / Lava canyon carving along getRiverCenterX(z)
  const rx = evalRiverX(layout, z);
  const distToRiver = Math.abs(x - rx);
  const canyonHalfWidth = z < -76 && z > -98 ? 15.5 : 11.5;
  if (distToRiver < canyonHalfWidth + 8 && z > -95) {
    const northSlopeT = z < -89 ? smoothFalloff(-z, 89, 95) : 1;
    const bankBlend = smoothFalloff(distToRiver, canyonHalfWidth * 0.42, canyonHalfWidth + 8) * northSlopeT;
    const diveBasin = Math.abs(z - layout.divePoolZ) < 9 ? -1.1 : 0;
    const riverbedY = -4.2 + diveBasin + Math.sin(z * 0.08 + layout.riverPhase1) * 0.25;
    h = h * (1 - bankBlend) + riverbedY * bankBlend;
  }
  if (z <= -94.5 && distToRiver < 8.5) {
    const notchBlend = smoothFalloff(distToRiver, 3.8, 8.5) * (1 - smoothFalloff(-z, 94.5, 97.5));
    h = h * (1 - notchBlend) + 10.65 * notchBlend;
  }

  // Suspension Bridge abutment mounds & smooth walkable approach ramps at z = layout.bridgeZ
  const bz = layout.bridgeZ;
  const bridgeCenterX = evalRiverX(layout, bz);
  const leftAnchorDist = Math.hypot(x - (bridgeCenterX - 13.5), z - bz);
  if (leftAnchorDist < 13.2) {
    const blend = smoothFalloff(leftAnchorDist, 3.2, 13.2);
    h = h * (1 - blend) + 4.35 * blend;
  }
  const rightAnchorDist = Math.hypot(x - (bridgeCenterX + 13.5), z - bz);
  if (rightAnchorDist < 13.2) {
    const blend = smoothFalloff(rightAnchorDist, 3.2, 13.2);
    h = h * (1 - blend) + 4.35 * blend;
  }
  const westRampDist = distToSegment(x, z, bridgeCenterX - 24.5, bz, bridgeCenterX - 13.5, bz);
  if (westRampDist < 5.5) {
    const t = Math.min(1, Math.max(0, (x - (bridgeCenterX - 24.5)) / 11.0));
    const rampY = 2.5 + t * 1.85;
    const blend = smoothFalloff(westRampDist, 2.0, 5.5);
    h = Math.max(h, h * (1 - blend) + rampY * blend);
  }
  const eastRampDist = distToSegment(x, z, bridgeCenterX + 13.5, bz, bridgeCenterX + 24.5, bz);
  if (eastRampDist < 5.5) {
    const t = Math.min(1, Math.max(0, (bridgeCenterX + 24.5 - x) / 11.0));
    const rampY = 2.5 + t * 1.85;
    const blend = smoothFalloff(eastRampDist, 2.0, 5.5);
    h = Math.max(h, h * (1 - blend) + rampY * blend);
  }

  // Shallow climbable river fords at dynamic southFordZ and northFordZ
  const sfz = layout.southFordZ;
  const fordDist = Math.hypot(x - evalRiverX(layout, sfz), z - sfz);
  if (fordDist < 10) {
    const blend = smoothFalloff(fordDist, 3, 10);
    h = h * (1 - blend) + -0.6 * blend;
  }
  const nfz = layout.northFordZ;
  const northFordDist = Math.hypot(x - evalRiverX(layout, nfz), z - nfz);
  if (northFordDist < 9) {
    const blend = smoothFalloff(northFordDist, 2.5, 9);
    h = h * (1 - blend) + -0.6 * blend;
  }

  // Natural mountain/cliff perimeter ring outside +-114m
  const maxAbs = Math.max(Math.abs(x), Math.abs(z));
  if (maxAbs > 114) {
    const rimT = Math.min(1, (maxAbs - 114) / 38);
    h += rimT * rimT * 22 + Math.abs(fbm2D(x * 0.05, z * 0.05, 2, 2, 0.5, 999)) * rimT * 8;
  }

  return h;
}

export function getTerrainNormal(
  x: number,
  z: number,
  eps = 0.6,
  mapId: MapId = activeMapId,
  seed: number = mapId === activeMapId ? activeLayoutSeed : 1
): [number, number, number] {
  const hL = getTerrainHeight(x - eps, z, mapId, seed);
  const hR = getTerrainHeight(x + eps, z, mapId, seed);
  const hD = getTerrainHeight(x, z - eps, mapId, seed);
  const hU = getTerrainHeight(x, z + eps, mapId, seed);
  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/**
 * Checks if player is standing on Frozen Kingdom's slippery frozen river sheet
 * (leaving open ice dive hole around dynamic divePoolZ for underwater diving).
 */
export function isSlipperyIceSurface(x: number, y: number, z: number, mapId: MapId): boolean {
  if (mapId !== 'frozen' || y < -10) return false;
  const layout = getTerrainLayout(mapId, activeLayoutSeed);
  const rx = evalRiverX(layout, z);
  const inIceChannel = Math.abs(x - rx) < 11.5 && z > -86 && z < 108;
  const inDiveHole = Math.hypot(x - rx, z - layout.divePoolZ) < 7.5;
  if (inIceChannel && !inDiveHole && y >= WATER_LEVEL - 0.35 && y <= WATER_LEVEL + 1.1) {
    return true;
  }
  return false;
}

/**
 * Checks if player is touching Volcanic Kingdom's molten magma river.
 * Crossing safely uses the Suspension Bridge, Southern Stepping Stones,
 * Northern Stepping Ford, Rope Swings, or Zip-Lines.
 */
export function isLavaHazard(x: number, y: number, z: number, mapId: MapId): boolean {
  if (mapId !== 'volcanic' || y < -10) return false;
  const layout = getTerrainLayout(mapId, activeLayoutSeed);
  const rx = evalRiverX(layout, z);
  const inChannel = Math.abs(x - rx) < 10.5 && z > -86 && z < 105;
  if (!inChannel) return false;
  if (Math.abs(z - layout.southFordZ) < 4.5 || Math.abs(z - layout.northFordZ) < 4.5) return false;
  return y <= WATER_LEVEL + 0.35;
}
