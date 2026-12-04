import * as THREE from 'three';
import {
  CharacterAnimState,
  CharacterCustomization,
  WeaponId,
} from '@/src/types/game';
import { createFabricTexture, createSkinTexture } from '@/src/utils/textures';
import { createWeaponMesh, disposeWeaponMesh } from './WeaponModels';

export type FacialMood = 'neutral' | 'determined' | 'happy' | 'hurt' | 'focused' | 'sad';

export interface RigController {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Record<CharacterAnimState, THREE.AnimationAction>;
  setAnimState: (next: CharacterAnimState) => void;
  setExpression: (mood: FacialMood) => void;
  setEquippedWeapon: (weaponId: WeaponId, upgradeLevel?: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function makeQuatTrack(
  nodeName: string,
  times: number[],
  eulers: [number, number, number][]
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function makePosTrack(
  nodeName: string,
  times: number[],
  positions: [number, number, number][]
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) {
    values.push(x, y, z);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

function createLatheLimb(
  topR: number,
  midR: number,
  botR: number,
  length: number,
  segments = 14
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(Math.max(0.01, botR * 0.72), -length),
    new THREE.Vector2(botR, -length * 0.92),
    new THREE.Vector2(midR * 0.96, -length * 0.55),
    new THREE.Vector2(midR * 1.06, -length * 0.35),
    new THREE.Vector2(topR, -length * 0.06),
    new THREE.Vector2(Math.max(0.01, topR * 0.75), 0),
  ];
  return new THREE.LatheGeometry(pts, segments);
}

export function createHumanoidRig(
  customization: CharacterCustomization,
  variant: 'player' | 'ai' = 'player'
): RigController {
  const root = new THREE.Group();
  root.name = variant === 'player' ? 'ExplorerRig' : 'RivalRig';

  const isAI = variant === 'ai';
  const skinTex = createSkinTexture(customization.skinTone);
  const outfitTex = createFabricTexture(customization.outfitColor);
  const trouserTex = createFabricTexture(customization.trouserColor);

  const skinMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    roughness: 0.56,
    metalness: 0.02,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(customization.skinTone).lerp(new THREE.Color('#9e4c49'), 0.48),
    roughness: 0.42,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: customization.hairColor,
    roughness: 0.72,
    metalness: 0.08,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    map: outfitTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: isAI ? '#242529' : '#dfd7c5',
    roughness: 0.82,
    metalness: 0.02,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    map: trouserTex,
    roughness: 0.86,
    metalness: 0.03,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: isAI ? '#292222' : '#583822',
    roughness: 0.62,
    metalness: 0.1,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#201814',
    roughness: 0.58,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d99b38',
    roughness: 0.28,
    metalness: 0.82,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color:
      customization.backpackStyle === 'leather'
        ? '#6a4224'
        : customization.backpackStyle === 'tactical'
          ? '#363b42'
          : '#6f5c3e',
    roughness: 0.76,
    metalness: 0.08,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    color: '#f5f2ed',
    roughness: 0.22,
    metalness: 0.0,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: isAI ? '#7f1d1d' : '#2d5e4f',
    roughness: 0.2,
    metalness: 0.05,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: '#0e0e11',
    roughness: 0.12,
  });

  const extraMaterials: THREE.Material[] = [];

  // =========================================================
  // PELVIS (Hip center at y = 0.93m for ~1.78m human height)
  // =========================================================
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, 0.93, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.165, 0.175, 0.16, 14),
    pantsMat
  );
  hipMesh.scale.set(1.16, 1, 0.78);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  const beltMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.174, 0.174, 0.055, 16),
    leatherMat
  );
  beltMesh.scale.set(1.16, 1, 0.8);
  beltMesh.position.y = 0.06;
  pelvis.add(beltMesh);

  const buckleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.05, 0.025), brassMat);
  buckleMesh.position.set(0, 0.06, 0.145);
  pelvis.add(buckleMesh);

  // Belt utility pouch & canteen
  const pouchMesh = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.055), leatherMat);
  pouchMesh.position.set(0.19, 0.02, 0.03);
  pelvis.add(pouchMesh);

  const canteenMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.11, 10), brassMat);
  canteenMesh.position.set(-0.19, 0.01, 0.02);
  pelvis.add(canteenMesh);

  // =========================================================
  // TORSO (Ribcage, Shoulders, Explorer Jacket, Backpack)
  // =========================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  // Sculpted anatomical torso using LatheGeometry scaled along Z for chest depth
  const torsoPts = [
    new THREE.Vector2(0.155, 0.0),
    new THREE.Vector2(0.148, 0.11),
    new THREE.Vector2(0.176, 0.27),
    new THREE.Vector2(0.195, 0.42),
    new THREE.Vector2(0.165, 0.50),
    new THREE.Vector2(0.078, 0.53),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 16);
  const chestMesh = new THREE.Mesh(torsoGeo, jacketMat);
  chestMesh.scale.set(1.1, 1.0, 0.72);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  // Open jacket V-neck showing inner breathable henley shirt
  const innerShirt = new THREE.Mesh(
    new THREE.ConeGeometry(0.085, 0.24, 10),
    shirtMat
  );
  innerShirt.rotation.x = Math.PI;
  innerShirt.position.set(0, 0.41, 0.125);
  innerShirt.scale.set(0.95, 1, 0.28);
  torso.add(innerShirt);

  // Jacket collar & lapels
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.092, 0.024, 8, 16, Math.PI * 1.45),
    jacketMat
  );
  collarRing.rotation.x = Math.PI / 2 + 0.2;
  collarRing.rotation.z = -Math.PI * 0.22;
  collarRing.position.set(0, 0.51, -0.01);
  torso.add(collarRing);

  // Jacket chest pockets & brass buttons
  [-1, 1].forEach((side) => {
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.02), jacketMat);
    pocket.position.set(side * 0.105, 0.34, 0.132);
    pocket.rotation.y = side * 0.18;
    torso.add(pocket);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.48, 0.025), leatherMat);
    strap.position.set(side * 0.11, 0.28, 0.128);
    strap.rotation.z = side * 0.04;
    torso.add(strap);

    const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.46, 0.025), leatherMat);
    backStrap.position.set(side * 0.11, 0.28, -0.132);
    torso.add(backStrap);
  });

  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 8), brassMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.13 + b * 0.085, 0.134);
    torso.add(btn);
  }

  // Backpack Assembly (3 distinct styles)
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.29, -0.195);
  torso.add(backpack);

  if (customization.backpackStyle === 'expedition') {
    const mainPack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.15), packMat);
    mainPack.castShadow = true;
    backpack.add(mainPack);

    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.11, 0.16), leatherMat);
    flap.position.set(0, 0.14, 0.01);
    backpack.add(flap);

    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.32, 12),
      new THREE.MeshStandardMaterial({ color: '#9c7848', roughness: 0.85 })
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.22, 0);
    bedroll.castShadow = true;
    extraMaterials.push(bedroll.material as THREE.Material);
    backpack.add(bedroll);
  } else if (customization.backpackStyle === 'leather') {
    const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.30, 0.13), packMat);
    satchel.castShadow = true;
    backpack.add(satchel);
    const buckleA = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.02), brassMat);
    buckleA.position.set(-0.07, 0.04, -0.07);
    const buckleB = buckleA.clone();
    buckleB.position.x = 0.07;
    backpack.add(buckleA, buckleB);
  } else {
    // Tactical dual-pack
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.34, 0.14), packMat);
    shell.castShadow = true;
    backpack.add(shell);
    const subPack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.06), leatherMat);
    subPack.position.set(0, -0.05, -0.09);
    backpack.add(subPack);
  }

  // =========================================================
  // NECK & SCULPTED HUMAN HEAD + DETAILED FACE
  // =========================================================
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.066, 0.11, 12), skinMat);
  neck.position.set(0, 0.555, 0.005);
  neck.castShadow = true;
  torso.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.60, 0.008);
  torso.add(head);

  // Cranium + tapered sculpted jaw/chin
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.116, 20, 18), skinMat);
  cranium.scale.set(0.92, 1.06, 1.02);
  cranium.position.set(0, 0.14, -0.005);
  cranium.castShadow = true;
  head.add(cranium);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.064, 0.09, 14), skinMat);
  jaw.scale.set(0.9, 1, 0.94);
  jaw.position.set(0, 0.065, 0.016);
  head.add(jaw);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), skinMat);
  chin.scale.set(1.05, 0.8, 0.9);
  chin.position.set(0, 0.025, 0.045);
  head.add(chin);

  // Ears with outer rim
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), skinMat);
    ear.scale.set(0.42, 1.18, 0.72);
    ear.position.set(side * 0.106, 0.125, -0.005);
    ear.rotation.y = side * 0.22;
    head.add(ear);
  });

  // Sculpted Nose (bridge + tip)
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.048, 0.026), skinMat);
  noseBridge.position.set(0, 0.122, 0.108);
  noseBridge.rotation.x = -0.22;
  head.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 10), skinMat);
  noseTip.scale.set(1.1, 0.85, 1.0);
  noseTip.position.set(0, 0.102, 0.121);
  head.add(noseTip);

  // Eyes (Sclera + Iris + Pupil + Catchlight + Eyelids + Brows)
  const leftLid = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), skinMat);
  const rightLid = leftLid.clone();
  const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.011, 0.016), hairMat);
  const rightBrow = leftBrow.clone();

  [-1, 1].forEach((side) => {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.04, 0.145, 0.094);
    eyeSocket.rotation.y = side * 0.14;
    head.add(eyeSocket);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), scleraMat);
    sclera.scale.set(1.15, 0.85, 0.85);
    eyeSocket.add(sclera);

    const iris = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.006, 12), irisMat);
    iris.rotation.x = Math.PI / 2;
    iris.position.z = 0.0145;
    eyeSocket.add(iris);

    const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.007, 10), pupilMat);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.z = 0.015;
    eyeSocket.add(pupil);

    const lid = side < 0 ? leftLid : rightLid;
    lid.position.copy(eyeSocket.position);
    lid.rotation.y = eyeSocket.rotation.y;
    lid.scale.set(1.18, 0.9, 0.92);
    lid.rotation.x = -0.38;
    head.add(lid);

    const brow = side < 0 ? leftBrow : rightBrow;
    brow.position.set(side * 0.041, 0.175, 0.104);
    brow.rotation.y = side * 0.12;
    brow.rotation.z = side * (isAI ? -0.14 : -0.05);
    head.add(brow);
  });

  // Sculpted Upper & Lower Lips (mouthGroup animatable for expressions)
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, 0.068, 0.102);
  head.add(mouthGroup);

  const upperLip = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), lipMat);
  upperLip.scale.set(1.45, 0.35, 0.65);
  upperLip.position.y = 0.005;
  mouthGroup.add(upperLip);

  const lowerLip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), lipMat);
  lowerLip.scale.set(1.35, 0.42, 0.65);
  lowerLip.position.y = -0.006;
  mouthGroup.add(lowerLip);

  // =========================================================
  // HAIRSTYLES (4 detailed hairstyles)
  // =========================================================
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.scale.set(0.95, 1.06, 1.05);
  hairCap.position.set(0, 0.15, -0.012);
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  head.add(hairCap);

  if (customization.hairStyle === 'adventurer') {
    for (let i = -2; i <= 2; i++) {
      const lock = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 8), hairMat);
      lock.position.set(i * 0.036, 0.23, 0.055 - Math.abs(i) * 0.012);
      lock.rotation.x = 0.85;
      lock.rotation.z = -i * 0.18;
      head.add(lock);
    }
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.108, 12, 10), hairMat);
    backHair.scale.set(0.95, 0.9, 0.7);
    backHair.position.set(0, 0.11, -0.068);
    head.add(backHair);
  } else if (customization.hairStyle === 'ponytail') {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 8, 12), leatherMat);
    tie.position.set(0, 0.16, -0.125);
    tie.rotation.x = 0.3;
    head.add(tie);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 10), hairMat);
    tail.position.set(0, 0.06, -0.155);
    tail.rotation.x = 2.85;
    tail.castShadow = true;
    head.add(tail);
  } else if (customization.hairStyle === 'braided') {
    [-1, 1].forEach((side) => {
      for (let b = 0; b < 4; b++) {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.027 - b * 0.004, 8, 8), hairMat);
        bead.position.set(side * (0.095 + b * 0.005), 0.11 - b * 0.045, -0.045 - b * 0.012);
        bead.castShadow = true;
        head.add(bead);
      }
    });
  } else {
    // Cropped cut
    const crownRidge = new THREE.Mesh(new THREE.SphereGeometry(0.114, 14, 10), hairMat);
    crownRidge.scale.set(0.92, 0.55, 0.95);
    crownRidge.position.set(0, 0.215, 0.005);
    head.add(crownRidge);
  }

  // =========================================================
  // ACCESSORIES (hat, goggles, bandana, none)
  // =========================================================
  if (customization.accessory === 'hat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.255, 0.022, 20), leatherMat);
    brim.position.set(0, 0.232, 0.0);
    brim.rotation.x = -0.05;
    brim.castShadow = true;
    head.add(brim);

    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.132, 0.105, 16), leatherMat);
    hatCrown.position.set(0, 0.286, -0.004);
    hatCrown.castShadow = true;
    head.add(hatCrown);

    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.134, 0.134, 0.022, 16), brassMat);
    hatBand.position.set(0, 0.248, -0.004);
    head.add(hatBand);
  } else if (customization.accessory === 'goggles') {
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.123, 0.123, 0.032, 18), leatherMat);
    strap.position.set(0, 0.205, -0.005);
    strap.scale.set(0.95, 1, 1.05);
    head.add(strap);

    const lensMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.12,
      metalness: 0.65,
    });
    extraMaterials.push(lensMat);

    [-1, 1].forEach((side) => {
      const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.025, 12), brassMat);
      frame.rotation.x = Math.PI / 2;
      frame.position.set(side * 0.042, 0.205, 0.112);
      head.add(frame);

      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.028, 12), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(side * 0.042, 0.205, 0.113);
      head.add(lens);
    });
  } else if (customization.accessory === 'bandana') {
    const scarfMat = new THREE.MeshStandardMaterial({
      color: isAI ? '#dc2626' : '#d97706',
      roughness: 0.78,
    });
    extraMaterials.push(scarfMat);

    const neckWrap = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.022, 8, 16), scarfMat);
    neckWrap.rotation.x = Math.PI / 2;
    neckWrap.position.set(0, 0.535, 0.005);
    torso.add(neckWrap);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.15, 8), scarfMat);
    tail.position.set(-0.04, 0.49, -0.07);
    tail.rotation.x = 2.4;
    tail.rotation.z = 0.25;
    torso.add(tail);
  }

  // =========================================================
  // ARMS & 5-FINGERED ARTICULATED HANDS
  // =========================================================
  const fingerPivots: THREE.Group[] = [];

  const weaponMount = new THREE.Group();
  weaponMount.name = 'weaponMount';
  weaponMount.position.set(0, -0.045, 0.015);

  const buildArm = (sideName: 'left' | 'right', xSide: number) => {
    const arm = new THREE.Group();
    arm.name = `${sideName}Arm`;
    arm.position.set(xSide * 0.258, 0.455, 0);
    torso.add(arm);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), jacketMat);
    shoulderCap.castShadow = true;
    arm.add(shoulderCap);

    const upperArm = new THREE.Mesh(createLatheLimb(0.062, 0.056, 0.048, 0.29), jacketMat);
    upperArm.castShadow = true;
    arm.add(upperArm);

    const forearm = new THREE.Group();
    forearm.name = `${sideName}Forearm`;
    forearm.position.set(0, -0.29, 0);
    arm.add(forearm);

    const sleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.053, 0.038, 12), jacketMat);
    sleeveCuff.position.y = -0.015;
    forearm.add(sleeveCuff);

    const lowerArm = new THREE.Mesh(createLatheLimb(0.047, 0.044, 0.035, 0.25), skinMat);
    lowerArm.castShadow = true;
    forearm.add(lowerArm);

    // Sculpted Hand + 5 Individual Fingers
    const hand = new THREE.Group();
    hand.name = `${sideName}Hand`;
    hand.position.set(0, -0.26, 0);
    forearm.add(hand);

    if (sideName === 'right') {
      hand.add(weaponMount);
    }

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.072, 0.066), skinMat);
    palm.position.y = -0.032;
    palm.castShadow = true;
    hand.add(palm);

    // Thumb (2 segments)
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(0, -0.022, 0.034);
    thumbPivot.rotation.x = 0.55;
    thumbPivot.rotation.z = -xSide * 0.32;
    hand.add(thumbPivot);
    const thumbSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.028, 4, 8), skinMat);
    thumbSeg.position.y = -0.018;
    thumbPivot.add(thumbSeg);
    fingerPivots.push(thumbPivot);

    // Index, Middle, Ring, Pinky
    const fingerSpecs = [
      { z: 0.024, len: 0.052, r: 0.0068 },
      { z: 0.008, len: 0.058, r: 0.0071 },
      { z: -0.008, len: 0.053, r: 0.0067 },
      { z: -0.023, len: 0.043, r: 0.0058 },
    ];
    fingerSpecs.forEach((spec) => {
      const fPivot = new THREE.Group();
      fPivot.position.set(0, -0.066, spec.z);
      hand.add(fPivot);

      const prox = new THREE.Mesh(new THREE.CapsuleGeometry(spec.r, spec.len * 0.55, 4, 6), skinMat);
      prox.position.y = -spec.len * 0.35;
      fPivot.add(prox);

      const dist = new THREE.Mesh(new THREE.CapsuleGeometry(spec.r * 0.85, spec.len * 0.42, 4, 6), skinMat);
      dist.position.set(-xSide * 0.003, -spec.len * 0.82, 0);
      dist.rotation.z = -xSide * 0.25;
      fPivot.add(dist);

      fingerPivots.push(fPivot);
    });

    return arm;
  };

  buildArm('left', -1);
  buildArm('right', 1);

  // =========================================================
  // LEGS & HIKING BOOTS (Thigh -> Knee/Shin -> Boot)
  // =========================================================
  const buildLeg = (sideName: 'left' | 'right', xSide: number) => {
    const leg = new THREE.Group();
    leg.name = `${sideName}Leg`;
    leg.position.set(xSide * 0.105, -0.04, 0);
    pelvis.add(leg);

    const thigh = new THREE.Mesh(createLatheLimb(0.088, 0.078, 0.064, 0.42), pantsMat);
    thigh.castShadow = true;
    leg.add(thigh);

    // Cargo pocket on outer thigh
    const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, 0.09), pantsMat);
    cargoPocket.position.set(xSide * 0.072, -0.21, 0.01);
    leg.add(cargoPocket);

    const shin = new THREE.Group();
    shin.name = `${sideName}Shin`;
    shin.position.set(0, -0.42, 0);
    leg.add(shin);

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), leatherMat);
    kneePad.scale.set(0.95, 0.85, 0.65);
    kneePad.position.set(0, 0, 0.028);
    shin.add(kneePad);

    const calf = new THREE.Mesh(createLatheLimb(0.064, 0.068, 0.048, 0.36), pantsMat);
    calf.castShadow = true;
    shin.add(calf);

    // Hiking Boot
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.054, 0.12, 12), bootMat);
    bootShaft.position.set(0, -0.37, 0);
    bootShaft.castShadow = true;
    shin.add(bootShaft);

    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.076, 0.22), bootMat);
    bootFoot.position.set(0, -0.435, 0.045);
    bootFoot.castShadow = true;
    shin.add(bootFoot);

    const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), bootMat);
    bootToe.scale.set(1.0, 0.72, 1.15);
    bootToe.position.set(0, -0.432, 0.14);
    shin.add(bootToe);

    return leg;
  };

  buildLeg('left', -1);
  buildLeg('right', 1);

  // =========================================================
  // 17 ANIMATION CLIPS (Fluid 2-segment arm & leg articulation)
  // =========================================================
  const mixer = new THREE.AnimationMixer(root);

  const idleClip = new THREE.AnimationClip('idle', 2.4, [
    makePosTrack('pelvis', [0, 1.2, 2.4], [[0, 0.93, 0], [0, 0.95, 0], [0, 0.93, 0]]),
    makeQuatTrack('torso', [0, 1.2, 2.4], [[0, 0, 0], [0.025, 0.02, 0], [0, 0, 0]]),
    makeQuatTrack('head', [0, 1.2, 2.4], [[0, 0.03, 0], [-0.02, -0.04, 0], [0, 0.03, 0]]),
    makeQuatTrack('leftArm', [0, 1.2, 2.4], [[0.05, 0, -0.16], [-0.04, 0, -0.19], [0.05, 0, -0.16]]),
    makeQuatTrack('rightArm', [0, 1.2, 2.4], [[-0.04, 0, 0.16], [0.05, 0, 0.19], [-0.04, 0, 0.16]]),
    makeQuatTrack('leftForearm', [0, 2.4], [[-0.14, 0, -0.04], [-0.14, 0, -0.04]]),
    makeQuatTrack('rightForearm', [0, 2.4], [[-0.14, 0, 0.04], [-0.14, 0, 0.04]]),
    makeQuatTrack('leftLeg', [0, 2.4], [[0, 0, 0], [0, 0, 0]]),
    makeQuatTrack('rightLeg', [0, 2.4], [[0, 0, 0], [0, 0, 0]]),
    makeQuatTrack('leftShin', [0, 2.4], [[0.03, 0, 0], [0.03, 0, 0]]),
    makeQuatTrack('rightShin', [0, 2.4], [[0.03, 0, 0], [0.03, 0, 0]]),
  ]);

  const walkClip = new THREE.AnimationClip('walk', 0.84, [
    makePosTrack('pelvis', [0, 0.21, 0.42, 0.63, 0.84], [
      [0, 0.915, 0], [0, 0.96, 0], [0, 0.915, 0], [0, 0.96, 0], [0, 0.915, 0],
    ]),
    makeQuatTrack('torso', [0, 0.42, 0.84], [[0.06, 0.06, 0], [0.06, -0.06, 0], [0.06, 0.06, 0]]),
    makeQuatTrack('head', [0, 0.42, 0.84], [[-0.04, -0.04, 0], [-0.04, 0.04, 0], [-0.04, -0.04, 0]]),
    makeQuatTrack('leftLeg', [0, 0.21, 0.42, 0.63, 0.84], [
      [-0.48, 0, 0], [0.06, 0, 0], [0.46, 0, 0], [-0.12, 0, 0], [-0.48, 0, 0],
    ]),
    makeQuatTrack('rightLeg', [0, 0.21, 0.42, 0.63, 0.84], [
      [0.46, 0, 0], [-0.12, 0, 0], [-0.48, 0, 0], [0.06, 0, 0], [0.46, 0, 0],
    ]),
    makeQuatTrack('leftShin', [0, 0.21, 0.42, 0.63, 0.84], [
      [0.14, 0, 0], [0.1, 0, 0], [0.22, 0, 0], [0.68, 0, 0], [0.14, 0, 0],
    ]),
    makeQuatTrack('rightShin', [0, 0.21, 0.42, 0.63, 0.84], [
      [0.22, 0, 0], [0.68, 0, 0], [0.14, 0, 0], [0.1, 0, 0], [0.22, 0, 0],
    ]),
    makeQuatTrack('leftArm', [0, 0.21, 0.42, 0.63, 0.84], [
      [0.36, 0, -0.15], [0, 0, -0.15], [-0.42, 0, -0.15], [0, 0, -0.15], [0.36, 0, -0.15],
    ]),
    makeQuatTrack('rightArm', [0, 0.21, 0.42, 0.63, 0.84], [
      [-0.42, 0, 0.15], [0, 0, 0.15], [0.36, 0, 0.15], [0, 0, 0.15], [-0.42, 0, 0.15],
    ]),
    makeQuatTrack('leftForearm', [0, 0.42, 0.84], [[-0.35, 0, 0], [-0.55, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('rightForearm', [0, 0.42, 0.84], [[-0.55, 0, 0], [-0.35, 0, 0], [-0.55, 0, 0]]),
  ]);

  const runClip = new THREE.AnimationClip('run', 0.52, [
    makePosTrack('pelvis', [0, 0.13, 0.26, 0.39, 0.52], [
      [0, 0.88, 0], [0, 0.99, 0], [0, 0.88, 0], [0, 0.99, 0], [0, 0.88, 0],
    ]),
    makeQuatTrack('torso', [0, 0.26, 0.52], [[0.22, 0.1, 0], [0.22, -0.1, 0], [0.22, 0.1, 0]]),
    makeQuatTrack('head', [0, 0.26, 0.52], [[-0.14, -0.06, 0], [-0.14, 0.06, 0], [-0.14, -0.06, 0]]),
    makeQuatTrack('leftLeg', [0, 0.13, 0.26, 0.39, 0.52], [
      [-0.86, 0, 0], [0.1, 0, 0], [0.76, 0, 0], [-0.28, 0, 0], [-0.86, 0, 0],
    ]),
    makeQuatTrack('rightLeg', [0, 0.13, 0.26, 0.39, 0.52], [
      [0.76, 0, 0], [-0.28, 0, 0], [-0.86, 0, 0], [0.1, 0, 0], [0.76, 0, 0],
    ]),
    makeQuatTrack('leftShin', [0, 0.13, 0.26, 0.39, 0.52], [
      [0.2, 0, 0], [0.35, 0, 0], [0.4, 0, 0], [1.18, 0, 0], [0.2, 0, 0],
    ]),
    makeQuatTrack('rightShin', [0, 0.13, 0.26, 0.39, 0.52], [
      [0.4, 0, 0], [1.18, 0, 0], [0.2, 0, 0], [0.35, 0, 0], [0.4, 0, 0],
    ]),
    makeQuatTrack('leftArm', [0, 0.13, 0.26, 0.39, 0.52], [
      [0.72, 0, -0.16], [0, 0, -0.16], [-0.82, 0, -0.16], [0, 0, -0.16], [0.72, 0, -0.16],
    ]),
    makeQuatTrack('rightArm', [0, 0.13, 0.26, 0.39, 0.52], [
      [-0.82, 0, 0.16], [0, 0, 0.16], [0.72, 0, 0.16], [0, 0, 0.16], [-0.82, 0, 0.16],
    ]),
    makeQuatTrack('leftForearm', [0, 0.52], [[-1.15, 0, 0], [-1.15, 0, 0]]),
    makeQuatTrack('rightForearm', [0, 0.52], [[-1.15, 0, 0], [-1.15, 0, 0]]),
  ]);

  const jumpClip = new THREE.AnimationClip('jump', 0.45, [
    makePosTrack('pelvis', [0, 0.22, 0.45], [[0, 0.88, 0], [0, 1.0, 0], [0, 0.97, 0]]),
    makeQuatTrack('torso', [0, 0.45], [[0.08, 0, 0], [-0.06, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.45], [[-1.4, 0, 0.28], [-1.95, 0, 0.42]]),
    makeQuatTrack('rightArm', [0, 0.45], [[-1.4, 0, -0.28], [-1.95, 0, -0.42]]),
    makeQuatTrack('leftForearm', [0, 0.45], [[-0.45, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('rightForearm', [0, 0.45], [[-0.45, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('leftLeg', [0, 0.45], [[-0.65, 0, 0], [-0.52, 0, 0]]),
    makeQuatTrack('rightLeg', [0, 0.45], [[0.25, 0, 0], [-0.15, 0, 0]]),
    makeQuatTrack('leftShin', [0, 0.45], [[0.95, 0, 0], [0.8, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.45], [[0.35, 0, 0], [0.55, 0, 0]]),
  ]);

  const fallClip = new THREE.AnimationClip('fall', 0.6, [
    makePosTrack('pelvis', [0, 0.3, 0.6], [[0, 0.93, 0], [0, 0.96, 0], [0, 0.93, 0]]),
    makeQuatTrack('torso', [0, 0.6], [[0.14, 0, 0], [0.14, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.3, 0.6], [[-2.05, 0, 0.62], [-2.25, 0, 0.78], [-2.05, 0, 0.62]]),
    makeQuatTrack('rightArm', [0, 0.3, 0.6], [[-2.05, 0, -0.62], [-2.25, 0, -0.78], [-2.05, 0, -0.62]]),
    makeQuatTrack('leftForearm', [0, 0.6], [[-0.35, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('rightForearm', [0, 0.6], [[-0.35, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('leftLeg', [0, 0.3, 0.6], [[-0.35, 0, 0.1], [-0.45, 0, 0.12], [-0.35, 0, 0.1]]),
    makeQuatTrack('rightLeg', [0, 0.3, 0.6], [[0.25, 0, -0.1], [0.35, 0, -0.12], [0.25, 0, -0.1]]),
    makeQuatTrack('leftShin', [0, 0.6], [[0.5, 0, 0], [0.5, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.6], [[0.25, 0, 0], [0.25, 0, 0]]),
  ]);

  const landClip = new THREE.AnimationClip('land', 0.45, [
    makePosTrack('pelvis', [0, 0.14, 0.45], [[0, 0.92, 0], [0, 0.68, 0], [0, 0.93, 0]]),
    makeQuatTrack('torso', [0, 0.14, 0.45], [[0.12, 0, 0], [0.46, 0, 0], [0, 0, 0]]),
    makeQuatTrack('leftLeg', [0, 0.14, 0.45], [[0, 0, 0], [-0.72, 0, 0.1], [0, 0, 0]]),
    makeQuatTrack('rightLeg', [0, 0.14, 0.45], [[0, 0, 0], [-0.72, 0, -0.1], [0, 0, 0]]),
    makeQuatTrack('leftShin', [0, 0.14, 0.45], [[0.1, 0, 0], [1.15, 0, 0], [0.05, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.14, 0.45], [[0.1, 0, 0], [1.15, 0, 0], [0.05, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.14, 0.45], [[-0.4, 0, 0.35], [0.35, 0, 0.55], [0, 0, 0.09]]),
    makeQuatTrack('rightArm', [0, 0.14, 0.45], [[-0.4, 0, -0.35], [0.35, 0, -0.55], [0, 0, -0.09]]),
  ]);

  const collectClip = new THREE.AnimationClip('collect', 0.55, [
    makePosTrack('pelvis', [0, 0.25, 0.55], [[0, 0.93, 0], [0, 1.02, 0], [0, 0.93, 0]]),
    makeQuatTrack('torso', [0, 0.25, 0.55], [[0, 0, 0], [-0.14, 0.12, 0], [0, 0, 0]]),
    makeQuatTrack('rightArm', [0, 0.25, 0.55], [[0, 0, -0.1], [-2.35, 0, -0.25], [0, 0, -0.1]]),
    makeQuatTrack('leftArm', [0, 0.25, 0.55], [[0, 0, 0.1], [-1.7, 0, 0.32], [0, 0, 0.1]]),
    makeQuatTrack('rightForearm', [0, 0.25, 0.55], [[-0.2, 0, 0], [-0.4, 0, 0], [-0.2, 0, 0]]),
  ]);

  const crouchClip = new THREE.AnimationClip('crouch', 0.9, [
    makePosTrack('pelvis', [0, 0.45, 0.9], [[0, 0.62, 0], [0, 0.64, 0], [0, 0.62, 0]]),
    makeQuatTrack('torso', [0, 0.45, 0.9], [[0.42, 0, 0], [0.45, 0, 0], [0.42, 0, 0]]),
    makeQuatTrack('head', [0, 0.9], [[-0.36, 0, 0], [-0.36, 0, 0]]),
    makeQuatTrack('leftLeg', [0, 0.45, 0.9], [[-0.95, 0, 0.1], [-0.75, 0, 0.1], [-0.95, 0, 0.1]]),
    makeQuatTrack('rightLeg', [0, 0.45, 0.9], [[-0.75, 0, -0.1], [-0.95, 0, -0.1], [-0.75, 0, -0.1]]),
    makeQuatTrack('leftShin', [0, 0.9], [[1.35, 0, 0], [1.35, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.9], [[1.35, 0, 0], [1.35, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.9], [[-0.35, 0, 0.2], [-0.35, 0, 0.2]]),
    makeQuatTrack('rightArm', [0, 0.9], [[-0.35, 0, -0.2], [-0.35, 0, -0.2]]),
    makeQuatTrack('leftForearm', [0, 0.9], [[-0.85, 0, 0], [-0.85, 0, 0]]),
    makeQuatTrack('rightForearm', [0, 0.9], [[-0.85, 0, 0], [-0.85, 0, 0]]),
  ]);

  const climbClip = new THREE.AnimationClip('climb', 0.72, [
    makePosTrack('pelvis', [0, 0.36, 0.72], [[0, 0.93, 0], [0, 0.98, 0], [0, 0.93, 0]]),
    makeQuatTrack('torso', [0, 0.36, 0.72], [[0.14, 0.08, 0], [0.14, -0.08, 0], [0.14, 0.08, 0]]),
    makeQuatTrack('head', [0, 0.72], [[-0.38, 0, 0], [-0.38, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.36, 0.72], [[-2.5, 0, 0.18], [-1.3, 0, 0.22], [-2.5, 0, 0.18]]),
    makeQuatTrack('rightArm', [0, 0.36, 0.72], [[-1.3, 0, -0.22], [-2.5, 0, -0.18], [-1.3, 0, -0.22]]),
    makeQuatTrack('leftForearm', [0, 0.36, 0.72], [[-0.45, 0, 0], [-1.25, 0, 0], [-0.45, 0, 0]]),
    makeQuatTrack('rightForearm', [0, 0.36, 0.72], [[-1.25, 0, 0], [-0.45, 0, 0], [-1.25, 0, 0]]),
    makeQuatTrack('leftLeg', [0, 0.36, 0.72], [[-0.25, 0, 0], [-0.95, 0, 0], [-0.25, 0, 0]]),
    makeQuatTrack('rightLeg', [0, 0.36, 0.72], [[-0.95, 0, 0], [-0.25, 0, 0], [-0.95, 0, 0]]),
    makeQuatTrack('leftShin', [0, 0.36, 0.72], [[0.4, 0, 0], [1.2, 0, 0], [0.4, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.36, 0.72], [[1.2, 0, 0], [0.4, 0, 0], [1.2, 0, 0]]),
  ]);

  const swimClip = new THREE.AnimationClip('swim', 0.9, [
    makePosTrack('pelvis', [0, 0.45, 0.9], [[0, 0.85, 0], [0, 0.92, 0], [0, 0.85, 0]]),
    makeQuatTrack('torso', [0, 0.45, 0.9], [[1.15, 0, 0], [1.05, 0, 0], [1.15, 0, 0]]),
    makeQuatTrack('head', [0, 0.9], [[-0.85, 0, 0], [-0.85, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.45, 0.9], [[-2.4, 0, 0.2], [-0.5, 0, 1.1], [-2.4, 0, 0.2]]),
    makeQuatTrack('rightArm', [0, 0.45, 0.9], [[-2.4, 0, -0.2], [-0.5, 0, -1.1], [-2.4, 0, -0.2]]),
    makeQuatTrack('leftLeg', [0, 0.22, 0.45, 0.67, 0.9], [
      [-0.25, 0, 0], [0.28, 0, 0], [-0.25, 0, 0], [0.28, 0, 0], [-0.25, 0, 0],
    ]),
    makeQuatTrack('rightLeg', [0, 0.22, 0.45, 0.67, 0.9], [
      [0.28, 0, 0], [-0.25, 0, 0], [0.28, 0, 0], [-0.25, 0, 0], [0.28, 0, 0],
    ]),
  ]);

  const slideClip = new THREE.AnimationClip('slide', 0.6, [
    makePosTrack('pelvis', [0, 0.6], [[0, 0.56, 0], [0, 0.56, 0]]),
    makeQuatTrack('torso', [0, 0.6], [[-0.45, 0, 0], [-0.45, 0, 0]]),
    makeQuatTrack('head', [0, 0.6], [[0.35, 0, 0], [0.35, 0, 0]]),
    makeQuatTrack('leftLeg', [0, 0.6], [[-1.15, 0, 0.14], [-1.15, 0, 0.14]]),
    makeQuatTrack('rightLeg', [0, 0.6], [[-0.55, 0, -0.14], [-0.55, 0, -0.14]]),
    makeQuatTrack('leftShin', [0, 0.6], [[0.25, 0, 0], [0.25, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.6], [[1.15, 0, 0], [1.15, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.3, 0.6], [[-0.4, 0, 0.75], [-0.55, 0, 0.85], [-0.4, 0, 0.75]]),
    makeQuatTrack('rightArm', [0, 0.3, 0.6], [[-0.4, 0, -0.75], [-0.55, 0, -0.85], [-0.4, 0, -0.75]]),
  ]);

  const swingClip = new THREE.AnimationClip('swing', 0.8, [
    makePosTrack('pelvis', [0, 0.4, 0.8], [[0, 0.95, 0], [0, 0.98, 0], [0, 0.95, 0]]),
    makeQuatTrack('torso', [0, 0.4, 0.8], [[-0.22, 0, 0], [0.15, 0, 0], [-0.22, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.8], [[-2.85, 0, 0.14], [-2.85, 0, 0.14]]),
    makeQuatTrack('rightArm', [0, 0.8], [[-2.85, 0, -0.14], [-2.85, 0, -0.14]]),
    makeQuatTrack('leftLeg', [0, 0.4, 0.8], [[-0.45, 0, 0], [0.25, 0, 0], [-0.45, 0, 0]]),
    makeQuatTrack('rightLeg', [0, 0.4, 0.8], [[-0.35, 0, 0], [0.32, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('leftShin', [0, 0.8], [[0.75, 0, 0], [0.75, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.8], [[0.75, 0, 0], [0.75, 0, 0]]),
  ]);

  const openChestClip = new THREE.AnimationClip('openChest', 0.9, [
    makePosTrack('pelvis', [0, 0.35, 0.9], [[0, 0.93, 0], [0, 0.76, 0], [0, 0.93, 0]]),
    makeQuatTrack('torso', [0, 0.35, 0.9], [[0, 0, 0], [0.55, 0, 0], [0, 0, 0]]),
    makeQuatTrack('leftLeg', [0, 0.35, 0.9], [[0, 0, 0], [-0.55, 0, 0], [0, 0, 0]]),
    makeQuatTrack('rightLeg', [0, 0.35, 0.9], [[0, 0, 0], [-0.55, 0, 0], [0, 0, 0]]),
    makeQuatTrack('leftShin', [0, 0.35, 0.9], [[0, 0, 0], [0.85, 0, 0], [0, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.35, 0.9], [[0, 0, 0], [0.85, 0, 0], [0, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.35, 0.65, 0.9], [[0, 0, 0.1], [-1.05, 0, 0.2], [-1.75, 0, 0.2], [0, 0, 0.1]]),
    makeQuatTrack('rightArm', [0, 0.35, 0.65, 0.9], [[0, 0, -0.1], [-1.05, 0, -0.2], [-1.75, 0, -0.2], [0, 0, -0.1]]),
  ]);

  const puzzleClip = new THREE.AnimationClip('puzzle', 1.2, [
    makePosTrack('pelvis', [0, 0.6, 1.2], [[0, 0.93, 0], [0, 0.91, 0], [0, 0.93, 0]]),
    makeQuatTrack('torso', [0, 0.6, 1.2], [[0.14, -0.08, 0], [0.16, 0.08, 0], [0.14, -0.08, 0]]),
    makeQuatTrack('head', [0, 0.6, 1.2], [[0.12, -0.1, 0], [0.12, 0.1, 0], [0.12, -0.1, 0]]),
    makeQuatTrack('rightArm', [0, 0.6, 1.2], [[-1.0, 0, -0.15], [-1.35, 0, -0.1], [-1.0, 0, -0.15]]),
    makeQuatTrack('rightForearm', [0, 0.6, 1.2], [[-0.65, 0, 0], [-0.35, 0, 0], [-0.65, 0, 0]]),
    makeQuatTrack('leftArm', [0, 1.2], [[-0.45, 0, 0.15], [-0.45, 0, 0.15]]),
  ]);

  const damageClip = new THREE.AnimationClip('damage', 0.5, [
    makePosTrack('pelvis', [0, 0.18, 0.5], [[0, 0.93, 0], [0, 0.86, -0.08], [0, 0.93, 0]]),
    makeQuatTrack('torso', [0, 0.18, 0.5], [[0, 0, 0], [-0.38, 0.14, -0.12], [0, 0, 0]]),
    makeQuatTrack('head', [0, 0.18, 0.5], [[0, 0, 0], [-0.32, 0.22, 0], [0, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.18, 0.5], [[0, 0, 0.1], [-0.85, 0, 0.72], [0, 0, 0.1]]),
    makeQuatTrack('rightArm', [0, 0.18, 0.5], [[0, 0, -0.1], [-0.85, 0, -0.72], [0, 0, -0.1]]),
  ]);

  const victoryClip = new THREE.AnimationClip('victory', 1.4, [
    makePosTrack('pelvis', [0, 0.35, 0.7, 1.05, 1.4], [
      [0, 0.93, 0], [0, 1.12, 0], [0, 0.93, 0], [0, 1.08, 0], [0, 0.93, 0],
    ]),
    makeQuatTrack('torso', [0, 0.7, 1.4], [[-0.1, 0, 0], [-0.14, 0, 0], [-0.1, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.7, 1.4], [[-2.65, 0, 0.35], [-2.85, 0, 0.45], [-2.65, 0, 0.35]]),
    makeQuatTrack('rightArm', [0, 0.7, 1.4], [[-2.65, 0, -0.35], [-2.85, 0, -0.45], [-2.65, 0, -0.35]]),
    makeQuatTrack('leftLeg', [0, 0.35, 0.7, 1.4], [[0, 0, 0.1], [-0.25, 0, 0.15], [0, 0, 0.1], [0, 0, 0.1]]),
    makeQuatTrack('rightLeg', [0, 0.35, 0.7, 1.4], [[0, 0, -0.1], [0.2, 0, -0.15], [0, 0, -0.1], [0, 0, -0.1]]),
  ]);

  const defeatClip = new THREE.AnimationClip('defeat', 1.8, [
    makePosTrack('pelvis', [0, 0.6, 1.8], [[0, 0.93, 0], [0, 0.68, 0], [0, 0.68, 0]]),
    makeQuatTrack('torso', [0, 0.6, 1.8], [[0, 0, 0], [0.48, 0, 0], [0.52, 0, 0]]),
    makeQuatTrack('head', [0, 0.6, 1.8], [[0, 0, 0], [0.42, 0, 0], [0.44, -0.12, 0]]),
    makeQuatTrack('leftArm', [0, 0.6, 1.8], [[0, 0, 0.1], [-0.6, 0, 0.1], [-0.55, 0, 0.1]]),
    makeQuatTrack('rightArm', [0, 0.6, 1.8], [[0, 0, -0.1], [-0.6, 0, -0.1], [-0.55, 0, -0.1]]),
    makeQuatTrack('leftLeg', [0, 0.6, 1.8], [[0, 0, 0], [-0.6, 0, 0], [-0.6, 0, 0]]),
    makeQuatTrack('rightLeg', [0, 0.6, 1.8], [[0, 0, 0], [-0.6, 0, 0], [-0.6, 0, 0]]),
    makeQuatTrack('leftShin', [0, 0.6, 1.8], [[0, 0, 0], [1.15, 0, 0], [1.15, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.6, 1.8], [[0, 0, 0], [1.15, 0, 0], [1.15, 0, 0]]),
  ]);

  const attackMeleeClip = new THREE.AnimationClip('attackMelee', 0.42, [
    makePosTrack('pelvis', [0, 0.14, 0.28, 0.42], [
      [0, 0.93, 0], [0, 0.9, -0.03], [0, 0.91, 0.06], [0, 0.93, 0],
    ]),
    makeQuatTrack('torso', [0, 0.14, 0.28, 0.42], [
      [0, 0, 0], [0.06, -0.45, 0], [0.22, 0.52, 0], [0, 0, 0],
    ]),
    makeQuatTrack('rightArm', [0, 0.14, 0.26, 0.42], [
      [-0.35, 0, -0.1], [-2.25, -0.25, -0.42], [-0.42, 0.35, 0.22], [-0.04, 0, -0.09],
    ]),
    makeQuatTrack('rightForearm', [0, 0.14, 0.26, 0.42], [
      [-0.4, 0, 0], [-0.95, 0, 0], [-0.22, 0, 0], [-0.18, 0, 0],
    ]),
    makeQuatTrack('leftArm', [0, 0.14, 0.28, 0.42], [
      [0, 0, 0.1], [-0.65, 0.2, 0.35], [0.45, -0.2, 0.25], [0.05, 0, 0.09],
    ]),
  ]);

  const attackRangedClip = new THREE.AnimationClip('attackRanged', 0.42, [
    makePosTrack('pelvis', [0, 0.2, 0.42], [[0, 0.93, 0], [0, 0.91, -0.02], [0, 0.93, 0]]),
    makeQuatTrack('torso', [0, 0.2, 0.42], [[0, -0.18, 0], [0, -0.22, 0], [0, 0, 0]]),
    makeQuatTrack('rightArm', [0, 0.18, 0.42], [
      [-1.42, 0, -0.1], [-1.52, -0.08, -0.12], [-0.04, 0, -0.09],
    ]),
    makeQuatTrack('rightForearm', [0, 0.18, 0.42], [[-0.18, 0, 0], [-0.12, 0, 0], [-0.18, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.18, 0.42], [
      [-1.32, 0.35, 0.1], [-1.38, 0.55, 0.18], [0.05, 0, 0.09],
    ]),
    makeQuatTrack('leftForearm', [0, 0.18, 0.42], [[-1.05, 0, 0], [-1.45, 0, 0], [-0.18, 0, 0]]),
  ]);

  const deathClip = new THREE.AnimationClip('death', 0.85, [
    makePosTrack('pelvis', [0, 0.35, 0.85], [[0, 0.93, 0], [0, 0.46, -0.12], [0, 0.22, -0.24]]),
    makeQuatTrack('pelvis', [0, 0.45, 0.85], [[0, 0, 0], [-0.65, 0, 0.12], [-1.42, 0, 0.18]]),
    makeQuatTrack('torso', [0, 0.85], [[0, 0, 0], [-0.15, 0, 0]]),
    makeQuatTrack('head', [0, 0.85], [[0, 0, 0], [0.22, 0.28, 0]]),
    makeQuatTrack('leftArm', [0, 0.85], [[0, 0, 0.1], [-0.35, 0, 0.95]]),
    makeQuatTrack('rightArm', [0, 0.85], [[0, 0, -0.1], [-0.35, 0, -0.95]]),
    makeQuatTrack('leftLeg', [0, 0.85], [[0, 0, 0], [0.15, 0, 0.15]]),
    makeQuatTrack('rightLeg', [0, 0.85], [[0, 0, 0], [0.2, 0, -0.15]]),
  ]);

  const diveClip = new THREE.AnimationClip('dive', 0.8, [
    makePosTrack('pelvis', [0, 0.4, 0.8], [[0, 0.82, 0], [0, 0.86, 0], [0, 0.82, 0]]),
    makeQuatTrack('torso', [0, 0.4, 0.8], [[1.42, 0, 0], [1.46, 0, 0], [1.42, 0, 0]]),
    makeQuatTrack('head', [0, 0.8], [[-1.08, 0, 0], [-1.08, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.4, 0.8], [[-2.75, 0, 0.16], [-2.55, 0, 0.24], [-2.75, 0, 0.16]]),
    makeQuatTrack('rightArm', [0, 0.4, 0.8], [[-2.75, 0, -0.16], [-2.55, 0, -0.24], [-2.75, 0, -0.16]]),
    makeQuatTrack('leftForearm', [0, 0.8], [[-0.22, 0, 0], [-0.22, 0, 0]]),
    makeQuatTrack('rightForearm', [0, 0.8], [[-0.22, 0, 0], [-0.22, 0, 0]]),
    makeQuatTrack('leftLeg', [0, 0.2, 0.4, 0.6, 0.8], [
      [-0.18, 0, 0], [0.22, 0, 0], [-0.18, 0, 0], [0.22, 0, 0], [-0.18, 0, 0],
    ]),
    makeQuatTrack('rightLeg', [0, 0.2, 0.4, 0.6, 0.8], [
      [0.22, 0, 0], [-0.18, 0, 0], [0.22, 0, 0], [-0.18, 0, 0], [0.22, 0, 0],
    ]),
  ]);

  const ziplineClip = new THREE.AnimationClip('zipline', 0.9, [
    makePosTrack('pelvis', [0, 0.45, 0.9], [[0, 0.92, 0], [0, 0.95, 0], [0, 0.92, 0]]),
    makeQuatTrack('torso', [0, 0.45, 0.9], [[-0.16, 0, 0], [-0.12, 0, 0], [-0.16, 0, 0]]),
    makeQuatTrack('head', [0, 0.9], [[0.14, 0, 0], [0.14, 0, 0]]),
    makeQuatTrack('leftArm', [0, 0.9], [[-2.92, 0, 0.18], [-2.92, 0, 0.18]]),
    makeQuatTrack('rightArm', [0, 0.9], [[-2.92, 0, -0.18], [-2.92, 0, -0.18]]),
    makeQuatTrack('leftForearm', [0, 0.9], [[-0.35, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('rightForearm', [0, 0.9], [[-0.35, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('leftLeg', [0, 0.45, 0.9], [[-0.65, 0, 0.08], [-0.55, 0, 0.08], [-0.65, 0, 0.08]]),
    makeQuatTrack('rightLeg', [0, 0.45, 0.9], [[-0.52, 0, -0.08], [-0.62, 0, -0.08], [-0.52, 0, -0.08]]),
    makeQuatTrack('leftShin', [0, 0.9], [[0.95, 0, 0], [0.95, 0, 0]]),
    makeQuatTrack('rightShin', [0, 0.9], [[0.95, 0, 0], [0.95, 0, 0]]),
  ]);

  const actions: Record<CharacterAnimState, THREE.AnimationAction> = {
    idle: mixer.clipAction(idleClip),
    walk: mixer.clipAction(walkClip),
    run: mixer.clipAction(runClip),
    jump: mixer.clipAction(jumpClip),
    fall: mixer.clipAction(fallClip),
    land: mixer.clipAction(landClip),
    collect: mixer.clipAction(collectClip),
    crouch: mixer.clipAction(crouchClip),
    climb: mixer.clipAction(climbClip),
    swim: mixer.clipAction(swimClip),
    dive: mixer.clipAction(diveClip),
    slide: mixer.clipAction(slideClip),
    swing: mixer.clipAction(swingClip),
    zipline: mixer.clipAction(ziplineClip),
    openChest: mixer.clipAction(openChestClip),
    puzzle: mixer.clipAction(puzzleClip),
    damage: mixer.clipAction(damageClip),
    victory: mixer.clipAction(victoryClip),
    defeat: mixer.clipAction(defeatClip),
    attackMelee: mixer.clipAction(attackMeleeClip),
    attackRanged: mixer.clipAction(attackRangedClip),
    death: mixer.clipAction(deathClip),
  };

  actions.land.setLoop(THREE.LoopOnce, 1);
  actions.land.clampWhenFinished = true;
  actions.collect.setLoop(THREE.LoopOnce, 1);
  actions.openChest.setLoop(THREE.LoopOnce, 1);
  actions.damage.setLoop(THREE.LoopOnce, 1);
  actions.attackMelee.setLoop(THREE.LoopOnce, 1);
  actions.attackRanged.setLoop(THREE.LoopOnce, 1);
  actions.jump.setLoop(THREE.LoopOnce, 1);
  actions.jump.clampWhenFinished = true;
  actions.defeat.setLoop(THREE.LoopOnce, 1);
  actions.defeat.clampWhenFinished = true;
  actions.death.setLoop(THREE.LoopOnce, 1);
  actions.death.clampWhenFinished = true;

  let current: CharacterAnimState = 'idle';
  let currentMood: FacialMood = isAI ? 'determined' : 'neutral';
  let blinkTimer = 2.4;
  let fingerCurl = 0.25;
  let currentWeaponGroup: THREE.Group | null = null;
  let equippedWeaponId: WeaponId | null = null;
  let equippedWeaponLevel = 1;
  let weaponSwapScale = 1;
  actions.idle.play();

  const setEquippedWeapon = (weaponId: WeaponId, upgradeLevel = 1) => {
    if (
      equippedWeaponId === weaponId &&
      equippedWeaponLevel === upgradeLevel &&
      currentWeaponGroup
    ) {
      return;
    }
    if (currentWeaponGroup) {
      weaponMount.remove(currentWeaponGroup);
      disposeWeaponMesh(currentWeaponGroup);
      currentWeaponGroup = null;
    }
    equippedWeaponId = weaponId;
    equippedWeaponLevel = upgradeLevel;
    currentWeaponGroup = createWeaponMesh(weaponId, upgradeLevel);
    weaponSwapScale = 0.28;
    currentWeaponGroup.scale.setScalar(weaponSwapScale);
    weaponMount.add(currentWeaponGroup);
  };

  const setExpression = (mood: FacialMood) => {
    currentMood = mood;
    if (mood === 'happy') {
      leftBrow.rotation.z = -0.14;
      rightBrow.rotation.z = 0.14;
      mouthGroup.scale.set(1.2, 1.15, 1);
    } else if (mood === 'hurt') {
      leftBrow.rotation.z = 0.22;
      rightBrow.rotation.z = -0.22;
      mouthGroup.scale.set(0.88, 1.5, 1);
    } else if (mood === 'determined' || mood === 'focused') {
      leftBrow.rotation.z = 0.16;
      rightBrow.rotation.z = -0.16;
      mouthGroup.scale.set(0.95, 0.85, 1);
    } else if (mood === 'sad') {
      leftBrow.rotation.z = -0.22;
      rightBrow.rotation.z = 0.22;
      mouthGroup.scale.set(0.9, 0.85, 1);
    } else {
      leftBrow.rotation.z = -0.05;
      rightBrow.rotation.z = 0.05;
      mouthGroup.scale.set(1, 1, 1);
    }
  };

  const setAnimState = (next: CharacterAnimState) => {
    if (next === current) return;
    const prevAction = actions[current];
    const nextAction = actions[next];
    nextAction.reset();
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    const fadeDur =
      next === 'land' || next === 'damage' || next === 'attackMelee' || next === 'attackRanged'
        ? 0.07
        : 0.16;
    prevAction.crossFadeTo(nextAction, fadeDur, true);
    current = next;

    // Sync facial expression automatically with animation state
    if (next === 'victory' || next === 'collect') setExpression('happy');
    else if (next === 'damage' || next === 'death') setExpression('hurt');
    else if (next === 'defeat') setExpression('sad');
    else if (
      next === 'puzzle' ||
      next === 'climb' ||
      next === 'swing' ||
      next === 'zipline' ||
      next === 'dive' ||
      next === 'attackMelee' ||
      next === 'attackRanged'
    ) {
      setExpression('focused');
    } else if (next === 'run') setExpression('determined');
    else setExpression(isAI ? 'determined' : 'neutral');
  };

  const update = (dt: number) => {
    mixer.update(dt);

    if (currentWeaponGroup && weaponSwapScale < 0.999) {
      weaponSwapScale = THREE.MathUtils.damp(weaponSwapScale, 1, 16, dt);
      currentWeaponGroup.scale.setScalar(weaponSwapScale);
    }

    // Natural eye blinking + hurt squint
    blinkTimer -= dt;
    let lidPitch = -0.42;
    if (currentMood === 'hurt') {
      lidPitch = 0.15;
    } else if (blinkTimer <= 0) {
      lidPitch = 0.28;
      if (blinkTimer <= -0.14) {
        blinkTimer = 2.6 + Math.random() * 2.4;
      }
    }
    leftLid.rotation.x = THREE.MathUtils.damp(leftLid.rotation.x, lidPitch, 22, dt);
    rightLid.rotation.x = leftLid.rotation.x;

    // Articulated finger curl based on action (grip on weapon/climb/swing/zipline/run, open on swim/dive)
    const targetCurl =
      current === 'climb' ||
      current === 'swing' ||
      current === 'zipline' ||
      current === 'openChest' ||
      current === 'attackMelee' ||
      current === 'attackRanged'
        ? 0.92
        : current === 'run' || current === 'victory'
          ? 0.65
          : current === 'swim' || current === 'dive'
            ? 0.12
            : 0.38;
    fingerCurl = THREE.MathUtils.damp(fingerCurl, targetCurl, 10, dt);
    for (const fp of fingerPivots) {
      fp.rotation.z = -fingerCurl * 0.55;
    }
  };

  const dispose = () => {
    mixer.stopAllAction();
    if (currentWeaponGroup) {
      weaponMount.remove(currentWeaponGroup);
      disposeWeaponMesh(currentWeaponGroup);
      currentWeaponGroup = null;
    }
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    skinTex.dispose();
    outfitTex.dispose();
    trouserTex.dispose();
    skinMat.dispose();
    lipMat.dispose();
    hairMat.dispose();
    jacketMat.dispose();
    shirtMat.dispose();
    pantsMat.dispose();
    leatherMat.dispose();
    bootMat.dispose();
    brassMat.dispose();
    packMat.dispose();
    scleraMat.dispose();
    irisMat.dispose();
    pupilMat.dispose();
    extraMaterials.forEach((m) => m.dispose());
  };

  return {
    root,
    mixer,
    actions,
    setAnimState,
    setExpression,
    setEquippedWeapon,
    update,
    dispose,
  };
}
