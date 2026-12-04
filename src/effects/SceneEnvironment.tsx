import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { isSoftwareGl } from '@/src/utils/glDetect';
import { createRng } from '@/src/utils/rng';
import { getTerrainHeight } from '@/src/world/terrain/terrainMath';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { getEventGameplayModifiers } from '@/src/game/events/weatherEffects';
import { soundEngine } from '@/src/audio/soundEngine';

const FIREFLY_COUNT = isSoftwareGl ? 75 : 165;
const WEATHER_COUNT = isSoftwareGl ? 150 : 380;
const STAR_COUNT = isSoftwareGl ? 110 : 260;
const CLOUD_CLUSTER_COUNT = isSoftwareGl ? 22 : 34;
const PUFFS_PER_CLOUD = 7;
const CLOUD_PUFF_TOTAL = CLOUD_CLUSTER_COUNT * PUFFS_PER_CLOUD;

const SCRATCH_COL_A = new THREE.Color();
const SCRATCH_COL_B = new THREE.Color();

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunStrength;
  uniform vec3 uMoonDir;
  uniform float uNightWeight;
  uniform float uTime;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.25, 1.0);

    vec3 skyCol = mix(uHorizonColor, uMidColor, smoothstep(-0.05, 0.24, h));
    skyCol = mix(skyCol, uZenithColor, smoothstep(0.16, 0.78, h));

    // Soft atmospheric horizon mist shimmer
    float horizonBand = pow(1.0 - clamp(abs(dir.y), 0.0, 1.0), 5.0);
    float bandWave = 0.94 + 0.06 * sin(dir.x * 5.0 + uTime * 0.08);
    skyCol = mix(skyCol, uHorizonColor * bandWave, horizonBand * 0.42);

    // Sun halo, warm horizon scatter & solar disc
    vec3 sDir = normalize(uSunDir);
    float sunDot = max(dot(dir, sDir), 0.0);
    float sunScatter = pow(sunDot, 4.0) * 0.24 * pow(1.0 - clamp(h, 0.0, 1.0), 1.4);
    float sunHalo = pow(sunDot, 12.0) * 0.28 + pow(sunDot, 80.0) * 0.48;
    float sunDisc = smoothstep(0.9966, 0.9991, sunDot) * 0.92;
    skyCol += uSunColor * (sunScatter + sunHalo + sunDisc) * uSunStrength;

    // Lunar glow & moon disc at night
    if (uNightWeight > 0.03) {
      vec3 mDir = normalize(uMoonDir);
      float moonDot = max(dot(dir, mDir), 0.0);
      float moonHalo = pow(moonDot, 16.0) * 0.24;
      float moonDisc = smoothstep(0.9979, 0.9993, moonDot) * 0.88;
      float aboveHorizon = smoothstep(-0.02, 0.12, h);
      skyCol += vec3(0.84, 0.91, 1.0) * (moonHalo + moonDisc) * uNightWeight * aboveHorizon;
    }

    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

export const SceneEnvironment: React.FC = () => {
  const { gl, scene, camera } = useThree();
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.FogExp2>(null);
  const skyDomeRef = useRef<THREE.Mesh>(null);
  const starsMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const starsRef = useRef<THREE.InstancedMesh>(null);
  const cloudsRef = useRef<THREE.InstancedMesh>(null);
  const cloudMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const targetRef = useRef<THREE.Object3D>(new THREE.Object3D());
  const fireflyPointsRef = useRef<THREE.Points>(null);
  const fireflyTimeRef = useRef(0);
  const weatherRef = useRef<THREE.InstancedMesh>(null);
  const weatherMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const smoothedFogRef = useRef(0.0075);
  const lightningTimerRef = useRef(3.2);
  const lightningFlashRef = useRef(0);
  const cloudDriftTimeRef = useRef(0);
  const cloudFrameRef = useRef(0);
  const climateInitializedRef = useRef(false);
  const lastActiveWeatherRef = useRef<'rain' | 'sandstorm' | 'snowstorm' | 'eruption'>('rain');

  const curZenithRef = useRef(new THREE.Color('#196cb8'));
  const curSkyRef = useRef(new THREE.Color('#74b9e6'));
  const curHorizonRef = useRef(new THREE.Color('#cbeee6'));
  const curFogColorRef = useRef(new THREE.Color('#b6d6cc'));
  const curSunColorRef = useRef(new THREE.Color('#fff3d6'));
  const curCloudRef = useRef(new THREE.Color('#ffffff'));
  const curCloudEmissiveRef = useRef(new THREE.Color('#b8daf8'));
  const curWeatherColorRef = useRef(new THREE.Color('#bae6fd'));
  const targetWeatherColorRef = useRef(new THREE.Color('#bae6fd'));
  const curSunIntensityRef = useRef(2.15);
  const curHemiIntensityRef = useRef(0.75);
  const curSunStrengthRef = useRef(1.0);
  const curNightWeightRef = useRef(0.0);
  const curWeatherOpacityRef = useRef(0.0);

  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const shadowQuality = useGameStore((s) => s.settings.shadowQuality);
  const viewDistance = useGameStore((s) => s.settings.viewDistance);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const bundle = getMapBundle(selectedMap, layoutSeed);

  useEffect(() => {
    climateInitializedRef.current = false;
  }, [selectedMap, layoutSeed]);

  const colorDayZenith = useMemo(() => {
    switch (selectedMap) {
      case 'desert':
        return new THREE.Color('#1e6ec4');
      case 'frozen':
        return new THREE.Color('#275f9e');
      case 'volcanic':
        return new THREE.Color('#361a24');
      case 'ancient':
        return new THREE.Color('#20336e');
      case 'jungle':
      default:
        return new THREE.Color('#196cb8');
    }
  }, [selectedMap]);
  const colorDaySky = useMemo(() => new THREE.Color(bundle.config.skyColor), [bundle.config.skyColor]);
  const colorDayHorizon = useMemo(() => {
    switch (selectedMap) {
      case 'desert':
        return new THREE.Color('#ffe0a3');
      case 'frozen':
        return new THREE.Color('#e6f5ff');
      case 'volcanic':
        return new THREE.Color('#d45d3b');
      case 'ancient':
        return new THREE.Color('#c8d4f0');
      case 'jungle':
      default:
        return new THREE.Color('#cbeee6');
    }
  }, [selectedMap]);
  const colorDayFog = useMemo(() => new THREE.Color(bundle.config.fogColor), [bundle.config.fogColor]);
  const colorDawnZenith = useMemo(() => new THREE.Color('#354175'), []);
  const colorDawnSky = useMemo(() => new THREE.Color('#e27d7a'), []);
  const colorDawnHorizon = useMemo(() => new THREE.Color('#ffb273'), []);
  const colorDawnFog = useMemo(() => new THREE.Color('#d98b6c'), []);
  const colorNightZenith = useMemo(() => new THREE.Color('#050b1c'), []);
  const colorNightSky = useMemo(() => new THREE.Color('#0e1c38'), []);
  const colorNightHorizon = useMemo(() => new THREE.Color('#1d2e50'), []);
  const colorNightFog = useMemo(() => new THREE.Color('#111d33'), []);
  const colorCavern = useMemo(() => new THREE.Color('#0d0f17'), []);
  const colorDiveFog = useMemo(() => new THREE.Color('#0c4a6e'), []);
  const colorRainFog = useMemo(() => new THREE.Color('#566775'), []);
  const colorMistFog = useMemo(() => new THREE.Color('#a7bab7'), []);
  const colorSandFog = useMemo(() => new THREE.Color('#d4a76a'), []);
  const colorSnowFog = useMemo(() => new THREE.Color('#cbd5e1'), []);
  const colorVolcanicFog = useMemo(() => new THREE.Color('#5c2d24'), []);
  const workZenith = useMemo(() => new THREE.Color(), []);
  const workSky = useMemo(() => new THREE.Color(), []);
  const workHorizon = useMemo(() => new THREE.Color(), []);
  const workFog = useMemo(() => new THREE.Color(), []);
  const workSun = useMemo(() => new THREE.Color(), []);
  const workCloud = useMemo(() => new THREE.Color(), []);
  const workCloudEmissive = useMemo(() => new THREE.Color(), []);

  const skyShaderMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uZenithColor: { value: new THREE.Color('#1f6eb8') },
          uMidColor: { value: new THREE.Color(bundle.config.skyColor) },
          uHorizonColor: { value: new THREE.Color('#cfefe8') },
          uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
          uSunColor: { value: new THREE.Color('#fff1cc') },
          uSunStrength: { value: 1.0 },
          uMoonDir: { value: new THREE.Vector3(-0.4, 0.65, -0.3).normalize() },
          uNightWeight: { value: 0.0 },
          uTime: { value: 0.0 },
        },
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      skyShaderMaterial.dispose();
    };
  }, [skyShaderMaterial]);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.65;
    pmrem.dispose();

    scene.add(targetRef.current);

    return () => {
      scene.environment = null;
      envRT.dispose();
      scene.remove(targetRef.current);
    };
  }, [gl, scene]);

  useEffect(() => {
    const farDist =
      viewDistance === 'near'
        ? 240
        : viewDistance === 'medium'
          ? 320
          : viewDistance === 'far'
            ? 400
            : 480;
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.far = farDist;
      camera.updateProjectionMatrix();
    }
  }, [camera, viewDistance]);

  const { fireflyGeometry, fireflyMaterial } = useMemo(() => {
    const rng = createRng(777 + (layoutSeed % 997) * 31);
    const positions = new Float32Array(FIREFLY_COUNT * 3);
    const seeds = new Float32Array(FIREFLY_COUNT * 4);
    const sizes = new Float32Array(FIREFLY_COUNT);

    let count = 0;
    let attempts = 0;
    while (count < FIREFLY_COUNT && attempts < FIREFLY_COUNT * 6) {
      attempts++;
      const nearCenterBias = count < Math.floor(FIREFLY_COUNT * 0.28);
      const span = nearCenterBias ? 88 : 196;
      const x = (rng() - 0.5) * span;
      const z = (rng() - 0.5) * span;
      const groundY = getTerrainHeight(x, z, selectedMap, layoutSeed);
      if (groundY < -1.15 && attempts < FIREFLY_COUNT * 4) continue;

      const idx3 = count * 3;
      const idx4 = count * 4;
      positions[idx3] = x;
      positions[idx3 + 1] = Math.max(groundY, -1.25) + 0.55 + rng() * 2.85;
      positions[idx3 + 2] = z;

      seeds[idx4] = rng() * Math.PI * 2; // phase
      seeds[idx4 + 1] = 0.35 + rng() * 0.65; // flight speed
      seeds[idx4 + 2] = 3.2 + rng() * 3.6; // blink period (s)
      seeds[idx4 + 3] = rng(); // color warmth
      sizes[count] = 0.75 + rng() * 0.7;
      count++;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const colA =
      selectedMap === 'frozen'
        ? '#7dd3fc'
        : selectedMap === 'volcanic'
          ? '#fb923c'
          : selectedMap === 'desert'
            ? '#fcd34d'
            : selectedMap === 'ancient'
              ? '#c4b5fd'
              : '#d9f94b';
    const colB =
      selectedMap === 'frozen'
        ? '#e0f2fe'
        : selectedMap === 'volcanic'
          ? '#fde047'
          : selectedMap === 'desert'
            ? '#fef08a'
            : selectedMap === 'ancient'
              ? '#fde68a'
              : '#fbbf24';

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uNightWeight: { value: 0 },
        uBaseScale: { value: 110 },
        uColorA: { value: new THREE.Color(colA) },
        uColorB: { value: new THREE.Color(colB) },
      },
      vertexShader: `
        attribute vec4 aSeed;
        attribute float aSize;
        uniform float uTime;
        uniform float uNightWeight;
        uniform float uBaseScale;
        varying float vAlpha;
        varying float vWarmth;
        varying float vFlash;

        void main() {
          float phase = aSeed.x;
          float speed = aSeed.y;
          float period = aSeed.z;
          vWarmth = aSeed.w;

          vec3 p = position;
          p.x += sin(uTime * speed + phase) * 1.45 + cos(uTime * speed * 0.53 + phase * 1.7) * 0.72;
          p.y += cos(uTime * speed * 1.25 + phase * 1.3) * 0.45 + sin(uTime * speed * 0.42 + phase) * 0.22;
          p.z += cos(uTime * speed * 0.85 + phase * 0.9) * 1.45 + sin(uTime * speed * 0.61 + phase * 2.1) * 0.72;

          float cycle = fract(uTime / period + phase * 0.15915494);
          float rise = smoothstep(0.0, 0.08, cycle);
          float decay = 1.0 - smoothstep(0.10, 0.40, cycle);
          float flash = rise * decay;
          vFlash = flash;

          float dimIdle = 0.09 + 0.05 * sin(uTime * 2.1 + phase);
          float bioGlow = mix(dimIdle, 1.0, flash);
          float duskBoost = mix(0.28, 1.0, smoothstep(0.05, 0.70, uNightWeight));
          vAlpha = bioGlow * duskBoost;

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp((uBaseScale * aSize * (0.62 + 0.55 * flash)) / max(1.0, -mvPosition.z), 2.5, 28.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying float vAlpha;
        varying float vWarmth;
        varying float vFlash;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float r = length(uv) * 2.0;
          if (r > 1.0) discard;

          float core = exp(-r * r * 20.0);
          float halo = exp(-r * r * 4.2) * 0.55;
          float edgeFade = 1.0 - smoothstep(0.72, 1.0, r);

          vec3 tint = mix(uColorA, uColorB, vWarmth);
          vec3 col = mix(tint, vec3(1.0, 0.98, 0.86), core * (0.55 + 0.45 * vFlash));
          float alpha = (core * 0.95 + halo) * edgeFade * vAlpha;
          if (alpha < 0.01) discard;

          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { fireflyGeometry: geo, fireflyMaterial: mat };
  }, [selectedMap, layoutSeed]);

  useEffect(() => {
    return () => {
      fireflyGeometry.dispose();
      fireflyMaterial.dispose();
    };
  }, [fireflyGeometry, fireflyMaterial]);

  const stars = useMemo(() => {
    const rng = createRng(909);
    return Array.from({ length: STAR_COUNT }).map(() => {
      const theta = rng() * Math.PI * 2;
      const phi = rng() * Math.PI * 0.42;
      const r = 190;
      return {
        x: Math.sin(phi) * Math.cos(theta) * r,
        y: Math.cos(phi) * r,
        z: Math.sin(phi) * Math.sin(theta) * r,
        scale: 0.45 + rng() * 0.75,
      };
    });
  }, []);

  useEffect(() => {
    const mesh = starsRef.current;
    if (!mesh) return;
    const d = new THREE.Object3D();
    for (let i = 0; i < STAR_COUNT; i++) {
      const s = stars[i];
      d.position.set(s.x, s.y, s.z);
      d.scale.setScalar(s.scale);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [stars]);

  const weatherParticles = useMemo(() => {
    const rng = createRng(404);
    return Array.from({ length: WEATHER_COUNT }).map(() => ({
      ox: (rng() - 0.5) * 46,
      oy: rng() * 22,
      oz: (rng() - 0.5) * 46,
      speed: 18 + rng() * 14,
      drift: (rng() - 0.5) * 4,
    }));
  }, []);

  const cloudClusters = useMemo(() => {
    const rng = createRng(1337);
    const puffOffsets: [number, number, number, number, number, number][] = [
      [0.0, 0.4, 0.0, 1.0, 0.58, 0.85],
      [-0.78, -0.15, 0.16, 0.72, 0.46, 0.68],
      [0.82, -0.1, -0.12, 0.76, 0.48, 0.7],
      [-0.32, 0.92, -0.18, 0.64, 0.54, 0.6],
      [0.36, 0.85, 0.22, 0.62, 0.5, 0.58],
      [-1.35, -0.35, -0.15, 0.5, 0.34, 0.48],
      [1.38, -0.32, 0.18, 0.48, 0.34, 0.46],
    ];

    return Array.from({ length: CLOUD_CLUSTER_COUNT }).map((_, i) => {
      const isHorizonRing = i >= Math.floor(CLOUD_CLUSTER_COUNT * 0.58);
      const angle = (i / CLOUD_CLUSTER_COUNT) * Math.PI * 2 + (rng() - 0.5) * 0.45;
      const dist = isHorizonRing ? 105 + rng() * 68 : 16 + rng() * 88;
      const baseX = Math.cos(angle) * dist;
      const baseZ = Math.sin(angle) * dist;
      const baseY = isHorizonRing ? 34 + rng() * 18 : 48 + rng() * 26;
      const clusterScale = isHorizonRing ? 10.5 + rng() * 6.5 : 7.5 + rng() * 5.8;
      const speed = (isHorizonRing ? 1.15 : 1.75) + rng() * 1.9;
      const yaw = rng() * Math.PI * 2;
      const bobPhase = rng() * Math.PI * 2;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      const puffs = puffOffsets.map(([ox, oy, oz, sx, sy, sz], pIdx) => {
        const jx = ox + (rng() - 0.5) * 0.14;
        const jz = oz + (rng() - 0.5) * 0.14;
        const rx = jx * cosY - jz * sinY;
        const rz = jx * sinY + jz * cosY;
        const jitter = 0.88 + rng() * 0.24;
        return {
          lx: rx * clusterScale * 0.72,
          ly: oy * clusterScale * 0.52,
          lz: rz * clusterScale * 0.72,
          sx: sx * clusterScale * jitter,
          sy: sy * clusterScale * (pIdx === 0 ? 0.95 : jitter),
          sz: sz * clusterScale * jitter,
          rotY: rng() * Math.PI,
        };
      });

      return { baseX, baseY, baseZ, speed, bobPhase, puffs };
    });
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const [px, py, pz] = runtimeState.playerPos;
    const t = state.clock.elapsedTime;
    const store = useGameStore.getState();

    const viewFogFactor =
      viewDistance === 'near'
        ? 1.45
        : viewDistance === 'medium'
          ? 1.0
          : viewDistance === 'far'
            ? 0.72
            : 0.48;

    if (skyDomeRef.current) {
      skyDomeRef.current.position.set(px, 0, pz);
    }
    if (starsRef.current) {
      starsRef.current.position.set(px, 0, pz);
    }

    if (runtimeState.isUnderground) {
      workSky.copy(colorCavern);
      workFog.copy(colorCavern);
      skyShaderMaterial.uniforms.uZenithColor.value.copy(colorCavern);
      skyShaderMaterial.uniforms.uMidColor.value.copy(colorCavern);
      skyShaderMaterial.uniforms.uHorizonColor.value.copy(colorCavern);
      skyShaderMaterial.uniforms.uSunStrength.value = 0;
      skyShaderMaterial.uniforms.uNightWeight.value = 0;
      if (bgColorRef.current) bgColorRef.current.copy(workFog);
      if (fogRef.current) {
        fogRef.current.color.copy(workFog);
        fogRef.current.density = 0.032;
      }
      if (sunRef.current) sunRef.current.intensity = 0.12;
      if (hemiRef.current) hemiRef.current.intensity = 0.25;
      if (starsMatRef.current) starsMatRef.current.opacity = 0;
      if (cloudsRef.current) cloudsRef.current.visible = false;
      scene.environmentIntensity = 0.22;
      return;
    }

    scene.environmentIntensity = 0.65;

    // Continuous Day/Night Cycle calculation (0=midnight, 0.25=dawn, 0.5=noon, 0.75=dusk)
    const tod = runtimeState.timeOfDay;
    const sunElev = Math.sin((tod - 0.25) * Math.PI * 2);
    const sunAzim = (tod - 0.25) * Math.PI * 2;
    const dayWeight = THREE.MathUtils.clamp((sunElev + 0.06) / 0.38, 0, 1);
    const twilightWeight = Math.max(0, 1 - Math.abs(sunElev) * 3.4);
    const isForcedNight = store.activeEvent === 'night';
    const effDayWeight = isForcedNight ? Math.min(dayWeight, 0.12) : dayWeight;
    const nightWeight = 1 - effDayWeight;

    workZenith.copy(colorNightZenith).lerp(colorDayZenith, effDayWeight);
    workZenith.lerp(colorDawnZenith, twilightWeight * 0.55);

    workSky.copy(colorNightSky).lerp(colorDaySky, effDayWeight);
    workSky.lerp(colorDawnSky, twilightWeight * 0.65);

    workHorizon.copy(colorNightHorizon).lerp(colorDayHorizon, effDayWeight);
    workHorizon.lerp(colorDawnHorizon, twilightWeight * 0.8);

    workFog.copy(colorNightFog).lerp(colorDayFog, effDayWeight);
    workFog.lerp(colorDawnFog, twilightWeight * 0.55);

    workCloud.set('#5a6d96').lerp(SCRATCH_COL_A.set('#ffffff'), effDayWeight);
    workCloud.lerp(SCRATCH_COL_A.set('#ffd3b0'), twilightWeight * 0.68);
    workCloudEmissive.set('#203052').lerp(SCRATCH_COL_A.set('#b8daf8'), effDayWeight);
    workCloudEmissive.lerp(SCRATCH_COL_A.set('#e08a6d'), twilightWeight * 0.58);

    const eventMods = getEventGameplayModifiers(store.activeEvent, false);

    // Lightning & Thunder timer during tropical rainstorms
    if (store.activeEvent === 'rain' && store.phase === 'playing') {
      lightningTimerRef.current -= dt;
      if (lightningTimerRef.current <= 0) {
        lightningTimerRef.current = 4.5 + Math.random() * 5.0;
        lightningFlashRef.current = 0.22;
        soundEngine.playThunder();
      }
    } else {
      lightningTimerRef.current = 2.5;
    }
    if (lightningFlashRef.current > 0) {
      lightningFlashRef.current = Math.max(0, lightningFlashRef.current - dt);
    }
    const flashBoost = lightningFlashRef.current > 0 ? (lightningFlashRef.current / 0.22) * 2.8 : 0;

    let targetFogDensity = THREE.MathUtils.lerp(0.0102, 0.0068, effDayWeight) * viewFogFactor;
    let sunDiscStrength = THREE.MathUtils.lerp(0.1, 1.0, effDayWeight);
    if (runtimeState.playerDiving) {
      workZenith.copy(colorDiveFog);
      workSky.copy(colorDiveFog);
      workHorizon.copy(colorDiveFog);
      workFog.copy(colorDiveFog);
      targetFogDensity = 0.068;
      sunDiscStrength = 0;
    } else if (store.activeEvent === 'rain') {
      workZenith.lerp(colorRainFog, 0.72);
      workSky.lerp(colorRainFog, 0.78);
      workHorizon.lerp(colorRainFog, 0.8);
      workFog.lerp(colorRainFog, 0.84);
      workCloud.lerp(SCRATCH_COL_A.set('#748394'), 0.75);
      workCloudEmissive.lerp(SCRATCH_COL_A.set('#475569'), 0.75);
      targetFogDensity = (eventMods.fogDensityOverride ?? 0.025) * viewFogFactor;
      sunDiscStrength *= 0.2;
    } else if (store.activeEvent === 'fog') {
      workZenith.lerp(colorMistFog, 0.82);
      workSky.lerp(colorMistFog, 0.88);
      workHorizon.lerp(colorMistFog, 0.9);
      workFog.lerp(colorMistFog, 0.92);
      workCloud.lerp(SCRATCH_COL_A.set('#cbd5e1'), 0.6);
      targetFogDensity = (eventMods.fogDensityOverride ?? 0.041) * viewFogFactor;
      sunDiscStrength *= 0.25;
    } else if (store.activeEvent === 'sandstorm') {
      workZenith.lerp(colorSandFog, 0.78);
      workSky.lerp(colorSandFog, 0.85);
      workHorizon.lerp(colorSandFog, 0.88);
      workFog.lerp(colorSandFog, 0.88);
      workCloud.lerp(SCRATCH_COL_A.set('#e6bd82'), 0.72);
      workCloudEmissive.lerp(SCRATCH_COL_A.set('#b48246'), 0.68);
      targetFogDensity = (eventMods.fogDensityOverride ?? 0.036) * viewFogFactor;
      sunDiscStrength *= 0.35;
    } else if (store.activeEvent === 'snowstorm') {
      workZenith.lerp(colorSnowFog, 0.78);
      workSky.lerp(colorSnowFog, 0.84);
      workHorizon.lerp(colorSnowFog, 0.86);
      workFog.lerp(colorSnowFog, 0.88);
      workCloud.lerp(SCRATCH_COL_A.set('#e2e8f0'), 0.7);
      targetFogDensity = (eventMods.fogDensityOverride ?? 0.034) * viewFogFactor;
      sunDiscStrength *= 0.25;
    } else if (store.activeEvent === 'eruption') {
      workZenith.lerp(colorVolcanicFog, 0.74);
      workSky.lerp(colorVolcanicFog, 0.78);
      workHorizon.lerp(SCRATCH_COL_A.set('#b4482a'), 0.78);
      workFog.lerp(colorVolcanicFog, 0.82);
      workCloud.lerp(SCRATCH_COL_A.set('#6b3b34'), 0.72);
      workCloudEmissive.lerp(SCRATCH_COL_A.set('#9a3412'), 0.52);
      targetFogDensity = (eventMods.fogDensityOverride ?? 0.027) * viewFogFactor;
      sunDiscStrength *= 0.3;
    }

    if (flashBoost > 0.1) {
      const flashAmt = Math.min(0.65, flashBoost * 0.22);
      workZenith.lerp(SCRATCH_COL_A.set('#dbeafe'), flashAmt);
      workSky.lerp(SCRATCH_COL_A, flashAmt);
      workCloud.lerp(SCRATCH_COL_B.set('#e0f2fe'), flashAmt);
    }

    workSun
      .set('#93b5ff')
      .lerp(SCRATCH_COL_A.set('#fff3d6'), effDayWeight)
      .lerp(SCRATCH_COL_B.set('#ffb478'), twilightWeight * 0.55);

    const targetSunIntensity =
      store.activeEvent === 'rain' || store.activeEvent === 'snowstorm' || store.activeEvent === 'fog'
        ? 0.95
        : THREE.MathUtils.lerp(0.75, 2.25, effDayWeight);
    const overcastDim = eventMods.obscuresVision ? 0.78 : 1.0;
    const targetHemiIntensity = THREE.MathUtils.lerp(0.46, 0.76, effDayWeight) * overcastDim;

    if (!climateInitializedRef.current) {
      climateInitializedRef.current = true;
      curZenithRef.current.copy(workZenith);
      curSkyRef.current.copy(workSky);
      curHorizonRef.current.copy(workHorizon);
      curFogColorRef.current.copy(workFog);
      curSunColorRef.current.copy(workSun);
      curCloudRef.current.copy(workCloud);
      curCloudEmissiveRef.current.copy(workCloudEmissive);
      curSunIntensityRef.current = targetSunIntensity;
      curHemiIntensityRef.current = targetHemiIntensity;
      curSunStrengthRef.current = sunDiscStrength;
      curNightWeightRef.current = nightWeight;
      smoothedFogRef.current = targetFogDensity;
    } else {
      // Gradual ~5-6s atmospheric transition when climate/weather shifts; quick when diving
      const climateLambda = runtimeState.playerDiving ? 8.5 : 0.45;
      const climateAlpha = 1 - Math.exp(-climateLambda * dt);
      curZenithRef.current.lerp(workZenith, climateAlpha);
      curSkyRef.current.lerp(workSky, climateAlpha);
      curHorizonRef.current.lerp(workHorizon, climateAlpha);
      curFogColorRef.current.lerp(workFog, climateAlpha);
      curSunColorRef.current.lerp(workSun, climateAlpha);
      curCloudRef.current.lerp(workCloud, climateAlpha);
      curCloudEmissiveRef.current.lerp(workCloudEmissive, climateAlpha);
      curSunIntensityRef.current = THREE.MathUtils.damp(
        curSunIntensityRef.current,
        targetSunIntensity,
        climateLambda,
        dt
      );
      curHemiIntensityRef.current = THREE.MathUtils.damp(
        curHemiIntensityRef.current,
        targetHemiIntensity,
        climateLambda,
        dt
      );
      curSunStrengthRef.current = THREE.MathUtils.damp(
        curSunStrengthRef.current,
        sunDiscStrength,
        climateLambda,
        dt
      );
      curNightWeightRef.current = THREE.MathUtils.damp(
        curNightWeightRef.current,
        nightWeight,
        climateLambda,
        dt
      );
      smoothedFogRef.current = THREE.MathUtils.damp(
        smoothedFogRef.current,
        targetFogDensity,
        runtimeState.playerDiving ? 10 : 0.52,
        dt
      );
    }

    const arcDist = 80;
    const sx = Math.cos(sunAzim) * arcDist;
    const sy = Math.max(22, Math.abs(sunElev) * 76 + 18);
    const sz = Math.sin(sunAzim * 0.6) * 44;

    const skySunX = Math.cos(sunAzim) * 90;
    const skySunY = Math.max(-10, sunElev * 72 + 16);
    const skySunZ = Math.sin(sunAzim * 0.6) * 52;

    skyShaderMaterial.uniforms.uZenithColor.value.copy(curZenithRef.current);
    skyShaderMaterial.uniforms.uMidColor.value.copy(curSkyRef.current);
    skyShaderMaterial.uniforms.uHorizonColor.value.copy(curHorizonRef.current);
    skyShaderMaterial.uniforms.uSunDir.value.set(skySunX, skySunY, skySunZ).normalize();
    skyShaderMaterial.uniforms.uSunColor.value.copy(curSunColorRef.current).lerp(SCRATCH_COL_A.set('#ffd08a'), twilightWeight * 0.6);
    skyShaderMaterial.uniforms.uSunStrength.value = curSunStrengthRef.current;
    skyShaderMaterial.uniforms.uMoonDir.value.set(-skySunX, Math.max(24, -sunElev * 65 + 24), -skySunZ).normalize();
    skyShaderMaterial.uniforms.uNightWeight.value = curNightWeightRef.current;
    skyShaderMaterial.uniforms.uTime.value = t;

    if (bgColorRef.current) bgColorRef.current.copy(curFogColorRef.current);
    if (fogRef.current) {
      fogRef.current.color.copy(curFogColorRef.current);
      fogRef.current.density = smoothedFogRef.current;
    }

    if (sunRef.current) {
      sunRef.current.position.set(px + sx, py + sy, pz + sz);
      targetRef.current.position.set(px, py, pz);
      targetRef.current.updateMatrixWorld();
      sunRef.current.target = targetRef.current;

      sunRef.current.color.copy(curSunColorRef.current);
      sunRef.current.intensity = curSunIntensityRef.current + flashBoost;
    }

    if (hemiRef.current) {
      hemiRef.current.intensity = curHemiIntensityRef.current + flashBoost * 0.35;
    }

    if (starsMatRef.current) {
      starsMatRef.current.opacity = Math.max(0, curNightWeightRef.current * 0.9);
    }

    if (cloudMatRef.current) {
      cloudMatRef.current.color.copy(curCloudRef.current);
      cloudMatRef.current.emissive.copy(curCloudEmissiveRef.current);
      cloudMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(0.18, 0.32, 1 - curNightWeightRef.current);
    }

    if (cloudsRef.current) {
      cloudsRef.current.visible = !runtimeState.playerDiving;
      if (!runtimeState.playerDiving) {
        if (store.phase !== 'paused') {
          cloudDriftTimeRef.current += dt;
        }
        cloudFrameRef.current = (cloudFrameRef.current || 0) + 1;
        if (cloudFrameRef.current % 3 === 0) {
          const ct = cloudDriftTimeRef.current;
          const cMesh = cloudsRef.current;
          let idx = 0;
          for (let c = 0; c < CLOUD_CLUSTER_COUNT; c++) {
            const cl = cloudClusters[c];
            const span = 370;
            const cx = (((cl.baseX + ct * cl.speed + 185) % span) + span) % span - 185;
            const cy = cl.baseY + Math.sin(ct * 0.28 + cl.bobPhase) * 1.1;
            const cz = cl.baseZ + Math.cos(ct * 0.16 + cl.bobPhase) * 2.2;
            for (let p = 0; p < cl.puffs.length; p++) {
              const pf = cl.puffs[p];
              dummy.position.set(cx + pf.lx, cy + pf.ly, cz + pf.lz);
              dummy.rotation.set(0, pf.rotY, 0);
              dummy.scale.set(pf.sx, pf.sy, pf.sz);
              dummy.updateMatrix();
              cMesh.setMatrixAt(idx++, dummy.matrix);
            }
          }
          cMesh.instanceMatrix.needsUpdate = true;
        }
      }
    }

    const ev = store.activeEvent;
    const isParticleStorm =
      ev === 'rain' || ev === 'sandstorm' || ev === 'snowstorm' || ev === 'eruption';
    if (isParticleStorm) {
      lastActiveWeatherRef.current = ev;
    }
    const targetWeatherOpacity =
      isParticleStorm && !runtimeState.playerDiving && !runtimeState.isUnderground ? 0.62 : 0;
    curWeatherOpacityRef.current = THREE.MathUtils.damp(
      curWeatherOpacityRef.current,
      targetWeatherOpacity,
      runtimeState.playerDiving ? 9 : 0.65,
      dt
    );

    const activeParticleKind = lastActiveWeatherRef.current;
    targetWeatherColorRef.current.set(
      activeParticleKind === 'sandstorm'
        ? '#eab308'
        : activeParticleKind === 'snowstorm'
          ? '#f8fafc'
          : activeParticleKind === 'eruption'
            ? '#fb923c'
            : '#bae6fd'
    );
    curWeatherColorRef.current.lerp(targetWeatherColorRef.current, 1 - Math.exp(-1.5 * dt));

    if (weatherMatRef.current) {
      weatherMatRef.current.opacity = curWeatherOpacityRef.current;
      weatherMatRef.current.color.copy(curWeatherColorRef.current);
    }

    if (store.phase !== 'paused') {
      fireflyTimeRef.current += dt;
      if (fireflyPointsRef.current) {
        fireflyPointsRef.current.visible = !runtimeState.playerDiving && !runtimeState.isUnderground;
        fireflyMaterial.uniforms.uTime.value = fireflyTimeRef.current;
        fireflyMaterial.uniforms.uNightWeight.value = curNightWeightRef.current;
        fireflyMaterial.uniforms.uBaseScale.value = 105 * Math.min(2, gl.getPixelRatio());
      }

      const wMesh = weatherRef.current;
      if (wMesh) {
        wMesh.visible = curWeatherOpacityRef.current > 0.008;
        if (wMesh.visible) {
          for (let i = 0; i < WEATHER_COUNT; i++) {
            const r = weatherParticles[i];
            const fallY =
              activeParticleKind === 'eruption'
                ? ((r.oy + t * (r.speed * 0.35)) % 22)
                : ((r.oy - t * (activeParticleKind === 'snowstorm' ? r.speed * 0.42 : r.speed * 1.15)) % 22 + 22) % 22;
            const windX =
              activeParticleKind === 'sandstorm'
                ? ((r.ox + t * 22) % 46) - 23
                : activeParticleKind === 'rain'
                  ? ((r.ox + t * 6.5) % 46) - 23
                  : activeParticleKind === 'snowstorm'
                    ? ((r.ox + t * 8.5 + Math.sin(t * 2 + i) * 1.2) % 46) - 23
                    : r.ox + Math.sin(t + i) * 0.3;
            dummy.position.set(px + windX, py - 2 + fallY, pz + r.oz);
            dummy.rotation.set(
              0,
              0,
              activeParticleKind === 'sandstorm'
                ? 1.32
                : activeParticleKind === 'rain'
                  ? 0.24
                  : activeParticleKind === 'snowstorm'
                    ? 0.42
                    : 0.1
            );
            dummy.scale.set(
              activeParticleKind === 'snowstorm' || activeParticleKind === 'eruption' ? 3.5 : 1.15,
              activeParticleKind === 'snowstorm' || activeParticleKind === 'eruption'
                ? 0.18
                : activeParticleKind === 'rain'
                  ? 1.45
                  : 1,
              activeParticleKind === 'snowstorm' || activeParticleKind === 'eruption' ? 3.5 : 1.15
            );
            dummy.updateMatrix();
            wMesh.setMatrixAt(i, dummy.matrix);
          }
          wMesh.instanceMatrix.needsUpdate = true;
        }
      }

      if ((ev === 'earthquake' || ev === 'eruption') && store.phase === 'playing') {
        runtimeState.shakeIntensity = Math.max(runtimeState.shakeIntensity, 0.065);
      }
    }
  });

  const shadowMapSize =
    shadowQuality === 'high' ? 2048 : shadowQuality === 'medium' ? 1024 : 512;
  const enableShadows = !isSoftwareGl && shadowQuality !== 'off';
  const enablePost = !isSoftwareGl && graphicsQuality !== 'low';

  const hemiTopColor =
    selectedMap === 'desert'
      ? '#fde6ba'
      : selectedMap === 'frozen'
        ? '#d8f1ff'
        : selectedMap === 'volcanic'
          ? '#d47c6a'
          : selectedMap === 'ancient'
            ? '#b2c8f5'
            : '#b8e3f5';

  const hemiGroundColor =
    selectedMap === 'desert'
      ? '#a87439'
      : selectedMap === 'frozen'
        ? '#67859e'
        : selectedMap === 'volcanic'
          ? '#632515'
          : selectedMap === 'ancient'
            ? '#475249'
            : '#3d5228';

  return (
    <>
      <color ref={bgColorRef} attach="background" args={[bundle.config.fogColor]} />
      <fogExp2 ref={fogRef} attach="fog" args={[bundle.config.fogColor, 0.0072]} />

      <hemisphereLight ref={hemiRef} args={[hemiTopColor, hemiGroundColor, 0.75]} />

      <directionalLight
        ref={sunRef}
        color="#fff3d6"
        intensity={2.15}
        position={[42, 68, 32]}
        castShadow={enableShadows}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={5}
        shadow-camera-far={180}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      <directionalLight color="#9ad6f0" intensity={0.4} position={[-50, 35, -60]} />

      <mesh ref={skyDomeRef} scale={[215, 215, 215]} renderOrder={-10} material={skyShaderMaterial}>
        <sphereGeometry args={[1, 32, 24]} />
      </mesh>

      <instancedMesh ref={cloudsRef} args={[undefined, undefined, CLOUD_PUFF_TOTAL]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial
          ref={cloudMatRef}
          color="#ffffff"
          emissive="#b8daf8"
          emissiveIntensity={0.28}
          roughness={0.96}
          metalness={0}
          fog={false}
        />
      </instancedMesh>

      <instancedMesh ref={starsRef} args={[undefined, undefined, STAR_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[0.7, 0]} />
        <meshBasicMaterial ref={starsMatRef} color="#f8fafc" transparent opacity={0} fog={false} />
      </instancedMesh>

      <points
        ref={fireflyPointsRef}
        geometry={fireflyGeometry}
        material={fireflyMaterial}
        frustumCulled={false}
      />

      <instancedMesh ref={weatherRef} args={[undefined, undefined, WEATHER_COUNT]} frustumCulled={false} visible={false}>
        <boxGeometry args={[0.035, 0.95, 0.035]} />
        <meshBasicMaterial ref={weatherMatRef} color="#bae6fd" transparent opacity={0} depthWrite={false} />
      </instancedMesh>

      {enablePost && (
        <EffectComposer multisampling={0}>
          <Bloom intensity={0.42} luminanceThreshold={0.85} luminanceSmoothing={0.25} mipmapBlur />
          <Vignette eskil={false} offset={0.22} darkness={0.42} />
        </EffectComposer>
      )}
    </>
  );
};
