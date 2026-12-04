import React, { useEffect, useState } from 'react';
import { X, Sparkles, LockOpen, RotateCw } from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';
import { soundEngine } from '@/src/audio/soundEngine';

const SYMBOLS = ['☀ Sun', '🌊 Wave', '👑 Crown', '🌙 Moon'];

export const PuzzleModal: React.FC = () => {
  const activePuzzleId = useGameStore((s) => s.activePuzzleId);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const puzzleCodes = useGameStore((s) => s.puzzleCodes);
  const closePuzzle = useGameStore((s) => s.closePuzzle);
  const solvePuzzle = useGameStore((s) => s.solvePuzzle);

  const puzzle = getMapBundle(selectedMap).puzzles.find((p) => p.id === activePuzzleId) ?? null;

  const [dials, setDials] = useState<number[]>([0, 0, 0]);
  const [seqEntered, setSeqEntered] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<string>('');

  useEffect(() => {
    setDials([0, 0, 0]);
    setSeqEntered([]);
    setFeedback('');
  }, [activePuzzleId]);

  if (!puzzle) return null;

  const targetCode = puzzleCodes[puzzle.id] ?? puzzle.targetCode;
  const dynamicHint =
    puzzle.kind === 'glyph_dial'
      ? `Align the rings to ${SYMBOLS[targetCode[0]]} (#${targetCode[0]}) · ${SYMBOLS[targetCode[1]]} (#${targetCode[1]}) · ${SYMBOLS[targetCode[2]]} (#${targetCode[2]})`
      : `Activate runes in exact order ${targetCode[0]} → ${targetCode[1]} → ${targetCode[2]}`;

  const handleDialRotate = (idx: number) => {
    soundEngine.playPuzzleClick(false);
    setDials((prev) => {
      const next = [...prev];
      next[idx] = (next[idx] + 1) % 4;
      return next;
    });
    setFeedback('');
  };

  const handleDialSubmit = () => {
    const matches = targetCode.every((val, i) => dials[i] === val);
    if (matches) {
      soundEngine.playPuzzleClick(true);
      solvePuzzle(puzzle.id);
    } else {
      soundEngine.playDangerWarning();
      setFeedback('The stone glyphs grind and lock — check the inscription clue!');
    }
  };

  const handleSeqPress = (num: number) => {
    const next = [...seqEntered, num];
    soundEngine.playPuzzleClick(false);
    const stepIdx = next.length - 1;
    if (targetCode[stepIdx] !== num) {
      soundEngine.playDangerWarning();
      setSeqEntered([]);
      setFeedback('Wrong lunar rune sequence! Stones reset.');
      return;
    }
    setSeqEntered(next);
    setFeedback('');
    if (next.length === targetCode.length) {
      soundEngine.playPuzzleClick(true);
      solvePuzzle(puzzle.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 select-none">
      <div className="w-full max-w-md rounded-2xl border border-cyan-400/55 bg-[#081217] p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-cyan-400/25 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-300" />
            <h2 className="font-hud-display text-xl font-bold tracking-wide text-cyan-300 uppercase">
              {puzzle.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={closePuzzle}
            className="rounded p-1 text-slate-300 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 rounded-lg border border-cyan-400/30 bg-[#0b1820] p-3 text-xs leading-relaxed text-cyan-100">
          <strong>Stone Inscription:</strong> {dynamicHint}
        </p>

        {puzzle.kind === 'glyph_dial' ? (
          <div className="mt-5">
            <div className="grid grid-cols-3 gap-3">
              {dials.map((val, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleDialRotate(idx)}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-[#0e1b22] p-3 hover:border-amber-300"
                >
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Ring {idx + 1}</span>
                  <span className="text-sm font-extrabold text-amber-200">{SYMBOLS[val]}</span>
                  <span className="text-[11px] font-mono text-cyan-300">#{val}</span>
                  <RotateCw className="h-3.5 w-3.5 text-amber-300" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleDialSubmit}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 uppercase hover:bg-amber-300"
            >
              <LockOpen className="h-4 w-4" />
              Align Ancient Seal
            </button>
          </div>
        ) : (
          <div className="mt-5">
            <div className="mb-2 text-center text-xs text-slate-400">
              Activated Runes: {seqEntered.length}/{targetCode.length} (Clue: {targetCode.join(' → ')})
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3].map((num) => {
                const active = seqEntered.includes(num);
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={active}
                    onClick={() => handleSeqPress(num)}
                    className={`rounded-xl border py-5 text-lg font-black transition ${
                      active
                        ? 'border-cyan-300 bg-cyan-500/25 text-cyan-200'
                        : 'border-cyan-500/35 bg-[#0e1b22] text-amber-300 hover:border-amber-300'
                    }`}
                  >
                    Rune {num}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {feedback && (
          <div className="mt-3 rounded border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-center text-xs font-semibold text-rose-200">
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
};
