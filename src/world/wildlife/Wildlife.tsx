import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { createRng } from '@/src/utils/rng';
import { getTerrainHeight, WATER_LEVEL } from '@/src/world/terrain/terrainMath';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { useGameStore } from '@/src/game/store/useGameStore';
import { isSoftwareGl } from '@/src/utils/glDetect';

const BIRD_COUNT = isSoftwareGl ? 8 : 14;
const BUTTERFLY_COUNT = isSoftwareGl ? 14 : 26;
const CRITTER_COUNT = 6;

export const Wildlife: React.FC = () => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const birdBodyRef = useRef<THREE.InstancedMesh>(null);
  const birdWingLRef = useRef<THREE.InstancedMesh>(null);
  const birdWingRRef = useRef<THREE.InstancedMesh>(null);
  const butterflyRef = useRef<THREE.InstancedMesh>(null);
  const critterRef = useRef<THREE.InstancedMesh>(null);

  const { birds, butterflies, critters } = useMemo(() => {
    const bundle = getMapBundle(selectedMap, layoutSeed);
    const rng = createRng(88421 + selectedMap.length * 99 + (layoutSeed % 997) * 53);
    const birdList = Array.from({ length: BIRD_COUNT }).map((_, i) => ({
      cx: (rng() - 0.5) * 140,
      cz: (rng() - 0.5) * 140,
      radius: 16 + rng() * 24,
      altitude: 16 + rng() * 14,
      speed: 0.28 + rng() * 0.25,
      phase: (i / BIRD_COUNT) * Math.PI * 2 + rng(),
      flapFreq: 6.5 + rng() * 2.5,
    }));

    const bfList: { x: number; y: number; z: number; phase: number; speed: number; color: THREE.Color }[] = [];
    const bfColors = [
      new THREE.Color('#facc15'),
      new THREE.Color('#38bdf8'),
      new THREE.Color('#fb7185'),
      new THREE.Color('#a78bfa'),
    ];
    for (let i = 0; i < BUTTERFLY_COUNT; i++) {
      const x = (rng() - 0.5) * 165;
      const z = (rng() - 0.5) * 165;
      const y = Math.max(WATER_LEVEL + 0.8, getTerrainHeight(x, z, selectedMap, layoutSeed) + 0.9 + rng() * 2.2);
      bfList.push({
        x,
        y,
        z,
        phase: rng() * Math.PI * 2,
        speed: 1.4 + rng() * 1.2,
        color: bfColors[i % bfColors.length],
      });
    }

    const critterSpots: [number, number][] = [
      [bundle.nwRuinsPos[0] + 9, bundle.nwRuinsPos[2] - 8],
      [bundle.grovePuzzlePos[0] - 8, bundle.grovePuzzlePos[2] + 8],
      [bundle.watchtowerPos[0] - 9, bundle.watchtowerPos[2] - 6],
      [bundle.archPos[0] + 10, bundle.archPos[2] + 8],
      [bundle.secretClearingPos[0] - 7, bundle.secretClearingPos[2] + 7],
      [bundle.shrinePos[0] + 8, bundle.shrinePos[2] - 8],
    ];
    const critterList = critterSpots.slice(0, CRITTER_COUNT).map(([x, z], i) => ({
      x,
      z,
      y: getTerrainHeight(x, z, selectedMap, layoutSeed),
      phase: i * 1.3,
      radius: 2.2 + (i % 3) * 0.9,
    }));

    return { birds: birdList, butterflies: bfList, critters: critterList };
  }, [selectedMap, layoutSeed]);

  useEffect(() => {
    if (butterflyRef.current) {
      butterflies.forEach((b, i) => butterflyRef.current!.setColorAt(i, b.color));
      if (butterflyRef.current.instanceColor) butterflyRef.current.instanceColor.needsUpdate = true;
    }
  }, [butterflies]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    if (useGameStore.getState().phase === 'paused') return;
    const t = state.clock.elapsedTime;

    // 1. Soaring & flapping tropical birds
    if (birdBodyRef.current && birdWingLRef.current && birdWingRRef.current) {
      for (let i = 0; i < BIRD_COUNT; i++) {
        const b = birds[i];
        const ang = t * b.speed + b.phase;
        const bx = b.cx + Math.cos(ang) * b.radius;
        const bz = b.cz + Math.sin(ang) * b.radius;
        const by = b.altitude + Math.sin(t * 1.1 + b.phase) * 1.6;
        const heading = -ang;
        const flap = Math.sin(t * b.flapFreq + b.phase) * 0.55;

        dummy.position.set(bx, by, bz);
        dummy.rotation.set(0, heading, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        birdBodyRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(bx, by, bz);
        dummy.rotation.set(0, heading, flap);
        dummy.updateMatrix();
        birdWingLRef.current.setMatrixAt(i, dummy.matrix);

        dummy.rotation.set(0, heading, -flap);
        dummy.updateMatrix();
        birdWingRRef.current.setMatrixAt(i, dummy.matrix);
      }
      birdBodyRef.current.instanceMatrix.needsUpdate = true;
      birdWingLRef.current.instanceMatrix.needsUpdate = true;
      birdWingRRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. Fluttering butterflies
    if (butterflyRef.current) {
      for (let i = 0; i < BUTTERFLY_COUNT; i++) {
        const bf = butterflies[i];
        const bx = bf.x + Math.sin(t * bf.speed + bf.phase) * 2.2;
        const by = bf.y + Math.sin(t * 3.8 + bf.phase) * 0.45;
        const bz = bf.z + Math.cos(t * bf.speed * 0.8 + bf.phase) * 2.2;
        const flutter = 0.35 + Math.abs(Math.sin(t * 14 + bf.phase)) * 0.8;
        dummy.position.set(bx, by, bz);
        dummy.rotation.set(0.2, t * 1.6 + bf.phase, 0);
        dummy.scale.set(flutter, 0.2, 0.7);
        dummy.updateMatrix();
        butterflyRef.current.setMatrixAt(i, dummy.matrix);
      }
      butterflyRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Hopping forest critters
    if (critterRef.current) {
      for (let i = 0; i < CRITTER_COUNT; i++) {
        const c = critters[i];
        const ang = t * 0.75 + c.phase;
        const cx = c.x + Math.cos(ang) * c.radius;
        const cz = c.z + Math.sin(ang) * c.radius;
        const hop = Math.abs(Math.sin(t * 4.2 + c.phase)) * 0.38;
        const groundY = Math.max(WATER_LEVEL + 0.12, getTerrainHeight(cx, cz, selectedMap, layoutSeed));
        const cy = groundY + 0.25 + hop;
        dummy.position.set(cx, cy, cz);
        dummy.rotation.set(0, -ang, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        critterRef.current.setMatrixAt(i, dummy.matrix);
      }
      critterRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const birdBodyColor =
    selectedMap === 'volcanic'
      ? '#1e293b'
      : selectedMap === 'frozen'
        ? '#f1f5f9'
        : selectedMap === 'desert'
          ? '#92400e'
          : selectedMap === 'ancient'
            ? '#4338ca'
            : '#ea580c';

  const birdWingColor =
    selectedMap === 'desert'
      ? '#f59e0b'
      : selectedMap === 'frozen'
        ? '#cbd5e1'
        : selectedMap === 'volcanic'
          ? '#dc2626'
          : selectedMap === 'ancient'
            ? '#a855f7'
            : '#2563eb';

  const critterColor =
    selectedMap === 'frozen'
      ? '#e2e8f0'
      : selectedMap === 'desert'
        ? '#d97706'
        : selectedMap === 'volcanic'
          ? '#44403c'
          : '#854d0e';

  return (
    <group name="wildlife">
      <instancedMesh ref={birdBodyRef} args={[undefined, undefined, BIRD_COUNT]} frustumCulled={false}>
        <coneGeometry args={[0.14, 0.62, 6]} />
        <meshStandardMaterial color={birdBodyColor} roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={birdWingLRef} args={[undefined, undefined, BIRD_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.68, 0.04, 0.24]} />
        <meshStandardMaterial color={birdWingColor} roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={birdWingRRef} args={[undefined, undefined, BIRD_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.68, 0.04, 0.24]} />
        <meshStandardMaterial color={birdWingColor} roughness={0.6} />
      </instancedMesh>

      <instancedMesh ref={butterflyRef} args={[undefined, undefined, BUTTERFLY_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.32, 0.16, 0.28]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>

      <instancedMesh ref={critterRef} args={[undefined, undefined, CRITTER_COUNT]} frustumCulled={false}>
        <sphereGeometry args={[0.22, 8, 8]} />
        <meshStandardMaterial color={critterColor} roughness={0.75} />
      </instancedMesh>
    </group>
  );
};
