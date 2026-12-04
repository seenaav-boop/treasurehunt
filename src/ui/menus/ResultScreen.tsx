import React, { useEffect, useState } from 'react';
import {
  Trophy,
  Skull,
  Scale,
  RotateCcw,
  Home,
  Clock,
  Sparkles,
  Award,
  Coins,
  Swords,
  ArrowRight,
  Eye,
} from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import { getMapBundle, WORLD_MAPS } from '@/src/game/worlds/worldConfigs';
import { getNextWorldId } from '@/src/game/progression/saveSystem';
import { ACHIEVEMENTS } from '@/src/game/progression/achievements';
import { soundEngine } from '@/src/audio/soundEngine';
import { VictoryCelebration } from '@/src/ui/menus/VictoryCelebration';

const VICTORY_TITLES = [
  'Relic Sovereign',
  'Apex Pathfinder',
  'Crownbreaker Champion',
  'Master Cartographer',
  'Vault Raider Supreme',
  'Storm-Forged Conqueror',
];

const VICTORY_SOUVENIRS = [
  'Gilded Sun Compass',
  'Jade Serpent Signet',
  'Obsidian Astral Shard',
  'Emerald Wayfinder Charm',
  'Royal Vault Wax Seal',
  'Starlit Astrolabe Lens',
];

const VICTORY_QUIPS = [
  'Outsmarted the rival scout across cliffs, rivers, and hidden ruins.',
  'Secured high-value relics before the kingdom storm could turn the tide.',
  'Proved unmatched agility across zip-lines, caverns, and ancient traps.',
  'Claimed the kingdom crown with decisive speed and tactical precision.',
];

function formatElapsed(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

export const ResultScreen: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const outcome = useGameStore((s) => s.outcome);
  const playerScore = useGameStore((s) => s.playerScore);
  const aiScore = useGameStore((s) => s.aiScore);
  const matchElapsed = useGameStore((s) => s.matchElapsed);
  const playerTreasures = useGameStore((s) => s.playerTreasures);
  const aiTreasures = useGameStore((s) => s.aiTreasures);
  const solvedPuzzles = useGameStore((s) => s.solvedPuzzles);
  const discoveredSecrets = useGameStore((s) => s.discoveredSecrets);
  const matchNewlyUnlocked = useGameStore((s) => s.matchNewlyUnlocked);
  const newlyUnlockedWorld = useGameStore((s) => s.newlyUnlockedWorld);
  const careerStats = useGameStore((s) => s.careerStats);
  const matchCoinsEarned = useGameStore((s) => s.matchCoinsEarned);
  const matchCoinBreakdown = useGameStore((s) => s.matchCoinBreakdown);
  const coins = useGameStore((s) => s.coins);
  const playerKills = useGameStore((s) => s.playerKills);
  const wildlifeKillsMatch = useGameStore((s) => s.wildlifeKillsMatch);
  const damageDealt = useGameStore((s) => s.damageDealt);
  const hitsLanded = useGameStore((s) => s.hitsLanded);
  const aiDifficulty = useGameStore((s) => s.settings.aiDifficulty);
  const selectedMap = useGameStore((s) => s.settings.selectedMap);
  const matchId = useGameStore((s) => s.matchId);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const startMatch = useGameStore((s) => s.startMatch);
  const restartMatch = useGameStore((s) => s.restartMatch);
  const returnToMainMenu = useGameStore((s) => s.returnToMainMenu);

  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => {
    setShowSummary(false);
  }, [phase, matchId]);

  if (phase !== 'ended' || !outcome) return null;

  if (outcome === 'victory' && !showSummary) {
    return <VictoryCelebration onOpenSummary={() => setShowSummary(true)} />;
  }

  const bundle = getMapBundle(selectedMap);
  const target = bundle.config.winningScoreTarget;
  const isVictory = outcome === 'victory';
  const isDefeat = outcome === 'defeat';
  const unlockedWorldConfig = newlyUnlockedWorld ? WORLD_MAPS[newlyUnlockedWorld].config : null;
  const nextWorldId = getNextWorldId(selectedMap);
  const nextWorldConfig = nextWorldId ? WORLD_MAPS[nextWorldId].config : null;

  const seed = matchId + Math.round(matchElapsed) + playerScore * 7;
  const randomTitle = VICTORY_TITLES[seed % VICTORY_TITLES.length];
  const randomSouvenir = VICTORY_SOUVENIRS[(seed * 3 + 1) % VICTORY_SOUVENIRS.length];
  const randomQuip = VICTORY_QUIPS[(seed * 5 + 2) % VICTORY_QUIPS.length];
  const dynamicHighlight =
    playerKills > 0
      ? `Rival Duelist · ${playerKills} KO${playerKills > 1 ? 's' : ''}`
      : solvedPuzzles.length > 0
        ? `Cipher Breaker · ${solvedPuzzles.length} Solved`
        : discoveredSecrets.length > 0
          ? `Secret Seeker · ${discoveredSecrets.length} Found`
          : `Swift Expedition · ${formatElapsed(matchElapsed)}`;

  const heading = isVictory ? 'VICTORY!' : isDefeat ? 'DEFEAT!' : 'DRAW!';
  const subtitle = isVictory
    ? `You conquered ${bundle.config.title} and outpaced the rival hunter!`
    : isDefeat
      ? `Your AI rival reached ${target} points first. Upgrade your weapons and strike back!`
      : 'Both treasure hunters tied when time ran out!';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 select-none">
      <div className="w-full max-w-2xl rounded-2xl border border-cyan-400/55 bg-[#081217] p-6 text-slate-100 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex flex-col items-center text-center">
          <div
            className={`mb-2.5 flex h-14 w-14 items-center justify-center rounded-full border-2 ${
              isVictory
                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                : isDefeat
                  ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                  : 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
            }`}
          >
            {isVictory && <Trophy className="h-7 w-7" />}
            {isDefeat && <Skull className="h-7 w-7" />}
            {!isVictory && !isDefeat && <Scale className="h-7 w-7" />}
          </div>

          <h1
            className={`font-hud-display text-4xl font-bold tracking-wider uppercase ${
              isVictory ? 'text-amber-300' : isDefeat ? 'text-rose-400' : 'text-cyan-300'
            }`}
          >
            {heading}
          </h1>
          <p className="mt-1 text-sm text-slate-300">{subtitle}</p>
        </div>

        {/* Victory Commendation & Random Expedition Spoils */}
        {isVictory && (
          <div className="mt-4 rounded-xl border border-amber-400/55 bg-gradient-to-r from-[#1c1608] via-[#13191d] to-[#0b1820] px-4 py-3 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-widest text-amber-300 uppercase">
                <Sparkles className="h-4 w-4 text-amber-400" />
                Title Earned: {randomTitle}
              </div>
              <span className="font-mono text-[11px] font-bold text-cyan-300">
                {dynamicHighlight}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-200">{randomQuip}</p>
            <div className="mt-1.5 text-[11px] font-semibold text-amber-200/95">
              Bonus Souvenir Found: <strong className="text-white">{randomSouvenir}</strong>
              {unlockedWorldConfig
                ? ` · Unlocked World ${unlockedWorldConfig.worldNumber}: ${unlockedWorldConfig.title}!`
                : nextWorldConfig
                  ? ` · Next Stop: World ${nextWorldConfig.worldNumber} (${nextWorldConfig.title})`
                  : ' · All 5 Kingdoms Conquered!'}
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3">
            <div className="text-xs font-bold text-cyan-300 uppercase">Player Points</div>
            <div className="mt-1 font-mono text-2xl font-black text-white tabular-nums">
              {playerScore}/{target}
            </div>
          </div>
          <div className="rounded-lg border border-amber-500/35 bg-[#0e1b22] p-3">
            <div className="flex items-center justify-center gap-1 text-xs font-bold text-amber-300 uppercase">
              <Clock className="h-3.5 w-3.5" /> Time Taken
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {formatElapsed(matchElapsed)}
            </div>
          </div>
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3">
            <div className="text-xs font-bold text-rose-300 uppercase">AI ({aiDifficulty})</div>
            <div className="mt-1 font-mono text-2xl font-black text-white tabular-nums">
              {aiScore}/{target}
            </div>
          </div>
        </div>

        {/* Coin Rewards Breakdown */}
        <div className="mt-4 rounded-xl border border-amber-400/50 bg-[#161208] p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300 uppercase">
              <Coins className="h-4 w-4 text-amber-400" /> Match Coin Rewards
            </span>
            <span className="font-mono text-sm font-black text-amber-300 tabular-nums">
              +{matchCoinsEarned} Coins (Wallet: {coins})
            </span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2 text-center text-[11px]">
            <div className="rounded bg-black/35 px-2 py-1.5">
              <div className="text-slate-400">Treasures</div>
              <strong className="text-cyan-300">+{matchCoinBreakdown.treasures}</strong>
            </div>
            <div className="rounded bg-black/35 px-2 py-1.5">
              <div className="text-slate-400">Combat</div>
              <strong className="text-orange-300">+{matchCoinBreakdown.combat}</strong>
            </div>
            <div className="rounded bg-black/35 px-2 py-1.5">
              <div className="text-slate-400">Challenges</div>
              <strong className="text-purple-300">+{matchCoinBreakdown.challenges}</strong>
            </div>
            <div className="rounded bg-black/35 px-2 py-1.5">
              <div className="text-slate-400">Match Bonus</div>
              <strong className="text-amber-300">+{matchCoinBreakdown.matchBonus}</strong>
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded border border-cyan-500/20 bg-[#0e1b22] py-2">
            <span className="text-slate-400">Puzzles Solved: </span>
            <strong className="text-cyan-300">{solvedPuzzles.length}/{bundle.puzzles.length}</strong>
          </div>
          <div className="rounded border border-cyan-500/20 bg-[#0e1b22] py-2">
            <span className="text-slate-400">Secrets Found: </span>
            <strong className="text-sky-300">{discoveredSecrets.length}/{bundle.secrets.length}</strong>
          </div>
          <div className="rounded border border-cyan-500/20 bg-[#0e1b22] py-2">
            <span className="text-slate-400">Personal Best: </span>
            <strong className="text-amber-300">{careerStats.personalBestScore} pts</strong>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
          <div className="flex items-center justify-center gap-1 rounded border border-cyan-500/20 bg-[#0e1b22] py-2">
            <Swords className="h-3.5 w-3.5 text-orange-300" />
            <span className="text-slate-400">Rival KOs: </span>
            <strong className="text-orange-300">{playerKills}</strong>
          </div>
          <div className="rounded border border-cyan-500/20 bg-[#0e1b22] py-2">
            <span className="text-slate-400">Wildlife: </span>
            <strong className="text-amber-300">{wildlifeKillsMatch}</strong>
          </div>
          <div className="rounded border border-cyan-500/20 bg-[#0e1b22] py-2">
            <span className="text-slate-400">Damage: </span>
            <strong className="text-rose-300">{damageDealt}</strong>
          </div>
          <div className="rounded border border-cyan-500/20 bg-[#0e1b22] py-2">
            <span className="text-slate-400">Hits: </span>
            <strong className="text-amber-300">{hitsLanded}</strong>
          </div>
        </div>

        {matchNewlyUnlocked.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-400/50 bg-amber-500/12 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-amber-300 uppercase">
              <Award className="h-4 w-4" /> New Achievements Unlocked
            </div>
            <div className="flex flex-wrap gap-2">
              {matchNewlyUnlocked.map((id) => {
                const def = ACHIEVEMENTS.find((a) => a.id === id);
                return (
                  <span
                    key={id}
                    className="rounded border border-amber-400/40 bg-[#181408] px-2.5 py-1 text-xs font-bold text-amber-200"
                  >
                    {def?.title ?? id}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-cyan-500/20 bg-[#0e1b22] p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-cyan-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Your Relics ({playerTreasures.length})
            </div>
            {playerTreasures.length === 0 ? (
              <div className="text-xs text-slate-500">No relics collected</div>
            ) : (
              <ul className="space-y-1 text-xs text-slate-200">
                {playerTreasures.map((name, i) => (
                  <li key={`${name}-${i}`}>• {name}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-cyan-500/20 bg-[#0e1b22] p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-rose-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Rival Relics ({aiTreasures.length})
            </div>
            {aiTreasures.length === 0 ? (
              <div className="text-xs text-slate-500">No relics collected</div>
            ) : (
              <ul className="space-y-1 text-xs text-slate-200">
                {aiTreasures.map((name, i) => (
                  <li key={`${name}-${i}`}>• {name}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          {isVictory && (
            <button
              type="button"
              onClick={() => setShowSummary(false)}
              className="flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-lg border border-amber-400/55 bg-[#1b1608] px-4 py-3 text-sm font-extrabold text-amber-300 uppercase hover:bg-[#29200b]"
            >
              <Eye className="h-4 w-4" />
              Victory Scene
            </button>
          )}

          <button
            type="button"
            onClick={restartMatch}
            className="flex flex-1 min-w-[130px] items-center justify-center gap-2 rounded-lg border border-cyan-400/55 bg-[#0e2029] px-4 py-3 text-sm font-extrabold text-cyan-200 uppercase hover:bg-[#152e3a]"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>

          {isVictory && nextWorldConfig && (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                updateSettings({ selectedMap: nextWorldConfig.id });
                startMatch();
              }}
              className="flex flex-1 min-w-[150px] items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#0891b2] to-[#22d3ee] px-4 py-3 text-sm font-extrabold text-slate-950 uppercase shadow-[0_0_20px_rgba(34,211,238,0.3)] hover:brightness-110"
            >
              Next Level · W{nextWorldConfig.worldNumber}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={returnToMainMenu}
            className="flex flex-1 min-w-[130px] items-center justify-center gap-2 rounded-lg border border-white/20 bg-[#0e1b22] px-4 py-3 text-sm font-bold text-slate-100 uppercase hover:bg-[#142731]"
          >
            <Home className="h-4 w-4 text-cyan-300" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
