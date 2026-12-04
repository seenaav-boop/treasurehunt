import React, { useEffect, useRef, useState } from 'react';
import { Compass } from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';

export const LoadingScreen: React.FC = () => {
  const worldLoaded = useGameStore((s) => s.worldLoaded);
  const loadProgress = useGameStore((s) => s.loadProgress);
  const loadStage = useGameStore((s) => s.loadStage);

  const [displayProgress, setDisplayProgress] = useState(loadProgress);
  const [dismissed, setDismissed] = useState(false);
  const progressRef = useRef(loadProgress);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const store = useGameStore.getState();
      const ceiling = store.worldLoaded ? 100 : Math.min(92, store.loadProgress + 10);
      let next = progressRef.current;

      if (store.worldLoaded) {
        next = Math.min(100, next + Math.max(95 * dt, (100 - next) * 9 * dt));
        if (100 - next < 0.35) next = 100;
      } else if (next < store.loadProgress) {
        next = Math.min(store.loadProgress, next + Math.max(48 * dt, (store.loadProgress - next) * 7 * dt));
      } else if (next < ceiling) {
        next = Math.min(ceiling, next + 12 * dt);
      }

      if (Math.abs(next - progressRef.current) > 0.05 || (next === 100 && progressRef.current !== 100)) {
        progressRef.current = next;
        setDisplayProgress(next);
      }

      if (progressRef.current < 100) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [worldLoaded, loadProgress]);

  useEffect(() => {
    if (displayProgress >= 100) {
      const t = window.setTimeout(() => setDismissed(true), 240);
      return () => clearTimeout(t);
    }
  }, [displayProgress]);

  if (dismissed) return null;

  const pctRounded = Math.min(100, Math.round(displayProgress));

  return (
    <div
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#060d12] px-6 text-slate-100 transition-opacity duration-300 select-none ${
        displayProgress >= 100 ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-md rounded-2xl border border-cyan-400/45 bg-[#081217] p-7 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-cyan-400/60 bg-cyan-500/15 text-cyan-300">
          <Compass className="h-6 w-6 animate-spin" style={{ animationDuration: '4s' }} />
        </div>
        <div className="font-hud-display text-xs font-bold tracking-[0.28em] text-amber-300 uppercase">
          Treasure Hunt · Wild Kingdoms
        </div>
        <h2 className="font-hud-display mt-1 text-2xl font-bold text-white uppercase">Preparing Expedition</h2>
        <p className="mt-2 text-xs font-medium text-cyan-300">{loadStage}</p>

        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-cyan-300 to-amber-300"
            style={{ width: `${pctRounded}%` }}
          />
        </div>
        <div className="mt-2 font-mono text-xs font-bold text-cyan-300 tabular-nums">
          {pctRounded}%
        </div>
      </div>
    </div>
  );
};
