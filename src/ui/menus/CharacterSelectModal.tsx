import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { X, User, Check, RotateCw } from 'lucide-react';
import { CHARACTER_PRESETS, useGameStore } from '@/src/game/store/useGameStore';
import { createHumanoidRig } from '@/src/player/HumanoidRig';
import { AccessoryId, BackpackStyleId, CharacterCustomization, HairstyleId } from '@/src/types/game';
import { soundEngine } from '@/src/audio/soundEngine';

interface PreviewModelProps {
  customization: CharacterCustomization;
  yawRef: React.MutableRefObject<number>;
  velYRef: React.MutableRefObject<number>;
  isDraggingRef: React.MutableRefObject<boolean>;
  hasInteractedRef: React.MutableRefObject<boolean>;
}

const PreviewModel: React.FC<PreviewModelProps> = ({
  customization,
  yawRef,
  velYRef,
  isDraggingRef,
  hasInteractedRef,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const rig = useMemo(() => createHumanoidRig(customization, 'player'), [customization]);

  useEffect(() => {
    const g = groupRef.current;
    if (g) g.add(rig.root);
    return () => {
      if (g) g.remove(rig.root);
      rig.dispose();
    };
  }, [rig]);

  useFrame((_state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    rig.update(dt);
    if (!groupRef.current) return;

    if (isDraggingRef.current) {
      groupRef.current.rotation.y = THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        yawRef.current,
        32,
        dt
      );
    } else {
      // Continuous 360-degree turntable rotation
      yawRef.current += 0.58 * dt;
      if (Math.abs(velYRef.current) > 0.005) {
        yawRef.current += velYRef.current * dt;
        velYRef.current *= Math.exp(-6 * dt);
      } else {
        velYRef.current = 0;
      }
      groupRef.current.rotation.y = THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        yawRef.current,
        24,
        dt
      );
    }
  });

  return (
    <group position={[0, -0.92, 0]}>
      <group ref={groupRef} />
      <mesh position={[0, -0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.72, 0.85, 0.08, 24]} />
        <meshStandardMaterial color="#2a3c35" roughness={0.7} />
      </mesh>
    </group>
  );
};

export const CharacterSelectModal: React.FC = () => {
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const customization = useGameStore((s) => s.customization);
  const selectCharacterPreset = useGameStore((s) => s.selectCharacterPreset);
  const updateCustomization = useGameStore((s) => s.updateCustomization);
  const setMenuModal = useGameStore((s) => s.setMenuModal);

  const yawRef = useRef(0);
  const velYRef = useRef(0);
  const isDraggingRef = useRef(false);
  const hasInteractedRef = useRef(false);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (activeMenuModal !== 'character') {
      isDraggingRef.current = false;
      hasInteractedRef.current = false;
      velYRef.current = 0;
      yawRef.current = 0;
      setIsDragging(false);
    }
  }, [activeMenuModal]);

  if (activeMenuModal !== 'character') return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    hasInteractedRef.current = true;
    velYRef.current = 0;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const now = performance.now();
    const dx = e.clientX - lastXRef.current;
    const dt = Math.max(0.004, (now - lastTimeRef.current) / 1000);
    const deltaAngle = dx * 0.015;
    yawRef.current += deltaAngle;
    velYRef.current = THREE.MathUtils.clamp(deltaAngle / dt, -14, 14);
    lastXRef.current = e.clientX;
    lastTimeRef.current = now;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    isDraggingRef.current = false;
    setIsDragging(false);
  };

  const presets = Object.entries(CHARACTER_PRESETS) as [
    CharacterCustomization['presetId'],
    (typeof CHARACTER_PRESETS)['aria'],
  ][];
  const hairStyles: { id: HairstyleId; label: string }[] = [
    { id: 'adventurer', label: 'Adventurer' },
    { id: 'ponytail', label: 'Ponytail' },
    { id: 'cropped', label: 'Cropped' },
    { id: 'braided', label: 'Braided' },
  ];
  const accessories: { id: AccessoryId; label: string }[] = [
    { id: 'hat', label: 'Explorer Hat' },
    { id: 'goggles', label: 'Goggles' },
    { id: 'bandana', label: 'Bandana' },
    { id: 'none', label: 'None' },
  ];
  const backpacks: { id: BackpackStyleId; label: string }[] = [
    { id: 'expedition', label: 'Expedition' },
    { id: 'leather', label: 'Field Satchel' },
    { id: 'tactical', label: 'Tactical' },
  ];
  const outfitColors = ['#2b5d8f', '#2f6b47', '#b45309', '#6d28d9', '#3b5275'];
  const hairColors = ['#3b2416', '#1b1715', '#7c4522', '#b88644', '#5c2c24'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 select-none">
      <div className="w-full max-w-4xl rounded-2xl border border-cyan-400/50 bg-[#081217] p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-cyan-400/25 pb-3">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-cyan-300" />
            <h2 className="font-hud-display text-2xl font-bold tracking-wide text-cyan-300 uppercase">
              Explorer Selection &amp; Outfitting
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setMenuModal('none')}
            className="rounded p-1 text-slate-300 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Live 3D Character Preview (360-degree drag rotation) */}
          <div className="md:col-span-5 flex flex-col items-center justify-between rounded-xl border border-cyan-400/25 bg-[#0b161d] p-3">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onDoubleClick={() => {
                hasInteractedRef.current = true;
                velYRef.current = 0;
                yawRef.current = 0;
              }}
              title="Click and drag horizontally to rotate 360°, double-click to reset front view"
              className={`relative h-72 w-full overflow-hidden rounded-lg bg-gradient-to-b from-[#112430] to-[#071015] touch-none ${
                isDragging ? 'cursor-grabbing ring-1 ring-cyan-400/50' : 'cursor-grab'
              }`}
            >
              <Canvas camera={{ fov: 36, position: [0, 0.35, 3.1] }}>
                <ambientLight intensity={0.75} />
                <directionalLight position={[3, 4, 4]} intensity={1.7} color="#fff3d6" />
                <directionalLight position={[-3, 2, -2]} intensity={0.7} color="#93c5fd" />
                <PreviewModel
                  customization={customization}
                  yawRef={yawRef}
                  velYRef={velYRef}
                  isDraggingRef={isDraggingRef}
                  hasInteractedRef={hasInteractedRef}
                />
              </Canvas>
              <div className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded bg-[#071015]/80 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-cyan-200/90 uppercase border border-cyan-400/25 whitespace-nowrap">
                <RotateCw className="h-3 w-3 text-cyan-300" />
                Hold &amp; Drag to Rotate 360°
              </div>
            </div>
            <div className="mt-3 text-center">
              <div className="text-sm font-extrabold text-white">
                {CHARACTER_PRESETS[customization.presetId].label}
              </div>
              <div className="text-xs text-amber-300/90">
                {CHARACTER_PRESETS[customization.presetId].tagline}
              </div>
            </div>
          </div>

          {/* Customization Controls */}
          <div className="md:col-span-7 space-y-4 text-xs">
            {/* Presets */}
            <div>
              <div className="mb-1.5 font-bold uppercase tracking-wider text-slate-300">
                Explorer Preset
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {presets.map(([id, info]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      soundEngine.playPuzzleClick(false);
                      selectCharacterPreset(id);
                    }}
                    className={`rounded-lg border px-2.5 py-2 text-left transition ${
                      customization.presetId === id
                        ? 'border-cyan-300 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-[#0e1b22] text-slate-300 hover:border-cyan-400/55'
                    }`}
                  >
                    <div className="font-bold">{info.label.split(' ')[0]}</div>
                    <div className="text-[10px] text-slate-400 truncate">{info.tagline}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Hairstyle */}
            <div>
              <div className="mb-1.5 font-bold uppercase tracking-wider text-slate-300">
                Hairstyle &amp; Color
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {hairStyles.map((hs) => (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => updateCustomization({ hairStyle: hs.id })}
                    className={`rounded-md border px-2.5 py-1.5 font-semibold ${
                      customization.hairStyle === hs.id
                        ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                        : 'border-slate-700 bg-[#0e1b22] text-slate-200'
                    }`}
                  >
                    {hs.label}
                  </button>
                ))}
                <div className="ml-auto flex gap-1.5">
                  {hairColors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateCustomization({ hairColor: hex })}
                      className={`h-6 w-6 rounded-full border-2 ${
                        customization.hairColor === hex ? 'border-cyan-300 scale-110' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Hair color ${hex}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Jacket Color */}
            <div>
              <div className="mb-1.5 font-bold uppercase tracking-wider text-slate-300">
                Explorer Jacket Color
              </div>
              <div className="flex gap-2">
                {outfitColors.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateCustomization({ outfitColor: hex })}
                    className={`flex h-7 w-10 items-center justify-center rounded border-2 ${
                      customization.outfitColor === hex ? 'border-cyan-300' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Outfit color ${hex}`}
                  >
                    {customization.outfitColor === hex && <Check className="h-3.5 w-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Accessory */}
            <div>
              <div className="mb-1.5 font-bold uppercase tracking-wider text-slate-300">
                Headgear / Accessory
              </div>
              <div className="grid grid-cols-4 gap-2">
                {accessories.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => updateCustomization({ accessory: acc.id })}
                    className={`rounded-md border px-2 py-1.5 font-semibold ${
                      customization.accessory === acc.id
                        ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                        : 'border-slate-700 bg-[#0e1b22] text-slate-200'
                    }`}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Backpack */}
            <div>
              <div className="mb-1.5 font-bold uppercase tracking-wider text-slate-300">
                Backpack Rig
              </div>
              <div className="grid grid-cols-3 gap-2">
                {backpacks.map((bp) => (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => updateCustomization({ backpackStyle: bp.id })}
                    className={`rounded-md border px-2.5 py-1.5 font-semibold ${
                      customization.backpackStyle === bp.id
                        ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                        : 'border-slate-700 bg-[#0e1b22] text-slate-200'
                    }`}
                  >
                    {bp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMenuModal('none')}
          className="mt-5 w-full rounded-lg bg-cyan-400 py-2.5 text-sm font-extrabold text-slate-950 uppercase hover:bg-cyan-300"
        >
          Confirm Explorer Gear
        </button>
      </div>
    </div>
  );
};
