import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { pushVfxEvent, runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { soundEngine } from '@/src/audio/soundEngine';

/**
 * Simulates & renders active projectiles (bow arrows, crossbow bolts, magic orbs)
 * inside the Physics world so Rapier obstacle raycasts prevent firing through walls.
 */
export const Projectiles: React.FC = () => {
  const { rapier, world } = useRapier();
  const groupRef = useRef<THREE.Group>(null);
  const meshMapRef = useRef<Map<number, THREE.Mesh>>(new Map());

  useEffect(() => {
    return () => {
      meshMapRef.current.forEach((m) => {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      meshMapRef.current.clear();
    };
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const store = useGameStore.getState();
    const group = groupRef.current;
    if (!group) return;

    if (store.phase !== 'playing') {
      if (runtimeState.projectiles.length > 0 && store.phase !== 'paused') {
        runtimeState.projectiles = [];
      }
    }

    const activeIds = new Set<number>();

    if (store.phase === 'playing') {
      const remaining: typeof runtimeState.projectiles = [];

      for (const proj of runtimeState.projectiles) {
        const vx = proj.vel[0];
        const vy = proj.vel[1];
        const vz = proj.vel[2];
        const speed = Math.hypot(vx, vy, vz);
        const stepDist = speed * dt;
        let hitSomething = false;

        // 1. Check wall/terrain obstacle collision via Rapier raycast
        if (stepDist > 0.001) {
          const ray = new rapier.Ray(
            { x: proj.pos[0], y: proj.pos[1], z: proj.pos[2] },
            { x: vx / speed, y: vy / speed, z: vz / speed }
          );
          const obsHit = world.castRay(ray, stepDist + 0.18, true);
          if (obsHit) {
            const parent = obsHit.collider.parent();
            const gHandle = runtimeState.guardianBodyHandle;
            const isGuardianBody = Boolean(parent && gHandle != null && parent.handle === gHandle);
            if (!isGuardianBody && (!parent || !parent.isDynamic())) {
              hitSomething = true;
            }
          }
        }

        if (!hitSomething) {
          proj.pos[0] += vx * dt;
          proj.pos[1] += vy * dt;
          proj.pos[2] += vz * dt;
          proj.rangeRemaining -= stepDist;

          // Slight arrow gravity drop for physical bow/crossbow feel
          if (
            proj.weaponId === 'bow' ||
            proj.weaponId === 'crossbow' ||
            proj.weaponId === 'phoenix_bow' ||
            proj.weaponId === 'crystal_crossbow'
          ) {
            proj.vel[1] -= (proj.weaponId === 'crystal_crossbow' ? 2.6 : 4.0) * dt;
          }

          if (proj.owner === 'player') {
            let splashTriggered = false;
            const triggerBurnSplash = (impactPos: [number, number, number], skipWildlifeId?: string) => {
              if (splashTriggered || proj.abilityType !== 'burn_aoe') return;
              splashTriggered = true;
              const splashDmg = Math.max(10, Math.round(proj.damage * 0.55));
              pushVfxEvent('impact', impactPos, 0, '#fb923c', 1.65);
              for (const w of store.wildlife) {
                if (w.dead || w.id === skipWildlifeId) continue;
                const wp = runtimeState.wildlifePositions[w.id] ?? w.pos;
                if (Math.hypot(wp[0] - impactPos[0], wp[1] - impactPos[1], wp[2] - impactPos[2]) <= 2.6) {
                  store.damageWildlife(w.id, splashDmg, 'player');
                }
              }
            };

            // Hit AI Rival?
            if (!store.aiDead && store.aiSpawnProtection <= 0 && !store.inSafeZone) {
              const [ax, ay, az] = runtimeState.aiPos;
              const dAI = Math.hypot(proj.pos[0] - ax, proj.pos[1] - (ay + 0.95), proj.pos[2] - az);
              if (dAI < 0.95) {
                store.damageAI(proj.damage, proj.weaponId);
                pushVfxEvent('impact', [...proj.pos], 0, proj.color, 1.1);
                triggerBurnSplash([...proj.pos]);
                soundEngine.playHit();
                hitSomething = true;
              }
            }
            // Hit Guardian?
            if (!hitSomething && !store.guardianDefeated && !runtimeState.guardianDead) {
              const [gx, gy, gz] = runtimeState.guardianPos;
              const dG = Math.hypot(proj.pos[0] - gx, proj.pos[1] - (gy + 1.7), proj.pos[2] - gz);
              if (dG < 1.95) {
                store.damageGuardian(proj.damage, 'player');
                pushVfxEvent('impact', [...proj.pos], 0, proj.color, 1.35);
                triggerBurnSplash([...proj.pos]);
                soundEngine.playHit();
                hitSomething = true;
              }
            }
            // Hit Dangerous Wildlife?
            if (!hitSomething) {
              for (const w of store.wildlife) {
                if (w.dead) continue;
                const wp = runtimeState.wildlifePositions[w.id] ?? w.pos;
                const dW = Math.hypot(proj.pos[0] - wp[0], proj.pos[1] - (wp[1] + 0.75), proj.pos[2] - wp[2]);
                if (dW < 1.25) {
                  store.damageWildlife(w.id, proj.damage, 'player');
                  pushVfxEvent('impact', [...proj.pos], 0, proj.color, 1.05);
                  triggerBurnSplash([...proj.pos], w.id);
                  soundEngine.playHit();
                  hitSomething = true;
                  break;
                }
              }
            }
          } else {
            // AI projectile hitting Player
            if (!store.playerDead && store.playerSpawnProtection <= 0 && !store.inSafeZone) {
              const [px, py, pz] = runtimeState.playerPos;
              const dP = Math.hypot(proj.pos[0] - px, proj.pos[1] - (py + 0.95), proj.pos[2] - pz);
              if (dP < 0.95) {
                store.damagePlayer(proj.damage, 'AI Rival', true);
                pushVfxEvent('impact', [...proj.pos], 0, '#ef4444', 1.0);
                soundEngine.playHit();
                hitSomething = true;
              }
            }
          }
        } else {
          pushVfxEvent('impact', [...proj.pos], 0, proj.color, 0.75);
        }

        if (!hitSomething && proj.rangeRemaining > 0) {
          remaining.push(proj);
          activeIds.add(proj.id);

          let mesh = meshMapRef.current.get(proj.id);
          if (!mesh) {
            const isMagic = proj.weaponId === 'magic_staff' || proj.weaponId === 'inferno_staff';
            const isCrystal = proj.weaponId === 'crystal_crossbow';
            const geo = isMagic
              ? new THREE.OctahedronGeometry(proj.weaponId === 'inferno_staff' ? 0.23 : 0.18, 1)
              : isCrystal
                ? new THREE.ConeGeometry(0.055, 0.78, 4)
                : new THREE.CylinderGeometry(0.025, 0.025, 0.68, 6);
            if (!isMagic) geo.rotateX(Math.PI / 2);
            const mat = new THREE.MeshStandardMaterial({
              color: proj.color,
              emissive: proj.color,
              emissiveIntensity: isMagic ? 1.85 : isCrystal || proj.weaponId === 'phoenix_bow' ? 1.4 : 0.75,
              roughness: 0.18,
            });
            mesh = new THREE.Mesh(geo, mat);
            group.add(mesh);
            meshMapRef.current.set(proj.id, mesh);
          }
          mesh.position.set(proj.pos[0], proj.pos[1], proj.pos[2]);
          mesh.lookAt(proj.pos[0] + vx, proj.pos[1] + vy, proj.pos[2] + vz);
        }
      }

      runtimeState.projectiles = remaining;
    }

    // Clean up expired projectile meshes
    for (const [id, mesh] of meshMapRef.current.entries()) {
      if (!activeIds.has(id)) {
        group.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        meshMapRef.current.delete(id);
      }
    }
  });

  return <group ref={groupRef} name="projectiles" />;
};
