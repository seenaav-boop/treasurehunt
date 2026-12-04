import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  X,
  Coins,
  Swords,
  Crosshair,
  Check,
  Lock,
  Sparkles,
  ArrowUpCircle,
  Star,
} from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import {
  getEffectiveWeaponDef,
  getWeaponDef,
  getWeaponUpgradeCost,
  MAX_WEAPON_UPGRADE,
  WEAPON_CATALOG,
  WEAPON_RARITY_META,
  WEAPON_RARITY_ORDER,
} from '@/src/game/weapons/weaponCatalog';
import { createWeaponMesh } from '@/src/player/WeaponModels';
import { WeaponId, WeaponRarity } from '@/src/types/game';
import { soundEngine } from '@/src/audio/soundEngine';

const WeaponPreview3D: React.FC<{
  weaponId: WeaponId;
  upgradeLevel: number;
  glowColor: string;
}> = ({ weaponId, upgradeLevel, glowColor }) => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const width = container.clientWidth || 240;
    const height = container.clientHeight || 200;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 25);
    camera.position.set(0, 0.3, 2.25);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.85;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#0f172a', 0.9);
    const rim = new THREE.DirectionalLight(glowColor, 2.2);
    rim.position.set(2.5, 3, 2);
    const back = new THREE.DirectionalLight('#ffffff', 1.1);
    back.position.set(-2, 1.5, -2.5);
    scene.add(hemi, rim, back);

    const pivot = new THREE.Group();
    const weaponMesh = createWeaponMesh(weaponId, upgradeLevel);
    // Center bounding box neatly inside showcase frame
    const box = new THREE.Box3().setFromObject(weaponMesh);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(0.5, size.x, size.y, size.z);
    const fitScale = 1.32 / maxDim;
    weaponMesh.position.sub(center);
    pivot.add(weaponMesh);
    pivot.scale.setScalar(fitScale);
    pivot.rotation.z = -0.32;
    scene.add(pivot);

    let rafId = 0;
    let lastTs = performance.now();
    const renderLoop = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      pivot.rotation.y += dt * 1.15;
      pivot.position.y = Math.sin(now * 0.0024) * 0.05;
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [weaponId, upgradeLevel, glowColor]);

  return (
    <div
      ref={hostRef}
      className="h-44 w-full overflow-hidden rounded-xl border border-white/10 bg-radial from-[#132632] via-[#09141b] to-[#060d12]"
    />
  );
};

export const WeaponShopModal: React.FC = () => {
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const setMenuModal = useGameStore((s) => s.setMenuModal);
  const coins = useGameStore((s) => s.coins);
  const ownedWeapons = useGameStore((s) => s.ownedWeapons);
  const equippedWeapon = useGameStore((s) => s.equippedWeapon);
  const weaponUpgrades = useGameStore((s) => s.weaponUpgrades);
  const buyWeapon = useGameStore((s) => s.buyWeapon);
  const equipWeapon = useGameStore((s) => s.equipWeapon);
  const upgradeWeapon = useGameStore((s) => s.upgradeWeapon);
  const phase = useGameStore((s) => s.phase);

  const [rarityFilter, setRarityFilter] = useState<'all' | WeaponRarity>('all');
  const [selectedId, setSelectedId] = useState<WeaponId>(equippedWeapon);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (activeMenuModal === 'shop') {
      setSelectedId(equippedWeapon);
      setFeedback(null);
    }
  }, [activeMenuModal, equippedWeapon]);

  const filteredWeapons = useMemo(
    () =>
      rarityFilter === 'all'
        ? WEAPON_CATALOG
        : WEAPON_CATALOG.filter((w) => w.rarity === rarityFilter),
    [rarityFilter]
  );

  if (activeMenuModal !== 'shop') return null;

  const selectedLevel = weaponUpgrades[selectedId] ?? 1;
  const selectedDef = getEffectiveWeaponDef(selectedId, selectedLevel);
  const selectedRarity = WEAPON_RARITY_META[selectedDef.rarity];
  const selectedOwned = ownedWeapons.includes(selectedId);
  const selectedEquipped = equippedWeapon === selectedId;
  const selectedUpgradeCost = getWeaponUpgradeCost(selectedId, selectedLevel);

  const handleBuy = (id: WeaponId) => {
    soundEngine.unlock();
    const res = buyWeapon(id);
    if (res.ok) {
      soundEngine.playShopBuy();
      setSelectedId(id);
      setFeedback(`Purchased & equipped ${getWeaponDef(id).name}!`);
    } else {
      soundEngine.playPuzzleClick(false);
      setFeedback(res.reason ?? 'Cannot purchase');
    }
  };

  const handleEquip = (id: WeaponId) => {
    soundEngine.unlock();
    if (equipWeapon(id)) {
      soundEngine.playWeaponSwap();
      setSelectedId(id);
      setFeedback(`Equipped ${getWeaponDef(id).name}!`);
    }
  };

  const handleUpgrade = (id: WeaponId) => {
    soundEngine.unlock();
    const res = upgradeWeapon(id);
    if (res.ok) {
      soundEngine.playWeaponUpgrade();
      setFeedback(`Upgraded ${getWeaponDef(id).name} to Lv ${res.newLevel}/${MAX_WEAPON_UPGRADE}!`);
    } else {
      soundEngine.playPuzzleClick(false);
      setFeedback(res.reason ?? 'Cannot upgrade');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 select-none">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-cyan-400/50 bg-[#081217] p-6 text-slate-100 shadow-2xl animate-modal-enter">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-400/25 pb-4">
          <div>
            <div className="font-hud-display text-xs font-bold tracking-[0.22em] text-cyan-300 uppercase">
              {phase === 'playing' ? 'Camp Safe Zone Armory' : 'Expedition Armory'} · {WEAPON_CATALOG.length} Weapons
            </div>
            <h2 className="font-hud-display text-2xl font-bold tracking-wide text-white uppercase">
              WEAPON SHOP
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-amber-400/50 bg-[#181408] px-3.5 py-2 font-mono text-sm font-extrabold text-amber-300 tabular-nums">
              <Coins className="h-4 w-4 text-amber-400" />
              {coins} COINS
            </div>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setMenuModal('none');
              }}
              className="rounded-lg border border-white/15 bg-[#0d1c24] p-2 text-slate-300 hover:border-cyan-400/60 hover:text-white"
              aria-label="Close Weapon Shop"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Rarity Filter Tabs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0b171e] p-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playPuzzleClick(false);
                setRarityFilter('all');
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase transition ${
                rarityFilter === 'all'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              ALL ({WEAPON_CATALOG.length})
            </button>
            {WEAPON_RARITY_ORDER.map((r) => {
              const meta = WEAPON_RARITY_META[r];
              const count = WEAPON_CATALOG.filter((w) => w.rarity === r).length;
              const active = rarityFilter === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    soundEngine.playPuzzleClick(false);
                    setRarityFilter(r);
                  }}
                  style={
                    active
                      ? { backgroundColor: meta.color, color: '#091014' }
                      : { color: meta.color }
                  }
                  className="rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase transition hover:brightness-110"
                >
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>

          {feedback && (
            <div className="rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200">
              {feedback}
            </div>
          )}
        </div>

        {/* Main Body: Left Scrollable Weapon Grid + Right 3D Inspector */}
        <div className="mt-4 grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Weapon Cards Grid */}
          <div className="grid grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:col-span-8">
            {filteredWeapons.map((w) => {
              const owned = ownedWeapons.includes(w.id);
              const equipped = equippedWeapon === w.id;
              const lvl = weaponUpgrades[w.id] ?? 1;
              const eff = getEffectiveWeaponDef(w.id, lvl);
              const rMeta = WEAPON_RARITY_META[w.rarity];
              const isSelected = selectedId === w.id;

              return (
                <div
                  key={w.id}
                  onClick={() => setSelectedId(w.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(w.id);
                    }
                  }}
                  style={{
                    borderColor: isSelected
                      ? rMeta.color
                      : equipped
                        ? '#fbbf24'
                        : rMeta.borderHex,
                    boxShadow: isSelected ? rMeta.glowCss : undefined,
                  }}
                  className={`flex cursor-pointer flex-col justify-between rounded-xl border p-4 transition-all duration-150 ${
                    isSelected
                      ? 'bg-[#11212b]'
                      : owned
                        ? 'bg-[#0b1820] hover:bg-[#0f202a]'
                        : 'bg-[#091319] hover:bg-[#0d1b23]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          style={{
                            color: rMeta.color,
                            backgroundColor: rMeta.bgHex,
                            borderColor: rMeta.borderHex,
                          }}
                          className="rounded border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                        >
                          {rMeta.label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-black/35 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 uppercase">
                          {w.kind === 'ranged' ? (
                            <Crosshair className="h-2.5 w-2.5 text-sky-300" />
                          ) : (
                            <Swords className="h-2.5 w-2.5 text-orange-300" />
                          )}
                          {w.kind}
                        </span>
                      </div>

                      {equipped ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-300">
                          <Check className="h-3.5 w-3.5" /> EQUIPPED
                        </span>
                      ) : owned ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300">
                          LV {lvl}/{MAX_WEAPON_UPGRADE}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                          <Coins className="h-3.5 w-3.5" /> {w.price}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 text-base font-extrabold text-white">{w.name}</h3>
                    <p className="mt-0.5 text-xs leading-snug text-slate-400">{w.description}</p>

                    {w.abilityName && (
                      <div
                        style={{ borderColor: rMeta.borderHex, color: rMeta.color }}
                        className="mt-2 inline-flex items-center gap-1 rounded border bg-black/30 px-2 py-0.5 text-[10px] font-bold uppercase"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        {w.abilityName}
                      </div>
                    )}

                    <div className="mt-2.5 grid grid-cols-4 gap-1 text-[11px] font-mono tabular-nums">
                      <div className="rounded bg-black/35 px-1.5 py-1 text-center">
                        <div className="text-[9px] text-slate-400">DMG</div>
                        <strong className="text-rose-300">{eff.damage}</strong>
                      </div>
                      <div className="rounded bg-black/35 px-1.5 py-1 text-center">
                        <div className="text-[9px] text-slate-400">RNG</div>
                        <strong className="text-sky-300">{eff.range}m</strong>
                      </div>
                      <div className="rounded bg-black/35 px-1.5 py-1 text-center">
                        <div className="text-[9px] text-slate-400">SPD</div>
                        <strong className="text-amber-300">{eff.attackCooldown}s</strong>
                      </div>
                      <div className="rounded bg-black/35 px-1.5 py-1 text-center">
                        <div className="text-[9px] text-slate-400">AMMO</div>
                        <strong className="text-cyan-300">
                          {eff.maxAmmo === null ? 'INF' : eff.maxAmmo}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Animated 3D Weapon Preview & Upgrade Inspector */}
          <div
            style={{
              borderColor: selectedRarity.borderHex,
              boxShadow: selectedRarity.glowCss,
            }}
            className="flex flex-col justify-between overflow-y-auto rounded-2xl border bg-[#0b171f] p-4 lg:col-span-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  style={{
                    color: selectedRarity.color,
                    backgroundColor: selectedRarity.bgHex,
                    borderColor: selectedRarity.borderHex,
                  }}
                  className="rounded border px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider"
                >
                  {selectedRarity.label}
                </span>
                {selectedOwned && (
                  <div className="flex items-center gap-1 text-amber-300">
                    {Array.from({ length: MAX_WEAPON_UPGRADE }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-3.5 w-3.5 ${
                          idx < selectedLevel ? 'fill-amber-400 text-amber-300' : 'text-slate-600'
                        }`}
                      />
                    ))}
                    <span className="ml-1 font-mono text-xs font-bold">
                      LV {selectedLevel}/{MAX_WEAPON_UPGRADE}
                    </span>
                  </div>
                )}
              </div>

              <WeaponPreview3D
                weaponId={selectedId}
                upgradeLevel={selectedOwned ? selectedLevel : 1}
                glowColor={selectedRarity.color}
              />

              <div>
                <h3 className="font-hud-display text-xl font-bold text-white uppercase">
                  {selectedDef.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {selectedDef.description}
                </p>
              </div>

              {selectedDef.abilityName && (
                <div
                  style={{ borderColor: selectedRarity.borderHex }}
                  className="rounded-xl border bg-black/35 p-3"
                >
                  <div
                    style={{ color: selectedRarity.color }}
                    className="flex items-center gap-1.5 text-xs font-extrabold uppercase"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    SPECIAL: {selectedDef.abilityName}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {selectedDef.abilityDesc}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
                <div className="rounded-lg bg-black/35 px-3 py-2">
                  <div className="text-[10px] text-slate-400">DAMAGE</div>
                  <strong className="text-rose-300">{selectedDef.damage}</strong>
                </div>
                <div className="rounded-lg bg-black/35 px-3 py-2">
                  <div className="text-[10px] text-slate-400">COOLDOWN</div>
                  <strong className="text-amber-300">{selectedDef.attackCooldown}s</strong>
                </div>
                <div className="rounded-lg bg-black/35 px-3 py-2">
                  <div className="text-[10px] text-slate-400">RANGE</div>
                  <strong className="text-sky-300">{selectedDef.range}m</strong>
                </div>
                <div className="rounded-lg bg-black/35 px-3 py-2">
                  <div className="text-[10px] text-slate-400">AMMO</div>
                  <strong className="text-cyan-300">
                    {selectedDef.maxAmmo === null ? 'UNLIMITED' : selectedDef.maxAmmo}
                  </strong>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {!selectedOwned ? (
                <button
                  type="button"
                  disabled={coins < selectedDef.price}
                  onClick={() => handleBuy(selectedId)}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold uppercase transition ${
                    coins >= selectedDef.price
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      : 'cursor-not-allowed border border-slate-700 bg-slate-800/80 text-slate-500'
                  }`}
                >
                  {coins < selectedDef.price && <Lock className="h-4 w-4" />}
                  {coins >= selectedDef.price
                    ? `BUY WEAPON · ${selectedDef.price} COINS`
                    : `NEED ${selectedDef.price - coins} MORE COINS`}
                </button>
              ) : (
                <>
                  {selectedEquipped ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-xl border border-amber-400/55 bg-amber-500/20 py-2.5 text-xs font-extrabold text-amber-200 uppercase"
                    >
                      CURRENTLY EQUIPPED
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleEquip(selectedId)}
                      className="w-full rounded-xl bg-cyan-400 py-2.5 text-xs font-extrabold text-slate-950 uppercase transition hover:bg-cyan-300"
                    >
                      EQUIP WEAPON
                    </button>
                  )}

                  {selectedUpgradeCost > 0 ? (
                    <button
                      type="button"
                      disabled={coins < selectedUpgradeCost}
                      onClick={() => handleUpgrade(selectedId)}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold uppercase transition ${
                        coins >= selectedUpgradeCost
                          ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                          : 'cursor-not-allowed border border-slate-700 bg-slate-800/70 text-slate-500'
                      }`}
                    >
                      <ArrowUpCircle className="h-4 w-4" />
                      UPGRADE TO LV {selectedLevel + 1} · {selectedUpgradeCost} COINS
                    </button>
                  ) : (
                    <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 py-2 text-center text-[11px] font-extrabold text-amber-300 uppercase">
                      MAX LEVEL MASTERED (LV {MAX_WEAPON_UPGRADE})
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end border-t border-cyan-500/20 pt-3 text-xs text-slate-400">
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setMenuModal('none');
            }}
            className="rounded-lg border border-cyan-400/45 bg-[#0e1b22] px-4 py-1.5 font-bold text-slate-100 uppercase hover:bg-[#142731]"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};

