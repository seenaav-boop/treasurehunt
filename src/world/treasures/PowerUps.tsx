import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PowerUpRuntime } from '@/src/types/game';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { soundEngine } from '@/src/audio/soundEngine';

const SinglePowerUp: React.FC<{ item: PowerUpRuntime }> = ({ item }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!item.available || !groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.rotation.y = t * 2.0;
    groupRef.current.position.y = item.position[1] + Math.sin(t * 3.0) * 0.18;
  });

  if (!item.available) return null;

  return (
    <group ref={groupRef} position={item.position}>
      {item.type === 'speed' && (
        <group>
          <mesh>
            <octahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial
              color="#22d3ee"
              emissive="#06b6d4"
              emissiveIntensity={1.1}
              roughness={0.2}
              metalness={0.4}
            />
          </mesh>
          <mesh rotation={[0.6, 0, 0.4]}>
            <torusGeometry args={[0.56, 0.045, 8, 20]} />
            <meshStandardMaterial color="#a5f3fc" emissive="#22d3ee" emissiveIntensity={0.8} />
          </mesh>
        </group>
      )}
      {item.type === 'detector' && (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.38, 0.38, 0.12, 16]} />
            <meshStandardMaterial
              color="#facc15"
              emissive="#eab308"
              emissiveIntensity={1.0}
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, 0.35, 0]}>
            <coneGeometry args={[0.14, 0.35, 6]} />
            <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.0} />
          </mesh>
        </group>
      )}
      {item.type === 'shield' && (
        <group>
          <mesh>
            <icosahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial
              color="#60a5fa"
              emissive="#2563eb"
              emissiveIntensity={1.0}
              roughness={0.15}
              metalness={0.5}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[0.55, 0.04, 8, 20]} />
            <meshStandardMaterial color="#93c5fd" emissive="#3b82f6" emissiveIntensity={0.8} />
          </mesh>
        </group>
      )}
    </group>
  );
};

export const PowerUps: React.FC = () => {
  const powerUps = useGameStore((s) => s.powerUps);

  useFrame(() => {
    const store = useGameStore.getState();
    if (store.phase !== 'playing') return;

    const [px, py, pz] = runtimeState.playerPos;
    for (const p of store.powerUps) {
      if (!p.available) continue;
      const horizDist = Math.hypot(p.position[0] - px, p.position[2] - pz);
      const absDy = Math.abs(p.position[1] - (py + 0.8));
      if (horizDist < 2.35 && absDy < 2.6) {
        const activated = store.collectPowerUp(p.id);
        if (activated) {
          soundEngine.playPowerUp();
        }
        break;
      }
    }
  });

  return (
    <group name="powerups">
      {powerUps.map((p) => (
        <SinglePowerUp key={p.id} item={p} />
      ))}
    </group>
  );
};
