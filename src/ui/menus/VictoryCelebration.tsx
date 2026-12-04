import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { ArrowRight, BarChart3, Home, RotateCcw, Sparkles } from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import { createHumanoidRig } from '@/src/player/HumanoidRig';
import { createProceduralTextures } from '@/src/utils/textures';
import { getMapBundle, WORLD_MAPS } from '@/src/game/worlds/worldConfigs';
import { getNextWorldId } from '@/src/game/progression/saveSystem';
import { isSoftwareGl } from '@/src/utils/glDetect';
import { soundEngine } from '@/src/audio/soundEngine';

interface VictoryCelebrationProps {
  onOpenSummary: () => void;
}

interface FountainParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vRot: number;
  life: number;
  maxLife: number;
  scale: number;
  delay: number;
}

const COIN_COUNT = isSoftwareGl ? 50 : 95;
const GEM_COUNT = isSoftwareGl ? 22 : 40;
const EMBER_COUNT = isSoftwareGl ? 20 : 42;

function smoothstep01(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

function createGoldenSwordMesh(): THREE.Group {
  const g = new THREE.Group();
  const gripMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.7 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#d97706',
    emissiveIntensity: 0.35,
    metalness: 0.92,
    roughness: 0.16,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.45,
    metalness: 0.94,
    roughness: 0.12,
  });

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 10), gripMat);
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), goldMat);
  pommel.position.y = -0.12;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.06), goldMat);
  guard.position.y = 0.11;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.92, 0.02), bladeMat);
  blade.position.y = 0.59;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.16, 4), bladeMat);
  tip.position.y = 1.12;
  tip.rotation.y = Math.PI / 4;

  g.add(grip, pommel, guard, blade, tip);
  return g;
}

const VictoryStage3D: React.FC = () => {
  const customization = useGameStore((s) => s.customization);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const bundle = getMapBundle(selectedMap);

  const heroGroupRef = useRef<THREE.Group>(null);
  const chestLidRef = useRef<THREE.Group>(null);
  const coinsRef = useRef<THREE.InstancedMesh>(null);
  const gemsRef = useRef<THREE.InstancedMesh>(null);
  const embersRef = useRef<THREE.InstancedMesh>(null);
  const flameLRef = useRef<THREE.Group>(null);
  const flameRRef = useRef<THREE.Group>(null);
  const chestLightRef = useRef<THREE.PointLight>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const beamMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const stageTimeRef = useRef(0);
  const lookTargetRef = useRef(new THREE.Vector3(0, 1.35, -2.0));

  const textures = useMemo(() => createProceduralTextures(2, 'medium'), []);
  const heroRig = useMemo(() => createHumanoidRig(customization, 'player'), [customization]);
  const goldenSword = useMemo(() => createGoldenSwordMesh(), []);

  useEffect(() => {
    const mount = heroRig.root.getObjectByName('weaponMount');
    if (mount) {
      // Right arm raises overhead, so rotating weaponMount by PI aims blade skyward
      mount.rotation.set(Math.PI, 0, 0);
      mount.add(goldenSword);
    }
    heroRig.mixer.stopAllAction();
    heroRig.setExpression('happy');
    const group = heroGroupRef.current;
    if (group) {
      group.add(heroRig.root);
    }
    return () => {
      if (mount) {
        mount.remove(goldenSword);
      }
      if (group) {
        group.remove(heroRig.root);
      }
      goldenSword.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) (m.material as THREE.Material).dispose();
      });
      heroRig.dispose();
      textures.dispose();
    };
  }, [heroRig, goldenSword, textures]);

  const spawnParticle = (isGem: boolean, initialStagger = false): FountainParticle => {
    const angle = Math.random() * Math.PI * 2;
    const radialSpeed = (isGem ? 1.1 : 1.3) + Math.random() * 2.9;
    return {
      x: (Math.random() - 0.5) * 1.15,
      y: 1.35 + Math.random() * 0.25,
      z: -2.1 + (Math.random() - 0.5) * 0.55,
      vx: Math.cos(angle) * radialSpeed,
      vy: (isGem ? 6.4 : 7.0) + Math.random() * 5.2,
      vz: Math.sin(angle) * radialSpeed * 0.9,
      rx: Math.random() * Math.PI,
      ry: Math.random() * Math.PI,
      rz: Math.random() * Math.PI,
      vRot: 3.5 + Math.random() * 6.5,
      life: 0,
      maxLife: 1.7 + Math.random() * 1.1,
      scale: isGem ? 0.14 + Math.random() * 0.09 : 0.15 + Math.random() * 0.08,
      // Wait for chest to start opening (~0.65s) and stagger initial burst gradually
      delay: initialStagger ? 0.65 + Math.random() * 1.35 : 0,
    };
  };

  const coinData = useMemo(
    () => Array.from({ length: COIN_COUNT }, () => spawnParticle(false, true)),
    []
  );
  const gemData = useMemo(
    () => Array.from({ length: GEM_COUNT }, () => spawnParticle(true, true)),
    []
  );
  const emberData = useMemo(
    () =>
      Array.from({ length: EMBER_COUNT }, (_, i) => ({
        side: i % 2 === 0 ? -1 : 1,
        angle: Math.random() * Math.PI * 2,
        phase: Math.random() * 2.2,
        speed: 1.0 + Math.random() * 1.2,
        radius: 0.15 + Math.random() * 0.35,
      })),
    []
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Sky shader gradient matching golden sunlit victory atmosphere
  const skyMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color('#1d4ed8').lerp(new THREE.Color(bundle.config.skyColor), 0.45) },
        uMid: { value: new THREE.Color('#60a5fa').lerp(new THREE.Color(bundle.config.skyColor), 0.5) },
        uHorizon: { value: new THREE.Color('#fde68a') },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vPos;
        void main() {
          float h = clamp(vPos.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uTop, smoothstep(0.28, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
  }, [bundle.config.skyColor]);

  useEffect(() => {
    return () => {
      skyMat.dispose();
    };
  }, [skyMat]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    stageTimeRef.current += dt;
    const t = stageTimeRef.current;

    // 1. Gradual cinematic camera glide-in from wide overlook to low heroic angle (0s -> 2.4s)
    const camEase = easeOutCubic(t / 2.4);
    const targetCamX = Math.sin(t * 0.32) * 0.28 * camEase;
    const targetCamY = THREE.MathUtils.lerp(3.25, 1.92, camEase) + Math.sin(t * 0.45) * 0.06 * camEase;
    const targetCamZ = THREE.MathUtils.lerp(8.6, 4.55, camEase);
    state.camera.position.set(targetCamX, targetCamY, targetCamZ);

    lookTargetRef.current.set(0, THREE.MathUtils.lerp(1.35, 1.85, camEase), THREE.MathUtils.lerp(-2.2, -1.8, camEase));
    state.camera.lookAt(lookTargetRef.current);

    // 2. Gradual chest lid opening (0.2s -> 1.45s) & golden light bloom
    const chestOpen = easeOutCubic((t - 0.2) / 1.25);
    if (chestLidRef.current) {
      chestLidRef.current.rotation.x = -1.08 * chestOpen;
    }

    const glowEase = smoothstep01((t - 0.35) / 1.1);
    if (chestLightRef.current) {
      chestLightRef.current.intensity = glowEase * (22 + Math.sin(t * 5.2) * 3.5);
    }
    if (beamRef.current && beamMatRef.current) {
      beamRef.current.rotation.y = t * 0.28;
      const sc = (0.3 + 0.7 * glowEase) * (1 + Math.sin(t * 3.1) * 0.05);
      beamRef.current.scale.set(sc, Math.max(0.05, glowEase), sc);
      beamMatRef.current.opacity = 0.18 * glowEase;
    }
    if (haloRef.current && haloMatRef.current) {
      const hs = (0.25 + 0.75 * glowEase) * (1 + Math.sin(t * 3.6) * 0.08);
      haloRef.current.scale.setScalar(hs);
      haloMatRef.current.opacity = 0.34 * glowEase;
    }

    // 3. Hero gradually raises golden sword skyward (0.35s -> 1.65s)
    const poseEase = easeOutCubic((t - 0.35) / 1.3);
    heroRig.update(dt * 0.5);
    const torso = heroRig.root.getObjectByName('torso');
    const head = heroRig.root.getObjectByName('head');
    const rightArm = heroRig.root.getObjectByName('rightArm');
    const rightForearm = heroRig.root.getObjectByName('rightForearm');
    const leftArm = heroRig.root.getObjectByName('leftArm');
    const leftForearm = heroRig.root.getObjectByName('leftForearm');

    if (torso) torso.rotation.set(-0.08 * poseEase, 0.06 * poseEase, 0);
    if (head) head.rotation.set(-0.24 * poseEase, 0, 0);
    if (rightArm) {
      const targetArmX = -2.96 + Math.sin(t * 2.2) * 0.03 * poseEase;
      rightArm.rotation.set(
        THREE.MathUtils.lerp(-0.35, targetArmX, poseEase),
        0.06 * poseEase,
        THREE.MathUtils.lerp(-0.05, -0.14, poseEase)
      );
    }
    if (rightForearm) rightForearm.rotation.set(-0.08, 0, 0);
    if (leftArm) {
      leftArm.rotation.set(
        THREE.MathUtils.lerp(-0.05, -0.18, poseEase),
        0,
        THREE.MathUtils.lerp(0.12, 0.34 + Math.sin(t * 1.8) * 0.03, poseEase)
      );
    }
    if (leftForearm) leftForearm.rotation.set(THREE.MathUtils.lerp(-0.15, -0.35, poseEase), 0, 0);

    // 4. Flickering pillar flames smoothly warming up
    const flameWarmup = smoothstep01(t / 0.8);
    [flameLRef.current, flameRRef.current].forEach((f, idx) => {
      if (!f) return;
      const phase = t * 8.5 + idx * 1.7;
      f.scale.set(
        flameWarmup * (1 + Math.sin(phase) * 0.1),
        flameWarmup * (1 + Math.cos(phase * 1.3) * 0.16),
        flameWarmup * (1 + Math.sin(phase * 0.9) * 0.1)
      );
      f.rotation.y = t * 1.8 + idx;
    });

    // 5. Update coin fountain (gradually erupts once chest lid opens)
    const coinsMesh = coinsRef.current;
    if (coinsMesh) {
      for (let i = 0; i < COIN_COUNT; i++) {
        const p = coinData[i];
        if (p.delay > 0) {
          p.delay -= dt;
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          coinsMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife || p.y < 0.08) {
          coinData[i] = spawnParticle(false, false);
        } else {
          p.vy -= 10.5 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.rx += p.vRot * dt;
          p.ry += p.vRot * 1.3 * dt;
        }
        const cur = coinData[i];
        const fade =
          Math.min(1, cur.life * 5) *
          Math.max(0.1, 1 - Math.max(0, (cur.life - cur.maxLife * 0.72) / (cur.maxLife * 0.28)));
        dummy.position.set(cur.x, cur.y, cur.z);
        dummy.rotation.set(cur.rx, cur.ry, cur.rz);
        dummy.scale.setScalar(cur.scale * fade);
        dummy.updateMatrix();
        coinsMesh.setMatrixAt(i, dummy.matrix);
      }
      coinsMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Update gem fountain
    const gemsMesh = gemsRef.current;
    if (gemsMesh) {
      for (let i = 0; i < GEM_COUNT; i++) {
        const p = gemData[i];
        if (p.delay > 0) {
          p.delay -= dt;
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          gemsMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife || p.y < 0.08) {
          gemData[i] = spawnParticle(true, false);
        } else {
          p.vy -= 10.5 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.ry += p.vRot * dt;
          p.rz += p.vRot * 0.7 * dt;
        }
        const cur = gemData[i];
        const fade =
          Math.min(1, cur.life * 5) *
          Math.max(0.1, 1 - Math.max(0, (cur.life - cur.maxLife * 0.72) / (cur.maxLife * 0.28)));
        dummy.position.set(cur.x, cur.y, cur.z);
        dummy.rotation.set(cur.rx, cur.ry, cur.rz);
        dummy.scale.setScalar(cur.scale * fade);
        dummy.updateMatrix();
        gemsMesh.setMatrixAt(i, dummy.matrix);
      }
      gemsMesh.instanceMatrix.needsUpdate = true;
    }

    // 7. Update rising torch embers
    const embersMesh = embersRef.current;
    if (embersMesh) {
      for (let i = 0; i < EMBER_COUNT; i++) {
        const e = emberData[i];
        const life = ((t * e.speed + e.phase) % 1.8) / 1.8;
        const px = e.side * 3.45 + Math.cos(e.angle + t * 2.5) * (e.radius * (1 + life));
        const py = 3.25 + life * 2.6;
        const pz = -2.0 + Math.sin(e.angle + t * 2.2) * (e.radius * (1 + life));
        const sc = 0.055 * (1 - life) * flameWarmup;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.005, sc));
        dummy.updateMatrix();
        embersMesh.setMatrixAt(i, dummy.matrix);
      }
      embersMesh.instanceMatrix.needsUpdate = true;
    }
  });

  const treePositions: [number, number, number, number][] = [
    [-7.5, -1.0, -7.2, 1.3],
    [-11.2, -1.0, -3.5, 1.1],
    [7.8, -1.0, -7.5, 1.35],
    [11.5, -1.0, -3.8, 1.15],
    [-4.8, -1.0, -11.8, 1.5],
    [5.2, -1.0, -12.2, 1.45],
  ];

  const cloudSpots: [number, number, number, number][] = [
    [-14, 11, -28, 2.5],
    [-3, 13.5, -34, 3.1],
    [12, 11.5, -26, 2.4],
    [22, 13, -36, 2.8],
  ];

  return (
    <>
      <fog attach="fog" args={['#d9c598', 22, 95]} />
      <hemisphereLight args={['#fff5d6', '#334d2c', 0.9]} />
      <directionalLight position={[10, 18, 12]} intensity={1.9} color="#fff1c4" castShadow />
      <directionalLight position={[-10, 10, -12]} intensity={0.85} color="#fde047" />

      {/* Atmospheric Sky Dome */}
      <mesh material={skyMat}>
        <sphereGeometry args={[88, 24, 16]} />
      </mesh>

      {/* Sunlit Clouds */}
      {cloudSpots.map(([cx, cy, cz, sc], idx) => (
        <group key={`vcloud-${idx}`} position={[cx, cy, cz]} scale={sc}>
          <mesh position={[0, 0.25, 0]} scale={[1.35, 0.72, 0.95]}>
            <icosahedronGeometry args={[1, 2]} />
            <meshStandardMaterial color="#fffbeb" emissive="#fef3c7" emissiveIntensity={0.25} roughness={0.95} />
          </mesh>
          <mesh position={[-1.0, -0.08, 0.15]} scale={[0.92, 0.56, 0.8]}>
            <icosahedronGeometry args={[1, 2]} />
            <meshStandardMaterial color="#fffbeb" emissive="#fef3c7" emissiveIntensity={0.22} roughness={0.95} />
          </mesh>
          <mesh position={[1.05, -0.06, -0.1]} scale={[0.95, 0.58, 0.82]}>
            <icosahedronGeometry args={[1, 2]} />
            <meshStandardMaterial color="#fffbeb" emissive="#fef3c7" emissiveIntensity={0.22} roughness={0.95} />
          </mesh>
        </group>
      ))}

      {/* Ground & Stone Temple Plaza */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial map={textures.terrainColor} color={bundle.config.groundTint} roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.04, -1.0]} receiveShadow>
        <cylinderGeometry args={[6.4, 7.2, 0.22, 24]} />
        <meshStandardMaterial map={textures.stoneRuinColor} color="#a8a29e" roughness={0.84} />
      </mesh>
      <mesh position={[0, 0.22, -2.1]} receiveShadow>
        <boxGeometry args={[3.4, 0.36, 2.3]} />
        <meshStandardMaterial map={textures.stoneRuinColor} color="#94a3b8" roughness={0.82} />
      </mesh>

      {/* Background Temple Ruin Arch */}
      <group position={[0, 0, -9.5]}>
        <mesh position={[-3.2, 2.8, 0]}>
          <boxGeometry args={[1.2, 5.6, 1.2]} />
          <meshStandardMaterial map={textures.stoneRuinColor} color="#78716c" roughness={0.88} />
        </mesh>
        <mesh position={[3.2, 2.8, 0]}>
          <boxGeometry args={[1.2, 5.6, 1.2]} />
          <meshStandardMaterial map={textures.stoneRuinColor} color="#78716c" roughness={0.88} />
        </mesh>
        <mesh position={[0, 5.8, 0]}>
          <boxGeometry args={[8.4, 0.95, 1.4]} />
          <meshStandardMaterial map={textures.stoneRuinColor} color="#8c857d" roughness={0.86} />
        </mesh>
      </group>

      {/* Framing World Trees */}
      {treePositions.map(([tx, ty, tz, sc], idx) => (
        <group key={`vtree-${idx}`} position={[tx, ty, tz]} scale={sc}>
          <mesh position={[0, 2.2, 0]}>
            <cylinderGeometry args={[0.26, 0.42, 4.4, 8]} />
            <meshStandardMaterial map={textures.barkColor} color="#6b4c35" roughness={0.9} />
          </mesh>
          <mesh position={[0, 4.7, 0]} scale={[1.3, 0.85, 1.3]}>
            <dodecahedronGeometry args={[1.6, 1]} />
            <meshStandardMaterial
              color={bundle.config.foliagePalette[idx % bundle.config.foliagePalette.length]}
              roughness={0.82}
            />
          </mesh>
          <mesh position={[0.9, 4.1, 0.4]} scale={[1.0, 0.8, 1.0]}>
            <dodecahedronGeometry args={[1.2, 1]} />
            <meshStandardMaterial
              color={bundle.config.foliagePalette[(idx + 1) % bundle.config.foliagePalette.length]}
              roughness={0.82}
            />
          </mesh>
          <mesh position={[-0.85, 4.2, -0.35]} scale={[0.95, 0.8, 0.95]}>
            <dodecahedronGeometry args={[1.15, 1]} />
            <meshStandardMaterial
              color={bundle.config.foliagePalette[(idx + 2) % bundle.config.foliagePalette.length]}
              roughness={0.82}
            />
          </mesh>
        </group>
      ))}

      {/* Two Flanking Stone Torch Pillars with Blazing Fire */}
      {[-3.45, 3.45].map((px, idx) => (
        <group key={`pillar-${idx}`} position={[px, 0, -2.0]}>
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[1.35, 0.5, 1.35]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color="#78716c" roughness={0.86} />
          </mesh>
          <mesh position={[0, 1.65, 0]}>
            <cylinderGeometry args={[0.42, 0.52, 2.35, 10]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color="#8a8278" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.95, 0]}>
            <boxGeometry args={[1.18, 0.34, 1.18]} />
            <meshStandardMaterial map={textures.stoneRuinColor} color="#78716c" roughness={0.84} />
          </mesh>
          {/* Bronze Fire Bowl */}
          <mesh position={[0, 3.22, 0]}>
            <cylinderGeometry args={[0.56, 0.32, 0.32, 12]} />
            <meshStandardMaterial color="#92400e" metalness={0.75} roughness={0.35} />
          </mesh>
          {/* Animated Flame Core */}
          <group ref={idx === 0 ? flameLRef : flameRRef} position={[0, 3.55, 0]}>
            <mesh scale={[1, 1.55, 1]}>
              <coneGeometry args={[0.38, 0.88, 10]} />
              <meshBasicMaterial color="#f97316" transparent opacity={0.88} />
            </mesh>
            <mesh position={[0, -0.08, 0]} scale={[0.72, 1.3, 0.72]}>
              <coneGeometry args={[0.32, 0.78, 10]} />
              <meshBasicMaterial color="#fde047" />
            </mesh>
            <mesh position={[0, -0.14, 0]}>
              <sphereGeometry args={[0.24, 10, 10]} />
              <meshBasicMaterial color="#fef9c3" />
            </mesh>
          </group>
          <pointLight position={[0, 3.9, 0.4]} color="#fb923c" intensity={14} distance={14} />
        </group>
      ))}

      {/* Giant Open Golden Treasure Chest */}
      <group position={[0, 0.4, -2.1]}>
        {/* Lower Chest Base */}
        <mesh position={[0, 0.58, 0]} castShadow>
          <boxGeometry args={[2.55, 1.15, 1.55]} />
          <meshStandardMaterial color="#5c3419" roughness={0.58} />
        </mesh>
        {/* Gold Vertical & Trim Bands */}
        {[-0.95, 0, 0.95].map((bx, i) => (
          <mesh key={`band-${i}`} position={[bx, 0.58, 0]}>
            <boxGeometry args={[0.16, 1.2, 1.62]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.88} roughness={0.22} />
          </mesh>
        ))}
        <mesh position={[0, 1.12, 0]}>
          <boxGeometry args={[2.64, 0.14, 1.64]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.22} />
        </mesh>
        {/* Gold Lockplate */}
        <mesh position={[0, 0.92, 0.8]}>
          <boxGeometry args={[0.36, 0.42, 0.08]} />
          <meshStandardMaterial color="#fde047" metalness={0.9} roughness={0.18} />
        </mesh>
        {/* Animated Lid gradually swinging open */}
        <group ref={chestLidRef} position={[0, 1.16, -0.74]} rotation={[0, 0, 0]}>
          <mesh position={[0, 0.34, 0.72]}>
            <boxGeometry args={[2.58, 0.56, 1.54]} />
            <meshStandardMaterial color="#6e3f1f" roughness={0.55} />
          </mesh>
          {[-0.95, 0, 0.95].map((bx, i) => (
            <mesh key={`lidband-${i}`} position={[bx, 0.36, 0.72]}>
              <boxGeometry args={[0.17, 0.62, 1.6]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
        </group>

        {/* Glowing Treasure Pile Inside Chest */}
        <mesh position={[0, 1.12, 0]} scale={[1.15, 0.48, 0.65]}>
          <sphereGeometry args={[0.92, 16, 12]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#fbbf24"
            emissiveIntensity={1.6}
            metalness={0.85}
            roughness={0.15}
          />
        </mesh>

        {/* Radiant Golden Light Halo & Upward Beam */}
        <mesh ref={haloRef} position={[0, 1.35, 0.1]}>
          <sphereGeometry args={[1.45, 20, 16]} />
          <meshBasicMaterial ref={haloMatRef} color="#fef08a" transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh ref={beamRef} position={[0, 5.2, 0]}>
          <cylinderGeometry args={[2.8, 1.05, 8.2, 24, 1, true]} />
          <meshBasicMaterial
            ref={beamMatRef}
            color="#fde047"
            transparent
            opacity={0}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <pointLight ref={chestLightRef} position={[0, 1.65, 0.25]} color="#fde047" intensity={0} distance={18} />
      </group>

      {/* Hero Character Standing Triumphant with Raised Sword */}
      <group ref={heroGroupRef} position={[0.1, 0, 0.75]} rotation={[0, Math.PI, 0]} />

      {/* Fountain of Spinning Gold Coins */}
      <instancedMesh ref={coinsRef} args={[undefined, undefined, COIN_COUNT]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 0.24, 14]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#d97706"
          emissiveIntensity={0.45}
          metalness={0.92}
          roughness={0.15}
        />
      </instancedMesh>

      {/* Fountain of Sparkling Jewels */}
      <instancedMesh ref={gemsRef} args={[undefined, undefined, GEM_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#34d399"
          emissive="#10b981"
          emissiveIntensity={0.85}
          metalness={0.4}
          roughness={0.1}
        />
      </instancedMesh>

      {/* Rising Torch Embers */}
      <instancedMesh ref={embersRef} args={[undefined, undefined, EMBER_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#fde047" />
      </instancedMesh>
    </>
  );
};

export const VictoryCelebration: React.FC<VictoryCelebrationProps> = ({ onOpenSummary }) => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const newlyUnlockedWorld = useGameStore((s) => s.newlyUnlockedWorld);
  const matchCoinsEarned = useGameStore((s) => s.matchCoinsEarned);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const startMatch = useGameStore((s) => s.startMatch);
  const restartMatch = useGameStore((s) => s.restartMatch);
  const returnToMainMenu = useGameStore((s) => s.returnToMainMenu);

  const [curtainFaded, setCurtainFaded] = useState(false);
  const [badgeReady, setBadgeReady] = useState(false);
  const [line1Ready, setLine1Ready] = useState(false);
  const [line2Ready, setLine2Ready] = useState(false);
  const [line3Ready, setLine3Ready] = useState(false);
  const [controlsReady, setControlsReady] = useState(false);

  useEffect(() => {
    const t0 = window.setTimeout(() => setCurtainFaded(true), 80);
    const t1 = window.setTimeout(() => setBadgeReady(true), 550);
    const t2 = window.setTimeout(() => setLine1Ready(true), 1000);
    const t3 = window.setTimeout(() => setLine2Ready(true), 1350);
    const t4 = window.setTimeout(() => setLine3Ready(true), 1700);
    const t5 = window.setTimeout(() => setControlsReady(true), 2150);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(t5);
    };
  }, []);

  const bundle = getMapBundle(selectedMap);
  const unlockedWorldConfig = newlyUnlockedWorld ? WORLD_MAPS[newlyUnlockedWorld].config : null;
  const nextWorldId = getNextWorldId(selectedMap);
  const nextWorldConfig = nextWorldId ? WORLD_MAPS[nextWorldId].config : null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#0c1a16] select-none">
      {/* Full-Screen 3D Victory Scene */}
      <Canvas
        shadows={!isSoftwareGl}
        dpr={[1, 2]}
        camera={{ fov: 48, near: 0.2, far: 160, position: [0, 3.25, 8.6] }}
        gl={{
          antialias: !isSoftwareGl,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
      >
        <VictoryStage3D />
      </Canvas>

      {/* Smooth Cinematic Reveal Veil */}
      <div
        className={`pointer-events-none fixed inset-0 z-10 bg-gradient-to-b from-[#091217] via-[#12160c] to-[#050a0d] transition-opacity duration-1000 ease-out ${
          curtainFaded ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Subtle Top Expedition Status Strip */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-5 z-20 flex justify-center px-4 transition-all duration-700 ease-out ${
          badgeReady ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0'
        }`}
      >
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-full border border-amber-300/45 bg-black/65 px-5 py-2 text-xs font-bold tracking-wider text-amber-200 uppercase">
          <Sparkles className="h-4 w-4 text-amber-300" />
          <span>
            World {bundle.config.worldNumber}: {bundle.config.title} Conquered
          </span>
          <span className="text-white/30">·</span>
          <span className="text-yellow-300">+{matchCoinsEarned} Coins</span>
          {unlockedWorldConfig && (
            <>
              <span className="text-white/30">·</span>
              <span className="text-cyan-300">
                Unlocked World {unlockedWorldConfig.worldNumber}: {unlockedWorldConfig.title}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Epic Centered Golden Typography (Gradual Staggered Reveal) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex flex-col items-center px-4 text-center sm:bottom-28">
        <div
          className="font-hud-display text-3xl leading-[1.08] font-black tracking-wide uppercase sm:text-5xl md:text-[56px]"
          style={{
            backgroundImage: 'linear-gradient(180deg, #fef9c3 0%, #facc15 48%, #d97706 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.92)) drop-shadow(0 0 22px rgba(245, 158, 11, 0.45))',
          }}
        >
          <div
            className={`transition-all duration-700 ease-out ${
              line1Ready ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-4 scale-95 opacity-0'
            }`}
          >
            YOUR KINGDOM.
          </div>
          <div
            className={`transition-all duration-700 ease-out ${
              line2Ready ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-4 scale-95 opacity-0'
            }`}
          >
            YOUR ADVENTURE.
          </div>
          <div
            className={`transition-all duration-700 ease-out ${
              line3Ready ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-4 scale-95 opacity-0'
            }`}
          >
            YOUR VICTORY!
          </div>
        </div>
      </div>

      {/* Clean Action Bar Below Typography */}
      <div
        className={`fixed inset-x-0 bottom-5 z-20 flex flex-wrap items-center justify-center gap-2.5 px-4 transition-all duration-700 ease-out ${
          controlsReady ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
        }`}
      >
        {nextWorldConfig && (
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              updateSettings({ selectedMap: nextWorldConfig.id });
              startMatch();
            }}
            className="flex items-center gap-2 rounded-lg border border-amber-300/80 bg-gradient-to-r from-amber-400 to-yellow-300 px-5 py-2.5 text-xs font-extrabold tracking-wider text-slate-950 uppercase shadow-[0_0_22px_rgba(251,191,36,0.45)] transition hover:brightness-110"
          >
            Next Level · World {nextWorldConfig.worldNumber}
            <ArrowRight className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSummary}
          className="flex items-center gap-2 rounded-lg border border-cyan-400/60 bg-[#08151d]/95 px-4 py-2.5 text-xs font-extrabold tracking-wider text-cyan-200 uppercase transition hover:border-cyan-300 hover:bg-[#0e2330]"
        >
          <BarChart3 className="h-4 w-4 text-cyan-300" />
          Match Summary
        </button>

        <button
          type="button"
          onClick={restartMatch}
          className="flex items-center gap-2 rounded-lg border border-white/25 bg-black/80 px-4 py-2.5 text-xs font-bold tracking-wider text-slate-100 uppercase transition hover:border-cyan-400/60 hover:bg-black/95"
        >
          <RotateCcw className="h-4 w-4 text-cyan-300" />
          Play Again
        </button>

        <button
          type="button"
          onClick={returnToMainMenu}
          className="flex items-center gap-2 rounded-lg border border-white/20 bg-black/80 px-4 py-2.5 text-xs font-bold tracking-wider text-slate-200 uppercase transition hover:border-rose-400/60 hover:bg-black/95"
        >
          <Home className="h-4 w-4 text-amber-300" />
          Main Menu
        </button>
      </div>
    </div>
  );
};
