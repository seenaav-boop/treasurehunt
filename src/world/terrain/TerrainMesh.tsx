import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { CuboidCollider, CylinderCollider, RigidBody, TrimeshCollider } from '@react-three/rapier';
import {
  getRiverCenterX,
  getTerrainHeight,
  getTerrainNormal,
  WATER_LEVEL,
  WORLD_PLAYABLE_HALF,
  WORLD_RENDER_HALF,
} from './terrainMath';
import { ProceduralTextureSet } from '@/src/utils/textures';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { useGameStore } from '@/src/game/store/useGameStore';

interface TerrainMeshProps {
  textures: ProceduralTextureSet;
}

const GRID_SEGMENTS = 128;

export const TerrainMesh: React.FC<TerrainMeshProps> = ({ textures }) => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);

  const { geometry, vertices, indices, startDaisPos, aiCampPos, safeZoneCenter, iceSegments } = useMemo(() => {
    const size = WORLD_RENDER_HALF * 2;
    const segs = GRID_SEGMENTS;
    const vertCount = (segs + 1) * (segs + 1);
    const pos = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const idx = new Uint32Array(segs * segs * 6);

    const palette =
      selectedMap === 'desert'
        ? {
            primary: '#eab76a',
            secondary: '#cf9348',
            slope: '#b57435',
            rock: '#945d36',
            shore: '#f7d89c',
          }
        : selectedMap === 'frozen'
          ? {
              primary: '#eef7fc',
              secondary: '#cde4f2',
              slope: '#8db2cb',
              rock: '#55728a',
              shore: '#88d4ee',
            }
          : selectedMap === 'volcanic'
            ? {
                primary: '#2c272b',
                secondary: '#1d191c',
                slope: '#472a22',
                rock: '#252126',
                shore: '#9a3412',
              }
            : selectedMap === 'ancient'
              ? {
                  primary: '#627366',
                  secondary: '#45544a',
                  slope: '#7d786a',
                  rock: '#5a5e5c',
                  shore: '#8d836b',
                }
              : {
                  primary: '#3f7d2c',
                  secondary: '#24521e',
                  slope: '#665034',
                  rock: '#5e635b',
                  shore: '#8b7752',
                };

    const cGrass = new THREE.Color(palette.primary);
    const cDeepMoss = new THREE.Color(palette.secondary);
    const cDirt = new THREE.Color(palette.slope);
    const cRock = new THREE.Color(palette.rock);
    const cSand = new THREE.Color(palette.shore);
    const cEmber = new THREE.Color('#ea580c');
    const cTmp = new THREE.Color();

    let pPtr = 0;
    let uvPtr = 0;
    for (let iz = 0; iz <= segs; iz++) {
      const tz = iz / segs;
      const z = (tz - 0.5) * size;
      for (let ix = 0; ix <= segs; ix++) {
        const tx = ix / segs;
        const x = (tx - 0.5) * size;
        const y = getTerrainHeight(x, z, selectedMap, layoutSeed);

        pos[pPtr] = x;
        pos[pPtr + 1] = y;
        pos[pPtr + 2] = z;

        const [, ny] = getTerrainNormal(x, z, 0.8, selectedMap, layoutSeed);
        const rx = getRiverCenterX(z, selectedMap, layoutSeed);
        const distRiver = Math.abs(x - rx);

        if (y < WATER_LEVEL + 0.55 && distRiver < 16) {
          cTmp.copy(cSand).lerp(cDirt, 0.25);
          if (selectedMap !== 'volcanic' && y >= WATER_LEVEL - 0.55) {
            cTmp.multiplyScalar(y < WATER_LEVEL + 0.16 ? 0.72 : 0.86);
          }
        } else if (ny < 0.78 || y > 9.5) {
          cTmp.copy(cRock);
        } else if (ny < 0.88) {
          cTmp.copy(cDirt).lerp(cRock, (0.88 - ny) * 6);
        } else {
          const mossMix = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.5 + 0.5;
          cTmp.copy(cGrass).lerp(cDeepMoss, mossMix * 0.65);
          if (selectedMap === 'volcanic') {
            const vein = Math.sin(x * 0.16 + z * 0.14);
            if (vein > 0.92) cTmp.lerp(cEmber, (vein - 0.92) * 7.5);
          }
        }

        colors[pPtr] = cTmp.r;
        colors[pPtr + 1] = cTmp.g;
        colors[pPtr + 2] = cTmp.b;

        uvs[uvPtr] = tx;
        uvs[uvPtr + 1] = tz;

        pPtr += 3;
        uvPtr += 2;
      }
    }

    let iPtr = 0;
    const rowStride = segs + 1;
    for (let iz = 0; iz < segs; iz++) {
      for (let ix = 0; ix < segs; ix++) {
        const a = iz * rowStride + ix;
        const b = a + 1;
        const c = a + rowStride;
        const d = c + 1;

        idx[iPtr++] = a;
        idx[iPtr++] = c;
        idx[iPtr++] = b;

        idx[iPtr++] = b;
        idx[iPtr++] = c;
        idx[iPtr++] = d;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();

    const bundle = getMapBundle(selectedMap, layoutSeed);
    const pSpawn = bundle.config.playerSpawn;
    const aSpawn = bundle.config.aiSpawn;

    // Frozen Kingdom walkable ice floes along the river (leaving diving pool open!)
    const iceSegs: { x: number; z: number; lenZ: number }[] = [];
    if (selectedMap === 'frozen') {
      for (let z = -72; z <= 96; z += 14) {
        if (Math.abs(z - bundle.divePoolZ) < 11) continue;
        iceSegs.push({
          x: getRiverCenterX(z, 'frozen', layoutSeed),
          z,
          lenZ: 14.5,
        });
      }
    }

    return {
      geometry: geo,
      vertices: pos,
      indices: idx,
      startDaisPos: [pSpawn[0], getTerrainHeight(pSpawn[0], pSpawn[2], selectedMap, layoutSeed), pSpawn[2]] as [number, number, number],
      aiCampPos: [aSpawn[0], getTerrainHeight(aSpawn[0], aSpawn[2], selectedMap, layoutSeed), aSpawn[2]] as [number, number, number],
      safeZoneCenter: bundle.config.safeZoneCenter as [number, number, number],
      iceSegments: iceSegs,
    };
  }, [selectedMap, layoutSeed]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const wallH = 35;
  const wallT = 2;
  const bound = WORLD_PLAYABLE_HALF - 1.5;

  return (
    <group name="terrain-system">
      <RigidBody type="fixed" colliders={false} friction={1.0} restitution={0}>
        <mesh geometry={geometry} receiveShadow>
          <meshStandardMaterial
            map={textures.terrainColor}
            roughnessMap={textures.terrainRoughness}
            vertexColors
            color="#ffffff"
            roughness={selectedMap === 'frozen' ? 0.56 : selectedMap === 'desert' ? 0.94 : 0.88}
            metalness={selectedMap === 'frozen' ? 0.1 : 0.02}
          />
        </mesh>
        <TrimeshCollider args={[vertices, indices]} friction={1.0} restitution={0} />
      </RigidBody>

      {/* Walkable slippery ice sheets over Frozen Kingdom river */}
      {selectedMap === 'frozen' &&
        iceSegments.map((seg, idx) => (
          <RigidBody key={`ice-${idx}`} type="fixed" colliders={false} friction={0.05}>
            <mesh position={[seg.x, WATER_LEVEL + 0.06, seg.z]} receiveShadow>
              <boxGeometry args={[21, 0.22, seg.lenZ]} />
              <meshPhysicalMaterial
                color="#bae6fd"
                roughness={0.08}
                metalness={0.12}
                clearcoat={1.0}
                transparent
                opacity={0.78}
              />
            </mesh>
            <CuboidCollider args={[10.5, 0.14, seg.lenZ * 0.5]} position={[seg.x, WATER_LEVEL + 0.05, seg.z]} />
          </RigidBody>
        ))}

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[bound, wallH, wallT]} position={[0, 12, -bound]} />
        <CuboidCollider args={[bound, wallH, wallT]} position={[0, 12, bound]} />
        <CuboidCollider args={[wallT, wallH, bound]} position={[-bound, 12, 0]} />
        <CuboidCollider args={[wallT, wallH, bound]} position={[bound, 12, 0]} />
      </RigidBody>

      {/* Player Starting Dais (styled per Kingdom biome) */}
      <RigidBody type="fixed" position={startDaisPos} colliders={false} friction={1.0}>
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[4.4, 5.0, 0.5, selectedMap === 'desert' ? 4 : 16]} />
          <meshStandardMaterial
            map={textures.stoneRuinColor}
            color={
              selectedMap === 'desert'
                ? '#e0bd7b'
                : selectedMap === 'frozen'
                  ? '#d8eefc'
                  : selectedMap === 'volcanic'
                    ? '#433d42'
                    : selectedMap === 'ancient'
                      ? '#a9b3ac'
                      : '#ffffff'
            }
            roughness={0.82}
            metalness={0.05}
          />
        </mesh>
        <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[3.4, 3.8, 0.22, 16]} />
          <meshStandardMaterial
            color={
              selectedMap === 'frozen'
                ? '#7dd3fc'
                : selectedMap === 'volcanic'
                  ? '#7c2d12'
                  : selectedMap === 'ancient'
                    ? '#c084fc'
                    : '#a49674'
            }
            roughness={0.68}
            metalness={0.14}
          />
        </mesh>
        <mesh position={[0, 0.7, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[1.6, 2.3, 24]} />
          <meshStandardMaterial
            color={
              selectedMap === 'frozen'
                ? '#38bdf8'
                : selectedMap === 'volcanic'
                  ? '#f97316'
                  : selectedMap === 'ancient'
                    ? '#c084fc'
                    : '#d4a038'
            }
            roughness={0.35}
            metalness={0.75}
          />
        </mesh>
        {[0, 1, 2, 3].map((idx) => {
          const ang = (idx * Math.PI) / 2 + Math.PI / 4;
          const crystalCol =
            selectedMap === 'frozen'
              ? '#38bdf8'
              : selectedMap === 'volcanic'
                ? '#fb923c'
                : selectedMap === 'ancient'
                  ? '#c084fc'
                  : '#fbbf24';
          return (
            <group key={idx} position={[Math.cos(ang) * 3.8, 0.35, Math.sin(ang) * 3.8]}>
              <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.5, 1.5, 0.5]} />
                <meshStandardMaterial
                  map={textures.stoneRuinColor}
                  color={
                    selectedMap === 'desert'
                      ? '#d9b573'
                      : selectedMap === 'frozen'
                        ? '#cde6f7'
                        : selectedMap === 'volcanic'
                          ? '#3a3438'
                          : '#ffffff'
                  }
                  roughness={0.85}
                />
              </mesh>
              <CuboidCollider args={[0.28, 0.9, 0.28]} position={[0, 0.9, 0]} />
              <mesh position={[0, 1.65, 0]}>
                <octahedronGeometry args={[0.24, 0]} />
                <meshStandardMaterial
                  color={crystalCol}
                  emissive={crystalCol}
                  emissiveIntensity={1.6}
                  roughness={0.25}
                />
              </mesh>
            </group>
          );
        })}
        <CylinderCollider args={[0.25, 4.95]} position={[0, 0.25, 0]} />
        <CylinderCollider args={[0.11, 3.65]} position={[0, 0.59, 0]} />
      </RigidBody>

      {/* Weapon Shop Armory Crate & Lantern Stand Colliders (matches CampSafeZoneStand) */}
      <RigidBody type="fixed" position={safeZoneCenter} colliders={false}>
        <group position={[-4.2, 0, -2.5]} rotation={[0, 0.55, 0]}>
          <CuboidCollider args={[0.78, 0.54, 0.53]} position={[0, 0.54, 0]} />
          <CylinderCollider args={[1.38, 0.1]} position={[0.92, 1.38, 0]} />
        </group>
      </RigidBody>

      {/* AI Rival Camp */}
      <RigidBody type="fixed" position={aiCampPos} colliders={false}>
        <mesh position={[0, 0.16, 0]} receiveShadow>
          <cylinderGeometry args={[3.2, 3.6, 0.32, 12]} />
          <meshStandardMaterial map={textures.stoneRuinColor} color="#7c6358" roughness={0.88} />
        </mesh>
        <group position={[2.6, 0.3, -2.4]}>
          <mesh position={[0, 1.6, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 3.2, 8]} />
            <meshStandardMaterial color="#4a3322" roughness={0.85} />
          </mesh>
          <mesh position={[0.45, 2.6, 0]} castShadow>
            <boxGeometry args={[0.9, 0.65, 0.05]} />
            <meshStandardMaterial color="#dc2626" roughness={0.7} />
          </mesh>
        </group>
        <CylinderCollider args={[0.16, 3.4]} position={[0, 0.16, 0]} />
        <CylinderCollider args={[1.6, 0.12]} position={[2.6, 1.9, -2.4]} />
      </RigidBody>
    </group>
  );
};
