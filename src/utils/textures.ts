import * as THREE from 'three';
import { createRng } from './rng';

export interface ProceduralTextureSet {
  terrainColor: THREE.CanvasTexture;
  terrainRoughness: THREE.CanvasTexture;
  rockColor: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  woodPlankColor: THREE.CanvasTexture;
  stoneRuinColor: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  leafAlpha: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(
  maxAnisotropy = 4,
  textureQuality: 'low' | 'medium' | 'high' = 'high'
): ProceduralTextureSet {
  const rng = createRng(90210);
  const hiSize = textureQuality === 'low' ? 128 : textureQuality === 'medium' ? 256 : 512;
  const medSize = textureQuality === 'low' ? 128 : 256;
  const scaleHi = hiSize / 512;
  const scaleMed = medSize / 256;

  // 1. Neutral luminance micro-detail map so per-world biome vertexColors stay true & vibrant
  const tCanvas = document.createElement('canvas');
  tCanvas.width = hiSize;
  tCanvas.height = hiSize;
  const tCtx = tCanvas.getContext('2d')!;
  tCtx.fillStyle = '#dcdcdc';
  tCtx.fillRect(0, 0, hiSize, hiSize);
  for (let i = 0; i < Math.floor(6500 * scaleHi); i++) {
    const x = rng() * hiSize;
    const y = rng() * hiSize;
    const r = (1 + rng() * 4) * scaleHi;
    const pick = rng();
    if (pick < 0.45) tCtx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    else if (pick < 0.75) tCtx.fillStyle = 'rgba(182, 182, 182, 0.24)';
    else if (pick < 0.92) tCtx.fillStyle = 'rgba(205, 200, 192, 0.22)';
    else tCtx.fillStyle = 'rgba(240, 240, 236, 0.22)';
    tCtx.beginPath();
    tCtx.arc(x, y, r, 0, Math.PI * 2);
    tCtx.fill();
  }
  const terrainColor = configureTexture(new THREE.CanvasTexture(tCanvas), true, 28, 28, maxAnisotropy);

  // Terrain roughness map
  const trCanvas = document.createElement('canvas');
  trCanvas.width = medSize;
  trCanvas.height = medSize;
  const trCtx = trCanvas.getContext('2d')!;
  trCtx.fillStyle = '#d4d4d4';
  trCtx.fillRect(0, 0, medSize, medSize);
  for (let i = 0; i < Math.floor(2000 * scaleMed); i++) {
    const x = rng() * medSize;
    const y = rng() * medSize;
    const v = Math.floor(170 + rng() * 75);
    trCtx.fillStyle = `rgb(${v},${v},${v})`;
    trCtx.fillRect(x, y, 4 * scaleMed, 4 * scaleMed);
  }
  const terrainRoughness = configureTexture(new THREE.CanvasTexture(trCanvas), false, 28, 28, maxAnisotropy);

  // 2. Rock color + bump
  const rCanvas = document.createElement('canvas');
  rCanvas.width = hiSize;
  rCanvas.height = hiSize;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#626661';
  rCtx.fillRect(0, 0, hiSize, hiSize);
  for (let i = 0; i < Math.floor(4500 * scaleHi); i++) {
    const x = rng() * hiSize;
    const y = rng() * hiSize;
    const w = (3 + rng() * 14) * scaleHi;
    const h = (2 + rng() * 8) * scaleHi;
    const shade = Math.floor(72 + rng() * 58);
    const moss = rng() > 0.88;
    rCtx.fillStyle = moss
      ? 'rgba(65, 92, 48, 0.32)'
      : `rgba(${shade}, ${shade + 2}, ${shade - 3}, 0.35)`;
    rCtx.fillRect(x, y, w, h);
  }
  rCtx.strokeStyle = 'rgba(32, 34, 32, 0.45)';
  rCtx.lineWidth = Math.max(1, 1.5 * scaleHi);
  for (let i = 0; i < 36; i++) {
    rCtx.beginPath();
    let cx = rng() * hiSize;
    let cy = rng() * hiSize;
    rCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rng() - 0.5) * 40 * scaleHi;
      cy += (rng() - 0.5) * 40 * scaleHi;
      rCtx.lineTo(cx, cy);
    }
    rCtx.stroke();
  }
  const rockColor = configureTexture(new THREE.CanvasTexture(rCanvas), true, 3, 3, maxAnisotropy);

  const rbCanvas = document.createElement('canvas');
  rbCanvas.width = medSize;
  rbCanvas.height = medSize;
  const rbCtx = rbCanvas.getContext('2d')!;
  rbCtx.fillStyle = '#808080';
  rbCtx.fillRect(0, 0, medSize, medSize);
  for (let i = 0; i < Math.floor(2500 * scaleMed); i++) {
    const v = Math.floor(60 + rng() * 140);
    rbCtx.fillStyle = `rgb(${v},${v},${v})`;
    rbCtx.fillRect(rng() * medSize, rng() * medSize, (4 + rng() * 8) * scaleMed, (3 + rng() * 6) * scaleMed);
  }
  const rockBump = configureTexture(new THREE.CanvasTexture(rbCanvas), false, 3, 3, maxAnisotropy);

  // 3. Tree bark texture
  const bCanvas = document.createElement('canvas');
  bCanvas.width = medSize;
  bCanvas.height = medSize;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#533b28';
  bCtx.fillRect(0, 0, medSize, medSize);
  for (let i = 0; i < Math.floor(600 * scaleMed); i++) {
    const x = rng() * medSize;
    const y = rng() * medSize;
    const h = (14 + rng() * 44) * scaleMed;
    bCtx.fillStyle = rng() > 0.5 ? 'rgba(38, 25, 16, 0.5)' : 'rgba(98, 72, 48, 0.35)';
    bCtx.fillRect(x, y, (2 + rng() * 4) * scaleMed, h);
  }
  const barkColor = configureTexture(new THREE.CanvasTexture(bCanvas), true, 2, 4, maxAnisotropy);

  // 4. Weathered wood planks for suspension bridge
  const wCanvas = document.createElement('canvas');
  wCanvas.width = medSize;
  wCanvas.height = medSize;
  const wCtx = wCanvas.getContext('2d')!;
  wCtx.fillStyle = '#755033';
  wCtx.fillRect(0, 0, medSize, medSize);
  for (let y = 0; y < medSize; y += 3) {
    const lum = Math.floor(85 + rng() * 42);
    wCtx.fillStyle = `rgba(${lum + 22}, ${lum}, ${Math.floor(lum * 0.6)}, 0.45)`;
    wCtx.fillRect(0, y, medSize, 2);
  }
  for (let i = 0; i < 30; i++) {
    wCtx.fillStyle = 'rgba(42, 26, 14, 0.35)';
    wCtx.fillRect(rng() * medSize, rng() * medSize, (30 + rng() * 60) * scaleMed, 2);
  }
  const woodPlankColor = configureTexture(new THREE.CanvasTexture(wCanvas), true, 1, 1, maxAnisotropy);

  // 5. Ancient carved stone ruins texture
  const sCanvas = document.createElement('canvas');
  sCanvas.width = hiSize;
  sCanvas.height = hiSize;
  const sCtx = sCanvas.getContext('2d')!;
  sCtx.fillStyle = '#827e71';
  sCtx.fillRect(0, 0, hiSize, hiSize);
  sCtx.strokeStyle = 'rgba(45, 44, 38, 0.65)';
  sCtx.lineWidth = Math.max(1, 4 * scaleHi);
  const blockStep = hiSize / 8;
  for (let row = 0; row < 8; row++) {
    const y = row * blockStep;
    sCtx.beginPath();
    sCtx.moveTo(0, y);
    sCtx.lineTo(hiSize, y);
    sCtx.stroke();
    const offset = (row % 2) * blockStep;
    for (let col = 0; col < 5; col++) {
      const x = (col * blockStep * 2 + offset) % hiSize;
      sCtx.beginPath();
      sCtx.moveTo(x, y);
      sCtx.lineTo(x, y + blockStep);
      sCtx.stroke();
    }
  }
  for (let i = 0; i < Math.floor(1800 * scaleHi); i++) {
    const x = rng() * hiSize;
    const y = rng() * hiSize;
    sCtx.fillStyle = rng() > 0.78 ? 'rgba(64, 96, 44, 0.28)' : 'rgba(98, 94, 82, 0.22)';
    sCtx.fillRect(x, y, (4 + rng() * 10) * scaleHi, (4 + rng() * 10) * scaleHi);
  }
  const stoneRuinColor = configureTexture(new THREE.CanvasTexture(sCanvas), true, 2, 2, maxAnisotropy);

  // 6. Water surface ripple normal-ish height texture
  const wnCanvas = document.createElement('canvas');
  wnCanvas.width = 256;
  wnCanvas.height = 256;
  const wnCtx = wnCanvas.getContext('2d')!;
  wnCtx.fillStyle = '#8080ff';
  wnCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 380; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const rx = 10 + rng() * 24;
    const ry = 4 + rng() * 10;
    const g = wnCtx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, 'rgba(160, 175, 255, 0.45)');
    g.addColorStop(0.5, 'rgba(105, 120, 255, 0.3)');
    g.addColorStop(1, 'rgba(128, 128, 255, 0)');
    wnCtx.fillStyle = g;
    wnCtx.save();
    wnCtx.translate(x, y);
    wnCtx.scale(1, ry / rx);
    wnCtx.beginPath();
    wnCtx.arc(0, 0, rx, 0, Math.PI * 2);
    wnCtx.fill();
    wnCtx.restore();
  }
  const waterNormal = configureTexture(new THREE.CanvasTexture(wnCanvas), false, 6, 18, maxAnisotropy);

  // 7. Leaf frond texture
  const lCanvas = document.createElement('canvas');
  lCanvas.width = 128;
  lCanvas.height = 128;
  const lCtx = lCanvas.getContext('2d')!;
  lCtx.fillStyle = '#3b7d2c';
  lCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 300; i++) {
    lCtx.fillStyle = rng() > 0.5 ? 'rgba(84, 148, 52, 0.4)' : 'rgba(32, 72, 24, 0.4)';
    lCtx.beginPath();
    lCtx.ellipse(rng() * 128, rng() * 128, 6 + rng() * 10, 3 + rng() * 5, rng() * Math.PI, 0, Math.PI * 2);
    lCtx.fill();
  }
  const leafAlpha = configureTexture(new THREE.CanvasTexture(lCanvas), true, 1, 1, maxAnisotropy);

  return {
    terrainColor,
    terrainRoughness,
    rockColor,
    rockBump,
    barkColor,
    woodPlankColor,
    stoneRuinColor,
    waterNormal,
    leafAlpha,
    dispose: () => {
      terrainColor.dispose();
      terrainRoughness.dispose();
      rockColor.dispose();
      rockBump.dispose();
      barkColor.dispose();
      woodPlankColor.dispose();
      stoneRuinColor.dispose();
      waterNormal.dispose();
      leafAlpha.dispose();
    },
  };
}

export function createSkinTexture(skinToneHex: string): THREE.CanvasTexture {
  const rng = createRng(44119);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinToneHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm subsurface cheek/knuckle undertones
  const warmGrad = ctx.createRadialGradient(128, 128, 18, 128, 128, 128);
  warmGrad.addColorStop(0, 'rgba(225, 120, 95, 0.14)');
  warmGrad.addColorStop(1, 'rgba(80, 42, 28, 0.10)');
  ctx.fillStyle = warmGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Fine skin pores and natural micro-tone variation
  for (let i = 0; i < 2400; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 232, 214, 0.055)' : 'rgba(92, 48, 30, 0.055)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createFabricTexture(baseColorHex: string): THREE.CanvasTexture {
  const rng = createRng(77312);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 256, 256);

  // Twill canvas weave lines
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, 0, 1, 256);
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(rng() * 256, rng() * 256, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

