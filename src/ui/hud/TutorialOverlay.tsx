import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  GraduationCap,
  Pause,
  Play,
  SkipForward,
  Compass,
  HeartHandshake,
  Home,
  Sparkles,
} from 'lucide-react';
import { runtimeState, useGameStore } from '@/src/game/store/useGameStore';
import { TUTORIAL_STAGES, evaluateStageSteps } from '@/src/game/tutorial/tutorialStages';
import { WORLD_ORDER } from '@/src/game/progression/saveSystem';
import { WORLD_MAPS, getMapBundle } from '@/src/game/worlds/worldConfigs';
import { soundEngine } from '@/src/audio/soundEngine';

export const TutorialOverlay: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const gameMode = useGameStore((s) => s.gameMode);
  const tutorialStage = useGameStore((s) => s.tutorialStage);
  const tutorialPaused = useGameStore((s) => s.tutorialPaused);
  const tutorialChecklist = useGameStore((s) => s.tutorialChecklist);
  const keyBindings = useGameStore((s) => s.settings.keyBindings);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const unlockedWorlds = useGameStore((s) => s.unlockedWorlds);
  const setTutorialStage = useGameStore((s) => s.setTutorialStage);
  const toggleTutorialPause = useGameStore((s) => s.toggleTutorialPause);
  const completeTutorialStep = useGameStore((s) => s.completeTutorialStep);
  const finishTutorial = useGameStore((s) => s.finishTutorial);
  const skipTutorial = useGameStore((s) => s.skipTutorial);
  const startPracticeArena = useGameStore((s) => s.startPracticeArena);
  const returnToMainMenu = useGameStore((s) => s.returnToMainMenu);
  const pushNotification = useGameStore((s) => s.pushNotification);

  const [stepDone, setStepDone] = useState<Record<string, boolean>>({});
  const advancedStageRef = useRef<number | null>(null);
  const prevStepDoneRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    advancedStageRef.current = null;
    prevStepDoneRef.current = {};
    setStepDone({});
  }, [tutorialStage, gameMode]);

  useEffect(() => {
    if (phase !== 'playing' || gameMode !== 'tutorial') return;
    const id = window.setInterval(() => {
      const s = useGameStore.getState();
      const evaluated = evaluateStageSteps(s.tutorialStage, {
        flags: runtimeState.tutorialProgressFlags,
        playerTreasuresCount: s.playerTreasures.length,
        playerScore: s.playerScore,
        hitsLanded: s.hitsLanded,
        activeMenuModal: s.activeMenuModal,
        discoveredSecretsCount: s.discoveredSecrets.length,
        solvedPuzzlesCount: s.solvedPuzzles.length,
        wildlifeKillsMatch: s.wildlifeKillsMatch,
        activePowerUpType: s.activePowerUp?.type ?? null,
        checklist: s.tutorialChecklist,
      });

      let newlyTicked = false;
      for (const [k, v] of Object.entries(evaluated)) {
        if (v && !prevStepDoneRef.current[k]) {
          newlyTicked = true;
        }
        if (v && !s.tutorialChecklist[k]) {
          completeTutorialStep(k);
        }
      }
      if (newlyTicked) {
        soundEngine.playPuzzleClick(true);
      }
      prevStepDoneRef.current = evaluated;
      setStepDone(evaluated);
    }, 100);
    return () => clearInterval(id);
  }, [phase, gameMode, tutorialStage, tutorialChecklist, completeTutorialStep]);

  const currentStage = TUTORIAL_STAGES.find((s) => s.id === tutorialStage) ?? TUTORIAL_STAGES[0];
  const allComplete =
    currentStage.steps.length > 0 && currentStage.steps.every((st) => Boolean(stepDone[st.id]));

  useEffect(() => {
    if (phase !== 'playing' || gameMode !== 'tutorial' || tutorialPaused || !allComplete) {
      return;
    }
    if (advancedStageRef.current === tutorialStage) return;
    advancedStageRef.current = tutorialStage;

    const delay = tutorialStage < 6 ? 1350 : 1500;
    const timer = window.setTimeout(() => {
      const latest = useGameStore.getState();
      if (latest.phase !== 'playing' || latest.gameMode !== 'tutorial' || latest.tutorialPaused) {
        advancedStageRef.current = null;
        return;
      }
      if (latest.tutorialStage < 6) {
        const nextStage = (latest.tutorialStage + 1) as typeof tutorialStage;
        pushNotification(`Stage ${latest.tutorialStage} complete — starting Stage ${nextStage}!`, 'info');
        setTutorialStage(nextStage);
      } else {
        finishTutorial();
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [
    phase,
    gameMode,
    tutorialStage,
    tutorialPaused,
    allComplete,
    setTutorialStage,
    finishTutorial,
    pushNotification,
  ]);

  if (phase !== 'playing') return null;

  if (gameMode === 'practice') {
    const bundle = getMapBundle(selectedMap);
    return (
      <div className="pointer-events-auto fixed top-[232px] left-5 z-20 w-72 rounded-xl border border-cyan-400/45 bg-[#081217]/90 p-3.5 text-stone-100 shadow-2xl select-none">
        <div className="flex items-center justify-between border-b border-cyan-500/25 pb-2">
          <div className="font-hud-display flex items-center gap-1.5 text-xs font-bold tracking-wider text-cyan-300 uppercase">
            <Compass className="h-4 w-4 text-cyan-400" />
            Practice Arena
          </div>
          <span className="text-[10px] font-bold text-amber-300">NO TIMER</span>
        </div>

        <p className="mt-2 text-[11px] leading-relaxed text-stone-300">
          Free-roam training in <strong className="text-white">{bundle.config.title}</strong>.
        </p>

        <div className="mt-2.5">
          <div className="mb-1 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
            Switch Training World
          </div>
          <div className="grid grid-cols-5 gap-1">
            {WORLD_ORDER.map((id) => {
              const cfg = WORLD_MAPS[id].config;
              const unlocked = unlockedWorlds.includes(id);
              const active = selectedMap === id;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!unlocked}
                  title={unlocked ? cfg.title : `${cfg.title} (Locked)`}
                  onClick={() => startPracticeArena(id)}
                  className={`rounded border py-1 text-[10px] font-extrabold transition ${
                    active
                      ? 'border-cyan-300 bg-cyan-400 text-stone-950'
                      : unlocked
                        ? 'border-stone-700 bg-[#0d1c23] text-stone-200 hover:border-cyan-400/60'
                        : 'border-stone-800 bg-[#081014] text-stone-600 cursor-not-allowed'
                  }`}
                >
                  W{cfg.worldNumber}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              useGameStore.setState({ health: 100, stamina: 100, oxygen: 100, playerDead: false });
              runtimeState.oxygen = 100;
              pushNotification('Health, Stamina & Oxygen restored!', 'info');
            }}
            className="flex items-center justify-center gap-1 rounded-md border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
          >
            <HeartHandshake className="h-3.5 w-3.5" /> Full Refill
          </button>
          <button
            type="button"
            onClick={() => {
              const sp = bundle.config.playerSpawn;
              runtimeState.playerPos = [...sp];
              runtimeState.playerVel = [0, 0, 0];
              runtimeState.playerNeedsTeleport = true;
              pushNotification('Returned to Camp Safe Zone', 'info');
            }}
            className="flex items-center justify-center gap-1 rounded-md border border-amber-400/45 bg-[#19160b] px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-[#242010]"
          >
            <Home className="h-3.5 w-3.5" /> To Camp
          </button>
        </div>

        <button
          type="button"
          onClick={returnToMainMenu}
          className="mt-2 w-full rounded-md border border-stone-700 bg-[#0c181e] py-1.5 text-[11px] font-bold text-stone-300 hover:border-cyan-400/50 hover:text-white"
        >
          Exit Practice Arena
        </button>
      </div>
    );
  }

  if (gameMode !== 'tutorial') return null;

  return (
    <div className="pointer-events-auto fixed top-[232px] left-5 z-20 w-80 rounded-xl border border-cyan-400/50 bg-[#081217]/94 p-3.5 text-stone-100 shadow-2xl select-none">
      <div className="flex items-center justify-between border-b border-cyan-500/25 pb-2">
        <div className="font-hud-display flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase">
          <GraduationCap className="h-4 w-4 text-cyan-300" />
          Tutorial · Stage {currentStage.id} / 6
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTutorialPause}
            title={tutorialPaused ? 'Resume Guidance' : 'Pause Guidance'}
            className="rounded border border-stone-700 bg-[#0d1b22] p-1 text-stone-200 hover:border-cyan-400"
          >
            {tutorialPaused ? <Play className="h-3.5 w-3.5 text-cyan-300" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={skipTutorial}
            title="Skip Tutorial"
            className="flex items-center gap-0.5 rounded border border-stone-700 bg-[#0d1b22] px-2 py-1 text-[10px] font-bold text-stone-300 hover:border-cyan-400 hover:text-cyan-200"
          >
            <SkipForward className="h-3 w-3" /> Skip
          </button>
        </div>
      </div>

      {/* Stage progress bar (auto-advances as tasks are sensed) */}
      <div className="mt-2 grid grid-cols-6 gap-1">
        {TUTORIAL_STAGES.map((st) => (
          <div
            key={st.id}
            className={`h-1.5 rounded-full transition ${
              st.id === tutorialStage
                ? 'bg-amber-400'
                : st.id < tutorialStage
                  ? 'bg-emerald-400'
                  : 'bg-stone-700'
            }`}
            title={`Stage ${st.id}: ${st.title}`}
          />
        ))}
      </div>

      {!tutorialPaused ? (
        <>
          <div className="mt-2 text-xs font-extrabold text-white">{currentStage.title}</div>
          <p className="mt-0.5 text-[11px] leading-snug text-stone-300">{currentStage.summary}</p>

          <div className="mt-2.5 space-y-1.5">
            {currentStage.steps.map((step) => {
              const done = Boolean(stepDone[step.id]);
              return (
                <div
                  key={step.id}
                  className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-[11px] transition-all duration-200 ${
                    done
                      ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.22)]'
                      : 'border-stone-800 bg-[#0c1920] text-stone-200'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all ${
                      done
                        ? 'border-emerald-300 bg-emerald-500 text-slate-950 shadow-[0_0_8px_rgba(16,185,129,0.75)]'
                        : 'border-amber-400/60 bg-[#091319] text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                  <span className={`flex-1 leading-snug ${done ? 'font-bold text-emerald-100' : 'font-medium text-stone-200'}`}>
                    {step.label(keyBindings)}
                  </span>
                  {done && (
                    <span className="shrink-0 font-hud-display text-[9px] font-black tracking-wider text-emerald-300 uppercase">
                      ✓
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="my-3 rounded-lg border border-stone-700 bg-[#0c1920] p-3 text-center text-xs text-stone-300">
          Tutorial guidance paused. Explore freely or press Resume above.
        </div>
      )}

      <div
        className={`mt-2.5 flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-[11px] font-bold tracking-wide transition ${
          allComplete
            ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200'
            : 'border-stone-800 bg-[#0c1920] text-amber-200/90'
        }`}
      >
        {allComplete ? (
          <Check className="h-3.5 w-3.5 shrink-0 stroke-[3] text-emerald-300" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
        )}
        <span>
          {allComplete
            ? tutorialStage < 6
              ? `Stage ${tutorialStage} Verified! Next stage opening...`
              : 'All Stages Verified! Granting +50 Coins...'
            : 'Perform the actions above — tick marks appear automatically'}
        </span>
      </div>
    </div>
  );
};
