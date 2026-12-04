import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import { ProceduralTextureSet } from '@/src/utils/textures';
import { getRiverCenterX, getTerrainHeight, WATER_LEVEL } from '@/src/world/terrain/terrainMath';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { soundEngine } from '@/src/audio/soundEngine';

interface ObstaclesAndTrapsProps {
  textures: ProceduralTextureSet;
}

interface PressurePlateProps {
  position: [number, number, number];
  textures: ProceduralTextureSet;
  armTime?: number;
}

const PressurePlateTrap: React.FC<PressurePlateProps> = ({
  position,
  textures,
  armTime = 0.7,
}) => {
  const [trapPhase, setTrapPhase] = useState<'idle' | 'armed' | 'active'>('idle');
  const timerRef = useRef(0);
  const spikeRef = useRef<THREE.Group>(null);

  useFrame((_, rawDt) => {
    const phase = useGameStore.getState().phase;
    if (phase !== 'playing') return;
    const dt = Math.min(rawDt, 0.05);

    const [px, py, pz] = runtimeState.playerPos;
    const dist = Math.hypot(px - position[0], pz - position[2]);
    const onPlate = dist < 1.85 && Math.abs(py - position[1]) < 2.2;

    if (trapPhase === 'idle' && onPlate) {
      setTrapPhase('armed');
      timerRef.current = armTime;
      soundEngine.playDangerWarning();
    } else if (trapPhase === 'armed') {
      timerRef.current -= dt;
      if (timerRef.current <= 0) {
        setTrapPhase('active');
        timerRef.current = 1.3;
      }
    } else if (trapPhase === 'active') {
      timerRef.current -= dt;
      if (onPlate) {
        soundEngine.playHit();
        useGameStore.getState().damagePlayer(18, 'Ancient Spike Trap');
      }
      if (timerRef.current <= 0) {
        setTrapPhase('idle');
      }
    }

    if (spikeRef.current) {
      const targetY = trapPhase === 'active' ? 0.65 : trapPhase === 'armed' ? 0.08 : -0.45;
      spikeRef.current.position.y = THREE.MathUtils.damp(
        spikeRef.current.position.y,
        targetY,
        14,
        dt
      );
    }
  });

  const plateColor =
    trapPhase === 'active' ? '#ef4444' : trapPhase === 'armed' ? '#f59e0b' : '#78716c';

  return (
    <group position={position}>
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[2.8, 0.12, 2.8]} />
        <meshStandardMaterial
          map={textures.stoneRuinColor}
          color={plateColor}
          emissive={trapPhase === 'idle' ? '#000000' : plateColor}
          emissiveIntensity={trapPhase === 'idle' ? 0 : 0.7}
          roughness={0.8}
        />
      </mesh>
      <group ref={spikeRef} position={[0, -0.45, 0]}>
        {[
          [-0.7, -0.7],
          [0.7, -0.7],
          [-0.7, 0.7],
          [0.7, 0.7],
          [0, 0],
        ].map(([sx, sz], idx) => (
          <mesh key={idx} position={[sx, 0.45, sz]} castShadow>
            <coneGeometry args={[0.16, 0.9, 6]} />
            <meshStandardMaterial color="#d6d3d1" metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>
    </group>
  );
};



interface RollingLogProps {
  origin: [number, number, number];
  axis: 'x' | 'z';
  range: number;
  speed: number;
  textures: ProceduralTextureSet;
}

const MovingLogHazard: React.FC<RollingLogProps> = ({ origin, axis, range, speed, textures }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const bodyRef = useRef<RapierRigidBody>(null);
  const tRef = useRef(0);

  useFrame((_, rawDt) => {
    const store = useGameStore.getState();
    if (store.phase === 'paused') return;
    const dt = Math.min(rawDt, 0.05);
    tRef.current += dt * speed;
    const offset = Math.sin(tRef.current) * range;
    const wx = origin[0] + (axis === 'x' ? offset : 0);
    const wz = origin[2] + (axis === 'z' ? offset : 0);
    const wy = getTerrainHeight(wx, wz, store.settings.selectedMap, store.layoutSeed) + 0.55;

    if (meshRef.current) {
      meshRef.current.position.set(wx, wy, wz);
      meshRef.current.rotation[axis === 'x' ? 'z' : 'x'] = -tRef.current * 2.5;
    }
    if (bodyRef.current) {
      bodyRef.current.setNextKinematicTranslation({ x: wx, y: wy, z: wz });
    }
    if (store.phase === 'playing') {
      const [px, py, pz] = runtimeState.playerPos;
      if (Math.hypot(px - wx, py + 0.6 - wy, pz - wz) < 1.35) {
        soundEngine.playHit();
        store.damagePlayer(15, 'Rolling Timber');
      }
    }
  });

  return (
    <group>
      <mesh
        ref={meshRef}
        position={origin}
        rotation={[axis === 'x' ? Math.PI / 2 : 0, 0, axis === 'z' ? Math.PI / 2 : 0]}
        castShadow
      >
        <cylinderGeometry args={[0.52, 0.52, 3.6, 10]} />
        <meshStandardMaterial map={textures.barkColor} color="#7a4c2d" roughness={0.86} />
      </mesh>
      <RigidBody ref={bodyRef} type="kinematicPosition" colliders={false} position={origin}>
        <CylinderCollider
          args={[1.8, 0.54]}
          rotation={[axis === 'x' ? Math.PI / 2 : 0, 0, axis === 'z' ? Math.PI / 2 : 0]}
        />
      </RigidBody>
    </group>
  );
};

const EarthquakeRockZone: React.FC<{ textures: ProceduralTextureSet }> = ({ textures }) => {
  const activeEvent = useGameStore((s) => s.activeEvent);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const [zone, setZone] = useState<{ x: number; y: number; z: number; timer: number } | null>(null);
  const boulderRef = useRef<THREE.Mesh>(null);
  const cooldownRef = useRef(0.5);
  const isRockEvent = activeEvent === 'earthquake' || activeEvent === 'eruption';

  useFrame((_, rawDt) => {
    const store = useGameStore.getState();
    const activeRock = store.activeEvent === 'earthquake' || store.activeEvent === 'eruption';
    if (store.phase !== 'playing' || !activeRock) {
      if (zone) setZone(null);
      return;
    }
    const dt = Math.min(rawDt, 0.05);

    if (!zone) {
      cooldownRef.current -= dt;
      if (cooldownRef.current <= 0) {
        const [px, , pz] = runtimeState.playerPos;
        const rx = px + (Math.random() - 0.5) * 8;
        const rz = pz + (Math.random() - 0.5) * 8;
        const ry = getTerrainHeight(rx, rz, store.settings.selectedMap, store.layoutSeed);
        soundEngine.playDangerWarning();
        setZone({ x: rx, y: ry, z: rz, timer: 1.75 });
      }
      return;
    }

    const nextT = zone.timer - dt;
    if (boulderRef.current) {
      const dropProgress = THREE.MathUtils.clamp(1 - nextT / 1.75, 0, 1);
      const dropY = nextT > 0.35 ? 18 - dropProgress * 10 : Math.max(0.9, (nextT / 0.35) * 9);
      boulderRef.current.position.set(zone.x, zone.y + dropY, zone.z);
    }

    if (nextT <= 0) {
      const [px, , pz] = runtimeState.playerPos;
      if (Math.hypot(px - zone.x, pz - zone.z) < 2.6) {
        soundEngine.playHit();
        store.damagePlayer(
          22,
          store.activeEvent === 'eruption' ? 'Volcanic Magma Boulder' : 'Falling Quake Boulder'
        );
      }
      runtimeState.shakeIntensity = 0.35;
      cooldownRef.current = 2.6;
      setZone(null);
    } else {
      zone.timer = nextT;
    }
  });

  if (!isRockEvent || !zone) return null;

  const isEruption = activeEvent === 'eruption';

  return (
    <group>
      <mesh position={[zone.x, zone.y + 0.12, zone.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.0, 2.65, 24]} />
        <meshBasicMaterial color={isEruption ? '#fb923c' : '#ef4444'} transparent opacity={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={boulderRef} position={[zone.x, zone.y + 18, zone.z]} castShadow>
        <dodecahedronGeometry args={[1.1, 1]} />
        <meshStandardMaterial
          map={textures.rockColor}
          color={isEruption ? '#7c2d12' : '#ffffff'}
          emissive={isEruption ? '#ea580c' : '#000000'}
          emissiveIntensity={isEruption ? 1.2 : 0}
          roughness={0.9}
        />
      </mesh>
    </group>
  );
};

export const ObstaclesAndTraps: React.FC<ObstaclesAndTrapsProps> = ({ textures }) => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const mapDifficulty = useGameStore((s) => s.settings.mapDifficulty);

  const speedMult = mapDifficulty === 'hard' ? 1.32 : mapDifficulty === 'easy' ? 0.78 : 1.0;
  const armTime = mapDifficulty === 'hard' ? 0.48 : mapDifficulty === 'easy' ? 0.95 : 0.7;

  const { fallenLogs, rollingOrigin, plate1, plate2, plate3 } = useMemo(() => {
    const bundle = getMapBundle(selectedMap, layoutSeed);
    const keepOutOfRiver = (x: number, z: number): [number, number] => {
      const rx = getRiverCenterX(z, selectedMap, layoutSeed);
      const dx = x - rx;
      if (Math.abs(dx) < 16) {
        return [rx + (dx >= 0 ? 17 : -17), z];
      }
      return [x, z];
    };
    const mk = (x: number, z: number, yOff = 0): [number, number, number] => {
      const [cx, cz] = keepOutOfRiver(
        THREE.MathUtils.clamp(x, -92, 92),
        THREE.MathUtils.clamp(z, -86, 86)
      );
      const y = Math.max(WATER_LEVEL + 0.6, getTerrainHeight(cx, cz, selectedMap, layoutSeed)) + yOff;
      return [cx, y, cz];
    };

    return {
      fallenLogs: [
        { pos: mk(bundle.nwRuinsPos[0] + 12, bundle.nwRuinsPos[2] - 10, 0.42), rotY: 0.4, len: 6.2 },
        { pos: mk(bundle.grovePuzzlePos[0] - 10, bundle.grovePuzzlePos[2] + 9, 0.42), rotY: -0.65, len: 5.8 },
        { pos: mk(bundle.watchtowerPos[0] - 12, bundle.watchtowerPos[2] + 10, 0.42), rotY: 1.1, len: 6.5 },
      ],
      rollingOrigin: mk(bundle.archPos[0] - 10 * Math.sign(bundle.archPos[0] || 1), bundle.archPos[2] + 16),
      plate1: mk(bundle.nwRuinsPos[0] + 8, bundle.nwRuinsPos[2] + 10),
      plate2: mk(bundle.guardian.position[0] - 13 * Math.sign(bundle.guardian.position[0] || 1), bundle.guardian.position[2] + 11),
      plate3: mk(bundle.templePos[0] - 14 * Math.sign(bundle.templePos[0] || 1), bundle.templePos[2] + 12),
    };
  }, [selectedMap, layoutSeed]);

  return (
    <group name="obstacles-and-traps">
      {fallenLogs.map((log, idx) => (
        <RigidBody
          key={`flog-${selectedMap}-${layoutSeed}-${idx}`}
          type="fixed"
          position={log.pos}
          rotation={[0, log.rotY, Math.PI / 2]}
          colliders={false}
        >
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.48, 0.56, log.len, 10]} />
            <meshStandardMaterial map={textures.barkColor} roughness={0.9} />
          </mesh>
          <CylinderCollider args={[log.len * 0.5, 0.52]} />
        </RigidBody>
      ))}

      <MovingLogHazard
        key={`roll-${selectedMap}-${layoutSeed}`}
        origin={rollingOrigin}
        axis="z"
        range={5.5}
        speed={1.4 * speedMult}
        textures={textures}
      />

      <PressurePlateTrap
        key={`plate1-${selectedMap}-${layoutSeed}`}
        position={plate1}
        textures={textures}
        armTime={armTime}
      />
      <PressurePlateTrap
        key={`plate2-${selectedMap}-${layoutSeed}`}
        position={plate2}
        textures={textures}
        armTime={armTime}
      />
      {mapDifficulty === 'hard' && (
        <PressurePlateTrap
          key={`plate3-${selectedMap}-${layoutSeed}`}
          position={plate3}
          textures={textures}
          armTime={armTime}
        />
      )}

      <EarthquakeRockZone textures={textures} />
    </group>
  );
};
