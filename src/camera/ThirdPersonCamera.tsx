import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { getTerrainHeight } from '@/src/world/terrain/terrainMath';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';

/**
 * Smooth third-person orbit camera with obstacle raycasting, crouch height lowering,
 * terrain-aware clamping, decaying shake, and cinematic menu/character_intro/intro tracks.
 */
export const ThirdPersonCamera: React.FC = () => {
  const { camera } = useThree();
  const { rapier, world } = useRapier();

  const smoothTarget = useRef(new THREE.Vector3(...runtimeState.playerPos));
  const smoothPos = useRef(new THREE.Vector3(-50, 14, 52));
  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const rayDir = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const { phase, settings } = useGameStore.getState();
    const mapId = settings.selectedMap;
    const bundle = getMapBundle(mapId);
    const t = state.clock.elapsedTime;

    // 1. Main Menu Cinematic Aerial Pan
    if (phase === 'menu') {
      const orbitAngle = t * 0.09;
      const radius = 58;
      const cx = bundle.bridgeCenterX + Math.cos(orbitAngle) * radius;
      const cz = -12 + Math.sin(orbitAngle) * radius;
      const cy = Math.max(getTerrainHeight(cx, cz, mapId) + 14, 22 + Math.sin(t * 0.25) * 4);
      camera.position.set(cx, cy, cz);
      camera.lookAt(bundle.templePos[0] * 0.35, 6.0, -14);
      return;
    }

    // 2. Heroic Explorer Character Presentation Pan
    if (phase === 'character_intro') {
      const [px, py, pz] = runtimeState.playerPos;
      const orbit = Math.sin(t * 0.85) * 0.68;
      desiredPos.set(px + Math.sin(orbit) * 3.0, py + 1.48, pz + Math.cos(orbit) * 3.0);
      lookTarget.set(px, py + 1.12, pz);
      smoothPos.current.lerp(desiredPos, 1 - Math.exp(-6 * dt));
      smoothTarget.current.lerp(lookTarget, 1 - Math.exp(-8 * dt));
      camera.position.copy(smoothPos.current);
      camera.lookAt(smoothTarget.current);
      return;
    }

    // 3. Match Intro Vista Framing
    if (phase === 'intro') {
      const [px, py, pz] = runtimeState.playerPos;
      desiredPos.set(px + 9.2 + Math.sin(t * 0.8) * 1.6, py + 5.0, pz + 11.2);
      lookTarget.set(px, py + 1.1, pz);
      smoothPos.current.lerp(desiredPos, 1 - Math.exp(-5 * dt));
      smoothTarget.current.lerp(lookTarget, 1 - Math.exp(-7 * dt));
      camera.position.copy(smoothPos.current);
      camera.lookAt(smoothTarget.current);
      return;
    }

    // 4. Countdown / Playing / Paused / Ended 3rd-Person Orbit Follow
    const [px, py, pz] = runtimeState.playerPos;
    const heightOffset = runtimeState.playerCrouching || runtimeState.playerSliding ? 0.95 : 1.48;
    lookTarget.set(px, py + heightOffset, pz);
    smoothTarget.current.lerp(lookTarget, 1 - Math.exp(-16 * dt));

    const yaw = runtimeState.cameraYaw;
    const pitch = runtimeState.cameraPitch;
    const dist = phase === 'ended' ? 5.2 : runtimeState.cameraDistance;

    const horizDist = dist * Math.cos(pitch);
    const vertDist = dist * Math.sin(pitch);

    const effectiveYaw = phase === 'ended' ? t * 0.45 : yaw;
    desiredPos.set(
      smoothTarget.current.x + Math.sin(effectiveYaw) * horizDist,
      smoothTarget.current.y + vertDist,
      smoothTarget.current.z + Math.cos(effectiveYaw) * horizDist
    );

    rayDir.subVectors(desiredPos, smoothTarget.current);
    const fullDist = rayDir.length();
    if (fullDist > 0.2) {
      rayDir.divideScalar(fullDist);
      const camRay = new rapier.Ray(
        {
          x: smoothTarget.current.x,
          y: smoothTarget.current.y,
          z: smoothTarget.current.z,
        },
        { x: rayDir.x, y: rayDir.y, z: rayDir.z }
      );
      const hit = world.castRay(camRay, fullDist, true);
      if (hit && hit.timeOfImpact > 0.8 && hit.timeOfImpact < fullDist - 0.35) {
        const clampedDist = Math.max(1.5, hit.timeOfImpact - 0.45);
        desiredPos.copy(smoothTarget.current).addScaledVector(rayDir, clampedDist);
      }
    }

    const terrainFloor = getTerrainHeight(desiredPos.x, desiredPos.z, mapId) + 0.72;
    if (desiredPos.y < terrainFloor) {
      desiredPos.y = terrainFloor;
    }

    smoothPos.current.lerp(desiredPos, 1 - Math.exp(-14 * dt));

    if (runtimeState.shakeIntensity > 0.005) {
      const s = runtimeState.shakeIntensity;
      camera.position.set(
        smoothPos.current.x + (Math.random() - 0.5) * s,
        smoothPos.current.y + (Math.random() - 0.5) * s,
        smoothPos.current.z + (Math.random() - 0.5) * s
      );
      runtimeState.shakeIntensity = THREE.MathUtils.damp(runtimeState.shakeIntensity, 0, 10, dt);
    } else {
      camera.position.copy(smoothPos.current);
    }

    camera.lookAt(smoothTarget.current);

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = runtimeState.playerDiving
        ? 51
        : runtimeState.dashActiveTimer > 0 || runtimeState.playerZipping
          ? 62
          : runtimeState.playerAnim === 'run'
            ? 58.5
            : 56;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 10, dt);
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
};
