import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { DangerousAnimalDef } from '@/src/types/game';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { pushDamagePopup, runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { getTerrainHeight, UNDERGROUND_FLOOR_Y, WATER_LEVEL } from '@/src/world/terrain/terrainMath';
import { soundEngine } from '@/src/audio/soundEngine';
import { getEventGameplayModifiers } from '@/src/game/events/weatherEffects';
import { WorldHealthBar } from '@/src/world/combat/WorldHealthBar';

interface WildlifeAgentProps {
  def: DangerousAnimalDef;
}

const WildlifeAgent: React.FC<WildlifeAgentProps> = ({ def }) => {
  const groupRef = useRef<THREE.Group>(null);
  const limbARef = useRef<THREE.Group>(null);
  const limbBRef = useRef<THREE.Group>(null);
  const limbCRef = useRef<THREE.Group>(null);
  const limbDRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);
  const snakeSegsRef = useRef<(THREE.Mesh | null)[]>([]);

  const { rapier, world } = useRapier();
  const isUndergroundAnimal = def.position[1] < -15;
  const initialSurfaceClearance = def.species === 'snake' ? 0.06 : 0.02;
  const posRef = useRef<[number, number, number]>([
    def.position[0],
    def.position[1] + initialSurfaceClearance,
    def.position[2],
  ]);
  const yawRef = useRef(0);
  const patrolAngleRef = useRef((def.position[0] + def.position[2]) * 0.13);
  const attackCdRef = useRef(0);
  const roarCdRef = useRef(0);
  const provokedTimerRef = useRef(0);
  const prevHpRef = useRef(def.maxHealth);
  const wasAggroRef = useRef(false);
  const wasDeadRef = useRef(false);
  const steerSignRef = useRef<number>(def.position[0] >= 0 ? 1 : -1);
  const steerLockTimerRef = useRef(0);
  const moveRayRef = useRef(new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }));
  const downRayRef = useRef(new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }));

  const palette = useMemo(() => {
    switch (def.species) {
      case 'tiger':
        return { primary: '#d97706', secondary: '#1c1917', belly: '#fef3c7', eye: '#facc15' };
      case 'wolf':
        return { primary: '#94a3b8', secondary: '#475569', belly: '#e2e8f0', eye: '#38bdf8' };
      case 'scorpion':
        return { primary: '#78350f', secondary: '#451a03', belly: '#b45309', eye: '#ef4444' };
      case 'snake':
        return { primary: '#15803d', secondary: '#14532d', belly: '#bef264', eye: '#fde047' };
      case 'crocodile':
        return { primary: '#365314', secondary: '#1a2e05', belly: '#84cc16', eye: '#facc15' };
      case 'boar':
        return { primary: '#573b26', secondary: '#291c12', belly: '#78573d', eye: '#fb923c' };
      case 'eagle':
        return { primary: '#452b18', secondary: '#f8fafc', belly: '#784e2c', eye: '#facc15' };
    }
  }, [def.species]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const store = useGameStore.getState();
    const group = groupRef.current;
    if (!group) return;

    const runtimeEntry = store.wildlife.find((w) => w.id === def.id);
    const isDead = runtimeEntry ? runtimeEntry.dead : false;

    if (wasDeadRef.current && !isDead) {
      posRef.current = [
        def.position[0],
        def.position[1] + initialSurfaceClearance,
        def.position[2],
      ];
      wasAggroRef.current = false;
      provokedTimerRef.current = 0;
      prevHpRef.current = def.maxHealth;
      steerLockTimerRef.current = 0;
    }
    wasDeadRef.current = isDead;

    group.visible = !isDead;
    if (isDead) return;

    if (store.phase !== 'playing') {
      group.position.set(posRef.current[0], posRef.current[1], posRef.current[2]);
      return;
    }

    const curHp = runtimeEntry ? runtimeEntry.health : def.maxHealth;
    if (curHp < prevHpRef.current) {
      provokedTimerRef.current = 10.0;
    }
    prevHpRef.current = curHp;

    if (attackCdRef.current > 0) attackCdRef.current = Math.max(0, attackCdRef.current - dt);
    if (roarCdRef.current > 0) roarCdRef.current = Math.max(0, roarCdRef.current - dt);
    if (provokedTimerRef.current > 0) provokedTimerRef.current = Math.max(0, provokedTimerRef.current - dt);
    if (steerLockTimerRef.current > 0) steerLockTimerRef.current = Math.max(0, steerLockTimerRef.current - dt);

    const mapId = store.settings.selectedMap;
    const cur = posRef.current;
    const [px, py, pz] = runtimeState.playerPos;
    const [ax, ay, az] = runtimeState.aiPos;

    const eventMods = getEventGameplayModifiers(store.activeEvent, isUndergroundAnimal);
    const isTigerCalm = def.species === 'tiger' && provokedTimerRef.current <= 0;
    const effectiveBaseAggro = isTigerCalm ? Math.min(def.aggroRadius, 5.2) : def.aggroRadius;
    const visAggro = effectiveBaseAggro * eventMods.visionRangeMultiplier;

    // Crouch stealth lowers animal detection range by 45% (stacks with fog/storm visibility)
    const playerDetectRange = runtimeState.playerCrouching
      ? visAggro * 0.55
      : visAggro;

    const playerSameRealm = isUndergroundAnimal ? py < -15 : py > -12;
    const aiSameRealm = isUndergroundAnimal ? ay < -15 : ay > -12;

    const distToPlayer = playerSameRealm
      ? Math.hypot(px - cur[0], pz - cur[2])
      : 999;
    const distToAI = aiSameRealm ? Math.hypot(ax - cur[0], az - cur[2]) : 999;
    const distFromHome = Math.hypot(cur[0] - def.position[0], cur[2] - def.position[2]);
    const maxLeash = isTigerCalm ? def.patrolRadius * 1.45 : def.patrolRadius * 2.1;

    const canTargetPlayer =
      playerSameRealm &&
      !store.playerDead &&
      !store.inSafeZone &&
      store.playerSpawnProtection <= 0 &&
      distToPlayer <= playerDetectRange &&
      distFromHome < maxLeash;

    const canTargetAI =
      store.gameMode === 'match' &&
      aiSameRealm &&
      !store.aiDead &&
      store.aiSpawnProtection <= 0 &&
      distToAI <= visAggro * 0.9 &&
      distFromHome < maxLeash;

    let targetKind: 'player' | 'ai' | 'patrol' = 'patrol';
    let targetX = def.position[0];
    let targetZ = def.position[2];

    if (canTargetPlayer && canTargetAI) {
      if (distToPlayer <= distToAI) {
        targetKind = 'player';
        targetX = px;
        targetZ = pz;
      } else {
        targetKind = 'ai';
        targetX = ax;
        targetZ = az;
      }
    } else if (canTargetPlayer) {
      targetKind = 'player';
      targetX = px;
      targetZ = pz;
    } else if (canTargetAI) {
      targetKind = 'ai';
      targetX = ax;
      targetZ = az;
    } else {
      patrolAngleRef.current += dt * (def.species === 'eagle' ? 0.65 : 0.42);
      const orbitR = Math.max(3, def.patrolRadius * 0.65);
      targetX = def.position[0] + Math.cos(patrolAngleRef.current) * orbitR;
      targetZ = def.position[2] + Math.sin(patrolAngleRef.current) * orbitR;
    }

    const isAggro = targetKind !== 'patrol';
    if (isAggro && !wasAggroRef.current && roarCdRef.current <= 0) {
      roarCdRef.current = 4.2;
      soundEngine.playAnimalSound(def.species);
    }
    wasAggroRef.current = isAggro;

    const dx = targetX - cur[0];
    const dz = targetZ - cur[2];
    const distToGoal = Math.hypot(dx, dz);

    const speed = isAggro ? def.moveSpeed : def.moveSpeed * 0.45;
    let movedThisFrame = 0;
    const bodyRadius =
      def.species === 'crocodile'
        ? 0.85
        : def.species === 'tiger' || def.species === 'boar'
          ? 0.72
          : def.species === 'wolf' || def.species === 'scorpion'
            ? 0.62
            : 0.45;
    const terrainFloorY = isUndergroundAnimal ? UNDERGROUND_FLOOR_Y : getTerrainHeight(cur[0], cur[2], mapId, store.layoutSeed);
    const checkSolidObstacles = def.species !== 'eagle' || cur[1] - terrainFloorY <= 2.2;

    const castSolidObstacleRay = (
      ox: number,
      oy: number,
      oz: number,
      rx: number,
      rz: number,
      maxDist: number
    ) => {
      const ray = moveRayRef.current;
      ray.origin.x = ox;
      ray.origin.y = oy;
      ray.origin.z = oz;
      ray.dir.x = rx;
      ray.dir.y = 0;
      ray.dir.z = rz;
      const hit = world.castRayAndGetNormal(ray, maxDist, true);
      if (
        hit &&
        !hit.collider.parent()?.isDynamic() &&
        Math.abs(hit.normal.y) < 0.62
      ) {
        return hit;
      }
      return null;
    };

    const probeMoveObstruction = (rx: number, rz: number, maxDist: number) => {
      // Only cast rays when animal is close enough to matter for gameplay (<36m from player or AI)
      if (distToPlayer > 36 && distToAI > 36) return null;
      const oy = cur[1] + (def.species === 'snake' || def.species === 'crocodile' ? 0.35 : 0.72);
      return castSolidObstacleRay(cur[0], oy, cur[2], rx, rz, maxDist);
    };

    if (distToGoal > (isAggro ? 1.55 : 0.6)) {
      const step = Math.min(distToGoal, speed * dt);
      let moveDirX = dx / distToGoal;
      let moveDirZ = dz / distToGoal;

      if (checkSolidObstacles) {
        const hit = probeMoveObstruction(moveDirX, moveDirZ, step + bodyRadius + 0.16);
        if (hit) {
          const nx = hit.normal.x;
          const nz = hit.normal.z;
          const nLen = Math.hypot(nx, nz) || 1;
          const unx = nx / nLen;
          const unz = nz / nLen;
          const dot = moveDirX * unx + moveDirZ * unz;

          let slideX = dot < 0 ? moveDirX - dot * unx : moveDirX;
          let slideZ = dot < 0 ? moveDirZ - dot * unz : moveDirZ;
          const slideLen = Math.hypot(slideX, slideZ);

          if (slideLen < 0.28) {
            if (steerLockTimerRef.current <= 0) {
              const leftX = -unz;
              const leftZ = unx;
              const rightX = unz;
              const rightZ = -unx;
              const leftHit = castSolidObstacleRay(cur[0], cur[1] + 0.6, cur[2], leftX, leftZ, 3.6);
              const rightHit = castSolidObstacleRay(cur[0], cur[1] + 0.6, cur[2], rightX, rightZ, 3.6);
              const leftClear = leftHit ? leftHit.timeOfImpact : 3.6;
              const rightClear = rightHit ? rightHit.timeOfImpact : 3.6;
              steerSignRef.current = leftClear >= rightClear ? 1 : -1;
              steerLockTimerRef.current = 0.75;
            }
            slideX = -unz * steerSignRef.current * 0.92 + unx * 0.12;
            slideZ = unx * steerSignRef.current * 0.92 + unz * 0.12;
          }

          const sLen = Math.hypot(slideX, slideZ) || 1;
          moveDirX = slideX / sLen;
          moveDirZ = slideZ / sLen;

          const reHit = probeMoveObstruction(moveDirX, moveDirZ, step + bodyRadius * 0.9);
          if (reHit) {
            const avail = Math.max(0, reHit.timeOfImpact - bodyRadius);
            cur[0] += moveDirX * Math.min(step, avail);
            cur[2] += moveDirZ * Math.min(step, avail);
            movedThisFrame = Math.min(step, avail) / Math.max(0.001, dt);
          } else {
            cur[0] += moveDirX * step;
            cur[2] += moveDirZ * step;
            movedThisFrame = step / Math.max(0.001, dt);
          }
        } else {
          cur[0] += moveDirX * step;
          cur[2] += moveDirZ * step;
          movedThisFrame = step / Math.max(0.001, dt);
        }
      } else {
        cur[0] += moveDirX * step;
        cur[2] += moveDirZ * step;
        movedThisFrame = step / Math.max(0.001, dt);
      }

      const desiredYaw = Math.atan2(moveDirX, moveDirZ);
      let diff = desiredYaw - yawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      yawRef.current += diff * Math.min(1, 9 * dt);
    }

    // Radial depenetration so animals never stay embedded inside solid fixed obstacles (only when nearby)
    const isNearActor = distToPlayer <= 38 || distToAI <= 38;
    if (checkSolidObstacles && isNearActor) {
      const dirs: [number, number][] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      const probeY = cur[1] + 0.58;
      for (const [rx, rz] of dirs) {
        const hit = castSolidObstacleRay(cur[0], probeY, cur[2], rx, rz, bodyRadius);
        if (hit && hit.timeOfImpact < bodyRadius) {
          const push = bodyRadius - hit.timeOfImpact + 0.02;
          cur[0] -= rx * push;
          cur[2] -= rz * push;
        }
      }
    }

    // Prevent terrestrial animals (snakes, tigers, wolves, boars, scorpions) from slithering into deep water
    if (
      !isUndergroundAnimal &&
      def.species !== 'crocodile' &&
      def.species !== 'eagle' &&
      mapId !== 'volcanic'
    ) {
      const stepWaterY = getTerrainHeight(cur[0], cur[2], mapId, store.layoutSeed);
      if (stepWaterY < WATER_LEVEL + 0.12) {
        const backToHomeX = def.position[0] - cur[0];
        const backToHomeZ = def.position[2] - cur[2];
        const bhLen = Math.hypot(backToHomeX, backToHomeZ) || 1;
        cur[0] += (backToHomeX / bhLen) * Math.max(0.25, speed * dt);
        cur[2] += (backToHomeZ / bhLen) * Math.max(0.25, speed * dt);
      }
    }

    // Clamp to playable bounds & compute vertical height above terrain/surface
    if (!isUndergroundAnimal) {
      cur[0] = THREE.MathUtils.clamp(cur[0], -114, 114);
      cur[2] = THREE.MathUtils.clamp(cur[2], -114, 114);
      const centerGroundY = getTerrainHeight(cur[0], cur[2], mapId, store.layoutSeed);
      let groundY = centerGroundY;

      if (def.species === 'snake' || def.species === 'crocodile') {
        const sinY = Math.sin(yawRef.current);
        const cosY = Math.cos(yawRef.current);
        const frontY = getTerrainHeight(cur[0] + sinY * 0.72, cur[2] + cosY * 0.72, mapId, store.layoutSeed);
        const backY = getTerrainHeight(cur[0] - sinY * 0.95, cur[2] - cosY * 0.95, mapId, store.layoutSeed);
        groundY = Math.max(centerGroundY, (centerGroundY + Math.max(frontY, backY)) * 0.5);
      }

      if (def.species !== 'eagle' && isNearActor) {
        const dRay = downRayRef.current;
        dRay.origin.x = cur[0];
        dRay.origin.y = groundY + 2.6;
        dRay.origin.z = cur[2];
        const gHit = world.castRayAndGetNormal(dRay, 4.2, true);
        if (gHit && !gHit.collider.parent()?.isDynamic() && gHit.normal.y > 0.55) {
          const hitY = dRay.origin.y - gHit.timeOfImpact;
          if (hitY > groundY && hitY < groundY + 1.8) {
            groundY = hitY;
          }
        }
      }

      if (def.species === 'eagle') {
        const hoverY = isAggro && distToGoal < 5.5 ? groundY + 1.55 : groundY + 4.1 + Math.sin(state.clock.elapsedTime * 2.8) * 0.35;
        cur[1] = THREE.MathUtils.damp(cur[1], hoverY, 5, dt);
      } else {
        const targetFloorY = groundY + initialSurfaceClearance;
        if (targetFloorY > cur[1]) {
          // Follow rising slopes immediately so creatures never clip under hills or dunes
          cur[1] = THREE.MathUtils.damp(cur[1], targetFloorY, 34, dt);
          if (cur[1] < targetFloorY - 0.02) {
            cur[1] = targetFloorY;
          }
        } else {
          cur[1] = THREE.MathUtils.damp(cur[1], targetFloorY, 16, dt);
        }
      }
    } else {
      cur[0] = THREE.MathUtils.clamp(cur[0], -20, 20);
      cur[2] = THREE.MathUtils.clamp(cur[2], -23, -2);
      cur[1] = UNDERGROUND_FLOOR_Y + initialSurfaceClearance;
    }

    runtimeState.wildlifePositions[def.id] = [cur[0], cur[1], cur[2]];
    group.position.set(cur[0], cur[1], cur[2]);
    group.rotation.y = yawRef.current;

    // Attack Execution
    const attackReach = def.species === 'eagle' ? 2.5 : 2.15;
    if (isAggro && distToGoal <= attackReach && attackCdRef.current <= 0) {
      attackCdRef.current = def.species === 'boar' ? 1.45 : 1.25;
      soundEngine.playAnimalSound(def.species);

      if (targetKind === 'player') {
        soundEngine.playHit();
        store.damagePlayer(def.attackDamage, def.name, false);
      } else if (targetKind === 'ai') {
        const s = useGameStore.getState();
        if (!s.aiDead && s.aiSpawnProtection <= 0) {
          const nextHp = Math.max(0, s.aiHealth - def.attackDamage);
          pushDamagePopup(runtimeState.aiPos, def.attackDamage, 'ai');
          if (nextHp <= 0) {
            useGameStore.setState({
              aiHealth: 0,
              aiDead: true,
              aiRespawnTimer: 4.0,
            });
          } else {
            useGameStore.setState({ aiHealth: nextHp });
          }
        }
      }
    }

    // Procedural Creature Animations
    const t = state.clock.elapsedTime;
    const strideFreq = isAggro ? 12 : 6.5;
    const strideAmp = movedThisFrame > 0.3 ? (isAggro ? 0.62 : 0.38) : 0.04;

    if (limbARef.current) limbARef.current.rotation.x = Math.sin(t * strideFreq) * strideAmp;
    if (limbBRef.current) limbBRef.current.rotation.x = -Math.sin(t * strideFreq) * strideAmp;
    if (limbCRef.current) limbCRef.current.rotation.x = -Math.sin(t * strideFreq) * strideAmp;
    if (limbDRef.current) limbDRef.current.rotation.x = Math.sin(t * strideFreq) * strideAmp;

    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(t * 4.5) * 0.28;
      if (def.species === 'scorpion') {
        tailRef.current.rotation.x = Math.sin(t * 3.5) * 0.14;
      }
    }

    if (headRef.current) {
      headRef.current.rotation.x = isAggro ? -0.15 + Math.sin(t * 8) * 0.08 : Math.sin(t * 2) * 0.05;
    }

    if (def.species === 'eagle') {
      const flap = Math.sin(t * (isAggro ? 13 : 7.5)) * 0.58;
      if (leftWingRef.current) leftWingRef.current.rotation.z = flap;
      if (rightWingRef.current) rightWingRef.current.rotation.z = -flap;
    }

    if (def.species === 'snake') {
      const sinY = Math.sin(yawRef.current);
      const cosY = Math.cos(yawRef.current);
      if (headRef.current) {
        const hx = cur[0] + 0.72 * sinY;
        const hz = cur[2] + 0.72 * cosY;
        const headGround = isUndergroundAnimal
          ? UNDERGROUND_FLOOR_Y
          : getTerrainHeight(hx, hz, mapId, store.layoutSeed);
        const headHover = Math.sin(t * (isAggro ? 8 : 4)) * 0.025;
        headRef.current.position.y = Math.max(0.32, headGround - cur[1] + 0.32) + headHover;
      }
      snakeSegsRef.current.forEach((seg, idx) => {
        if (seg) {
          const lx = Math.sin(t * (isAggro ? 10 : 5) - idx * 0.7) * 0.16;
          const lz = 0.45 - idx * 0.34;
          const wx = cur[0] + lx * cosY + lz * sinY;
          const wz = cur[2] - lx * sinY + lz * cosY;
          const segGround = isUndergroundAnimal
            ? UNDERGROUND_FLOOR_Y
            : getTerrainHeight(wx, wz, mapId, store.layoutSeed);
          const segRadius = 0.16 - idx * 0.018;
          seg.position.x = lx;
          seg.position.y = Math.max(segRadius + 0.02, segGround - cur[1] + segRadius + 0.06);
        }
      });
    }
  });

  const hpGetter = () =>
    useGameStore.getState().wildlife.find((w) => w.id === def.id)?.health ?? def.maxHealth;
  const deadGetter = () =>
    useGameStore.getState().wildlife.find((w) => w.id === def.id)?.dead ?? false;

  return (
    <group ref={groupRef} position={def.position} name={`wildlife-${def.id}`}>
      <WorldHealthBar
        yOffset={def.species === 'eagle' ? 1.35 : def.species === 'snake' ? 1.15 : 1.72}
        width={1.05}
        maxHealth={def.maxHealth}
        getHealth={hpGetter}
        getDead={deadGetter}
        barColor="#22c55e"
      />

      {(def.species === 'tiger' || def.species === 'wolf') && (
        <group>
          {/* Muscular torso */}
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[0.56, 0.5, 1.32]} />
            <meshStandardMaterial color={palette.primary} roughness={0.78} />
          </mesh>
          {/* Stripes or fur ruff */}
          {def.species === 'tiger' ? (
            [-0.4, -0.1, 0.2, 0.45].map((sz, i) => (
              <mesh key={i} position={[0, 0.74, sz]}>
                <boxGeometry args={[0.58, 0.44, 0.09]} />
                <meshStandardMaterial color={palette.secondary} roughness={0.85} />
              </mesh>
            ))
          ) : (
            <mesh position={[0, 0.82, 0.45]} castShadow>
              <sphereGeometry args={[0.34, 10, 8]} />
              <meshStandardMaterial color={palette.belly} roughness={0.85} />
            </mesh>
          )}
          {/* Head & Snout */}
          <group ref={headRef} position={[0, 0.92, 0.76]}>
            <mesh castShadow>
              <boxGeometry args={[0.42, 0.36, 0.42]} />
              <meshStandardMaterial color={palette.primary} roughness={0.76} />
            </mesh>
            <mesh position={[0, -0.06, 0.24]}>
              <boxGeometry args={[0.24, 0.18, 0.22]} />
              <meshStandardMaterial color={palette.belly} roughness={0.8} />
            </mesh>
            {[-0.14, 0.14].map((ex, i) => (
              <mesh key={i} position={[ex, 0.22, -0.05]}>
                <coneGeometry args={[0.07, 0.14, 4]} />
                <meshStandardMaterial color={palette.secondary} roughness={0.8} />
              </mesh>
            ))}
            {[-0.11, 0.11].map((ex, i) => (
              <mesh key={i} position={[ex, 0.06, 0.22]}>
                <sphereGeometry args={[0.04, 6, 6]} />
                <meshStandardMaterial color={palette.eye} emissive={palette.eye} emissiveIntensity={1.1} />
              </mesh>
            ))}
          </group>
          {/* 4 Articulated Legs */}
          <group ref={limbARef} position={[-0.2, 0.55, 0.46]}>
            <mesh position={[0, -0.27, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.06, 0.55, 8]} />
              <meshStandardMaterial color={palette.primary} roughness={0.8} />
            </mesh>
          </group>
          <group ref={limbBRef} position={[0.2, 0.55, 0.46]}>
            <mesh position={[0, -0.27, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.06, 0.55, 8]} />
              <meshStandardMaterial color={palette.primary} roughness={0.8} />
            </mesh>
          </group>
          <group ref={limbCRef} position={[-0.2, 0.55, -0.48]}>
            <mesh position={[0, -0.27, 0]} castShadow>
              <cylinderGeometry args={[0.085, 0.06, 0.55, 8]} />
              <meshStandardMaterial color={palette.primary} roughness={0.8} />
            </mesh>
          </group>
          <group ref={limbDRef} position={[0.2, 0.55, -0.48]}>
            <mesh position={[0, -0.27, 0]} castShadow>
              <cylinderGeometry args={[0.085, 0.06, 0.55, 8]} />
              <meshStandardMaterial color={palette.primary} roughness={0.8} />
            </mesh>
          </group>
          {/* Tail */}
          <group ref={tailRef} position={[0, 0.76, -0.68]}>
            <mesh position={[0, -0.1, -0.35]} rotation={[0.55, 0, 0]}>
              <cylinderGeometry args={[0.055, 0.035, 0.72, 8]} />
              <meshStandardMaterial color={palette.primary} roughness={0.8} />
            </mesh>
          </group>
        </group>
      )}

      {def.species === 'boar' && (
        <group>
          <mesh position={[0, 0.58, 0]} castShadow>
            <boxGeometry args={[0.62, 0.54, 1.15]} />
            <meshStandardMaterial color={palette.primary} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.88, 0.05]}>
            <boxGeometry args={[0.14, 0.14, 0.95]} />
            <meshStandardMaterial color={palette.secondary} roughness={0.95} />
          </mesh>
          <group ref={headRef} position={[0, 0.62, 0.65]}>
            <mesh castShadow>
              <boxGeometry args={[0.42, 0.38, 0.42]} />
              <meshStandardMaterial color={palette.primary} roughness={0.88} />
            </mesh>
            <mesh position={[0, -0.06, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.12, 0.14, 0.14, 10]} />
              <meshStandardMaterial color="#a87965" roughness={0.75} />
            </mesh>
            {/* Tusks */}
            {[-0.14, 0.14].map((tx, i) => (
              <mesh key={i} position={[tx, -0.04, 0.26]} rotation={[-0.6, 0, tx < 0 ? 0.35 : -0.35]}>
                <coneGeometry args={[0.035, 0.22, 6]} />
                <meshStandardMaterial color="#fef3c7" roughness={0.4} />
              </mesh>
            ))}
          </group>
          <group ref={limbARef} position={[-0.22, 0.38, 0.38]}>
            <mesh position={[0, -0.19, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.055, 0.38, 8]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.88} />
            </mesh>
          </group>
          <group ref={limbBRef} position={[0.22, 0.38, 0.38]}>
            <mesh position={[0, -0.19, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.055, 0.38, 8]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.88} />
            </mesh>
          </group>
          <group ref={limbCRef} position={[-0.22, 0.38, -0.38]}>
            <mesh position={[0, -0.19, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.055, 0.38, 8]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.88} />
            </mesh>
          </group>
          <group ref={limbDRef} position={[0.22, 0.38, -0.38]}>
            <mesh position={[0, -0.19, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.055, 0.38, 8]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.88} />
            </mesh>
          </group>
        </group>
      )}

      {def.species === 'crocodile' && (
        <group>
          <mesh position={[0, 0.28, 0]} castShadow>
            <boxGeometry args={[0.68, 0.32, 1.75]} />
            <meshStandardMaterial color={palette.primary} roughness={0.75} />
          </mesh>
          {/* Armored dorsal ridges */}
          {[-0.6, -0.25, 0.1, 0.45].map((rz, i) => (
            <mesh key={i} position={[0, 0.46, rz]}>
              <boxGeometry args={[0.38, 0.08, 0.22]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.85} />
            </mesh>
          ))}
          <group ref={headRef} position={[0, 0.3, 1.05]}>
            <mesh castShadow>
              <boxGeometry args={[0.42, 0.22, 0.72]} />
              <meshStandardMaterial color={palette.primary} roughness={0.72} />
            </mesh>
            {[-0.14, 0.14].map((ex, i) => (
              <mesh key={i} position={[ex, 0.14, -0.12]}>
                <sphereGeometry args={[0.045, 6, 6]} />
                <meshStandardMaterial color={palette.eye} emissive={palette.eye} emissiveIntensity={0.8} />
              </mesh>
            ))}
          </group>
          <group ref={limbARef} position={[-0.38, 0.22, 0.55]}>
            <mesh position={[-0.08, -0.12, 0]} rotation={[0, 0, 0.35]}>
              <boxGeometry args={[0.16, 0.24, 0.16]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.8} />
            </mesh>
          </group>
          <group ref={limbBRef} position={[0.38, 0.22, 0.55]}>
            <mesh position={[0.08, -0.12, 0]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.16, 0.24, 0.16]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.8} />
            </mesh>
          </group>
          <group ref={limbCRef} position={[-0.38, 0.22, -0.55]}>
            <mesh position={[-0.08, -0.12, 0]} rotation={[0, 0, 0.35]}>
              <boxGeometry args={[0.16, 0.24, 0.16]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.8} />
            </mesh>
          </group>
          <group ref={limbDRef} position={[0.38, 0.22, -0.55]}>
            <mesh position={[0.08, -0.12, 0]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.16, 0.24, 0.16]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.8} />
            </mesh>
          </group>
          <group ref={tailRef} position={[0, 0.25, -0.9]}>
            <mesh position={[0, 0, -0.55]} rotation={[-Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.24, 1.15, 6]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.8} />
            </mesh>
          </group>
        </group>
      )}

      {def.species === 'snake' && (
        <group>
          <group ref={headRef} position={[0, 0.35, 0.72]}>
            <mesh castShadow>
              <boxGeometry args={[0.28, 0.16, 0.32]} />
              <meshStandardMaterial color={palette.primary} roughness={0.5} />
            </mesh>
            {/* Flared hood */}
            <mesh position={[0, -0.05, -0.12]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[0.42, 0.24, 0.12]} />
              <meshStandardMaterial color={palette.belly} roughness={0.6} />
            </mesh>
            {[-0.09, 0.09].map((ex, i) => (
              <mesh key={i} position={[ex, 0.06, 0.08]}>
                <sphereGeometry args={[0.032, 6, 6]} />
                <meshStandardMaterial color={palette.eye} emissive={palette.eye} emissiveIntensity={1.2} />
              </mesh>
            ))}
          </group>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh
              key={i}
              ref={(el) => {
                snakeSegsRef.current[i] = el;
              }}
              position={[0, 0.14, 0.45 - i * 0.34]}
              castShadow
            >
              <sphereGeometry args={[0.16 - i * 0.018, 8, 8]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? palette.primary : palette.secondary}
                roughness={0.55}
              />
            </mesh>
          ))}
        </group>
      )}

      {def.species === 'scorpion' && (
        <group>
          <mesh position={[0, 0.36, 0]} castShadow>
            <boxGeometry args={[0.68, 0.28, 1.15]} />
            <meshStandardMaterial color={palette.primary} roughness={0.55} metalness={0.18} />
          </mesh>
          {/* Pincers */}
          <group ref={limbARef} position={[-0.38, 0.38, 0.68]}>
            <mesh position={[-0.08, 0.08, 0.32]} rotation={[0, -0.35, 0]} castShadow>
              <boxGeometry args={[0.24, 0.18, 0.48]} />
              <meshStandardMaterial color={palette.belly} roughness={0.5} />
            </mesh>
          </group>
          <group ref={limbBRef} position={[0.38, 0.38, 0.68]}>
            <mesh position={[0.08, 0.08, 0.32]} rotation={[0, 0.35, 0]} castShadow>
              <boxGeometry args={[0.24, 0.18, 0.48]} />
              <meshStandardMaterial color={palette.belly} roughness={0.5} />
            </mesh>
          </group>
          {/* Legs */}
          {[-0.3, 0, 0.3].map((lz, i) => (
            <React.Fragment key={i}>
              <mesh position={[-0.48, 0.2, lz]} rotation={[0, 0, -0.5]}>
                <boxGeometry args={[0.38, 0.07, 0.07]} />
                <meshStandardMaterial color={palette.secondary} roughness={0.6} />
              </mesh>
              <mesh position={[0.48, 0.2, lz]} rotation={[0, 0, 0.5]}>
                <boxGeometry args={[0.38, 0.07, 0.07]} />
                <meshStandardMaterial color={palette.secondary} roughness={0.6} />
              </mesh>
            </React.Fragment>
          ))}
          {/* Curved Stinger Tail */}
          <group ref={tailRef} position={[0, 0.42, -0.58]}>
            <mesh position={[0, 0.35, -0.1]} rotation={[0.4, 0, 0]}>
              <cylinderGeometry args={[0.1, 0.14, 0.72, 8]} />
              <meshStandardMaterial color={palette.primary} roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.85, 0.15]} rotation={[1.2, 0, 0]}>
              <cylinderGeometry args={[0.06, 0.1, 0.62, 8]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.96, 0.48]} rotation={[2.3, 0, 0]}>
              <coneGeometry args={[0.07, 0.28, 6]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.1} />
            </mesh>
          </group>
        </group>
      )}

      {def.species === 'eagle' && (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <capsuleGeometry args={[0.18, 0.55, 6, 10]} />
            <meshStandardMaterial color={palette.primary} roughness={0.75} />
          </mesh>
          <group ref={headRef} position={[0, 0.12, 0.44]}>
            <mesh castShadow>
              <sphereGeometry args={[0.15, 10, 8]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.7} />
            </mesh>
            <mesh position={[0, -0.02, 0.17]} rotation={[Math.PI / 2 + 0.25, 0, 0]}>
              <coneGeometry args={[0.06, 0.18, 6]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.45} />
            </mesh>
          </group>
          <group ref={leftWingRef} position={[-0.18, 0.06, 0.05]}>
            <mesh position={[-0.58, 0, -0.05]} rotation={[0, 0.18, 0]} castShadow>
              <boxGeometry args={[1.15, 0.05, 0.42]} />
              <meshStandardMaterial color={palette.belly} roughness={0.78} />
            </mesh>
          </group>
          <group ref={rightWingRef} position={[0.18, 0.06, 0.05]}>
            <mesh position={[0.58, 0, -0.05]} rotation={[0, -0.18, 0]} castShadow>
              <boxGeometry args={[1.15, 0.05, 0.42]} />
              <meshStandardMaterial color={palette.belly} roughness={0.78} />
            </mesh>
          </group>
          <group ref={tailRef} position={[0, 0, -0.46]}>
            <mesh rotation={[0.15, 0, 0]}>
              <boxGeometry args={[0.42, 0.04, 0.4]} />
              <meshStandardMaterial color={palette.secondary} roughness={0.75} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
};

export const DangerousWildlife: React.FC = () => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const bundle = getMapBundle(selectedMap, layoutSeed);

  return (
    <group name="dangerous-wildlife">
      {bundle.wildlifeSpawns.map((animal) => (
        <WildlifeAgent key={`${selectedMap}-${layoutSeed}-${animal.id}`} def={animal} />
      ))}
    </group>
  );
};
