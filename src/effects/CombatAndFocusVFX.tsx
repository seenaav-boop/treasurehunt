import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';

interface ActiveVfx {
  id: number;
  kind: 'slash' | 'dash' | 'land' | 'impact';
  age: number;
  duration: number;
  scale: number;
  mesh: THREE.Object3D;
}

/**
 * Renders crisp pooled 3D gameplay VFX:
 * - Melee weapon slash arcs
 * - Dodge dash speed rings
 * - Heavy landing dust shockwaves
 * - Hit impact sparks
 * - Focus Pulse expanding sonar dome + temporary relic beacons
 */
export const CombatAndFocusVFX: React.FC = () => {
  const vfxGroupRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const pulseDomeRef = useRef<THREE.Mesh>(null);
  const beaconsGroupRef = useRef<THREE.Group>(null);
  const activeVfxRef = useRef<ActiveVfx[]>([]);
  const processedIdsRef = useRef<Set<number>>(new Set());

  const treasures = useGameStore((s) => s.treasures);
  const matchId = useGameStore((s) => s.matchId);

  useEffect(() => {
    processedIdsRef.current.clear();
  }, [matchId]);

  useEffect(() => {
    return () => {
      for (const item of activeVfxRef.current) {
        item.mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
            ((obj as THREE.Mesh).material as THREE.Material).dispose();
          }
        });
      }
      activeVfxRef.current = [];
    };
  }, []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const parent = vfxGroupRef.current;
    if (!parent) return;

    // 1. Consume newly pushed VFX events
    if (runtimeState.vfxEvents.length > 0) {
      for (const evt of runtimeState.vfxEvents) {
        if (processedIdsRef.current.has(evt.id)) continue;
        processedIdsRef.current.add(evt.id);

        if (evt.kind === 'slash') {
          const geo = new THREE.RingGeometry(0.95, 1.55, 20, 1, -Math.PI * 0.48, Math.PI * 0.96);
          const mat = new THREE.MeshBasicMaterial({
            color: evt.color,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(evt.pos[0], evt.pos[1], evt.pos[2]);
          mesh.rotation.order = 'YXZ';
          mesh.rotation.y = evt.yaw;
          mesh.rotation.x = Math.PI / 2 - 0.18;
          mesh.rotation.z = -0.35;
          parent.add(mesh);
          activeVfxRef.current.push({
            id: evt.id,
            kind: 'slash',
            age: 0,
            duration: 0.22,
            scale: evt.scale ?? 1,
            mesh,
          });
        } else if (evt.kind === 'dash' || evt.kind === 'land') {
          const geo = new THREE.RingGeometry(0.32, 0.56, 24);
          const mat = new THREE.MeshBasicMaterial({
            color: evt.color,
            transparent: true,
            opacity: 0.78,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(evt.pos[0], evt.pos[1], evt.pos[2]);
          mesh.rotation.x = -Math.PI / 2;
          parent.add(mesh);
          activeVfxRef.current.push({
            id: evt.id,
            kind: evt.kind,
            age: 0,
            duration: evt.kind === 'dash' ? 0.32 : 0.42,
            scale: evt.scale ?? 1,
            mesh,
          });
        } else if (evt.kind === 'impact') {
          const grp = new THREE.Group();
          grp.position.set(evt.pos[0], evt.pos[1], evt.pos[2]);
          const sparkCount = (evt.scale ?? 1) >= 1.25 ? 10 : 6;
          for (let i = 0; i < sparkCount; i++) {
            const ang = (i / sparkCount) * Math.PI * 2;
            const sGeo = new THREE.OctahedronGeometry((evt.scale ?? 1) >= 1.25 ? 0.13 : 0.11, 0);
            const sMat = new THREE.MeshBasicMaterial({
              color: i % 2 === 0 ? '#ffffff' : evt.color,
              transparent: true,
              opacity: 0.95,
            });
            const spark = new THREE.Mesh(sGeo, sMat);
            const spd = (evt.scale ?? 1) >= 1.25 ? 4.6 : 3.8;
            spark.userData = { vx: Math.cos(ang) * spd, vy: 1.8 + (i % 2) * 1.6, vz: Math.sin(ang) * spd };
            grp.add(spark);
          }
          parent.add(grp);
          activeVfxRef.current.push({
            id: evt.id,
            kind: 'impact',
            age: 0,
            duration: 0.3,
            scale: evt.scale ?? 1,
            mesh: grp,
          });
        }
      }
      runtimeState.vfxEvents = [];
      if (processedIdsRef.current.size > 120) {
        processedIdsRef.current.clear();
      }
    }

    // 2. Animate & expire active transient VFX
    const alive: ActiveVfx[] = [];
    for (const item of activeVfxRef.current) {
      item.age += dt;
      if (item.age >= item.duration) {
        parent.remove(item.mesh);
        item.mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
            ((obj as THREE.Mesh).material as THREE.Material).dispose();
          }
        });
        continue;
      }
      alive.push(item);
      const p = item.age / item.duration;

      if (item.kind === 'slash') {
        const m = item.mesh as THREE.Mesh;
        m.scale.setScalar((0.85 + p * 0.45) * item.scale);
        m.rotation.z = -0.35 + p * 1.15;
        (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - p));
      } else if (item.kind === 'dash' || item.kind === 'land') {
        const m = item.mesh as THREE.Mesh;
        const maxExpand = item.kind === 'dash' ? 2.4 : 3.3;
        m.scale.setScalar((0.75 + p * maxExpand) * item.scale);
        (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.78 * (1 - p));
      } else if (item.kind === 'impact') {
        item.mesh.children.forEach((child) => {
          const c = child as THREE.Mesh;
          const { vx, vy, vz } = c.userData as { vx: number; vy: number; vz: number };
          c.position.set(vx * item.age, vy * item.age - 4.5 * item.age * item.age, vz * item.age);
          c.scale.setScalar(Math.max(0.1, (1 - p) * item.scale));
          (c.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p);
        });
      }
    }
    activeVfxRef.current = alive;

    // 3. Expanding Focus Pulse Sonar Wave
    const waveAge = runtimeState.focusPulseWaveAge;
    const waveActive = waveAge >= 0 && waveAge < 1.25;
    if (pulseRingRef.current && pulseDomeRef.current) {
      pulseRingRef.current.visible = waveActive;
      pulseDomeRef.current.visible = waveActive;
      if (waveActive) {
        const p = waveAge / 1.25;
        const radius = 1.5 + p * 68;
        const [px, py, pz] = runtimeState.playerPos;
        pulseRingRef.current.position.set(px, py + 0.3, pz);
        pulseRingRef.current.scale.setScalar(radius);
        (pulseRingRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.7 * (1 - p));

        pulseDomeRef.current.position.set(px, py + 0.3, pz);
        pulseDomeRef.current.scale.setScalar(radius);
        (pulseDomeRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.12 * (1 - p));
      }
    }

    // 4. Focus Beacons visibility & subtle pulse
    if (beaconsGroupRef.current) {
      const active = runtimeState.focusPulseRemaining > 0;
      beaconsGroupRef.current.visible = active;
      if (active) {
        const pulse = 0.75 + Math.sin(state.clock.elapsedTime * 6) * 0.25;
        const fade = Math.min(1, runtimeState.focusPulseRemaining / 1.0);
        beaconsGroupRef.current.children.forEach((child) => {
          const m = child as THREE.Mesh;
          if (m.material) {
            (m.material as THREE.MeshBasicMaterial).opacity = 0.28 * pulse * fade;
          }
        });
      }
    }
  });

  return (
    <group name="combat-and-focus-vfx">
      <group ref={vfxGroupRef} />

      {/* Expanding Focus Sonar Ring & Wireframe Dome */}
      <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.92, 1.0, 48]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.7} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={pulseDomeRef} visible={false}>
        <sphereGeometry args={[1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshBasicMaterial color="#22d3ee" wireframe transparent opacity={0.12} depthWrite={false} />
      </mesh>

      {/* Focus Pulse Temporary Treasure Sky Beacons */}
      <group ref={beaconsGroupRef} visible={false}>
        {treasures
          .filter((t) => t.spawned && t.collectedBy === null)
          .map((t) => (
            <mesh key={`fb-${t.id}`} position={[t.position[0], t.position[1] + 15, t.position[2]]}>
              <cylinderGeometry args={[0.14, 0.55, 30, 10, 1, true]} />
              <meshBasicMaterial
                color={t.unlocked ? '#22d3ee' : '#f43f5e'}
                transparent
                opacity={0.28}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          ))}
      </group>
    </group>
  );
};
