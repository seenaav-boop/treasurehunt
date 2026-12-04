import type { RapierRigidBody, useRapier } from '@react-three/rapier';
import type * as RAPIER from '@dimforge/rapier3d-compat';
import { getEffectiveWeaponDef, getWeaponDef } from '@/src/game/weapons/weaponCatalog';
import {
  pushVfxEvent,
  runtimeState,
  spawnProjectileRuntime,
  useGameStore,
} from '@/src/game/store/useGameStore';
import { soundEngine } from '@/src/audio/soundEngine';
import { WeaponAbilityType, WeaponId } from '@/src/types/game';

type RapierContextRapier = ReturnType<typeof useRapier>['rapier'];

/**
 * Casts a Rapier ray from `from` (chest height) to `to` (chest height) to ensure
 * solid walls, pillars, boulders, or terrain block attacks (no attacking through walls).
 */
export function hasLineOfSight(
  world: RAPIER.World,
  rapier: RapierContextRapier,
  fromPos: [number, number, number],
  toPos: [number, number, number],
  ignoreBody?: RapierRigidBody,
  targetBodyHandle?: number | null
): boolean {
  const ox = fromPos[0];
  const oy = fromPos[1] + 1.05;
  const oz = fromPos[2];
  const tx = toPos[0];
  const ty = toPos[1] + 1.05;
  const tz = toPos[2];

  const dx = tx - ox;
  const dy = ty - oy;
  const dz = tz - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.4) return true;

  const ray = new rapier.Ray(
    { x: ox, y: oy, z: oz },
    { x: dx / dist, y: dy / dist, z: dz / dist }
  );

  // Stop just before the target capsule radius so target's own collider doesn't count as a wall
  const hit = world.castRay(ray, Math.max(0.1, dist - 0.75), true, undefined, undefined, undefined, ignoreBody);
  if (!hit) return true;

  // If the hit collider is dynamic (another character) or the explicit kinematic target (e.g. Guardian), it is not a blocking wall
  const parent = hit.collider.parent();
  if (parent && (parent.isDynamic() || (targetBodyHandle != null && parent.handle === targetBodyHandle))) {
    return true;
  }
  return false;
}

function triggerAbilityFollowUp(
  ability: WeaponAbilityType,
  baseDamage: number,
  hitPos: [number, number, number],
  accentColor: string,
  excludeWildlifeId?: string,
  hitAIAlready = false
): void {
  const store = useGameStore.getState();
  if (ability === 'lifesteal') {
    store.healPlayer(6);
  } else if (ability === 'celestial_smite') {
    store.healPlayer(8);
  }

  // Chain Lightning / Celestial Smite arcs to nearby target; Cleave / Burn AoE splashes nearby wildlife/rival
  const isChain = ability === 'chain_lightning' || ability === 'celestial_smite';
  const isSplash = ability === 'cleave_aoe' || ability === 'burn_aoe';
  if (!isChain && !isSplash) return;

  const radius = isChain ? 6.2 : ability === 'burn_aoe' ? 2.5 : 3.2;
  const bonusDmg = Math.max(8, Math.round(baseDamage * (isChain ? 0.55 : 0.52)));

  let chained = 0;
  for (const w of store.wildlife) {
    if (w.dead || w.id === excludeWildlifeId) continue;
    const wp = runtimeState.wildlifePositions[w.id] ?? w.pos;
    const d = Math.hypot(wp[0] - hitPos[0], wp[1] - hitPos[1], wp[2] - hitPos[2]);
    if (d <= radius) {
      store.damageWildlife(w.id, bonusDmg, 'player');
      pushVfxEvent('impact', [wp[0], wp[1] + 0.8, wp[2]], 0, accentColor, 1.15);
      chained++;
      if (isChain && chained >= 2) break;
    }
  }

  if (!hitAIAlready && !store.aiDead && store.aiSpawnProtection <= 0 && !store.inSafeZone) {
    const [ax, ay, az] = runtimeState.aiPos;
    const dAI = Math.hypot(ax - hitPos[0], ay - hitPos[1], az - hitPos[2]);
    if (dAI <= radius) {
      store.damageAI(bonusDmg, store.equippedWeapon);
      pushVfxEvent('impact', [ax, ay + 1.1, az], 0, accentColor, 1.2);
    }
  }
}

export function performPlayerAttack(
  world: RAPIER.World,
  rapier: RapierContextRapier,
  playerBody: RapierRigidBody
): { attacked: boolean; kind: 'melee' | 'ranged' | null } {
  const store = useGameStore.getState();
  if (store.phase !== 'playing' || store.playerDead || store.activePuzzleId) {
    return { attacked: false, kind: null };
  }
  if (store.playerAttackCooldown > 0) {
    return { attacked: false, kind: null };
  }

  const upgradeLevel = store.weaponUpgrades[store.equippedWeapon] ?? 1;
  const weapon = getEffectiveWeaponDef(store.equippedWeapon, upgradeLevel);

  if (weapon.kind === 'ranged' && weapon.maxAmmo !== null) {
    if ((store.weaponAmmo ?? 0) <= 0) {
      store.pushNotification('Out of ammo! Visit Camp Safe Zone to refill.', 'warning');
      store.setPlayerAttackCooldown(0.45, false);
      return { attacked: false, kind: null };
    }
  }

  store.setPlayerAttackCooldown(weapon.attackCooldown, true);
  soundEngine.playWeaponAttack(weapon.id);

  const [px, py, pz] = runtimeState.playerPos;

  if (weapon.kind === 'ranged') {
    const dirX = -Math.sin(runtimeState.cameraYaw);
    const dirZ = -Math.cos(runtimeState.cameraYaw);
    const dirY = THREE_CLAMP(-Math.sin(runtimeState.cameraPitch) * 0.45 + 0.04, -0.35, 0.35);
    const len = Math.hypot(dirX, dirY, dirZ) || 1;
    const nx = dirX / len;
    const ny = dirY / len;
    const nz = dirZ / len;

    runtimeState.playerYaw = Math.atan2(nx, nz);

    const dmg =
      weapon.abilityType === 'pierce_crit'
        ? Math.round(weapon.damage * 1.2)
        : weapon.damage;

    spawnProjectileRuntime({
      owner: 'player',
      weaponId: weapon.id,
      pos: [px + nx * 0.85, py + 1.28, pz + nz * 0.85],
      vel: [nx * weapon.projectileSpeed, ny * weapon.projectileSpeed, nz * weapon.projectileSpeed],
      damage: dmg,
      rangeRemaining: weapon.range,
      color: weapon.accentColor,
      abilityType: weapon.abilityType,
    });
    return { attacked: true, kind: 'ranged' };
  }

  // Melee attack
  const fwdX = Math.sin(runtimeState.playerYaw);
  const fwdZ = Math.cos(runtimeState.playerYaw);
  const slashScale = Math.max(1.0, (weapon.range / 3.0) * 1.05);
  pushVfxEvent(
    'slash',
    [px, py + 1.05, pz],
    runtimeState.playerYaw,
    weapon.accentColor,
    slashScale
  );

  const strikeDamage =
    weapon.abilityType === 'pierce_crit'
      ? Math.round(weapon.damage * 1.22)
      : weapon.damage;

  let hitSomething = false;

  // 1. Check AI Rival
  if (!store.aiDead && store.aiSpawnProtection <= 0 && !store.inSafeZone) {
    const [ax, ay, az] = runtimeState.aiPos;
    const dx = ax - px;
    const dy = ay - py;
    const dz = az - pz;
    const dist = Math.hypot(dx, dy, dz);
    if (dist <= weapon.range + 0.55) {
      const dXZ = Math.hypot(dx, dz) || 1;
      const dot = (dx / dXZ) * fwdX + (dz / dXZ) * fwdZ;
      if (dist < 1.35 || dot > 0.12) {
        if (hasLineOfSight(world, rapier, runtimeState.playerPos, runtimeState.aiPos, playerBody)) {
          store.damageAI(strikeDamage, weapon.id);
          pushVfxEvent('impact', [ax, ay + 1.1, az], 0, weapon.accentColor, 1.15);
          soundEngine.playHit();
          runtimeState.shakeIntensity = Math.max(runtimeState.shakeIntensity, 0.18);
          triggerAbilityFollowUp(weapon.abilityType, strikeDamage, [ax, ay, az], weapon.accentColor, undefined, true);
          hitSomething = true;
        }
      }
    }
  }

  // 2. Check Guardian
  if (!store.guardianDefeated && !runtimeState.guardianDead) {
    const [gx, gy, gz] = runtimeState.guardianPos;
    const dx = gx - px;
    const dy = gy - py;
    const dz = gz - pz;
    const distXZ = Math.hypot(dx, dz);
    const dist = Math.hypot(dx, dy, dz);
    if (distXZ <= weapon.range + 1.55 && Math.abs(dy) <= 3.4) {
      const dXZ = distXZ || 1;
      const dot = (dx / dXZ) * fwdX + (dz / dXZ) * fwdZ;
      if (dist < 2.4 || dot > 0.05) {
        if (
          hasLineOfSight(
            world,
            rapier,
            runtimeState.playerPos,
            runtimeState.guardianPos,
            playerBody,
            runtimeState.guardianBodyHandle
          )
        ) {
          store.damageGuardian(strikeDamage, 'player');
          pushVfxEvent('impact', [gx, gy + 1.4, gz], 0, weapon.accentColor, 1.4);
          soundEngine.playHit();
          runtimeState.shakeIntensity = Math.max(runtimeState.shakeIntensity, 0.22);
          if (!hitSomething) {
            triggerAbilityFollowUp(weapon.abilityType, strikeDamage, [gx, gy, gz], weapon.accentColor);
            hitSomething = true;
          }
        }
      }
    }
  }

  // 3. Check Dangerous Wildlife
  for (const w of store.wildlife) {
    if (w.dead) continue;
    const wp = runtimeState.wildlifePositions[w.id] ?? w.pos;
    const dx = wp[0] - px;
    const dy = wp[1] - py;
    const dz = wp[2] - pz;
    const dist = Math.hypot(dx, dy, dz);
    if (dist <= weapon.range + 1.05) {
      const dXZ = Math.hypot(dx, dz) || 1;
      const dot = (dx / dXZ) * fwdX + (dz / dXZ) * fwdZ;
      if (dist < 1.8 || dot > 0.05) {
        if (hasLineOfSight(world, rapier, runtimeState.playerPos, wp, playerBody)) {
          store.damageWildlife(w.id, strikeDamage, 'player');
          pushVfxEvent('impact', [wp[0], wp[1] + 0.75, wp[2]], 0, weapon.accentColor, 1.05);
          soundEngine.playHit();
          runtimeState.shakeIntensity = Math.max(runtimeState.shakeIntensity, 0.18);
          if (!hitSomething) {
            triggerAbilityFollowUp(weapon.abilityType, strikeDamage, wp, weapon.accentColor, w.id);
            hitSomething = true;
          }
        }
      }
    }
  }

  return { attacked: true, kind: 'melee' };
}

export interface AIAttackOptions {
  forceRanged?: boolean;
  allowPracticeRetaliate?: boolean;
}

export function performAIAttack(
  world: RAPIER.World,
  rapier: RapierContextRapier,
  aiBody: RapierRigidBody,
  aiWeaponId: WeaponId,
  options?: AIAttackOptions
): { attacked: boolean; kind: 'melee' | 'ranged' | null } {
  const store = useGameStore.getState();
  if (
    store.phase !== 'playing' ||
    store.aiDead ||
    store.aiAttackCooldown > 0 ||
    store.aiSpawnProtection > 0
  ) {
    return { attacked: false, kind: null };
  }

  const weapon = getWeaponDef(aiWeaponId);
  const [ax, ay, az] = runtimeState.aiPos;
  const worldLevelMap: Record<string, number> = {
    jungle: 1,
    desert: 2,
    frozen: 3,
    volcanic: 4,
    ancient: 5,
  };
  const worldLevel = worldLevelMap[store.settings.selectedMap] || 1;
  const worldFactor = 1.0 + (worldLevel - 1) * 0.18;

  const difficulty = store.settings.aiDifficulty;
  const diffScale =
    (difficulty === 'hard' ? 1.25 : difficulty === 'easy' ? 0.75 : 1.0) * worldFactor;
  const aiCd =
    (weapon.attackCooldown *
      (difficulty === 'easy' ? 1.4 : difficulty === 'hard' ? 0.9 : 1.1)) / worldFactor;

  // First priority: fend off nearby dangerous wildlife threatening AI rival
  if (!options?.forceRanged) {
    for (const w of store.wildlife) {
      if (w.dead) continue;
      const wp = runtimeState.wildlifePositions[w.id] ?? w.pos;
      const dx = wp[0] - ax;
      const dy = wp[1] - ay;
      const dz = wp[2] - az;
      const distW = Math.hypot(dx, dy, dz);
      if (distW <= Math.min(weapon.range + 0.5, 4.5)) {
        store.setAIAttackCooldown(aiCd);
        soundEngine.playWeaponAttack(weapon.id);
        runtimeState.aiYaw = Math.atan2(dx, dz);
        pushVfxEvent('slash', [ax, ay + 1.05, az], runtimeState.aiYaw, '#ef4444', 1.0);
        store.damageWildlife(w.id, Math.max(8, Math.round(weapon.damage * diffScale)), 'ai');
        pushVfxEvent('impact', [wp[0], wp[1] + 0.75, wp[2]], 0, '#ef4444', 0.95);
        return { attacked: true, kind: 'melee' };
      }
    }

    // Also allow AI Rival to duel the Guardian Boss to unseal Guardian Heart Chest
    if (!store.guardianDefeated && !runtimeState.guardianDead && store.gameMode === 'match') {
      const [gx, gy, gz] = runtimeState.guardianPos;
      const gdx = gx - ax;
      const gdy = gy - ay;
      const gdz = gz - az;
      const distG = Math.hypot(gdx, gdy, gdz);
      if (distG <= weapon.range + 1.45) {
        store.setAIAttackCooldown(aiCd);
        soundEngine.playWeaponAttack(weapon.id);
        runtimeState.aiYaw = Math.atan2(gdx, gdz);
        pushVfxEvent('slash', [ax, ay + 1.05, az], runtimeState.aiYaw, '#ef4444', 1.15);
        store.damageGuardian(Math.max(10, Math.round(weapon.damage * diffScale)), 'ai');
        pushVfxEvent('impact', [gx, gy + 1.4, gz], 0, '#ef4444', 1.2);
        return { attacked: true, kind: 'melee' };
      }
    }
  }

  // Second priority: attack Player (match mode, or practice mode only when retaliating)
  const modeAllowsCombat =
    store.gameMode === 'match' ||
    (store.gameMode === 'practice' && Boolean(options?.allowPracticeRetaliate));
  if (
    !modeAllowsCombat ||
    store.playerDead ||
    store.playerSpawnProtection > 0 ||
    store.inSafeZone
  ) {
    return { attacked: false, kind: null };
  }

  const [px, py, pz] = runtimeState.playerPos;
  const dx = px - ax;
  const dy = py - ay;
  const dz = pz - az;
  const distXZ = Math.hypot(dx, dz);
  const dist = Math.hypot(dx, dy, dz);

  const useRanged = weapon.kind === 'ranged' || Boolean(options?.forceRanged);
  const maxRange = useRanged
    ? Math.max(weapon.range, 24)
    : weapon.range + 0.6;

  if (useRanged) {
    if (dist > maxRange) {
      return { attacked: false, kind: null };
    }
  } else if (distXZ > maxRange || Math.abs(dy) > 2.65) {
    return { attacked: false, kind: null };
  }

  if (!hasLineOfSight(world, rapier, runtimeState.aiPos, runtimeState.playerPos, aiBody)) {
    return { attacked: false, kind: null };
  }

  // Face player
  runtimeState.aiYaw = Math.atan2(dx, dz);

  if (useRanged) {
    const projSpeed =
      weapon.kind === 'ranged'
        ? weapon.projectileSpeed
        : difficulty === 'hard'
          ? 34
          : difficulty === 'normal'
            ? 29
            : 25;
    // Slight velocity lead prediction so dodging (R) feels rewarding
    const leadT = Math.min(0.42, dist / projSpeed) * (difficulty === 'hard' ? 0.68 : 0.38);
    const tx = px + runtimeState.playerVel[0] * leadT;
    const ty = py + 1.15;
    const tz = pz + runtimeState.playerVel[2] * leadT;
    const lx = tx - ax;
    const ly = ty - (ay + 1.25);
    const lz = tz - az;
    const len = Math.hypot(lx, ly, lz) || 1;
    const rangedDmg =
      weapon.kind === 'ranged'
        ? Math.max(7, Math.round(weapon.damage * diffScale))
        : Math.max(8, Math.round((difficulty === 'hard' ? 14 : difficulty === 'normal' ? 11 : 8)));

    store.setAIAttackCooldown(difficulty === 'hard' ? 0.95 : 1.2);
    soundEngine.playWeaponAttack(weapon.kind === 'ranged' ? weapon.id : 'bow');
    runtimeState.aiYaw = Math.atan2(lx, lz);

    spawnProjectileRuntime({
      owner: 'ai',
      weaponId: weapon.kind === 'ranged' ? weapon.id : 'bow',
      pos: [ax + (lx / len) * 0.9, ay + 1.28, az + (lz / len) * 0.9],
      vel: [(lx / len) * projSpeed, (ly / len) * projSpeed, (lz / len) * projSpeed],
      damage: rangedDmg,
      rangeRemaining: maxRange,
      color: '#ef4444',
    });
    return { attacked: true, kind: 'ranged' };
  }

  store.setAIAttackCooldown(aiCd);
  soundEngine.playWeaponAttack(weapon.id);
  pushVfxEvent(
    'slash',
    [ax, ay + 1.05, az],
    runtimeState.aiYaw,
    '#ef4444',
    weapon.id === 'battle_axe' ? 1.3 : 1.05
  );

  const finalDmg = Math.max(7, Math.round(weapon.damage * diffScale));
  store.damagePlayer(finalDmg, 'AI Rival', true);
  pushVfxEvent('impact', [px, py + 1.08, pz], 0, '#ef4444', 1.05);
  soundEngine.playHit();
  return { attacked: true, kind: 'melee' };
}

function THREE_CLAMP(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}
