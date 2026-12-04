import React from 'react';
import { X } from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import { formatKeyCode } from '@/src/game/input/useInput';

export const ControlsModal: React.FC = () => {
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const kb = useGameStore((s) => s.settings.keyBindings);
  const setMenuModal = useGameStore((s) => s.setMenuModal);

  if (activeMenuModal !== 'controls') return null;

  const binds = [
    [
      `${formatKeyCode(kb.forward)} / ${formatKeyCode(kb.left)} / ${formatKeyCode(kb.backward)} / ${formatKeyCode(kb.right)}`,
      'Move / Swim / Climb Vine Walls',
    ],
    [formatKeyCode(kb.sprint), 'Sprint (consumes stamina)'],
    [formatKeyCode(kb.jump), 'Jump / Swim Up / Launch Rope Swing or Zip-Line'],
    [`${formatKeyCode(kb.crouch)} or Ctrl`, 'Crouch Stealth (reduced wildlife aggro) & Slide on Slopes'],
    [formatKeyCode(kb.dive), 'Dive Underwater in Deep Rivers (watch Oxygen!)'],
    [`${formatKeyCode(kb.attack)} / Click`, 'Attack with Equipped Weapon (Rival, Wildlife, Guardian)'],
    ['R / Right-Click', 'Dodge Dash Roll (brief invulnerability, costs stamina)'],
    ['V', 'Focus Pulse Scan (reveals nearby relics for 5.5s)'],
    ['1-9 / Tab', 'Quick-Swap Owned Weapons Anywhere'],
    [formatKeyCode(kb.interact), 'Collect Relics / Puzzles / Zip-Lines'],
    [formatKeyCode(kb.shop), 'Open Weapon Shop (inside Camp Safe Zone)'],
    ['Mouse / Drag', 'Orbit Camera (Scroll Wheel to Zoom)'],
    ['Esc', 'Pause / Exit Overlay'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 select-none">
      <div className="w-full max-w-lg rounded-xl border border-cyan-400/50 bg-[#081217] p-6 text-slate-100 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-cyan-400/25 pb-3">
          <h2 className="font-hud-display text-2xl font-bold tracking-wide text-cyan-300 uppercase">
            Controls &amp; Field Guide
          </h2>
          <button
            type="button"
            onClick={() => setMenuModal('none')}
            className="rounded p-1 text-slate-300 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2">
          {binds.map(([key, action]) => (
            <div
              key={action}
              className="flex items-center justify-between gap-3 rounded border border-cyan-500/20 bg-[#0e1b22] px-3 py-2 text-xs"
            >
              <span className="font-mono font-bold text-amber-300 shrink-0">{key}</span>
              <span className="text-slate-200 text-right">{action}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-lg border border-cyan-400/30 bg-[#0b1820] p-3 text-xs leading-relaxed text-slate-300 space-y-1.5">
          <div className="font-hud-display text-sm font-bold tracking-wider text-cyan-300 uppercase">
            5 Wild Kingdoms, Wildlife &amp; Ancient Ruins
          </div>
          <p>
            Win competitive expeditions to unlock all 5 worlds (Jungle, Desert Oasis, Frozen Peaks, Volcanic Ridge, Ancient Citadel). Watch for dangerous wildlife, ride cliff zip-lines, dive for sunken treasure, and uncover hidden shrines behind waterfalls and low ruin arches!
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMenuModal('none')}
          className="mt-5 w-full rounded-lg bg-cyan-400 py-2.5 text-sm font-extrabold text-slate-950 uppercase hover:bg-cyan-300"
        >
          Back
        </button>
      </div>
    </div>
  );
};
