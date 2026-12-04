import React from 'react';
import { X, Trophy, CheckCircle2, Lock, History } from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import { ACHIEVEMENTS } from '@/src/game/progression/achievements';
import { WORLD_MAPS } from '@/src/game/worlds/worldConfigs';

export const AchievementsModal: React.FC = () => {
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const careerStats = useGameStore((s) => s.careerStats);
  const unlockedWorlds = useGameStore((s) => s.unlockedWorlds);
  const matchRecords = useGameStore((s) => s.matchRecords);
  const setMenuModal = useGameStore((s) => s.setMenuModal);

  if (activeMenuModal !== 'achievements') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 select-none">
      <div className="w-full max-w-2xl rounded-2xl border border-cyan-400/50 bg-[#081217] p-6 text-slate-100 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-cyan-400/25 pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-300" />
            <h2 className="font-hud-display text-2xl font-bold tracking-wide text-cyan-300 uppercase">
              Expedition Records &amp; Achievements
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

        {/* Career Summary */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs sm:grid-cols-6">
          <div className="rounded-lg border border-cyan-500/20 bg-[#0e1b22] p-2">
            <div className="text-slate-400">Wins</div>
            <div className="mt-0.5 text-base font-black text-white tabular-nums">
              {careerStats.matchesWon}/{careerStats.matchesPlayed}
            </div>
          </div>
          <div className="rounded-lg border border-cyan-500/20 bg-[#0e1b22] p-2">
            <div className="text-slate-400">Best Score</div>
            <div className="mt-0.5 text-base font-black text-amber-300 tabular-nums">
              {careerStats.personalBestScore}
            </div>
          </div>
          <div className="rounded-lg border border-cyan-500/20 bg-[#0e1b22] p-2">
            <div className="text-slate-400">Worlds</div>
            <div className="mt-0.5 text-base font-black text-cyan-300 tabular-nums">
              {unlockedWorlds.length}/5
            </div>
          </div>
          <div className="rounded-lg border border-cyan-500/20 bg-[#0e1b22] p-2">
            <div className="text-slate-400">Puzzles</div>
            <div className="mt-0.5 text-base font-black text-cyan-300 tabular-nums">
              {careerStats.puzzlesSolved}
            </div>
          </div>
          <div className="rounded-lg border border-cyan-500/20 bg-[#0e1b22] p-2">
            <div className="text-slate-400">Secrets</div>
            <div className="mt-0.5 text-base font-black text-sky-300 tabular-nums">
              {careerStats.secretsDiscovered}
            </div>
          </div>
          <div className="rounded-lg border border-cyan-500/20 bg-[#0e1b22] p-2">
            <div className="text-slate-400">Wildlife</div>
            <div className="mt-0.5 text-base font-black text-orange-300 tabular-nums">
              {careerStats.wildlifeDefeated}
            </div>
          </div>
        </div>

        {/* Achievements List */}
        <div className="mt-4 space-y-2 max-h-56 overflow-y-auto pr-1">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = careerStats.unlockedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`flex items-center justify-between rounded-lg border px-3.5 py-2 ${
                  unlocked
                    ? 'border-amber-400/60 bg-amber-500/12'
                    : 'border-slate-800 bg-[#0b161d] opacity-75'
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-white">{ach.title}</div>
                  <div className="text-xs text-slate-300">{ach.description}</div>
                </div>
                {unlocked ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-amber-400" />
                ) : (
                  <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                )}
              </div>
            );
          })}
        </div>

        {/* Recent Match Records */}
        <div className="mt-4 rounded-xl border border-cyan-500/20 bg-[#0b161d] p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-cyan-300 uppercase">
            <History className="h-3.5 w-3.5" /> Recent Expeditions
          </div>
          {matchRecords.length === 0 ? (
            <div className="text-xs text-slate-400">Complete an expedition match to log history here.</div>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1 text-xs">
              {matchRecords.slice(0, 8).map((rec) => {
                const wTitle = WORLD_MAPS[rec.mapId]?.config.title ?? rec.mapId;
                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between rounded border border-slate-800/80 bg-[#081116] px-3 py-1.5"
                  >
                    <span className="font-semibold text-slate-200">{wTitle}</span>
                    <span
                      className={`font-extrabold uppercase ${
                        rec.outcome === 'victory'
                          ? 'text-cyan-300'
                          : rec.outcome === 'defeat'
                            ? 'text-rose-400'
                            : 'text-sky-300'
                      }`}
                    >
                      {rec.outcome}
                    </span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      {rec.playerScore} - {rec.aiScore}
                    </span>
                    <span className="font-mono text-amber-300 tabular-nums">+{rec.coinsEarned}c</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuModal('none')}
          className="mt-5 w-full rounded-lg bg-cyan-400 py-2.5 text-sm font-extrabold text-slate-950 uppercase hover:bg-cyan-300"
        >
          Close
        </button>
      </div>
    </div>
  );
};
