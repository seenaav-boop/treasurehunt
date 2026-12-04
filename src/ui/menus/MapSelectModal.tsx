import React from 'react';
import { X, Map, ShieldAlert, Bot, Play, Lock, CheckCircle2, Trophy } from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import { WORLD_MAPS } from '@/src/game/worlds/worldConfigs';
import { WORLD_ORDER } from '@/src/game/progression/saveSystem';
import { AIDifficulty, MapDifficulty } from '@/src/types/game';
import { soundEngine } from '@/src/audio/soundEngine';

export const MapSelectModal: React.FC = () => {
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const settings = useGameStore((s) => s.settings);
  const unlockedWorlds = useGameStore((s) => s.unlockedWorlds);
  const completedWorlds = useGameStore((s) => s.completedWorlds);
  const bestScoresByWorld = useGameStore((s) => s.bestScoresByWorld);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setMenuModal = useGameStore((s) => s.setMenuModal);
  const startMatch = useGameStore((s) => s.startMatch);

  if (activeMenuModal !== 'map_select') return null;

  const diffs: MapDifficulty[] = ['easy', 'normal', 'hard'];
  const aiDiffs: AIDifficulty[] = ['easy', 'normal', 'hard'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 select-none">
      <div className="w-full max-w-4xl rounded-2xl border border-cyan-400/50 bg-[#081217] p-6 text-slate-100 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-cyan-400/25 pb-3">
          <div className="flex items-center gap-2">
            <Map className="h-5 w-5 text-cyan-300" />
            <h2 className="font-hud-display text-2xl font-bold tracking-wide text-cyan-300 uppercase">
              5 Kingdoms &amp; Expedition Difficulty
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

        {/* All 5 Selectable / Unlockable Worlds */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {WORLD_ORDER.map((id) => {
            const cfg = WORLD_MAPS[id].config;
            const unlocked = unlockedWorlds.includes(id);
            const completed = completedWorlds.includes(id);
            const bestScore = bestScoresByWorld[id];
            const active = settings.selectedMap === id;

            return (
              <button
                key={id}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  if (!unlocked) return;
                  soundEngine.playPuzzleClick(false);
                  updateSettings({ selectedMap: id });
                }}
                className={`flex flex-col rounded-xl border p-3 text-left transition ${
                  !unlocked
                    ? 'border-slate-800 bg-[#091014] opacity-65 cursor-not-allowed'
                    : active
                      ? 'border-cyan-300 bg-cyan-500/15 shadow-lg'
                      : 'border-cyan-500/20 bg-[#0e1b22] hover:border-cyan-400/55'
                }`}
              >
                <div
                  className="relative mb-2.5 h-20 w-full rounded-lg border border-white/10 p-2 flex items-end justify-between"
                  style={{
                    background: `linear-gradient(135deg, ${cfg.skyColor}, ${cfg.groundTint})`,
                  }}
                >
                  <span className="rounded bg-black/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    World {cfg.worldNumber}
                  </span>
                  {!unlocked ? (
                    <span className="rounded-full bg-black/75 p-1 text-slate-300">
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                  ) : completed ? (
                    <span className="rounded-full bg-cyan-950/90 p-1 text-cyan-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                  ) : null}
                </div>

                <div className="text-xs font-extrabold text-white">{cfg.title}</div>
                <div className="text-[10px] font-semibold text-amber-300/90">{cfg.subtitle}</div>
                <p className="mt-1.5 flex-1 text-[10px] leading-relaxed text-slate-300">
                  {unlocked ? cfg.biomeDescription : cfg.unlockRequirementLabel}
                </p>

                {unlocked && bestScore !== undefined && (
                  <div className="mt-2 flex items-center gap-1 text-[10px] font-bold text-amber-300">
                    <Trophy className="h-3 w-3" /> Best: {bestScore} pts
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Independent Map Hazard Difficulty & AI Rival Difficulty */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-cyan-500/20 bg-[#0e1b22] p-3.5">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <ShieldAlert className="h-4 w-4 text-amber-300" /> Map Hazard Difficulty
            </div>
            <div className="grid grid-cols-3 gap-2">
              {diffs.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => updateSettings({ mapDifficulty: d })}
                  className={`rounded-md border py-1.5 text-xs font-bold uppercase ${
                    settings.mapDifficulty === d
                      ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                      : 'border-slate-700 bg-[#12222b] text-slate-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Controls trap speed, hazard &amp; wildlife damage, extra traps, and weather cadence.
            </p>
          </div>

          <div className="rounded-xl border border-cyan-500/20 bg-[#0e1b22] p-3.5">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Bot className="h-4 w-4 text-rose-400" /> AI Rival Difficulty
            </div>
            <div className="grid grid-cols-3 gap-2">
              {aiDiffs.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => updateSettings({ aiDifficulty: d })}
                  className={`rounded-md border py-1.5 text-xs font-bold uppercase ${
                    settings.aiDifficulty === d
                      ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                      : 'border-slate-700 bg-[#12222b] text-slate-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Controls rival sprint speed, jumping agility, combat lethality, and pathing.
            </p>
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => setMenuModal('none')}
            className="flex-1 rounded-lg border border-cyan-400/40 bg-[#0e1b22] py-2.5 text-sm font-bold text-slate-200 uppercase hover:bg-[#142731]"
          >
            Save Selection
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              startMatch();
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 uppercase hover:bg-amber-300"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            Launch Expedition
          </button>
        </div>
      </div>
    </div>
  );
};
