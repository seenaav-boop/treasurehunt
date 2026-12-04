import React, { useEffect, useState } from 'react';
import {
  X,
  Volume2,
  Music,
  Monitor,
  MousePointer,
  Bot,
  ShieldAlert,
  Map,
  Keyboard,
  RotateCcw,
  Maximize2,
  Eye,
  Compass,
} from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import {
  AIDifficulty,
  GameSettings,
  GraphicsQuality,
  KeyAction,
  MapDifficulty,
  ShadowQuality,
  TextureQuality,
  ViewDistancePreset,
} from '@/src/types/game';
import {
  createDefaultSettings,
  DEFAULT_KEY_BINDINGS,
  WORLD_ORDER,
} from '@/src/game/progression/saveSystem';
import { WORLD_MAPS } from '@/src/game/worlds/worldConfigs';
import { formatKeyCode } from '@/src/game/input/useInput';
import { soundEngine } from '@/src/audio/soundEngine';

type SettingsTab = 'graphics' | 'audio' | 'gameplay' | 'controls';

const KEY_ACTION_LABELS: { action: KeyAction; label: string }[] = [
  { action: 'forward', label: 'Move Forward' },
  { action: 'backward', label: 'Move Backward' },
  { action: 'left', label: 'Strafe Left' },
  { action: 'right', label: 'Strafe Right' },
  { action: 'sprint', label: 'Sprint' },
  { action: 'jump', label: 'Jump / Swim Up / Launch' },
  { action: 'crouch', label: 'Crouch / Stealth' },
  { action: 'dive', label: 'Dive Underwater' },
  { action: 'interact', label: 'Interact / Zip-Line / Puzzle' },
  { action: 'attack', label: 'Attack (Weapon)' },
  { action: 'shop', label: 'Weapon Shop (Camp)' },
];

export const SettingsModal: React.FC = () => {
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const settings = useGameStore((s) => s.settings);
  const unlockedWorlds = useGameStore((s) => s.unlockedWorlds);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const restoreDefaultSettings = useGameStore((s) => s.restoreDefaultSettings);
  const setMenuModal = useGameStore((s) => s.setMenuModal);

  const [tab, setTab] = useState<SettingsTab>('graphics');
  const [draft, setDraft] = useState<GameSettings>(() => ({
    ...settings,
    keyBindings: { ...settings.keyBindings },
  }));
  const [listeningAction, setListeningAction] = useState<KeyAction | null>(null);
  const [confirmRestoreDefaults, setConfirmRestoreDefaults] = useState(false);

  useEffect(() => {
    if (activeMenuModal === 'settings') {
      setDraft({ ...settings, keyBindings: { ...settings.keyBindings } });
      setListeningAction(null);
      setConfirmRestoreDefaults(false);
    }
  }, [activeMenuModal, settings]);

  useEffect(() => {
    if (!listeningAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      setDraft((prev) => {
        const nextKb = { ...prev.keyBindings };
        const previousCode = nextKb[listeningAction];
        // Swap if another action already uses this key code
        (Object.keys(nextKb) as KeyAction[]).forEach((act) => {
          if (act !== listeningAction && nextKb[act] === e.code) {
            nextKb[act] = previousCode;
          }
        });
        nextKb[listeningAction] = e.code;
        return { ...prev, keyBindings: nextKb };
      });
      soundEngine.playPuzzleClick(true);
      setListeningAction(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [listeningAction]);

  if (activeMenuModal !== 'settings') return null;

  const applyChanges = () => {
    updateSettings(draft);
    soundEngine.syncVolumes();
    if (draft.fullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else if (!draft.fullscreen && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    setMenuModal('none');
  };

  const handleRestoreDefaults = () => {
    restoreDefaultSettings();
    const fresh = createDefaultSettings();
    fresh.selectedMap = unlockedWorlds.includes(draft.selectedMap) ? draft.selectedMap : 'jungle';
    setDraft(fresh);
    soundEngine.syncVolumes();
    setConfirmRestoreDefaults(false);
  };

  const qualities: GraphicsQuality[] = ['low', 'medium', 'high', 'ultra'];
  const shadowQualities: ShadowQuality[] = ['off', 'low', 'medium', 'high'];
  const textureQualities: TextureQuality[] = ['low', 'medium', 'high'];
  const viewDistances: ViewDistancePreset[] = ['near', 'medium', 'far', 'ultra'];
  const diffs: MapDifficulty[] = ['easy', 'normal', 'hard'];
  const aiDiffs: AIDifficulty[] = ['easy', 'normal', 'hard'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 select-none">
      <div className="w-full max-w-2xl rounded-2xl border border-cyan-400/50 bg-[#081217] p-6 text-slate-100 shadow-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-cyan-400/25 pb-3">
          <h2 className="font-hud-display text-2xl font-bold tracking-wide text-cyan-300 uppercase">
            Game Settings
          </h2>
          <button
            type="button"
            onClick={() => setMenuModal('none')}
            className="rounded p-1 text-slate-300 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          {(
            [
              { id: 'graphics', label: 'Graphics', Icon: Monitor },
              { id: 'audio', label: 'Audio', Icon: Volume2 },
              { id: 'gameplay', label: 'Gameplay', Icon: Compass },
              { id: 'controls', label: 'Controls', Icon: Keyboard },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setListeningAction(null);
                setTab(id);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-bold uppercase transition ${
                tab === id
                  ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                  : 'border-slate-700 bg-[#0e1b22] text-slate-300 hover:border-cyan-400/55'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="mt-4 flex-1 overflow-y-auto pr-1 space-y-4 text-sm">
          {tab === 'graphics' && (
            <>
              <div>
                <div className="mb-1.5 flex items-center gap-2 font-semibold text-slate-200">
                  <Monitor className="h-4 w-4 text-cyan-300" /> Overall Graphics Quality
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {qualities.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, graphicsQuality: q }))}
                      className={`rounded-md border py-1.5 text-xs font-bold uppercase transition ${
                        draft.graphicsQuality === q
                          ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                          : 'border-slate-700 bg-[#0e1b22] text-slate-300 hover:border-cyan-400/50'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 font-semibold text-slate-200">Shadow Quality</div>
                <div className="grid grid-cols-4 gap-2">
                  {shadowQualities.map((sq) => (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, shadowQuality: sq }))}
                      className={`rounded-md border py-1.5 text-xs font-bold uppercase transition ${
                        draft.shadowQuality === sq
                          ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                          : 'border-slate-700 bg-[#0e1b22] text-slate-300 hover:border-cyan-400/50'
                      }`}
                    >
                      {sq}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 font-semibold text-slate-200">Texture Detail</div>
                  <div className="grid grid-cols-3 gap-2">
                    {textureQualities.map((tq) => (
                      <button
                        key={tq}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, textureQuality: tq }))}
                        className={`rounded-md border py-1.5 text-xs font-bold uppercase transition ${
                          draft.textureQuality === tq
                            ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                            : 'border-slate-700 bg-[#0e1b22] text-slate-300 hover:border-cyan-400/50'
                        }`}
                      >
                        {tq}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-200">
                    <Eye className="h-4 w-4 text-cyan-300" /> View Distance
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {viewDistances.map((vd) => (
                      <button
                        key={vd}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, viewDistance: vd }))}
                        className={`rounded-md border py-1.5 text-[11px] font-bold uppercase transition ${
                          draft.viewDistance === vd
                            ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                            : 'border-slate-700 bg-[#0e1b22] text-slate-300 hover:border-cyan-400/50'
                        }`}
                      >
                        {vd}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between font-semibold">
                  <span>Resolution Scale</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {Math.round(draft.resolutionScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.0}
                  step={0.05}
                  value={draft.resolutionScale}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, resolutionScale: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-cyan-400"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-cyan-500/20 bg-[#0e1b22] px-3.5 py-2.5">
                <div className="flex items-center gap-2 font-semibold text-slate-200">
                  <Maximize2 className="h-4 w-4 text-cyan-300" /> Fullscreen Mode
                </div>
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, fullscreen: !p.fullscreen }))}
                  className={`rounded-md px-3 py-1 text-xs font-extrabold uppercase ${
                    draft.fullscreen
                      ? 'bg-cyan-400 text-slate-950'
                      : 'border border-slate-600 bg-slate-800 text-slate-300'
                  }`}
                >
                  {draft.fullscreen ? 'ON' : 'OFF'}
                </button>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <>
              <div className="flex items-center justify-between rounded-lg border border-cyan-500/20 bg-[#0e1b22] px-3.5 py-2.5">
                <span className="font-semibold text-slate-200">Mute All Audio</span>
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, muted: !p.muted }))}
                  className={`rounded-md px-3 py-1 text-xs font-extrabold uppercase ${
                    draft.muted
                      ? 'bg-rose-500 text-white'
                      : 'bg-cyan-400 text-slate-950'
                  }`}
                >
                  {draft.muted ? 'MUTED' : 'ACTIVE'}
                </button>
              </div>

              {[
                { key: 'masterVolume' as const, label: 'Master Volume', Icon: Volume2 },
                { key: 'sfxVolume' as const, label: 'Sound Effects Volume', Icon: Volume2 },
                { key: 'musicVolume' as const, label: 'Music & Stinger Volume', Icon: Music },
                { key: 'envVolume' as const, label: 'Environment & Wildlife Ambience', Icon: Volume2 },
              ].map(({ key, label, Icon }) => (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between font-semibold">
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-cyan-300" /> {label}
                    </span>
                    <span className="tabular-nums text-cyan-300">
                      {Math.round(draft[key] * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={draft[key]}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, [key]: parseFloat(e.target.value) }))
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>
              ))}
            </>
          )}

          {tab === 'gameplay' && (
            <>
              <div>
                <div className="mb-1.5 flex items-center gap-2 font-semibold text-slate-200">
                  <Map className="h-4 w-4 text-cyan-300" /> Active Kingdom World
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {WORLD_ORDER.map((id) => {
                    const cfg = WORLD_MAPS[id].config;
                    const unlocked = unlockedWorlds.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => setDraft((p) => ({ ...p, selectedMap: id }))}
                        className={`rounded-md border px-2.5 py-1.5 text-xs font-bold transition ${
                          draft.selectedMap === id
                            ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                            : unlocked
                              ? 'border-slate-700 bg-[#0e1b22] text-slate-300 hover:border-cyan-400/50'
                              : 'border-slate-800 bg-[#0a1217] text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        W{cfg.worldNumber}: {cfg.title.split(' ')[0]} {!unlocked && '🔒'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center gap-2 font-semibold text-slate-200">
                    <ShieldAlert className="h-4 w-4 text-amber-300" /> Map Hazard Difficulty
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {diffs.map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, mapDifficulty: diff }))}
                        className={`rounded-md border py-1.5 text-xs font-bold uppercase ${
                          draft.mapDifficulty === diff
                            ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                            : 'border-slate-700 bg-[#0e1b22] text-slate-300'
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center gap-2 font-semibold text-slate-200">
                    <Bot className="h-4 w-4 text-rose-400" /> AI Rival Difficulty
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {aiDiffs.map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, aiDifficulty: diff }))}
                        className={`rounded-md border py-1.5 text-xs font-bold uppercase ${
                          draft.aiDifficulty === diff
                            ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                            : 'border-slate-700 bg-[#0e1b22] text-slate-300'
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between font-semibold">
                    <span className="flex items-center gap-1.5">
                      <MousePointer className="h-4 w-4 text-cyan-300" /> Mouse Sensitivity
                    </span>
                    <span className="tabular-nums text-cyan-300">
                      {draft.mouseSensitivity.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={2.5}
                    step={0.1}
                    value={draft.mouseSensitivity}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, mouseSensitivity: parseFloat(e.target.value) }))
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between font-semibold">
                    <span>Camera Orbit Speed</span>
                    <span className="tabular-nums text-cyan-300">
                      {draft.cameraSensitivity.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={2.5}
                    step={0.1}
                    value={draft.cameraSensitivity}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, cameraSensitivity: parseFloat(e.target.value) }))
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  { key: 'invertY' as const, label: 'Invert Camera Y-Axis' },
                  { key: 'showMiniMap' as const, label: 'Show Mini-Map HUD' },
                  { key: 'miniMapRotate' as const, label: 'Rotate Mini-Map with Camera' },
                  { key: 'showTutorialHints' as const, label: 'Show Field Prompts & Hints' },
                ].map(({ key, label }) => (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-lg border border-cyan-500/20 bg-[#0e1b22] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-slate-200">{label}</span>
                    <button
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, [key]: !p[key] }))}
                      className={`rounded px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                        draft[key]
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {draft[key] ? 'ON' : 'OFF'}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'controls' && (
            <>
              <div className="flex items-center justify-between rounded-lg border border-cyan-400/25 bg-[#0b1820] px-3.5 py-2 text-xs text-slate-300">
                <span>Click any key binding button and press a new key to rebind (Esc cancels).</span>
                <button
                  type="button"
                  onClick={() => {
                    setListeningAction(null);
                    setDraft((p) => ({ ...p, keyBindings: { ...DEFAULT_KEY_BINDINGS } }));
                    soundEngine.playPuzzleClick(false);
                  }}
                  className="shrink-0 rounded border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                >
                  Restore Default Controls
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {KEY_ACTION_LABELS.map(({ action, label }) => {
                  const isListening = listeningAction === action;
                  return (
                    <div
                      key={action}
                      className="flex items-center justify-between rounded-lg border border-cyan-500/20 bg-[#0e1b22] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-slate-200">{label}</span>
                      <button
                        type="button"
                        onClick={() => setListeningAction(action)}
                        className={`min-w-[84px] rounded border px-2.5 py-1 font-mono text-xs font-extrabold transition ${
                          isListening
                            ? 'border-amber-300 bg-amber-400 text-slate-950 animate-pulse'
                            : 'border-cyan-400/45 bg-[#12242e] text-cyan-300 hover:border-cyan-300'
                        }`}
                      >
                        {isListening ? 'Press Key...' : formatKeyCode(draft.keyBindings[action])}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Restore Default Settings Confirmation */}
        {confirmRestoreDefaults && (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-rose-400/60 bg-rose-950/50 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-rose-200">
              Restore all Graphics, Audio, Gameplay &amp; Control settings to defaults?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmRestoreDefaults(false)}
                className="rounded border border-slate-600 bg-slate-800 px-2.5 py-1 font-bold text-slate-200"
              >
                No
              </button>
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="rounded bg-rose-500 px-3 py-1 font-extrabold text-white hover:bg-rose-400"
              >
                Yes, Restore
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-cyan-400/20 pt-4">
          <button
            type="button"
            onClick={() => setConfirmRestoreDefaults(true)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0e1b22] px-3.5 py-2 text-xs font-bold text-slate-300 hover:border-rose-400/60 hover:text-rose-200"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restore Default Settings
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMenuModal('none')}
              className="rounded-lg border border-slate-700 bg-[#0e1b22] px-4 py-2 text-xs font-bold text-slate-200 uppercase hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={applyChanges}
              className="rounded-lg bg-cyan-400 px-5 py-2 text-xs font-extrabold text-slate-950 uppercase hover:bg-cyan-300"
            >
              Apply Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
