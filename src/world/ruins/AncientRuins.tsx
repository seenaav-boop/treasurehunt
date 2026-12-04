import React from 'react';
import * as THREE from 'three';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { ProceduralTextureSet } from '@/src/utils/textures';
import { getMapBundle, TEMPLE_SUMMIT_REL_Y } from '@/src/game/worlds/worldConfigs';
import { getRiverCenterX, getTerrainHeight } from '@/src/world/terrain/terrainMath';
import { useGameStore } from '@/src/game/store/useGameStore';

interface AncientRuinsProps {
  textures: ProceduralTextureSet;
}

export const AncientRuins: React.FC<AncientRuinsProps> = ({ textures }) => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const bundle = getMapBundle(selectedMap, layoutSeed);
  const templePos = bundle.templePos;

  const nwPos = bundle.nwRuinsPos;
  const archPos = bundle.archPos;
  const grottoPos = bundle.grottoPos;
  const towerPos = bundle.watchtowerPos;
  const shrinePos = bundle.shrinePos;
  const southFordX = getRiverCenterX(bundle.southFordZ, selectedMap, layoutSeed);
  const southFordPos: [number, number, number] = [southFordX, -0.3, bundle.southFordZ];

  const stoneTint =
    selectedMap === 'desert'
      ? '#d4b483'
      : selectedMap === 'frozen'
        ? '#cfe3ef'
        : selectedMap === 'volcanic'
          ? '#574f54'
          : selectedMap === 'ancient'
            ? '#97a69b'
            : '#ffffff';

  return (
    <group name="ancient-ruins">
      {/* 1. GRAND TEMPLE */}
      <group position={templePos}>
        <RigidBody type="fixed" colliders={false} friction={1.0}>
          <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[20, 1.5, 20]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.88} />
          </mesh>
          <CuboidCollider args={[10, 0.75, 10]} position={[0, 0.75, 0]} />

          <mesh position={[0, 2.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[15, 1.5, 15]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.86} />
          </mesh>
          <CuboidCollider args={[7.5, 0.75, 7.5]} position={[0, 2.25, 0]} />

          <mesh position={[0, 3.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[10.5, 1.5, 10.5]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.84} />
          </mesh>
          <CuboidCollider args={[5.25, 0.75, 5.25]} position={[0, 3.75, 0]} />

          <mesh position={[0, 5.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[6.4, 1.5, 6.4]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color="#a69a7c" roughness={0.78} />
          </mesh>
          <CuboidCollider args={[3.2, 0.75, 3.2]} position={[0, 5.25, 0]} />

          <mesh position={[-7.2, 3.0, 0]} rotation={[0, 0, Math.atan2(6.0, 10.2)]} castShadow receiveShadow>
            <boxGeometry args={[11.8, 0.6, 3.8]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color="#9c9278" roughness={0.85} />
          </mesh>
          <CuboidCollider
            args={[5.9, 0.3, 1.9]}
            position={[-7.2, 3.0, 0]}
            rotation={[0, 0, Math.atan2(6.0, 10.2)]}
          />

          <mesh position={[0, 3.0, 7.2]} rotation={[-Math.atan2(6.0, 10.2), 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.8, 0.6, 11.8]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color="#9c9278" roughness={0.85} />
          </mesh>
          <CuboidCollider
            args={[1.9, 0.3, 5.9]}
            position={[0, 3.0, 7.2]}
            rotation={[-Math.atan2(6.0, 10.2), 0, 0]}
          />

          <mesh position={[0, TEMPLE_SUMMIT_REL_Y + 0.35, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.9, 1.2, 0.7, 8]} />
            <meshStandardMaterial color="#b99754" roughness={0.45} metalness={0.45} />
          </mesh>
          <CylinderCollider args={[0.35, 1.1]} position={[0, TEMPLE_SUMMIT_REL_Y + 0.35, 0]} />

          {[
            [-2.5, -2.5],
            [2.5, -2.5],
            [-2.5, 2.5],
            [2.5, 2.5],
          ].map(([px, pz], idx) => (
            <group key={idx} position={[px, TEMPLE_SUMMIT_REL_Y, pz]}>
              <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.28, 0.34, 2.8, selectedMap === 'desert' ? 4 : 8]} />
                <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.85} />
              </mesh>
              <CuboidCollider args={[0.35, 1.4, 0.35]} position={[0, 1.4, 0]} />
              {/* Kingdom-specific Summit Pillar Cap */}
              {selectedMap === 'desert' && (
                <mesh position={[0, 3.1, 0]} castShadow>
                  <coneGeometry args={[0.42, 0.9, 4]} />
                  <meshStandardMaterial color="#fbbf24" metalness={0.65} roughness={0.25} />
                </mesh>
              )}
              {selectedMap === 'frozen' && (
                <mesh position={[0, 3.25, 0]}>
                  <octahedronGeometry args={[0.45, 0]} />
                  <meshStandardMaterial
                    color="#7dd3fc"
                    emissive="#0284c7"
                    emissiveIntensity={0.65}
                    roughness={0.12}
                    metalness={0.2}
                  />
                </mesh>
              )}
              {selectedMap === 'volcanic' && (
                <mesh position={[0, 3.0, 0]}>
                  <dodecahedronGeometry args={[0.38, 0]} />
                  <meshStandardMaterial
                    color="#fb923c"
                    emissive="#ea580c"
                    emissiveIntensity={1.8}
                    roughness={0.3}
                  />
                </mesh>
              )}
              {selectedMap === 'ancient' && (
                <mesh position={[0, 3.05, 0]}>
                  <octahedronGeometry args={[0.36, 0]} />
                  <meshStandardMaterial
                    color="#c084fc"
                    emissive="#9333ea"
                    emissiveIntensity={1.2}
                    roughness={0.25}
                  />
                </mesh>
              )}
            </group>
          ))}
        </RigidBody>
      </group>

      {/* 2. NORTHWEST SUNKEN PLAZA */}
      <group position={nwPos}>
        <RigidBody type="fixed" colliders={false}>
          <mesh position={[0, 0.12, 0]} receiveShadow>
            <cylinderGeometry args={[10.5, 11.2, 0.24, 16]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.9} />
          </mesh>
          <CylinderCollider args={[0.14, 10.8]} position={[0, 0.12, 0]} />
          <mesh position={[0, 0.55, -2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.85, 1.05, 0.8, 8]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color="#a49672" roughness={0.78} />
          </mesh>
          <CuboidCollider args={[0.95, 0.4, 0.95]} position={[0, 0.55, -2]} />

          {Array.from({ length: 8 }).map((_, idx) => {
            const ang = (idx / 8) * Math.PI * 2;
            const r = 8.4;
            const broken = idx % 2 === 1;
            const h = broken ? 2.1 + (idx % 3) * 0.6 : 4.6;
            return (
              <group
                key={idx}
                position={[Math.cos(ang) * r, 0.2, Math.sin(ang) * r]}
                rotation={[broken ? 0.12 : 0, ang, broken ? -0.1 : 0]}
              >
                <mesh position={[0, h * 0.5, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.45, 0.52, h, 8]} />
                  <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.88} />
                </mesh>
                <CylinderCollider args={[h * 0.5, 0.52]} position={[0, h * 0.5, 0]} />
              </group>
            );
          })}
        </RigidBody>
      </group>

      {/* 3. WEST ARCHWAY GATEWAY */}
      <group position={archPos}>
        <RigidBody type="fixed" colliders={false}>
          <mesh position={[0, 2.2, -3.2]} castShadow receiveShadow>
            <boxGeometry args={[1.4, 4.4, 1.4]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.2, 3.2]} castShadow receiveShadow>
            <boxGeometry args={[1.4, 4.4, 1.4]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.88} />
          </mesh>
          <mesh position={[0, 4.8, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.7, 1.1, 8.2]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.86} />
          </mesh>
          <CuboidCollider args={[0.7, 2.2, 0.7]} position={[0, 2.2, -3.2]} />
          <CuboidCollider args={[0.7, 2.2, 0.7]} position={[0, 2.2, 3.2]} />
          <CuboidCollider args={[0.85, 0.55, 4.1]} position={[0, 4.8, 0]} />
        </RigidBody>
      </group>

      {/* 4. HIDDEN WATERFALL CRYSTAL GROTTO */}
      <group position={grottoPos}>
        <RigidBody type="fixed" colliders={false}>
          <mesh position={[-4.2, 2.4, 0]} rotation={[0, 0.2, 0]} castShadow receiveShadow>
            <dodecahedronGeometry args={[3.4, 1]} />
            <meshStandardMaterial map={textures.rockColor} color={stoneTint} roughness={0.92} />
          </mesh>
          <mesh position={[4.2, 2.4, 0]} rotation={[0, -0.2, 0]} castShadow receiveShadow>
            <dodecahedronGeometry args={[3.4, 1]} />
            <meshStandardMaterial map={textures.rockColor} color={stoneTint} roughness={0.92} />
          </mesh>
          <mesh position={[0, 5.2, -1.0]} scale={[2.1, 0.85, 1.6]} castShadow receiveShadow>
            <dodecahedronGeometry args={[2.8, 1]} />
            <meshStandardMaterial map={textures.rockColor} color={stoneTint} roughness={0.92} />
          </mesh>
          <CuboidCollider args={[1.8, 2.5, 2.5]} position={[-4.2, 2.4, 0]} />
          <CuboidCollider args={[1.8, 2.5, 2.5]} position={[4.2, 2.4, 0]} />
        </RigidBody>
        {[
          [-2.3, 0.9, -1.2],
          [2.2, 1.0, -0.8],
          [0.4, 0.7, -3.2],
        ].map(([cx, cy, cz], idx) => (
          <mesh key={idx} position={[cx, cy, cz]} rotation={[0.2 * idx, idx, 0.15]}>
            <octahedronGeometry args={[0.55, 0]} />
            <meshStandardMaterial
              color="#a78bfa"
              emissive="#7c3aed"
              emissiveIntensity={1.4}
              roughness={0.2}
              metalness={0.3}
            />
          </mesh>
        ))}
      </group>

      {/* 5. NORTHEAST WATCHTOWER RUINS */}
      <group position={towerPos}>
        <RigidBody type="fixed" colliders={false}>
          <mesh position={[0, 0.35, 0]} receiveShadow>
            <cylinderGeometry args={[6.0, 6.6, 0.7, 12]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.88} />
          </mesh>
          <CylinderCollider args={[0.35, 6.3]} position={[0, 0.35, 0]} />
          <mesh position={[-3.4, 2.2, -2.0]} rotation={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.1, 3.8, 4.4]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.9} />
          </mesh>
          <mesh position={[3.4, 1.8, -2.2]} rotation={[0, -0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.1, 3.0, 4.0]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.9} />
          </mesh>
          <CuboidCollider args={[0.6, 1.9, 2.2]} position={[-3.4, 2.2, -2.0]} rotation={[0, 0.5, 0]} />
          <CuboidCollider args={[0.6, 1.5, 2.0]} position={[3.4, 1.8, -2.2]} rotation={[0, -0.5, 0]} />
        </RigidBody>
      </group>

      {/* 6. CANYON RIM SHRINE */}
      <group position={shrinePos}>
        <RigidBody type="fixed" colliders={false}>
          <mesh position={[0, 0.25, 0]} receiveShadow>
            <boxGeometry args={[5.5, 0.5, 5.5]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.86} />
          </mesh>
          <CuboidCollider args={[2.75, 0.25, 2.75]} position={[0, 0.25, 0]} />
          <mesh position={[-2.0, 1.5, -2.0]} castShadow>
            <boxGeometry args={[0.7, 2.4, 0.7]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.88} />
          </mesh>
          <mesh position={[2.0, 1.5, -2.0]} castShadow>
            <boxGeometry args={[0.7, 2.4, 0.7]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color={stoneTint} roughness={0.88} />
          </mesh>
          <CuboidCollider args={[0.4, 1.2, 0.4]} position={[-2.0, 1.5, -2.0]} />
          <CuboidCollider args={[0.4, 1.2, 0.4]} position={[2.0, 1.5, -2.0]} />
        </RigidBody>
      </group>

      {/* 7. SOUTHERN RIVER FORD STEPPING STONES */}
      <group position={southFordPos}>
        <RigidBody type="fixed" colliders={false}>
          {[-7, -4.2, -1.4, 1.4, 4.2, 7].map((sx, idx) => (
            <group key={idx} position={[sx, -0.35 + (idx % 2) * 0.12, (idx % 3 - 1) * 0.7]}>
              <mesh castShadow receiveShadow>
                <cylinderGeometry args={[1.25, 1.5, 0.9, 8]} />
                <meshStandardMaterial map={textures.rockColor} color={stoneTint} roughness={0.9} />
              </mesh>
              <CylinderCollider args={[0.45, 1.25]} />
            </group>
          ))}
        </RigidBody>
      </group>

      {/* 8. ANCIENT KINGDOM CASTLE CITADEL TOWERS */}
      {selectedMap === 'ancient' && (
        <group position={templePos}>
          {[
            [-11.5, -11.5],
            [11.5, -11.5],
            [-11.5, 11.5],
            [11.5, 11.5],
          ].map(([cx, cz], idx) => (
            <RigidBody key={`citadel-twr-${idx}`} type="fixed" position={[cx, 0, cz]} colliders={false}>
              <mesh position={[0, 5.0, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[1.9, 2.2, 10.0, 10]} />
                <meshStandardMaterial map={textures.stoneRuinColor} color="#8f9c92" roughness={0.86} />
              </mesh>
              <mesh position={[0, 10.4, 0]} castShadow>
                <coneGeometry args={[2.3, 2.2, 10]} />
                <meshStandardMaterial color="#3b4c5e" roughness={0.72} />
              </mesh>
              <CylinderCollider args={[5.0, 2.05]} position={[0, 5.0, 0]} />
            </RigidBody>
          ))}
        </group>
      )}

      {/* 9. ZIP-LINE TOWERS & TAUT CABLES */}
      {bundle.zipLines.map((zip) => {
        const s = new THREE.Vector3(...zip.start);
        const e = new THREE.Vector3(...zip.end);
        const mid = s.clone().add(e).multiplyScalar(0.5);
        const dir = e.clone().sub(s);
        const len = dir.length();
        const quat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          dir.clone().normalize()
        );
        const startGroundY = getTerrainHeight(zip.start[0], zip.start[2], selectedMap, layoutSeed);
        const endGroundY = getTerrainHeight(zip.end[0], zip.end[2], selectedMap, layoutSeed);

        return (
          <group key={zip.id}>
            {/* Start Post */}
            <RigidBody type="fixed" position={[zip.start[0], startGroundY, zip.start[2]]} colliders={false}>
              <mesh position={[0, (zip.start[1] - startGroundY) * 0.5 + 0.4, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.22, zip.start[1] - startGroundY + 1.0, 8]} />
                <meshStandardMaterial map={textures.barkColor} roughness={0.88} />
              </mesh>
              <CylinderCollider
                args={[(zip.start[1] - startGroundY + 1.0) * 0.5, 0.22]}
                position={[0, (zip.start[1] - startGroundY) * 0.5 + 0.4, 0]}
              />
              <mesh position={[0, zip.start[1] - startGroundY + 0.35, 0]}>
                <octahedronGeometry args={[0.28, 0]} />
                <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={1.4} />
              </mesh>
            </RigidBody>

            {/* End Post */}
            <RigidBody type="fixed" position={[zip.end[0], endGroundY, zip.end[2]]} colliders={false}>
              <mesh position={[0, (zip.end[1] - endGroundY) * 0.5 + 0.4, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.22, zip.end[1] - endGroundY + 1.0, 8]} />
                <meshStandardMaterial map={textures.barkColor} roughness={0.88} />
              </mesh>
              <CylinderCollider
                args={[(zip.end[1] - endGroundY + 1.0) * 0.5, 0.22]}
                position={[0, (zip.end[1] - endGroundY) * 0.5 + 0.4, 0]}
              />
              <mesh position={[0, zip.end[1] - endGroundY + 0.35, 0]}>
                <octahedronGeometry args={[0.28, 0]} />
                <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={1.4} />
              </mesh>
            </RigidBody>

            {/* Steel Zip Cable */}
            <mesh position={[mid.x, mid.y, mid.z]} quaternion={quat}>
              <cylinderGeometry args={[0.045, 0.045, len, 6]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>
        );
      })}

    </group>
  );
};
