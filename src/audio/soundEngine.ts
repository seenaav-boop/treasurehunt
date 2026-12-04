import { useGameStore, runtimeState } from '@/src/game/store/useGameStore';
import { getRiverCenterX } from '@/src/world/terrain/terrainMath';
import { TreasureRarity, WeaponId, WildlifeSpecies } from '@/src/types/game';

/**
 * Procedural Web Audio API sound engine & spatialized environment soundscape.
 * Includes surface-aware footsteps (grass/stone/wood/water), breathing, cloth rustle,
 * puzzle mechanisms, chest opening, rarity chimes, rain, earthquakes, and wildlife.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private envGain: GainNode | null = null;

  private ambientStarted = false;
  private waterGain: GainNode | null = null;
  private waterfallGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private birdTimer: number | null = null;
  private musicTimer: number | null = null;
  private musicMixGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private nextStepTime = 0;
  private musicStep = 0;
  private lastMusicMode: 'menu' | 'gameplay' | 'battle' | 'paused' = 'menu';
  private lastSpecificSfxAt = 0;
  private droneOscs: OscillatorNode[] = [];
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 3600;
      this.musicFilter.Q.value = 0.6;

      this.musicMixGain = this.ctx.createGain();
      this.musicMixGain.gain.value = 2.35;

      // Subtle atmospheric delay/echo tail for lush soundtrack depth
      const musicDelay = this.ctx.createDelay(1.0);
      musicDelay.delayTime.value = 0.34;
      const musicDelayFeedback = this.ctx.createGain();
      musicDelayFeedback.gain.value = 0.28;
      const musicDelayTone = this.ctx.createBiquadFilter();
      musicDelayTone.type = 'lowpass';
      musicDelayTone.frequency.value = 1850;
      const musicDelayWet = this.ctx.createGain();
      musicDelayWet.gain.value = 0.32;

      this.musicMixGain.connect(musicDelay);
      musicDelay.connect(musicDelayTone);
      musicDelayTone.connect(musicDelayFeedback);
      musicDelayFeedback.connect(musicDelay);
      musicDelayTone.connect(musicDelayWet);
      musicDelayWet.connect(this.musicFilter);

      this.sfxGain.connect(this.masterGain);
      this.musicMixGain.connect(this.musicFilter);
      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.masterGain);
      this.envGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.syncVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (this.ctx && this.ambientStarted) {
            this.nextStepTime = this.ctx.currentTime + 0.02;
          }
        })
        .catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && !this.ambientStarted) {
      this.startAmbientSoundscape();
    }
    this.syncVolumes();
  }

  public syncVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain || !this.envGain) return;
    const { settings } = useGameStore.getState();
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(settings.muted ? 0 : settings.masterVolume, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.04);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume, now, 0.04);
    this.envGain.gain.setTargetAtTime(settings.envVolume, now, 0.04);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const sampleRate = ctx.sampleRate;
    const len = Math.floor(sampleRate * 3);
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.06 * white) / 1.06;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private startAmbientSoundscape(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain || !this.envGain || this.ambientStarted) return;
    this.ambientStarted = true;

    const noiseBuffer = this.getNoiseBuffer(ctx);

    // Canopy / biome wind
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 380;
    windFilter.Q.value = 1.4;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.08;
    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.envGain);
    windSrc.start();

    // Flowing river
    const riverSrc = ctx.createBufferSource();
    riverSrc.buffer = noiseBuffer;
    riverSrc.loop = true;
    const riverFilter = ctx.createBiquadFilter();
    riverFilter.type = 'lowpass';
    riverFilter.frequency.value = 900;
    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0.02;
    riverSrc.connect(riverFilter);
    riverFilter.connect(this.waterGain);
    this.waterGain.connect(this.envGain);
    riverSrc.start();

    // Waterfall rumble
    const wfSrc = ctx.createBufferSource();
    wfSrc.buffer = noiseBuffer;
    wfSrc.loop = true;
    const wfFilter = ctx.createBiquadFilter();
    wfFilter.type = 'lowpass';
    wfFilter.frequency.value = 320;
    this.waterfallGain = ctx.createGain();
    this.waterfallGain.gain.value = 0.01;
    wfSrc.connect(wfFilter);
    wfFilter.connect(this.waterfallGain);
    this.waterfallGain.connect(this.envGain);
    wfSrc.start();

    // Storm / rain ambience
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1800;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.envGain);
    rainSrc.start();

    // Start Adaptive Procedural Adventure Soundtrack
    this.startMusicSequencer();

    const scheduleWildlife = () => {
      this.birdTimer = window.setTimeout(() => {
        const { phase, settings } = useGameStore.getState();
        if (
          (phase === 'playing' || phase === 'menu' || phase === 'intro' || phase === 'character_intro') &&
          !settings.muted &&
          !runtimeState.isUnderground
        ) {
          if (Math.random() < 0.68) this.playBirdChirp();
          else this.playInsectTrill();
        }
        scheduleWildlife();
      }, 2100 + Math.random() * 3200);
    };
    scheduleWildlife();
  }

  private startMusicSequencer(): void {
    const ctx = this.ctx;
    if (!ctx || this.musicTimer !== null) return;
    this.nextStepTime = ctx.currentTime + 0.06;
    this.musicStep = 0;

    const tick = () => {
      const c = this.ctx;
      if (!c || !this.musicMixGain || c.state !== 'running') return;
      if (c.currentTime - this.nextStepTime > 0.5) {
        this.nextStepTime = c.currentTime + 0.04;
      }
      const horizon = c.currentTime + 0.22;
      while (this.nextStepTime < horizon) {
        const stepDuration = this.scheduleMusicStep(this.musicStep, this.nextStepTime);
        this.nextStepTime += stepDuration;
        this.musicStep = (this.musicStep + 1) % 64;
      }
    };

    if (ctx.state === 'running') {
      tick();
    }
    this.musicTimer = window.setInterval(tick, 65);
  }

  private scheduleMusicStep(step: number, time: number): number {
    const ctx = this.ctx;
    if (!ctx || !this.musicMixGain) return 0.25;

    const state = useGameStore.getState();
    const {
      phase,
      settings,
      activeEvent,
      playerScore,
      aiScore,
      aiDead,
      playerDead,
      timeRemaining,
      guardianDefeated,
    } = state;

    if (settings.muted || settings.musicVolume <= 0.005 || settings.masterVolume <= 0.005) {
      return 0.25;
    }

    const inMenu = phase === 'menu' || phase === 'character_intro' || phase === 'intro';
    const pausedOrEnded = phase === 'paused' || phase === 'ended';

    const distToGuardian = Math.hypot(
      runtimeState.playerPos[0] - runtimeState.guardianPos[0],
      runtimeState.playerPos[2] - runtimeState.guardianPos[2]
    );
    const distToAi = Math.hypot(
      runtimeState.playerPos[0] - runtimeState.aiPos[0],
      runtimeState.playerPos[2] - runtimeState.aiPos[2]
    );
    const recentCombat = performance.now() - runtimeState.lastCombatAt < 8500;
    const isBattle =
      phase === 'playing' &&
      !playerDead &&
      ((!guardianDefeated && distToGuardian < 26) ||
        (!aiDead && distToAi < 15 && state.gameMode === 'match') ||
        recentCombat ||
        timeRemaining < 35 ||
        playerScore >= 11 ||
        aiScore >= 11);

    const mode: 'menu' | 'gameplay' | 'battle' | 'paused' = pausedOrEnded
      ? 'paused'
      : inMenu
        ? 'menu'
        : isBattle
          ? 'battle'
          : 'gameplay';

    if (mode !== this.lastMusicMode) {
      this.lastMusicMode = mode;
      this.musicStep = 0;
      step = 0;
    }

    // Dynamic filter shaping per musical mode
    if (this.musicFilter) {
      const cutoff =
        mode === 'paused'
          ? 900
          : runtimeState.isUnderground
            ? 1550
            : mode === 'menu'
              ? 2450
              : mode === 'battle'
                ? 4200
                : 3500;
      this.musicFilter.frequency.setTargetAtTime(cutoff, time, 0.22);
    }

    if (mode === 'paused') {
      if (step % 16 === 0) {
        this.playMusicPad([146.83, 220.0, 261.63], time, 2.2, 0.055);
      }
      return 0.25;
    }

    const barIdx = Math.floor(step / 16) % 4;
    const stepInBar = step % 16;

    // =========================================================================
    // 1. MAIN MENU MUSIC:
    //    Mysterious jungle atmosphere, tribal drums, birds & suspenseful orchestra
    // =========================================================================
    if (mode === 'menu') {
      const stepDur = 0.145; // 16th-note tribal pulse (~103 BPM)
      const menuChords = [
        [146.83, 207.65, 220.0, 329.63], // Dm(add b5/9) mysterious jungle tension
        [130.81, 196.0, 233.08, 293.66], // Cm9 suspense
        [116.54, 174.61, 220.0, 293.66], // Bbmaj7#11 orchestral swell
        [110.0, 164.81, 220.0, 277.18], // A7sus->A dramatic cadence
      ];
      const menuBass = [73.42, 65.41, 58.27, 55.0];
      const menuFlute: (number | null)[] = [
        null, null, 587.33, null, 659.25, null, 698.46, 659.25,
        null, null, 554.37, null, 587.33, null, null, null,
      ];
      const menuMarimba: (number | null)[] = [
        293.66, null, 349.23, 440.0, null, 349.23, 523.25, null,
        293.66, 440.0, null, 587.33, null, 440.0, 349.23, null,
      ];

      // Lush suspenseful orchestral string pad swell
      if (stepInBar === 0) {
        this.playOrchestralPad(menuChords[barIdx], time, stepDur * 15.8, 0.11);
        this.playTribalDrum('bass', time, 0.19);
      }

      // Deep tribal djembe / conga syncopated groove
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        this.playTribalDrum('bass', time, stepInBar === 0 ? 0.18 : 0.13);
      }
      if (stepInBar === 3 || stepInBar === 8 || stepInBar === 14) {
        this.playTribalDrum('tone', time, 0.11);
      }
      if (stepInBar === 4 || stepInBar === 12 || stepInBar === 15) {
        this.playTribalDrum('slap', time, 0.085);
      }
      if (stepInBar % 2 === 1) {
        this.playMusicDrum('hat', time, 0.028);
      }

      // Deep orchestral double-bass pulse
      if (stepInBar === 0 || stepInBar === 10) {
        this.playMusicNote(menuBass[barIdx], time, stepDur * 5.2, 'triangle', 0.13);
      }

      // Mysterious marimba ostinato
      const mNote = menuMarimba[(stepInBar + barIdx * 2) % 16];
      if (mNote !== null) {
        this.playMusicNote(mNote, time, 0.24, 'triangle', 0.075);
      }

      // Expressive jungle flute / orchestral call on bars 1 & 3
      if (barIdx % 2 === 0) {
        const fNote = menuFlute[stepInBar];
        if (fNote !== null) {
          this.playMusicNote(fNote, time, 0.42, 'sine', 0.085);
        }
      }

      // Tropical jungle bird call woven softly into atmospheric transitions
      if (stepInBar === 13 && barIdx % 2 === 1) {
        this.playMenuJungleBird(time);
      }

      return stepDur;
    }

    // =========================================================================
    // 3. BATTLE MUSIC:
    //    Powerful cinematic drums, intense percussion & dramatic action music
    // =========================================================================
    if (mode === 'battle') {
      const stepDur = 0.102; // Fast intense ~147 BPM 16th-note pulse
      const battleChords = [
        [146.83, 220.0, 293.66], // D5 power
        [155.56, 233.08, 311.13], // Eb5 dramatic tension
        [130.81, 196.0, 261.63], // C5 drive
        [110.0, 164.81, 220.0, 277.18], // A major climax
      ];
      const battleBass = [73.42, 77.78, 65.41, 55.0];
      const battleLead: (number | null)[] = [
        587.33, null, 587.33, 698.46, 880.0, null, 783.99, 698.46,
        622.25, null, 698.46, 587.33, 554.37, null, 659.25, 880.0,
      ];

      // Thunderous cinematic war taiko + rapid action percussion
      if (stepInBar === 0) {
        this.playCinematicImpact(time, barIdx === 0 ? 0.28 : 0.2);
        this.playOrchestralPad(battleChords[barIdx], time, stepDur * 15, 0.115);
      }
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 11) {
        this.playTribalDrum('bass', time, 0.22);
      }
      if (stepInBar === 4 || stepInBar === 12 || (barIdx === 3 && stepInBar >= 12)) {
        this.playMusicDrum('snare', time, stepInBar >= 12 ? 0.14 : 0.11);
      }
      // Intense driving 16th-note battle shaker & metallic hi-hat
      this.playMusicDrum(stepInBar % 2 === 0 ? 'rim' : 'hat', time, stepInBar % 4 === 2 ? 0.068 : 0.04);

      // Driving low-brass / string ostinato (galloping 16th-note battle rhythm)
      const ostinatoSteps =
        stepInBar === 0 ||
        stepInBar === 2 ||
        stepInBar === 3 ||
        stepInBar === 6 ||
        stepInBar === 8 ||
        stepInBar === 10 ||
        stepInBar === 11 ||
        stepInBar === 14;
      if (ostinatoSteps) {
        const bFreq = stepInBar % 8 === 6 ? battleBass[barIdx] * 1.5 : battleBass[barIdx];
        this.playMusicNote(bFreq, time, 0.14, 'sawtooth', 0.072);
        this.playMusicNote(bFreq, time, 0.16, 'triangle', 0.11);
      }

      // Dramatic heroic brass/string battle melody
      const bLead = battleLead[stepInBar];
      if (bLead !== null) {
        const pitch = barIdx === 1 ? bLead * 1.059 : bLead; // Dramatic minor-2nd lift on bar 2
        this.playMusicNote(pitch, time, 0.22, 'sawtooth', 0.055);
        this.playMusicNote(pitch, time, 0.28, 'triangle', 0.085);
      }

      return stepDur;
    }

    // =========================================================================
    // 2. GAMEPLAY MUSIC:
    //    Fast adventure rhythm, deep drums, suspense & exciting exploration
    // =========================================================================
    const mapId = settings.selectedMap;
    const isStormy = activeEvent !== 'none';
    const stepDur = isStormy ? 0.108 : mapId === 'frozen' ? 0.122 : 0.115; // Fast ~130 BPM 16th-note drive

    type WorldFlavor = {
      chords: number[][];
      bass: number[];
      lead: (number | null)[];
      leadWave: OscillatorType;
    };

    const WORLD_FLAVORS: Record<string, WorldFlavor> = {
      jungle: {
        chords: [
          [146.83, 220.0, 261.63], // Dm7
          [174.61, 220.0, 293.66], // F6
          [196.0, 246.94, 293.66], // G
          [130.81, 196.0, 246.94], // Cmaj7
        ],
        bass: [73.42, 87.31, 98.0, 65.41],
        lead: [
          587.33, null, 659.25, 783.99, null, 659.25, 587.33, 523.25,
          659.25, null, 783.99, 880.0, 783.99, null, 659.25, 523.25,
        ],
        leadWave: 'triangle',
      },
      desert: {
        chords: [
          [146.83, 185.0, 220.0],
          [155.56, 196.0, 233.08],
          [146.83, 185.0, 220.0],
          [130.81, 155.56, 196.0],
        ],
        bass: [73.42, 77.78, 73.42, 65.41],
        lead: [
          587.33, null, 622.25, 739.99, 783.99, null, 739.99, 622.25,
          587.33, 622.25, 739.99, 880.0, null, 783.99, 739.99, 622.25,
        ],
        leadWave: 'triangle',
      },
      frozen: {
        chords: [
          [220.0, 261.63, 329.63],
          [174.61, 220.0, 261.63],
          [130.81, 196.0, 261.63],
          [196.0, 246.94, 293.66],
        ],
        bass: [110.0, 87.31, 65.41, 98.0],
        lead: [
          880.0, null, 1046.5, null, 987.77, 880.0, 783.99, null,
          659.25, null, 783.99, 880.0, 1046.5, null, 987.77, 783.99,
        ],
        leadWave: 'sine',
      },
      volcanic: {
        chords: [
          [164.81, 246.94, 329.63],
          [174.61, 261.63, 349.23],
          [196.0, 293.66, 392.0],
          [146.83, 220.0, 293.66],
        ],
        bass: [82.41, 87.31, 98.0, 73.42],
        lead: [
          329.63, null, 493.88, 392.0, 349.23, null, 440.0, 392.0,
          493.88, null, 523.25, 493.88, 440.0, 392.0, 349.23, null,
        ],
        leadWave: 'sawtooth',
      },
      ancient: {
        chords: [
          [130.81, 196.0, 246.94, 329.63],
          [146.83, 220.0, 293.66, 369.99],
          [164.81, 246.94, 293.66, 392.0],
          [196.0, 246.94, 293.66, 369.99],
        ],
        bass: [65.41, 73.42, 82.41, 98.0],
        lead: [
          523.25, null, 659.25, 739.99, 783.99, null, 987.77, 783.99,
          739.99, 659.25, 587.33, null, 659.25, 783.99, 1046.5, null,
        ],
        leadWave: 'sine',
      },
    };

    const flavor = WORLD_FLAVORS[mapId] ?? WORLD_FLAVORS.jungle;
    const chord = flavor.chords[barIdx];
    const bassFreq = flavor.bass[barIdx];

    // Suspenseful orchestral backing + fast rhythmic adventure bass
    if (stepInBar === 0) {
      this.playOrchestralPad(chord, time, stepDur * 15.2, 0.085);
    }

    if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 10 || stepInBar === 14) {
      const bPitch = stepInBar === 10 ? bassFreq * 1.5 : bassFreq;
      this.playMusicNote(bPitch, time, 0.18, 'triangle', runtimeState.isUnderground ? 0.085 : 0.13);
    }

    // Deep adventure drums & fast energetic rhythm
    if (!runtimeState.isUnderground) {
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8) {
        this.playTribalDrum('bass', time, stepInBar === 0 ? 0.2 : 0.14);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        this.playMusicDrum('snare', time, 0.075);
      }
      if (stepInBar === 3 || stepInBar === 10 || stepInBar === 14) {
        this.playTribalDrum('tone', time, 0.095);
      }
      if (stepInBar % 2 === 1) {
        this.playMusicDrum('hat', time, 0.036);
      }
    } else if (stepInBar === 0 || stepInBar === 8) {
      // Hushed deep cavern drum pulse underground
      this.playTribalDrum('bass', time, 0.11);
    }

    // Exciting exploration lead melody + octave sparkle
    const rawLead = flavor.lead[(stepInBar + (barIdx % 2 === 1 ? 2 : 0)) % 16];
    if (rawLead !== null && (!runtimeState.isUnderground || stepInBar % 2 === 0)) {
      const pitch = runtimeState.isUnderground ? rawLead * 0.5 : rawLead;
      const gain = flavor.leadWave === 'sawtooth' ? 0.056 : 0.092;
      this.playMusicNote(pitch, time, 0.25, flavor.leadWave, gain);
    }
    if (!runtimeState.isUnderground && (stepInBar === 2 || stepInBar === 10)) {
      const arp = chord[(barIdx + stepInBar) % chord.length] * 2;
      this.playMusicNote(arp, time, 0.18, 'sine', 0.045);
    }

    return stepDur;
  }

  private playOrchestralPad(freqs: number[], startTime: number, duration: number, level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicMixGain) return;
    const perVoice = level / Math.max(1, freqs.length);
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, startTime);
      const voiceGain = idx === 0 ? perVoice * 0.45 : perVoice;
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(voiceGain, startTime + 0.35);
      g.gain.setValueAtTime(voiceGain * 0.85, startTime + Math.max(0.4, duration - 0.35));
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      osc.connect(g);
      g.connect(this.musicMixGain!);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);
    });
  }

  private playTribalDrum(kind: 'bass' | 'tone' | 'slap', startTime: number, level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicMixGain) return;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = kind === 'bass' ? 'sine' : 'triangle';

    if (kind === 'bass') {
      osc.frequency.setValueAtTime(112, startTime);
      osc.frequency.exponentialRampToValueAtTime(48, startTime + 0.18);
      g.gain.setValueAtTime(level, startTime);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.22);
      osc.connect(g);
      g.connect(this.musicMixGain);
      osc.start(startTime);
      osc.stop(startTime + 0.24);
    } else if (kind === 'tone') {
      osc.frequency.setValueAtTime(215, startTime);
      osc.frequency.exponentialRampToValueAtTime(145, startTime + 0.09);
      g.gain.setValueAtTime(level, startTime);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.12);
      osc.connect(g);
      g.connect(this.musicMixGain);
      osc.start(startTime);
      osc.stop(startTime + 0.13);
    } else {
      osc.frequency.setValueAtTime(380, startTime);
      osc.frequency.exponentialRampToValueAtTime(190, startTime + 0.05);
      g.gain.setValueAtTime(level * 0.8, startTime);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.07);
      osc.connect(g);
      g.connect(this.musicMixGain);
      osc.start(startTime);
      osc.stop(startTime + 0.08);
    }
  }

  private playCinematicImpact(startTime: number, level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicMixGain) return;
    // Deep cinematic sub-taiko boom
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, startTime);
    osc.frequency.exponentialRampToValueAtTime(32, startTime + 0.34);
    g.gain.setValueAtTime(level, startTime);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.38);
    osc.connect(g);
    g.connect(this.musicMixGain);
    osc.start(startTime);
    osc.stop(startTime + 0.4);

    // Metallic/dramatic low-mid crunch
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(level * 0.48, startTime);
    ng.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.22);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.musicMixGain);
    src.start(startTime, Math.random() * 0.8, 0.25);
  }

  private playMenuJungleBird(startTime: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicMixGain) return;
    const base = 1750 + Math.random() * 700;
    [0, 0.11, 0.23].forEach((offset, i) => {
      const t = startTime + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * (i === 1 ? 1.18 : 1.0), t);
      osc.frequency.exponentialRampToValueAtTime(base * (i === 2 ? 1.35 : 0.92), t + 0.08);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.036, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(g);
      g.connect(this.musicMixGain!);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  private playMusicPad(freqs: number[], startTime: number, duration: number, level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicMixGain) return;
    const perVoice = level / Math.max(1, freqs.length);
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, startTime);
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(perVoice, startTime + 0.28);
      g.gain.setValueAtTime(perVoice * 0.85, startTime + Math.max(0.32, duration - 0.32));
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      osc.connect(g);
      g.connect(this.musicMixGain!);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.04);
    });
  }

  private playMusicNote(
    freq: number,
    startTime: number,
    decay: number,
    type: OscillatorType,
    level: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicMixGain) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(level, startTime + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);
    osc.connect(g);
    g.connect(this.musicMixGain);
    osc.start(startTime);
    osc.stop(startTime + decay + 0.03);

    // Subtle 2nd harmonic overtone on lead notes for richer acoustic instrument timbre
    if (freq > 180) {
      const overtone = ctx.createOscillator();
      const og = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, startTime);
      og.gain.setValueAtTime(0.0001, startTime);
      og.gain.linearRampToValueAtTime(level * 0.25, startTime + 0.01);
      og.gain.exponentialRampToValueAtTime(0.0001, startTime + decay * 0.55);
      overtone.connect(og);
      og.connect(this.musicMixGain);
      overtone.start(startTime);
      overtone.stop(startTime + decay * 0.58 + 0.02);
    }
  }

  private playMusicDrum(kind: 'kick' | 'snare' | 'rim' | 'hat', startTime: number, level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicMixGain) return;

    if (kind === 'kick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, startTime);
      osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.14);
      g.gain.setValueAtTime(level, startTime);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.16);
      osc.connect(g);
      g.connect(this.musicMixGain);
      osc.start(startTime);
      osc.stop(startTime + 0.18);
      return;
    }

    if (kind === 'rim') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680, startTime);
      osc.frequency.exponentialRampToValueAtTime(360, startTime + 0.05);
      g.gain.setValueAtTime(level * 0.7, startTime);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.06);
      osc.connect(g);
      g.connect(this.musicMixGain);
      osc.start(startTime);
      osc.stop(startTime + 0.07);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
    filter.frequency.value = kind === 'hat' ? 5200 : 1400;
    const g = ctx.createGain();
    const dur = kind === 'hat' ? 0.045 : 0.1;
    g.gain.setValueAtTime(level, startTime);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.musicMixGain);
    src.start(startTime, Math.random() * 1.2, dur + 0.02);
  }

  public playUiClick(
    variant: 'default' | 'confirm' | 'back' | 'tab' = 'default',
    dedupe = false
  ): void {
    const perfNow = performance.now();
    if (dedupe && perfNow - this.lastSpecificSfxAt < 55) return;
    this.lastSpecificSfxAt = perfNow;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (variant === 'confirm') {
      [587.33, 880.0].forEach((f, idx) => {
        const t = now + idx * 0.045;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(t);
        osc.stop(t + 0.12);
      });
      return;
    }

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = variant === 'tab' ? 'sine' : 'triangle';

    if (variant === 'back') {
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.07);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (variant === 'tab') {
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.05);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.07);
    } else {
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.055);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.075);
    }
  }

  public updateSpatialAmbience(): void {
    if (!this.ctx || !this.waterGain || !this.waterfallGain || !this.rainGain || !this.windGain) return;
    const { settings, activeEvent, phase } = useGameStore.getState();
    const [px, , pz] = runtimeState.playerPos;
    const now = this.ctx.currentTime;

    if (runtimeState.isUnderground) {
      // Cavern echo stillness & underground stream trickle
      this.windGain.gain.setTargetAtTime(0.02, now, 0.2);
      this.waterGain.gain.setTargetAtTime(Math.abs(px) < 8 ? 0.14 : 0.04, now, 0.2);
      this.waterfallGain.gain.setTargetAtTime(pz < -8 ? 0.1 : 0.02, now, 0.2);
      this.rainGain.gain.setTargetAtTime(0.0, now, 0.25);
      return;
    }

    if (runtimeState.playerDiving) {
      this.windGain.gain.setTargetAtTime(0.01, now, 0.15);
      this.waterGain.gain.setTargetAtTime(0.24, now, 0.15);
      this.waterfallGain.gain.setTargetAtTime(0.05, now, 0.15);
      this.rainGain.gain.setTargetAtTime(0.0, now, 0.15);
      return;
    }

    const rx = getRiverCenterX(pz, settings.selectedMap);
    const distToRiver = Math.abs(px - rx);
    const riverVol = Math.max(0.005, Math.min(0.11, (1 - distToRiver / 42) * 0.11));

    const wfX = getRiverCenterX(-88, settings.selectedMap);
    const distToWf = Math.hypot(px - wfX, pz - -88);
    const wfVol = Math.max(0.005, Math.min(0.15, (1 - distToWf / 65) * 0.15));

    const stormActive =
      phase === 'playing' &&
      (activeEvent === 'rain' ||
        activeEvent === 'sandstorm' ||
        activeEvent === 'snowstorm' ||
        activeEvent === 'eruption');

    this.windGain.gain.setTargetAtTime(
      stormActive ? 0.11 : activeEvent === 'fog' && phase === 'playing' ? 0.065 : 0.038,
      now,
      0.25
    );
    this.waterGain.gain.setTargetAtTime(riverVol, now, 0.15);
    this.waterfallGain.gain.setTargetAtTime(wfVol, now, 0.15);
    this.rainGain.gain.setTargetAtTime(
      phase === 'playing' && activeEvent === 'rain' ? 0.14 : 0.0,
      now,
      0.35
    );
  }

  private playBirdChirp(): void {
    const ctx = this.ctx;
    if (!ctx || !this.envGain) return;
    const now = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 3);
    const baseFreq = 1800 + Math.random() * 1400;

    for (let i = 0; i < notes; i++) {
      const start = now + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, start);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.25 + Math.random() * 0.3), start + 0.06);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, start + 0.095);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.032, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.095);

      osc.connect(gain);
      gain.connect(this.envGain);
      osc.start(start);
      osc.stop(start + 0.1);
    }
  }

  private playInsectTrill(): void {
    const ctx = this.ctx;
    if (!ctx || !this.envGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.value = 4100 + Math.random() * 800;
    lfo.frequency.value = 26;
    lfoGain.gain.value = 0.015;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.018, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(gain);
    gain.connect(this.envGain);

    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.72);
    osc.stop(now + 0.72);
  }

  public playFootstep(
    sprinting: boolean,
    surface: 'grass' | 'stone' | 'wood' | 'water' = 'grass'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (surface === 'water') {
      // Splash sound
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now, Math.random() * 1.5, 0.2);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (surface === 'stone') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(sprinting ? 230 : 185, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.055);
      gain.gain.setValueAtTime(sprinting ? 0.08 : 0.05, now);
    } else if (surface === 'wood') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(sprinting ? 175 : 145, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);
      gain.gain.setValueAtTime(sprinting ? 0.12 : 0.085, now);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(sprinting ? 130 : 102, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.07);
      gain.gain.setValueAtTime(sprinting ? 0.095 : 0.06, now);
    }

    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);

    // Subtle cloth / backpack gear rustle on sprint
    if (sprinting && Math.random() < 0.45) {
      const rustle = ctx.createBufferSource();
      rustle.buffer = this.getNoiseBuffer(ctx);
      const rf = ctx.createBiquadFilter();
      rf.type = 'highpass';
      rf.frequency.value = 2600;
      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.02, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      rustle.connect(rf);
      rf.connect(rg);
      rg.connect(this.sfxGain);
      rustle.start(now, Math.random(), 0.08);
    }
  }

  public playBreathing(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, 0.2, 0.45);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.16);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playLand(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 125 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + (heavy ? 0.24 : 0.14));
    gain.gain.setValueAtTime(heavy ? 0.28 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.25 : 0.15));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (heavy ? 0.26 : 0.16));
  }

  public playTreasureCollect(isPlayer: boolean, rarity: TreasureRarity = 'common'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = !isPlayer
      ? [392.0, 349.23, 311.13]
      : rarity === 'legendary'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        : rarity === 'epic'
          ? [523.25, 659.25, 880.0, 1174.66]
          : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isPlayer ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(isPlayer ? 0.18 : 0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playChestOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(165, now + 0.28);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playPuzzleClick(success?: boolean): void {
    this.lastSpecificSfxAt = performance.now();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (success === true) {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(659.25, now + 0.1);
      osc.frequency.setValueAtTime(880, now + 0.2);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.46);
    } else if (success === false) {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.linearRampToValueAtTime(120, now + 0.22);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.26);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  }

  public playSecretFound(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((f, idx) => {
      const t = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playPowerUp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.32);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playHit(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playDangerWarning(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.setValueAtTime(180, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playCountdown(go = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(go ? 880 : 440, now);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (go ? 0.38 : 0.18));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (go ? 0.4 : 0.2));
  }

  public playMatchEnd(outcome: 'victory' | 'defeat' | 'draw'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const seq =
      outcome === 'victory'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : outcome === 'defeat'
          ? [392.0, 349.23, 311.13, 261.63]
          : [440.0, 523.25, 440.0];

    seq.forEach((f, i) => {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = outcome === 'victory' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playWeaponAttack(weaponId: WeaponId): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (
      weaponId === 'bow' ||
      weaponId === 'crossbow' ||
      weaponId === 'phoenix_bow' ||
      weaponId === 'crystal_crossbow'
    ) {
      const isBolt = weaponId === 'crossbow' || weaponId === 'crystal_crossbow';
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isBolt ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(
        weaponId === 'crystal_crossbow' ? 560 : weaponId === 'phoenix_bow' ? 390 : isBolt ? 420 : 280,
        now
      );
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.16);
      gain.gain.setValueAtTime(0.17, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    if (weaponId === 'magic_staff' || weaponId === 'inferno_staff') {
      const freqs = weaponId === 'inferno_staff' ? [340, 510, 760] : [540, 810, 1080];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = weaponId === 'inferno_staff' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.03);
        osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.24);
        g.gain.setValueAtTime(0.12, now + i * 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + i * 0.03);
        osc.stop(now + 0.29);
      });
      return;
    }

    // Melee weapons (swords, axes, spears, lightning, shadow, celestial)
    const isHeavy =
      weaponId === 'battle_axe' ||
      weaponId === 'thunder_axe' ||
      weaponId === 'dragon_slayer_sword' ||
      weaponId === 'royal_guardian_blade';
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isHeavy ? 520 : 1280, now);
    filter.frequency.exponentialRampToValueAtTime(isHeavy ? 170 : 380, now + 0.17);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isHeavy ? 0.22 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random(), 0.21);

    if (weaponId !== 'wooden_sword') {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type =
        weaponId === 'thunder_axe' || weaponId === 'lightning_sword'
          ? 'sawtooth'
          : weaponId === 'celestial_sword'
            ? 'sine'
            : 'triangle';
      const startF =
        weaponId === 'celestial_sword'
          ? 980
          : weaponId === 'lightning_sword' || weaponId === 'thunder_axe'
            ? 860
            : weaponId === 'shadow_blade'
              ? 640
              : isHeavy
                ? 340
                : 780;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(startF * 0.45, now + 0.18);
      og.gain.setValueAtTime(weaponId === 'celestial_sword' ? 0.13 : 0.1, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(og);
      og.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  public playCoinReward(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((f, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playShopBuy(): void {
    this.lastSpecificSfxAt = performance.now();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const t = now + idx * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public playWeaponUpgrade(): void {
    this.lastSpecificSfxAt = performance.now();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, idx) => {
      const t = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playRespawn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(293.66, now);
    osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.35);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playGuardianRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.55);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public playAnimalSound(species: WildlifeSpecies): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.envGain) return;
    const now = ctx.currentTime;

    if (species === 'snake') {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.envGain);
      src.start(now, Math.random(), 0.42);
      return;
    }

    if (species === 'eagle') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2200, now);
      osc.frequency.exponentialRampToValueAtTime(1350, now + 0.34);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(g);
      g.connect(this.envGain);
      osc.start(now);
      osc.stop(now + 0.38);
      return;
    }

    if (species === 'scorpion') {
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.045;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(640 + i * 80, t);
        g.gain.setValueAtTime(0.08, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        osc.connect(g);
        g.connect(this.envGain);
        osc.start(t);
        osc.stop(t + 0.045);
      }
      return;
    }

    if (species === 'wolf') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.linearRampToValueAtTime(480, now + 0.22);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.65);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      osc.connect(g);
      g.connect(this.envGain);
      osc.start(now);
      osc.stop(now + 0.7);
      return;
    }

    // Tiger roar, Crocodile growl, Wild boar grunt
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const startFreq = species === 'boar' ? 145 : species === 'crocodile' ? 88 : 132;
    const endFreq = species === 'boar' ? 75 : species === 'crocodile' ? 52 : 58;
    const dur = species === 'boar' ? 0.24 : 0.44;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.envGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playZipLine(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.22);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playDiveSplash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.32);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.38);
  }

  public playPortalTransition(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [220, 330, 440, 660].forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playDodgeDash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.22);
    filter.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.26);
  }

  public playFocusPulse(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [523.25, 783.99, 1174.66].forEach((f, idx) => {
      const t = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.35);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playWeaponSwap(): void {
    this.lastSpecificSfxAt = performance.now();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.07);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + 1.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 1.7);
  }

  public dispose(): void {
    if (this.birdTimer !== null) clearTimeout(this.birdTimer);
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    this.droneOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const soundEngine = new SoundEngine();
