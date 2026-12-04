import React, { useEffect, useState } from 'react';
import {
  Play,
  Settings,
  User,
  Map,
  Swords,
  ScrollText,
  Music,
} from 'lucide-react';
import { CHARACTER_PRESETS, useGameStore } from '@/src/game/store/useGameStore';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { getEffectiveWeaponDef, WEAPON_RARITY_META } from '@/src/game/weapons/weaponCatalog';
import { soundEngine } from '@/src/audio/soundEngine';
import { formatKeyCode } from '@/src/game/input/useInput';

export const MainMenu: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const settings = useGameStore((s) => s.settings);
  const customization = useGameStore((s) => s.customization);
  const coins = useGameStore((s) => s.coins);
  const equippedWeapon = useGameStore((s) => s.equippedWeapon);
  const weaponUpgrades = useGameStore((s) => s.weaponUpgrades);
  const hasExistingSave = useGameStore((s) => s.hasExistingSave);
  const unlockedWorlds = useGameStore((s) => s.unlockedWorlds);

  const continueGame = useGameStore((s) => s.continueGame);
  const startNewGameCampaign = useGameStore((s) => s.startNewGameCampaign);
  const startTutorial = useGameStore((s) => s.startTutorial);
  const setMenuModal = useGameStore((s) => s.setMenuModal);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const [newPlayerModalOpen, setNewPlayerModalOpen] = useState(false);

  useEffect(() => {
    if (phase !== 'menu' || activeMenuModal !== 'none' || newPlayerModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter') {
        e.preventDefault();
        soundEngine.unlock();
        setNewPlayerModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeMenuModal, newPlayerModalOpen]);

  if (phase !== 'menu' || activeMenuModal !== 'none') return null;

  const bundle = getMapBundle(settings.selectedMap);
  const explorerName = CHARACTER_PRESETS[customization.presetId].label;
  const weaponDef = getEffectiveWeaponDef(equippedWeapon, weaponUpgrades[equippedWeapon] ?? 1);
  const rarityMeta = WEAPON_RARITY_META[weaponDef.rarity];
  const kb = settings.keyBindings;

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#060e14]/94 via-[#071219]/65 to-transparent p-6 sm:p-10 select-none overflow-y-auto">
      {/* Clean Top Metadata Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cyan-400/20 pb-3 text-xs font-medium tracking-wide text-slate-200">
        <div className="font-hud-display text-sm font-bold tracking-widest text-cyan-300 uppercase">
          World {bundle.config.worldNumber} · {bundle.config.title} · {unlockedWorlds.length}/5 Unlocked
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
          <span className="text-amber-300 font-bold">{coins} COINS</span>
          <span className="text-white/30">·</span>
          <span style={{ color: rarityMeta.color }} className="font-bold">
            {weaponDef.name.toUpperCase()}
          </span>
          <span className="text-white/30">·</span>
          <span className="text-slate-200">{explorerName.toUpperCase()}</span>
          <span className="text-white/30">·</span>
          <span className="text-slate-300">
            MAP {settings.mapDifficulty.toUpperCase()} / AI {settings.aiDifficulty.toUpperCase()}
          </span>
          <span className="text-white/30">·</span>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              updateSettings({
                musicVolume: settings.musicVolume > 0.05 ? 0 : 0.68,
              });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase transition-all duration-200 ${
              settings.musicVolume > 0.05 && !settings.muted
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.2)] hover:bg-cyan-500/25'
                : 'border-slate-700 bg-slate-900/80 text-slate-400 hover:border-cyan-400/40 hover:text-slate-200'
            }`}
            title="Toggle Soundtrack Music"
          >
            <Music className="h-3 w-3" />
            {settings.musicVolume > 0.05 && !settings.muted ? 'MUSIC ON' : 'MUSIC OFF'}
          </button>
        </div>
      </div>

      {/* Main Title Lockup & Modern Menu */}
      <div className="my-auto max-w-lg py-4 animate-modal-enter">
        <svg
          viewBox="0 0 520 140"
          className="mb-3 w-full max-w-md drop-shadow-[0_6px_24px_rgba(0,0,0,0.92)]"
          aria-label="Treasure Hunt: Wild Kingdoms"
        >
          <defs>
            <linearGradient id="goldTitle" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path
            d="M12 24 L508 24 M12 126 L508 126"
            stroke="#22d3ee"
            strokeWidth="1.8"
            strokeOpacity="0.65"
          />
          <polygon points="260,5 269,18 260,31 251,18" fill="#67e8f9" />
          <text
            x="260"
            y="74"
            textAnchor="middle"
            fill="url(#goldTitle)"
            fontFamily="Rajdhani, Georgia, sans-serif"
            fontWeight="700"
            fontSize="48"
            letterSpacing="4"
          >
            TREASURE HUNT
          </text>
          <text
            x="260"
            y="108"
            textAnchor="middle"
            fill="#cffafe"
            fontFamily="Rajdhani, ui-sans-serif, sans-serif"
            fontWeight="700"
            fontSize="20"
            letterSpacing="8"
          >
            WILD KINGDOMS
          </text>
        </svg>

        <p className="mb-6 max-w-md text-sm leading-relaxed text-slate-200">
          Compete against an armed AI rival across 5 unlockable kingdoms. Brave dangerous wildlife, glide on zip-lines, dive underwater, uncover subterranean vaults, and reach {bundle.config.winningScoreTarget} points first.
        </p>

        <div className="flex w-full max-w-md flex-col gap-3.5">
          {/* Primary Hero Action */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              setNewPlayerModalOpen(true);
            }}
            className="group relative flex items-center justify-center gap-3 overflow-hidden rounded-xl border border-cyan-300/85 bg-gradient-to-r from-[#0891b2] via-[#06b6d4] to-[#22d3ee] px-7 py-4 text-lg font-extrabold tracking-widest text-slate-950 uppercase shadow-[0_0_32px_rgba(34,211,238,0.38)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_42px_rgba(34,211,238,0.58)] active:scale-[0.985]"
          >
            <Play className="h-6 w-6 fill-slate-950 transition-transform duration-200 group-hover:scale-110" />
            <span>START EXPEDITION</span>
          </button>

          {/* Clean 2x2 Secondary Navigation */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                setMenuModal('mission');
              }}
              className="group flex items-center justify-center gap-2.5 rounded-xl border border-cyan-400/55 bg-gradient-to-b from-[#0b1f29] to-[#08131a] px-4 py-4 text-sm font-extrabold tracking-wider text-cyan-200 uppercase shadow-[0_4px_18px_rgba(34,211,238,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-[0_6px_24px_rgba(34,211,238,0.28)] whitespace-nowrap"
            >
              <ScrollText className="h-5 w-5 shrink-0 text-cyan-300 transition-transform duration-200 group-hover:scale-110" />
              <span>HOW TO PLAY</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                setMenuModal('shop');
              }}
              title={`Weapon Shop (${coins} Coins)`}
              className="group flex items-center justify-center gap-2.5 rounded-xl border border-amber-400/55 bg-gradient-to-b from-[#1f190a] to-[#120f06] px-4 py-4 text-sm font-extrabold tracking-wider text-amber-300 uppercase shadow-[0_4px_18px_rgba(245,158,11,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-[0_6px_24px_rgba(245,158,11,0.28)] whitespace-nowrap"
            >
              <Swords className="h-5 w-5 shrink-0 text-amber-400 transition-transform duration-200 group-hover:scale-110" />
              <span>WEAPON SHOP</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                setMenuModal('map_select');
              }}
              className="group flex items-center justify-center gap-2 rounded-xl border border-white/18 bg-[#09141b]/95 px-3 py-3.5 text-xs font-extrabold tracking-wider text-slate-100 uppercase transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/70 hover:bg-[#0e202b] hover:shadow-[0_4px_18px_rgba(34,211,238,0.16)] whitespace-nowrap"
            >
              <Map className="h-4 w-4 shrink-0 text-cyan-300" />
              <span>MAPS ({unlockedWorlds.length}/5)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                setMenuModal('character');
              }}
              className="group flex items-center justify-center gap-2 rounded-xl border border-white/18 bg-[#09141b]/95 px-3 py-3.5 text-xs font-extrabold tracking-wider text-slate-100 uppercase transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/70 hover:bg-[#0e202b] hover:shadow-[0_4px_18px_rgba(34,211,238,0.16)] whitespace-nowrap"
            >
              <User className="h-4 w-4 shrink-0 text-cyan-300" />
              <span>EXPLORER</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                setMenuModal('settings');
              }}
              className="group flex items-center justify-center gap-2 rounded-xl border border-white/18 bg-[#09141b]/95 px-3 py-3.5 text-xs font-extrabold tracking-wider text-slate-100 uppercase transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/70 hover:bg-[#0e202b] hover:shadow-[0_4px_18px_rgba(34,211,238,0.16)] whitespace-nowrap"
            >
              <Settings className="h-4 w-4 shrink-0 text-cyan-300" />
              <span>SETTINGS</span>
            </button>
          </div>

        </div>
      </div>

      <div className="text-xs font-medium tracking-wide text-slate-300">
        ENTER PLAY · {formatKeyCode(kb.forward)}/{formatKeyCode(kb.left)}/{formatKeyCode(kb.backward)}/{formatKeyCode(kb.right)} MOVE · {formatKeyCode(kb.jump)} JUMP · {formatKeyCode(kb.dive)} DIVE · {formatKeyCode(kb.attack)} / CLICK ATTACK · {formatKeyCode(kb.interact)} INTERACT · {formatKeyCode(kb.shop)} ARMORY
      </div>

      {/* New Player Check Modal on Start Expedition */}
      {newPlayerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setNewPlayerModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-cyan-400/60 bg-[#091217] p-6 text-slate-100 shadow-[0_0_40px_rgba(34,211,238,0.2)] animate-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-hud-display text-xl font-bold text-cyan-300 uppercase">
              Are you new to this game?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Choose <strong className="text-white">YES</strong> to launch directly into the guided Tutorial, or <strong className="text-white">NO</strong> to deploy into the Expedition.
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setNewPlayerModalOpen(false);
                  startTutorial(1);
                }}
                className="flex-1 rounded-xl border border-cyan-300/75 bg-cyan-400 py-3 text-sm font-extrabold text-slate-950 uppercase transition hover:bg-cyan-300"
              >
                YES
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewPlayerModalOpen(false);
                  if (hasExistingSave) continueGame();
                  else startNewGameCampaign();
                }}
                className="flex-1 rounded-xl border border-amber-400/60 bg-[#172128] py-3 text-sm font-extrabold text-amber-300 uppercase transition hover:border-amber-300 hover:bg-[#1f2d36]"
              >
                NO
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

