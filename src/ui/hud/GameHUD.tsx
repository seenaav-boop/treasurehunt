import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Shield,
  Zap,
  Compass,
  CloudRain,
  CloudFog,
  Wind,
  Snowflake,
  Flame,
  Sparkles,
  Activity,
  Sun,
  Moon,
  Skull,
  ShoppingBag,
  ScrollText,
  Music,
} from 'lucide-react';
import { CHARACTER_PRESETS, runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { getEffectiveWeaponDef, WEAPON_RARITY_META } from '@/src/game/weapons/weaponCatalog';
import { getEventGameplayModifiers } from '@/src/game/events/weatherEffects';
import { soundEngine } from '@/src/audio/soundEngine';
import { MiniMap } from '@/src/ui/minimap/MiniMap';
import { DynamicEventType, FlyingRewardEvent, TreasureRarity, TreasureRuntime } from '@/src/types/game';
import {
  clearHeldInputs,
  formatKeyCode,
  inputState,
  setVirtualCrouch,
  setVirtualJoystick,
  triggerAttackInput,
  triggerDashInput,
  triggerFocusPulseInput,
  triggerInteractInput,
  triggerJumpInput,
} from '@/src/game/input/useInput';

const RARITY_BADGE_COLOR: Record<TreasureRarity, string> = {
  common: '#34d399',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#fbbf24',
  mythic: '#fb7185',
};

const RelicShapeIcon: React.FC<{ shape: TreasureRuntime['shape']; color: string }> = ({
  shape,
  color,
}) => {
  switch (shape) {
    case 'crown':
      return (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill={color}>
          <path d="M2 15h16l1-8-4.5 3.2L10 4 5.5 10.2 1 7l1 8zm1 2h14v1.5H3V17z" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill={color}>
          <polygon points="10,2 18,10 10,18 2,10" />
        </svg>
      );
    case 'ruby':
      return (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill={color}>
          <polygon points="6,3 14,3 18,8 10,18 2,8" />
        </svg>
      );
    case 'skull':
      return (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill={color}>
          <path d="M10 2a6.5 6.5 0 00-6.5 6.5c0 2.3 1.1 4.2 2.8 5.3V17h7.4v-3.2A6.4 6.4 0 0016.5 8.5 6.5 6.5 0 0010 2zM7.5 10.5a1.3 1.3 0 110-2.6 1.3 1.3 0 010 2.6zm5 0a1.3 1.3 0 110-2.6 1.3 1.3 0 010 2.6z" />
        </svg>
      );
    case 'compass':
      return (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke={color} strokeWidth="1.8">
          <circle cx="10" cy="10" r="7" />
          <polygon points="10,5.5 12.2,10 10,14.5 7.8,10" fill={color} stroke="none" />
        </svg>
      );
    case 'medallion':
      return (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke={color} strokeWidth="2">
          <circle cx="10" cy="10" r="6.5" />
          <circle cx="10" cy="10" r="2.6" fill={color} stroke="none" />
        </svg>
      );
    case 'idol':
      return (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill={color}>
          <path d="M6 3h8l1.2 3.5H4.8L6 3zm-1 5h10v8H5V8zm2.5 2v2h5v-2h-5z" />
        </svg>
      );
    case 'relic':
    default:
      return (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill={color}>
          <polygon points="10,1.5 14,7.5 12.2,18 7.8,18 6,7.5" />
        </svg>
      );
  }
};

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getDayPhaseLabel(tod: number): { label: string; isNight: boolean } {
  if (tod >= 0.23 && tod < 0.28) return { label: 'Dawn', isNight: false };
  if (tod >= 0.28 && tod < 0.72) return { label: 'Day', isNight: false };
  if (tod >= 0.72 && tod < 0.77) return { label: 'Dusk', isNight: false };
  return { label: 'Night', isNight: true };
}

function normalizeAngleRad(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

const EVENT_LABELS: Record<DynamicEventType, string> = {
  none: '',
  fog: 'DENSE FOG BANK',
  rain: 'SUDDEN RAINSTORM',
  sandstorm: 'DESERT SANDSTORM',
  snowstorm: 'BLIZZARD SQUALL',
  eruption: 'VOLCANIC ERUPTION',
  golden_treasure: 'GOLDEN SURGE CHEST',
  earthquake: 'TECTONIC TREMOR',
  night: 'ECLIPSE TWILIGHT',
};

const COMPASS_POINTS: { label: string; worldAngle: number }[] = [
  { label: 'N', worldAngle: 0 },
  { label: 'NE', worldAngle: -Math.PI / 4 },
  { label: 'E', worldAngle: -Math.PI / 2 },
  { label: 'SE', worldAngle: (-3 * Math.PI) / 4 },
  { label: 'S', worldAngle: Math.PI },
  { label: 'SW', worldAngle: (3 * Math.PI) / 4 },
  { label: 'W', worldAngle: Math.PI / 2 },
  { label: 'NW', worldAngle: Math.PI / 4 },
];

interface CompassPin {
  id: string;
  offsetPct: number;
  kind: 'treasure' | 'rival';
}

export const GameHUD: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const gameMode = useGameStore((s) => s.gameMode);
  const tutorialStage = useGameStore((s) => s.tutorialStage);
  const countdownValue = useGameStore((s) => s.countdownValue);
  const timeRemaining = useGameStore((s) => s.timeRemaining);
  const playerScore = useGameStore((s) => s.playerScore);
  const aiScore = useGameStore((s) => s.aiScore);
  const health = useGameStore((s) => s.health);
  const aiHealth = useGameStore((s) => s.aiHealth);
  const aiDead = useGameStore((s) => s.aiDead);
  const aiRespawnTimer = useGameStore((s) => s.aiRespawnTimer);
  const playerDead = useGameStore((s) => s.playerDead);
  const playerRespawnTimer = useGameStore((s) => s.playerRespawnTimer);
  const playerSpawnProtection = useGameStore((s) => s.playerSpawnProtection);
  const playerAttackCooldown = useGameStore((s) => s.playerAttackCooldown);
  const equippedWeapon = useGameStore((s) => s.equippedWeapon);
  const weaponUpgrades = useGameStore((s) => s.weaponUpgrades);
  const ownedWeapons = useGameStore((s) => s.ownedWeapons);
  const equipWeapon = useGameStore((s) => s.equipWeapon);
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const activePuzzleId = useGameStore((s) => s.activePuzzleId);
  const weaponAmmo = useGameStore((s) => s.weaponAmmo);
  const inSafeZone = useGameStore((s) => s.inSafeZone);
  const oxygen = useGameStore((s) => s.oxygen);
  const coins = useGameStore((s) => s.coins);
  const careerStats = useGameStore((s) => s.careerStats);
  const guardianHealth = useGameStore((s) => s.guardianHealth);
  const guardianMaxHealth = useGameStore((s) => s.guardianMaxHealth);
  const guardianDefeated = useGameStore((s) => s.guardianDefeated);
  const combatBanner = useGameStore((s) => s.combatBanner);
  const stamina = useGameStore((s) => s.stamina);
  const activePowerUp = useGameStore((s) => s.activePowerUp);
  const nearbyPrompt = useGameStore((s) => s.nearbyPrompt);
  const notifications = useGameStore((s) => s.notifications);
  const treasures = useGameStore((s) => s.treasures);
  const solvedPuzzles = useGameStore((s) => s.solvedPuzzles);
  const discoveredSecrets = useGameStore((s) => s.discoveredSecrets);
  const activeEvent = useGameStore((s) => s.activeEvent);
  const eventTimer = useGameStore((s) => s.eventTimer);
  const settings = useGameStore((s) => s.settings);
  const layoutSeed = useGameStore((s) => s.layoutSeed);
  const customization = useGameStore((s) => s.customization);
  const playerHasLanded = useGameStore((s) => s.playerHasLanded);
  const pauseGame = useGameStore((s) => s.pauseGame);
  const skipCharacterIntro = useGameStore((s) => s.skipCharacterIntro);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setMenuModal = useGameStore((s) => s.setMenuModal);
  const pushNotification = useGameStore((s) => s.pushNotification);

  const [detectorHint, setDetectorHint] = useState<{ name: string; dist: number; dir: string } | null>(
    null
  );
  const [moveTag, setMoveTag] = useState<string | null>(null);
  const [isDiving, setIsDiving] = useState(false);
  const [dayPhase, setDayPhase] = useState(() => getDayPhaseLabel(runtimeState.timeOfDay));
  const [nearGuardian, setNearGuardian] = useState(false);
  const [flyingRewards, setFlyingRewards] = useState<FlyingRewardEvent[]>([]);
  const [combatMeters, setCombatMeters] = useState({
    hitActive: false,
    hitCrit: false,
    dashCd: 0,
    focusCd: 0,
    focusActive: 0,
  });
  const [compassState, setCompassState] = useState<{
    yaw: number;
    pins: CompassPin[];
  }>({ yaw: 0, pins: [] });

  // Virtual Joystick visual state + pointer drag handling
  const joyRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const joyDragRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (runtimeState.playerZipping) setMoveTag('ZIP-LINING');
      else if (runtimeState.playerDiving) setMoveTag('DIVING UNDERWATER');
      else if (runtimeState.playerSwinging) setMoveTag('ROPE SWINGING');
      else if (runtimeState.playerClimbing) setMoveTag('CLIMBING');
      else if (runtimeState.playerSwimming) setMoveTag('SWIMMING');
      else if (runtimeState.playerSliding) setMoveTag('SLIDING');
      else if (runtimeState.playerOnIce) setMoveTag('SLIPPERY ICE');
      else if (runtimeState.playerCrouching) setMoveTag('CROUCH STEALTH');
      else setMoveTag(null);

      setIsDiving(runtimeState.playerDiving);
      setDayPhase(getDayPhaseLabel(runtimeState.timeOfDay));

      const nextHit = runtimeState.hitMarkerTimer > 0;
      const nextCrit = runtimeState.hitMarkerCrit;
      const nextDashCd = Math.round(runtimeState.dashCooldown * 10) / 10;
      const nextFocusCd = Math.round(runtimeState.focusCooldown * 10) / 10;
      const nextFocusActive = Math.round(runtimeState.focusPulseRemaining * 10) / 10;
      setCombatMeters((prev) =>
        prev.hitActive === nextHit &&
        prev.hitCrit === nextCrit &&
        prev.dashCd === nextDashCd &&
        prev.focusCd === nextFocusCd &&
        prev.focusActive === nextFocusActive
          ? prev
          : {
              hitActive: nextHit,
              hitCrit: nextCrit,
              dashCd: nextDashCd,
              focusCd: nextFocusCd,
              focusActive: nextFocusActive,
            }
      );

      const dg = Math.hypot(
        runtimeState.playerPos[0] - runtimeState.guardianPos[0],
        runtimeState.playerPos[2] - runtimeState.guardianPos[2]
      );
      setNearGuardian(dg < 24);

      // Update virtual joystick reflection when driven by keyboard
      if (!joyDragRef.current) {
        const kx = (inputState.right ? 1 : 0) - (inputState.left ? 1 : 0);
        const ky = (inputState.forward ? 1 : 0) - (inputState.backward ? 1 : 0);
        const kLen = Math.hypot(kx, ky);
        if (kLen > 0.05) {
          setJoyKnob({ x: kx / kLen, y: ky / kLen, active: true });
        } else {
          setJoyKnob((prev) => (prev.active ? { x: 0, y: 0, active: false } : prev));
        }
      }

      // Update compass ribbon bearings
      const s = useGameStore.getState();
      const [px, , pz] = runtimeState.playerPos;
      const yaw = runtimeState.cameraYaw;
      const fovHalf = 1.15;
      const pins: CompassPin[] = [];

      const toOffset = (tx: number, tz: number): number | null => {
        const dx = tx - px;
        const dz = tz - pz;
        const bearing = Math.atan2(-dx, -dz);
        const rel = normalizeAngleRad(yaw - bearing);
        if (Math.abs(rel) > fovHalf) return null;
        return 50 + (rel / fovHalf) * 46;
      };

      // Nearest uncollected treasure
      let bestDist = Infinity;
      let bestTreasure: (typeof s.treasures)[number] | null = null;
      for (const t of s.treasures) {
        if (!t.spawned || t.collectedBy !== null) continue;
        const d = Math.hypot(t.position[0] - px, t.position[2] - pz);
        if (d < bestDist) {
          bestDist = d;
          bestTreasure = t;
        }
      }
      if (bestTreasure) {
        const off = toOffset(bestTreasure.position[0], bestTreasure.position[2]);
        if (off !== null) pins.push({ id: 'nearest-treasure', offsetPct: off, kind: 'treasure' });
      }

      // AI Rival bearing
      if (!s.aiDead && s.gameMode === 'match') {
        const off = toOffset(runtimeState.aiPos[0], runtimeState.aiPos[2]);
        if (off !== null) pins.push({ id: 'rival', offsetPct: off, kind: 'rival' });
      }

      setCompassState((prev) => {
        const yawChanged = Math.abs(prev.yaw - yaw) > 0.008;
        const pinsChanged =
          prev.pins.length !== pins.length ||
          prev.pins.some(
            (p, idx) =>
              p.id !== pins[idx]?.id ||
              Math.abs(p.offsetPct - (pins[idx]?.offsetPct ?? 0)) > 0.35
          );
        return yawChanged || pinsChanged ? { yaw, pins } : prev;
      });

      const nowMs = performance.now();
      if (runtimeState.flyingRewards.length > 0) {
        runtimeState.flyingRewards = runtimeState.flyingRewards.filter((r) => nowMs - r.createdAt < 920);
        setFlyingRewards([...runtimeState.flyingRewards]);
      } else {
        setFlyingRewards((prev) => (prev.length > 0 ? [] : prev));
      }
    }, 90);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (activePowerUp?.type !== 'detector') {
      setDetectorHint(null);
      return;
    }
    const id = window.setInterval(() => {
      const [px, , pz] = runtimeState.playerPos;
      let bestDist = Infinity;
      let bestName = '';
      let dx = 0;
      let dz = 0;
      for (const t of useGameStore.getState().treasures) {
        if (!t.spawned || t.collectedBy !== null) continue;
        const d = Math.hypot(t.position[0] - px, t.position[2] - pz);
        if (d < bestDist) {
          bestDist = d;
          bestName = t.name;
          dx = t.position[0] - px;
          dz = t.position[2] - pz;
        }
      }
      if (bestName) {
        const ang = (Math.atan2(dx, -dz) * 180) / Math.PI;
        const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const dirIdx = Math.round(((ang + 360) % 360) / 45) % 8;
        setDetectorHint({ name: bestName, dist: Math.round(bestDist), dir: dirs[dirIdx] });
      }
    }, 150);
    return () => clearInterval(id);
  }, [activePowerUp?.type, treasures]);

  if (phase === 'menu' || phase === 'ended') return null;

  const bundle = getMapBundle(settings.selectedMap, layoutSeed);
  const target = bundle.config.winningScoreTarget;
  const lowTime = gameMode === 'match' && timeRemaining <= 30;
  const presetInfo = CHARACTER_PRESETS[customization.presetId];
  const weaponUpgradeLevel = weaponUpgrades[equippedWeapon] ?? 1;
  const weaponDef = getEffectiveWeaponDef(equippedWeapon, weaponUpgradeLevel);
  const weaponRarityMeta = WEAPON_RARITY_META[weaponDef.rarity];
  const kb = settings.keyBindings;
  const showOxygen = isDiving || oxygen < 99.5;

  // Explorer Rank displayed inside the Horizon hexagonal crest
  const explorerRank = Math.max(
    1,
    1 +
      careerStats.matchesWon * 2 +
      Math.floor(careerStats.totalTreasuresCollected / 2) +
      playerScore
  );

  const updateJoyFromPointer = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.42;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const nx = dist > 2 ? (dx / dist) * (clamped / maxR) : 0;
    const ny = dist > 2 ? (-dy / dist) * (clamped / maxR) : 0;
    setVirtualJoystick(nx, ny);
    setJoyKnob({ x: nx, y: ny, active: true });
  };

  const resetJoy = () => {
    joyDragRef.current = false;
    setVirtualJoystick(0, 0);
    setJoyKnob({ x: 0, y: 0, active: false });
  };

  const cooldownPct =
    playerAttackCooldown <= 0
      ? 1
      : Math.max(0, 1 - playerAttackCooldown / weaponDef.attackCooldown);

  const matchProgressPct = Math.min(100, (playerScore / Math.max(1, target)) * 100);
  const joyAngleDeg = Math.atan2(joyKnob.x, joyKnob.y) * (180 / Math.PI);

  const playerCollectedRelics = treasures
    .filter((t) => t.collectedBy === 'player')
    .sort((a, b) => (a.collectedAt ?? 0) - (b.collectedAt ?? 0));
  const aiCollectedRelics = treasures
    .filter((t) => t.collectedBy === 'ai')
    .sort((a, b) => (a.collectedAt ?? 0) - (b.collectedAt ?? 0));

  const getLifeBarTheme = (hp: number) => {
    if (hp <= 18) {
      return {
        fill: 'from-[#991b1b] via-[#ef4444] to-[#ff4d4d]',
        label: 'text-red-300',
        border: 'border-red-200/55',
        glow: 'shadow-[0_0_12px_rgba(239,68,68,0.4)]',
      };
    }
    if (hp <= 35) {
      return {
        fill: 'from-[#c2410c] via-[#f97316] to-[#fb923c]',
        label: 'text-orange-300',
        border: 'border-orange-200/55',
        glow: 'shadow-[0_0_12px_rgba(249,115,22,0.35)]',
      };
    }
    if (hp <= 55) {
      return {
        fill: 'from-[#a16207] via-[#eab308] to-[#fde047]',
        label: 'text-yellow-300',
        border: 'border-yellow-200/55',
        glow: 'shadow-[0_0_12px_rgba(234,179,8,0.35)]',
      };
    }
    return {
      fill: 'from-[#15803d] via-[#22c55e] to-[#4ade80]',
      label: 'text-emerald-300',
      border: 'border-emerald-200/55',
      glow: 'shadow-[0_0_12px_rgba(34,197,94,0.35)]',
    };
  };

  const playerHpTheme = getLifeBarTheme(health);
  const rivalHpTheme = getLifeBarTheme(aiDead ? 0 : aiHealth);

  const showCenterReticle =
    phase === 'playing' &&
    !playerDead &&
    !activePuzzleId &&
    activeMenuModal === 'none';

  const eventMods = getEventGameplayModifiers(activeEvent, false);

  const weatherVeilClass =
    activeEvent === 'fog'
      ? 'bg-slate-200/14 shadow-[inset_0_0_130px_rgba(203,213,225,0.42)]'
      : activeEvent === 'rain'
        ? 'bg-slate-900/15 shadow-[inset_0_0_130px_rgba(56,189,248,0.22)]'
        : activeEvent === 'sandstorm'
          ? 'bg-amber-900/18 shadow-[inset_0_0_140px_rgba(217,119,6,0.34)]'
          : activeEvent === 'snowstorm'
            ? 'bg-sky-100/16 shadow-[inset_0_0_140px_rgba(224,242,254,0.42)]'
            : activeEvent === 'eruption'
              ? 'bg-orange-950/18 shadow-[inset_0_0_130px_rgba(234,88,12,0.3)]'
              : 'shadow-[inset_0_0_120px_rgba(15,23,42,0.4)]';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-5 pt-4 pb-3.5 select-none">
      {/* Flying Coins & Treasure Points Orbs projecting toward Score/Coin HUD */}
      {flyingRewards.map((fr) => {
        const dx = 110 - fr.screenX;
        const dy = 72 - fr.screenY;
        return (
          <div
            key={fr.id}
            style={
              {
                left: `${fr.screenX}px`,
                top: `${fr.screenY}px`,
                '--dx': `${dx}px`,
                '--dy': `${dy}px`,
                borderColor: fr.color,
                boxShadow: `0 0 18px ${fr.color}`,
              } as React.CSSProperties
            }
            className="animate-fly-reward pointer-events-none fixed z-40 -translate-x-1/2 -translate-y-1/2 rounded-full border bg-[#09151c]/95 px-3 py-1 font-mono text-xs font-extrabold whitespace-nowrap shadow-xl"
          >
            <span className="text-amber-300">+{fr.coins}c</span>{' '}
            <span className="text-cyan-300">+{fr.points}pt</span>
          </div>
        );
      })}

      {/* Surface Weather Vision-Obscuration Edge Vignette (slow smooth fade) */}
      {!isDiving && phase === 'playing' && (
        <div
          className={`pointer-events-none fixed inset-0 transition-opacity duration-[3000ms] ease-in-out ${
            eventMods.obscuresVision ? `opacity-100 ${weatherVeilClass}` : 'opacity-0'
          }`}
        />
      )}

      {/* Underwater Diving Edge Vignette */}
      {isDiving && phase === 'playing' && (
        <div
          className="pointer-events-none fixed inset-0 z-[-1]"
          style={{
            boxShadow: 'inset 0 0 95px rgba(8, 145, 178, 0.78)',
            background: 'radial-gradient(circle, transparent 58%, rgba(6, 78, 99, 0.36) 100%)',
          }}
        />
      )}

      {/* Center Tactical Ranged Reticle & Combat Hitmarker */}
      {showCenterReticle && (weaponDef.kind === 'ranged' || combatMeters.hitActive) && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div className="relative flex h-12 w-12 items-center justify-center">
            {weaponDef.kind === 'ranged' && (
              <>
                <div className="h-1.5 w-1.5 rotate-45 bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
                <div className="absolute top-1.5 h-2 w-px bg-cyan-300/75" />
                <div className="absolute bottom-1.5 h-2 w-px bg-cyan-300/75" />
                <div className="absolute left-1.5 h-px w-2 bg-cyan-300/75" />
                <div className="absolute right-1.5 h-px w-2 bg-cyan-300/75" />
              </>
            )}
            {combatMeters.hitActive && (
              <svg viewBox="0 0 36 36" className="absolute inset-0 h-full w-full">
                <g
                  stroke={combatMeters.hitCrit ? '#fb7185' : '#fde047'}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                >
                  <line x1="7" y1="7" x2="13" y2="13" />
                  <line x1="29" y1="7" x2="23" y2="13" />
                  <line x1="7" y1="29" x2="13" y2="23" />
                  <line x1="29" y1="29" x2="23" y2="23" />
                </g>
              </svg>
            )}
          </div>
        </div>
      )}

      {/* TOP HUD ROW: Left Hex Crest + Chamfered Bars / Center Compass / Right Action Bar + Radar */}
      <div className="flex items-start justify-between gap-4">
        {/* TOP-LEFT: Hexagonal Crest + Coral/Cyan Bars + Quest Objectives */}
        <div className="flex flex-col gap-3 max-w-[340px]">
          <div className="flex items-center gap-2.5">
            {/* Glowing Cyan Hexagonal Rank Crest */}
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center drop-shadow-[0_0_14px_rgba(34,211,238,0.5)]">
              <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full">
                <polygon
                  points="32,3 57,17 57,47 32,61 7,47 7,17"
                  fill="rgba(10, 20, 26, 0.86)"
                  stroke="#67e8f9"
                  strokeWidth="2.2"
                />
                <polygon
                  points="32,8 52,19.5 52,44.5 32,56 12,44.5 12,19.5"
                  fill="none"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="1"
                />
                <polygon points="7,32 13,26.5 13,37.5" fill="#67e8f9" />
                <polygon points="57,32 51,26.5 51,37.5" fill="#67e8f9" />
              </svg>
              <span className="font-hud-display relative z-10 text-2xl font-bold tracking-tight text-white tabular-nums">
                {explorerRank}
              </span>
            </div>

            {/* Straight-Left, Right-Chamfered Player & Rival Health, Stamina & Oxygen Bars */}
            <div className="flex flex-col">
              <div className="mb-0.5 flex items-baseline justify-between gap-2.5 font-mono text-xs font-bold tracking-wide text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] tabular-nums">
                <span>
                  <span className={playerHpTheme.label}>YOU HP</span> {Math.ceil(health)} / 100
                </span>
                <span className="text-[10px] text-cyan-300/95">
                  {inSafeZone ? 'CAMP SAFE' : `STAMINA ${Math.round(stamina)}%`}
                </span>
              </div>

              {/* Dynamic Green -> Yellow -> Orange -> Red Player Health Bar */}
              <div className={`hud-bar-chamfer relative h-4 w-52 overflow-hidden bg-[#0b1312]/88 ${playerHpTheme.glow}`}>
                <div
                  className={`hud-bar-chamfer relative h-full bg-gradient-to-r ${playerHpTheme.fill} transition-[width] duration-150`}
                  style={{ width: `${Math.max(0, Math.min(100, health))}%` }}
                >
                  <div className="hud-hp-stripes pointer-events-none absolute inset-0" aria-hidden="true" />
                </div>
                <div
                  className={`pointer-events-none absolute inset-0 border-t border-b border-l ${playerHpTheme.border}`}
                  aria-hidden="true"
                />
              </div>

              {/* Cyan-Teal Tapered Stamina Bar */}
              <div className="hud-bar-chamfer-sm relative mt-1 h-2 w-40 overflow-hidden bg-[#0a1116]/78 shadow">
                <div
                  className="hud-bar-chamfer-sm h-full bg-gradient-to-r from-[#0891b2] to-[#22d3ee] transition-[width] duration-75"
                  style={{ width: `${Math.max(0, Math.min(100, stamina))}%` }}
                />
                <div
                  className="pointer-events-none absolute inset-0 border-t border-b border-l border-cyan-200/40"
                  aria-hidden="true"
                />
              </div>

              {/* Dynamic Rival Health Bar */}
              <div className="mt-1.5 flex items-baseline justify-between gap-2 font-mono text-[11px] font-bold tracking-wide text-slate-100 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] tabular-nums">
                <span className={rivalHpTheme.label}>RIVAL HP</span>
                <span>
                  {aiDead ? `KO · ${aiRespawnTimer.toFixed(1)}s` : `${Math.ceil(aiHealth)} / 100`}
                </span>
              </div>
              <div className={`hud-bar-chamfer relative h-3 w-52 overflow-hidden bg-[#0b1312]/88 ${rivalHpTheme.glow}`}>
                <div
                  className={`hud-bar-chamfer relative h-full bg-gradient-to-r ${rivalHpTheme.fill} transition-[width] duration-150`}
                  style={{ width: `${aiDead ? 0 : Math.max(0, Math.min(100, aiHealth))}%` }}
                >
                  <div className="hud-hp-stripes pointer-events-none absolute inset-0" aria-hidden="true" />
                </div>
                <div
                  className={`pointer-events-none absolute inset-0 border-t border-b border-l ${rivalHpTheme.border}`}
                  aria-hidden="true"
                />
              </div>

              {/* Oxygen Bar when Submerged */}
              {showOxygen && (
                <div className="mt-1 flex items-center gap-2">
                  <div className="hud-bar-chamfer-sm h-2 w-28 overflow-hidden border-l border-sky-200/45 bg-[#0a1116]/82">
                    <div
                      className={`hud-bar-chamfer-sm h-full transition-[width] duration-75 ${
                        oxygen < 25 ? 'bg-red-500' : 'bg-sky-300'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, oxygen))}%` }}
                    />
                  </div>
                  <span
                    className={`font-mono text-[10px] font-bold drop-shadow tabular-nums ${
                      oxygen < 25 ? 'text-red-400' : 'text-sky-200'
                    }`}
                  >
                    O2 {Math.round(oxygen)}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Floating Quest & Objective Feed (Zero Box Clutter) */}
          <div className="mt-1 flex flex-col gap-1.5 pl-0.5">
            {/* Primary Gold Objective with Shield-Teardrop Emblem */}
            <div className="flex items-start gap-2.5">
              <svg
                viewBox="0 0 28 32"
                className="mt-0.5 h-7 w-6 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]"
              >
                <polygon
                  points="14,1.5 26,8.5 22,20 14,30.5 6,20 2,8.5"
                  fill="rgba(10,16,22,0.88)"
                  stroke="#fef3c7"
                  strokeWidth="1.6"
                />
                <circle cx="14" cy="13.5" r="5.5" fill="#ffffff" />
                <polygon points="10.5,11 17.5,11 14,17.2" fill="#0b1318" />
                <circle
                  cx="14"
                  cy="13.5"
                  r="9"
                  fill="none"
                  stroke="#fbbf24"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                />
              </svg>
              <div className="leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                <div className="font-hud-display text-sm font-bold tracking-wider text-[#fbbf24] uppercase">
                  {gameMode === 'tutorial'
                    ? `Interactive Tutorial · Stage ${tutorialStage}/6`
                    : gameMode === 'practice'
                      ? `Practice Arena · ${bundle.config.title}`
                      : `World ${bundle.config.worldNumber} · ${bundle.config.title}`}
                </div>
                <div className="text-xs font-medium text-white/95">
                  {gameMode === 'match'
                    ? `Race to ${target} pts · You ${playerScore} vs Rival ${aiScore}${
                        aiDead
                          ? ' (KO)'
                          : playerScore >= target - 2 || aiScore >= target - 2
                            ? ' · FINAL STRETCH!'
                            : ''
                      }`
                    : 'Unlimited training & exploration'}
                </div>
              </div>
            </div>

            {/* Diagonal Hatched Divider */}
            <div className="hud-hatch-line ml-8 h-[4px] w-48 opacity-75" />

            {/* Secondary Cyan Objective with Shield-Teardrop Emblem */}
            <div className="flex items-start gap-2.5">
              <svg
                viewBox="0 0 28 32"
                className="mt-0.5 h-6 w-5 shrink-0 drop-shadow-[0_0_6px_rgba(34,211,238,0.4)]"
              >
                <polygon
                  points="14,1.5 26,8.5 22,20 14,30.5 6,20 2,8.5"
                  fill="rgba(10,16,22,0.86)"
                  stroke="#cffafe"
                  strokeWidth="1.5"
                />
                <circle cx="14" cy="13.5" r="5.2" fill="#e0f2fe" />
                <polygon points="10.8,11.2 17.2,11.2 14,17" fill="#0b1318" />
              </svg>
              <div className="leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                <div className="font-hud-display text-sm font-bold tracking-wider text-[#22d3ee] uppercase">
                  {nearGuardian && !guardianDefeated
                    ? bundle.guardian.name
                    : 'Ruins, Secrets & Armory'}
                </div>
                <div className="text-xs font-medium text-white/90">
                  {nearGuardian && !guardianDefeated
                    ? `Guardian HP ${Math.ceil(guardianHealth)} / ${guardianMaxHealth}`
                    : `Puzzles ${solvedPuzzles.length}/${bundle.puzzles.length} · Secrets ${discoveredSecrets.length}/${bundle.secrets.length} · ${coins} Coins`}
                </div>
              </div>
            </div>
          </div>

          {/* CORNER RELIC & TREASURE LEDGER (BOTH PLAYER & RIVAL) */}
          {gameMode === 'match' && (
            <div className="mt-1 w-[292px] border-l-2 border-cyan-400/70 bg-[#081217]/82 px-3 py-2 shadow-lg">
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold tracking-[0.16em] uppercase">
                <span className="font-hud-display text-amber-300">Relics &amp; Treasures</span>
                <span className="font-mono text-slate-300 tabular-nums">Goal {target} pts</span>
              </div>

              {/* Player Relics Row */}
              <div className="flex items-center justify-between gap-2 py-0.5">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="h-2 w-2 rotate-45 bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.85)]" />
                  <span className="font-hud-display text-[11px] font-bold tracking-wider text-cyan-200 uppercase w-10">
                    You
                  </span>
                </div>
                <div className="flex flex-1 items-center gap-1 overflow-hidden">
                  {playerCollectedRelics.length === 0 ? (
                    <span className="text-[10px] text-slate-400">No relics yet</span>
                  ) : (
                    <>
                      {playerCollectedRelics.slice(0, 6).map((t) => {
                        const c = RARITY_BADGE_COLOR[t.rarity] || t.accentColor;
                        return (
                          <span
                            key={t.id}
                            title={`${t.name} (${t.rarity.toUpperCase()} +${t.value} pts)`}
                            className="pointer-events-auto flex h-5 w-5 shrink-0 items-center justify-center rounded border bg-[#0c1a22]/90"
                            style={{ borderColor: `${c}80`, boxShadow: `0 0 6px ${c}35` }}
                          >
                            <RelicShapeIcon shape={t.shape} color={c} />
                          </span>
                        );
                      })}
                      {playerCollectedRelics.length > 6 && (
                        <span className="font-mono text-[10px] font-bold text-cyan-300">
                          +{playerCollectedRelics.length - 6}
                        </span>
                      )}
                    </>
                  )}
                </div>
                <span className="font-mono text-[11px] font-bold text-cyan-300 tabular-nums shrink-0">
                  {playerCollectedRelics.length} ({playerScore}p)
                </span>
              </div>

              {/* Rival Relics Row */}
              <div className="mt-1 flex items-center justify-between gap-2 border-t border-white/10 pt-1">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="h-2 w-2 rotate-45 bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.85)]" />
                  <span className="font-hud-display text-[11px] font-bold tracking-wider text-rose-300 uppercase w-10">
                    Rival
                  </span>
                </div>
                <div className="flex flex-1 items-center gap-1 overflow-hidden">
                  {aiCollectedRelics.length === 0 ? (
                    <span className="text-[10px] text-slate-400">
                      {aiDead ? 'Respawning...' : 'No relics yet'}
                    </span>
                  ) : (
                    <>
                      {aiCollectedRelics.slice(0, 6).map((t) => {
                        const c = RARITY_BADGE_COLOR[t.rarity] || t.accentColor;
                        return (
                          <span
                            key={t.id}
                            title={`Rival: ${t.name} (${t.rarity.toUpperCase()} +${t.value} pts)`}
                            className="pointer-events-auto flex h-5 w-5 shrink-0 items-center justify-center rounded border bg-[#190e13]/90"
                            style={{ borderColor: `${c}75`, boxShadow: `0 0 6px ${c}30` }}
                          >
                            <RelicShapeIcon shape={t.shape} color={c} />
                          </span>
                        );
                      })}
                      {aiCollectedRelics.length > 6 && (
                        <span className="font-mono text-[10px] font-bold text-rose-300">
                          +{aiCollectedRelics.length - 6}
                        </span>
                      )}
                    </>
                  )}
                </div>
                <span className="font-mono text-[11px] font-bold text-rose-300 tabular-nums shrink-0">
                  {aiCollectedRelics.length} ({aiScore}p)
                </span>
              </div>
            </div>
          )}
        </div>

        {/* TOP-CENTER: Horizontal Tactical Compass Ribbon + Clean Status Line */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="relative h-9 w-72 sm:w-96 overflow-hidden">
            {/* Subtle horizontal tick rail */}
            <div
              className="absolute inset-x-4 bottom-2 h-px bg-gradient-to-r from-transparent via-white/55 to-transparent"
              aria-hidden="true"
            />
            <div className="absolute inset-x-4 bottom-2 flex justify-between opacity-35">
              {Array.from({ length: 17 }).map((_, i) => (
                <div key={i} className="h-1.5 w-px bg-white" />
              ))}
            </div>

            {/* Cardinal letters */}
            {COMPASS_POINTS.map((pt) => {
              const rel = normalizeAngleRad(compassState.yaw - pt.worldAngle);
              if (Math.abs(rel) > 1.15) return null;
              const leftPct = 50 + (rel / 1.15) * 46;
              return (
                <span
                  key={pt.label}
                  className={`font-hud-display absolute bottom-2.5 -translate-x-1/2 text-[11px] font-bold tracking-wider drop-shadow ${
                    pt.label === 'N' ? 'text-amber-300' : 'text-white/85'
                  }`}
                  style={{ left: `${leftPct}%` }}
                >
                  {pt.label}
                </span>
              );
            })}

            {/* Live Objective Bearing Diamonds */}
            {compassState.pins.map((pin) => (
              <div
                key={pin.id}
                className="absolute bottom-[3px] -translate-x-1/2"
                style={{ left: `${pin.offsetPct}%` }}
              >
                {pin.kind === 'treasure' ? (
                  <div className="relative flex h-4 w-4 items-center justify-center drop-shadow-[0_0_6px_rgba(251,191,36,0.8)]">
                    <div className="h-3.5 w-3.5 rotate-45 border-[1.6px] border-amber-200 bg-[#0b1318]/80" />
                    <div className="absolute h-1.5 w-1.5 rotate-45 bg-amber-400" />
                  </div>
                ) : (
                  <div className="h-2.5 w-2.5 rotate-45 border border-rose-200 bg-rose-500 shadow shadow-rose-500/70" />
                )}
              </div>
            ))}
          </div>

          {/* Unboxed Timer & Day/Night Strip */}
          <div className="pointer-events-auto flex items-center gap-2.5 text-xs font-semibold text-white/95 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
            {gameMode === 'match' ? (
              <span
                className={`font-mono text-sm font-bold tracking-wider tabular-nums ${
                  lowTime ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {formatTime(timeRemaining)}
              </span>
            ) : (
              <span className="font-hud-display text-xs font-bold tracking-widest text-cyan-300 uppercase">
                {gameMode === 'tutorial' ? 'Training' : 'Free Roam'}
              </span>
            )}
            <span className="text-white/35">·</span>
            <span className="flex items-center gap-1">
              {dayPhase.isNight ? (
                <Moon className="h-3.5 w-3.5 text-sky-300" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-amber-300" />
              )}
              {dayPhase.label}
            </span>
            <span className="text-white/35">·</span>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                updateSettings({
                  musicVolume: settings.musicVolume > 0.05 ? 0 : 0.68,
                });
              }}
              className={`rounded p-1 transition ${
                settings.musicVolume > 0.05 && !settings.muted
                  ? 'text-cyan-300 hover:text-cyan-200'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              title={settings.musicVolume > 0.05 ? 'Mute Music' : 'Play Music'}
            >
              <Music className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                updateSettings({ muted: !settings.muted });
              }}
              className="rounded p-1 text-white/90 hover:text-cyan-300"
              title={settings.muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {settings.muted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {combatBanner && phase === 'playing' && (
            <div className="font-hud-display rounded border border-amber-400/65 bg-[#091216]/88 px-3.5 py-0.5 text-xs font-bold tracking-widest text-amber-200 uppercase shadow">
              {combatBanner}
            </div>
          )}

          {activeEvent !== 'none' && (
            <div className="flex items-center gap-2 rounded border border-cyan-400/55 bg-[#091216]/90 px-3 py-0.5 text-xs font-semibold text-cyan-100 shadow-lg">
              {activeEvent === 'fog' ? (
                <CloudFog className="h-3.5 w-3.5 text-slate-200" />
              ) : activeEvent === 'sandstorm' ? (
                <Wind className="h-3.5 w-3.5 text-amber-300" />
              ) : activeEvent === 'snowstorm' ? (
                <Snowflake className="h-3.5 w-3.5 text-sky-200" />
              ) : activeEvent === 'eruption' ? (
                <Flame className="h-3.5 w-3.5 text-orange-400" />
              ) : activeEvent === 'golden_treasure' ? (
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              ) : activeEvent === 'earthquake' ? (
                <Activity className="h-3.5 w-3.5 text-rose-400" />
              ) : activeEvent === 'night' ? (
                <Moon className="h-3.5 w-3.5 text-indigo-300" />
              ) : (
                <CloudRain className="h-3.5 w-3.5 text-cyan-300" />
              )}
              <span className="font-hud-display tracking-wider">{EVENT_LABELS[activeEvent]}</span>
              {eventMods.hudTag && (
                <span className="rounded bg-amber-500/20 px-1.5 py-px font-mono text-[10px] font-bold text-amber-200">
                  {eventMods.hudTag}
                </span>
              )}
              <span className="font-mono text-amber-300 tabular-nums">{Math.ceil(eventTimer)}s</span>
            </div>
          )}

          {playerSpawnProtection > 0 && phase === 'playing' && (
            <div className="flex items-center gap-1.5 rounded border border-amber-400/60 bg-[#091216]/88 px-3 py-0.5 text-[11px] font-bold text-amber-300">
              <Shield className="h-3.5 w-3.5" />
              Respawn Shield {playerSpawnProtection.toFixed(1)}s
            </div>
          )}

          {moveTag && phase === 'playing' && (
            <div className="font-hud-display rounded border border-cyan-400/50 bg-[#091216]/85 px-3 py-0.5 text-[11px] font-bold tracking-widest text-cyan-200">
              {moveTag}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Action Icons + Circular Radar Mini-Map */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2.5 pr-1">
            {/* 1. Explorer Helm -> Records & Achievements */}
            <button
              type="button"
              onClick={() => {
                if (document.pointerLockElement) document.exitPointerLock?.();
                clearHeldInputs();
                setMenuModal('achievements');
              }}
              title="Explorer Records & Achievements"
              className="flex h-9 w-9 items-center justify-center rounded-md text-white/90 drop-shadow transition hover:scale-105 hover:text-cyan-300"
            >
              <svg viewBox="0 0 28 28" className="h-6 w-6 fill-current">
                <path d="M14 2C8.5 2 5 6 5 11.5V22l4.5 2.5V14.5l2.5 2v8l2 1 2-1v-8l2.5-2v10L23 22V11.5C23 6 19.5 2 14 2zm0 3.2c2.8 0 5 1.8 5.6 4.4L14 12.2 8.4 9.6C9 7 11.2 5.2 14 5.2z" />
              </svg>
            </button>

            {/* 2. How To Play & Relic Images */}
            <button
              type="button"
              onClick={() => {
                if (document.pointerLockElement) document.exitPointerLock?.();
                clearHeldInputs();
                setMenuModal('mission');
              }}
              title="How To Play & Relic Images"
              className="flex h-9 w-9 items-center justify-center rounded-md text-cyan-200 drop-shadow transition hover:scale-105 hover:text-amber-300"
            >
              <ScrollText className="h-5 w-5" />
            </button>

            {/* 3. Armory Satchel -> Weapon Shop */}
            <button
              type="button"
              onClick={() => {
                if (inSafeZone || gameMode === 'practice') {
                  if (document.pointerLockElement) document.exitPointerLock?.();
                  clearHeldInputs();
                  setMenuModal('shop');
                } else {
                  pushNotification(
                    `Return to Camp Safe Zone [${formatKeyCode(kb.shop)}] to open the Weapon Shop!`,
                    'info'
                  );
                }
              }}
              title={`Weapon Shop [${formatKeyCode(kb.shop)}]`}
              className={`relative flex h-9 w-9 items-center justify-center rounded-md drop-shadow transition hover:scale-105 ${
                inSafeZone || gameMode === 'practice'
                  ? 'text-amber-300 hover:text-amber-200'
                  : 'text-white/90 hover:text-cyan-300'
              }`}
            >
              <svg viewBox="0 0 28 28" className="h-6 w-6 fill-current">
                <path d="M9 5V3.5A1.5 1.5 0 0110.5 2h7A1.5 1.5 0 0119 3.5V5h3.5A1.5 1.5 0 0124 6.5V12l-10 3L4 12V6.5A1.5 1.5 0 015.5 5H9zm2 0h6V4h-6v1zm-7 9.5l10 3 10-3V23a2 2 0 01-2 2H6a2 2 0 01-2-2v-8.5z" />
              </svg>
            </button>

            {/* 4. Hourglass -> Pause / System Menu */}
            <button
              type="button"
              onClick={() => {
                if (document.pointerLockElement) document.exitPointerLock?.();
                clearHeldInputs();
                pauseGame();
              }}
              title="Pause & Settings (Esc)"
              className="flex h-9 w-9 items-center justify-center rounded-md text-white/90 drop-shadow transition hover:scale-105 hover:text-cyan-300"
            >
              <svg viewBox="0 0 28 28" className="h-6 w-6 fill-current">
                <path d="M6 3h16v3H6V3zm2 5h12l-4.5 6L20 20H8l4.5-6L8 8zm-2 14h16v3H6v-3z" />
              </svg>
            </button>
          </div>

          <MiniMap />
        </div>
      </div>

      {/* CENTER OVERLAYS */}
      <div className="flex flex-col items-center justify-center">
        {phase === 'character_intro' && (
          <div className="pointer-events-auto mt-36 rounded-xl border border-cyan-400/55 bg-[#091216]/92 px-7 py-4 text-center shadow-2xl">
            <div className="text-[11px] font-bold tracking-[0.25em] text-cyan-300 uppercase">
              Explorer Deployed
            </div>
            <h2 className="font-hud-display mt-1 text-2xl font-bold text-white">
              {presetInfo.label}
            </h2>
            <div className="text-xs font-semibold text-amber-300">{presetInfo.tagline}</div>
            <button
              type="button"
              onClick={skipCharacterIntro}
              className="mt-3 rounded-md border border-cyan-400/60 bg-cyan-500/20 px-4 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/35"
            >
              Continue to Expedition →
            </button>
          </div>
        )}

        {phase === 'intro' && (
          <div className="rounded-xl border border-cyan-400/55 bg-[#091216]/92 px-8 py-5 text-center shadow-2xl">
            <div className="text-xs font-bold tracking-[0.25em] text-cyan-300 uppercase">
              World {bundle.config.worldNumber} · {bundle.config.subtitle}
            </div>
            <h2 className="font-hud-display mt-1 text-3xl font-bold tracking-wide text-white uppercase">
              {bundle.config.title}
            </h2>
            <p className="mt-1.5 text-sm text-stone-300">
              Common (+1) · Rare (+2) · Epic (+3) · Legendary (+5). Reach {target} points first!
            </p>
          </div>
        )}

        {phase === 'countdown' && (
          <div className="rounded-2xl border border-cyan-400/65 bg-[#091216]/90 px-10 py-6 text-center shadow-2xl">
            <div className="text-xs font-semibold tracking-[0.3em] text-cyan-300 uppercase">
              Get Ready
            </div>
            <div className="font-hud-display mt-1 text-6xl font-bold text-amber-300 tabular-nums">
              {countdownValue > 0 ? countdownValue : 'GO!'}
            </div>
          </div>
        )}

        {phase === 'playing' && playerDead && (
          <div className="rounded-2xl border border-rose-500/70 bg-[#1a0a0d]/92 px-9 py-5 text-center shadow-2xl">
            <Skull className="mx-auto mb-1.5 h-8 w-8 text-rose-400" />
            <div className="text-xs font-bold tracking-[0.25em] text-rose-300 uppercase">
              Explorer Downed
            </div>
            <div className="font-hud-display mt-1 text-3xl font-bold text-white tabular-nums">
              Respawning in {Math.max(0, playerRespawnTimer).toFixed(1)}s
            </div>
            <p className="mt-1 text-xs text-stone-300">
              Your treasures and coins are safe. Returning to Camp Safe Zone...
            </p>
          </div>
        )}

        {phase === 'playing' && !playerHasLanded && !playerDead && (
          <div className="rounded-lg border border-cyan-400/45 bg-[#091216]/88 px-5 py-2 text-sm font-semibold text-cyan-200">
            Dropping onto Landing Dais...
          </div>
        )}
      </div>

      {/* BOTTOM HUD ROW: Virtual Stick (Left) · Prompts/Notifications (Center) · Circular Action Arc (Right) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-end justify-between gap-4">
          {/* BOTTOM-LEFT: Interactive Virtual Analog Joystick */}
          <div className="flex flex-col items-start gap-2">
            <div
              ref={joyRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                joyDragRef.current = true;
                updateJoyFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (joyDragRef.current) updateJoyFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={resetJoy}
              onPointerCancel={resetJoy}
              className="pointer-events-auto relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/25 bg-white/10 shadow-[0_0_24px_rgba(0,0,0,0.45)]"
              title="Drag or use WASD to move"
            >
              {/* Persistent directional wedge + rim diamond reticle (subtle forward idle, rotating when moving) */}
              <div
                className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                  joyKnob.active ? 'opacity-100' : 'opacity-65'
                }`}
                style={{ transform: `rotate(${joyKnob.active ? joyAngleDeg : 0}deg)` }}
              >
                <svg viewBox="0 0 100 100" className="h-full w-full">
                  <path
                    d="M 50 50 L 31 9 A 46 46 0 0 1 69 9 Z"
                    fill={joyKnob.active ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.2)'}
                    stroke="rgba(255,255,255,0.35)"
                    strokeWidth="0.7"
                  />
                  <polygon
                    points="50,3 55,9 50,15 45,9"
                    fill="#ffffff"
                    stroke="rgba(8,14,18,0.8)"
                    strokeWidth="1"
                  />
                  <circle cx="50" cy="9" r="1.4" fill="#0b1318" />
                </svg>
              </div>
              {/* Center analog thumb disc */}
              <div
                className="pointer-events-none h-9 w-9 rounded-full border border-white/45 bg-white/25 shadow-inner transition-transform duration-75"
                style={{
                  transform: `translate(${joyKnob.x * 24}px, ${joyKnob.y * 24}px)`,
                }}
              />
            </div>

            {/* Active PowerUp / Detector */}
            {activePowerUp && (
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200 drop-shadow">
                {activePowerUp.type === 'speed' && <Zap className="h-3.5 w-3.5 text-cyan-300" />}
                {activePowerUp.type === 'detector' && <Compass className="h-3.5 w-3.5 text-amber-300" />}
                {activePowerUp.type === 'shield' && <Shield className="h-3.5 w-3.5 text-sky-300" />}
                <span>
                  {activePowerUp.type === 'speed'
                    ? 'Speed Boost'
                    : activePowerUp.type === 'detector'
                      ? 'Detector'
                      : 'Shield'}
                </span>
                <span className="font-mono text-amber-300 tabular-nums">
                  {activePowerUp.remaining.toFixed(1)}s
                </span>
              </div>
            )}
          </div>

          {/* BOTTOM-CENTER: Safe Zone Prompt, Detector, Interact Prompt, Notifications */}
          <div className="flex flex-col items-center gap-1.5 pb-1">
            {notifications.length > 0 && (
              <div className="flex flex-col items-center gap-1">
                {notifications.slice(0, 2).map((n) => (
                  <div
                    key={n.id}
                    className={`rounded border px-3 py-1 text-xs font-semibold shadow ${
                      n.tone === 'player'
                        ? 'border-cyan-400/55 bg-[#09151c]/90 text-cyan-200'
                        : n.tone === 'ai'
                          ? 'border-rose-400/55 bg-[#240d12]/90 text-rose-200'
                          : n.tone === 'combat'
                            ? 'border-orange-400/60 bg-[#221209]/92 text-orange-200'
                            : n.tone === 'coins'
                              ? 'border-amber-400/65 bg-[#1b1607]/92 text-amber-200'
                              : 'border-cyan-400/45 bg-[#091216]/90 text-stone-100'
                    }`}
                  >
                    {n.message}
                  </div>
                ))}
              </div>
            )}

            {inSafeZone && phase === 'playing' && (
              <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-cyan-400/60 bg-[#09161b]/92 px-3.5 py-1.5 text-xs font-bold text-cyan-200 shadow-lg">
                <span>Camp Safe Zone · Ammo Refilled</span>
                <button
                  type="button"
                  onClick={() => {
                    if (document.pointerLockElement) document.exitPointerLock?.();
                    clearHeldInputs();
                    setMenuModal('shop');
                  }}
                  className="flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 uppercase hover:bg-amber-400"
                >
                  <ShoppingBag className="h-3.5 w-3.5" /> Armory [{formatKeyCode(kb.shop)}]
                </button>
              </div>
            )}

            {detectorHint && (
              <div className="rounded border border-amber-400/60 bg-[#171307]/92 px-3 py-1 text-xs font-bold text-amber-200 shadow tabular-nums">
                Detector: {detectorHint.name} · {detectorHint.dist}m {detectorHint.dir}
              </div>
            )}

            {nearbyPrompt && settings.showTutorialHints && (
              <div className="rounded-md border border-cyan-400/65 bg-[#091216]/92 px-4 py-1.5 text-sm font-semibold text-white shadow-lg">
                {nearbyPrompt}
              </div>
            )}
          </div>

          {/* BOTTOM-RIGHT: Horizon Circular Ability Arc + Primary Attack Button */}
          <div className="pointer-events-auto relative h-36 w-48 shrink-0">
            {/* Quick-Swap Weapon Pill */}
            <button
              type="button"
              onClick={() => {
                if (ownedWeapons.length <= 1) return;
                const idx = ownedWeapons.indexOf(equippedWeapon);
                const next = ownedWeapons[(idx + 1) % ownedWeapons.length];
                if (equipWeapon(next)) soundEngine.playWeaponSwap();
              }}
              title="Quick-Swap Weapon [Tab / 1-9]"
              style={{ borderColor: weaponRarityMeta.borderHex }}
              className="absolute -top-8 right-0 flex items-center gap-1.5 rounded border bg-[#091216]/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase shadow hover:brightness-110"
            >
              {ownedWeapons.length > 1 && <span className="font-mono text-amber-300">Tab</span>}
              <span style={{ color: weaponRarityMeta.color }}>{weaponDef.name}</span>
              {weaponUpgradeLevel > 1 && (
                <span className="font-mono text-amber-300">★{weaponUpgradeLevel}</span>
              )}
            </button>

            {/* Dodge Dash Pill [R / Right-Click] */}
            <button
              type="button"
              onClick={() => triggerDashInput()}
              title="Dodge Dash Roll [R / Right-Click]"
              className={`absolute top-1 left-0 flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase shadow transition ${
                combatMeters.dashCd > 0
                  ? 'border-white/20 bg-[#091216]/75 text-slate-400'
                  : 'border-cyan-300/65 bg-[#091216]/85 text-cyan-200 hover:scale-105'
              }`}
            >
              <span className="font-mono text-amber-300">R</span>
              <span>{combatMeters.dashCd > 0 ? `${combatMeters.dashCd.toFixed(1)}s` : 'Dash'}</span>
            </button>

            {/* Satellite 1 (Top): Crouch Stealth / Dive Underwater [C / Q] */}
            <button
              type="button"
              onPointerDown={() => setVirtualCrouch(true)}
              onPointerUp={() => setVirtualCrouch(false)}
              onPointerLeave={() => setVirtualCrouch(false)}
              onPointerCancel={() => setVirtualCrouch(false)}
              title={`Crouch / Dive [${formatKeyCode(kb.crouch)} / ${formatKeyCode(kb.dive)}]`}
              className="absolute top-0 right-3 flex h-12 w-12 items-center justify-center rounded-full border border-white/45 bg-[#091216]/75 text-cyan-200 shadow-lg transition hover:border-cyan-300 hover:scale-105 active:scale-95"
            >
              <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="16" cy="16" r="10" strokeDasharray="10 4" />
                <circle cx="16" cy="16" r="4.5" />
                <line x1="16" y1="2" x2="16" y2="7" />
                <line x1="16" y1="25" x2="16" y2="30" />
                <line x1="2" y1="16" x2="7" y2="16" />
                <line x1="25" y1="16" x2="30" y2="16" />
              </svg>
            </button>

            {/* Satellite 2 (Upper-Left Arc): Jump / Climb / Launch [Space] */}
            <button
              type="button"
              onClick={() => triggerJumpInput()}
              title={`Jump / Swim Up / Launch [${formatKeyCode(kb.jump)}]`}
              className="absolute top-7 right-[72px] flex h-12 w-12 items-center justify-center rounded-full border border-white/45 bg-[#091216]/75 text-cyan-200 shadow-lg transition hover:border-cyan-300 hover:scale-105 active:scale-95"
            >
              <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="16" cy="16" r="11" strokeOpacity="0.6" />
                <path d="M16 23V10M10.5 14.5L16 9l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            {/* Satellite 3 (Bottom-Left Arc): Focus Pulse [V] / Interact [E] */}
            <button
              type="button"
              onClick={() => {
                if (nearbyPrompt) {
                  triggerInteractInput();
                } else {
                  triggerFocusPulseInput();
                }
              }}
              title={
                nearbyPrompt
                  ? `Interact [${formatKeyCode(kb.interact)}]`
                  : `Focus Pulse Scan [V] · Interact [${formatKeyCode(kb.interact)}]`
              }
              className={`absolute bottom-1 right-[98px] flex h-12 w-12 items-center justify-center rounded-full border bg-[#091216]/75 shadow-lg transition hover:scale-105 active:scale-95 ${
                combatMeters.focusActive > 0
                  ? 'border-cyan-300 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.65)]'
                  : 'border-white/45 text-cyan-200 hover:border-amber-300 hover:text-amber-200'
              }`}
            >
              <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M5 16s4.5-6 11-6 11 6 11 6-4.5 6-11 6-11-6-11-6z" />
                <polygon points="16,12.2 19.8,16 16,19.8 12.2,16" fill="currentColor" fillOpacity="0.32" />
                <circle cx="16" cy="16" r="1.4" fill="currentColor" />
                <line x1="16" y1="4.5" x2="16" y2="7.5" strokeOpacity="0.8" />
                <line x1="16" y1="24.5" x2="16" y2="27.5" strokeOpacity="0.8" />
                <line x1="9" y1="7" x2="11" y2="9.2" strokeOpacity="0.65" />
                <line x1="23" y1="7" x2="21" y2="9.2" strokeOpacity="0.65" />
                <line x1="9" y1="25" x2="11" y2="22.8" strokeOpacity="0.65" />
                <line x1="23" y1="25" x2="21" y2="22.8" strokeOpacity="0.65" />
              </svg>
              {combatMeters.focusCd > 0 && (
                <span className="absolute -bottom-1 rounded bg-[#091216] px-1 font-mono text-[8px] font-bold text-cyan-300 border border-cyan-400/40 tabular-nums">
                  {Math.ceil(combatMeters.focusCd)}s
                </span>
              )}
            </button>

            {/* Primary Attack Wheel Button (Large Bottom-Right) */}
            <button
              type="button"
              onClick={() => triggerAttackInput()}
              title={`Attack with ${weaponDef.name} [${formatKeyCode(kb.attack)} / Click]`}
              className="absolute right-0 bottom-0 flex h-[86px] w-[86px] items-center justify-center rounded-full bg-[#0a141a]/82 text-white shadow-[0_0_26px_rgba(34,211,238,0.3)] transition hover:scale-105 active:scale-95"
            >
              {/* Concentric tech ring + cooldown arc */}
              <svg viewBox="0 0 88 88" className="absolute inset-0 h-full w-full -rotate-90">
                <circle cx="44" cy="44" r="41" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
                <circle cx="44" cy="44" r="37.5" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                <circle
                  cx="44"
                  cy="44"
                  r="34"
                  fill="none"
                  stroke="#67e8f9"
                  strokeWidth="2.4"
                  strokeDasharray={2 * Math.PI * 34}
                  strokeDashoffset={2 * Math.PI * 34 * (1 - cooldownPct)}
                />
              </svg>

              {/* Crossed Bow & Arrow (ranged) or Crossed Blade Crest (melee) */}
              {weaponDef.kind === 'ranged' ? (
                <svg viewBox="0 0 44 44" className="relative z-10 h-11 w-11 text-cyan-200" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <path d="M10 34C10 20 20 10 34 10" strokeLinecap="round" />
                  <line x1="10" y1="34" x2="34" y2="10" strokeOpacity="0.55" strokeWidth="1.2" />
                  <line x1="11" y1="11" x2="33" y2="33" strokeWidth="2.2" />
                  <polyline points="27,33 33,33 33,27" />
                  <line x1="8" y1="8" x2="14" y2="14" strokeWidth="3" />
                </svg>
              ) : (
                <svg viewBox="0 0 44 44" className="relative z-10 h-11 w-11 text-cyan-200" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <line x1="10" y1="34" x2="33" y2="11" strokeLinecap="round" />
                  <line x1="11" y1="11" x2="34" y2="34" strokeLinecap="round" />
                  <line x1="12" y1="26" x2="18" y2="32" strokeWidth="2.5" />
                  <line x1="26" y1="32" x2="32" y2="26" strokeWidth="2.5" />
                </svg>
              )}

              <span className="absolute -bottom-1 rounded bg-[#091216] px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-300 border border-cyan-400/40">
                {formatKeyCode(kb.attack)}
              </span>
            </button>
          </div>
        </div>

        {/* BOTTOM TELEMETRY LINE */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 text-[11px] font-mono font-semibold tracking-wider text-white/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] tabular-nums">
          <div>
            COINS <span className="text-amber-300">{coins}</span> ·{' '}
            <span className="text-cyan-200">{weaponDef.name.toUpperCase()}</span>{' '}
            {weaponDef.maxAmmo === null ? '' : `(${weaponAmmo ?? 0}/${weaponDef.maxAmmo}) `}·{' '}
            SCORE <span className="text-cyan-300">{playerScore}</span> / {target}
          </div>
          {settings.showTutorialHints && (
            <div className="hidden md:block text-[10px] text-white/75">
              {formatKeyCode(kb.forward)}/{formatKeyCode(kb.left)}/{formatKeyCode(kb.backward)}/{formatKeyCode(kb.right)} Move · {formatKeyCode(kb.jump)} Jump · R Dodge · V Focus · Tab/1-9 Weapon · {formatKeyCode(kb.interact)} Interact · {formatKeyCode(kb.shop)} Armory
            </div>
          )}
        </div>
      </div>

      {/* EDGE-TO-EDGE FULL-WIDTH CYAN SCORE PROGRESS STRIP PINNED FLUSH AT BOTTOM */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[4px] bg-white/15">
        <div
          className="h-full bg-gradient-to-r from-[#0891b2] via-[#22d3ee] to-[#67e8f9] shadow-[0_0_10px_rgba(34,211,238,0.65)] transition-[width] duration-200"
          style={{ width: `${matchProgressPct}%` }}
        />
      </div>
    </div>
  );
};
