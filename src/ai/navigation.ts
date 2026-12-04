import { BRIDGE_SPAN_HALF, getMapBundle } from '@/src/game/worlds/worldConfigs';
import { MapId } from '@/src/types/game';
import {
  getActiveLayoutSeed,
  getActiveTerrainMap,
  getRiverCenterX,
  getTerrainHeight,
  WATER_LEVEL,
} from '@/src/world/terrain/terrainMath';

export interface NavNode {
  id: string;
  x: number;
  y: number;
  z: number;
  neighbors: string[];
}

function makeNode(
  mapId: MapId,
  seed: number,
  id: string,
  x: number,
  z: number,
  neighbors: string[],
  yOverride?: number
): NavNode {
  return {
    id,
    x,
    y: yOverride ?? getTerrainHeight(x, z, mapId, seed),
    z,
    neighbors,
  };
}

function addUndirectedEdge(a: NavNode, b: NavNode): void {
  if (!a.neighbors.includes(b.id)) a.neighbors.push(b.id);
  if (!b.neighbors.includes(a.id)) b.neighbors.push(a.id);
}

function buildNavGraph(mapId: MapId, seed: number): { nodes: NavNode[]; map: Map<string, NavNode> } {
  const bundle = getMapBundle(mapId, seed);
  const bx = bundle.bridgeCenterX;
  const bz = bundle.bridgeZ;
  const templePos = bundle.templePos;
  const nFordZ = bundle.northFordZ;
  const sFordZ = bundle.southFordZ;
  const nFordX = getRiverCenterX(nFordZ, mapId, seed);
  const sFordX = getRiverCenterX(sFordZ, mapId, seed);

  const rampMidX = (bundle.rampBasePos[0] + bundle.mountainPos[0]) * 0.5;
  const rampMidZ = (bundle.rampBasePos[2] + bundle.mountainPos[2]) * 0.5;

  // Crossing span nodes (explicitly linked across river)
  const crossings: NavNode[] = [
    makeNode(mapId, seed, 'w-bridge-approach', bx - BRIDGE_SPAN_HALF - 3.2, bz, ['bridge-w']),
    makeNode(mapId, seed, 'bridge-w', bx - BRIDGE_SPAN_HALF + 1, bz, ['w-bridge-approach', 'bridge-mid'], 4.55),
    makeNode(mapId, seed, 'bridge-mid', bx, bz, ['bridge-w', 'bridge-e'], 3.85),
    makeNode(mapId, seed, 'bridge-e', bx + BRIDGE_SPAN_HALF - 1, bz, ['bridge-mid', 'e-bridge-approach'], 4.55),
    makeNode(mapId, seed, 'e-bridge-approach', bx + BRIDGE_SPAN_HALF + 3.2, bz, ['bridge-e']),

    makeNode(mapId, seed, 'n-ford-west', nFordX - 10, nFordZ, ['n-ford-mid']),
    makeNode(mapId, seed, 'n-ford-mid', nFordX, nFordZ, ['n-ford-west', 'n-ford-east'], -0.3),
    makeNode(mapId, seed, 'n-ford-east', nFordX + 10, nFordZ, ['n-ford-mid']),

    makeNode(mapId, seed, 's-ford-west', sFordX - 10, sFordZ, ['s-ford-mid']),
    makeNode(mapId, seed, 's-ford-mid', sFordX, sFordZ, ['s-ford-west', 's-ford-east'], -0.2),
    makeNode(mapId, seed, 's-ford-east', sFordX + 10, sFordZ, ['s-ford-mid']),
  ];

  // Dynamic terrain hub nodes (automatically wired per bank side)
  const hubs: NavNode[] = [
    makeNode(mapId, seed, 'camp-safe', bundle.config.safeZoneCenter[0], bundle.config.safeZoneCenter[2], []),
    makeNode(mapId, seed, 'ai-camp', bundle.config.aiSpawn[0], bundle.config.aiSpawn[2], []),
    makeNode(mapId, seed, 'overlook', bundle.overlookPos[0], bundle.overlookPos[2], []),
    makeNode(mapId, seed, 'arch', bundle.archPos[0], bundle.archPos[2], []),
    makeNode(mapId, seed, 'grove', bundle.grovePuzzlePos[0], bundle.grovePuzzlePos[2], []),
    makeNode(mapId, seed, 'nw-ruins', bundle.nwRuinsPos[0], bundle.nwRuinsPos[2], []),
    makeNode(mapId, seed, 'secret-sanctuary', bundle.secretClearingPos[0], bundle.secretClearingPos[2], []),
    makeNode(mapId, seed, 'guardian-arena', bundle.guardian.position[0], bundle.guardian.position[2], []),
    makeNode(mapId, seed, 'grotto', bundle.grottoPos[0], bundle.grottoPos[2], []),
    makeNode(mapId, seed, 'wf-bank', bundle.wfBankPos[0], bundle.wfBankPos[2], []),
    makeNode(mapId, seed, 'watchtower', bundle.watchtowerPos[0], bundle.watchtowerPos[2], []),
    makeNode(mapId, seed, 'shrine', bundle.shrinePos[0], bundle.shrinePos[2], []),
    makeNode(mapId, seed, 'temple-west', templePos[0] - 13, templePos[2], []),
    makeNode(mapId, seed, 'temple-south', templePos[0], templePos[2] + 13, []),
    makeNode(mapId, seed, 'ramp-base', bundle.rampBasePos[0], bundle.rampBasePos[2], []),
    makeNode(mapId, seed, 'ramp-mid', rampMidX, rampMidZ, []),
  ];

  const elevatedNodes: NavNode[] = [
    makeNode(
      mapId,
      seed,
      'temple-summit',
      templePos[0],
      templePos[2],
      ['temple-west', 'temple-south'],
      templePos[1] + 6.1
    ),
    makeNode(mapId, seed, 'mountain-peak', bundle.mountainPos[0], bundle.mountainPos[2], ['ramp-mid']),
  ];

  const allNodes = [...crossings, ...hubs, ...elevatedNodes];
  const nodeMap = new Map<string, NavNode>();
  for (const n of allNodes) nodeMap.set(n.id, n);

  // Explicit links for summit & mountain ramp
  addUndirectedEdge(nodeMap.get('temple-west')!, nodeMap.get('temple-summit')!);
  addUndirectedEdge(nodeMap.get('temple-south')!, nodeMap.get('temple-summit')!);
  addUndirectedEdge(nodeMap.get('temple-west')!, nodeMap.get('temple-south')!);
  addUndirectedEdge(nodeMap.get('ramp-base')!, nodeMap.get('ramp-mid')!);
  addUndirectedEdge(nodeMap.get('ramp-mid')!, nodeMap.get('mountain-peak')!);

  // Connect riverbank crossing approaches along each side in Z order
  const westCrossIds = ['n-ford-west', 'w-bridge-approach', 's-ford-west'];
  const eastCrossIds = ['n-ford-east', 'e-bridge-approach', 's-ford-east'];
  for (let i = 0; i < westCrossIds.length - 1; i++) {
    addUndirectedEdge(nodeMap.get(westCrossIds[i])!, nodeMap.get(westCrossIds[i + 1])!);
    addUndirectedEdge(nodeMap.get(eastCrossIds[i])!, nodeMap.get(eastCrossIds[i + 1])!);
  }

  // Classify hubs by West vs East of the river & wire to nearest same-side hubs + nearest crossing approaches
  const westHubs: NavNode[] = [];
  const eastHubs: NavNode[] = [];
  for (const h of hubs) {
    const rx = getRiverCenterX(h.z, mapId, seed);
    if (h.x < rx) westHubs.push(h);
    else eastHubs.push(h);
  }

  const wireBank = (bankHubs: NavNode[], bankCrossIds: string[]) => {
    const bankCrossings = bankCrossIds.map((id) => nodeMap.get(id)!).filter(Boolean);
    for (const h of bankHubs) {
      const nearestHubs = bankHubs
        .filter((other) => other.id !== h.id)
        .sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))
        .slice(0, 3);
      for (const nh of nearestHubs) addUndirectedEdge(h, nh);

      const nearestCross = [...bankCrossings]
        .sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))
        .slice(0, 2);
      for (const nc of nearestCross) addUndirectedEdge(h, nc);
    }
  };

  wireBank(westHubs, westCrossIds);
  wireBank(eastHubs, eastCrossIds);

  return { nodes: allNodes, map: nodeMap };
}

const NAV_CACHE = new Map<string, { nodes: NavNode[]; map: Map<string, NavNode> }>();

function getNavGraph(mapId: MapId) {
  const seed = mapId === getActiveTerrainMap() ? getActiveLayoutSeed() : 1;
  const key = `${mapId}:${seed}`;
  let cached = NAV_CACHE.get(key);
  if (!cached) {
    cached = buildNavGraph(mapId, seed);
    if (NAV_CACHE.size > 40) {
      const firstKey = NAV_CACHE.keys().next().value;
      if (firstKey) NAV_CACHE.delete(firstKey);
    }
    NAV_CACHE.set(key, cached);
  }
  return cached;
}

export const WORLD1_NAV_NODES = getNavGraph('jungle').nodes;

export function findClosestNavNode(x: number, z: number, mapId: MapId = getActiveTerrainMap()): NavNode {
  const { nodes } = getNavGraph(mapId);
  let best = nodes[0];
  let bestDist = Infinity;
  for (const n of nodes) {
    const d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best;
}

export function findPathAStar(
  sx: number,
  sz: number,
  gx: number,
  gz: number,
  mapId: MapId = getActiveTerrainMap()
): [number, number, number][] {
  const seed = mapId === getActiveTerrainMap() ? getActiveLayoutSeed() : 1;
  const { nodes, map } = getNavGraph(mapId);
  const startNode = findClosestNavNode(sx, sz, mapId);
  const goalNode = findClosestNavNode(gx, gz, mapId);
  const treasures = getMapBundle(mapId, seed).treasures;

  if (startNode.id === goalNode.id) {
    return [[gx, getTerrainHeight(gx, gz, mapId, seed), gz]];
  }

  const openSet = new Set<string>([startNode.id]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>();
  const fScore = new Map<string, number>();

  for (const n of nodes) {
    gScore.set(n.id, Infinity);
    fScore.set(n.id, Infinity);
  }
  gScore.set(startNode.id, 0);
  fScore.set(startNode.id, Math.hypot(goalNode.x - startNode.x, goalNode.z - startNode.z));

  while (openSet.size > 0) {
    let currentId = '';
    let lowestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        currentId = id;
      }
    }

    if (!currentId || currentId === goalNode.id) {
      const path: [number, number, number][] = [];
      let curr: string | undefined = currentId;
      while (curr) {
        const node = map.get(curr);
        if (node) path.unshift([node.x, node.y, node.z]);
        curr = cameFrom.get(curr);
      }
      const tDef = treasures.find((t) => Math.hypot(t.position[0] - gx, t.position[2] - gz) < 1.5);
      path.push([gx, tDef ? tDef.position[1] : getTerrainHeight(gx, gz, mapId, seed), gz]);
      return path;
    }

    openSet.delete(currentId);
    const current = map.get(currentId)!;
    const currentG = gScore.get(currentId) ?? Infinity;

    for (const neighborId of current.neighbors) {
      const neighbor = map.get(neighborId);
      if (!neighbor) continue;

      const stepDist = Math.hypot(neighbor.x - current.x, neighbor.z - current.z);
      const climbPenalty = Math.max(0, neighbor.y - current.y) * 1.4;
      const tentativeG = currentG + stepDist + climbPenalty;

      if (tentativeG < (gScore.get(neighborId) ?? Infinity)) {
        cameFrom.set(neighborId, currentId);
        gScore.set(neighborId, tentativeG);
        fScore.set(
          neighborId,
          tentativeG + Math.hypot(goalNode.x - neighbor.x, goalNode.z - neighbor.z)
        );
        openSet.add(neighborId);
      }
    }
  }

  return [[gx, getTerrainHeight(gx, gz, mapId, seed), gz]];
}

export function estimateGraphPathDistance(
  sx: number,
  sz: number,
  gx: number,
  gz: number,
  mapId: MapId = getActiveTerrainMap()
): number {
  const path = findPathAStar(sx, sz, gx, gz, mapId);
  let total = 0;
  let px = sx;
  let pz = sz;
  for (const pt of path) {
    total += Math.hypot(pt[0] - px, pt[2] - pz);
    px = pt[0];
    pz = pt[2];
  }
  return total;
}
