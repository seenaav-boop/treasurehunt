import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BallCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '@/src/utils/rng';
import {
  getRiverCenterX,
  getTerrainHeight,
  getTerrainNormal,
  WATER_LEVEL,
} from '@/src/world/terrain/terrainMath';
import { ProceduralTextureSet } from '@/src/utils/textures';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { useGameStore } from '@/src/game/store/useGameStore';
import { isSoftwareGl } from '@/src/utils/glDetect';
import { MapId } from '@/src/types/game';

function createCactusTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base sage-olive green to weathered woody tan at the bottom
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, '#8db452');
  baseGrad.addColorStop(0.74, '#6d943c');
  baseGrad.addColorStop(0.9, '#93815b');
  baseGrad.addColorStop(1.0, '#7c6b49');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Vertical cactus ribs (12 fluted ridges around circumference)
  const ribCount = 12;
  const ribW = w / ribCount;
  for (let i = 0; i < ribCount; i++) {
    const cx = i * ribW + ribW * 0.5;
    const g = ctx.createLinearGradient(i * ribW, 0, (i + 1) * ribW, 0);
    g.addColorStop(0.0, 'rgba(28, 48, 16, 0.55)');
    g.addColorStop(0.28, 'rgba(130, 172, 72, 0.25)');
    g.addColorStop(0.5, 'rgba(195, 224, 120, 0.42)');
    g.addColorStop(0.72, 'rgba(130, 172, 72, 0.25)');
    g.addColorStop(1.0, 'rgba(28, 48, 16, 0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(i * ribW, 0, ribW, h);

    // Fine white-gold spine tufts along each ridge crest
    ctx.fillStyle = 'rgba(246, 240, 205, 0.78)';
    for (let y = 10; y < h - 22; y += 14) {
      ctx.fillRect(cx - 0.8, y, 1.6, 2.2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeFlutedStem(
  points: THREE.Vector3[],
  radius: number,
  tubularSegs: number,
  radialSegs = 16,
  ribs = 10
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const tube = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
  const nonIdx = tube.toNonIndexed();
  tube.dispose();

  const pos = nonIdx.attributes.position as THREE.BufferAttribute;
  const uv = nonIdx.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const flute = 1.0 + 0.085 * Math.cos(v * Math.PI * 2 * ribs);
    const center = curve.getPointAt(Math.min(1, Math.max(0, u)));
    const dx = pos.getX(i) - center.x;
    const dy = pos.getY(i) - center.y;
    const dz = pos.getZ(i) - center.z;
    // Gently taper near very top tip
    const tipTaper = u > 0.88 ? 1.0 - Math.pow((u - 0.88) / 0.12, 2) * 0.48 : 1.0;
    pos.setXYZ(
      i,
      center.x + dx * flute * tipTaper,
      center.y + dy * flute * tipTaper,
      center.z + dz * flute * tipTaper
    );
    // Swap UVs so V runs along height/stem for vertical rib texture alignment
    uv.setXY(i, v, u);
  }

  const tipCenter = points[points.length - 1];
  const cap = new THREE.SphereGeometry(radius * 0.56, radialSegs, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const capNonIdx = cap.toNonIndexed();
  cap.dispose();
  capNonIdx.translate(tipCenter.x, tipCenter.y - radius * 0.08, tipCenter.z);

  const merged = mergeGeometries([nonIdx, capNonIdx], false);
  nonIdx.dispose();
  capNonIdx.dispose();
  merged.computeVertexNormals();
  return merged;
}

function buildDesertCactusGeometries(): { mainGeo: THREE.BufferGeometry; clusterGeo: THREE.BufferGeometry } {
  const mainTrunk = makeFlutedStem(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.02, 1.4, 0),
      new THREE.Vector3(0, 2.8, 0.02),
      new THREE.Vector3(0, 4.2, 0),
    ],
    0.34,
    18,
    18,
    12
  );

  const armLeft = makeFlutedStem(
    [
      new THREE.Vector3(-0.18, 1.55, 0),
      new THREE.Vector3(-0.62, 1.62, 0.08),
      new THREE.Vector3(-0.82, 2.15, 0.12),
      new THREE.Vector3(-0.84, 3.35, 0.12),
    ],
    0.24,
    14,
    14,
    10
  );

  const armRight = makeFlutedStem(
    [
      new THREE.Vector3(0.18, 2.1, -0.05),
      new THREE.Vector3(0.62, 2.22, -0.1),
      new THREE.Vector3(0.76, 2.75, -0.12),
      new THREE.Vector3(0.76, 3.85, -0.1),
    ],
    0.22,
    14,
    14,
    10
  );

  const armFront = makeFlutedStem(
    [
      new THREE.Vector3(0.04, 1.15, 0.18),
      new THREE.Vector3(0.12, 1.25, 0.58),
      new THREE.Vector3(0.14, 1.78, 0.72),
      new THREE.Vector3(0.12, 2.85, 0.72),
    ],
    0.21,
    12,
    14,
    10
  );

  const mainGeo = mergeGeometries([mainTrunk, armLeft, armRight, armFront], false);
  mainTrunk.dispose();
  armLeft.dispose();
  armRight.dispose();
  armFront.dispose();
  mainGeo.computeVertexNormals();

  // Secondary organ-pipe basal columns for varied multi-column clusters
  const sidePipe1 = makeFlutedStem(
    [
      new THREE.Vector3(-0.34, 0, -0.22),
      new THREE.Vector3(-0.56, 0.8, -0.34),
      new THREE.Vector3(-0.58, 2.45, -0.36),
    ],
    0.21,
    12,
    14,
    10
  );

  const sidePipe2 = makeFlutedStem(
    [
      new THREE.Vector3(0.32, 0, 0.24),
      new THREE.Vector3(0.52, 0.65, 0.36),
      new THREE.Vector3(0.54, 1.95, 0.38),
    ],
    0.19,
    12,
    14,
    10
  );

  const clusterGeo = mergeGeometries([sidePipe1, sidePipe2], false);
  sidePipe1.dispose();
  sidePipe2.dispose();
  clusterGeo.computeVertexNormals();

  return { mainGeo, clusterGeo };
}

interface JungleFoliageProps {
  textures: ProceduralTextureSet;
}

interface TreeInstance {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  tint: THREE.Color;
}

interface RockInstance {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rotX: number;
  rotY: number;
  tint: THREE.Color;
}

function distPointToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function isClearOfLandmarks(x: number, z: number, mapId: MapId, seed: number, minPad = 7.5): boolean {
  const bundle = getMapBundle(mapId, seed);
  const rx = getRiverCenterX(z, mapId, seed);
  if (Math.abs(x - rx) < 13.5) return false;
  if (Math.abs(z - bundle.bridgeZ) < 6.8 && Math.abs(x - rx) < 22) return false;

  // Clear river fords so trees never obstruct approaches
  for (const fz of [bundle.northFordZ, bundle.southFordZ]) {
    const fx = getRiverCenterX(fz, mapId, seed);
    if (Math.abs(z - fz) < 6 && Math.abs(x - fx) < 18) return false;
  }

  if (Math.hypot(x - bundle.config.playerSpawn[0], z - bundle.config.playerSpawn[2]) < 11) return false;
  if (Math.hypot(x - bundle.config.aiSpawn[0], z - bundle.config.aiSpawn[2]) < 10) return false;
  if (Math.hypot(x - bundle.templePos[0], z - bundle.templePos[2]) < 18) return false;
  if (Math.hypot(x - bundle.guardian.position[0], z - bundle.guardian.position[2]) < 11) return false;

  for (const lm of bundle.landmarks) {
    if (Math.hypot(x - lm.x, z - lm.z) < 12) return false;
  }
  for (const cw of bundle.climbWalls) {
    if (Math.hypot(x - cw.position[0], z - cw.position[2]) < 7.5) return false;
  }
  for (const p of bundle.puzzles) {
    if (Math.hypot(x - p.position[0], z - p.position[2]) < 10) return false;
  }
  for (const s of bundle.secrets) {
    if (Math.hypot(x - s.position[0], z - s.position[2]) < 10) return false;
  }

  const zipClearance = Math.max(6.8, minPad);
  for (const zip of bundle.zipLines) {
    if (distPointToSegment2D(x, z, zip.start[0], zip.start[2], zip.end[0], zip.end[2]) < zipClearance) {
      return false;
    }
  }

  for (const t of bundle.treasures) {
    if (Math.hypot(x - t.position[0], z - t.position[2]) < minPad) return false;
  }
  for (const p of bundle.powerUps) {
    if (Math.hypot(x - p.position[0], z - p.position[2]) < 5.5) return false;
  }
  return true;
}

export const JungleFoliage: React.FC<JungleFoliageProps> = ({ textures }) => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const bundle = useMemo(() => getMapBundle(selectedMap, layoutSeed), [selectedMap, layoutSeed]);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const branchRef = useRef<THREE.InstancedMesh>(null);
  const canopyLowerRef = useRef<THREE.InstancedMesh>(null);
  const canopyUpperRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const biomeFeatureRef = useRef<THREE.InstancedMesh>(null);
  const biomeCapRef = useRef<THREE.InstancedMesh>(null);

  const windUniform = useMemo(() => ({ value: 0 }), []);

  const {
    trees,
    rocks,
    grasses,
    features,
    rockGeo,
    grassGeo,
    canopyMat,
    grassMat,
    cactusTexture,
    cactusGeos,
  } = useMemo(() => {
    const rng = createRng(202611 + selectedMap.length * 131 + selectedMap.charCodeAt(0) * 17 + (layoutSeed % 997) * 197);
    const treeList: TreeInstance[] = [];
    const rockList: RockInstance[] = [];
    const grassList: { x: number; y: number; z: number; s: number; r: number; c: THREE.Color }[] = [];
    const featureList: { x: number; y: number; z: number; s: number; rotY: number; tint: THREE.Color }[] = [];

    const foliagePalette = bundle.config.foliagePalette.map((hex) => new THREE.Color(hex));
    const targetTrees =
      selectedMap === 'desert' ? 0 : selectedMap === 'volcanic' ? 54 : selectedMap === 'frozen' ? 140 : selectedMap === 'ancient' ? 115 : 155;

    let attempts = 0;
    while (treeList.length < targetTrees && attempts < 2200) {
      attempts++;
      const x = (rng() - 0.5) * 232;
      const z = (rng() - 0.5) * 232;
      if (!isClearOfLandmarks(x, z, selectedMap, layoutSeed, 7.0)) continue;
      // In desert, cluster green oasis palms closer to river and keep sparse elsewhere
      if (selectedMap === 'desert') {
        const rx = getRiverCenterX(z, selectedMap, layoutSeed);
        if (Math.abs(x - rx) > 36 && rng() > 0.25) continue;
      }
      const y = getTerrainHeight(x, z, selectedMap, layoutSeed);
      const [, ny] = getTerrainNormal(x, z, 0.8, selectedMap, layoutSeed);
      if (y < WATER_LEVEL + 0.8 || ny < 0.82) continue;

      let tooClose = false;
      for (let i = 0; i < treeList.length; i++) {
        if (Math.hypot(x - treeList[i].x, z - treeList[i].z) < 6.4) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      treeList.push({
        x,
        y,
        z,
        scale: 0.85 + rng() * 0.65,
        rotY: rng() * Math.PI * 2,
        tint: foliagePalette[Math.floor(rng() * foliagePalette.length)].clone(),
      });
    }

    attempts = 0;
    while (rockList.length < 115 && attempts < 1800) {
      attempts++;
      const x = (rng() - 0.5) * 234;
      const z = (rng() - 0.5) * 234;
      if (!isClearOfLandmarks(x, z, selectedMap, layoutSeed, 5.2)) continue;
      const y = getTerrainHeight(x, z, selectedMap, layoutSeed);
      if (y < WATER_LEVEL - 1.5) continue;

      const baseScale = 0.75 + rng() * 1.65;
      const shade = 0.75 + rng() * 0.35;
      const tint =
        selectedMap === 'desert'
          ? new THREE.Color(shade * 1.2, shade * 0.84, shade * 0.52)
          : selectedMap === 'frozen'
            ? new THREE.Color(shade * 0.88, shade * 1.06, shade * 1.24)
            : selectedMap === 'volcanic'
              ? new THREE.Color(shade * 0.36, shade * 0.31, shade * 0.34)
              : selectedMap === 'ancient'
                ? new THREE.Color(shade * 0.9, shade * 0.94, shade * 0.88)
                : new THREE.Color(shade * 0.92, shade * 0.98, shade * 0.86);

      rockList.push({
        x,
        y: y - baseScale * 0.22,
        z,
        sx: baseScale * (0.85 + rng() * 0.45),
        sy: baseScale * (0.65 + rng() * 0.45),
        sz: baseScale * (0.85 + rng() * 0.45),
        rotX: rng() * 0.5,
        rotY: rng() * Math.PI * 2,
        tint,
      });
    }

    // Unique per-world natural formations (Cacti / Glacial Ice Spires / Obsidian Magma Pillars / Ancient Obelisks / Jungle Bushes)
    const featureCount =
      selectedMap === 'desert' ? (isSoftwareGl ? 55 : 85) : isSoftwareGl ? 36 : 58;
    attempts = 0;
    while (featureList.length < featureCount && attempts < 2200) {
      attempts++;
      const x = (rng() - 0.5) * 224;
      const z = (rng() - 0.5) * 224;
      if (!isClearOfLandmarks(x, z, selectedMap, layoutSeed, 6.2)) continue;
      const y = getTerrainHeight(x, z, selectedMap, layoutSeed);
      const [, ny] = getTerrainNormal(x, z, 0.8, selectedMap, layoutSeed);
      if (y < WATER_LEVEL + 0.7 || ny < 0.8) continue;
      const tint =
        selectedMap === 'desert'
          ? new THREE.Color().setHSL(0.24 + (rng() - 0.5) * 0.04, 0.38 + rng() * 0.14, 0.55 + rng() * 0.15)
          : selectedMap === 'frozen'
            ? new THREE.Color('#7dd3fc')
            : selectedMap === 'volcanic'
              ? new THREE.Color('#272226')
              : selectedMap === 'ancient'
                ? new THREE.Color('#9ca89e')
                : new THREE.Color(bundle.config.foliagePalette[Math.floor(rng() * bundle.config.foliagePalette.length)]);
      featureList.push({
        x,
        y,
        z,
        s: selectedMap === 'desert' ? 0.85 + rng() * 0.75 : 0.85 + rng() * 0.85,
        rotY: rng() * Math.PI * 2,
        tint,
      });
    }

    const grassCount = selectedMap === 'volcanic' ? 160 : selectedMap === 'desert' ? 190 : isSoftwareGl ? 360 : 620;
    attempts = 0;
    while (grassList.length < grassCount && attempts < 3500) {
      attempts++;
      const x = (rng() - 0.5) * 228;
      const z = (rng() - 0.5) * 228;
      if (!isClearOfLandmarks(x, z, selectedMap, layoutSeed, 4.2)) continue;
      const y = getTerrainHeight(x, z, selectedMap, layoutSeed);
      const [, ny] = getTerrainNormal(x, z, 0.8, selectedMap, layoutSeed);
      if (y < WATER_LEVEL + 0.4 || ny < 0.84) continue;
      const gc =
        selectedMap === 'desert'
          ? new THREE.Color('#c99d4b')
          : selectedMap === 'frozen'
            ? new THREE.Color('#cbe6f5')
            : selectedMap === 'volcanic'
              ? new THREE.Color('#ea580c')
              : foliagePalette[Math.floor(rng() * foliagePalette.length)].clone();
      grassList.push({
        x,
        y: y - 0.05,
        z,
        s: 0.75 + rng() * 0.85,
        r: rng() * Math.PI * 2,
        c: gc,
      });
    }

    const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const rPos = rockGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const disp = 0.88 + Math.sin(vx * 3.1 + vy * 2.7 + vz * 4.3) * 0.14;
      rPos.setXYZ(i, vx * disp, vy * disp, vz * disp);
    }
    rockGeo.computeVertexNormals();

    const blade1 = new THREE.ConeGeometry(0.42, 1.05, 4);
    blade1.translate(0, 0.5, 0);
    const grassGeo = blade1;

    const canopyMat = new THREE.MeshStandardMaterial({
      map: selectedMap === 'frozen' || selectedMap === 'volcanic' ? undefined : textures.leafAlpha,
      roughness: selectedMap === 'frozen' ? 0.55 : 0.78,
      metalness: 0.02,
    });
    canopyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniform;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float sway = sin(uTime * 1.6 + position.x * 0.8 + position.z * 0.8) * 0.11 * max(0.0, position.y);
          transformed.x += sway;
          `
        );
    };

    const grassMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: selectedMap === 'volcanic' ? '#ea580c' : '#000000',
      emissiveIntensity: selectedMap === 'volcanic' ? 0.65 : 0,
      roughness: 0.85,
      metalness: 0.0,
    });
    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniform;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float tipFactor = clamp(position.y, 0.0, 1.2);
          transformed.x += sin(uTime * 2.4 + position.z * 2.0) * 0.16 * tipFactor;
          `
        );
    };

    const cactusTexture = selectedMap === 'desert' ? createCactusTexture() : null;
    const cactusGeos = selectedMap === 'desert' ? buildDesertCactusGeometries() : null;

    return {
      trees: treeList,
      rocks: rockList,
      grasses: grassList,
      features: featureList,
      rockGeo,
      grassGeo,
      canopyMat,
      grassMat,
      cactusTexture,
      cactusGeos,
    };
  }, [textures, windUniform, selectedMap, layoutSeed, bundle]);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (trunkRef.current && branchRef.current && canopyLowerRef.current && canopyUpperRef.current) {
      trees.forEach((t, i) => {
        const isPalm = selectedMap === 'desert';
        const isCypress = selectedMap === 'ancient';
        const isVolcanic = selectedMap === 'volcanic';
        const isFrozen = selectedMap === 'frozen';

        dummy.position.set(t.x, t.y + 2.8 * t.scale, t.z);
        dummy.rotation.set(isPalm ? 0.12 : 0, t.rotY, isPalm ? 0.08 : 0);
        dummy.scale.set(
          t.scale * (isPalm ? 0.62 : 1.0),
          t.scale * (isPalm ? 1.15 : 1.0),
          t.scale * (isPalm ? 0.62 : 1.0)
        );
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(
          t.x + Math.cos(t.rotY) * 0.6 * t.scale,
          t.y + 4.7 * t.scale,
          t.z + Math.sin(t.rotY) * 0.6 * t.scale
        );
        dummy.rotation.set(isVolcanic ? 0.55 : 0.35, t.rotY, isVolcanic ? 0.48 : 0.28);
        dummy.scale.set(t.scale * 0.8, t.scale * 0.8, t.scale * 0.8);
        dummy.updateMatrix();
        branchRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, t.y + (isPalm ? 6.2 : 5.6) * t.scale, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        const sx = isVolcanic ? 0.22 : isPalm ? 1.45 : isCypress ? 0.68 : 1.15;
        const sy = isVolcanic ? 0.22 : isPalm ? 0.26 : isCypress ? 1.45 : 0.72;
        dummy.scale.set(t.scale * sx, t.scale * sy, t.scale * sx);
        dummy.updateMatrix();
        canopyLowerRef.current!.setMatrixAt(i, dummy.matrix);
        canopyLowerRef.current!.setColorAt(i, isVolcanic ? new THREE.Color('#241c1f') : t.tint);

        dummy.position.set(t.x, t.y + (isPalm ? 6.65 : isFrozen ? 7.6 : 7.2) * t.scale, t.z);
        dummy.rotation.set(0, t.rotY + 0.7, 0);
        const ux = isVolcanic ? 0.16 : isPalm ? 1.05 : isCypress ? 0.45 : 0.85;
        const uy = isVolcanic ? 0.16 : isPalm ? 0.24 : isCypress ? 1.3 : 0.68;
        dummy.scale.set(t.scale * ux, t.scale * uy, t.scale * ux);
        dummy.updateMatrix();
        canopyUpperRef.current!.setMatrixAt(i, dummy.matrix);
        canopyUpperRef.current!.setColorAt(
          i,
          isFrozen
            ? new THREE.Color('#e6f4fc')
            : isVolcanic
              ? new THREE.Color('#1c1518')
              : t.tint.clone().offsetHSL(0.02, 0.04, 0.05)
        );
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      branchRef.current.instanceMatrix.needsUpdate = true;
      canopyLowerRef.current.instanceMatrix.needsUpdate = true;
      canopyUpperRef.current.instanceMatrix.needsUpdate = true;
      if (canopyLowerRef.current.instanceColor) canopyLowerRef.current.instanceColor.needsUpdate = true;
      if (canopyUpperRef.current.instanceColor) canopyUpperRef.current.instanceColor.needsUpdate = true;
      trunkRef.current.computeBoundingSphere();
      branchRef.current.computeBoundingSphere();
      canopyLowerRef.current.computeBoundingSphere();
      canopyUpperRef.current.computeBoundingSphere();
    }

    if (rockRef.current) {
      rocks.forEach((r, i) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(r.rotX, r.rotY, 0);
        dummy.scale.set(r.sx, r.sy, r.sz);
        dummy.updateMatrix();
        rockRef.current!.setMatrixAt(i, dummy.matrix);
        rockRef.current!.setColorAt(i, r.tint);
      });
      rockRef.current.instanceMatrix.needsUpdate = true;
      if (rockRef.current.instanceColor) rockRef.current.instanceColor.needsUpdate = true;
      rockRef.current.computeBoundingSphere();
    }

    if (grassRef.current) {
      grasses.forEach((g, i) => {
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(0.08, g.r, 0);
        dummy.scale.set(g.s, g.s, g.s);
        dummy.updateMatrix();
        grassRef.current!.setMatrixAt(i, dummy.matrix);
        grassRef.current!.setColorAt(i, g.c);
      });
      grassRef.current.instanceMatrix.needsUpdate = true;
      if (grassRef.current.instanceColor) grassRef.current.instanceColor.needsUpdate = true;
      grassRef.current.computeBoundingSphere();
    }

    if (biomeFeatureRef.current && biomeCapRef.current) {
      features.forEach((f, i) => {
        if (selectedMap === 'desert') {
          // Composite cactus clusters are bottom-center pivoted at y = 0
          dummy.position.set(f.x, f.y - 0.12, f.z);
          dummy.rotation.set(0, f.rotY, 0);
          dummy.scale.set(f.s, f.s * 1.15, f.s);
          dummy.updateMatrix();
          biomeFeatureRef.current!.setMatrixAt(i, dummy.matrix);
          biomeFeatureRef.current!.setColorAt(i, f.tint);

          dummy.position.set(f.x, f.y - 0.12, f.z);
          dummy.rotation.set(0, f.rotY + 1.1, 0);
          dummy.scale.set(f.s, f.s * (0.95 + (i % 3) * 0.15), f.s);
          dummy.updateMatrix();
          biomeCapRef.current!.setMatrixAt(i, dummy.matrix);
          biomeCapRef.current!.setColorAt(i, f.tint);
        } else {
          const hMult = selectedMap === 'ancient' ? 2.4 : selectedMap === 'volcanic' ? 2.1 : selectedMap === 'frozen' ? 1.85 : 0.75;
          dummy.position.set(f.x, f.y + 1.0 * f.s * hMult, f.z);
          dummy.rotation.set(selectedMap === 'volcanic' ? 0.14 : 0, f.rotY, selectedMap === 'frozen' ? 0.1 : 0);
          dummy.scale.set(f.s, f.s * hMult, f.s);
          dummy.updateMatrix();
          biomeFeatureRef.current!.setMatrixAt(i, dummy.matrix);
          biomeFeatureRef.current!.setColorAt(i, f.tint);

          // Secondary part (ice crystal shard / magma core / golden obelisk cap / jungle fern crown)
          dummy.position.set(
            f.x,
            f.y + (selectedMap === 'ancient' ? 4.4 * f.s : 1.15 * f.s),
            f.z
          );
          dummy.rotation.set(0, f.rotY + 0.5, 0);
          dummy.scale.set(
            f.s * (selectedMap === 'ancient' ? 0.55 : 0.68),
            f.s * (selectedMap === 'frozen' ? 1.4 : 0.85),
            f.s * (selectedMap === 'ancient' ? 0.55 : 0.68)
          );
          dummy.updateMatrix();
          biomeCapRef.current!.setMatrixAt(i, dummy.matrix);
        }
      });
      biomeFeatureRef.current.instanceMatrix.needsUpdate = true;
      biomeCapRef.current.instanceMatrix.needsUpdate = true;
      if (biomeFeatureRef.current.instanceColor) biomeFeatureRef.current.instanceColor.needsUpdate = true;
      if (biomeCapRef.current.instanceColor) biomeCapRef.current.instanceColor.needsUpdate = true;
      biomeFeatureRef.current.computeBoundingSphere();
      biomeCapRef.current.computeBoundingSphere();
    }
  }, [trees, rocks, grasses, features, selectedMap]);

  useEffect(() => {
    return () => {
      rockGeo.dispose();
      grassGeo.dispose();
      canopyMat.dispose();
      grassMat.dispose();
      cactusTexture?.dispose();
      cactusGeos?.mainGeo.dispose();
      cactusGeos?.clusterGeo.dispose();
    };
  }, [rockGeo, grassGeo, canopyMat, grassMat, cactusTexture, cactusGeos]);

  useFrame((state) => {
    if (useGameStore.getState().phase === 'paused') return;
    windUniform.value = state.clock.elapsedTime;
  });

  const isPine = selectedMap === 'frozen' || selectedMap === 'ancient';

  return (
    <group name="jungle-foliage">
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.58, 5.8, 8]} />
        <meshStandardMaterial
          map={textures.barkColor}
          color={
            selectedMap === 'volcanic'
              ? '#241d20'
              : selectedMap === 'desert'
                ? '#c79d63'
                : selectedMap === 'frozen'
                  ? '#5b4e48'
                  : '#ffffff'
          }
          roughness={0.92}
          metalness={0.02}
        />
      </instancedMesh>

      <instancedMesh ref={branchRef} args={[undefined, undefined, trees.length]} castShadow>
        <cylinderGeometry args={[0.14, 0.24, 2.6, 6]} />
        <meshStandardMaterial
          map={textures.barkColor}
          color={selectedMap === 'volcanic' ? '#241d20' : '#ffffff'}
          roughness={0.92}
        />
      </instancedMesh>

      <instancedMesh
        ref={canopyLowerRef}
        args={[undefined, canopyMat, trees.length]}
        castShadow
        receiveShadow
      >
        {isPine ? <coneGeometry args={[2.8, 4.2, 7]} /> : <dodecahedronGeometry args={[2.9, 1]} />}
      </instancedMesh>

      <instancedMesh
        ref={canopyUpperRef}
        args={[undefined, canopyMat, trees.length]}
        castShadow
        receiveShadow
      >
        {isPine ? <coneGeometry args={[2.1, 3.6, 7]} /> : <dodecahedronGeometry args={[2.3, 1]} />}
      </instancedMesh>

      <RigidBody type="fixed" colliders={false}>
        {trees.map((t, i) => (
          <CylinderCollider
            key={`tc-${i}`}
            args={[2.8 * t.scale, 0.48 * t.scale]}
            position={[t.x, t.y + 2.8 * t.scale, t.z]}
          />
        ))}
      </RigidBody>

      <instancedMesh
        ref={rockRef}
        args={[rockGeo, undefined, rocks.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.rockColor}
          bumpMap={textures.rockBump}
          bumpScale={0.08}
          roughness={selectedMap === 'frozen' ? 0.55 : 0.9}
          metalness={selectedMap === 'volcanic' ? 0.14 : 0.05}
        />
      </instancedMesh>

      <RigidBody type="fixed" colliders={false}>
        {rocks.map((r, i) => (
          <BallCollider
            key={`rc-${i}`}
            args={[Math.max(r.sx, r.sz) * 0.72]}
            position={[r.x, r.y + r.sy * 0.3, r.z]}
          />
        ))}
      </RigidBody>

      {/* Unique Per-World Biome Landmarks (Realistic Saguaro Cacti / Glacial Crystals / Obsidian Spires / Ancient Obelisks / Ferns) */}
      <instancedMesh
        key={`bf-${selectedMap}-${features.length}`}
        ref={biomeFeatureRef}
        args={[selectedMap === 'desert' && cactusGeos ? cactusGeos.mainGeo : undefined, undefined, features.length]}
        castShadow
        receiveShadow
      >
        {selectedMap === 'desert' ? null : selectedMap === 'frozen' ? (
          <octahedronGeometry args={[0.68, 0]} />
        ) : selectedMap === 'volcanic' ? (
          <coneGeometry args={[0.72, 2.2, 5]} />
        ) : selectedMap === 'ancient' ? (
          <cylinderGeometry args={[0.42, 0.56, 2.0, 6]} />
        ) : (
          <dodecahedronGeometry args={[0.95, 0]} />
        )}
        <meshStandardMaterial
          color="#ffffff"
          map={
            selectedMap === 'desert' && cactusTexture
              ? cactusTexture
              : selectedMap === 'ancient' || selectedMap === 'volcanic'
                ? textures.stoneRuinColor
                : undefined
          }
          roughness={selectedMap === 'frozen' ? 0.16 : 0.82}
          metalness={selectedMap === 'frozen' ? 0.18 : 0.04}
        />
      </instancedMesh>

      <instancedMesh
        key={`bc-${selectedMap}-${features.length}`}
        ref={biomeCapRef}
        args={[selectedMap === 'desert' && cactusGeos ? cactusGeos.clusterGeo : undefined, undefined, features.length]}
        castShadow
        receiveShadow
      >
        {selectedMap === 'desert' ? null : selectedMap === 'frozen' ? (
          <octahedronGeometry args={[0.48, 0]} />
        ) : selectedMap === 'volcanic' ? (
          <octahedronGeometry args={[0.46, 0]} />
        ) : selectedMap === 'ancient' ? (
          <octahedronGeometry args={[0.5, 0]} />
        ) : (
          <coneGeometry args={[0.8, 0.9, 6]} />
        )}
        <meshStandardMaterial
          color={
            selectedMap === 'desert'
              ? '#ffffff'
              : selectedMap === 'frozen'
                ? '#bae6fd'
                : selectedMap === 'volcanic'
                  ? '#f97316'
                  : selectedMap === 'ancient'
                    ? '#fbbf24'
                    : '#34d399'
          }
          map={selectedMap === 'desert' && cactusTexture ? cactusTexture : undefined}
          emissive={
            selectedMap === 'volcanic'
              ? '#ea580c'
              : selectedMap === 'frozen'
                ? '#0284c7'
                : selectedMap === 'ancient'
                  ? '#a855f7'
                  : '#000000'
          }
          emissiveIntensity={selectedMap === 'volcanic' ? 1.45 : selectedMap === 'frozen' ? 0.55 : selectedMap === 'ancient' ? 0.65 : 0}
          roughness={selectedMap === 'frozen' ? 0.15 : 0.8}
          metalness={selectedMap === 'ancient' ? 0.7 : 0.05}
        />
      </instancedMesh>

      <RigidBody type="fixed" colliders={false}>
        {features.map((f, i) => (
          <CylinderCollider
            key={`bf-${i}`}
            args={[1.2 * f.s, 0.65 * f.s]}
            position={[f.x, f.y + 1.2 * f.s, f.z]}
          />
        ))}
      </RigidBody>

      <instancedMesh ref={grassRef} args={[grassGeo, grassMat, grasses.length]} receiveShadow />
    </group>
  );
};
