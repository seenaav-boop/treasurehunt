import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getRiverCenterX, getTerrainHeight, WATER_LEVEL } from '@/src/world/terrain/terrainMath';
import { ProceduralTextureSet } from '@/src/utils/textures';
import { useGameStore } from '@/src/game/store/useGameStore';
import { RigidBody, BallCollider } from '@react-three/rapier';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { isSoftwareGl } from '@/src/utils/glDetect';
import { MapId } from '@/src/types/game';

interface RiverAndWaterfallProps {
  textures: ProceduralTextureSet;
}

const SPLASH_DROPLET_COUNT = isSoftwareGl ? 48 : 96;
const BASE_MIST_COUNT = isSoftwareGl ? 14 : 26;

function seededNoise(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function createFlowTexture(baseHex: string, mapId: MapId): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const isLava = mapId === 'volcanic';
  const isFrozen = mapId === 'frozen';

  const baseColor = new THREE.Color(baseHex);
  const darkColor = baseColor.clone().multiplyScalar(isLava ? 0.45 : 0.72);
  const brightColor = baseColor.clone().lerp(new THREE.Color(isLava ? '#fef08a' : '#e0f7ff'), 0.55);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Seamless longitudinal flow bands so current direction is unmistakable
  for (let i = 0; i < 16; i++) {
    const x = seededNoise(i + 1) * size;
    const w = 18 + seededNoise(i + 20) * 42;
    const grad = ctx.createLinearGradient(x - w, 0, x + w, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(
      0.5,
      isLava
        ? `rgba(${Math.round(darkColor.r * 255)}, ${Math.round(darkColor.g * 255)}, ${Math.round(darkColor.b * 255)}, 0.52)`
        : `rgba(${Math.round(darkColor.r * 255)}, ${Math.round(darkColor.g * 255)}, ${Math.round(darkColor.b * 255)}, 0.28)`
    );
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - w, 0, w * 2, size);
    if (x - w < 0) ctx.fillRect(x - w + size, 0, w * 2, size);
    if (x + w > size) ctx.fillRect(x - w - size, 0, w * 2, size);
  }

  // Seamless bright current ribbons & foam streaks wrapping at y=0 and y=size
  const streakCount = isFrozen ? 55 : 95;
  for (let i = 0; i < streakCount; i++) {
    const x = seededNoise(i * 3 + 7) * size;
    const y = seededNoise(i * 5 + 13) * size;
    const len = 48 + seededNoise(i * 7 + 19) * 115;
    const width = 2.0 + seededNoise(i * 11 + 23) * 4.5;
    const alpha = isLava
      ? 0.42 + seededNoise(i * 13 + 31) * 0.4
      : isFrozen
        ? 0.22 + seededNoise(i * 13 + 31) * 0.22
        : 0.24 + seededNoise(i * 13 + 31) * 0.3;

    const r = Math.round(brightColor.r * 255);
    const g = Math.round(brightColor.g * 255);
    const b = Math.round(brightColor.b * 255);

    for (const dy of [0, -size, size]) {
      const sy = y + dy;
      if (sy + len < 0 || sy > size) continue;
      const gStreak = ctx.createLinearGradient(0, sy, 0, sy + len);
      gStreak.addColorStop(0, `rgba(${r},${g},${b},0)`);
      gStreak.addColorStop(0.35, `rgba(${r},${g},${b},${alpha})`);
      gStreak.addColorStop(0.75, `rgba(255,255,255,${alpha * 0.85})`);
      gStreak.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.strokeStyle = gStreak;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, sy);
      ctx.bezierCurveTo(
        x + Math.sin(i) * 8,
        sy + len * 0.33,
        x - Math.sin(i) * 8,
        sy + len * 0.66,
        x,
        sy + len
      );
      ctx.stroke();
    }
  }

  // Subtle chevron wave crests to make forward flow direction visually pop
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 40; i++) {
    const x = seededNoise(i * 17 + 41) * size;
    const y = seededNoise(i * 19 + 47) * size;
    const halfSpan = 10 + seededNoise(i * 23 + 53) * 16;
    const depth = 6 + seededNoise(i * 29 + 59) * 8;
    const crestAlpha = isLava ? 0.35 : 0.26;
    ctx.strokeStyle = isLava
      ? `rgba(254, 240, 138, ${crestAlpha})`
      : `rgba(235, 251, 255, ${crestAlpha})`;
    for (const dy of [0, -size, size]) {
      const cy = y + dy;
      if (cy + depth < -10 || cy - depth > size + 10) continue;
      ctx.beginPath();
      ctx.moveTo(x - halfSpan, cy - depth);
      ctx.quadraticCurveTo(x, cy + depth, x + halfSpan, cy - depth);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(2.5, 16);
  tex.needsUpdate = true;
  return tex;
}

function createWaterfallTexture(baseHex: string, mapId: MapId): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const isLava = mapId === 'volcanic';
  const isFrozen = mapId === 'frozen';

  const baseColor = new THREE.Color(baseHex);
  const deepColor = baseColor.clone().multiplyScalar(isLava ? 0.6 : 0.78);
  const brightColor = baseColor.clone().lerp(new THREE.Color(isLava ? '#fef08a' : '#ffffff'), 0.72);

  const bgGrad = ctx.createLinearGradient(0, 0, size, 0);
  bgGrad.addColorStop(0, `#${deepColor.getHexString()}`);
  bgGrad.addColorStop(0.5, `#${baseColor.getHexString()}`);
  bgGrad.addColorStop(1, `#${deepColor.getHexString()}`);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine vertical falling water threads & whitewater streaks
  const threadCount = isFrozen ? 110 : 185;
  for (let i = 0; i < threadCount; i++) {
    const x = seededNoise(i * 5 + 11) * size;
    const y = seededNoise(i * 7 + 19) * size;
    const len = 65 + seededNoise(i * 11 + 29) * 165;
    const width = 1.2 + seededNoise(i * 13 + 37) * 3.8;
    const alpha = (isFrozen ? 0.25 : 0.32) + seededNoise(i * 17 + 43) * 0.42;

    const r = Math.round(brightColor.r * 255);
    const g = Math.round(brightColor.g * 255);
    const b = Math.round(brightColor.b * 255);

    for (const dy of [0, -size, size]) {
      const sy = y + dy;
      if (sy + len < 0 || sy > size) continue;
      const gStreak = ctx.createLinearGradient(0, sy, 0, sy + len);
      gStreak.addColorStop(0, `rgba(${r},${g},${b},0)`);
      gStreak.addColorStop(0.25, `rgba(${r},${g},${b},${alpha * 0.7})`);
      gStreak.addColorStop(0.65, `rgba(255,255,255,${alpha})`);
      gStreak.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.strokeStyle = gStreak;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, sy);
      ctx.lineTo(x + (seededNoise(i * 3 + 1) - 0.5) * 4, sy + len);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftSplashTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.32, 'rgba(235, 250, 255, 0.72)');
  grad.addColorStop(0.7, 'rgba(210, 244, 255, 0.22)');
  grad.addColorStop(1, 'rgba(210, 244, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a realistic curved parabolic waterfall spillway mesh that begins in the
 * upper cliff gorge, arches gracefully over the rock crest, and plunges directly into the river.
 */
function buildWaterfallGeometry(wfX: number, offsetForward = 0): THREE.BufferGeometry {
  const segsX = 28;
  const segsT = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const fallTs: number[] = [];
  const indices: number[] = [];

  const yTop = 11.25;
  const yLip = 10.8;
  const yBottom = WATER_LEVEL - 0.85;

  for (let it = 0; it <= segsT; it++) {
    const t = it / segsT;
    let centerY: number;
    let centerZ: number;
    let width: number;
    let foldAmp: number;

    if (t <= 0.25) {
      // Upper rocky stream smoothly rounding over the cliff lip
      const s = t / 0.25;
      const lipRound = s * s;
      centerY = yTop - lipRound * (yTop - yLip);
      centerZ = -104.2 + s * 8.6;
      width = 9.0 - Math.sin(s * Math.PI) * 0.4;
      foldAmp = 0.08 * s;
    } else {
      // Gravity-accelerated parabolic cascade plunging into the river pool
      const s = (t - 0.25) / 0.75;
      centerY = yLip - (yLip - yBottom) * (0.28 * s + 0.72 * s * s);
      centerZ = -95.6 + 6.4 * Math.pow(s, 0.72);
      width = 8.6 + s * 2.2;
      foldAmp = 0.28 * Math.sin(s * Math.PI);
    }

    for (let ix = 0; ix <= segsX; ix++) {
      const tx = ix / segsX;
      const normX = (tx - 0.5) * 2; // -1 .. +1
      const x = wfX + normX * (width * 0.5);

      // Subtle volumetric curtain folds + natural side wrap back into the flanking rocks
      const curtainFold =
        Math.sin(tx * Math.PI * 5.0) * foldAmp +
        Math.cos(tx * Math.PI * 9.0) * (foldAmp * 0.35);
      const sideWrap = -Math.pow(normX, 2) * 0.65 * Math.sin(t * Math.PI);
      const z = centerZ + curtainFold + sideWrap + offsetForward * Math.sin(t * Math.PI);

      // Slightly bow crest center lower where water cuts rock channel
      const ledgeDip = -0.14 * (1 - normX * normX) * (t < 0.35 ? 1 : 0.4);
      const y = centerY + ledgeDip;

      positions.push(x, y, z);
      uvs.push(tx, t * 2.2);
      fallTs.push(t);
    }
  }

  const row = segsX + 1;
  for (let it = 0; it < segsT; it++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = it * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aFallT', new THREE.Float32BufferAttribute(fallTs, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export const RiverAndWaterfall: React.FC<RiverAndWaterfallProps> = ({ textures }) => {
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const bundle = getMapBundle(selectedMap, layoutSeed);
  const splashPointsRef = useRef<THREE.Points>(null);
  const mistPointsRef = useRef<THREE.Points>(null);
  const waterTimeUniform = useMemo(() => ({ value: 0 }), []);

  const isLava = selectedMap === 'volcanic';
  const isFrozen = selectedMap === 'frozen';

  const wfX = getRiverCenterX(-92, selectedMap, layoutSeed);
  // Exact Z where waterfall parabola crosses WATER_LEVEL (-1.35)
  const impactZ = -89.4;

  const { riverGeo, waterDepths, baseY } = useMemo(() => {
    const segsZ = 150;
    const segsX = 28;
    const halfWidth = 14.5;
    const zMin = -95;
    const zMax = 140;

    const positions: number[] = [];
    const uvs: number[] = [];
    const depths: number[] = [];
    const indices: number[] = [];

    for (let iz = 0; iz <= segsZ; iz++) {
      const tz = iz / segsZ;
      const z = zMin + tz * (zMax - zMin);
      const cx = getRiverCenterX(z, selectedMap, layoutSeed);
      const extraWidth = z < -74 ? 3.5 : 0;

      for (let ix = 0; ix <= segsX; ix++) {
        const tx = ix / segsX;
        const x = cx + (tx - 0.5) * 2 * (halfWidth + extraWidth);
        const terrainY = getTerrainHeight(x, z, selectedMap, layoutSeed);
        const depth = Math.max(-2.0, WATER_LEVEL - terrainY);
        positions.push(x, WATER_LEVEL, z);
        uvs.push(tx * 2, tz * 14);
        depths.push(depth);
      }
    }

    const row = segsX + 1;
    for (let iz = 0; iz < segsZ; iz++) {
      for (let ix = 0; ix < segsX; ix++) {
        const a = iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const depthAttr = new Float32Array(depths);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('aWaterDepth', new THREE.Float32BufferAttribute(depthAttr, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return { riverGeo: geo, waterDepths: depthAttr, baseY: WATER_LEVEL };
  }, [selectedMap, layoutSeed]);

  const { wfMainGeo, wfVeilGeo } = useMemo(() => {
    return {
      wfMainGeo: buildWaterfallGeometry(wfX, 0),
      wfVeilGeo: buildWaterfallGeometry(wfX, 0.24),
    };
  }, [wfX]);

  const {
    riverFlowMap,
    waterfallFlowMap,
    waterfallVeilMap,
    riverNormalMap,
    waterfallNormalMap,
    splashTex,
  } = useMemo(() => {
    const rf = createFlowTexture(bundle.config.waterColor, selectedMap);
    rf.repeat.set(1.5, 2.2);

    const wf = createWaterfallTexture(bundle.config.waterColor, selectedMap);
    wf.repeat.set(1.3, 1.8);

    const wv = wf.clone();
    wv.wrapS = THREE.RepeatWrapping;
    wv.wrapT = THREE.RepeatWrapping;
    wv.repeat.set(1.8, 2.3);
    wv.needsUpdate = true;

    const rn = textures.waterNormal.clone();
    rn.wrapS = THREE.RepeatWrapping;
    rn.wrapT = THREE.RepeatWrapping;
    rn.repeat.set(5, 16);
    rn.needsUpdate = true;

    const wn = textures.waterNormal.clone();
    wn.wrapS = THREE.RepeatWrapping;
    wn.wrapT = THREE.RepeatWrapping;
    wn.repeat.set(2.5, 4.5);
    wn.needsUpdate = true;

    const st = createSoftSplashTexture();

    return {
      riverFlowMap: rf,
      waterfallFlowMap: wf,
      waterfallVeilMap: wv,
      riverNormalMap: rn,
      waterfallNormalMap: wn,
      splashTex: st,
    };
  }, [bundle.config.waterColor, selectedMap, textures.waterNormal]);

  const riverMaterial = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      map: riverFlowMap,
      color: '#ffffff',
      emissive: isLava ? '#ea580c' : '#082f49',
      emissiveMap: isLava ? riverFlowMap : undefined,
      emissiveIntensity: isLava ? 1.15 : 0.16,
      roughness: isLava ? 0.35 : 0.08,
      metalness: isLava ? 0.05 : 0.18,
      clearcoat: isLava ? 0.15 : 1.0,
      clearcoatRoughness: 0.05,
      sheen: isLava ? 0 : 0.65,
      sheenColor: isFrozen ? '#e0f2fe' : '#bae6fd',
      envMapIntensity: isLava ? 0.8 : 1.45,
      normalMap: riverNormalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      transparent: !isLava,
      opacity: isLava ? 1.0 : 0.88,
      depthWrite: isLava,
    });

    mat.customProgramCacheKey = () => (isLava ? 'river-lava-v1' : 'river-water-shoreline-v1');
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = waterTimeUniform;
      shader.vertexShader =
        `attribute float aWaterDepth;\nvarying float vWaterDepth;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vWaterDepth = aWaterDepth;
          `
        );

      if (!isLava) {
        shader.fragmentShader =
          `varying float vWaterDepth;\nuniform float uWaterTime;\n` +
          shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `
            float shoreFade = smoothstep(-0.02, 0.44, vWaterDepth);
            gl_FragColor.a *= shoreFade;
            float depthTint = smoothstep(0.28, 2.8, vWaterDepth);
            gl_FragColor.rgb = mix(gl_FragColor.rgb * 1.08, gl_FragColor.rgb * 0.76, depthTint);
            float foamBand = smoothstep(0.0, 0.14, vWaterDepth) * (1.0 - smoothstep(0.18, 0.56, vWaterDepth));
            float foamRipple = 0.5 + 0.5 * sin(vWaterDepth * 26.0 - uWaterTime * 3.2);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.86, 0.96, 1.0), foamBand * (0.28 + 0.28 * foamRipple));
            #include <dithering_fragment>
            `
          );
      }
    };
    return mat;
  }, [riverFlowMap, riverNormalMap, isLava, isFrozen, waterTimeUniform]);

  const waterfallMaterial = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      map: waterfallFlowMap,
      color: isLava ? '#fed7aa' : isFrozen ? '#e0f2fe' : '#e6fbff',
      emissive: isLava ? '#ea580c' : bundle.config.waterColor,
      emissiveIntensity: isLava ? 1.15 : 0.22,
      roughness: isFrozen ? 0.08 : 0.1,
      metalness: 0.06,
      clearcoat: isLava ? 0.15 : 0.95,
      clearcoatRoughness: 0.06,
      normalMap: waterfallNormalMap,
      normalScale: new THREE.Vector2(0.55, 0.85),
      transparent: true,
      opacity: isLava ? 0.96 : 0.88,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    mat.customProgramCacheKey = () => (isLava ? 'wf-main-lava-v2' : 'wf-main-water-v2');
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = waterTimeUniform;
      shader.vertexShader =
        `attribute float aFallT;\nvarying float vFallT;\nvarying vec2 vWfUv;\nuniform float uWaterTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vFallT = aFallT;
          vWfUv = uv;
          float midMask = sin(aFallT * 3.14159);
          transformed.z += sin(aFallT * 18.0 - uWaterTime * 10.5 + uv.x * 16.0) * 0.075 * midMask;
          `
        );

      shader.fragmentShader =
        `varying float vFallT;\nvarying vec2 vWfUv;\nuniform float uWaterTime;\n` +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          float edgeFade = smoothstep(0.0, 0.20, vWfUv.x) * smoothstep(1.0, 0.80, vWfUv.x);
          float topFade = smoothstep(0.0, 0.08, vFallT);
          float bottomFade = 1.0 - smoothstep(0.95, 1.0, vFallT);
          float streamA = 0.5 + 0.5 * sin(vWfUv.x * 34.0 + sin(vFallT * 12.0 - uWaterTime * 6.5) * 1.4);
          float streamB = 0.5 + 0.5 * sin(vWfUv.x * 74.0 - uWaterTime * 2.4 + vFallT * 26.0);
          float aeration = smoothstep(0.18, 0.92, vFallT) * (0.28 + 0.42 * streamA + 0.25 * streamB);
          vec3 foamTint = ${isLava ? 'vec3(1.0, 0.92, 0.58)' : 'vec3(0.92, 0.98, 1.0)'};
          gl_FragColor.rgb = mix(gl_FragColor.rgb, foamTint, aeration * 0.62);
          gl_FragColor.a *= edgeFade * topFade * bottomFade * (0.72 + 0.28 * aeration);
          #include <dithering_fragment>
          `
        );
    };
    return mat;
  }, [waterfallFlowMap, waterfallNormalMap, bundle.config.waterColor, isLava, isFrozen, waterTimeUniform]);

  const waterfallVeilMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: waterfallVeilMap,
      color: isLava ? '#fef08a' : '#f4fcff',
      emissive: isLava ? '#f97316' : '#7dd3fc',
      emissiveIntensity: isLava ? 0.75 : 0.24,
      roughness: 0.35,
      transparent: true,
      opacity: isLava ? 0.5 : 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    mat.customProgramCacheKey = () => (isLava ? 'wf-veil-lava-v2' : 'wf-veil-water-v2');
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = waterTimeUniform;
      shader.vertexShader =
        `attribute float aFallT;\nvarying float vFallT;\nvarying vec2 vWfUv;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vFallT = aFallT;
          vWfUv = uv;
          `
        );

      shader.fragmentShader =
        `varying float vFallT;\nvarying vec2 vWfUv;\nuniform float uWaterTime;\n` +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          float edgeFade = smoothstep(0.04, 0.26, vWfUv.x) * smoothstep(0.96, 0.74, vWfUv.x);
          float crestFade = smoothstep(0.14, 0.48, vFallT);
          float bottomFade = 1.0 - smoothstep(0.93, 1.0, vFallT);
          float wisp = 0.5 + 0.5 * sin(vWfUv.x * 48.0 + vFallT * 28.0 - uWaterTime * 9.0);
          gl_FragColor.a *= edgeFade * crestFade * bottomFade * (0.45 + 0.55 * wisp);
          #include <dithering_fragment>
          `
        );
    };
    return mat;
  }, [waterfallVeilMap, isLava, waterTimeUniform]);

  // Delicate, realistic plunge splash foam & expanding river ripple shader (NO hard donut ring)
  const plungeSplashMaterial = useMemo(() => {
    const foamCol = isLava
      ? new THREE.Color('#fed7aa')
      : isFrozen
        ? new THREE.Color('#e0f7ff')
        : new THREE.Color('#eefaff');
    const rippleCol = isLava
      ? new THREE.Color('#fb923c')
      : new THREE.Color('#bae6fd');

    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: waterTimeUniform,
        uFoamColor: { value: foamCol },
        uRippleColor: { value: rippleCol },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uFoamColor;
        uniform vec3 uRippleColor;
        varying vec2 vUv;

        void main() {
          // Elliptical coordinates matching waterfall width along X and plunge spread along Z
          vec2 p = (vUv - vec2(0.5)) * 2.0;
          p.x *= 0.78;
          p.y *= 1.32;
          float r = length(p);
          if (r > 1.0) discard;

          float ang = atan(p.y, p.x);
          float wobble = sin(ang * 7.0 + uTime * 3.8) * 0.045 + cos(ang * 13.0 - uTime * 5.2) * 0.025;
          float rw = max(0.0, r + wobble);

          // Soft organic churning foam right where falling water meets the river
          float foamCore = (1.0 - smoothstep(0.08, 0.48, rw));
          float foamNoise = 0.65 + 0.35 * sin(rw * 28.0 - uTime * 7.5 + sin(ang * 5.0) * 1.6);
          float foamAlpha = foamCore * foamNoise * 0.58;

          // Subtle concentric ripples radiating smoothly outward into river
          float ringPhase = fract(rw * 2.4 - uTime * 0.85);
          float ripple = smoothstep(0.0, 0.2, ringPhase) * (1.0 - smoothstep(0.25, 0.72, ringPhase));
          float rippleFade = smoothstep(0.18, 0.38, rw) * (1.0 - smoothstep(0.45, 0.96, rw));
          float rippleAlpha = ripple * rippleFade * 0.24;

          float totalAlpha = clamp(foamAlpha + rippleAlpha, 0.0, 0.68);
          vec3 col = mix(uRippleColor, uFoamColor, foamAlpha / max(0.001, totalAlpha));

          gl_FragColor = vec4(col, totalAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
    });
  }, [isLava, isFrozen, waterTimeUniform]);

  // Little splash droplets & subtle base mist Points geometries
  const { splashGeo, splashSeeds, mistGeo, mistSeeds } = useMemo(() => {
    const sGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array(SPLASH_DROPLET_COUNT * 3);
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const sSeeds: {
      xOff: number;
      zOff: number;
      vx: number;
      vy: number;
      vz: number;
      dur: number;
      phase: number;
    }[] = [];
    for (let i = 0; i < SPLASH_DROPLET_COUNT; i++) {
      const rx = (seededNoise(i * 3 + 1) - 0.5) * 9.0;
      const rz = (seededNoise(i * 5 + 2) - 0.5) * 1.6;
      const outDir = Math.sign(rx || 1);
      sSeeds.push({
        xOff: rx,
        zOff: rz,
        vx: outDir * (0.4 + seededNoise(i * 7 + 3) * 1.4),
        vy: 2.0 + seededNoise(i * 11 + 4) * 2.5,
        vz: 0.6 + seededNoise(i * 13 + 5) * 2.1,
        dur: 0.55 + seededNoise(i * 17 + 6) * 0.45,
        phase: seededNoise(i * 19 + 7),
      });
    }

    const mGeo = new THREE.BufferGeometry();
    const mPos = new Float32Array(BASE_MIST_COUNT * 3);
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    const mSeeds: {
      xOff: number;
      zOff: number;
      speed: number;
      phase: number;
      driftX: number;
      driftZ: number;
    }[] = [];
    for (let i = 0; i < BASE_MIST_COUNT; i++) {
      mSeeds.push({
        xOff: (seededNoise(i * 23 + 11) - 0.5) * 9.6,
        zOff: (seededNoise(i * 29 + 13) - 0.5) * 2.2,
        speed: 0.35 + seededNoise(i * 31 + 17) * 0.25,
        phase: seededNoise(i * 37 + 19),
        driftX: (seededNoise(i * 41 + 23) - 0.5) * 1.4,
        driftZ: 0.8 + seededNoise(i * 43 + 29) * 1.4,
      });
    }

    return { splashGeo: sGeo, splashSeeds: sSeeds, mistGeo: mGeo, mistSeeds: mSeeds };
  }, []);

  // Wet rocky cliff ledges & boulders flanking the waterfall gorge
  const cliffRocks = useMemo(() => {
    const items: { pos: [number, number, number]; scale: [number, number, number]; rot: [number, number, number] }[] = [
      // Left gorge cliff framing
      { pos: [wfX - 6.1, 10.1, -96.5], scale: [2.8, 2.2, 2.6], rot: [0.2, 0.5, 0.1] },
      { pos: [wfX - 6.0, 6.4, -93.8], scale: [2.9, 3.6, 2.8], rot: [0.1, 1.1, 0.2] },
      { pos: [wfX - 6.2, 2.4, -91.5], scale: [2.6, 3.4, 2.8], rot: [0.3, 0.2, 0.1] },
      { pos: [wfX - 6.3, WATER_LEVEL - 0.2, -89.2], scale: [2.3, 1.5, 2.4], rot: [0.2, 0.9, 0.0] },
      // Right gorge cliff framing
      { pos: [wfX + 6.1, 10.1, -96.5], scale: [2.8, 2.2, 2.6], rot: [0.1, 2.1, 0.2] },
      { pos: [wfX + 6.0, 6.4, -93.8], scale: [2.9, 3.6, 2.8], rot: [0.2, 0.4, 0.1] },
      { pos: [wfX + 6.2, 2.4, -91.5], scale: [2.6, 3.4, 2.8], rot: [0.1, 1.7, 0.2] },
      { pos: [wfX + 6.3, WATER_LEVEL - 0.2, -89.2], scale: [2.3, 1.5, 2.4], rot: [0.3, 2.4, 0.1] },
      // Wet bedrock backing ledges directly behind the falling water (visible from side views)
      { pos: [wfX - 2.2, 8.6, -96.4], scale: [3.2, 2.2, 2.0], rot: [0.1, 0.3, 0.0] },
      { pos: [wfX + 2.2, 8.5, -96.4], scale: [3.2, 2.2, 2.0], rot: [0.1, 1.8, 0.0] },
      { pos: [wfX, 4.4, -94.6], scale: [4.8, 5.4, 2.4], rot: [0.05, 0.7, 0.0] },
      { pos: [wfX, 0.6, -92.5], scale: [5.0, 2.8, 2.2], rot: [0.1, 2.2, 0.0] },
    ];
    return items;
  }, [wfX]);

  const rockColorTint = useMemo(() => {
    if (selectedMap === 'desert') return '#7c5332';
    if (selectedMap === 'frozen') return '#54738c';
    if (selectedMap === 'volcanic') return '#1c181b';
    if (selectedMap === 'ancient') return '#4b554c';
    return '#3f473e';
  }, [selectedMap]);

  const frameCounterRef = useRef(0);

  useEffect(() => {
    return () => {
      riverGeo.dispose();
      wfMainGeo.dispose();
      wfVeilGeo.dispose();
      splashGeo.dispose();
      mistGeo.dispose();
    };
  }, [riverGeo, wfMainGeo, wfVeilGeo, splashGeo, mistGeo]);

  useEffect(() => {
    return () => {
      riverMaterial.dispose();
      waterfallMaterial.dispose();
      waterfallVeilMaterial.dispose();
      plungeSplashMaterial.dispose();
    };
  }, [riverMaterial, waterfallMaterial, waterfallVeilMaterial, plungeSplashMaterial]);

  useEffect(() => {
    return () => {
      riverFlowMap.dispose();
      waterfallFlowMap.dispose();
      waterfallVeilMap.dispose();
      riverNormalMap.dispose();
      waterfallNormalMap.dispose();
      splashTex.dispose();
    };
  }, [riverFlowMap, waterfallFlowMap, waterfallVeilMap, riverNormalMap, waterfallNormalMap, splashTex]);

  useFrame((state, rawDt) => {
    const phase = useGameStore.getState().phase;
    if (phase === 'paused') return;
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    waterTimeUniform.value = t;

    // Scroll river current & ripple normals downstream (north z=-95 -> south z=+140)
    const flowSpeed = isFrozen ? 0.32 : isLava ? 0.45 : 0.92;
    riverFlowMap.offset.y -= dt * flowSpeed;
    riverFlowMap.offset.x = Math.sin(t * 0.55) * 0.04;
    riverNormalMap.offset.y -= dt * (flowSpeed * 0.78);
    riverNormalMap.offset.x = Math.cos(t * 0.42) * 0.06;

    // Scroll waterfall cascade swiftly downward along UV.y
    const cascadeSpeed = isFrozen ? 0.5 : isLava ? 0.85 : 2.15;
    waterfallFlowMap.offset.y += dt * cascadeSpeed;
    waterfallVeilMap.offset.y += dt * (cascadeSpeed * 1.25);
    waterfallNormalMap.offset.y += dt * (cascadeSpeed * 0.9);

    // Subtle travelling downstream surface waves without expensive CPU computeVertexNormals re-computation
    frameCounterRef.current += 1;
    if (frameCounterRef.current % 2 === 0) {
      const posAttr = riverGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const waveAmp = isFrozen ? 0.012 : isLava ? 0.035 : 0.055;
      const waveSpeed = isFrozen ? 1.5 : isLava ? 2.1 : 3.6;
      const vertCount = waterDepths.length;
      for (let v = 0; v < vertCount; v++) {
        const depth = waterDepths[v];
        if (depth <= 0.05) continue;
        const i = v * 3;
        const vx = arr[i];
        const vz = arr[i + 2];
        const shoreScale = Math.min(1, depth / 0.75);
        arr[i + 1] =
          baseY +
          (Math.sin(vz * 0.42 - t * waveSpeed + vx * 0.18) * waveAmp +
            Math.cos(vx * 0.48 - t * 2.1) * (waveAmp * 0.4)) *
            shoreScale;
      }
      posAttr.needsUpdate = true;
    }

    // Animate little splash droplets arcing naturally where waterfall hits river
    if (splashPointsRef.current) {
      const sAttr = splashGeo.getAttribute('position') as THREE.BufferAttribute;
      const sArr = sAttr.array as Float32Array;
      const gravity = 8.8;
      for (let i = 0; i < SPLASH_DROPLET_COUNT; i++) {
        const s = splashSeeds[i];
        const age = ((t / s.dur) + s.phase) % 1.0;
        const sec = age * s.dur;
        const idx = i * 3;
        sArr[idx] = wfX + s.xOff + s.vx * sec;
        sArr[idx + 1] = Math.max(WATER_LEVEL - 0.15, WATER_LEVEL + 0.06 + s.vy * sec - 0.5 * gravity * sec * sec);
        sArr[idx + 2] = impactZ + s.zOff + s.vz * sec;
      }
      sAttr.needsUpdate = true;
    }

    // Animate delicate low-lying base mist wisps
    if (mistPointsRef.current) {
      const mAttr = mistGeo.getAttribute('position') as THREE.BufferAttribute;
      const mArr = mAttr.array as Float32Array;
      for (let i = 0; i < BASE_MIST_COUNT; i++) {
        const m = mistSeeds[i];
        const life = (t * m.speed + m.phase) % 1.0;
        const idx = i * 3;
        mArr[idx] = wfX + m.xOff + m.driftX * life;
        mArr[idx + 1] = WATER_LEVEL + 0.25 + life * 1.95;
        mArr[idx + 2] = impactZ + 0.4 + m.zOff + m.driftZ * life;
      }
      mAttr.needsUpdate = true;
    }
  });

  return (
    <group name="river-and-waterfall">
      <mesh geometry={riverGeo} material={riverMaterial} receiveShadow />

      {isLava && <pointLight position={[wfX, WATER_LEVEL + 3.5, impactZ + 5]} color="#fb923c" intensity={16} distance={42} />}

      {/* Wet Cliff Gorge Rocks flanking & backing the waterfall so it sits naturally on bedrock */}
      <group name="waterfall-cliff-rocks">
        {cliffRocks.map((rk, i) => (
          <RigidBody key={i} type="fixed" position={rk.pos} colliders={false} friction={1.0}>
            <mesh
              scale={rk.scale}
              rotation={rk.rot}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[1, 1]} />
              <meshStandardMaterial
                map={textures.rockColor}
                bumpMap={textures.rockBump}
                bumpScale={0.12}
                color={rockColorTint}
                roughness={0.42}
                metalness={0.08}
              />
            </mesh>
            <BallCollider args={[1.25]} />
          </RigidBody>
        ))}
      </group>

      {/* Curved Parabolic 3D Waterfall Spillway & Inner Aerated Spray Veil */}
      <mesh geometry={wfMainGeo} material={waterfallMaterial} renderOrder={2} />
      <mesh geometry={wfVeilGeo} material={waterfallVeilMaterial} renderOrder={3} />

      {/* Delicate Splash Foam & Outward Ripples where Waterfall Connects to River */}
      <mesh
        position={[wfX, WATER_LEVEL + 0.04, impactZ + 0.35]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={plungeSplashMaterial}
        renderOrder={4}
      >
        <circleGeometry args={[5.8, 48]} />
      </mesh>

      {/* Little Ballistic Water Splash Droplets */}
      <points ref={splashPointsRef} geometry={splashGeo} frustumCulled={false} renderOrder={5}>
        <pointsMaterial
          map={splashTex}
          color={isLava ? '#fed7aa' : isFrozen ? '#e0f2fe' : '#f4fcff'}
          size={0.42}
          sizeAttenuation
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </points>

      {/* Subtle Low-Lying Plunge Mist */}
      <points ref={mistPointsRef} geometry={mistGeo} frustumCulled={false} renderOrder={6}>
        <pointsMaterial
          map={splashTex}
          color={isLava ? '#fdba74' : '#e8f9ff'}
          size={2.1}
          sizeAttenuation
          transparent
          opacity={0.16}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
