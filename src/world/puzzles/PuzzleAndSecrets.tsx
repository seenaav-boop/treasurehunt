import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { consumeInteractBuffer, formatKeyCode, hasInteractBuffer } from '@/src/game/input/useInput';
import { soundEngine } from '@/src/audio/soundEngine';
import { ProceduralTextureSet } from '@/src/utils/textures';
import { getTerrainHeight, WATER_LEVEL } from '@/src/world/terrain/terrainMath';

interface PuzzleAndSecretsProps {
  textures: ProceduralTextureSet;
}

export const PuzzleAndSecrets: React.FC<PuzzleAndSecretsProps> = ({ textures }) => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const solvedPuzzles = useGameStore((s) => s.solvedPuzzles);
  const discoveredSecrets = useGameStore((s) => s.discoveredSecrets);
  const bundle = getMapBundle(selectedMap, layoutSeed);

  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const store = useGameStore.getState();
    const t = state.clock.elapsedTime;

    ringRefs.current.forEach((mesh, idx) => {
      if (mesh) {
        mesh.rotation.z = t * (idx % 2 === 0 ? 0.7 : -0.7);
      }
    });

    if (store.phase !== 'playing') return;

    const [px, py, pz] = runtimeState.playerPos;
    const kb = store.settings.keyBindings;
    const interactKey = formatKeyCode(kb.interact);
    const jumpKey = formatKeyCode(kb.jump);
    const forwardKey = formatKeyCode(kb.forward);

    // 1. Secret location proximity discovery
    for (const sec of bundle.secrets) {
      if (store.discoveredSecrets.includes(sec.id)) continue;
      const dist = Math.hypot(px - sec.position[0], pz - sec.position[2]);
      if (dist < sec.radius && Math.abs(py - sec.position[1]) < 8.5) {
        store.discoverSecret(sec.id);
        soundEngine.playSecretFound();
      }
    }

    // 2. Interactive Puzzle Pedestal & Climb Contextual Prompts
    let prompt: string | null = null;
    for (const puz of bundle.puzzles) {
      if (store.solvedPuzzles.includes(puz.id)) continue;
      const dCenterXZ = Math.hypot(px - puz.position[0], pz - puz.position[2]);
      const dPedXZ = Math.hypot(px - (puz.position[0] - 2.3), pz - (puz.position[2] + 1.4));
      const dY = Math.abs(py - puz.position[1]);
      if ((dCenterXZ < 4.5 || dPedXZ < 3.6) && dY < 3.6) {
        prompt = `Press [${interactKey}] to solve Ancient Puzzle: ${puz.title}`;
        if (hasInteractBuffer() && consumeInteractBuffer()) {
          soundEngine.playPuzzleClick(false);
          store.openPuzzle(puz.id);
        }
        break;
      }
    }

    if (!prompt) {
      for (const cw of bundle.climbWalls) {
        if (Math.hypot(px - cw.position[0], pz - cw.position[2]) < 2.6) {
          prompt = `Approach & hold [${forwardKey}] or [${jumpKey}] to Climb Wall`;
          break;
        }
      }
    }

    if (prompt) {
      store.setNearbyPrompt(prompt);
    } else if (
      store.nearbyPrompt &&
      (store.nearbyPrompt.includes('Ancient Puzzle') || store.nearbyPrompt.includes('Climb Wall'))
    ) {
      store.setNearbyPrompt(null);
    }
  });

  const stoneTint =
    selectedMap === 'desert'
      ? '#d4b483'
      : selectedMap === 'frozen'
        ? '#cfe3ef'
        : selectedMap === 'volcanic'
          ? '#574f54'
          : selectedMap === 'ancient'
            ? '#97a69b'
            : '#8d9992';

  return (
    <group name="puzzles-and-secrets">
      {/* 1. Ancient Puzzle Pedestals */}
      {bundle.puzzles.map((puz, idx) => {
        const solved = solvedPuzzles.includes(puz.id);
        return (
          <group key={puz.id} position={[puz.position[0] - 2.3, puz.position[1], puz.position[2] + 1.4]}>
            <RigidBody type="fixed" colliders={false}>
              <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.52, 0.68, 1.1, 8]} />
                <meshStandardMaterial map={textures.stoneRuinColor} roughness={0.85} />
              </mesh>
              <CuboidCollider args={[0.55, 0.55, 0.55]} position={[0, 0.55, 0]} />
            </RigidBody>
            <mesh
              ref={(el) => {
                ringRefs.current[idx] = el;
              }}
              position={[0, 1.38, 0]}
              rotation={[0.35, 0, 0]}
            >
              <torusGeometry args={[0.42, 0.075, 8, 20]} />
              <meshStandardMaterial
                color={solved ? '#10b981' : '#f59e0b'}
                emissive={solved ? '#10b981' : '#d97706'}
                emissiveIntensity={solved ? 1.2 : 0.85}
                metalness={0.7}
                roughness={0.25}
              />
            </mesh>
          </group>
        );
      })}

      {/* 2. Climbable Vine Stone Walls */}
      {bundle.climbWalls.map((cw) => {
        const rungs = Math.floor(cw.height / 0.65);
        return (
          <group key={cw.id} position={cw.position} rotation={[0, cw.rotY, 0]}>
            <RigidBody type="fixed" colliders={false}>
              <mesh position={[0, cw.height * 0.5, 0.25]} castShadow receiveShadow>
                <boxGeometry args={[2.2, cw.height, 0.5]} />
                <meshStandardMaterial map={textures.stoneRuinColor} roughness={0.9} />
              </mesh>
              <CuboidCollider args={[1.1, cw.height * 0.5, 0.25]} position={[0, cw.height * 0.5, 0.25]} />
            </RigidBody>
            {Array.from({ length: rungs }).map((_, rIdx) => (
              <mesh key={rIdx} position={[0, 0.45 + rIdx * 0.62, -0.04]} castShadow>
                <cylinderGeometry args={[0.065, 0.065, 1.75, 8]} />
                <meshStandardMaterial color="#3f6212" roughness={0.8} />
              </mesh>
            ))}
            <mesh position={[-0.85, cw.height * 0.5, -0.02]}>
              <cylinderGeometry args={[0.055, 0.055, cw.height, 6]} />
              <meshStandardMaterial color="#4d7c0f" roughness={0.85} />
            </mesh>
            <mesh position={[0.85, cw.height * 0.5, -0.02]}>
              <cylinderGeometry args={[0.055, 0.055, cw.height, 6]} />
              <meshStandardMaterial color="#4d7c0f" roughness={0.85} />
            </mesh>
          </group>
        );
      })}

      {/* 3. Open Ancient Standing-Stone Sanctuary */}
      <group position={bundle.secretClearingPos}>
        <RigidBody type="fixed" colliders={false}>
          <mesh position={[0, 0.14, 0]} receiveShadow>
            <cylinderGeometry args={[4.4, 4.9, 0.28, 16]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.9} />
          </mesh>
          <CylinderCollider args={[0.14, 4.7]} position={[0, 0.14, 0]} />

          {Array.from({ length: 5 }).map((_, mIdx) => {
            const ang = (mIdx / 5) * Math.PI * 2 + 0.35;
            const r = 3.9;
            const h = 2.6 + (mIdx % 2) * 0.9;
            return (
              <group
                key={`sanctuary-pillar-${mIdx}`}
                position={[Math.cos(ang) * r, 0.22, Math.sin(ang) * r]}
                rotation={[0, ang, (mIdx % 2 === 0 ? 1 : -1) * 0.05]}
              >
                <mesh position={[0, h * 0.5, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.38, 0.48, h, 7]} />
                  <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.88} />
                </mesh>
                <CylinderCollider args={[h * 0.5, 0.46]} position={[0, h * 0.5, 0]} />
              </group>
            );
          })}
        </RigidBody>

        {/* Sanctuary Crystal Marker */}
        <mesh position={[0, 2.35, 0]}>
          <octahedronGeometry args={[0.34, 0]} />
          <meshStandardMaterial
            color={discoveredSecrets.includes('secret-vault') ? '#fbbf24' : '#38bdf8'}
            emissive={discoveredSecrets.includes('secret-vault') ? '#f59e0b' : '#0284c7'}
            emissiveIntensity={1.4}
          />
        </mesh>
      </group>
    </group>
  );
};
