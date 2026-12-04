import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { getTerrainHeight } from '@/src/world/terrain/terrainMath';
import { soundEngine } from '@/src/audio/soundEngine';
import { WorldHealthBar } from '@/src/world/combat/WorldHealthBar';

/**
 * Ancient Jungle Sentinel Boss protecting the Legendary Guardian Relic Chest.
 * Patrols the sanctuary, telegraphs ground shockwave slams, and can be defeated
 * with melee or ranged weapons to unlock the chest and earn +90 Coins.
 */
export const GuardianChallenge: React.FC = () => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const guardianDefeated = useGameStore((s) => s.guardianDefeated);
  const bundle = useMemo(() => getMapBundle(selectedMap, layoutSeed), [selectedMap, layoutSeed]);
  const gDef = bundle.guardian;

  const bodyRef = useRef<RapierRigidBody>(null);
  const modelRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const telegraphRingRef = useRef<THREE.Mesh>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const { rapier, world } = useRapier();
  const windupRef = useRef(0);
  const cooldownRef = useRef(0);
  const yawRef = useRef(0);
  const obsRayRef = useRef(new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }));

  useEffect(() => {
    return () => {
      runtimeState.guardianBodyHandle = null;
    };
  }, []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const store = useGameStore.getState();
    const t = state.clock.elapsedTime;

    if (store.guardianDefeated || runtimeState.guardianDead) {
      runtimeState.guardianBodyHandle = null;
      if (modelRef.current) {
        modelRef.current.scale.y = THREE.MathUtils.damp(modelRef.current.scale.y, 0.12, 5, dt);
        modelRef.current.position.y = THREE.MathUtils.damp(modelRef.current.position.y, -1.1, 5, dt);
      }
      if (telegraphRingRef.current) telegraphRingRef.current.visible = false;
      return;
    }

    runtimeState.guardianBodyHandle = bodyRef.current ? bodyRef.current.handle : null;

    if (modelRef.current) {
      modelRef.current.scale.y = THREE.MathUtils.damp(modelRef.current.scale.y, 1, 8, dt);
      modelRef.current.position.y = THREE.MathUtils.damp(modelRef.current.position.y, 0, 8, dt);
    }

    if (store.phase !== 'playing') return;

    const [gx, gy, gz] = runtimeState.guardianPos;
    const [px, py, pz] = runtimeState.playerPos;
    const distToPlayer = Math.hypot(px - gx, pz - gz);
    const distFromHome = Math.hypot(px - gDef.position[0], pz - gDef.position[2]);

    const aggro =
      !store.playerDead &&
      store.playerSpawnProtection <= 0 &&
      !store.inSafeZone &&
      distFromHome < 20;

    if (cooldownRef.current > 0) cooldownRef.current = Math.max(0, cooldownRef.current - dt);

    let nextX = gx;
    let nextZ = gz;

    if (windupRef.current > 0) {
      windupRef.current -= dt;
      // Telegraphed ground slam expanding ring
      if (telegraphRingRef.current) {
        telegraphRingRef.current.visible = true;
        const progress = 1 - Math.max(0, windupRef.current) / 1.05;
        telegraphRingRef.current.scale.setScalar(0.3 + progress * 1.1);
      }
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = -1.9;
        rightArmRef.current.rotation.x = -1.9;
      }
      if (windupRef.current <= 0) {
        if (telegraphRingRef.current) telegraphRingRef.current.visible = false;
        cooldownRef.current = 2.6;
        runtimeState.shakeIntensity = Math.max(runtimeState.shakeIntensity, 0.32);
        soundEngine.playGuardianRoar();
        if (distToPlayer < 4.6 && !store.playerDead && store.playerSpawnProtection <= 0) {
          store.damagePlayer(gDef.attackDamage, gDef.name, false);
          soundEngine.playHit();
        }
      }
    } else {
      if (telegraphRingRef.current) telegraphRingRef.current.visible = false;

      if (aggro) {
        const dx = px - gx;
        const dz = pz - gz;
        const d = Math.hypot(dx, dz) || 1;
        yawRef.current = Math.atan2(dx, dz);

        if (d > 3.1) {
          const speed = 3.8;
          nextX += (dx / d) * speed * dt;
          nextZ += (dz / d) * speed * dt;
        } else if (cooldownRef.current <= 0) {
          windupRef.current = 1.05;
          soundEngine.playGuardianRoar();
        }
      } else {
        // Patrol circle around guardian chest
        const patAngle = t * 0.48;
        const targetX = gDef.position[0] + Math.cos(patAngle) * gDef.patrolRadius;
        const targetZ = gDef.position[2] + Math.sin(patAngle) * gDef.patrolRadius;
        const dx = targetX - gx;
        const dz = targetZ - gz;
        const d = Math.hypot(dx, dz) || 1;
        if (d > 0.25) {
          nextX += (dx / d) * 2.4 * dt;
          nextZ += (dz / d) * 2.4 * dt;
          yawRef.current = Math.atan2(dx, dz);
        }
      }

      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = Math.sin(t * 2.5) * 0.25;
        rightArmRef.current.rotation.x = -Math.sin(t * 2.5) * 0.25;
      }
    }

    const moveDx = nextX - gx;
    const moveDz = nextZ - gz;
    const stepLen = Math.hypot(moveDx, moveDz);
    if (stepLen > 0.0005) {
      const rx = moveDx / stepLen;
      const rz = moveDz / stepLen;
      const perpX = -rz;
      const perpZ = rx;
      const guardianRadius = 1.05;
      const probeY = gy + 1.05;
      let bestHit: ReturnType<typeof world.castRayAndGetNormal> = null;
      let bestToi = Infinity;

      for (const lat of [0, 0.72, -0.72]) {
        const ray = obsRayRef.current;
        ray.origin.x = gx + perpX * lat;
        ray.origin.y = probeY;
        ray.origin.z = gz + perpZ * lat;
        ray.dir.x = rx;
        ray.dir.y = 0;
        ray.dir.z = rz;
        const hit = world.castRayAndGetNormal(
          ray,
          stepLen + guardianRadius,
          true,
          undefined,
          undefined,
          undefined,
          bodyRef.current ?? undefined
        );
        if (
          hit &&
          !hit.collider.parent()?.isDynamic() &&
          Math.abs(hit.normal.y) < 0.62 &&
          hit.timeOfImpact < bestToi
        ) {
          bestToi = hit.timeOfImpact;
          bestHit = hit;
        }
      }

      if (bestHit) {
        const nx = bestHit.normal.x;
        const nz = bestHit.normal.z;
        const nLen = Math.hypot(nx, nz) || 1;
        const unx = nx / nLen;
        const unz = nz / nLen;
        const dot = rx * unx + rz * unz;
        let sx = dot < 0 ? rx - dot * unx : rx;
        let sz = dot < 0 ? rz - dot * unz : rz;
        if (Math.hypot(sx, sz) < 0.2) {
          sx = -unz;
          sz = unx;
        }
        const sLen = Math.hypot(sx, sz) || 1;
        const sdx = sx / sLen;
        const sdz = sz / sLen;
        const ray = obsRayRef.current;
        ray.origin.x = gx;
        ray.origin.y = probeY;
        ray.origin.z = gz;
        ray.dir.x = sdx;
        ray.dir.y = 0;
        ray.dir.z = sdz;
        const slideHit = world.castRayAndGetNormal(
          ray,
          stepLen + guardianRadius,
          true,
          undefined,
          undefined,
          undefined,
          bodyRef.current ?? undefined
        );
        if (slideHit && !slideHit.collider.parent()?.isDynamic() && Math.abs(slideHit.normal.y) < 0.62) {
          const avail = Math.max(0, slideHit.timeOfImpact - guardianRadius);
          nextX = gx + sdx * Math.min(stepLen, avail);
          nextZ = gz + sdz * Math.min(stepLen, avail);
        } else {
          nextX = gx + sdx * stepLen;
          nextZ = gz + sdz * stepLen;
        }
      }
    }

    const nextY = getTerrainHeight(nextX, nextZ, store.settings.selectedMap, store.layoutSeed);
    runtimeState.guardianPos[0] = nextX;
    runtimeState.guardianPos[1] = nextY;
    runtimeState.guardianPos[2] = nextZ;

    if (bodyRef.current) {
      bodyRef.current.setNextKinematicTranslation({ x: nextX, y: nextY, z: nextZ });
    }
    if (modelRef.current) {
      modelRef.current.rotation.y = yawRef.current;
    }
    if (coreMatRef.current) {
      coreMatRef.current.emissiveIntensity = windupRef.current > 0 ? 2.4 : 0.9 + Math.sin(t * 3) * 0.3;
    }
  });

  const baseColor = selectedMap === 'desert' ? '#9a7b4f' : selectedMap === 'volcanic' ? '#334155' : '#475569';
  const runeColor = selectedMap === 'volcanic' ? '#f43f5e' : '#a855f7';

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      position={gDef.position}
      colliders={false}
    >
      {!guardianDefeated && <CapsuleCollider args={[1.15, 0.95]} position={[0, 1.85, 0]} />}
      <WorldHealthBar
        yOffset={3.85}
        width={1.95}
        maxHealth={gDef.maxHealth}
        getHealth={() => useGameStore.getState().guardianHealth}
        getDead={() => useGameStore.getState().guardianDefeated}
        barColor="#22c55e"
      />
      <group ref={modelRef}>
        {/* Lower Torso & Legs */}
        <mesh position={[-0.45, 0.72, 0]} castShadow>
          <boxGeometry args={[0.56, 1.4, 0.58]} />
          <meshStandardMaterial color={baseColor} roughness={0.85} />
        </mesh>
        <mesh position={[0.45, 0.72, 0]} castShadow>
          <boxGeometry args={[0.56, 1.4, 0.58]} />
          <meshStandardMaterial color={baseColor} roughness={0.85} />
        </mesh>

        {/* Monolithic Stone Chest */}
        <mesh position={[0, 1.95, 0]} castShadow>
          <boxGeometry args={[1.65, 1.38, 0.96]} />
          <meshStandardMaterial color={baseColor} roughness={0.82} />
        </mesh>

        {/* Glowing Arcane Runic Core */}
        <mesh position={[0, 1.98, 0.49]}>
          <octahedronGeometry args={[0.32, 0]} />
          <meshStandardMaterial
            ref={coreMatRef}
            color={runeColor}
            emissive={runeColor}
            emissiveIntensity={1.1}
            roughness={0.2}
          />
        </mesh>

        {/* Crowned Head & Glowing Eyes */}
        <mesh position={[0, 2.95, 0.05]} castShadow>
          <boxGeometry args={[0.78, 0.68, 0.72]} />
          <meshStandardMaterial color={baseColor} roughness={0.8} />
        </mesh>
        {[-0.18, 0.18].map((ex, i) => (
          <mesh key={i} position={[ex, 2.98, 0.42]}>
            <boxGeometry args={[0.14, 0.08, 0.05]} />
            <meshBasicMaterial color="#fde047" />
          </mesh>
        ))}

        {/* Articulated Heavy Stone Arms */}
        <group ref={leftArmRef} position={[-1.12, 2.38, 0]}>
          <mesh position={[0, -0.68, 0]} castShadow>
            <boxGeometry args={[0.48, 1.55, 0.52]} />
            <meshStandardMaterial color={baseColor} roughness={0.85} />
          </mesh>
        </group>
        <group ref={rightArmRef} position={[1.12, 2.38, 0]}>
          <mesh position={[0, -0.68, 0]} castShadow>
            <boxGeometry args={[0.48, 1.55, 0.52]} />
            <meshStandardMaterial color={baseColor} roughness={0.85} />
          </mesh>
        </group>
      </group>

      {/* Telegraphed AoE Slam Ring */}
      <mesh
        ref={telegraphRingRef}
        position={[0, 0.12, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[3.4, 4.4, 32]} />
        <meshBasicMaterial color="#f43f5e" transparent opacity={0.62} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </RigidBody>
  );
};
