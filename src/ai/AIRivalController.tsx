import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier';
import { createHumanoidRig } from '@/src/player/HumanoidRig';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import {
  getAIWeaponIdForCurrentSettings,
  RIVAL_CUSTOMIZATION,
  runtimeState,
  useGameStore,
} from '@/src/game/store/useGameStore';
import { estimateGraphPathDistance, findPathAStar } from './navigation';
import { MapId, TreasureRuntime } from '@/src/types/game';
import { soundEngine } from '@/src/audio/soundEngine';
import { getTerrainHeight, isLavaHazard, WATER_LEVEL } from '@/src/world/terrain/terrainMath';
import { hasLineOfSight, performAIAttack } from '@/src/game/combat/combatSystem';
import { getWeaponDef } from '@/src/game/weapons/weaponCatalog';
import { getEventGameplayModifiers } from '@/src/game/events/weatherEffects';
import { WorldHealthBar } from '@/src/world/combat/WorldHealthBar';

type AICombatMode = 'hunt' | 'attack' | 'retreat';

export const AIRivalController: React.FC = () => {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const spawnShieldRef = useRef<THREE.Mesh>(null);
  const { rapier, world } = useRapier();

  const matchId = useGameStore((s) => s.matchId);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const aiDifficulty = useGameStore((s) => s.settings.aiDifficulty);
  const aiSpawnProtection = useGameStore((s) => s.aiSpawnProtection);
  const rig = useMemo(() => createHumanoidRig(RIVAL_CUSTOMIZATION, 'ai'), []);

  const targetIdRef = useRef<string | null>(null);
  const pathRef = useRef<[number, number, number][]>([]);
  const pathIdxRef = useRef(0);
  const decisionTimerRef = useRef(0);
  const stuckTimerRef = useRef(0);
  const lastProgressPosRef = useRef<[number, number]>([0, 0]);
  const collectAnimRef = useRef(0);
  const attackAnimRef = useRef(0);
  const attackKindRef = useRef<'attackMelee' | 'attackRanged'>('attackMelee');
  const hurtAnimRef = useRef(0);
  const prevAiHealthRef = useRef(100);
  const aggroTimerRef = useRef(0);
  const rangedCooldownRef = useRef(1.2);
  const alertCooldownRef = useRef(0);
  const puzzleWorkTimerRef = useRef(0);
  const jumpCooldownRef = useRef(0);
  const jumpAnimTimerRef = useRef(0);
  const traversalJumpTimerRef = useRef(1.8);
  const wasAttackingRef = useRef(false);
  const rayRef = useRef(new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }));

  useEffect(() => {
    const group = visualGroupRef.current;
    if (group) group.add(rig.root);
    rig.setEquippedWeapon(getAIWeaponIdForCurrentSettings());
    return () => {
      if (group) group.remove(rig.root);
      rig.dispose();
    };
  }, [rig]);

  useEffect(() => {
    rig.setEquippedWeapon(getAIWeaponIdForCurrentSettings());
  }, [rig, aiDifficulty]);

  useEffect(() => {
    const body = rigidBodyRef.current;
    const bundle = getMapBundle(selectedMap, layoutSeed);
    const spawn = bundle.config.aiSpawn;
    const spawnY = getTerrainHeight(spawn[0], spawn[2], selectedMap, layoutSeed);
    if (body) {
      body.setTranslation({ x: spawn[0], y: spawnY, z: spawn[2] }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    targetIdRef.current = null;
    pathRef.current = [];
    pathIdxRef.current = 0;
    decisionTimerRef.current = 0.2;
    stuckTimerRef.current = 0;
    collectAnimRef.current = 0;
    attackAnimRef.current = 0;
    hurtAnimRef.current = 0;
    prevAiHealthRef.current = 100;
    aggroTimerRef.current = 0;
    rangedCooldownRef.current = 1.2;
    alertCooldownRef.current = 0;
    puzzleWorkTimerRef.current = 0;
    jumpCooldownRef.current = 0;
    jumpAnimTimerRef.current = 0;
    traversalJumpTimerRef.current = 1.8;
    wasAttackingRef.current = false;
  }, [matchId, selectedMap, layoutSeed]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const store = useGameStore.getState();
    const mapId = store.settings.selectedMap;
    const body = rigidBodyRef.current;
    if (!body) return;

    // Handle explicit respawn teleport back to AI camp
    if (runtimeState.aiNeedsTeleport) {
      runtimeState.aiNeedsTeleport = false;
      body.setTranslation(
        {
          x: runtimeState.aiPos[0],
          y: runtimeState.aiPos[1],
          z: runtimeState.aiPos[2],
        },
        true
      );
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      targetIdRef.current = null;
      pathRef.current = [];
      pathIdxRef.current = 0;
      decisionTimerRef.current = 0.1;
      prevAiHealthRef.current = store.aiHealth;
      aggroTimerRef.current = 0;
      jumpCooldownRef.current = 0;
      jumpAnimTimerRef.current = 0;
      traversalJumpTimerRef.current = 1.8;
      wasAttackingRef.current = false;
    }

    const pos = body.translation();
    runtimeState.aiPos[0] = pos.x;
    runtimeState.aiPos[1] = pos.y;
    runtimeState.aiPos[2] = pos.z;

    if (store.phase !== 'playing') {
      if (
        store.phase === 'character_intro' ||
        store.phase === 'intro' ||
        store.phase === 'countdown' ||
        store.phase === 'menu'
      ) {
        rig.setAnimState('idle');
        rig.update(dt);
      } else if (store.phase === 'ended') {
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rig.setAnimState(store.outcome === 'defeat' ? 'victory' : 'defeat');
        rig.update(dt);
      } else if (store.phase === 'paused') {
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
      return;
    }

    // Hurt flinch & retaliation aggro trigger
    const tookDamageThisFrame = store.aiHealth < prevAiHealthRef.current && store.aiHealth > 0;
    if (tookDamageThisFrame) {
      hurtAnimRef.current = 0.32;
      aggroTimerRef.current = 9.5;
    }
    prevAiHealthRef.current = store.aiHealth;
    if (hurtAnimRef.current > 0) hurtAnimRef.current = Math.max(0, hurtAnimRef.current - dt);
    if (attackAnimRef.current > 0) attackAnimRef.current = Math.max(0, attackAnimRef.current - dt);
    if (aggroTimerRef.current > 0) aggroTimerRef.current = Math.max(0, aggroTimerRef.current - dt);
    if (rangedCooldownRef.current > 0) rangedCooldownRef.current = Math.max(0, rangedCooldownRef.current - dt);
    if (alertCooldownRef.current > 0) alertCooldownRef.current = Math.max(0, alertCooldownRef.current - dt);
    if (jumpCooldownRef.current > 0) jumpCooldownRef.current = Math.max(0, jumpCooldownRef.current - dt);
    if (jumpAnimTimerRef.current > 0) jumpAnimTimerRef.current = Math.max(0, jumpAnimTimerRef.current - dt);
    if (traversalJumpTimerRef.current > 0) traversalJumpTimerRef.current = Math.max(0, traversalJumpTimerRef.current - dt);

    // Dead state: play death animation and pause navigation until respawn
    if (store.aiDead) {
      const vel = body.linvel();
      body.setLinvel({ x: 0, y: Math.min(vel.y, 0), z: 0 }, true);
      runtimeState.aiAnim = 'death';
      rig.setAnimState('death');
      rig.update(dt);
      return;
    }

    const difficulty = store.settings.aiDifficulty;
    const aiWeaponId = getAIWeaponIdForCurrentSettings();
    const aiWeapon = getWeaponDef(aiWeaponId);
    const bundle = getMapBundle(mapId, store.layoutSeed);

    // Tutorial mode: Rival stays as a calm sparring dummy at camp
    if (store.gameMode === 'tutorial') {
      body.setLinvel({ x: 0, y: Math.min(body.linvel().y, 0), z: 0 }, true);
      if (hurtAnimRef.current > 0) {
        rig.setAnimState('damage');
      } else {
        rig.setAnimState('idle');
      }
      rig.update(dt);
      return;
    }

    const worldLevelMap: Record<MapId, number> = {
      jungle: 1,
      desert: 2,
      frozen: 3,
      volcanic: 4,
      ancient: 5,
    };
    const worldLevel = worldLevelMap[mapId] || 1;
    const worldFactor = 1.0 + (worldLevel - 1) * 0.18;

    const eventMods = getEventGameplayModifiers(store.activeEvent, false);
    const baseMoveSpeed = difficulty === 'hard' ? 8.6 : difficulty === 'normal' ? 7.1 : 5.4;
    const moveSpeed = baseMoveSpeed * eventMods.speedMultiplier * worldFactor;
    const decisionInterval = Math.max(0.3, (difficulty === 'hard' ? 0.55 : difficulty === 'normal' ? 1.15 : 2.1) / worldFactor);

    // 1. Evaluate Combat State vs Player & Nearby Wildlife
    const [px, py, pz] = runtimeState.playerPos;
    const dxToPlayer = px - pos.x;
    const dyToPlayer = py - pos.y;
    const dzToPlayer = pz - pos.z;
    const distXZToPlayer = Math.hypot(dxToPlayer, dzToPlayer);
    const distToPlayer = Math.hypot(dxToPlayer, dyToPlayer, dzToPlayer);

    const isAggroRetaliate = aggroTimerRef.current > 0;
    const modeEligible =
      store.gameMode === 'match' ||
      (store.gameMode === 'practice' && isAggroRetaliate);
    const playerVulnerable =
      modeEligible &&
      !store.playerDead &&
      store.playerSpawnProtection <= 0 &&
      store.aiSpawnProtection <= 0 &&
      !store.inSafeZone;

    const baseEngageRange =
      (difficulty === 'hard' ? 30 : difficulty === 'normal' ? 22 : 13) *
      eventMods.visionRangeMultiplier * worldFactor;
    const engageRange = isAggroRetaliate ? Math.max(baseEngageRange, 40 * eventMods.visionRangeMultiplier) : baseEngageRange;
    let combatMode: AICombatMode = 'hunt';
    let hasLoS = false;

    if (playerVulnerable && distToPlayer <= engageRange) {
      hasLoS = hasLineOfSight(world, rapier, runtimeState.aiPos, runtimeState.playerPos, body);
      const retreatThreshold = difficulty === 'hard' ? 18 : 24;
      if (store.aiHealth <= retreatThreshold && distToPlayer < 12 && !isAggroRetaliate) {
        combatMode = 'retreat';
      } else {
        // Enter pursuit even if a tree/boulder blocks LoS so Rival closes in around obstacles
        combatMode = 'attack';
      }
    }

    if (combatMode === 'attack' && !wasAttackingRef.current && alertCooldownRef.current <= 0) {
      alertCooldownRef.current = 15;
      store.pushNotification(
        isAggroRetaliate ? 'Rival Hunter is retaliating!' : 'Rival Hunter is attacking you!',
        'warning'
      );
    }
    wasAttackingRef.current = combatMode === 'attack';

    // Opportunistic attack against nearby wildlife, Guardian Boss, OR player
    const nearThreatWildlife = store.wildlife.some((w) => {
      if (w.dead) return false;
      const wp = runtimeState.wildlifePositions[w.id] ?? w.pos;
      return Math.hypot(wp[0] - pos.x, wp[1] - pos.y, wp[2] - pos.z) <= 4.2;
    });

    const nearGuardianThreat =
      !store.guardianDefeated &&
      !runtimeState.guardianDead &&
      store.gameMode === 'match' &&
      Math.hypot(
        runtimeState.guardianPos[0] - pos.x,
        runtimeState.guardianPos[1] - pos.y,
        runtimeState.guardianPos[2] - pos.z
      ) <=
        aiWeapon.range + 1.45;

    const maxRangedSight = 22 * eventMods.visionRangeMultiplier;
    const inMeleeReach =
      distXZToPlayer <= aiWeapon.range + 0.55 && Math.abs(dyToPlayer) < 2.6;
    const inRangedHarassWindow =
      combatMode === 'attack' &&
      hasLoS &&
      !inMeleeReach &&
      distToPlayer >= 5.2 &&
      distToPlayer <= maxRangedSight &&
      rangedCooldownRef.current <= 0;

    if (
      store.aiAttackCooldown <= 0 &&
      (nearThreatWildlife ||
        nearGuardianThreat ||
        (combatMode === 'attack' && hasLoS && (inMeleeReach || inRangedHarassWindow)))
    ) {
      const res = performAIAttack(world, rapier, body, aiWeaponId, {
        forceRanged: !nearThreatWildlife && !nearGuardianThreat && inRangedHarassWindow,
        allowPracticeRetaliate: isAggroRetaliate,
      });
      if (res.attacked && res.kind) {
        attackKindRef.current = res.kind === 'ranged' ? 'attackRanged' : 'attackMelee';
        attackAnimRef.current = 0.38;
        if (res.kind === 'ranged') {
          rangedCooldownRef.current =
            difficulty === 'hard' ? 1.7 : difficulty === 'normal' ? 2.6 : 4.2;
        }
      }
    }

    // 2. Treasure Claiming & Hunting Path (supports EVERY relic including locked/secret/underwater/underground/guardian)
    const huntableTreasures = store.treasures.filter((t) => t.collectedBy === null);
    const availableTreasures = huntableTreasures.filter((t) => t.unlocked && t.spawned);

    for (const t of availableTreasures) {
      const distXZ = Math.hypot(t.position[0] - pos.x, t.position[2] - pos.z);
      const distY = Math.abs(t.position[1] - (pos.y + 0.8));
      if (distXZ < 2.35 && distY < 2.65) {
        const claimed = store.claimTreasure(t.id, 'ai');
        if (claimed) {
          collectAnimRef.current = 0.6;
          soundEngine.playTreasureCollect(false, t.rarity);
          targetIdRef.current = null;
          pathRef.current = [];
          decisionTimerRef.current = 0.2;
        }
        break;
      }
    }

    const resolveTreasureGoal = (t: TreasureRuntime): {
      goalPos: [number, number, number];
      action: 'claim' | 'puzzle' | 'secret' | 'guardian';
      actionId?: string;
    } => {
      if (t.isSecretBonus && !t.spawned) {
        const sec = bundle.secrets.find((s) => s.bonusTreasureId === t.id);
        return {
          goalPos: sec ? sec.position : t.position,
          action: 'secret',
          actionId: sec?.id,
        };
      }
      if (t.lockedByPuzzleId && !t.unlocked) {
        const puz = bundle.puzzles.find((p) => p.id === t.lockedByPuzzleId);
        return {
          goalPos: puz ? puz.position : t.position,
          action: 'puzzle',
          actionId: puz?.id,
        };
      }
      if (t.lockedByGuardian && !t.unlocked) {
        return {
          goalPos: [...runtimeState.guardianPos],
          action: 'guardian',
          actionId: bundle.guardian.id,
        };
      }
      return {
        goalPos: t.position,
        action: 'claim',
      };
    };

    const targetStillAvailable = huntableTreasures.some((t) => t.id === targetIdRef.current);
    decisionTimerRef.current -= dt;

    if (
      huntableTreasures.length > 0 &&
      (!targetStillAvailable || decisionTimerRef.current <= 0 || pathRef.current.length === 0)
    ) {
      decisionTimerRef.current = decisionInterval;

      const ranked: { treasure: TreasureRuntime; score: number }[] = huntableTreasures.map((t) => {
        const obj = resolveTreasureGoal(t);
        const aiDist = estimateGraphPathDistance(pos.x, pos.z, obj.goalPos[0], obj.goalPos[2], mapId);
        const playerDist = Math.hypot(px - obj.goalPos[0], pz - obj.goalPos[2]);

        let score = aiDist - t.value * 7.8;
        if (obj.action === 'guardian' && !store.guardianDefeated) score += 16;
        else if (obj.action !== 'claim') score += 7;
        if (t.isUnderwater) score += 4;

        if (difficulty === 'hard') {
          if (playerDist < 28 && aiDist < playerDist + 14) {
            score -= 14;
          }
        } else if (difficulty === 'easy') {
          score += Math.abs(t.position[0] * 17 + t.position[2] * 31) % 28;
        }
        return { treasure: t, score };
      });

      ranked.sort((a, b) => a.score - b.score);

      const chosen =
        difficulty === 'easy' && ranked.length > 1 && Math.random() < 0.35
          ? ranked[1].treasure
          : ranked[0].treasure;

      const prevTarget = targetIdRef.current;
      const obj = resolveTreasureGoal(chosen);
      if (chosen.id !== prevTarget) {
        puzzleWorkTimerRef.current = 0;
      }

      if (chosen.id !== targetIdRef.current || pathRef.current.length === 0) {
        targetIdRef.current = chosen.id;
        runtimeState.aiTargetTreasureId = chosen.id;
        pathRef.current = findPathAStar(pos.x, pos.z, obj.goalPos[0], obj.goalPos[2], mapId);
        pathIdxRef.current = 0;
        runtimeState.aiPathIndex = 0;
      }
    }

    const activeTargetTreasure = targetIdRef.current
      ? huntableTreasures.find((t) => t.id === targetIdRef.current) ?? null
      : null;
    const activeObjective = activeTargetTreasure ? resolveTreasureGoal(activeTargetTreasure) : null;

    // Execute unlock steps (Discover Secret, Solve Cipher Puzzle)
    if (activeTargetTreasure && activeObjective) {
      const dObjXZ = Math.hypot(activeObjective.goalPos[0] - pos.x, activeObjective.goalPos[2] - pos.z);
      const dObjY = Math.abs(activeObjective.goalPos[1] - pos.y);
      if (activeObjective.action === 'secret' && activeObjective.actionId && dObjXZ < 5.4 && dObjY < 4.5) {
        store.discoverSecret(activeObjective.actionId, 'ai');
        pathRef.current = [];
      } else if (
        activeObjective.action === 'puzzle' &&
        activeObjective.actionId &&
        dObjXZ < 3.4 &&
        dObjY < 3.4
      ) {
        puzzleWorkTimerRef.current += dt;
        const solveDelay = difficulty === 'hard' ? 0.9 : difficulty === 'normal' ? 1.4 : 2.1;
        if (puzzleWorkTimerRef.current >= solveDelay) {
          puzzleWorkTimerRef.current = 0;
          store.solvePuzzle(activeObjective.actionId, 'ai');
          soundEngine.playPuzzleClick(true);
          collectAnimRef.current = 0.5;
          pathRef.current = [];
        }
      } else {
        puzzleWorkTimerRef.current = 0;
      }
    } else {
      puzzleWorkTimerRef.current = 0;
    }

    const vel = body.linvel();
    const ray = rayRef.current;
    ray.origin.x = pos.x;
    ray.origin.y = pos.y + 0.55;
    ray.origin.z = pos.z;
    const groundHit = world.castRayAndGetNormal(ray, 0.96, true, undefined, undefined, undefined, body);
    const terrainYHere = getTerrainHeight(pos.x, pos.z, mapId);
    const grounded =
      Boolean(groundHit && groundHit.timeOfImpact <= 0.88) ||
      (pos.y <= terrainYHere + 0.38 && vel.y <= 0.8);

    let dirX = 0;
    let dirZ = 0;

    if (combatMode === 'retreat') {
      const dx = pos.x - px;
      const dz = pos.z - pz;
      const d = Math.hypot(dx, dz) || 1;
      dirX = dx / d;
      dirZ = dz / d;
    } else if (combatMode === 'attack') {
      const dx = px - pos.x;
      const dz = pz - pos.z;
      const d = Math.hypot(dx, dz) || 1;
      const desiredRange = Math.max(1.5, aiWeapon.range * 0.78);
      if (d > desiredRange) {
        dirX = dx / d;
        dirZ = dz / d;
      } else {
        // Strafe slightly while dueling
        dirX = (-dz / d) * 0.45;
        dirZ = (dx / d) * 0.45;
      }
    } else if (huntableTreasures.length > 0) {
      const path = pathRef.current;
      let wp = path[pathIdxRef.current];
      while (wp && pathIdxRef.current < path.length - 1) {
        const dWp = Math.hypot(wp[0] - pos.x, wp[2] - pos.z);
        if (dWp < 2.2) {
          pathIdxRef.current++;
          runtimeState.aiPathIndex = pathIdxRef.current;
          wp = path[pathIdxRef.current];
        } else {
          break;
        }
      }
      if (wp) {
        dirX = wp[0] - pos.x;
        dirZ = wp[2] - pos.z;
        const d = Math.hypot(dirX, dirZ) || 1;
        dirX /= d;
        dirZ /= d;
      }
    }

    const isSwimming = mapId !== 'volcanic' && pos.y < WATER_LEVEL - 0.5;
    let triggeredJumpVy = 0;
    let climbStepAssist = false;

    if (Math.hypot(dirX, dirZ) > 0.05) {
      const perpX = -dirZ;
      const perpZ = dirX;
      const isObstacleHit = (h: ReturnType<typeof world.castRayAndGetNormal>) =>
        Boolean(h && !h.collider.parent()?.isDynamic() && Math.abs(h.normal.y) < 0.65);

      let lowObsBlocked = false;
      for (const lat of [0, 0.34, -0.34]) {
        const lowRay = new rapier.Ray(
          { x: pos.x + perpX * lat, y: pos.y + 0.44, z: pos.z + perpZ * lat },
          { x: dirX, y: 0, z: dirZ }
        );
        const lowHit = world.castRayAndGetNormal(lowRay, 2.25, true, undefined, undefined, undefined, body);
        if (isObstacleHit(lowHit) && lowHit!.timeOfImpact < 2.15) {
          lowObsBlocked = true;
          break;
        }
      }

      const highRay = new rapier.Ray(
        { x: pos.x, y: pos.y + 1.72, z: pos.z },
        { x: dirX, y: 0, z: dirZ }
      );
      const highHit = world.castRayAndGetNormal(highRay, 2.35, true, undefined, undefined, undefined, body);
      const highObsBlocked = isObstacleHit(highHit) && highHit!.timeOfImpact < 2.2;

      const isMoving = Math.hypot(dirX, dirZ) > 0.12;

      // Active AI Jumping over obstacles, terrain rises, river shallows, combat maneuvers & traversal hops
      if (grounded && jumpCooldownRef.current <= 0 && !isSwimming) {
        const aheadY16 = getTerrainHeight(pos.x + dirX * 1.6, pos.z + dirZ * 1.6, mapId);
        const aheadY36 = getTerrainHeight(pos.x + dirX * 3.6, pos.z + dirZ * 3.6, mapId);
        const stepRise = aheadY16 - terrainYHere;
        const hazX = pos.x + dirX * 1.8;
        const hazZ = pos.z + dirZ * 1.8;
        const hazY = getTerrainHeight(hazX, hazZ, mapId);
        const hazardOrGapAhead =
          isLavaHazard(hazX, hazY, hazZ, mapId) ||
          (mapId !== 'volcanic' && hazY < WATER_LEVEL - 0.25 && pos.y >= WATER_LEVEL - 0.3) ||
          (aheadY16 < terrainYHere - 0.85 && aheadY36 > aheadY16 + 0.5);

        // Periodic agile traversal hop while exploring / racing
        const shouldTraversalJump =
          isMoving &&
          traversalJumpTimerRef.current <= 0 &&
          Math.hypot(vel.x, vel.z) > 1.5;

        // Combat pursuit jump or evasion
        const combatChaseJump =
          combatMode === 'attack' &&
          distToPlayer > 3.2 &&
          distToPlayer < 14.0 &&
          (Math.sin(state.clock.elapsedTime * 3.5 + pos.x) > 0.55 || distToPlayer < 5.5);

        const combatRetreatJump = combatMode === 'retreat' && distToPlayer < 10.0;

        if (lowObsBlocked && !highObsBlocked) {
          triggeredJumpVy = 10.2;
        } else if (stepRise > 0.12 && stepRise < 3.0) {
          // Leap over terrain rises, dune ridges, roots, or steps
          triggeredJumpVy = 10.0;
        } else if (hazardOrGapAhead) {
          triggeredJumpVy = 10.5;
        } else if (combatChaseJump) {
          triggeredJumpVy = 10.4;
        } else if (combatRetreatJump) {
          triggeredJumpVy = 10.0;
        } else if (shouldTraversalJump) {
          triggeredJumpVy = 10.2;
          traversalJumpTimerRef.current = 2.6 + Math.random() * 2.2;
        }
      }

      if (lowObsBlocked && highObsBlocked) {
        const climbingUpTarget =
          combatMode === 'hunt' &&
          activeObjective &&
          activeObjective.goalPos[1] > pos.y + 1.4;
        if (climbingUpTarget && grounded) {
          climbStepAssist = true;
          if (jumpCooldownRef.current <= 0) {
            triggeredJumpVy = Math.max(triggeredJumpVy, 10.0);
          }
        } else {
          // Pick whichever lateral side has more free space
          const rightRay = new rapier.Ray(
            { x: pos.x, y: pos.y + 0.65, z: pos.z },
            { x: perpX, y: 0, z: perpZ }
          );
          const leftRay = new rapier.Ray(
            { x: pos.x, y: pos.y + 0.65, z: pos.z },
            { x: -perpX, y: 0, z: -perpZ }
          );
          const rHit = world.castRayAndGetNormal(rightRay, 2.6, true, undefined, undefined, undefined, body);
          const lHit = world.castRayAndGetNormal(leftRay, 2.6, true, undefined, undefined, undefined, body);
          const rDist = rHit ? rHit.timeOfImpact : 2.6;
          const lDist = lHit ? lHit.timeOfImpact : 2.6;
          const sideSign = rDist >= lDist ? 1 : -1;
          dirX = dirX * 0.35 + perpX * sideSign * 0.92;
          dirZ = dirZ * 0.35 + perpZ * sideSign * 0.92;
          const nLen = Math.hypot(dirX, dirZ) || 1;
          dirX /= nLen;
          dirZ /= nLen;
        }
      }
    }

    stuckTimerRef.current += dt;
    if (stuckTimerRef.current > 1.1) {
      const moved = Math.hypot(pos.x - lastProgressPosRef.current[0], pos.z - lastProgressPosRef.current[1]);
      lastProgressPosRef.current = [pos.x, pos.z];
      stuckTimerRef.current = 0;
      if (moved < 0.7 && grounded && Math.hypot(dirX, dirZ) > 0.05) {
        triggeredJumpVy = Math.max(triggeredJumpVy, 10.2);
        if (pathRef.current.length > 0 && combatMode === 'hunt') {
          const finalGoal = pathRef.current[pathRef.current.length - 1];
          pathRef.current = findPathAStar(pos.x, pos.z, finalGoal[0], finalGoal[2], mapId);
          pathIdxRef.current = 0;
        }
      }
    }

    if (triggeredJumpVy > 0) {
      jumpCooldownRef.current = 0.55;
      jumpAnimTimerRef.current = 0.65;
      if (distToPlayer < 28) {
        soundEngine.playJump();
      }
    }

    const combatChaseMult =
      combatMode === 'attack'
        ? difficulty === 'hard'
          ? 1.28
          : difficulty === 'normal'
            ? 1.2
            : 1.08
        : 1.0;
    const effSpeed = (isSwimming ? moveSpeed * 0.68 : moveSpeed) * combatChaseMult;
    const accelLambda = grounded ? 11 : 7.5;
    const nextVx = THREE.MathUtils.damp(vel.x, dirX * effSpeed, accelLambda, dt);
    const nextVz = THREE.MathUtils.damp(vel.z, dirZ * effSpeed, accelLambda, dt);
    let nextVy = vel.y;
    if (isLavaHazard(pos.x, pos.y, pos.z, mapId)) {
      nextVy = 8.4;
    } else if (isSwimming) {
      const divingForRelic =
        activeTargetTreasure?.isUnderwater &&
        Math.hypot(activeTargetTreasure.position[0] - pos.x, activeTargetTreasure.position[2] - pos.z) < 16;
      const targetSwimY = divingForRelic
        ? activeTargetTreasure!.position[1] - 0.35
        : WATER_LEVEL - 0.55;
      nextVy = THREE.MathUtils.damp(vel.y, (targetSwimY - pos.y) * 4.8, 8, dt);
    } else if (triggeredJumpVy > 0) {
      nextVy = Math.max(vel.y, triggeredJumpVy);
    } else if (climbStepAssist) {
      nextVy = Math.max(vel.y, 6.8);
    }
    body.setLinvel({ x: nextVx, y: nextVy, z: nextVz }, true);

    runtimeState.aiVel[0] = nextVx;
    runtimeState.aiVel[1] = nextVy;
    runtimeState.aiVel[2] = nextVz;

    if (combatMode === 'attack' && distToPlayer > 0.2) {
      const faceYaw = Math.atan2(px - pos.x, pz - pos.z);
      let diff = faceYaw - runtimeState.aiYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      runtimeState.aiYaw += diff * Math.min(1, 12 * dt);
    } else if (Math.hypot(nextVx, nextVz) > 0.3) {
      const targetYaw = Math.atan2(nextVx, nextVz);
      let diff = targetYaw - runtimeState.aiYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      runtimeState.aiYaw += diff * Math.min(1, 10 * dt);
    }

    if (visualGroupRef.current) {
      visualGroupRef.current.rotation.y = runtimeState.aiYaw;
    }

    if (attackAnimRef.current > 0) {
      rig.setAnimState(attackKindRef.current);
      runtimeState.aiAnim = attackKindRef.current;
    } else if (hurtAnimRef.current > 0) {
      rig.setAnimState('damage');
      runtimeState.aiAnim = 'damage';
    } else if (collectAnimRef.current > 0) {
      collectAnimRef.current = Math.max(0, collectAnimRef.current - dt);
      rig.setAnimState('collect');
      runtimeState.aiAnim = 'collect';
    } else if (isSwimming) {
      rig.setAnimState('swim');
      runtimeState.aiAnim = 'swim';
    } else if (jumpAnimTimerRef.current > 0.05 || (!grounded && nextVy > -0.6)) {
      rig.setAnimState('jump');
      runtimeState.aiAnim = 'jump';
    } else if (!grounded && nextVy <= -0.6) {
      rig.setAnimState('fall');
      runtimeState.aiAnim = 'fall';
    } else if (puzzleWorkTimerRef.current > 0) {
      rig.setAnimState('puzzle');
      runtimeState.aiAnim = 'puzzle';
    } else if (Math.hypot(nextVx, nextVz) > 6.6) {
      rig.setAnimState('run');
      runtimeState.aiAnim = 'run';
    } else if (Math.hypot(nextVx, nextVz) > 0.8) {
      rig.setAnimState('walk');
      runtimeState.aiAnim = 'walk';
    } else {
      rig.setAnimState('idle');
      runtimeState.aiAnim = 'idle';
    }
    rig.update(dt);

    if (spawnShieldRef.current) {
      spawnShieldRef.current.rotation.y = state.clock.elapsedTime * 1.6;
    }
  });

  const spawn = getMapBundle(selectedMap, layoutSeed).config.aiSpawn;

  return (
    <RigidBody
      ref={rigidBodyRef}
      type="dynamic"
      position={[spawn[0], getTerrainHeight(spawn[0], spawn[2], selectedMap, layoutSeed), spawn[2]]}
      lockRotations
      colliders={false}
      mass={70}
      linearDamping={0.15}
      friction={0.1}
      ccd
    >
      <CapsuleCollider args={[0.45, 0.36]} position={[0, 0.85, 0]} />
      <WorldHealthBar
        yOffset={2.25}
        width={1.32}
        maxHealth={100}
        getHealth={() => useGameStore.getState().aiHealth}
        getProtected={() => useGameStore.getState().aiSpawnProtection > 0}
        getDead={() => useGameStore.getState().aiDead}
        barColor="#22c55e"
      />
      <group ref={visualGroupRef}>
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.66, 24]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.62} depthWrite={false} />
        </mesh>

        {aiSpawnProtection > 0 && (
          <mesh ref={spawnShieldRef} position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.85, 0.85, 1.85, 16, 1, true]} />
            <meshBasicMaterial
              color="#fbbf24"
              transparent
              opacity={0.28}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    </RigidBody>
  );
};
