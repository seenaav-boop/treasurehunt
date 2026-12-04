import React from 'react';
import { Play, RotateCcw, Settings, Home, ScrollText } from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';

export const PauseMenu: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const gameMode = useGameStore((s) => s.gameMode);
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const resumeGame = useGameStore((s) => s.resumeGame);
  const restartMatch = useGameStore((s) => s.restartMatch);
  const setMenuModal = useGameStore((s) => s.setMenuModal);
  const returnToMainMenu = useGameStore((s) => s.returnToMainMenu);

  if (phase !== 'paused' || activeMenuModal !== 'none') return null;

  const badge =
    gameMode === 'tutorial'
      ? 'Tutorial Paused'
      : gameMode === 'practice'
        ? 'Practice Arena Paused'
        : 'Match Paused';
  const restartLabel =
    gameMode === 'tutorial'
      ? 'Restart Tutorial'
      : gameMode === 'practice'
        ? 'Reset Arena'
        : 'Restart Match';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 select-none">
      <div className="w-full max-w-sm rounded-xl border border-cyan-400/50 bg-[#081217] p-6 text-slate-100 shadow-2xl animate-modal-enter">
        <div className="text-center">
          <div className="font-hud-display text-xs font-bold tracking-[0.25em] text-cyan-300 uppercase">
            {badge}
          </div>
          <h2 className="font-hud-display mt-1 text-2xl font-bold text-white uppercase">Expedition Halted</h2>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={resumeGame}
            className="flex items-center justify-center gap-2 rounded-lg border border-cyan-300/60 bg-cyan-400 px-5 py-3 text-sm font-extrabold text-slate-950 uppercase transition hover:bg-cyan-300"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            RESUME
          </button>

          <button
            type="button"
            onClick={restartMatch}
            className="flex items-center justify-center gap-2 rounded-lg border border-cyan-500/35 bg-[#0e1c24] px-5 py-2.5 text-sm font-bold text-slate-100 uppercase transition hover:bg-[#132630]"
          >
            <RotateCcw className="h-4 w-4 text-cyan-300" />
            {restartLabel.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={() => setMenuModal('mission')}
            className="flex items-center justify-center gap-2 rounded-lg border border-cyan-500/35 bg-[#0e1c24] px-5 py-2.5 text-sm font-bold text-slate-100 uppercase transition hover:bg-[#132630]"
          >
            <ScrollText className="h-4 w-4 text-cyan-300" />
            HOW TO PLAY
          </button>

          <button
            type="button"
            onClick={() => setMenuModal('settings')}
            className="flex items-center justify-center gap-2 rounded-lg border border-cyan-500/35 bg-[#0e1c24] px-5 py-2.5 text-sm font-bold text-slate-100 uppercase transition hover:bg-[#132630]"
          >
            <Settings className="h-4 w-4 text-cyan-300" />
            SETTINGS
          </button>

          <button
            type="button"
            onClick={returnToMainMenu}
            className="flex items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-[#211015] px-5 py-2.5 text-sm font-bold text-rose-200 uppercase transition hover:bg-[#30161e]"
          >
            <Home className="h-4 w-4" />
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};

