import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EyeOff, Eye, Compass } from 'lucide-react';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { getRiverCenterX, getTerrainHeight, WATER_LEVEL } from '@/src/world/terrain/terrainMath';
import { BRIDGE_SPAN_HALF, getMapBundle } from '@/src/game/worlds/worldConfigs';

const WORLD_HALF = 120;
const BASE_TEX_SIZE = 240;

export const MiniMap: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const showMiniMap = useGameStore((s) => s.settings.showMiniMap);
  const miniMapRotate = useGameStore((s) => s.settings.miniMapRotate);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const [hidden, setHidden] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [nearestInfo, setNearestInfo] = useState<{ dist: number; name: string }>({
    dist: 0,
    name: '',
  });

  const terrainLayer = useMemo(() => {
    const bundle = getMapBundle(selectedMap, layoutSeed);
    const off = document.createElement('canvas');
    off.width = BASE_TEX_SIZE;
    off.height = BASE_TEX_SIZE;
    const ctx = off.getContext('2d')!;
    const img = ctx.createImageData(BASE_TEX_SIZE, BASE_TEX_SIZE);
    const data = img.data;

    const isDesert = selectedMap === 'desert';
    const isFrozen = selectedMap === 'frozen';
    const isVolcanic = selectedMap === 'volcanic';
    const isAncient = selectedMap === 'ancient';

    for (let py = 0; py < BASE_TEX_SIZE; py++) {
      const wz = ((py / BASE_TEX_SIZE) - 0.5) * (WORLD_HALF * 2);
      const rx = getRiverCenterX(wz, selectedMap, layoutSeed);
      for (let px = 0; px < BASE_TEX_SIZE; px++) {
        const wx = ((px / BASE_TEX_SIZE) - 0.5) * (WORLD_HALF * 2);
        const h = getTerrainHeight(wx, wz, selectedMap, layoutSeed);
        const idx = (py * BASE_TEX_SIZE + px) * 4;

        let r = isDesert ? 132 : isFrozen ? 115 : isVolcanic ? 54 : isAncient ? 64 : 38;
        let g = isDesert ? 104 : isFrozen ? 142 : isVolcanic ? 46 : isAncient ? 76 : 72;
        let b = isDesert ? 72 : isFrozen ? 164 : isVolcanic ? 48 : isAncient ? 68 : 42;

        if (h < WATER_LEVEL && Math.abs(wx - rx) < 16) {
          if (isVolcanic) {
            r = 212;
            g = 82;
            b = 22;
          } else if (isFrozen) {
            r = 78;
            g = 165;
            b = 206;
          } else {
            r = 22;
            g = 112;
            b = 136;
          }
        } else if (h < 1.0 && Math.abs(wx - rx) < 18) {
          r = isDesert ? 128 : isFrozen ? 132 : isVolcanic ? 68 : 74;
          g = isDesert ? 96 : isFrozen ? 156 : isVolcanic ? 58 : 76;
          b = isDesert ? 64 : isFrozen ? 180 : isVolcanic ? 54 : 64;
        } else if (h > 9.0) {
          r = isDesert ? 146 : isFrozen ? 185 : isVolcanic ? 72 : isAncient ? 96 : 86;
          g = isDesert ? 108 : isFrozen ? 202 : isVolcanic ? 68 : isAncient ? 98 : 94;
          b = isDesert ? 74 : isFrozen ? 216 : isVolcanic ? 76 : isAncient ? 92 : 90;
        } else {
          const shade = Math.max(-12, Math.min(16, h * 2.1));
          r += shade;
          g += shade;
          b += shade * 0.6;
        }

        // Subtle tactical contour ring lines every ~3.2m elevation
        if (Math.abs((h % 3.2) - 1.6) < 0.12 && h > 1.2) {
          r += 16;
          g += 14;
          b += 10;
        }

        data[idx] = Math.max(0, Math.min(255, r));
        data[idx + 1] = Math.max(0, Math.min(255, g));
        data[idx + 2] = Math.max(0, Math.min(255, b));
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const toPx = (wx: number, wz: number): [number, number] => [
      ((wx + WORLD_HALF) / (WORLD_HALF * 2)) * BASE_TEX_SIZE,
      ((wz + WORLD_HALF) / (WORLD_HALF * 2)) * BASE_TEX_SIZE,
    ];

    const [bx1, by1] = toPx(bundle.bridgeCenterX - BRIDGE_SPAN_HALF, bundle.bridgeZ);
    const [bx2, by2] = toPx(bundle.bridgeCenterX + BRIDGE_SPAN_HALF, bundle.bridgeZ);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx1, by1);
    ctx.lineTo(bx2, by2);
    ctx.stroke();

    const [tx, ty] = toPx(bundle.templePos[0], bundle.templePos[2]);
    ctx.fillStyle = 'rgba(214, 198, 165, 0.85)';
    ctx.fillRect(tx - 8, ty - 8, 16, 16);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(tx - 8, ty - 8, 16, 16);

    for (const lm of bundle.landmarks) {
      const [lx, ly] = toPx(lm.x, lm.z);
      ctx.fillStyle = lm.kind === 'waterfall' ? '#67e8f9' : 'rgba(226, 232, 240, 0.72)';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    return off;
  }, [selectedMap, layoutSeed]);

  useEffect(() => {
    if (hidden || !showMiniMap) return;
    let rafId = 0;
    let frameTick = 0;

    const renderMap = () => {
      const shouldDraw = frameTick % 3 === 0;
      frameTick++;
      const canvas = canvasRef.current;
      if (canvas && shouldDraw) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const size = canvas.width;
          const half = size * 0.5;
          const [px, , pz] = runtimeState.playerPos;
          const [ax, , az] = runtimeState.aiPos;
          const store = useGameStore.getState();
          const treasures = store.treasures;
          const bundle = getMapBundle(store.settings.selectedMap, store.layoutSeed);

          ctx.clearRect(0, 0, size, size);
          ctx.save();
          ctx.beginPath();
          ctx.arc(half, half, half - 4, 0, Math.PI * 2);
          ctx.clip();

          ctx.fillStyle = '#121e24';
          ctx.fillRect(0, 0, size, size);

          ctx.translate(half, half);
          const mapRotation = miniMapRotate ? runtimeState.cameraYaw : 0;
          if (miniMapRotate) ctx.rotate(mapRotation);

          const worldScale = size / (WORLD_HALF * 2);
          const zoom = expanded ? 1.0 : 1.5;
          const viewScale = worldScale * zoom;

          if (expanded) {
            ctx.drawImage(terrainLayer, -half, -half, size, size);
          } else {
            ctx.drawImage(
              terrainLayer,
              (-px - WORLD_HALF) * viewScale,
              (-pz - WORLD_HALF) * viewScale,
              WORLD_HALF * 2 * viewScale,
              WORLD_HALF * 2 * viewScale
            );
          }

          const worldToCanvas = (wx: number, wz: number): [number, number] => {
            if (expanded) return [wx * worldScale, wz * worldScale];
            return [(wx - px) * viewScale, (wz - pz) * viewScale];
          };

          // Zip-line cable paths in crisp amber-gold
          ctx.save();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 3]);
          for (const z of bundle.zipLines) {
            const [zx1, zy1] = worldToCanvas(z.start[0], z.start[2]);
            const [zx2, zy2] = worldToCanvas(z.end[0], z.end[2]);
            ctx.beginPath();
            ctx.moveTo(zx1, zy1);
            ctx.lineTo(zx2, zy2);
            ctx.stroke();
          }
          ctx.restore();

          for (const sec of bundle.secrets) {
            if (!store.discoveredSecrets.includes(sec.id)) continue;
            const [sx, sy] = worldToCanvas(sec.position[0], sec.position[2]);
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Active wildlife dots
          for (const w of store.wildlife) {
            if (w.dead) continue;
            const livePos = runtimeState.wildlifePositions[w.id] ?? w.pos;
            const [wx, wy] = worldToCanvas(livePos[0], livePos[2]);
            ctx.fillStyle = '#fb923c';
            ctx.strokeStyle = '#431407';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(wx, wy, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Uncollected treasures in active realm
          let nearestDist = Infinity;
          let nearestName = '';
          let nearestPos: [number, number] | null = null;

          for (let i = 0; i < treasures.length; i++) {
            const t = treasures[i];
            if (!t.spawned || t.collectedBy !== null) continue;
            const d = Math.hypot(t.position[0] - px, t.position[2] - pz);
            if (d < nearestDist) {
              nearestDist = d;
              nearestName = t.name;
              nearestPos = [t.position[0], t.position[2]];
            }
            const [cx, cy] = worldToCanvas(t.position[0], t.position[2]);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = !t.unlocked
              ? '#ef4444'
              : t.rarity === 'legendary'
                ? '#fbbf24'
                : t.rarity === 'epic'
                  ? '#c084fc'
                  : t.rarity === 'rare'
                    ? '#38bdf8'
                    : '#34d399';
            ctx.strokeStyle = '#090d11';
            ctx.lineWidth = 1.4;
            ctx.fillRect(-4.2, -4.2, 8.4, 8.4);
            ctx.strokeRect(-4.2, -4.2, 8.4, 8.4);
            ctx.restore();
          }

          if (nearestPos) {
            const [nx, ny] = worldToCanvas(nearestPos[0], nearestPos[1]);
            const [ox, oy] = worldToCanvas(px, pz);
            const ang = Math.atan2(ny - oy, nx - ox);
            const ringR = half - 13;
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * ringR, Math.sin(ang) * ringR, 3.6, 0, Math.PI * 2);
            ctx.fill();
          }

          // AI Rival
          const [aix, aiy] = worldToCanvas(ax, az);
          ctx.save();
          ctx.translate(aix, aiy);
          ctx.rotate(-runtimeState.aiYaw + Math.PI);
          ctx.fillStyle = '#f97316';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -6.5);
          ctx.lineTo(5, 5);
          ctx.lineTo(-5, 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Translucent Cyan Camera Vision Cone + Player Chevron (matches Horizon tactical radar)
          const [plx, ply] = worldToCanvas(px, pz);
          ctx.save();
          ctx.translate(plx, ply);
          ctx.rotate(-runtimeState.cameraYaw);
          const coneGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, half * 0.62);
          coneGrad.addColorStop(0, 'rgba(103, 232, 249, 0.42)');
          coneGrad.addColorStop(1, 'rgba(34, 211, 238, 0.0)');
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, half * 0.62, -Math.PI / 2 - 0.48, -Math.PI / 2 + 0.48);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.translate(plx, ply);
          ctx.rotate(-runtimeState.playerYaw + Math.PI);
          ctx.fillStyle = '#67e8f9';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -8.5);
          ctx.lineTo(6.5, 6.5);
          ctx.lineTo(0, 2.5);
          ctx.lineTo(-6.5, 6.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.restore();

          // Sleek Outer Silver-Cyan Double Bezel Ring
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(half, half, half - 4, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(half, half, half - 7.5, 0, Math.PI * 2);
          ctx.stroke();

          // Subtle N indicator on rim
          const nAngle = -Math.PI / 2 + (miniMapRotate ? runtimeState.cameraYaw : 0);
          ctx.font = 'bold 9px Rajdhani, ui-sans-serif, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#fde047';
          ctx.fillText('N', half + Math.cos(nAngle) * (half - 13), half + Math.sin(nAngle) * (half - 13));

          if (frameTick % 12 === 1) {
            if (nearestPos) {
              setNearestInfo({ dist: Math.round(nearestDist), name: nearestName });
            } else {
              setNearestInfo({ dist: 0, name: '' });
            }
          }
        }
      }
      rafId = requestAnimationFrame(renderMap);
    };

    rafId = requestAnimationFrame(renderMap);
    return () => cancelAnimationFrame(rafId);
  }, [hidden, expanded, miniMapRotate, showMiniMap, terrainLayer]);

  if (!showMiniMap) return null;

  const dim = expanded ? 220 : 168;

  return (
    <div className="pointer-events-auto relative flex flex-col items-end">
      {!hidden ? (
        <div className="relative flex flex-col items-center">
          <canvas
            ref={canvasRef}
            width={dim}
            height={dim}
            className="rounded-full shadow-[0_6px_24px_rgba(0,0,0,0.65)]"
            style={{ width: dim, height: dim }}
          />

          {/* Top-right rim diamond-in-circle targeting reticle toggle matching reference */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Collapse Radar' : 'Expand Radar'}
            className={`absolute top-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border bg-[#091216]/85 shadow-md transition hover:scale-105 ${
              expanded
                ? 'border-cyan-300 text-cyan-300'
                : 'border-white/75 text-white hover:border-cyan-300 hover:text-cyan-300'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
              <circle cx="12" cy="12" r="7.5" />
              <polygon points="12,6.5 17.5,12 12,17.5 6.5,12" fill="currentColor" fillOpacity="0.2" />
              <circle cx="12" cy="12" r="1.4" fill="currentColor" />
              <line x1="12" y1="1.5" x2="12" y2="4.5" />
              <line x1="12" y1="19.5" x2="12" y2="22.5" />
              <line x1="1.5" y1="12" x2="4.5" y2="12" />
              <line x1="19.5" y1="12" x2="22.5" y2="12" />
            </svg>
          </button>

          {/* Ultra-minimal rim controls */}
          <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold tracking-wider text-white/80 opacity-80 transition hover:opacity-100 drop-shadow">
            <button
              type="button"
              onClick={() => updateSettings({ miniMapRotate: !miniMapRotate })}
              title={miniMapRotate ? 'Switch to North-Up' : 'Rotate Radar'}
              className="flex items-center gap-0.5 hover:text-cyan-300"
            >
              <Compass className="h-3 w-3 text-cyan-300" />
              <span>{miniMapRotate ? 'ROT' : 'N'}</span>
            </button>
            {nearestInfo.name && (
              <>
                <span className="text-white/25">·</span>
                <span className="font-mono text-amber-300 tabular-nums">{nearestInfo.dist}m</span>
              </>
            )}
            <span className="text-white/25">·</span>
            <button
              type="button"
              onClick={() => setHidden(true)}
              title="Hide Radar"
              className="hover:text-cyan-300"
            >
              <EyeOff className="h-3 w-3" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setHidden(false)}
          className="flex items-center gap-1.5 rounded-full border border-white/40 bg-[#091216]/80 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-300"
        >
          <Eye className="h-3.5 w-3.5 text-cyan-300" /> Radar
        </button>
      )}
    </div>
  );
};
