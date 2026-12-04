import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { isSoftwareGl } from '@/src/utils/glDetect';
import { createProceduralTextures } from '@/src/utils/textures';
import { useGameStore } from '@/src/game/store/useGameStore';
import { useGameInput } from '@/src/game/input/useInput';
import { SceneEnvironment } from '@/src/effects/SceneEnvironment';
import { TerrainMesh } from '@/src/world/terrain/TerrainMesh';
import { RiverAndWaterfall } from '@/src/world/river/RiverAndWaterfall';
import { SuspensionBridge } from '@/src/world/bridge/SuspensionBridge';
import { JungleFoliage } from '@/src/world/jungle/JungleFoliage';
import { AncientRuins } from '@/src/world/ruins/AncientRuins';
import { ObstaclesAndTraps } from '@/src/world/obstacles/ObstaclesAndTraps';
import { Treasures } from '@/src/world/treasures/Treasures';
import { PowerUps } from '@/src/world/treasures/PowerUps';
import { Wildlife } from '@/src/world/wildlife/Wildlife';
import { DangerousWildlife } from '@/src/world/wildlife/DangerousWildlife';
import { PuzzleAndSecrets } from '@/src/world/puzzles/PuzzleAndSecrets';
import { PlayerController } from '@/src/player/PlayerController';
import { AIRivalController } from '@/src/ai/AIRivalController';
import { ThirdPersonCamera } from '@/src/camera/ThirdPersonCamera';
import { MatchController } from '@/src/game/match/MatchController';
import { GuardianChallenge } from '@/src/world/guardian/GuardianChallenge';
import { Projectiles } from '@/src/world/combat/Projectiles';
import { FloatingDamagePopups } from '@/src/world/combat/WorldHealthBar';
import { CombatAndFocusVFX } from '@/src/effects/CombatAndFocusVFX';

const WorldScene: React.FC<{ maxAnisotropy: number }> = ({ maxAnisotropy }) => {
  const phase = useGameStore((s) => s.phase);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const textureQuality = useGameStore((s) => s.settings.textureQuality);
  const setWorldLoaded = useGameStore((s) => s.setWorldLoaded);
  const setLoadProgress = useGameStore((s) => s.setLoadProgress);
  const firstFrameReportedRef = useRef(false);

  const textures = useMemo(
    () => createProceduralTextures(maxAnisotropy, textureQuality),
    [maxAnisotropy, textureQuality]
  );

  useEffect(() => {
    setLoadProgress(68, 'Rigging Explorers, Armory Weapons & Wildlife...');
    return () => {
      textures.dispose();
    };
  }, [textures, setLoadProgress]);

  useFrame(() => {
    if (!firstFrameReportedRef.current) {
      firstFrameReportedRef.current = true;
      setLoadProgress(100, 'Expedition Ready!');
      setWorldLoaded(true);
    }
  });

  const physicsPaused = phase === 'menu' || phase === 'paused' || phase === 'ended';

  return (
    <>
      <SceneEnvironment />
      <MatchController />
      <Physics key={`${selectedMap}-${layoutSeed}`} gravity={[0, -22, 0]} paused={physicsPaused}>
        <TerrainMesh textures={textures} />
        <SuspensionBridge textures={textures} />
        <JungleFoliage textures={textures} />
        <AncientRuins textures={textures} />
        <ObstaclesAndTraps textures={textures} />
        <PuzzleAndSecrets textures={textures} />
        <GuardianChallenge />
        <DangerousWildlife />
        <PlayerController />
        <AIRivalController />
        <Projectiles />
        <ThirdPersonCamera />
      </Physics>
      <RiverAndWaterfall textures={textures} />
      <Wildlife />
      <Treasures />
      <PowerUps />
      <CombatAndFocusVFX />
      <FloatingDamagePopups />
    </>
  );
};

export const GameCanvas: React.FC = () => {
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const [maxAnisotropy, setMaxAnisotropy] = useState(4);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const shadowQuality = useGameStore((s) => s.settings.shadowQuality);
  const resolutionScale = useGameStore((s) => s.settings.resolutionScale);
  const viewDistance = useGameStore((s) => s.settings.viewDistance);

  useGameInput(canvasEl);

  const maxDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const targetDpr = isSoftwareGl
    ? 1
    : Math.max(0.65, Math.min(1.35, maxDpr * (resolutionScale || 1)));

  const shadowsEnabled = !isSoftwareGl && shadowQuality !== 'off' && graphicsQuality !== 'low';
  const farClip =
    viewDistance === 'near' ? 175 : viewDistance === 'medium' ? 260 : viewDistance === 'far' ? 360 : 460;

  return (
    <div className="fixed inset-0 h-full w-full bg-[#13221d]">
      <Canvas
        shadows={shadowsEnabled}
        dpr={targetDpr}
        camera={{ fov: 56, near: 0.25, far: farClip, position: [-50, 22, 55] }}
        gl={{
          antialias: !isSoftwareGl && graphicsQuality !== 'low',
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          setCanvasEl(gl.domElement);
          setMaxAnisotropy(Math.min(8, gl.capabilities.getMaxAnisotropy()));
          useGameStore.getState().setLoadProgress(38, 'Generating PBR Surface & Water Textures...');
        }}
      >
        <WorldScene maxAnisotropy={maxAnisotropy} />
      </Canvas>
    </div>
  );
};
