import * as THREE from 'three';
import { WeaponId } from '@/src/types/game';

/**
 * Procedural 3D PBR weapon builders attached to the character's right hand socket
 * and rendered inside the Weapon Shop 3D preview showcase.
 */
export function createWeaponMesh(weaponId: WeaponId, upgradeLevel = 1): THREE.Group {
  const group = new THREE.Group();
  group.name = `weapon_${weaponId}`;

  const lvlBoost = Math.max(0, upgradeLevel - 1) * 0.35;

  const woodMat = new THREE.MeshStandardMaterial({ color: '#784824', roughness: 0.76, metalness: 0.05 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#3b2110', roughness: 0.7, metalness: 0.08 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.88 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.3, metalness: 0.86 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1e1b2e', roughness: 0.28, metalness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.22, metalness: 0.88 });
  const roseGoldMat = new THREE.MeshStandardMaterial({ color: '#f4a261', roughness: 0.2, metalness: 0.9 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.75 });
  const stringMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.45 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.14, metalness: 0.94 });

  const makeGlowMat = (color: string, emissive: string, intensity = 1.4, metalness = 0.25) =>
    new THREE.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity: intensity + lvlBoost,
      roughness: 0.14,
      metalness,
    });

  if (weaponId === 'wooden_sword') {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.18, 8), leatherMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.04), darkWoodMat);
    guard.position.y = 0.095;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.62, 0.018), woodMat);
    blade.position.y = 0.42;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 4), woodMat);
    tip.position.y = 0.785;
    tip.rotation.y = Math.PI / 4;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), darkWoodMat);
    pommel.position.y = -0.105;
    group.add(grip, guard, blade, tip, pommel);
  } else if (weaponId === 'iron_sword') {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.2, 10), leatherMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.034, 0.052), brassMat);
    guard.position.y = 0.105;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.78, 0.016), ironMat);
    blade.position.y = 0.51;
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.64, 0.02), steelMat);
    fuller.position.y = 0.48;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.14, 4), ironMat);
    tip.position.y = 0.96;
    tip.rotation.y = Math.PI / 4;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), brassMat);
    pommel.position.y = -0.115;
    group.add(grip, guard, blade, fuller, tip, pommel);
  } else if (weaponId === 'battle_axe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.05, 10), darkWoodMat);
    shaft.position.y = 0.36;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 10), brassMat);
    collar.position.y = 0.74;
    const bladeGeo = new THREE.BoxGeometry(0.26, 0.24, 0.024);
    const leftBit = new THREE.Mesh(bladeGeo, ironMat);
    leftBit.position.set(-0.14, 0.74, 0);
    leftBit.rotation.z = 0.15;
    const rightBit = new THREE.Mesh(bladeGeo, ironMat);
    rightBit.position.set(0.14, 0.74, 0);
    rightBit.rotation.z = -0.15;
    const leftEdge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.012), edgeMat);
    leftEdge.position.set(-0.27, 0.74, 0);
    const rightEdge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.012), edgeMat);
    rightEdge.position.set(0.27, 0.74, 0);
    const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.18, 4), steelMat);
    spearTip.position.y = 0.96;
    group.add(shaft, collar, leftBit, rightBit, leftEdge, rightEdge, spearTip);
  } else if (weaponId === 'bow') {
    const stave = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.022, 8, 20, Math.PI * 1.15),
      woodMat
    );
    stave.rotation.z = -Math.PI * 0.575;
    stave.position.set(0, 0.05, 0.06);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.18, 8), leatherMat);
    grip.position.set(0, 0.05, 0.06);
    const bowstring = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.08, 6), stringMat);
    bowstring.position.set(0, 0.05, -0.16);
    const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.65, 6), woodMat);
    arrowShaft.rotation.x = Math.PI / 2;
    arrowShaft.position.set(0, 0.08, 0.14);
    const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 4), ironMat);
    arrowTip.rotation.x = Math.PI / 2;
    arrowTip.position.set(0, 0.08, 0.48);
    group.add(stave, grip, bowstring, arrowShaft, arrowTip);
  } else if (weaponId === 'crossbow') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.08, 0.68), darkWoodMat);
    stock.position.set(0, 0.03, 0.2);
    const prod = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.032, 0.045), steelMat);
    prod.position.set(0, 0.06, 0.5);
    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 12), ironMat);
    stirrup.rotation.x = Math.PI / 2;
    stirrup.position.set(0, 0.04, 0.58);
    const stringL = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.36, 6), stringMat);
    stringL.rotation.z = Math.PI / 2 - 0.52;
    stringL.rotation.y = 0.65;
    stringL.position.set(-0.15, 0.06, 0.36);
    const stringR = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.36, 6), stringMat);
    stringR.rotation.z = Math.PI / 2 + 0.52;
    stringR.rotation.y = -0.65;
    stringR.position.set(0.15, 0.06, 0.36);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.46, 6), brassMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 0.085, 0.38);
    group.add(stock, prod, stirrup, stringL, stringR, bolt);
  } else if (weaponId === 'magic_staff') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.38, 10), darkWoodMat);
    staff.position.y = 0.42;
    const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.14, 10), brassMat);
    goldBand.position.y = 1.04;
    const crownProngs = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 16), brassMat);
    crownProngs.position.y = 1.15;
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      makeGlowMat('#c084fc', '#9333ea', 1.4)
    );
    crystal.position.y = 1.18;
    group.add(staff, goldBand, crownProngs, crystal);
  } else if (weaponId === 'dragon_slayer_sword') {
    // Broad obsidian-red greatsword with dragon-wing crossguard and glowing fuller
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.026, 0.26, 10), leatherMat);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), makeGlowMat('#ef4444', '#b91c1c', 1.2));
    pommel.position.y = -0.14;
    const guardCore = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.065), darkSteelMat);
    guardCore.position.y = 0.13;
    const wingL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 4), brassMat);
    wingL.position.set(-0.18, 0.18, 0);
    wingL.rotation.z = 0.65;
    const wingR = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 4), brassMat);
    wingR.position.set(0.18, 0.18, 0);
    wingR.rotation.z = -0.65;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.96, 0.022), darkSteelMat);
    blade.position.y = 0.63;
    const runeFuller = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.78, 0.026),
      makeGlowMat('#fb7185', '#dc2626', 1.55)
    );
    runeFuller.position.y = 0.62;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 4), edgeMat);
    tip.position.y = 1.21;
    tip.rotation.y = Math.PI / 4;
    group.add(grip, pommel, guardCore, wingL, wingR, blade, runeFuller, tip);
  } else if (weaponId === 'shadow_blade') {
    // Sleek obsidian assassin blade with violet energy edge & ring pommel
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.22, 10), darkSteelMat);
    const ringPommel = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.008, 8, 16),
      makeGlowMat('#a855f7', '#7e22ce', 1.5)
    );
    ringPommel.position.y = -0.14;
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 12), darkSteelMat);
    guard.position.y = 0.11;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.86, 0.014), darkSteelMat);
    blade.position.y = 0.55;
    const shadowEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.86, 0.017),
      makeGlowMat('#c084fc', '#9333ea', 1.75)
    );
    shadowEdge.position.set(0.022, 0.55, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18, 4), makeGlowMat('#d8b4fe', '#9333ea', 1.5));
    tip.position.y = 1.07;
    tip.rotation.y = Math.PI / 4;
    group.add(grip, ringPommel, guard, blade, shadowEdge, tip);
  } else if (weaponId === 'thunder_axe') {
    // Storm great-axe with twin electrified blades and copper arc coils
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 1.12, 10), darkSteelMat);
    shaft.position.y = 0.4;
    const coilMat = makeGlowMat('#38bdf8', '#0284c7', 1.7);
    const coil1 = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.01, 8, 14), coilMat);
    coil1.rotation.x = Math.PI / 2;
    coil1.position.y = 0.64;
    const coil2 = coil1.clone();
    coil2.position.y = 0.88;
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.026), steelMat);
    leftWing.position.set(-0.15, 0.76, 0);
    leftWing.rotation.z = 0.22;
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.026), steelMat);
    rightWing.position.set(0.15, 0.76, 0);
    rightWing.rotation.z = -0.22;
    const arcEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.3, 0.016), coilMat);
    arcEdgeL.position.set(-0.29, 0.76, 0);
    const arcEdgeR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.3, 0.016), coilMat);
    arcEdgeR.position.set(0.29, 0.76, 0);
    const stormOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), coilMat);
    stormOrb.position.y = 1.02;
    group.add(shaft, coil1, coil2, leftWing, rightWing, arcEdgeL, arcEdgeR, stormOrb);
  } else if (weaponId === 'phoenix_bow') {
    // Winged gold-and-flame bow with burning ember arrow
    const goldLimb = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.024, 8, 22, Math.PI * 1.2),
      brassMat
    );
    goldLimb.rotation.z = -Math.PI * 0.6;
    goldLimb.position.set(0, 0.05, 0.06);
    const flameMat = makeGlowMat('#fb923c', '#ea580c', 1.85);
    const tipTop = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.16, 5), flameMat);
    tipTop.position.set(0, 0.67, -0.05);
    tipTop.rotation.x = -0.45;
    const tipBot = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.16, 5), flameMat);
    tipBot.position.set(0, -0.57, -0.05);
    tipBot.rotation.x = Math.PI + 0.45;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), darkWoodMat);
    grip.position.set(0, 0.05, 0.06);
    const bowstring = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.18, 6), flameMat);
    bowstring.position.set(0, 0.05, -0.18);
    const fireShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.72, 6), brassMat);
    fireShaft.rotation.x = Math.PI / 2;
    fireShaft.position.set(0, 0.08, 0.16);
    const fireHead = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.1, 5), flameMat);
    fireHead.rotation.x = Math.PI / 2;
    fireHead.position.set(0, 0.08, 0.54);
    group.add(goldLimb, tipTop, tipBot, grip, bowstring, fireShaft, fireHead);
  } else if (weaponId === 'crystal_crossbow') {
    const cyanCrystalMat = makeGlowMat('#22d3ee', '#0891b2', 1.75);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.086, 0.74), darkSteelMat);
    stock.position.set(0, 0.03, 0.22);
    const prodL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.036, 0.048), cyanCrystalMat);
    prodL.position.set(-0.2, 0.06, 0.52);
    prodL.rotation.y = 0.22;
    const prodR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.036, 0.048), cyanCrystalMat);
    prodR.position.set(0.2, 0.06, 0.52);
    prodR.rotation.y = -0.22;
    const sightCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), cyanCrystalMat);
    sightCrystal.position.set(0, 0.11, 0.25);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.52, 6), cyanCrystalMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 0.085, 0.42);
    group.add(stock, prodL, prodR, sightCrystal, bolt);
  } else if (weaponId === 'inferno_staff') {
    const magmaMat = makeGlowMat('#fbbf24', '#ea580c', 2.0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 1.44, 10), darkSteelMat);
    shaft.position.y = 0.46;
    const cageRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 18), brassMat);
    cageRing1.position.y = 1.24;
    const cageRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 18), brassMat);
    cageRing2.position.y = 1.24;
    cageRing2.rotation.y = Math.PI / 2;
    const magmaCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.082, 0), magmaMat);
    magmaCore.position.y = 1.24;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 5), magmaMat);
    spire.position.y = 1.42;
    group.add(shaft, cageRing1, cageRing2, magmaCore, spire);
  } else if (weaponId === 'lightning_sword') {
    const arcMat = makeGlowMat('#93c5fd', '#2563eb', 1.9);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.023, 0.22, 10), darkSteelMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.056), arcMat);
    guard.position.y = 0.11;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.88, 0.016), edgeMat);
    blade.position.y = 0.57;
    const zigL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.74, 0.022), arcMat);
    zigL.position.set(0, 0.56, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.17, 4), arcMat);
    tip.position.y = 1.09;
    tip.rotation.y = Math.PI / 4;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), arcMat);
    pommel.position.y = -0.125;
    group.add(grip, guard, blade, zigL, tip, pommel);
  } else if (weaponId === 'royal_guardian_blade') {
    const sapphireMat = makeGlowMat('#60a5fa', '#1d4ed8', 1.6);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 10), leatherMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.048, 0.064), brassMat);
    guard.position.y = 0.125;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), sapphireMat);
    gem.position.set(0, 0.125, 0.036);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.94, 0.02), brassMat);
    blade.position.y = 0.62;
    const innerEdge = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.86, 0.024), edgeMat);
    innerEdge.position.y = 0.62;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.19, 4), brassMat);
    tip.position.y = 1.18;
    tip.rotation.y = Math.PI / 4;
    group.add(grip, guard, gem, blade, innerEdge, tip);
  } else if (weaponId === 'mythic_dragon_spear') {
    // Long two-handed halberd-spear with crimson starfire spearhead & winged dragon prongs
    const fireMat = makeGlowMat('#fb7185', '#e11d48', 2.0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.56, 12), darkSteelMat);
    shaft.position.y = 0.56;
    const goldWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 10), roseGoldMat);
    goldWrap.position.y = 0.14;
    const fangL = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.28, 4), roseGoldMat);
    fangL.position.set(-0.1, 1.24, 0);
    fangL.rotation.z = 0.45;
    const fangR = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.28, 4), roseGoldMat);
    fangR.position.set(0.1, 1.24, 0);
    fangR.rotation.z = -0.45;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), fireMat);
    core.position.y = 1.32;
    const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.42, 4), fireMat);
    spearHead.position.y = 1.56;
    spearHead.rotation.y = Math.PI / 4;
    group.add(shaft, goldWrap, fangL, fangR, core, spearHead);
  } else {
    // celestial_sword (Mythic)
    const starMat = makeGlowMat('#f9a8d4', '#ec4899', 2.1);
    const auraGoldMat = makeGlowMat('#fde68a', '#f59e0b', 1.4, 0.65);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 10), darkSteelMat);
    const haloGuard = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 8, 20), auraGoldMat);
    haloGuard.position.y = 0.14;
    const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), starMat);
    starCore.position.y = 0.14;
    const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.94, 0.018), auraGoldMat);
    bladeL.position.set(-0.028, 0.66, 0);
    const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.94, 0.018), auraGoldMat);
    bladeR.position.set(0.028, 0.66, 0);
    const astralBeam = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.98, 0.024), starMat);
    astralBeam.position.y = 0.68;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), starMat);
    tip.position.y = 1.24;
    tip.rotation.y = Math.PI / 4;
    group.add(grip, haloGuard, starCore, bladeL, bladeR, astralBeam, tip);
  }

  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
    }
  });

  // Orient weapon naturally in hand
  if (
    weaponId === 'bow' ||
    weaponId === 'crossbow' ||
    weaponId === 'phoenix_bow' ||
    weaponId === 'crystal_crossbow'
  ) {
    group.rotation.set(0, 0, 0);
  } else {
    group.rotation.set(Math.PI * 0.44, 0, 0);
  }

  return group;
}

export function disposeWeaponMesh(group: THREE.Group): void {
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry.dispose();
      if (Array.isArray(m.material)) {
        m.material.forEach((mat) => mats.add(mat));
      } else if (m.material) {
        mats.add(m.material);
      }
    }
  });
  mats.forEach((mat) => mat.dispose());
}
