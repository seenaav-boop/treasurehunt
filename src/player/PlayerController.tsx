import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier';
import { createHumanoidRig } from './HumanoidRig';
import { BRIDGE_SPAN_HALF, getMapBundle } from '@/src/game/worlds/worldConfigs';
import { pushVfxEvent, runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import {
  consumeAttackBuffer,
  consumeDashBuffer,
  consumeFocusPulseBuffer,
  consumeInteractBuffer,
  consumeJumpBuffer,
  formatKeyCode,
  hasInteractBuffer,
  inputState,
  tickInputBuffers,
} from '@/src/game/input/useInput';
import { soundEngine } from '@/src/audio/soundEngine';
import {
  getTerrainHeight,
  isLavaHazard,
  isSlipperyIceSurface,
  WATER_LEVEL,
} from '@/src/world/terrain/terrainMath';
import { performPlayerAttack } from '@/src/game/combat/combatSystem';
import { getEventGameplayModifiers } from '@/src/game/events/weatherEffects';
import { WorldHealthBar } from '@/src/world/combat/WorldHealthBar';

const WALK_SPEED = 7.5;
const SPRINT_SPEED = 11.6;
const CROUCH_SPEED = 4.2;
const SWIM_SPEED = 5.6;
const DIVE_SPEED = 5.2;
const CLIMB_SPEED = 4.8;
const ZIPLINE_SPEED = 18.5;
const JUMP_IMPULSE_VEL = 10.2;

export const PlayerController: React.FC = () => {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const spawnShieldRef = useRef<THREE.Mesh>(null);
  const { rapier, world } = useRapier();

  const matchId = useGameStore((s) => s.matchId);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const activePowerUp = useGameStore((s) => s.activePowerUp);
  const customization = useGameStore((s) => s.customization);
  const equippedWeapon = useGameStore((s) => s.equippedWeapon);
  const weaponUpgrades = useGameStore((s) => s.weaponUpgrades);
  const equippedUpgradeLevel = weaponUpgrades[equippedWeapon] ?? 1;
  const playerSpawnProtection = useGameStore((s) => s.playerSpawnProtection);
  const [isCrouchedCollider, setIsCrouchedCollider] = useState(false);

  const rig = useMemo(
    () => createHumanoidRig(customization, 'player'),
    [customization]
  );

  const staminaRef = useRef(100);
  const healthRef = useRef(100);
  const coyoteTimerRef = useRef(0);
  const wasAirborneRef = useRef(true);
  const landingTimerRef = useRef(0);
  const collectAnimTimerRef = useRef(0);
  const openChestTimerRef = useRef(0);
  const damageAnimTimerRef = useRef(0);
  const attackAnimTimerRef = useRef(0);
  const attackAnimKindRef = useRef<'attackMelee' | 'attackRanged'>('attackMelee');
  const stepAccumRef = useRef(0);
  const breathTimerRef = useRef(0);
  const oxygenRef = useRef(100);
  const drownTimerRef = useRef(0);
  const lavaTimerRef = useRef(0);
  const wasDivingRef = useRef(false);
  const lastClaimCountRef = useRef(0);
  const lastHitFlashRef = useRef(0);
  const prevPhaseRef = useRef<string>('menu');

  // Rope swing state
  const activeRopeRef = useRef<{
    id: string;
    angle: number;
    angVel: number;
    cooldown: number;
  }>({ id: '', angle: 0, angVel: 0, cooldown: 0 });

  // Zip-line traversal state
  const activeZipRef = useRef<{
    id: string;
    reverse: boolean;
    progress: number;
    cooldown: number;
  }>({ id: '', reverse: false, progress: 0, cooldown: 0 });

  const dashDirRef = useRef<[number, number]>([0, 1]);
  const rayRef = useRef(new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }));

  useEffect(() => {
    const group = visualGroupRef.current;
    if (group) group.add(rig.root);
    const st = useGameStore.getState();
    rig.setEquippedWeapon(st.equippedWeapon, st.weaponUpgrades[st.equippedWeapon] ?? 1);
    return () => {
      if (group) group.remove(rig.root);
      rig.dispose();
    };
  }, [rig]);

  useEffect(() => {
    rig.setEquippedWeapon(equippedWeapon, equippedUpgradeLevel);
  }, [rig, equippedWeapon, equippedUpgradeLevel]);

  useEffect(() => {
    const body = rigidBodyRef.current;
    const bundle = getMapBundle(selectedMap, layoutSeed);
    const spawn = bundle.config.playerSpawn;
    const groundY = getTerrainHeight(spawn[0], spawn[2], selectedMap, layoutSeed);
    if (body) {
      body.setTranslation({ x: spawn[0], y: groundY, z: spawn[2] }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    staminaRef.current = 100;
    healthRef.current = 100;
    oxygenRef.current = 100;
    drownTimerRef.current = 0;
    lavaTimerRef.current = 0;
    wasDivingRef.current = false;
    coyoteTimerRef.current = 0;
    wasAirborneRef.current = false;
    landingTimerRef.current = 0;
    runtimeState.playerLandedOnce = useGameStore.getState().playerHasLanded;
    collectAnimTimerRef.current = 0;
    openChestTimerRef.current = 0;
    damageAnimTimerRef.current = 0;
    attackAnimTimerRef.current = 0;
    lastClaimCountRef.current = 0;
    activeRopeRef.current = { id: '', angle: 0, angVel: 0, cooldown: 0 };
    activeZipRef.current = { id: '', reverse: false, progress: 0, cooldown: 0 };
    setIsCrouchedCollider(false);
  }, [matchId, selectedMap, layoutSeed]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const store = useGameStore.getState();
    const phase = store.phase;
    const bundle = getMapBundle(store.settings.selectedMap, store.layoutSeed);

    // Transition from character_intro -> intro: elevate slightly for heroic landing drop
    if (prevPhaseRef.current === 'character_intro' && phase === 'intro') {
      const body = rigidBodyRef.current;
      if (body) {
        const sp = bundle.config.playerSpawn;
        const gY = getTerrainHeight(sp[0], sp[2], store.settings.selectedMap, store.layoutSeed);
        body.setTranslation({ x: sp[0], y: gY + 4.5, z: sp[2] }, true);
        body.setLinvel({ x: 0, y: -2, z: 0 }, true);
        wasAirborneRef.current = true;
        runtimeState.playerLandedOnce = false;
      }
    }
    prevPhaseRef.current = phase;

    if (phase === 'menu') {
      rig.setAnimState('idle');
      rig.update(dt);
      return;
    }

    if (phase === 'paused') {
      return;
    }

    if (phase === 'playing') {
      if (runtimeState.hitMarkerTimer > 0) {
        runtimeState.hitMarkerTimer = Math.max(0, runtimeState.hitMarkerTimer - dt);
      }
      if (runtimeState.dashCooldown > 0) {
        runtimeState.dashCooldown = Math.max(0, runtimeState.dashCooldown - dt);
      }
      if (runtimeState.dashActiveTimer > 0) {
        runtimeState.dashActiveTimer = Math.max(0, runtimeState.dashActiveTimer - dt);
      }
      if (runtimeState.focusCooldown > 0) {
        runtimeState.focusCooldown = Math.max(0, runtimeState.focusCooldown - dt);
      }
      if (runtimeState.focusPulseRemaining > 0) {
        runtimeState.focusPulseRemaining = Math.max(0, runtimeState.focusPulseRemaining - dt);
      }
      if (runtimeState.focusPulseWaveAge >= 0) {
        runtimeState.focusPulseWaveAge += dt;
        if (runtimeState.focusPulseWaveAge >= 1.25) {
          runtimeState.focusPulseWaveAge = -1;
        }
      }
    }

    if (phase === 'ended') {
      rig.setAnimState(store.outcome === 'victory' ? 'victory' : 'defeat');
      rig.update(dt);
      return;
    }

    const body = rigidBodyRef.current;
    if (!body) return;

    if (phase === 'character_intro') {
      const pos = body.translation();
      runtimeState.playerPos[0] = pos.x;
      runtimeState.playerPos[1] = pos.y;
      runtimeState.playerPos[2] = pos.z;
      runtimeState.playerYaw = 0;
      if (visualGroupRef.current) visualGroupRef.current.rotation.y = 0;
      rig.setAnimState('idle');
      rig.update(dt);
      return;
    }

    // Handle explicit respawn teleport back to camp
    if (runtimeState.playerNeedsTeleport) {
      runtimeState.playerNeedsTeleport = false;
      body.setTranslation(
        {
          x: runtimeState.playerPos[0],
          y: runtimeState.playerPos[1],
          z: runtimeState.playerPos[2],
        },
        true
      );
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      healthRef.current = store.health;
      staminaRef.current = store.stamina;
      oxygenRef.current = store.oxygen;
      soundEngine.playRespawn();
    }

    // Sync body if damagePlayer teleported back to camp
    const tPos = body.translation();
    if (
      !activeRopeRef.current.id &&
      !activeZipRef.current.id &&
      Math.hypot(tPos.x - runtimeState.playerPos[0], tPos.z - runtimeState.playerPos[2]) > 9.0
    ) {
      body.setTranslation(
        {
          x: runtimeState.playerPos[0],
          y: runtimeState.playerPos[1],
          z: runtimeState.playerPos[2],
        },
        true
      );
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    const pos = body.translation();
    const vel = body.linvel();

    runtimeState.playerPos[0] = pos.x;
    runtimeState.playerPos[1] = pos.y;
    runtimeState.playerPos[2] = pos.z;
    runtimeState.playerVel[0] = vel.x;
    runtimeState.playerVel[1] = vel.y;
    runtimeState.playerVel[2] = vel.z;

    // Dead state: play death clip & freeze controls until respawn
    if (store.playerDead) {
      body.setLinvel({ x: 0, y: Math.min(vel.y, 0), z: 0 }, true);
      runtimeState.playerAnim = 'death';
      rig.setAnimState('death');
      rig.update(dt);
      return;
    }

    // Camp Safe Zone Check + Ammo Refill
    const sz = bundle.config.safeZoneCenter;
    const distToSafeZone = Math.hypot(pos.x - sz[0], pos.z - sz[2]);
    const inSafeZone = distToSafeZone <= bundle.config.safeZoneRadius;
    if (phase === 'playing') {
      store.setInSafeZone(inSafeZone);
      if (inSafeZone) {
        store.refillAmmo();
      }
    }

    // Ground raycast
    const ray = rayRef.current;
    ray.origin.x = pos.x;
    ray.origin.y = pos.y + 0.55;
    ray.origin.z = pos.z;
    const hit = world.castRayAndGetNormal(
      ray,
      0.88,
      true,
      undefined,
      undefined,
      undefined,
      body
    );

    const slopeNormalY = hit ? hit.normal.y : 1;
    const slopeOk = hit ? slopeNormalY >= 0.36 : false;
    const grounded = Boolean(hit && hit.timeOfImpact <= 0.78 && slopeOk);
    runtimeState.playerGrounded = grounded;

    if (grounded) {
      coyoteTimerRef.current = 0.14;
      if (wasAirborneRef.current) {
        wasAirborneRef.current = false;
        const heavy = vel.y < -9.5;
        soundEngine.playLand(heavy);
        if (heavy) {
          pushVfxEvent('land', [pos.x, pos.y + 0.08, pos.z], 0, '#e2e8f0', 1.15);
        }
        landingTimerRef.current = heavy ? 0.44 : 0.22;
        if (!runtimeState.playerLandedOnce) {
          runtimeState.playerLandedOnce = true;
          store.setPlayerLanded();
          runtimeState.shakeIntensity = 0.2;
        }
      } else if (phase === 'playing' && !runtimeState.playerLandedOnce) {
        runtimeState.playerLandedOnce = true;
        store.setPlayerLanded();
      }
    } else {
      coyoteTimerRef.current = Math.max(0, coyoteTimerRef.current - dt);
      if (vel.y < -1.8) {
        wasAirborneRef.current = true;
      }
    }

    if (landingTimerRef.current > 0) {
      landingTimerRef.current = Math.max(0, landingTimerRef.current - dt);
    }

    // Score & chest animation triggers
    if (store.playerTreasures.length > lastClaimCountRef.current) {
      const latestTag = store.playerTreasures[store.playerTreasures.length - 1] ?? '';
      lastClaimCountRef.current = store.playerTreasures.length;
      if (latestTag.toLowerCase().includes('chest')) {
        openChestTimerRef.current = 0.85;
      } else {
        collectAnimTimerRef.current = 0.55;
      }
    }
    if (collectAnimTimerRef.current > 0) collectAnimTimerRef.current = Math.max(0, collectAnimTimerRef.current - dt);
    if (openChestTimerRef.current > 0) openChestTimerRef.current = Math.max(0, openChestTimerRef.current - dt);
    if (attackAnimTimerRef.current > 0) attackAnimTimerRef.current = Math.max(0, attackAnimTimerRef.current - dt);

    if (runtimeState.hitFlash > 0.75 && lastHitFlashRef.current <= 0.75) {
      damageAnimTimerRef.current = 0.45;
    }
    lastHitFlashRef.current = runtimeState.hitFlash;
    if (damageAnimTimerRef.current > 0) damageAnimTimerRef.current = Math.max(0, damageAnimTimerRef.current - dt);

    tickInputBuffers(dt);

    const canControl =
      phase === 'playing' &&
      !store.activePuzzleId &&
      store.activeMenuModal === 'none' &&
      runtimeState.playerLandedOnce &&
      landingTimerRef.current <= 0.05;

    // Weapon attack input
    if (canControl && consumeAttackBuffer()) {
      const res = performPlayerAttack(world, rapier, body);
      if (res.attacked && res.kind) {
        attackAnimKindRef.current = res.kind === 'ranged' ? 'attackRanged' : 'attackMelee';
        attackAnimTimerRef.current = 0.38;
      }
    }

    // Focus Pulse Scanner [V]
    if (
      phase === 'playing' &&
      !store.playerDead &&
      !store.activePuzzleId &&
      store.activeMenuModal === 'none' &&
      consumeFocusPulseBuffer()
    ) {
      if (runtimeState.focusCooldown <= 0) {
        runtimeState.focusCooldown = 10.0;
        runtimeState.focusPulseRemaining = 5.5;
        runtimeState.focusPulseWaveAge = 0;
        soundEngine.playFocusPulse();
        store.pushNotification('Focus Pulse: Nearby relics & secrets highlighted (5.5s)', 'info');
      }
    }

    let moveX = 0;
    let moveZ = 0;
    const kbForward = (inputState.forward ? 1 : 0) - (inputState.backward ? 1 : 0);
    const kbStrafe = (inputState.right ? 1 : 0) - (inputState.left ? 1 : 0);
    const forwardIn = canControl ? THREE.MathUtils.clamp(kbForward + inputState.virtualMoveY, -1, 1) : 0;
    const strafeIn = canControl ? THREE.MathUtils.clamp(kbStrafe + inputState.virtualMoveX, -1, 1) : 0;

    if (canControl && (Math.abs(forwardIn) > 0.04 || Math.abs(strafeIn) > 0.04)) {
      const camYaw = runtimeState.cameraYaw;
      const fwdX = -Math.sin(camYaw);
      const fwdZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);
      moveX = fwdX * forwardIn + rightX * strafeIn;
      moveZ = fwdZ * forwardIn + rightZ * strafeIn;
      const len = Math.hypot(moveX, moveZ) || 1;
      moveX /= len;
      moveZ /= len;
    }

    const isMoving = Math.hypot(moveX, moveZ) > 0.05;
    if (isMoving && phase === 'playing') {
      runtimeState.tutorialProgressFlags.moved = true;
    }

    // 0. ZIP-LINE TRAVERSAL
    if (activeZipRef.current.cooldown > 0) {
      activeZipRef.current.cooldown = Math.max(0, activeZipRef.current.cooldown - dt);
    }

    const canBoardZip =
      phase === 'playing' &&
      !store.activePuzzleId &&
      store.activeMenuModal === 'none' &&
      runtimeState.playerLandedOnce;

    if (activeZipRef.current.id) {
      if (store.nearbyPrompt?.includes('to Ride')) {
        store.setNearbyPrompt(null);
      }
      const zip = bundle.zipLines.find((z) => z.id === activeZipRef.current.id);
      if (zip && canBoardZip) {
        const from = activeZipRef.current.reverse ? zip.end : zip.start;
        const to = activeZipRef.current.reverse ? zip.start : zip.end;
        const dx = to[0] - from[0];
        const dy = to[1] - from[1];
        const dz = to[2] - from[2];
        const totalLen = Math.hypot(dx, dy, dz) || 1;

        activeZipRef.current.progress += (ZIPLINE_SPEED / totalLen) * dt;
        const p = Math.min(1, activeZipRef.current.progress);
        const curX = from[0] + dx * p;
        const curY = from[1] + dy * p - 2.58;
        const curZ = from[2] + dz * p;

        body.setTranslation({ x: curX, y: curY, z: curZ }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        runtimeState.playerPos[0] = curX;
        runtimeState.playerPos[1] = curY;
        runtimeState.playerPos[2] = curZ;

        const travelYaw = Math.atan2(dx, dz);
        runtimeState.playerYaw = travelYaw;
        if (visualGroupRef.current) visualGroupRef.current.rotation.y = travelYaw;

        runtimeState.playerZipping = true;
        runtimeState.playerSwinging = false;
        runtimeState.playerClimbing = false;
        runtimeState.playerSwimming = false;
        runtimeState.playerDiving = false;
        runtimeState.playerSliding = false;
        runtimeState.playerCrouching = false;
        runtimeState.tutorialProgressFlags.zipped = true;

        const jumpedOff = consumeJumpBuffer();
        if (p >= 1 || jumpedOff) {
          activeZipRef.current.id = '';
          activeZipRef.current.cooldown = 1.1;
          runtimeState.playerZipping = false;
          body.setLinvel(
            { x: (dx / totalLen) * 6.5, y: jumpedOff ? 6.2 : 2.5, z: (dz / totalLen) * 6.5 },
            true
          );
          if (jumpedOff) soundEngine.playJump();
        }

        runtimeState.playerAnim = 'zipline';
        rig.setAnimState('zipline');
        rig.update(dt);
        soundEngine.updateSpatialAmbience();
        return;
      } else {
        activeZipRef.current.id = '';
        runtimeState.playerZipping = false;
      }
    } else if (
      canBoardZip &&
      activeZipRef.current.cooldown <= 0
    ) {
      const interactKey = formatKeyCode(store.settings.keyBindings.interact);
      let nearZipPrompt: string | null = null;
      for (const zip of bundle.zipLines) {
        const dStartXZ = Math.hypot(pos.x - zip.start[0], pos.z - zip.start[2]);
        const dStartY = Math.abs(pos.y + 1.0 - zip.start[1]);
        const dEndXZ = Math.hypot(pos.x - zip.end[0], pos.z - zip.end[2]);
        const dEndY = Math.abs(pos.y + 1.0 - zip.end[1]);
        const nearStart = dStartXZ < 4.5 && dStartY < 4.5;
        const nearEnd = dEndXZ < 4.5 && dEndY < 4.5;

        if (nearStart || nearEnd) {
          nearZipPrompt = `Press [${interactKey}] to Ride ${zip.label}`;
          store.setNearbyPrompt(nearZipPrompt);
          if (hasInteractBuffer() && consumeInteractBuffer()) {
            const useReverse = nearEnd && (!nearStart || dEndXZ < dStartXZ);
            activeZipRef.current = {
              id: zip.id,
              reverse: useReverse,
              progress: 0,
              cooldown: 0,
            };
            runtimeState.tutorialProgressFlags.zipped = true;
            soundEngine.playZipLine();
            return;
          }
          break;
        }
      }
      if (!nearZipPrompt && store.nearbyPrompt?.includes('to Ride')) {
        store.setNearbyPrompt(null);
      }
    } else if (store.nearbyPrompt?.includes('to Ride')) {
      store.setNearbyPrompt(null);
    }
    runtimeState.playerZipping = false;
    runtimeState.playerSwinging = false;

    // 2. CLIMBING CHECK (Vine Climb Walls)
    let isClimbing = false;
    if (canControl) {
      for (const cw of bundle.climbWalls) {
        const dXZ = Math.hypot(pos.x - cw.position[0], pos.z - cw.position[2]);
        if (
          dXZ < 1.85 &&
          pos.y >= cw.position[1] - 0.5 &&
          pos.y <= cw.position[1] + cw.height + 0.35 &&
          (inputState.forward || inputState.jumpPressed)
        ) {
          isClimbing = true;
          break;
        }
      }
    }
    runtimeState.playerClimbing = isClimbing;

    if (isClimbing) {
      runtimeState.tutorialProgressFlags.climbed = true;
      const climbVy = inputState.forward ? CLIMB_SPEED : inputState.backward ? -CLIMB_SPEED * 0.7 : 0.45;
      body.setLinvel({ x: moveX * 2.2, y: climbVy, z: moveZ * 2.2 }, true);
      runtimeState.playerSwimming = false;
      runtimeState.playerDiving = false;
      runtimeState.playerCrouching = false;
      runtimeState.playerSliding = false;
      if (consumeJumpBuffer()) {
        body.setLinvel({ x: moveX * 6, y: 8.5, z: moveZ * 6 }, true);
        soundEngine.playJump();
      }
      runtimeState.playerAnim = 'climb';
      rig.setAnimState('climb');
      rig.update(dt);
      soundEngine.updateSpatialAmbience();
      return;
    }

    // 3. SURFACE / ICE / LAVA / SWIMMING / DIVING CHECKS
    const mapId = store.settings.selectedMap;
    const onIce = isSlipperyIceSurface(pos.x, pos.y, pos.z, mapId);
    runtimeState.playerOnIce = onIce;

    const touchingLava = isLavaHazard(pos.x, pos.y, pos.z, mapId);
    if (lavaTimerRef.current > 0) lavaTimerRef.current = Math.max(0, lavaTimerRef.current - dt);

    // Swimming only applies on surface water (not underground, and not on solid frozen ice sheets)
    const isSwimming = !runtimeState.isUnderground && !onIce && mapId !== 'volcanic' && pos.y < WATER_LEVEL - 0.52;
    runtimeState.playerSwimming = isSwimming;

    const wantsDive =
      isSwimming && canControl && (inputState.dive || inputState.crouch || inputState.virtualCrouch);
    const isSubmerged = isSwimming && (pos.y < WATER_LEVEL - 0.95 || wantsDive);
    runtimeState.playerDiving = isSubmerged;

    if (isSwimming && phase === 'playing') {
      runtimeState.tutorialProgressFlags.swam = true;
    }
    if (isSubmerged && phase === 'playing') {
      runtimeState.tutorialProgressFlags.dived = true;
      if (!wasDivingRef.current) {
        soundEngine.playDiveSplash();
      }
    }
    wasDivingRef.current = isSubmerged;

    // Oxygen Drain & Recovery
    if (phase === 'playing') {
      if (isSubmerged) {
        oxygenRef.current = Math.max(0, oxygenRef.current - 6.8 * dt);
        if (oxygenRef.current <= 0) {
          drownTimerRef.current -= dt;
          if (drownTimerRef.current <= 0) {
            drownTimerRef.current = 1.2;
            soundEngine.playHit();
            store.damagePlayer(10, 'Drowning');
          }
        }
      } else {
        oxygenRef.current = Math.min(100, oxygenRef.current + 34 * dt);
        drownTimerRef.current = 0;
      }
      store.setOxygen(oxygenRef.current);
    }

    // 4. CROUCHING CHECK
    const wantsCrouch = canControl && (inputState.crouch || inputState.virtualCrouch) && !isSwimming;
    runtimeState.playerCrouching = wantsCrouch;
    if (wantsCrouch && phase === 'playing') {
      runtimeState.tutorialProgressFlags.crouched = true;
    }
    if (wantsCrouch !== isCrouchedCollider) {
      setIsCrouchedCollider(wantsCrouch);
    }

    // 5. SLOPE SLIDING & STEEP HILL CLIMBING CHECK
    const curTerrainY = getTerrainHeight(pos.x, pos.z, mapId);
    const aheadTerrainY =
      isMoving && canControl
        ? getTerrainHeight(pos.x + moveX * 0.75, pos.z + moveZ * 0.75, mapId)
        : curTerrainY;
    const insidePlayableBounds = Math.max(Math.abs(pos.x), Math.abs(pos.z)) < 113;
    const nearTerrainSurface = !runtimeState.isUnderground && pos.y <= curTerrainY + 0.95;
    const uphillRise = aheadTerrainY - curTerrainY;
    const isSlopeClimbing =
      canControl &&
      isMoving &&
      !isSwimming &&
      !onIce &&
      insidePlayableBounds &&
      nearTerrainSurface &&
      ((uphillRise > 0.14 && uphillRise < 2.2) || (Boolean(hit) && slopeNormalY < 0.76 && slopeNormalY >= 0.36));

    if (isSlopeClimbing) {
      coyoteTimerRef.current = Math.max(coyoteTimerRef.current, 0.14);
    }

    const isSliding =
      Boolean(hit && hit.timeOfImpact <= 0.85 && slopeNormalY < 0.56 && slopeNormalY >= 0.25) &&
      !isSlopeClimbing &&
      !isSwimming &&
      !onIce;
    runtimeState.playerSliding = isSliding;

    // 6. SURFACE DETECTION
    const bridgeCenterX = bundle.bridgeCenterX;
    const onBridge =
      Math.abs(pos.z - bundle.bridgeZ) < 2.3 && Math.abs(pos.x - bridgeCenterX) < BRIDGE_SPAN_HALF && pos.y > 2.2;
    const nearRuins =
      runtimeState.isUnderground ||
      Math.hypot(pos.x - bundle.templePos[0], pos.z - bundle.templePos[2]) < 15 ||
      Math.hypot(pos.x - bundle.nwRuinsPos[0], pos.z - bundle.nwRuinsPos[2]) < 12 ||
      Math.hypot(pos.x - bundle.watchtowerPos[0], pos.z - bundle.watchtowerPos[2]) < 10;
    runtimeState.playerSurface =
      !runtimeState.isUnderground && pos.y < WATER_LEVEL + 0.1 && !onIce
        ? 'water'
        : onBridge
          ? 'wood'
          : nearRuins
            ? 'stone'
            : 'grass';

    const speedPowerUp = store.activePowerUp?.type === 'speed';

    // Dodge Dash Burst [R / Right-Click]
    if (
      canControl &&
      !isSubmerged &&
      runtimeState.dashCooldown <= 0 &&
      consumeDashBuffer()
    ) {
      if (staminaRef.current >= 18 || speedPowerUp) {
        if (!speedPowerUp) {
          staminaRef.current = Math.max(0, staminaRef.current - 18);
        }
        const dYaw = runtimeState.playerYaw;
        const dx = isMoving ? moveX : Math.sin(dYaw);
        const dz = isMoving ? moveZ : Math.cos(dYaw);
        const dLen = Math.hypot(dx, dz) || 1;
        dashDirRef.current = [dx / dLen, dz / dLen];
        runtimeState.playerYaw = Math.atan2(dx / dLen, dz / dLen);
        runtimeState.dashCooldown = 1.1;
        runtimeState.dashActiveTimer = 0.24;
        store.grantDodgeInvuln(0.32);
        soundEngine.playDodgeDash();
        pushVfxEvent('dash', [pos.x, pos.y + 0.16, pos.z], runtimeState.playerYaw, '#22d3ee', 1.0);
      } else {
        store.pushNotification('Not enough stamina to Dodge!', 'warning');
      }
    }

    const wantsSprint =
      inputState.sprint && isMoving && !wantsCrouch && !isSwimming && (staminaRef.current > 2 || speedPowerUp);
    if (wantsSprint && phase === 'playing') {
      runtimeState.tutorialProgressFlags.sprinted = true;
    }

    const eventMods = getEventGameplayModifiers(store.activeEvent, runtimeState.isUnderground);

    // Stamina, breathing & gentle out-of-combat health regen (faster in Safe Zone)
    if (phase === 'playing') {
      if (wantsSprint && !speedPowerUp) {
        staminaRef.current = Math.max(
          0,
          staminaRef.current - 23 * eventMods.staminaDrainMultiplier * dt
        );
      } else if (runtimeState.dashActiveTimer <= 0) {
        staminaRef.current = Math.min(100, staminaRef.current + 18 * dt);
      }

      if (staminaRef.current < 22) {
        breathTimerRef.current -= dt;
        if (breathTimerRef.current <= 0) {
          breathTimerRef.current = 1.05;
          soundEngine.playBreathing();
        }
      }

      healthRef.current = store.health;
      if (healthRef.current > 0 && healthRef.current < 100 && store.invulnerableTimer <= 0 && oxygenRef.current > 0) {
        const regenRate = inSafeZone ? 6.5 : 1.4;
        healthRef.current = Math.min(100, healthRef.current + regenRate * dt);
      }
      store.setPlayerStats(healthRef.current, staminaRef.current);
    }

    const boostScale = speedPowerUp ? 1.42 : 1.0;
    const baseSpeed = isSubmerged
      ? DIVE_SPEED
      : isSwimming
        ? SWIM_SPEED
        : wantsCrouch
          ? CROUCH_SPEED
          : wantsSprint
            ? SPRINT_SPEED
            : WALK_SPEED;
    const targetSpeed = baseSpeed * boostScale * eventMods.speedMultiplier;

    if (pos.y < -14) {
      const safeY = getTerrainHeight(pos.x, pos.z, mapId) + 2;
      body.setTranslation({ x: pos.x, y: safeY, z: pos.z }, true);
    }

    const isDashing = runtimeState.dashActiveTimer > 0;
    let dashVx = dashDirRef.current[0] * 19.5;
    let dashVz = dashDirRef.current[1] * 19.5;
    if (isDashing) {
      const dashRay = new rapier.Ray(
        { x: pos.x, y: pos.y + 0.75, z: pos.z },
        { x: dashDirRef.current[0], y: 0, z: dashDirRef.current[1] }
      );
      const dashWallHit = world.castRayAndGetNormal(dashRay, 1.15, true, undefined, undefined, undefined, body);
      if (dashWallHit && !dashWallHit.collider.parent()?.isDynamic() && Math.abs(dashWallHit.normal.y) < 0.62) {
        const vn = dashVx * dashWallHit.normal.x + dashVz * dashWallHit.normal.z;
        if (vn < 0) {
          dashVx -= vn * dashWallHit.normal.x;
          dashVz -= vn * dashWallHit.normal.z;
        }
      }
    }
    let desiredVx = isDashing
      ? dashVx
      : isMoving
        ? moveX * targetSpeed
        : 0;
    let desiredVz = isDashing
      ? dashVz
      : isMoving
        ? moveZ * targetSpeed
        : 0;
    if (!isDashing && !inSafeZone && isMoving && (eventMods.windPushX !== 0 || eventMods.windPushZ !== 0)) {
      desiredVx += eventMods.windPushX;
      desiredVz += eventMods.windPushZ;
    }
    if (!isDashing && isSliding && hit) {
      desiredVx += hit.normal.x * 9.5;
      desiredVz += hit.normal.z * 9.5;
    }

    const accelLambda = isDashing ? 26 : onIce ? 1.65 : grounded || isSwimming || isSlopeClimbing ? 14 : 6;
    const nextVx = THREE.MathUtils.damp(vel.x, desiredVx, accelLambda, dt);
    const nextVz = THREE.MathUtils.damp(vel.z, desiredVz, accelLambda, dt);
    let nextVy = vel.y;

    if (touchingLava && phase === 'playing') {
      nextVy = 7.6;
      if (lavaTimerRef.current <= 0) {
        lavaTimerRef.current = 0.85;
        soundEngine.playHit();
        store.damagePlayer(18, 'Molten Lava');
      }
    } else if (isSwimming) {
      const riverbedFloor = getTerrainHeight(pos.x, pos.z, mapId) + 0.45;
      if (wantsDive) {
        const targetDiveVy = pos.y > riverbedFloor ? -3.4 : 0;
        nextVy = THREE.MathUtils.damp(vel.y, targetDiveVy, 8, dt);
      } else if (canControl && inputState.jumpPressed && pos.y < WATER_LEVEL - 0.65) {
        // Swim upward toward surface
        nextVy = THREE.MathUtils.damp(vel.y, 4.4, 8, dt);
      } else {
        const targetWaterY = WATER_LEVEL - 0.56;
        const depthError = targetWaterY - pos.y;
        nextVy = THREE.MathUtils.damp(vel.y, THREE.MathUtils.clamp(depthError * 5.2, -3.5, 4.2), 8, dt);
        if (canControl && consumeJumpBuffer()) {
          nextVy = 6.2;
          runtimeState.tutorialProgressFlags.jumped = true;
          soundEngine.playJump();
        }
      }
    } else if (canControl && coyoteTimerRef.current > 0 && consumeJumpBuffer()) {
      nextVy = JUMP_IMPULSE_VEL;
      coyoteTimerRef.current = 0;
      wasAirborneRef.current = true;
      runtimeState.tutorialProgressFlags.jumped = true;
      soundEngine.playJump();
    } else if (isSlopeClimbing && !isDashing) {
      const targetClimbY = aheadTerrainY + 0.06;
      const climbBoost = Math.max(2.4, Math.min(6.4, (targetClimbY - pos.y) * 6.5 + 1.8));
      if (uphillRise > 0.12) {
        nextVy = Math.max(vel.y, climbBoost);
      }
    }

    body.setLinvel({ x: nextVx, y: nextVy, z: nextVz }, true);

    if (isMoving) {
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - runtimeState.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      runtimeState.playerYaw += diff * Math.min(1, 14 * dt);
    }

    if (visualGroupRef.current) {
      visualGroupRef.current.rotation.y = runtimeState.playerYaw;
    }

    // Select Character Animation State
    const horizSpeed = Math.hypot(nextVx, nextVz);
    let anim = runtimeState.playerAnim;
    if (store.activePuzzleId) {
      anim = 'puzzle';
    } else if (attackAnimTimerRef.current > 0) {
      anim = attackAnimKindRef.current;
    } else if (damageAnimTimerRef.current > 0) {
      anim = 'damage';
    } else if (openChestTimerRef.current > 0) {
      anim = 'openChest';
    } else if (collectAnimTimerRef.current > 0) {
      anim = 'collect';
    } else if (isSubmerged) {
      anim = 'dive';
    } else if (isSwimming) {
      anim = 'swim';
    } else if (isDashing) {
      anim = 'slide';
    } else if (isSliding) {
      anim = 'slide';
    } else if (wantsCrouch) {
      anim = 'crouch';
    } else if (isSlopeClimbing && (uphillRise > 0.45 || slopeNormalY < 0.56)) {
      anim = 'climb';
    } else if (landingTimerRef.current > 0 && grounded) {
      anim = 'land';
    } else if (!grounded && !isSlopeClimbing) {
      anim = nextVy > 1.2 ? 'jump' : 'fall';
    } else if (horizSpeed > 8.2) {
      anim = 'run';
    } else if (horizSpeed > 0.7) {
      anim = 'walk';
    } else {
      anim = 'idle';
    }
    runtimeState.playerAnim = anim;
    rig.setAnimState(anim);
    rig.update(dt);

    if ((grounded || isSwimming) && horizSpeed > 1.2 && phase === 'playing') {
      stepAccumRef.current += dt * (isSwimming ? 1.8 : wantsSprint ? 2.8 : wantsCrouch ? 1.3 : 1.9);
      if (stepAccumRef.current >= 1) {
        stepAccumRef.current = 0;
        soundEngine.playFootstep(wantsSprint, runtimeState.playerSurface);
      }
    }

    if (shieldRef.current) {
      shieldRef.current.rotation.y = state.clock.elapsedTime * 1.2;
      shieldRef.current.scale.setScalar(1 + Math.sin(state.clock.elapsedTime * 4) * 0.04);
    }
    if (spawnShieldRef.current) {
      spawnShieldRef.current.rotation.y = -state.clock.elapsedTime * 1.6;
    }

    soundEngine.updateSpatialAmbience();
  });

  const initialSpawn = getMapBundle(selectedMap, layoutSeed).config.playerSpawn;

  return (
    <RigidBody
      ref={rigidBodyRef}
      type="dynamic"
      position={initialSpawn}
      lockRotations
      colliders={false}
      mass={72}
      linearDamping={0.15}
      friction={0.1}
      ccd
    >
      {isCrouchedCollider ? (
        <CapsuleCollider key="crouch-col" args={[0.21, 0.31]} position={[0, 0.54, 0]} />
      ) : (
        <CapsuleCollider key="stand-col" args={[0.45, 0.36]} position={[0, 0.85, 0]} />
      )}
      <WorldHealthBar
        yOffset={2.25}
        width={1.32}
        maxHealth={100}
        getHealth={() => useGameStore.getState().health}
        getProtected={() => useGameStore.getState().playerSpawnProtection > 0}
        getDead={() => useGameStore.getState().playerDead}
        barColor="#22c55e"
      />
      <group ref={visualGroupRef}>
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.66, 24]} />
          <meshBasicMaterial color="#3b82f6" transparent opacity={0.55} depthWrite={false} />
        </mesh>

        {runtimeState.playerZipping && (
          <group position={[0, 2.22, 0]}>
            {/* Cable Pulley Wheel Carriage */}
            <mesh position={[0, 0.08, 0]} castShadow>
              <boxGeometry args={[0.22, 0.12, 0.32]} />
              <meshStandardMaterial color="#334155" metalness={0.92} roughness={0.2} />
            </mesh>
            {/* Steel Bracket Hanger */}
            <mesh position={[0, -0.04, 0]}>
              <cylinderGeometry args={[0.024, 0.024, 0.18, 8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
            </mesh>
            {/* Golden Dual Handgrip Bar gripped in player hands */}
            <mesh position={[0, -0.12, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.038, 0.038, 0.72, 12]} />
              <meshStandardMaterial color="#f59e0b" emissive="#b45309" emissiveIntensity={0.3} metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        )}

        {activePowerUp?.type === 'shield' && (
          <mesh ref={shieldRef} position={[0, 1.0, 0]}>
            <icosahedronGeometry args={[1.18, 1]} />
            <meshBasicMaterial color="#60a5fa" wireframe transparent opacity={0.45} />
          </mesh>
        )}

        {playerSpawnProtection > 0 && (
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
