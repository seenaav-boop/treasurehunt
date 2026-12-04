import React, { useEffect, useState } from 'react';
import { Compass, Sparkles } from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import { soundEngine } from '@/src/audio/soundEngine';

export const TitleSplash: React.FC = () => {
  const worldLoaded = useGameStore((s) => s.worldLoaded);
  const phase = useGameStore((s) => s.phase);

  const [appeared, setAppeared] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!worldLoaded) return;
    const timer = window.setTimeout(() => {
      setAppeared(true);
    }, 280);
    return () => clearTimeout(timer);
  }, [worldLoaded]);

  const handleStart = () => {
    if (!appeared || fadingOut || dismissed) return;
    soundEngine.unlock();
    soundEngine.playUiClick('confirm', true);
    setFadingOut(true);
    window.setTimeout(() => {
      setDismissed(true);
    }, 950);
  };

  useEffect(() => {
    if (!appeared || fadingOut || dismissed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') return;
      handleStart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [appeared, fadingOut, dismissed]);

  if (dismissed || phase !== 'menu') return null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleStart}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleStart();
      }}
      className={`fixed inset-0 z-[65] flex flex-col items-center justify-center bg-black/92 p-4 sm:p-8 select-none cursor-pointer transition-opacity duration-700 ${
        fadingOut ? 'opacity-0 pointer-events-none' : appeared ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      title="Click anywhere or press any key to enter expedition"
    >
      {/* Ambient background glow & radial gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(217,119,6,0.22)_0%,rgba(6,14,20,0.95)_70%,#040a0e_100%)] pointer-events-none" />

      {/* Main artwork card container with cinematic scale-in and realistic zoom-in transition on click */}
      <div
        className={`relative z-10 flex flex-col items-center max-w-xl w-full text-center transition-all ease-out ${
          fadingOut
            ? 'scale-[2.4] opacity-0 duration-900 filter blur-sm'
            : appeared
              ? 'scale-100 opacity-100 duration-1000 translate-y-0'
              : 'scale-90 opacity-0 duration-1000 translate-y-6'
        }`}
      >
        {/* Poster Frame */}
        <div className="relative group overflow-hidden rounded-3xl border-2 border-amber-400/60 bg-[#09151c] p-2.5 shadow-[0_0_80px_rgba(251,191,36,0.38)] transition-transform duration-700 hover:scale-[1.015]">
          <img
            src="/assets/aistudio/image_782be0e4.png"
            alt="Treasure Hunt: Wild Kingdoms Master Artwork"
            className="w-full max-h-[72vh] object-contain rounded-2xl"
          />
          <div className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-amber-300/40 pointer-events-none" />
        </div>

        {/* Click anywhere to start prompt */}
        <div className="mt-6 flex flex-col items-center gap-2.5">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-cyan-400/60 bg-[#081822]/92 px-7 py-3 shadow-[0_0_28px_rgba(34,211,238,0.4)] animate-pulse">
            <Compass className="h-4 w-4 text-cyan-300 animate-spin" style={{ animationDuration: '6s' }} />
            <span className="font-hud-display text-sm sm:text-base font-extrabold tracking-[0.25em] text-cyan-200 uppercase">
              CLICK ANYWHERE TO START
            </span>
            <Sparkles className="h-4 w-4 text-amber-300" />
          </div>
          <span className="text-[11px] font-medium tracking-wider text-slate-400 uppercase">
            Press Any Key or Click Anywhere to Zoom Into Expedition
          </span>
        </div>
      </div>
    </div>
  );
};
