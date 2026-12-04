import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGameStore } from '@/src/game/store/useGameStore';
import { soundEngine } from '@/src/audio/soundEngine';
import { getMapBundle } from '@/src/game/worlds/worldConfigs';

/**
 * Manages character_intro -> intro -> 3-2-1 countdown -> active play timer -> win/defeat/draw SFX & audio sync.
 */
export const MatchController: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const outcome = useGameStore((s) => s.outcome);
  const settings = useGameStore((s) => s.settings);

  const charIntroTimerRef = useRef(0);
  const introTimerRef = useRef(0);
  const countdownTimerRef = useRef(0);
  const lastOutcomeRef = useRef<string | null>(null);

  useEffect(() => {
    soundEngine.syncVolumes();
  }, [settings.masterVolume, settings.sfxVolume, settings.musicVolume, settings.envVolume, settings.muted]);

  useEffect(() => {
    if (phase === 'character_intro') {
      charIntroTimerRef.current = 3.0;
    } else if (phase === 'intro') {
      introTimerRef.current = 1.65;
    } else if (phase === 'countdown') {
      countdownTimerRef.current = 3.0;
      useGameStore.getState().setCountdownValue(3);
      soundEngine.playCountdown(false);
    }
  }, [phase]);

  useEffect(() => {
    if (phase === 'ended' && outcome && outcome !== lastOutcomeRef.current) {
      lastOutcomeRef.current = outcome;
      soundEngine.playMatchEnd(outcome);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } else if (phase !== 'ended') {
      lastOutcomeRef.current = null;
    }
  }, [phase, outcome]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const store = useGameStore.getState();

    if (store.phase === 'character_intro') {
      charIntroTimerRef.current -= dt;
      if (charIntroTimerRef.current <= 0) {
        store.skipCharacterIntro();
      }
    } else if (store.phase === 'intro') {
      introTimerRef.current -= dt;
      if (introTimerRef.current <= 0) {
        store.beginCountdown();
      }
    } else if (store.phase === 'countdown') {
      const prevCeil = Math.ceil(countdownTimerRef.current);
      countdownTimerRef.current -= dt;
      const nextCeil = Math.ceil(countdownTimerRef.current);

      if (nextCeil !== prevCeil && nextCeil > 0) {
        store.setCountdownValue(nextCeil);
        soundEngine.playCountdown(false);
      }

      if (countdownTimerRef.current <= 0) {
        store.setCountdownValue(0);
        soundEngine.playCountdown(true);
        store.startPlaying();
        const bundle = getMapBundle(store.settings.selectedMap);
        store.pushNotification(
          `${bundle.config.title}: First to ${bundle.config.winningScoreTarget} pts wins! Solve puzzles & seek secrets.`,
          'info'
        );
      }
    } else if (store.phase === 'playing') {
      store.tickPowerUps(dt);
      store.tickCombatAndRespawns(dt);
      store.tickMatchTimer(dt);
    }
  });

  return null;
};
