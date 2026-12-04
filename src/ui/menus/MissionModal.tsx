import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ScrollText,
  Compass,
  Swords,
  Gem,
  Trophy,
  Keyboard,
  Mouse,
  Zap,
  Shield,
  Waves,
  Eye,
  ShoppingBag,
  Sparkles,
  KeyRound,
  Crown,
  MapPin,
  Footprints,
  ArrowUp,
  Layers,
} from 'lucide-react';
import { useGameStore } from '@/src/game/store/useGameStore';
import { WORLD_MAPS } from '@/src/game/worlds/worldConfigs';
import { TreasureRarity, TreasureRuntime } from '@/src/types/game';
import { soundEngine } from '@/src/audio/soundEngine';
import { getHowToPlaySnapshots, HowToPlayKind } from '@/src/utils/howToPlaySnapshots';
import { formatKeyCode } from '@/src/game/input/useInput';

type HowToPlayTab = 'controls' | 'guide';

interface RelicCatalogEntry {
  id: string;
  name: string;
  shape: TreasureRuntime['shape'];
  rarity: TreasureRarity;
  points: number;
  coins: number;
  accent: string;
  isChest?: boolean;
  location: string;
  howToGet: string;
}

const RELIC_CATALOG: RelicCatalogEntry[] = [
  {
    id: 'treasure-idol',
    name: 'Emerald Idol',
    shape: 'idol',
    rarity: 'common',
    points: 1,
    coins: 10,
    accent: '#34d399',
    location: 'Southern Overlook Shrine',
    howToGet: 'Follow the trail south of camp past the Emerald Viper and press [E].',
  },
  {
    id: 'treasure-relic',
    name: 'Canyon Scepter',
    shape: 'relic',
    rarity: 'common',
    points: 1,
    coins: 10,
    accent: '#2dd4bf',
    location: 'Eastern Canyon Rim Shrine',
    howToGet: 'Cross the suspension bridge or zip-line down from the Mountain Peak.',
  },
  {
    id: 'treasure-crown',
    name: 'Golden Crown',
    shape: 'crown',
    rarity: 'rare',
    points: 2,
    coins: 20,
    accent: '#38bdf8',
    location: 'Northwest Sunken Plaza',
    howToGet: 'Sneak past or defeat the Razorback Wild Boar patrolling the ruins.',
  },
  {
    id: 'treasure-compass',
    name: 'Star Astrolabe',
    shape: 'compass',
    rarity: 'rare',
    points: 2,
    coins: 20,
    accent: '#60a5fa',
    location: 'Northeast Watchtower Ruins',
    howToGet: 'Climb the Watchtower ruin steps or glide across from the peak zip-line to claim the relic.',
  },
  {
    id: 'treasure-medallion',
    name: "King's Medallion",
    shape: 'medallion',
    rarity: 'rare',
    points: 2,
    coins: 20,
    accent: '#facc15',
    location: 'Eastern Mountain Peak',
    howToGet: 'Scale the cliff climb wall or mountain ramp while dodging the Highland Eagle.',
  },
  {
    id: 'treasure-diamond',
    name: 'Royal Diamond Chest',
    shape: 'diamond',
    rarity: 'epic',
    points: 3,
    coins: 35,
    accent: '#c084fc',
    isChest: true,
    location: 'Whispering Grove Ruins',
    howToGet: 'Interact [E] with the Stone Glyph Dial and align the inscribed glyphs.',
  },
  {
    id: 'treasure-skull',
    name: 'Crystal Skull',
    shape: 'skull',
    rarity: 'epic',
    points: 3,
    coins: 35,
    accent: '#a855f7',
    location: 'Crystal Waterfall Grotto',
    howToGet: 'Explore behind the northern river mist boulders to reveal the hidden grotto.',
  },
  {
    id: 'treasure-underwater',
    name: 'Sunken Pearl Chest',
    shape: 'diamond',
    rarity: 'epic',
    points: 3,
    coins: 35,
    accent: '#22d3ee',
    isChest: true,
    location: 'Deep Riverbed Pool (or Caldera Bank)',
    howToGet: 'Swim to the glowing river pool and hold [Q] to dive underwater before O2 runs out.',
  },
  {
    id: 'treasure-underground-cave',
    name: 'Abyssal Chalice',
    shape: 'idol',
    rarity: 'epic',
    points: 3,
    coins: 35,
    accent: '#818cf8',
    location: 'Northern Waterfall Bank',
    howToGet: 'Follow the northern river bank up toward the waterfall basin ledge and claim it [E].',
  },
  {
    id: 'treasure-ruby',
    name: 'Sun Altar Ruby Chest',
    shape: 'ruby',
    rarity: 'legendary',
    points: 5,
    coins: 60,
    accent: '#fbbf24',
    isChest: true,
    location: 'Grand Temple Summit',
    howToGet: 'Climb the Grand Temple steps or vine wall and solve the Astral Altar Seal [E].',
  },
  {
    id: 'treasure-underground-vault',
    name: 'Sovereign Vault Chest',
    shape: 'crown',
    rarity: 'legendary',
    points: 5,
    coins: 60,
    accent: '#f59e0b',
    isChest: true,
    location: 'Hidden Relic Sanctuary',
    howToGet: 'Explore the standing stone sanctuary clearing in the outer jungle trails to claim it!',
  },
  {
    id: 'treasure-guardian',
    name: 'Guardian Heart Chest',
    shape: 'crown',
    rarity: 'mythic',
    points: 6,
    coins: 100,
    accent: '#fb7185',
    isChest: true,
    location: 'Sanctum Guardian Arena (Mythic in Ancient Kingdom)',
    howToGet: 'Defeat the armored Sanctum Guardian Boss in combat to break the chest seal (+90 Coins).',
  },
  {
    id: 'treasure-event-bonus',
    name: 'Celestial Golden Chest',
    shape: 'crown',
    rarity: 'legendary',
    points: 4,
    coins: 60,
    accent: '#fde047',
    isChest: true,
    location: 'Near Central Suspension Bridge',
    howToGet: 'Appears temporarily during Golden Surge world events — race the AI Rival to claim it!',
  },
];

const RARITY_COLOR: Record<TreasureRarity, string> = {
  common: '#34d399',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#fbbf24',
  mythic: '#fb7185',
};

const Keycap: React.FC<{ label: string; wide?: boolean }> = ({ label, wide }) => (
  <span
    className={`inline-flex items-center justify-center rounded-md border border-cyan-300/45 bg-gradient-to-b from-[#172833] to-[#0b161d] font-mono text-[11px] font-extrabold text-cyan-100 shadow-[0_2px_0_rgba(8,145,178,0.6)] ${
      wide ? 'px-2.5 py-1' : 'h-7 min-w-[28px] px-1.5'
    }`}
  >
    {label}
  </span>
);

const RelicArtwork: React.FC<{
  id: string;
  shape: TreasureRuntime['shape'];
  accent: string;
  isChest?: boolean;
}> = ({ id, shape, accent, isChest }) => {
  const gradId = `rg-${id}`;
  const glowId = `gg-${id}`;

  return (
    <svg viewBox="0 0 96 96" className="h-20 w-20 shrink-0" aria-hidden="true">
      <defs>
        <radialGradient id={glowId} cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
          <stop offset="65%" stopColor={accent} stopOpacity="0.12" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="35%" stopColor={accent} stopOpacity="1" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <circle cx="48" cy="46" r="42" fill={`url(#${glowId})`} />
      <ellipse cx="48" cy="80" rx="26" ry="6" fill="#0f1b24" stroke={accent} strokeOpacity="0.55" strokeWidth="1.4" />
      <path d="M30 78 L34 71 L62 71 L66 78 Z" fill="#172733" stroke={accent} strokeOpacity="0.4" strokeWidth="1.2" />
      {isChest && (
        <g>
          <rect x="23" y="47" width="50" height="25" rx="4" fill="#3b2616" stroke="#fbbf24" strokeWidth="1.8" />
          <path d="M23 51 C23 39, 73 39, 73 51 Z" fill="#52351e" stroke="#fbbf24" strokeWidth="1.8" />
          <rect x="33" y="46" width="5" height="26" fill="#d97706" />
          <rect x="58" y="46" width="5" height="26" fill="#d97706" />
          <rect x="44" y="51" width="8" height="9" rx="1.5" fill="#fef08a" stroke="#92400e" strokeWidth="1.2" />
        </g>
      )}
      {shape === 'crown' && (
        <g transform={isChest ? 'translate(0, -17) scale(0.84) translate(9, 6)' : ''}>
          <path d="M20 62 L15 32 L32 45 L48 22 L64 45 L81 32 L76 62 Z" fill={`url(#${gradId})`} stroke="#fef3c7" strokeWidth="2" strokeLinejoin="round" />
          <rect x="20" y="62" width="56" height="8" rx="2" fill={accent} stroke="#fef3c7" strokeWidth="1.6" />
          <circle cx="48" cy="21" r="4" fill="#fef08a" />
          <polygon points="48,41 54,49 48,57 42,49" fill="#ef4444" stroke="#ffffff" strokeWidth="1" />
        </g>
      )}
      {shape === 'diamond' && (
        <g transform={isChest ? 'translate(0, -18) scale(0.8) translate(12, 8)' : ''}>
          <polygon points="48,16 74,40 48,70 22,40" fill={`url(#${gradId})`} stroke="#e0f2fe" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="48,16 61,40 48,70 35,40" fill="#ffffff" fillOpacity="0.24" />
        </g>
      )}
      {shape === 'ruby' && (
        <g transform={isChest ? 'translate(0, -18) scale(0.82) translate(10, 7)' : ''}>
          <polygon points="32,20 64,20 77,39 48,70 19,39" fill="#dc2626" stroke="#fde68a" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="37,26 59,26 67,39 48,61 29,39" fill="#fb7185" fillOpacity="0.65" />
        </g>
      )}
      {shape === 'skull' && (
        <g>
          <path d="M48 18 C31 18 22 30 22 44 C22 53 27 60 34 64 L34 71 L62 71 L62 64 C69 60 74 53 74 44 C74 30 65 18 48 18 Z" fill={`url(#${gradId})`} stroke="#f3e8ff" strokeWidth="2" />
          <circle cx="38" cy="45" r="6" fill="#1e1030" />
          <circle cx="58" cy="45" r="6" fill="#1e1030" />
        </g>
      )}
      {shape === 'compass' && (
        <g>
          <circle cx="48" cy="44" r="24" fill="#0f2537" stroke="#bae6fd" strokeWidth="2.5" />
          <polygon points="48,22 53,44 48,66 43,44" fill="#fef08a" />
          <polygon points="26,44 48,39 70,44 48,49" fill={accent} />
        </g>
      )}
      {shape === 'medallion' && (
        <g>
          <circle cx="48" cy="44" r="23" fill={`url(#${gradId})`} stroke="#fef08a" strokeWidth="2.5" />
          <polygon points="48,28 53,39 65,44 53,49 48,60 43,49 31,44 43,39" fill="#fef9c3" />
        </g>
      )}
      {shape === 'idol' && (
        <g>
          <path d="M32 22 L64 22 L69 34 L27 34 Z" fill={`url(#${gradId})`} stroke="#d1fae5" strokeWidth="1.8" />
          <rect x="30" y="34" width="36" height="34" rx="4" fill={`url(#${gradId})`} stroke="#d1fae5" strokeWidth="1.8" />
        </g>
      )}
      {shape === 'relic' && (
        <g>
          <rect x="44" y="36" width="8" height="34" rx="3" fill="#ca8a04" stroke="#fef08a" strokeWidth="1.6" />
          <polygon points="48,14 64,29 48,44 32,29" fill={`url(#${gradId})`} stroke="#d1fae5" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
};

const FieldSceneImage: React.FC<{
  kind: HowToPlayKind;
  src: string;
  alt: string;
  badge: string;
}> = ({ src, alt, badge }) => (
  <div className="relative h-36 w-full overflow-hidden rounded-lg border border-cyan-500/35 bg-[#07131a] shadow-inner">
    {src && <img src={src} alt={alt} className="h-full w-full object-cover" draggable={false} />}
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/35 to-transparent px-3 py-1.5">
      <span className="font-mono text-[10px] font-extrabold tracking-wider text-amber-300 uppercase drop-shadow">
        {badge}
      </span>
    </div>
  </div>
);

export const MissionModal: React.FC = () => {
  const activeMenuModal = useGameStore((s) => s.activeMenuModal);
  const setMenuModal = useGameStore((s) => s.setMenuModal);
  const settings = useGameStore((s) => s.settings);
  const selectedMap = settings.selectedMap;
  const customization = useGameStore((s) => s.customization);
  const unlockedWorlds = useGameStore((s) => s.unlockedWorlds);
  const kb = settings.keyBindings;

  const [tab, setTab] = useState<HowToPlayTab>('guide');
  const [rarityFilter, setRarityFilter] = useState<'all' | TreasureRarity>('all');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeMenuModal === 'mission') {
      setTab('guide');
      scrollRef.current?.scrollTo({ top: 0 });
    }
  }, [activeMenuModal]);

  const snapshots = useMemo(() => {
    if (activeMenuModal !== 'mission') return null;
    return getHowToPlaySnapshots(customization, selectedMap);
  }, [activeMenuModal, customization, selectedMap]);

  if (activeMenuModal !== 'mission') return null;

  const worldCfg = WORLD_MAPS[selectedMap].config;

  const switchTab = (next: HowToPlayTab) => {
    soundEngine.playPuzzleClick(false);
    setTab(next);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredRelics =
    rarityFilter === 'all'
      ? RELIC_CATALOG
      : RELIC_CATALOG.filter((r) => r.rarity === rarityFilter);

  const controlsList = [
    {
      title: 'MOVEMENT',
      keys: [formatKeyCode(kb.forward), formatKeyCode(kb.left), formatKeyCode(kb.backward), formatKeyCode(kb.right)],
      desc: 'Move freely in all directions across terrain, ruins, bridges, and caves.',
      icon: Footprints,
      demo: (
        <div className="grid grid-cols-3 gap-1 w-20 mx-auto">
          <div />
          <Keycap label={formatKeyCode(kb.forward)} />
          <div />
          <Keycap label={formatKeyCode(kb.left)} />
          <Keycap label={formatKeyCode(kb.backward)} />
          <Keycap label={formatKeyCode(kb.right)} />
        </div>
      ),
    },
    {
      title: 'SPRINT',
      keys: [formatKeyCode(kb.sprint)],
      desc: 'Hold to sprint faster across open trails and outpace the Rival.',
      icon: Zap,
      demo: (
        <div className="flex items-center justify-center gap-2">
          <Keycap label="SHIFT" wide />
          <span className="animate-demo-dash font-mono text-xs font-extrabold text-cyan-300">
            {'>>>'}
          </span>
        </div>
      ),
    },
    {
      title: 'JUMP & CLIMB',
      keys: [formatKeyCode(kb.jump)],
      desc: 'Leap across rocky canyon ledges, scale vine walls, and hurdle obstacles.',
      icon: ArrowUp,
      demo: (
        <div className="flex items-center justify-center gap-2.5">
          <Keycap label="SPACE" wide />
          <div className="animate-demo-jump h-5 w-5 rounded-full border border-cyan-300 bg-cyan-400/25 flex items-center justify-center">
            <ArrowUp className="h-3.5 w-3.5 text-cyan-200" />
          </div>
        </div>
      ),
    },
    {
      title: 'CROUCH STEALTH',
      keys: [formatKeyCode(kb.crouch), 'Ctrl'],
      desc: 'Lower your stance to sneak quietly past dangerous predators and reduce wildlife aggro.',
      icon: Layers,
      demo: (
        <div className="flex items-center justify-center gap-2">
          <Keycap label={formatKeyCode(kb.crouch)} />
          <span className="text-[10px] text-slate-400">/</span>
          <Keycap label="CTRL" wide />
        </div>
      ),
    },
    {
      title: 'DODGE ROLL',
      keys: ['R', 'Right Click'],
      desc: 'Perform a quick evasive dash roll with brief invulnerability frames in combat.',
      icon: Shield,
      demo: (
        <div className="flex items-center justify-center gap-2">
          <Keycap label="R" />
          <span className="text-[10px] text-slate-400">/</span>
          <Keycap label="RMB" wide />
          <span className="animate-demo-dash h-3 w-3 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" />
        </div>
      ),
    },
    {
      title: 'SWIM & DIVE',
      keys: [formatKeyCode(kb.dive)],
      desc: 'Hold while in deep water pools to dive underneath for sunken pearl chests (watch O2).',
      icon: Waves,
      demo: (
        <div className="flex items-center justify-center gap-2">
          <Keycap label={formatKeyCode(kb.dive)} />
          <Waves className="h-5 w-5 text-sky-300 animate-demo-jump" />
        </div>
      ),
    },
    {
      title: 'INTERACT & PUZZLES',
      keys: [formatKeyCode(kb.interact)],
      desc: 'Claim treasure chests, solve ancient glyph puzzles, and ride zip-lines across kingdoms.',
      icon: KeyRound,
      demo: (
        <div className="flex items-center justify-center gap-2">
          <Keycap label={formatKeyCode(kb.interact)} />
          <Sparkles className="h-5 w-5 text-amber-300" />
        </div>
      ),
    },
    {
      title: 'WEAPON SWITCHING',
      keys: ['1–9', 'Tab'],
      desc: 'Instantly switch between owned swords, axes, bows, crossbows, staves, and mythic weapons.',
      icon: Swords,
      demo: (
        <div className="flex items-center justify-center gap-1.5">
          <Keycap label="1-9" wide />
          <Keycap label="TAB" wide />
        </div>
      ),
    },
    {
      title: 'WEAPON SHOP',
      keys: [formatKeyCode(kb.shop)],
      desc: 'Open the Armory while inside your Camp Safe Zone to buy, equip, and upgrade weapons.',
      icon: ShoppingBag,
      demo: (
        <div className="flex items-center justify-center gap-2">
          <Keycap label={formatKeyCode(kb.shop)} />
          <ShoppingBag className="h-5 w-5 text-amber-300" />
        </div>
      ),
    },
    {
      title: 'FOCUS SCANNER',
      keys: ['V'],
      desc: 'Emit a 3D sonar pulse illuminating nearby relics and treasure sky-beams across the map.',
      icon: Eye,
      demo: (
        <div className="relative flex items-center justify-center gap-2">
          <Keycap label="V" />
          <div className="relative flex h-6 w-6 items-center justify-center">
            <span className="animate-demo-sonar absolute inset-0 rounded-full border border-cyan-300" />
            <Eye className="h-3.5 w-3.5 text-cyan-300" />
          </div>
        </div>
      ),
    },
    {
      title: 'MOUSE CAMERA & ATTACK',
      keys: ['Mouse Move', 'Left Click', 'Scroll'],
      desc: 'Move mouse to rotate 3rd-person camera, Scroll to zoom distance, Left-Click (or F) to attack.',
      icon: Mouse,
      demo: (
        <div className="flex items-center justify-center gap-2">
          <Mouse className="h-5 w-5 text-cyan-300" />
          <Keycap label="LMB / F" wide />
        </div>
      ),
    },
  ];

  const gameplayTopics = [
    {
      num: '01',
      title: 'Explore the 5 Kingdoms',
      icon: Compass,
      accent: 'text-cyan-300 border-cyan-400/35',
      text: 'Navigate jungles, desert pyramids, frozen peaks, volcanic calderas, and the ancient citadel using your top Compass Ribbon and Radar Mini-Map.',
    },
    {
      num: '02',
      title: 'Find & Collect Treasures',
      icon: Gem,
      accent: 'text-emerald-300 border-emerald-400/35',
      text: 'Spot rising magical particles, rotating rune crystals, and sky beams. Press [V] to fire your Focus Scanner and illuminate relics across the kingdom.',
    },
    {
      num: '03',
      title: 'Treasure Points & Coins',
      icon: Trophy,
      accent: 'text-amber-300 border-amber-400/35',
      text: 'Common (+1 pt / 10c), Rare (+2 pts / 20c), Epic (+3 pts / 35c), Legendary (+5 pts / 60c), and Mythic (+6 pts / 100c). Watch coins fly straight to your HUD!',
    },
    {
      num: '04',
      title: 'Fight the Armed AI Rival',
      icon: Swords,
      accent: 'text-rose-300 border-rose-400/35',
      text: 'The AI Rival hunts relics, solves puzzles, and attacks you. Strike with Left-Click / [F], dodge with [R], and knock them out to earn bonus coins & delay them.',
    },
    {
      num: '05',
      title: 'Buy & Upgrade Weapons',
      icon: ShoppingBag,
      accent: 'text-amber-300 border-amber-400/35',
      text: 'Visit Camp Safe Zone ([B]) to browse Common to Mythic weapons—unlock special Lifesteal, Chain Lightning, Cleave, Burn, and Celestial Smite powers up to Lv 3.',
    },
    {
      num: '06',
      title: 'Bridges, River Fords & Zip-Lines',
      icon: MapPin,
      accent: 'text-sky-300 border-sky-400/35',
      text: 'Cross the guarded suspension bridge, ford shallow river crossings, climb cliff vine walls, and press [E] to glide along Zip-Lines.',
    },
    {
      num: '07',
      title: 'Discover Secret Locations',
      icon: Eye,
      accent: 'text-purple-300 border-purple-400/35',
      text: 'Follow cliff mists to the Crystal Grotto, explore the northern Waterfall Bank, or seek out the Hidden Relic Sanctuary among ancient trails.',
    },
    {
      num: '08',
      title: 'Complete Ancient Puzzles',
      icon: KeyRound,
      accent: 'text-indigo-300 border-indigo-400/35',
      text: 'Press [E] at Glowing Ring Pedestals to align randomized Glyph Dials and Astral Sequences to unseal high-value Epic & Legendary chests.',
    },
    {
      num: '09',
      title: 'Race to the Target Score',
      icon: Crown,
      accent: 'text-amber-300 border-amber-400/45',
      text: `Be the first explorer to reach ${worldCfg.winningScoreTarget} treasure points—or hold the highest score when the expedition timer runs out—to claim victory!`,
    },
    {
      num: '10',
      title: 'Win & Unlock New Worlds',
      icon: Sparkles,
      accent: 'text-emerald-300 border-emerald-400/45',
      text: `Reaching ${worldCfg.winningScoreTarget} points first wins the match immediately, awards bonus Coin payouts, boosts Explorer Career Rank, and unlocks the next Kingdom stage.`,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 select-none">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl border border-cyan-400/55 bg-[#081217] text-slate-100 shadow-2xl animate-modal-enter">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/25 px-6 py-4">
          <div className="flex items-center gap-3">
            <ScrollText className="h-6 w-6 text-cyan-300" />
            <div>
              <h2 className="font-hud-display text-2xl font-bold tracking-wide text-amber-300 uppercase">
                HOW TO PLAY
              </h2>
              <div className="text-xs text-slate-400">
                World {worldCfg.worldNumber}: {worldCfg.title} · Target {worldCfg.winningScoreTarget} pts · {unlockedWorlds.length}/5 Kingdoms Unlocked
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Exactly Two Main Options: 1. How to Play the Game, 2. Controls */}
            <div className="flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-[#0b1820] p-1">
              <button
                type="button"
                onClick={() => switchTab('guide')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-extrabold uppercase tracking-wide transition ${
                  tab === 'guide'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                HOW TO PLAY THE GAME
              </button>
              <button
                type="button"
                onClick={() => switchTab('controls')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-extrabold uppercase tracking-wide transition ${
                  tab === 'controls'
                    ? 'bg-cyan-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Keyboard className="h-3.5 w-3.5" />
                CONTROLS
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMenuModal('none')}
              className="rounded-lg border border-white/15 bg-[#0d1c24] p-2 text-slate-300 hover:border-cyan-400/60 hover:text-white"
              aria-label="Close How To Play"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div ref={scrollRef} className="overflow-y-auto p-6 space-y-6">
          {tab === 'controls' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <Keyboard className="h-4 w-4 text-cyan-300" />
                  <h3 className="font-hud-display text-lg font-bold text-white uppercase">
                    Controls &amp; Visual Keybinds
                  </h3>
                </div>
                <span className="text-xs font-medium text-cyan-300">
                  Interactive Action Previews
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {controlsList.map((ctrl) => {
                  const Icon = ctrl.icon;
                  return (
                    <div
                      key={ctrl.title}
                      className="flex flex-col justify-between rounded-xl border border-cyan-500/25 bg-[#0c1820] p-4 transition hover:border-cyan-400/60"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wider text-amber-300 uppercase">
                            <Icon className="h-4 w-4 text-cyan-300" />
                            {ctrl.title}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-300">
                          {ctrl.desc}
                        </p>
                      </div>

                      <div className="mt-3 rounded-lg border border-white/10 bg-[#071117] px-3 py-2.5">
                        {ctrl.demo}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {tab === 'guide' && (
            <div className="space-y-7">
              {/* Real In-Game Illustrated Field Previews */}
              <section className="space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <Compass className="h-4 w-4 text-amber-300" />
                    <h3 className="font-hud-display text-lg font-bold text-white uppercase">
                      Live Kingdom Expeditions Overview
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-cyan-300">
                    In-Game Visual Snapshots
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-cyan-500/25 bg-[#0c1820] p-3.5 space-y-2">
                    <FieldSceneImage
                      kind="race"
                      src={snapshots?.race ?? ''}
                      alt="Explorer and Rival racing toward a glowing Golden Relic Chest"
                      badge={`FIRST TO ${worldCfg.winningScoreTarget} PTS WINS`}
                    />
                    <div className="text-xs leading-relaxed text-slate-300">
                      Race the armed AI Rival across the kingdom—the first explorer to reach <strong className="text-amber-300">{worldCfg.winningScoreTarget} pts</strong> wins the match and unlocks the next world!
                    </div>
                  </div>
                  <div className="rounded-xl border border-cyan-500/25 bg-[#0c1820] p-3.5 space-y-2">
                    <FieldSceneImage
                      kind="explore"
                      src={snapshots?.explore ?? ''}
                      alt="Explorer riding a zip-line across the river toward the Grand Temple and Sunken Chest"
                      badge="BRIDGES · RIVER FORDS · ZIP-LINES · DIVING"
                    />
                    <div className="text-xs leading-relaxed text-slate-300">
                      Traverse canyon bridges, shallow river fords, climbing vine walls, zip-lines (<strong className="text-white">E</strong>), and deep dive pools (<strong className="text-white">Q</strong>) for sunken chests.
                    </div>
                  </div>
                  <div className="rounded-xl border border-cyan-500/25 bg-[#0c1820] p-3.5 space-y-2">
                    <FieldSceneImage
                      kind="combat"
                      src={snapshots?.combat ?? ''}
                      alt="Explorer swinging Relic Blade against the Sanctum Guardian Sentinel"
                      badge="16 WEAPONS · UPGRADES · GUARDIAN BOSSES"
                    />
                    <div className="text-xs leading-relaxed text-slate-300">
                      Master 16 swords, bows, axes, and staves across Common to Mythic tiers. Upgrade weapons at Camp (<strong className="text-white">B</strong>) and dodge enemy strikes (<strong className="text-white">R</strong>).
                    </div>
                  </div>
                  <div className="rounded-xl border border-cyan-500/25 bg-[#0c1820] p-3.5 space-y-2">
                    <FieldSceneImage
                      kind="storm"
                      src={snapshots?.storm ?? ''}
                      alt="Rainstorm with Apex Tiger and glowing Golden Surge Chest near bridge"
                      badge="WEATHER EVENTS · WILDLIFE · GOLDEN SURGE"
                    />
                    <div className="text-xs leading-relaxed text-slate-300">
                      Adapt to dynamic storms, snow squalls, eruptions, and eclipses—race the Rival for bonus <strong className="text-amber-300">Golden Surge</strong> chests!
                    </div>
                  </div>
                </div>
              </section>

              {/* Step-by-Step 10 Gameplay Mechanics */}
              <section className="space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-300" />
                    <h3 className="font-hud-display text-lg font-bold text-white uppercase">
                      How to Play the Game — Step by Step
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {gameplayTopics.map((topic) => {
                    const Icon = topic.icon;
                    return (
                      <div
                        key={topic.num}
                        className={`rounded-xl border bg-[#0c1820] p-3.5 transition hover:brightness-110 ${topic.accent}`}
                      >
                        <div className="flex items-center gap-2 text-sm font-extrabold uppercase">
                          <span className="rounded bg-black/45 px-1.5 py-0.5 font-mono text-[11px]">
                            {topic.num}
                          </span>
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{topic.title}</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                          {topic.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Treasures & Relics Reference Codex */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <Gem className="h-4 w-4 text-amber-300" />
                    <h3 className="font-hud-display text-lg font-bold text-white uppercase">
                      Relic &amp; Treasure Gallery ({RELIC_CATALOG.length})
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-[#0c1920] p-1">
                    {(['all', 'common', 'rare', 'epic', 'legendary', 'mythic'] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => {
                          soundEngine.playPuzzleClick(false);
                          setRarityFilter(tier);
                        }}
                        className={`rounded px-2.5 py-1 text-[11px] font-bold uppercase transition ${
                          rarityFilter === tier
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredRelics.map((relic) => {
                    const rarityColor = RARITY_COLOR[relic.rarity];
                    return (
                      <div
                        key={relic.id}
                        className="flex items-center gap-3 rounded-xl border border-white/12 bg-[#0c1820] p-3 transition hover:border-cyan-400/50"
                      >
                        <RelicArtwork
                          id={relic.id}
                          shape={relic.shape}
                          accent={relic.accent}
                          isChest={relic.isChest}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-extrabold text-white truncate">
                            {relic.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-bold tabular-nums">
                            <span style={{ color: rarityColor }} className="uppercase">
                              {relic.rarity}
                            </span>
                            <span className="text-white/25">·</span>
                            <span className="text-cyan-300">+{relic.points} pts</span>
                            <span className="text-white/25">·</span>
                            <span className="text-amber-300">+{relic.coins}c</span>
                          </div>
                          <div className="mt-1 text-[11px] font-semibold text-cyan-200/90">
                            {relic.location}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                            {relic.howToGet}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-cyan-500/20 px-6 py-3.5">
          <span className="text-xs text-slate-400">
            Tip: Press <strong className="text-cyan-300">V</strong> for Focus Pulse in-game to highlight nearby relics and sky-beams.
          </span>
          <button
            type="button"
            onClick={() => setMenuModal('none')}
            className="rounded-lg bg-cyan-400 px-5 py-2 text-xs font-extrabold text-slate-950 uppercase hover:bg-cyan-300"
          >
            GOT IT
          </button>
        </div>
      </div>
    </div>
  );
};

