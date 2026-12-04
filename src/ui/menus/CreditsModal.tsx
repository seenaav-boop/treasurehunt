import React from 'react';
import { X } from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';

export const CreditsModal: React.FC = () => {
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const setMenuModal = useGameStore((s) => s.setMenuModal);

  if (activeMenuModal !== 'credits') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 select-none">
      <div className="w-full max-w-md rounded-xl border border-cyan-400/50 bg-[#081217] p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-cyan-400/25 pb-3">
          <h2 className="font-hud-display text-2xl font-bold tracking-wide text-cyan-300 uppercase">
            Credits &amp; Provenance
          </h2>
          <button
            type="button"
            onClick={() => setMenuModal('none')}
            className="rounded p-1 text-slate-300 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm text-slate-300">
          <p>
            <strong className="text-white">Treasure Hunt: Wild Kingdoms</strong> is built with React 19, TypeScript, Three.js, React Three Fiber, Drei, Rapier 3D Physics, and React Three Postprocessing.
          </p>
          <p>
            <strong className="text-amber-300">100% Procedural Assets:</strong> Sculpted anatomical human explorer/rival rigs with 5-fingered hands &amp; facial expressions, 20 animation clips, 6 3D melee/ranged weapons, an animated Sentinel Guardian boss, dynamic day/night cycle, 5 selectable 240m world maps, rarity treasure chests, interactive puzzles, secret vaults, dynamic weather, wildlife, PBR textures, and surface-aware Web Audio soundscapes are generated procedurally in-code with zero external asset dependencies (documented in CREDITS.md).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMenuModal('none')}
          className="mt-6 w-full rounded-lg bg-cyan-400 py-2.5 text-sm font-extrabold text-slate-950 uppercase hover:bg-cyan-300"
        >
          Close
        </button>
      </div>
    </div>
  );
};
