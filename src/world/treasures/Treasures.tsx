import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { TreasureRarity, TreasureRuntime } from '@/src/types/game';
import { pushFlyingReward, runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { soundEngine } from '@/src/audio/soundEngine';
import { consumeInteractBuffer, formatKeyCode, hasInteractBuffer } from '@/src/game/input/useInput';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { isSoftwareGl } from '@/src/utils/glDetect';

const RARITY_COLOR: Record<TreasureRarity, string> = {
  common: '#34d399',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#fbbf24',
  mythic: '#fb7185',
};

const RARITY_COIN_ESTIMATE: Record<TreasureRarity, number> = {
  common: 10,
  rare: 20,
  epic: 35,
  legendary: 60,
  mythic: 100,
};

const PROJ_VEC = new THREE.Vector3();

interface CollectionBurst {
  id: string;
  position: [number, number, number];
  color: string;
  age: number;
  particles: { vx: number; vy: number; vz: number }[];
}

const TreasureModel: React.FC<{ shape: TreasureRuntime['shape']; color: string }> = ({
  shape,
  color,
}) => {
  switch (shape) {
    case 'crown':
      return (
        <group>
          <mesh castShadow>
            <cylinderGeometry args={[0.42, 0.36, 0.3, 12, 1, true]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.92} roughness={0.18} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.37, 0.24, Math.sin(a) * 0.37]}>
                <coneGeometry args={[0.09, 0.28, 4]} />
                <meshStandardMaterial color="#fcd34d" metalness={0.95} roughness={0.15} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.08, 0]}>
            <octahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} roughness={0.1} />
          </mesh>
        </group>
      );
    case 'idol':
      return (
        <group>
          <mesh position={[0, -0.15, 0]} castShadow>
            <boxGeometry args={[0.46, 0.5, 0.36]} />
            <meshStandardMaterial color="#10b981" metalness={0.4} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.25, 0]} castShadow>
            <boxGeometry args={[0.38, 0.34, 0.34]} />
            <meshStandardMaterial color="#34d399" metalness={0.5} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.28, 0.22, 0.14, 6]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      );
    case 'diamond':
      return (
        <group>
          <mesh castShadow>
            <octahedronGeometry args={[0.42, 0]} />
            <meshPhysicalMaterial
              color="#7dd3fc"
              emissive="#0ea5e9"
              emissiveIntensity={0.55}
              roughness={0.05}
              metalness={0.15}
              clearcoat={1}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.55, 0.04, 8, 24]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      );
    case 'ruby':
      return (
        <group>
          <mesh castShadow>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshPhysicalMaterial
              color="#f43f5e"
              emissive="#e11d48"
              emissiveIntensity={0.75}
              roughness={0.08}
              metalness={0.2}
              clearcoat={1}
            />
          </mesh>
          <mesh position={[0, -0.42, 0]}>
            <cylinderGeometry args={[0.32, 0.42, 0.18, 8]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      );
    case 'skull':
      return (
        <group>
          <mesh position={[0, 0.08, 0]} castShadow>
            <sphereGeometry args={[0.34, 14, 14]} />
            <meshPhysicalMaterial
              color="#ddd6fe"
              emissive="#8b5cf6"
              emissiveIntensity={0.5}
              roughness={0.12}
              clearcoat={1}
            />
          </mesh>
          <mesh position={[0, -0.2, 0.12]} castShadow>
            <boxGeometry args={[0.28, 0.22, 0.24]} />
            <meshStandardMaterial color="#c4b5fd" roughness={0.18} />
          </mesh>
          <mesh position={[-0.12, 0.1, 0.3]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial color="#1e1b4b" />
          </mesh>
          <mesh position={[0.12, 0.1, 0.3]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial color="#1e1b4b" />
          </mesh>
        </group>
      );
    case 'compass':
      return (
        <group rotation={[0.4, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.42, 0.14, 20]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0, 0.09]}>
            <octahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.8} />
          </mesh>
        </group>
      );
    case 'medallion':
      return (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.36, 0.08, 10, 24]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.15} />
          </mesh>
          <mesh>
            <octahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.75} />
          </mesh>
        </group>
      );
    case 'relic':
    default:
      return (
        <group>
          <mesh castShadow>
            <cylinderGeometry args={[0.12, 0.16, 0.72, 8]} />
            <meshStandardMaterial color="#eab308" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.4, 0]}>
            <octahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={0.8} />
          </mesh>
        </group>
      );
  }
};

const ChestWrapper: React.FC<{ item: TreasureRuntime; rarityColor: string }> = ({
  item,
  rarityColor,
}) => {
  const lidRef = useRef<THREE.Group>(null);
  const relicPopRef = useRef<THREE.Group>(null);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (lidRef.current) {
      const targetLidRot = item.unlocked ? -0.96 : 0;
      lidRef.current.rotation.x = THREE.MathUtils.damp(lidRef.current.rotation.x, targetLidRot, 8, dt);
    }
    if (relicPopRef.current) {
      const targetY = item.unlocked ? 0.38 : 0.44;
      relicPopRef.current.position.y = THREE.MathUtils.damp(relicPopRef.current.position.y, targetY, 8, dt);
    }
  });

  return (
    <group>
      <mesh position={[0, -0.38, 0]} castShadow>
        <boxGeometry args={[0.92, 0.46, 0.62]} />
        <meshStandardMaterial color="#5b341b" roughness={0.68} />
      </mesh>
      <mesh position={[0, -0.38, 0.32]}>
        <boxGeometry args={[0.18, 0.22, 0.06]} />
        <meshStandardMaterial
          color={item.unlocked ? '#fbbf24' : '#ef4444'}
          emissive={item.unlocked ? '#d97706' : '#dc2626'}
          emissiveIntensity={0.45}
          metalness={0.85}
          roughness={0.2}
        />
      </mesh>
      {[-0.32, 0.32].map((bx, i) => (
        <mesh key={i} position={[bx, -0.38, 0]}>
          <boxGeometry args={[0.08, 0.48, 0.65]} />
          <meshStandardMaterial color="#d99b38" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
      <group ref={lidRef} position={[0, -0.15, -0.31]}>
        <mesh position={[0, 0.12, 0.31]} castShadow>
          <boxGeometry args={[0.94, 0.24, 0.64]} />
          <meshStandardMaterial color="#6e3e1f" roughness={0.66} />
        </mesh>
      </group>
      <group ref={relicPopRef} position={[0, 0.38, 0]}>
        {item.unlocked ? (
          <TreasureModel shape={item.shape} color={rarityColor} />
        ) : (
          <mesh>
            <torusGeometry args={[0.38, 0.06, 8, 16]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#dc2626"
              emissiveIntensity={1.1}
              roughness={0.25}
            />
          </mesh>
        )}
      </group>
    </group>
  );
};

const SingleTreasure: React.FC<{ item: TreasureRuntime; detectorActive: boolean }> = ({
  item,
  detectorActive,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const goldenHaloRef = useRef<THREE.Mesh>(null);
  const crystalOrbitRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.Group>(null);

  const rarityColor = RARITY_COLOR[item.rarity] || item.accentColor;
  const particleCount =
    item.rarity === 'mythic'
      ? 12
      : item.rarity === 'legendary'
        ? 9
        : item.rarity === 'epic'
          ? 7
          : item.rarity === 'rare'
            ? 5
            : 3;
  const showBeam =
    detectorActive ||
    item.rarity === 'rare' ||
    item.rarity === 'epic' ||
    item.rarity === 'legendary' ||
    item.rarity === 'mythic';
  const beamHeight =
    detectorActive
      ? 36
      : item.rarity === 'mythic'
        ? 22
        : item.rarity === 'legendary'
          ? 16
          : item.rarity === 'epic'
            ? 10
            : 5.5;
  const beamOpacity =
    detectorActive
      ? 0.34
      : item.rarity === 'mythic'
        ? 0.26
        : item.rarity === 'legendary'
          ? 0.21
          : item.rarity === 'epic'
            ? 0.14
            : 0.08;

  useFrame((state) => {
    if (!item.spawned || item.collectedBy !== null) return;
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.rotation.y = t * (item.isChest ? 0.52 : 1.35);
      groupRef.current.position.y =
        item.position[1] + (item.isChest ? 0.06 : Math.sin(t * 2.4 + item.position[0]) * 0.22);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = -t * 1.8;
    }
    if (goldenHaloRef.current) {
      const pulse = 1 + Math.sin(t * 3.1 + item.position[2]) * 0.08;
      goldenHaloRef.current.scale.setScalar(pulse);
    }
    if (crystalOrbitRef.current) {
      crystalOrbitRef.current.rotation.y = t * 1.45;
      crystalOrbitRef.current.rotation.x = Math.sin(t * 1.1) * 0.14;
    }
    if (particlesRef.current) {
      const kids = particlesRef.current.children;
      for (let i = 0; i < kids.length; i++) {
        const m = kids[i] as THREE.Mesh;
        const speed = 0.75 + (i % 3) * 0.25;
        const life = (t * speed + i / kids.length) % 1;
        const ang = (i / kids.length) * Math.PI * 2 + t * 1.25;
        const rad = 0.62 + Math.sin(life * Math.PI) * 0.45;
        m.position.set(Math.cos(ang) * rad, -0.45 + life * 1.95, Math.sin(ang) * rad);
        m.scale.setScalar(Math.max(0.03, Math.sin(life * Math.PI) * 1.15));
      }
    }
  });

  if (!item.spawned || item.collectedBy !== null) return null;

  return (
    <group>
      <group ref={groupRef} position={item.position}>
        {item.isChest ? (
          <ChestWrapper item={item} rarityColor={rarityColor} />
        ) : (
          <TreasureModel shape={item.shape} color={rarityColor} />
        )}

        <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.35, 0]}>
          <ringGeometry
            args={[
              0.68,
              item.rarity === 'mythic' ? 1.2 : item.rarity === 'legendary' ? 1.08 : 0.88,
              24,
            ]}
          />
          <meshBasicMaterial
            color={item.unlocked ? rarityColor : '#ef4444'}
            transparent
            opacity={0.82}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Orbiting Rarity Crystals */}
        {(item.rarity === 'rare' ||
          item.rarity === 'epic' ||
          item.rarity === 'legendary' ||
          item.rarity === 'mythic') && (
          <group ref={crystalOrbitRef}>
            {Array.from({
              length: item.rarity === 'mythic' ? 5 : item.rarity === 'legendary' ? 4 : 3,
            }).map((_, idx, arr) => {
              const ang = (idx / arr.length) * Math.PI * 2;
              return (
                <mesh
                  key={idx}
                  position={[Math.cos(ang) * 0.96, 0.22 + (idx % 2) * 0.24, Math.sin(ang) * 0.96]}
                >
                  <octahedronGeometry args={[item.rarity === 'mythic' ? 0.12 : 0.095, 0]} />
                  <meshBasicMaterial color={idx % 2 === 0 ? rarityColor : '#fde047'} />
                </mesh>
              );
            })}
          </group>
        )}
      </group>

      {/* Floating Magical Rising Particles */}
      <group ref={particlesRef} position={item.position}>
        {Array.from({ length: particleCount }).map((_, idx) => (
          <mesh key={`tp-${idx}`}>
            <octahedronGeometry args={[0.065, 0]} />
            <meshBasicMaterial
              color={idx % 2 === 0 ? '#fde047' : rarityColor}
              transparent
              opacity={0.88}
            />
          </mesh>
        ))}
      </group>

      {/* Golden Ground Glow + Rarity Aura */}
      <mesh
        ref={goldenHaloRef}
        position={[item.position[0], item.position[1] - 0.85, item.position[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[item.rarity === 'mythic' ? 2.1 : 1.65, 24]} />
        <meshBasicMaterial
          color={item.unlocked ? rarityColor : '#ef4444'}
          transparent
          opacity={item.rarity === 'mythic' || item.rarity === 'legendary' ? 0.34 : 0.24}
          depthWrite={false}
        />
      </mesh>
      <mesh
        position={[item.position[0], item.position[1] - 0.83, item.position[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.92, 1.38, 28]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.38} depthWrite={false} />
      </mesh>

      {/* Subtle Rarity / Detector Sky Beam */}
      {showBeam && (
        <mesh position={[item.position[0], item.position[1] + beamHeight * 0.5, item.position[2]]}>
          <cylinderGeometry args={[0.14, detectorActive ? 0.65 : 0.45, beamHeight, 12, 1, true]} />
          <meshBasicMaterial
            color={detectorActive ? '#facc15' : rarityColor}
            transparent
            opacity={beamOpacity}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
};

/**
 * Renders exploding golden & rarity light pillars + rising crystals when treasures are claimed.
 */
const CollectionBurstFX: React.FC = () => {
  const treasures = useGameStore((s) => s.treasures);
  const matchId = useGameStore((s) => s.matchId);
  const prevCollectedRef = useRef<Set<string>>(new Set());
  const burstsRef = useRef<CollectionBurst[]>([]);
  const fxGroupRef = useRef<THREE.Group>(null);
  const meshPoolsRef = useRef<Map<string, THREE.Group>>(new Map());

  useEffect(() => {
    prevCollectedRef.current = new Set();
    burstsRef.current = [];
  }, [matchId]);

  useEffect(() => {
    for (const t of treasures) {
      if (t.collectedBy !== null && !prevCollectedRef.current.has(t.id)) {
        prevCollectedRef.current.add(t.id);
        const particles = Array.from({ length: 18 }).map((_, i) => {
          const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 2.2 + Math.random() * 3.4;
          return {
            vx: Math.cos(ang) * spd,
            vy: 3.5 + Math.random() * 4.5,
            vz: Math.sin(ang) * spd,
          };
        });
        burstsRef.current.push({
          id: `${t.id}-${performance.now()}`,
          position: [...t.position],
          color: RARITY_COLOR[t.rarity] || '#fbbf24',
          age: 0,
          particles,
        });
      }
    }
  }, [treasures]);

  useEffect(() => {
    return () => {
      meshPoolsRef.current.forEach((grp) => {
        grp.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
            ((obj as THREE.Mesh).material as THREE.Material).dispose();
          }
        });
      });
      meshPoolsRef.current.clear();
    };
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const parent = fxGroupRef.current;
    if (!parent) return;

    const aliveIds = new Set<string>();
    const nextBursts: CollectionBurst[] = [];

    for (const b of burstsRef.current) {
      b.age += dt;
      if (b.age >= 1.35) continue;
      nextBursts.push(b);
      aliveIds.add(b.id);

      let grp = meshPoolsRef.current.get(b.id);
      if (!grp) {
        grp = new THREE.Group();
        grp.position.set(b.position[0], b.position[1], b.position[2]);

        // Ascending Light Beam
        const beamGeo = new THREE.CylinderGeometry(0.16, 0.72, 16, 12, 1, true);
        const beamMat = new THREE.MeshBasicMaterial({
          color: b.color,
          transparent: true,
          opacity: 0.7,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.y = 7.5;
        grp.add(beam);

        // Shockwave Ring
        const ringGeo = new THREE.RingGeometry(0.4, 0.68, 24);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#fde047',
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = -0.3;
        grp.add(ring);

        // Sparkle Crystals
        for (let i = 0; i < b.particles.length; i++) {
          const pGeo = new THREE.OctahedronGeometry(0.14, 0);
          const pMat = new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? '#fde047' : b.color,
            transparent: true,
            opacity: 0.95,
          });
          const pMesh = new THREE.Mesh(pGeo, pMat);
          grp.add(pMesh);
        }

        parent.add(grp);
        meshPoolsRef.current.set(b.id, grp);
      }

      const progress = b.age / 1.35;
      const beam = grp.children[0] as THREE.Mesh;
      const ring = grp.children[1] as THREE.Mesh;
      (beam.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.72 * (1 - progress));
      beam.scale.set(1 + progress * 0.9, 1 + progress * 0.6, 1 + progress * 0.9);

      ring.scale.setScalar(1 + progress * 5.2);
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - progress));

      for (let i = 0; i < b.particles.length; i++) {
        const pMesh = grp.children[i + 2] as THREE.Mesh;
        const p = b.particles[i];
        pMesh.position.set(
          p.vx * b.age,
          p.vy * b.age - 3.6 * b.age * b.age,
          p.vz * b.age
        );
        pMesh.rotation.y += dt * 7;
        pMesh.scale.setScalar(Math.max(0.05, 1 - progress));
        (pMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - progress);
      }
    }

    burstsRef.current = nextBursts;

    for (const [id, grp] of meshPoolsRef.current.entries()) {
      if (!aliveIds.has(id)) {
        parent.remove(grp);
        grp.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
            ((obj as THREE.Mesh).material as THREE.Material).dispose();
          }
        });
        meshPoolsRef.current.delete(id);
      }
    }
  });

  return <group ref={fxGroupRef} name="collection-burst-fx" />;
};

const CampSafeZoneStand: React.FC = () => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const bundle = useMemo(() => getMapBundle(selectedMap, layoutSeed), [selectedMap, layoutSeed]);
  const [sx, sy, sz] = bundle.config.safeZoneCenter;
  const r = bundle.config.safeZoneRadius;
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * 0.35;
    }
  });

  return (
    <group position={[sx, sy, sz]}>
      {/* Sanctuary Perimeter Ring */}
      <mesh ref={ringRef} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r - 0.32, r, 48]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.52} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r, 36]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.07} depthWrite={false} />
      </mesh>

      {/* Weapon Shop Armory Crate & Lantern Stand */}
      <group position={[-4.2, 0, -2.5]} rotation={[0, 0.55, 0]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <boxGeometry args={[1.45, 0.9, 0.95]} />
          <meshStandardMaterial color="#6b4226" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.96, 0]} castShadow>
          <boxGeometry args={[1.55, 0.14, 1.05]} />
          <meshStandardMaterial color="#d99b38" metalness={0.75} roughness={0.3} />
        </mesh>
        {/* Lantern Post */}
        <mesh position={[0.92, 1.35, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.07, 2.7, 8]} />
          <meshStandardMaterial color="#452814" roughness={0.8} />
        </mesh>
        <mesh position={[0.92, 2.55, 0]}>
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.8} />
        </mesh>
      </group>
    </group>
  );
};

export const Treasures: React.FC = () => {
  const { camera, size } = useThree();
  const treasures = useGameStore((s) => s.treasures);
  const activePowerUp = useGameStore((s) => s.activePowerUp);
  const detectorActive = activePowerUp?.type === 'detector';
  const sharedLightRef = useRef<THREE.PointLight>(null);

  const nearestId = useMemo(() => {
    if (!detectorActive) return null;
    let bestId: string | null = null;
    let bestDist = Infinity;
    const [px, , pz] = runtimeState.playerPos;
    for (const t of treasures) {
      if (!t.spawned || t.collectedBy !== null) continue;
      const d = Math.hypot(t.position[0] - px, t.position[2] - pz);
      if (d < bestDist) {
        bestDist = d;
        bestId = t.id;
      }
    }
    return bestId;
  }, [detectorActive, treasures]);

  useFrame(() => {
    const store = useGameStore.getState();
    if (store.phase !== 'playing' || store.playerDead) return;

    const [px, py, pz] = runtimeState.playerPos;
    const interactKey = formatKeyCode(store.settings.keyBindings.interact);
    const interactBuffered = hasInteractBuffer();

    const triggerRewardProjection = (t: TreasureRuntime) => {
      PROJ_VEC.set(t.position[0], t.position[1] + 0.5, t.position[2]).project(camera);
      const sx = THREE.MathUtils.clamp((PROJ_VEC.x * 0.5 + 0.5) * size.width, 60, size.width - 60);
      const sy = THREE.MathUtils.clamp((-PROJ_VEC.y * 0.5 + 0.5) * size.height, 80, size.height - 80);
      pushFlyingReward(
        sx,
        sy,
        RARITY_COIN_ESTIMATE[t.rarity] ?? 15,
        t.value,
        RARITY_COLOR[t.rarity] || '#fbbf24'
      );
    };

    let unlockedPrompt: string | null = null;
    let lockedPrompt: string | null = null;
    let nearbyId: string | null = null;
    let bestUnlockedDist = Infinity;
    let bestLockedDist = Infinity;
    let closestLightDist = 18;
    let closestLightTarget: TreasureRuntime | null = null;

    for (const t of store.treasures) {
      if (!t.spawned || t.collectedBy !== null) continue;
      const dx = t.position[0] - px;
      const dy = t.position[1] - (py + 0.8);
      const dz = t.position[2] - pz;
      const horizDist = Math.hypot(dx, dz);
      const absDy = Math.abs(dy);
      const dist3d = Math.hypot(dx, dy, dz);
      if (dist3d < closestLightDist) {
        closestLightDist = dist3d;
        closestLightTarget = t;
      }

      if (!t.unlocked) {
        if (horizDist < 4.5 && absDy < 3.8 && horizDist < bestLockedDist) {
          bestLockedDist = horizDist;
          lockedPrompt = t.lockedByGuardian
            ? `Guarded ${t.name} — Defeat the Ancient Sentinel Guardian!`
            : `Sealed ${t.name} — Solve nearby Ancient Puzzle [${interactKey}]!`;
          if (!nearbyId) nearbyId = t.id;
        }
        continue;
      }

      if (horizDist < 2.4 && absDy < 2.8) {
        const claimed = store.claimTreasure(t.id, 'player');
        if (claimed) {
          runtimeState.playerAnim = t.isChest ? 'openChest' : 'collect';
          if (t.isChest) soundEngine.playChestOpen();
          soundEngine.playTreasureCollect(true, t.rarity);
          runtimeState.shakeIntensity =
            t.rarity === 'mythic' || t.rarity === 'legendary' ? 0.35 : 0.22;
          triggerRewardProjection(t);
        }
        nearbyId = t.id;
        unlockedPrompt = null;
        break;
      } else if (horizDist < 4.5 && absDy < 3.8) {
        if (interactBuffered) {
          const claimed = store.claimTreasure(t.id, 'player');
          if (claimed) {
            consumeInteractBuffer();
            runtimeState.playerAnim = t.isChest ? 'openChest' : 'collect';
            if (t.isChest) soundEngine.playChestOpen();
            soundEngine.playTreasureCollect(true, t.rarity);
            runtimeState.shakeIntensity =
              t.rarity === 'mythic' || t.rarity === 'legendary' ? 0.35 : 0.22;
            triggerRewardProjection(t);
            nearbyId = t.id;
            unlockedPrompt = null;
            break;
          }
        }
        if (horizDist < bestUnlockedDist) {
          bestUnlockedDist = horizDist;
          unlockedPrompt = `Press [${interactKey}] or step closer to claim ${t.name} (${t.rarity.toUpperCase()} +${t.value})`;
          nearbyId = t.id;
        }
      }
    }

    runtimeState.nearbyTreasureId = nearbyId;
    const activePrompt = store.nearbyPrompt;
    const isActionPromptActive =
      Boolean(activePrompt) &&
      (activePrompt!.includes('to Ride') ||
        activePrompt!.includes('Ancient Puzzle'));
    const isTreasurePromptActive =
      Boolean(activePrompt) &&
      (activePrompt!.includes('claim') ||
        activePrompt!.includes('Sealed') ||
        activePrompt!.includes('Guarded'));

    if (unlockedPrompt) {
      store.setNearbyPrompt(unlockedPrompt);
    } else if (lockedPrompt && !isActionPromptActive) {
      store.setNearbyPrompt(lockedPrompt);
    } else if (!unlockedPrompt && !lockedPrompt && isTreasurePromptActive) {
      store.setNearbyPrompt(null);
    }
    if (sharedLightRef.current && !isSoftwareGl) {
      if (closestLightTarget) {
        const baseInt =
          closestLightTarget.rarity === 'mythic'
            ? 7.5
            : closestLightTarget.rarity === 'legendary'
              ? 5.5
              : closestLightTarget.rarity === 'epic'
                ? 4.0
                : 2.5;
        sharedLightRef.current.position.set(
          closestLightTarget.position[0],
          closestLightTarget.position[1] + 1.0,
          closestLightTarget.position[2]
        );
        sharedLightRef.current.color.set(
          closestLightTarget.unlocked
            ? RARITY_COLOR[closestLightTarget.rarity] || closestLightTarget.accentColor
            : '#ef4444'
        );
        sharedLightRef.current.intensity = baseInt * (1 - closestLightDist / 22);
      } else {
        sharedLightRef.current.intensity = 0;
      }
    }
  });

  return (
    <group name="treasures">
      <CampSafeZoneStand />
      <CollectionBurstFX />
      {!isSoftwareGl && <pointLight ref={sharedLightRef} intensity={0} distance={12} />}
      {treasures.map((t) => (
        <SingleTreasure
          key={t.id}
          item={t}
          detectorActive={detectorActive && t.id === nearestId}
        />
      ))}
    </group>
  );
};
