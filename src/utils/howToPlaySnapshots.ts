import * as THREE from 'three';
import { createHumanoidRig } from '@/src/player/HumanoidRig';
import { createProceduralTextures } from '@/src/utils/textures';
import { CharacterCustomization, MapId } from '@/src/types/game';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';

export type HowToPlayKind = 'race' | 'explore' | 'combat' | 'storm';

const snapshotCache = new Map<string, Record<HowToPlayKind, string>>();

function addSkyAndClouds(
  scene: THREE.Scene,
  zenithHex: string,
  horizonHex: string,
  stormy = false
): void {
  const skyGeo = new THREE.SphereGeometry(90, 20, 14);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(zenithHex) },
      uBot: { value: new THREE.Color(horizonHex) },
    },
    vertexShader: `
      varying float vH;
      void main() {
        vH = clamp(normalize(position).y, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uBot;
      varying float vH;
      void main() {
        gl_FragColor = vec4(mix(uBot, uTop, smoothstep(0.0, 0.72, vH)), 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  const cloudColor = stormy ? '#64748b' : '#ffffff';
  const cloudEmissive = stormy ? '#334155' : '#bfdbfe';
  const cloudMat = new THREE.MeshStandardMaterial({
    color: cloudColor,
    emissive: cloudEmissive,
    emissiveIntensity: 0.25,
    roughness: 0.95,
  });
  const puffGeo = new THREE.IcosahedronGeometry(1, 2);

  const cloudSpots: [number, number, number, number][] = [
    [-14, 12.5, -24, 2.4],
    [2, 14.5, -28, 2.9],
    [17, 11.5, -22, 2.1],
    [-6, 15.5, -34, 3.2],
  ];
  for (const [cx, cy, cz, sc] of cloudSpots) {
    const grp = new THREE.Group();
    grp.position.set(cx, cy, cz);
    const offsets: [number, number, number, number, number, number][] = [
      [0, 0.3, 0, 1.3, 0.7, 1.0],
      [-1.0, -0.1, 0.2, 0.9, 0.55, 0.8],
      [1.05, -0.08, -0.15, 0.95, 0.6, 0.85],
      [0.2, 0.8, 0.1, 0.75, 0.6, 0.75],
    ];
    for (const [ox, oy, oz, sx, sy, sz] of offsets) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.position.set(ox * sc, oy * sc, oz * sc);
      m.scale.set(sx * sc, sy * sc, sz * sc);
      grp.add(m);
    }
    scene.add(grp);
  }
}

function addStylizedTree(
  scene: THREE.Scene,
  x: number,
  y: number,
  z: number,
  barkMap: THREE.Texture,
  foliageHex: string,
  scale = 1
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.34, 2.8, 7),
    new THREE.MeshStandardMaterial({ map: barkMap, color: '#6b4c35', roughness: 0.9 })
  );
  trunk.position.y = 1.4;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.82 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), leafMat);
  c1.position.set(0, 3.1, 0);
  c1.scale.set(1.25, 0.85, 1.25);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), leafMat);
  c2.position.set(0.65, 2.7, 0.35);
  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), leafMat);
  c3.position.set(-0.6, 2.75, -0.3);
  g.add(c1, c2, c3);
  scene.add(g);
}

function addTreasureChestMesh(scene: THREE.Scene, x: number, y: number, z: number, accent = '#fbbf24'): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.55, 0.74),
    new THREE.MeshStandardMaterial({ color: '#5b341b', roughness: 0.65 })
  );
  base.position.y = 0.28;
  g.add(base);

  const trimMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.9, roughness: 0.2 });
  for (const bx of [-0.36, 0.36]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.78), trimMat);
    strap.position.set(bx, 0.28, 0);
    g.add(strap);
  }

  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.26, 0.76),
    new THREE.MeshStandardMaterial({ color: '#6e3e1f', roughness: 0.6 })
  );
  lid.position.set(0, 0.68, -0.18);
  lid.rotation.x = -0.7;
  g.add(lid);

  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.85,
      metalness: 0.35,
      roughness: 0.12,
    })
  );
  gem.position.set(0, 1.05, 0);
  g.add(gem);

  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.15, 24),
    new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.05;
  g.add(aura);

  scene.add(g);
}

function disposeSceneObjects(scene: THREE.Scene): void {
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

function renderFallbackCanvas(kind: HowToPlayKind): string {
  const c = document.createElement('canvas');
  c.width = 520;
  c.height = 240;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const grad = ctx.createLinearGradient(0, 0, 0, 240);
  grad.addColorStop(0, kind === 'storm' ? '#1e293b' : '#1d6fa5');
  grad.addColorStop(1, '#0c2329');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 520, 240);
  return c.toDataURL('image/png');
}

export function getHowToPlaySnapshots(
  customization: CharacterCustomization,
  mapId: MapId
): Record<HowToPlayKind, string> {
  const key = `${mapId}:${customization.presetId}:${customization.outfitColor}:${customization.hairStyle}:${customization.accessory}`;
  const cached = snapshotCache.get(key);
  if (cached) return cached;

  const bundle = getMapBundle(mapId);
  const width = 520;
  const height = 240;

  let renderer: THREE.WebGLRenderer | null = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false,
    });
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const textures = createProceduralTextures(1);
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    const result = {} as Record<HowToPlayKind, string>;

    const buildBaseLights = (scene: THREE.Scene, stormy = false) => {
      const hemi = new THREE.HemisphereLight(
        stormy ? '#7c93b0' : '#cceeff',
        stormy ? '#1f2937' : '#3a5728',
        stormy ? 0.75 : 1.05
      );
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(stormy ? '#bae6fd' : '#fff5d6', stormy ? 1.3 : 2.3);
      sun.position.set(14, 22, 16);
      scene.add(sun);
      const rim = new THREE.DirectionalLight('#7dd3fc', 0.55);
      rim.position.set(-14, 10, -10);
      scene.add(rim);
    };

    // 1. RACE SCENE: Explorer & AI Rival racing for a glowing Relic Crown in the Kingdom
    {
      const scene = new THREE.Scene();
      addSkyAndClouds(scene, '#1f6eb8', bundle.config.skyColor);
      buildBaseLights(scene);

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(70, 50),
        new THREE.MeshStandardMaterial({
          map: textures.terrainColor,
          color: bundle.config.groundTint,
          roughness: 0.88,
        })
      );
      ground.rotation.x = -Math.PI / 2;
      scene.add(ground);

      addStylizedTree(scene, -8.5, 0, -6.5, textures.barkColor, bundle.config.foliagePalette[0], 1.15);
      addStylizedTree(scene, 9.2, 0, -7.5, textures.barkColor, bundle.config.foliagePalette[1], 1.25);
      addStylizedTree(scene, 0.5, 0, -11.5, textures.barkColor, bundle.config.foliagePalette[2], 1.3);

      // Stone pedestal + Golden Relic Chest
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.4, 0.55, 10),
        new THREE.MeshStandardMaterial({ map: textures.stoneRuinColor, color: '#a8a29e', roughness: 0.82 })
      );
      ped.position.set(0, 0.27, -1.0);
      scene.add(ped);
      addTreasureChestMesh(scene, 0, 0.55, -1.0, '#fbbf24');

      // Player Explorer running in from left
      const playerRig = createHumanoidRig(customization, 'player');
      playerRig.setEquippedWeapon('iron_sword');
      playerRig.setAnimState('run');
      playerRig.update(0.22);
      playerRig.root.position.set(-3.4, 0, 0.6);
      playerRig.root.rotation.y = 1.15;
      scene.add(playerRig.root);

      // AI Rival running in from right
      const rivalRig = createHumanoidRig(
        {
          ...customization,
          presetId: 'marcus',
          outfitColor: '#b91c1c',
          trouserColor: '#1e293b',
          accessory: 'goggles',
        },
        'ai'
      );
      rivalRig.setEquippedWeapon('battle_axe');
      rivalRig.setAnimState('run');
      rivalRig.update(0.45);
      rivalRig.root.position.set(3.4, 0, 0.4);
      rivalRig.root.rotation.y = -1.15;
      scene.add(rivalRig.root);

      camera.position.set(0, 3.1, 8.2);
      camera.lookAt(0, 1.35, -0.6);
      renderer.render(scene, camera);
      result.race = canvas.toDataURL('image/png');
      playerRig.dispose();
      rivalRig.dispose();
      disposeSceneObjects(scene);
    }

    // 2. EXPLORE SCENE: Zip-Line, Grand Temple, Flowing River & Underwater Sunken Chest
    {
      const scene = new THREE.Scene();
      addSkyAndClouds(scene, '#1f6eb8', '#b7e8ee');
      buildBaseLights(scene);

      // Riverbed + Flowing Water
      const bed = new THREE.Mesh(
        new THREE.PlaneGeometry(75, 50),
        new THREE.MeshStandardMaterial({ color: '#1b3b36', roughness: 0.95 })
      );
      bed.rotation.x = -Math.PI / 2;
      bed.position.y = -1.6;
      scene.add(bed);

      const river = new THREE.Mesh(
        new THREE.PlaneGeometry(75, 22),
        new THREE.MeshPhysicalMaterial({
          color: bundle.config.waterColor,
          roughness: 0.14,
          metalness: 0.1,
          normalMap: textures.waterNormal,
          transparent: true,
          opacity: 0.72,
        })
      );
      river.rotation.x = -Math.PI / 2;
      river.position.set(0, -0.15, 2.5);
      scene.add(river);

      // Left Cliff & Right Grand Temple Steps
      const leftBank = new THREE.Mesh(
        new THREE.BoxGeometry(10, 4.4, 24),
        new THREE.MeshStandardMaterial({ map: textures.terrainColor, color: bundle.config.groundTint, roughness: 0.9 })
      );
      leftBank.position.set(-10.5, 0.4, -2);
      scene.add(leftBank);

      const templeGroup = new THREE.Group();
      templeGroup.position.set(9.2, -1.6, -3.5);
      [0, 1, 2, 3].forEach((tier) => {
        const s = 9.5 - tier * 1.9;
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(s, 1.25, s),
          new THREE.MeshStandardMaterial({ map: textures.stoneRuinColor, color: '#9ca89d', roughness: 0.85 })
        );
        m.position.y = tier * 1.25 + 0.62;
        templeGroup.add(m);
      });
      scene.add(templeGroup);

      // Zip-line posts + steel cable
      const postMat = new THREE.MeshStandardMaterial({ map: textures.barkColor, color: '#785032', roughness: 0.85 });
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 8), postMat);
      p1.position.set(-7.2, 3.6, 0.5);
      const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.4, 8), postMat);
      p2.position.set(6.8, 4.3, -2.5);
      scene.add(p1, p2);

      const cableStart = new THREE.Vector3(-7.2, 4.9, 0.5);
      const cableEnd = new THREE.Vector3(6.8, 5.1, -2.5);
      const cableMid = cableStart.clone().add(cableEnd).multiplyScalar(0.5);
      const cableDir = cableEnd.clone().sub(cableStart);
      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, cableDir.length(), 6),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.85, roughness: 0.2 })
      );
      cable.position.copy(cableMid);
      cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cableDir.clone().normalize());
      scene.add(cable);

      // Explorer riding the zip-line!
      const zipRig = createHumanoidRig(customization, 'player');
      zipRig.setAnimState('zipline');
      zipRig.update(0.15);
      zipRig.root.position.set(-0.5, 3.55, -0.95);
      zipRig.root.rotation.y = 1.36;
      scene.add(zipRig.root);

      // Sunken Chest visible on riverbed
      addTreasureChestMesh(scene, -1.2, -1.5, 3.2, '#22d3ee');

      camera.position.set(-0.4, 4.2, 11.4);
      camera.lookAt(0, 1.6, -1.2);
      renderer.render(scene, camera);
      result.explore = canvas.toDataURL('image/png');
      zipRig.dispose();
      disposeSceneObjects(scene);
    }

    // 3. COMBAT SCENE: Explorer vs Sanctum Guardian Sentinel with Relic Sword & Slash Arc
    {
      const scene = new THREE.Scene();
      addSkyAndClouds(scene, '#283e6e', '#7fa6bf');
      buildBaseLights(scene);

      const arenaFloor = new THREE.Mesh(
        new THREE.CylinderGeometry(16, 16, 0.6, 24),
        new THREE.MeshStandardMaterial({ map: textures.stoneRuinColor, color: '#788078', roughness: 0.88 })
      );
      arenaFloor.position.y = -0.3;
      scene.add(arenaFloor);

      // Broken pillars behind
      for (const [px, pz, h] of [[-5.5, -5.5, 4.2], [5.8, -6.2, 5.0]]) {
        const pil = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.58, h, 8),
          new THREE.MeshStandardMaterial({ map: textures.stoneRuinColor, color: '#94a3b8', roughness: 0.85 })
        );
        pil.position.set(px, h * 0.5, pz);
        scene.add(pil);
      }

      // Explorer swinging sword
      const heroRig = createHumanoidRig(customization, 'player');
      heroRig.setEquippedWeapon('iron_sword');
      heroRig.setAnimState('attackMelee');
      heroRig.update(0.18);
      heroRig.root.position.set(-2.4, 0, 0.8);
      heroRig.root.rotation.y = 1.3;
      scene.add(heroRig.root);

      // Cyan weapon slash arc
      const slashArc = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.08, 6, 24, Math.PI * 0.72),
        new THREE.MeshBasicMaterial({ color: '#22d3ee' })
      );
      slashArc.position.set(-0.8, 1.3, 0.5);
      slashArc.rotation.set(Math.PI / 2.2, 0.4, -0.3);
      scene.add(slashArc);

      // Armored Sanctum Guardian Sentinel Boss
      const guardian = new THREE.Group();
      guardian.position.set(2.3, 0, -0.5);
      guardian.rotation.y = -0.8;
      const armorMat = new THREE.MeshStandardMaterial({ color: '#4c1d95', metalness: 0.72, roughness: 0.28 });
      const goldMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.88, roughness: 0.22 });
      const gTorso = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.85, 1.1), armorMat);
      gTorso.position.y = 2.05;
      const gCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#a855f7', emissiveIntensity: 1.4 })
      );
      gCore.position.set(0, 2.1, 0.58);
      const gHead = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), armorMat);
      gHead.position.y = 3.45;
      const gCrown = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.65, 4), goldMat);
      gCrown.position.y = 4.18;
      const gLegL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.15, 0.52), armorMat);
      gLegL.position.set(-0.42, 0.58, 0);
      const gLegR = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.15, 0.52), armorMat);
      gLegR.position.set(0.42, 0.58, 0);
      const gHammer = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.9, 0.55), goldMat);
      gHammer.position.set(-1.15, 1.8, 0.65);
      gHammer.rotation.x = 0.5;
      guardian.add(gTorso, gCore, gHead, gCrown, gLegL, gLegR, gHammer);
      scene.add(guardian);

      // Guarded chest behind guardian
      addTreasureChestMesh(scene, 4.6, 0, -3.2, '#fb7185');

      camera.position.set(0, 2.9, 8.0);
      camera.lookAt(0.2, 1.75, -0.3);
      renderer.render(scene, camera);
      result.combat = canvas.toDataURL('image/png');
      heroRig.dispose();
      disposeSceneObjects(scene);
    }

    // 4. STORM & WILDLIFE SCENE: Rainstorm sky, Wooden Bridge, Golden Surge Chest & Apex Tiger
    {
      const scene = new THREE.Scene();
      addSkyAndClouds(scene, '#1e293b', '#475569', true);
      buildBaseLights(scene, true);

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(70, 50),
        new THREE.MeshStandardMaterial({ map: textures.terrainColor, color: '#2b4739', roughness: 0.92 })
      );
      ground.rotation.x = -Math.PI / 2;
      scene.add(ground);

      // Wooden bridge deck behind
      const bridgeDeck = new THREE.Mesh(
        new THREE.BoxGeometry(12, 0.35, 3.4),
        new THREE.MeshStandardMaterial({ map: textures.woodPlankColor, color: '#7c5335', roughness: 0.82 })
      );
      bridgeDeck.position.set(-1.5, 1.8, -5.5);
      scene.add(bridgeDeck);

      // Golden Surge Chest + light beam
      addTreasureChestMesh(scene, -2.4, 0, 0.6, '#fde047');
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.95, 12, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.25, side: THREE.DoubleSide })
      );
      beam.position.set(-2.4, 6.0, 0.6);
      scene.add(beam);

      // Apex Tiger on right rock ridge
      const tiger = new THREE.Group();
      tiger.position.set(2.8, 0, 0.9);
      tiger.rotation.y = -0.85;
      const furMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.65 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.8 });
      const tBody = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 1.55), furMat);
      tBody.position.y = 0.72;
      const tHead = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.54, 0.56), furMat);
      tHead.position.set(0, 0.95, 0.92);
      const tEyeL = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 6, 6),
        new THREE.MeshBasicMaterial({ color: '#fde047' })
      );
      tEyeL.position.set(-0.16, 1.04, 1.18);
      const tEyeR = tEyeL.clone();
      tEyeR.position.x = 0.16;
      tiger.add(tBody, tHead, tEyeL, tEyeR);
      for (const sz of [-0.45, 0, 0.42]) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.45, 0.14), stripeMat);
        st.position.set(0, 0.78, sz);
        tiger.add(st);
      }
      for (const [lx, lz] of [[-0.25, 0.5], [0.25, 0.5], [-0.25, -0.5], [0.25, -0.5]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.2), furMat);
        leg.position.set(lx, 0.27, lz);
        tiger.add(leg);
      }
      scene.add(tiger);

      // Lightning bolt + rain streaks in sky
      const bolt = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 6.5, 0.22),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      bolt.position.set(3.2, 6.8, -9.5);
      bolt.rotation.z = 0.25;
      scene.add(bolt);

      const rainMat = new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.58 });
      const rainGeo = new THREE.BoxGeometry(0.035, 0.95, 0.035);
      for (let i = 0; i < 48; i++) {
        const drop = new THREE.Mesh(rainGeo, rainMat);
        drop.position.set(((i * 7) % 16) - 8, 1.0 + ((i * 5) % 8), ((i * 3) % 10) - 5);
        drop.rotation.z = 0.22;
        scene.add(drop);
      }

      camera.position.set(0, 2.8, 8.2);
      camera.lookAt(0, 1.25, -0.4);
      renderer.render(scene, camera);
      result.storm = canvas.toDataURL('image/png');
      disposeSceneObjects(scene);
    }

    textures.dispose();
    snapshotCache.set(key, result);
    return result;
  } catch {
    const fallback: Record<HowToPlayKind, string> = {
      race: renderFallbackCanvas('race'),
      explore: renderFallbackCanvas('explore'),
      combat: renderFallbackCanvas('combat'),
      storm: renderFallbackCanvas('storm'),
    };
    snapshotCache.set(key, fallback);
    return fallback;
  } finally {
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss?.();
    }
  }
}
