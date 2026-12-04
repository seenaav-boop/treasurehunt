import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import {
  BRIDGE_DECK_Y,
  BRIDGE_PLANK_COUNT,
  BRIDGE_SPAN_HALF,
  getMapBundle,
} from '@/src/game/worlds/worldConfigs';
import { ProceduralTextureSet } from '@/src/utils/textures';
import { useGameStore } from '@/src/game/store/useGameStore';

interface SuspensionBridgeProps {
  textures: ProceduralTextureSet;
}

interface RopeSegmentCollider {
  x: number;
  y: number;
  z: number;
  len: number;
  rotZ: number;
  halfHeight: number;
}

export const SuspensionBridge: React.FC<SuspensionBridgeProps> = ({ textures }) => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const bundle = getMapBundle(selectedMap, layoutSeed);
  const bridgeCenterX = bundle.bridgeCenterX;
  const bridgeZ = bundle.bridgeZ;

  const {
    planks,
    leftCableGeo,
    rightCableGeo,
    leftHandrailGeo,
    rightHandrailGeo,
    hangers,
    ropeSegments,
  } = useMemo(() => {
    const plankList: { x: number; y: number; rotZ: number }[] = [];
    const sagAmount = 0.72;

    for (let i = 0; i < BRIDGE_PLANK_COUNT; i++) {
      const u = (i + 0.5) / BRIDGE_PLANK_COUNT;
      const t = u * 2 - 1;
      const x = bridgeCenterX + t * (BRIDGE_SPAN_HALF - 0.3);
      const y = BRIDGE_DECK_Y - sagAmount * (1 - t * t);
      const dydt = 2 * sagAmount * t;
      const rotZ = Math.atan2(dydt, BRIDGE_SPAN_HALF);
      plankList.push({ x, y, rotZ });
    }

    const buildCable = (zOffset: number, heightOffset: number, sag: number, radius: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const t = u * 2 - 1;
        const x = bridgeCenterX + t * BRIDGE_SPAN_HALF;
        const y = BRIDGE_DECK_Y + heightOffset - sag * (1 - t * t);
        pts.push(new THREE.Vector3(x, y, zOffset));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      return new THREE.TubeGeometry(curve, 32, radius, 6, false);
    };

    const zRail = 1.45;
    const leftCableGeo = buildCable(-zRail, 2.35, 1.35, 0.055);
    const rightCableGeo = buildCable(zRail, 2.35, 1.35, 0.055);
    const leftHandrailGeo = buildCable(-zRail, 1.05, 0.72, 0.045);
    const rightHandrailGeo = buildCable(zRail, 1.05, 0.72, 0.045);

    const segColliders: RopeSegmentCollider[] = [];
    const addCurveSegments = (zOffset: number, heightOffset: number, sag: number, halfHeight: number) => {
      const segs = 24;
      for (let i = 0; i < segs; i++) {
        const t0 = (i / segs) * 2 - 1;
        const t1 = ((i + 1) / segs) * 2 - 1;
        const x0 = bridgeCenterX + t0 * BRIDGE_SPAN_HALF;
        const y0 = BRIDGE_DECK_Y + heightOffset - sag * (1 - t0 * t0);
        const x1 = bridgeCenterX + t1 * BRIDGE_SPAN_HALF;
        const y1 = BRIDGE_DECK_Y + heightOffset - sag * (1 - t1 * t1);
        const dx = x1 - x0;
        const dy = y1 - y0;
        segColliders.push({
          x: (x0 + x1) * 0.5,
          y: (y0 + y1) * 0.5,
          z: zOffset,
          len: Math.hypot(dx, dy),
          rotZ: Math.atan2(dy, dx),
          halfHeight,
        });
      }
    };

    // Upper cables, handrails, and intermediate safety cable strip
    addCurveSegments(-zRail, 2.35, 1.35, 0.14);
    addCurveSegments(zRail, 2.35, 1.35, 0.14);
    addCurveSegments(-zRail, 1.05, 0.72, 0.18);
    addCurveSegments(zRail, 1.05, 0.72, 0.18);

    // Connecting vertical hanger ropes at every plank for tight physical containment
    const hangerList: { x: number; yTop: number; yBot: number; z: number }[] = [];
    for (let i = 1; i < BRIDGE_PLANK_COUNT - 1; i++) {
      const u = (i + 0.5) / BRIDGE_PLANK_COUNT;
      const t = u * 2 - 1;
      const x = bridgeCenterX + t * (BRIDGE_SPAN_HALF - 0.3);
      const yBot = BRIDGE_DECK_Y - sagAmount * (1 - t * t);
      const yTop = BRIDGE_DECK_Y + 2.35 - 1.35 * (1 - t * t);
      hangerList.push({ x, yTop, yBot, z: -zRail });
      hangerList.push({ x, yTop, yBot, z: zRail });
    }

    return {
      planks: plankList,
      leftCableGeo,
      rightCableGeo,
      leftHandrailGeo,
      rightHandrailGeo,
      hangers: hangerList,
      ropeSegments: segColliders,
    };
  }, [bridgeCenterX, bridgeZ, layoutSeed]);

  useEffect(() => {
    return () => {
      leftCableGeo.dispose();
      rightCableGeo.dispose();
      leftHandrailGeo.dispose();
      rightHandrailGeo.dispose();
    };
  }, [leftCableGeo, rightCableGeo, leftHandrailGeo, rightHandrailGeo]);

  const zRail = 1.45;
  const anchorPositions: [number, number][] = [
    [bridgeCenterX - BRIDGE_SPAN_HALF, -zRail],
    [bridgeCenterX - BRIDGE_SPAN_HALF, zRail],
    [bridgeCenterX + BRIDGE_SPAN_HALF, -zRail],
    [bridgeCenterX + BRIDGE_SPAN_HALF, zRail],
  ];

  return (
    <group name="suspension-bridge" position={[0, 0, bridgeZ]}>
      {planks.map((plank, idx) => (
        <RigidBody
          key={idx}
          type="fixed"
          position={[plank.x, plank.y, 0]}
          rotation={[0, 0, plank.rotZ]}
          colliders={false}
          friction={1.1}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.76, 0.14, 2.85]} />
            <meshStandardMaterial
              map={textures.woodPlankColor}
              color={idx % 2 === 0 ? '#9c724d' : '#855f3e'}
              roughness={0.86}
              metalness={0.04}
            />
          </mesh>
          <CuboidCollider args={[0.45, 0.08, 1.42]} />
        </RigidBody>
      ))}

      <RigidBody
        type="fixed"
        position={[bridgeCenterX - BRIDGE_SPAN_HALF - 0.85, BRIDGE_DECK_Y - 0.08, 0]}
        rotation={[0, 0, 0.06]}
        colliders={false}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.24, 3.0]} />
          <meshStandardMaterial map={textures.stoneRuinColor} roughness={0.88} />
        </mesh>
        <CuboidCollider args={[1.0, 0.14, 1.5]} />
      </RigidBody>

      <RigidBody
        type="fixed"
        position={[bridgeCenterX + BRIDGE_SPAN_HALF + 0.85, BRIDGE_DECK_Y - 0.08, 0]}
        rotation={[0, 0, -0.06]}
        colliders={false}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.24, 3.0]} />
          <meshStandardMaterial map={textures.stoneRuinColor} roughness={0.88} />
        </mesh>
        <CuboidCollider args={[1.0, 0.14, 1.5]} />
      </RigidBody>

      {anchorPositions.map(([ax, az], idx) => (
        <RigidBody key={idx} type="fixed" position={[ax, BRIDGE_DECK_Y, az]} colliders={false}>
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.85, 1.1, 0.85]} />
            <meshStandardMaterial map={textures.stoneRuinColor} roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.18, 0.23, 2.2, 10]} />
            <meshStandardMaterial map={textures.barkColor} color="#6b4b32" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.68, 0]} castShadow>
            <sphereGeometry args={[0.22, 10, 10]} />
            <meshStandardMaterial color="#b48a46" roughness={0.4} metalness={0.65} />
          </mesh>
          <CuboidCollider args={[0.42, 1.3, 0.42]} position={[0, 1.2, 0]} />
        </RigidBody>
      ))}

      {/* Physical Rapier Colliders for Side Suspension Cables, Handrails, and Vertical Hangers */}
      <RigidBody type="fixed" colliders={false} friction={0.2}>
        {ropeSegments.map((seg, idx) => (
          <CuboidCollider
            key={`rs-${idx}`}
            position={[seg.x, seg.y, seg.z]}
            rotation={[0, 0, seg.rotZ]}
            args={[seg.len * 0.5 + 0.05, seg.halfHeight, 0.095]}
          />
        ))}
        {hangers.map((h, idx) => {
          const len = Math.max(0.2, h.yTop - h.yBot);
          return (
            <CylinderCollider
              key={`hc-${idx}`}
              position={[h.x, (h.yTop + h.yBot) * 0.5, h.z]}
              args={[len * 0.5, 0.1]}
            />
          );
        })}
      </RigidBody>

      <mesh geometry={leftCableGeo} castShadow>
        <meshStandardMaterial color="#6e5638" roughness={0.8} metalness={0.1} />
      </mesh>
      <mesh geometry={rightCableGeo} castShadow>
        <meshStandardMaterial color="#6e5638" roughness={0.8} metalness={0.1} />
      </mesh>
      <mesh geometry={leftHandrailGeo} castShadow>
        <meshStandardMaterial color="#8c6c47" roughness={0.82} />
      </mesh>
      <mesh geometry={rightHandrailGeo} castShadow>
        <meshStandardMaterial color="#8c6c47" roughness={0.82} />
      </mesh>

      {hangers.map((h, idx) => {
        const len = Math.max(0.2, h.yTop - h.yBot);
        return (
          <mesh key={idx} position={[h.x, (h.yTop + h.yBot) * 0.5, h.z]} castShadow>
            <cylinderGeometry args={[0.024, 0.024, len, 6]} />
            <meshStandardMaterial color="#7e613e" roughness={0.85} />
          </mesh>
        );
      })}
    </group>
  );
};

