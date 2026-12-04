import { AIDifficulty, WeaponDef, WeaponId, WeaponRarity } from '@/src/types/game';

export const WEAPON_RARITY_ORDER: WeaponRarity[] = [
  'common',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

export const WEAPON_RARITY_META: Record<
  WeaponRarity,
  {
    label: string;
    color: string;
    bgHex: string;
    borderHex: string;
    badgeClass: string;
    glowCss: string;
  }
> = {
  common: {
    label: 'COMMON',
    color: '#cbd5e1',
    bgHex: '#1e293b',
    borderHex: '#64748b',
    badgeClass: 'border-slate-400/50 bg-slate-500/20 text-slate-200',
    glowCss: '0 0 18px rgba(148,163,184,0.2)',
  },
  rare: {
    label: 'RARE',
    color: '#38bdf8',
    bgHex: '#0c233a',
    borderHex: '#38bdf8',
    badgeClass: 'border-sky-400/60 bg-sky-500/20 text-sky-200',
    glowCss: '0 0 22px rgba(56,189,248,0.28)',
  },
  epic: {
    label: 'EPIC',
    color: '#c084fc',
    bgHex: '#27123c',
    borderHex: '#a855f7',
    badgeClass: 'border-purple-400/65 bg-purple-500/20 text-purple-200',
    glowCss: '0 0 26px rgba(192,132,252,0.34)',
  },
  legendary: {
    label: 'LEGENDARY',
    color: '#fbbf24',
    bgHex: '#332009',
    borderHex: '#f59e0b',
    badgeClass: 'border-amber-400/75 bg-amber-500/20 text-amber-200',
    glowCss: '0 0 30px rgba(251,191,36,0.4)',
  },
  mythic: {
    label: 'MYTHIC',
    color: '#fb7185',
    bgHex: '#350d21',
    borderHex: '#f43f5e',
    badgeClass: 'border-rose-400/80 bg-rose-500/25 text-rose-200',
    glowCss: '0 0 34px rgba(251,113,133,0.48)',
  },
};

export const MAX_WEAPON_UPGRADE = 3;

export const WEAPON_CATALOG: WeaponDef[] = [
  // ── COMMON ───────────────────────────────────────────────
  {
    id: 'wooden_sword',
    name: 'Wooden Sword',
    rarity: 'common',
    kind: 'melee',
    damage: 14,
    attackCooldown: 0.48,
    range: 2.9,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 0,
    upgradeCostBase: 55,
    abilityType: 'none',
    abilityName: 'Training Balance',
    abilityDesc: 'Crisp lightweight swing for beginners.',
    description: 'Balanced carved hardwood training blade. Free starter melee weapon.',
    accentColor: '#b4783c',
  },
  {
    id: 'iron_sword',
    name: 'Iron Sword',
    rarity: 'common',
    kind: 'melee',
    damage: 22,
    attackCooldown: 0.44,
    range: 3.15,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 120,
    upgradeCostBase: 75,
    abilityType: 'none',
    abilityName: 'Tempered Edge',
    abilityDesc: 'Fast steel recovery between strikes.',
    description: 'Tempered expedition broadsword with crisp steel reach and swift recovery.',
    accentColor: '#cbd5e1',
  },

  // ── RARE ─────────────────────────────────────────────────
  {
    id: 'battle_axe',
    name: 'Battle Axe',
    rarity: 'rare',
    kind: 'melee',
    damage: 36,
    attackCooldown: 0.84,
    range: 3.4,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 240,
    upgradeCostBase: 110,
    abilityType: 'cleave_aoe',
    abilityName: 'Wide Cleave',
    abilityDesc: 'Hits multiple nearby foes in a wide heavy arc.',
    description: 'Heavy double-bladed war axe delivering devastating cleaves with solid reach.',
    accentColor: '#f97316',
  },
  {
    id: 'bow',
    name: 'Bow & Arrow',
    rarity: 'rare',
    kind: 'ranged',
    damage: 25,
    attackCooldown: 0.64,
    range: 36,
    projectileSpeed: 40,
    maxAmmo: 22,
    price: 300,
    upgradeCostBase: 115,
    abilityType: 'none',
    abilityName: 'Swift Volley',
    abilityDesc: 'Lightweight recurve draw with high arrow velocity.',
    description: 'Laminated recurve hunting bow firing swift feathered arrows across ravines.',
    accentColor: '#34d399',
  },
  {
    id: 'crossbow',
    name: 'Crossbow',
    rarity: 'rare',
    kind: 'ranged',
    damage: 38,
    attackCooldown: 0.92,
    range: 44,
    projectileSpeed: 52,
    maxAmmo: 16,
    price: 440,
    upgradeCostBase: 140,
    abilityType: 'pierce_crit',
    abilityName: 'Steel Bolt',
    abilityDesc: 'High-velocity piercing bolts deal +15% precision impact.',
    description: 'Precision steel-prod arbalest launching high-velocity armor-piercing bolts.',
    accentColor: '#38bdf8',
  },
  {
    id: 'magic_staff',
    name: 'Magic Staff',
    rarity: 'rare',
    kind: 'ranged',
    damage: 42,
    attackCooldown: 0.8,
    range: 38,
    projectileSpeed: 34,
    maxAmmo: 18,
    price: 560,
    upgradeCostBase: 160,
    abilityType: 'none',
    abilityName: 'Arcane Surge',
    abilityDesc: 'Fires zero-drop arcane orbs over canyons.',
    description: 'Ancient sun-crystal staff channeling glowing arcane energy spheres.',
    accentColor: '#c084fc',
  },

  // ── EPIC ─────────────────────────────────────────────────
  {
    id: 'dragon_slayer_sword',
    name: 'Dragon Slayer Sword',
    rarity: 'epic',
    kind: 'melee',
    damage: 48,
    attackCooldown: 0.62,
    range: 3.9,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 740,
    upgradeCostBase: 210,
    abilityType: 'cleave_aoe',
    abilityName: 'Draconic Cleave',
    abilityDesc: 'Massive sweeping arc splashes 60% shockwave damage to nearby enemies.',
    description: 'Forged from wyrmsteel plates with crimson fuller runes and brutal sweeping reach.',
    accentColor: '#ef4444',
  },
  {
    id: 'shadow_blade',
    name: 'Shadow Blade',
    rarity: 'epic',
    kind: 'melee',
    damage: 42,
    attackCooldown: 0.36,
    range: 3.45,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 820,
    upgradeCostBase: 225,
    abilityType: 'lifesteal',
    abilityName: 'Umbral Siphon',
    abilityDesc: 'Rapid strikes siphon +6 HP back to the wielder on every hit.',
    description: 'Obsidian-edge assassin katana steeped in twilight mist that drains vitality on strike.',
    accentColor: '#a855f7',
  },
  {
    id: 'thunder_axe',
    name: 'Thunder Axe',
    rarity: 'epic',
    kind: 'melee',
    damage: 54,
    attackCooldown: 0.78,
    range: 3.7,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 920,
    upgradeCostBase: 240,
    abilityType: 'chain_lightning',
    abilityName: 'Storm Arc',
    abilityDesc: 'Each strike arcs crackling lightning to a second nearby enemy.',
    description: 'Storm-forged stormcaller great-axe coiled with live copper conductors.',
    accentColor: '#38bdf8',
  },

  // ── LEGENDARY ────────────────────────────────────────────
  {
    id: 'phoenix_bow',
    name: 'Phoenix Bow',
    rarity: 'legendary',
    kind: 'ranged',
    damage: 50,
    attackCooldown: 0.56,
    range: 46,
    projectileSpeed: 54,
    maxAmmo: 24,
    price: 1180,
    upgradeCostBase: 290,
    abilityType: 'burn_aoe',
    abilityName: 'Solar Flare',
    abilityDesc: 'Blazing arrows detonate in a 2.2m solar ember burst on impact.',
    description: 'Winged gold-flame longbow firing searing solar arrows that ignite targets.',
    accentColor: '#fb923c',
  },
  {
    id: 'crystal_crossbow',
    name: 'Crystal Crossbow',
    rarity: 'legendary',
    kind: 'ranged',
    damage: 62,
    attackCooldown: 0.72,
    range: 52,
    projectileSpeed: 64,
    maxAmmo: 20,
    price: 1320,
    upgradeCostBase: 310,
    abilityType: 'pierce_crit',
    abilityName: 'Prism Piercer',
    abilityDesc: 'Hyper-velocity crystal bolts deal +25% bonus armor-shattering damage.',
    description: 'Faceted sapphire arbalest propelling razor-sharp crystal lances at extreme range.',
    accentColor: '#22d3ee',
  },
  {
    id: 'inferno_staff',
    name: 'Inferno Staff',
    rarity: 'legendary',
    kind: 'ranged',
    damage: 66,
    attackCooldown: 0.7,
    range: 46,
    projectileSpeed: 40,
    maxAmmo: 20,
    price: 1480,
    upgradeCostBase: 340,
    abilityType: 'burn_aoe',
    abilityName: 'Magma Nova',
    abilityDesc: 'Molten fireballs erupt on impact, scorching nearby rivals & beasts.',
    description: 'Ancient caldera scepter cradling a caged miniature sun of liquid magma.',
    accentColor: '#f59e0b',
  },
  {
    id: 'lightning_sword',
    name: 'Lightning Sword',
    rarity: 'legendary',
    kind: 'melee',
    damage: 58,
    attackCooldown: 0.4,
    range: 3.8,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 1620,
    upgradeCostBase: 360,
    abilityType: 'chain_lightning',
    abilityName: 'Tempest Discharge',
    abilityDesc: 'High-speed storm slashes discharge chaining thunderbolts across foes.',
    description: 'Serrated sky-steel saber humming with pure ionized stormlight.',
    accentColor: '#60a5fa',
  },
  {
    id: 'royal_guardian_blade',
    name: 'Royal Guardian Blade',
    rarity: 'legendary',
    kind: 'melee',
    damage: 64,
    attackCooldown: 0.48,
    range: 4.0,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 1780,
    upgradeCostBase: 385,
    abilityType: 'cleave_aoe',
    abilityName: 'Sovereign Shockwave',
    abilityDesc: 'Golden shockwave strikes all enemies around the wielder in 3.2m.',
    description: 'Ceremonial gold-and-sapphire greatsword once borne by Citadel Sentinels.',
    accentColor: '#fbbf24',
  },

  // ── MYTHIC ───────────────────────────────────────────────
  {
    id: 'mythic_dragon_spear',
    name: 'Mythic Dragon Spear',
    rarity: 'mythic',
    kind: 'melee',
    damage: 78,
    attackCooldown: 0.46,
    range: 4.75,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 2350,
    upgradeCostBase: 480,
    abilityType: 'pierce_crit',
    abilityName: 'Dragonfang Thrust',
    abilityDesc: 'Extra-long 4.75m reach with +25% piercing critical impact.',
    description: 'Twin-fanged mythic halberd forged from astral dragonbone and starfire.',
    accentColor: '#fb7185',
  },
  {
    id: 'celestial_sword',
    name: 'Celestial Sword',
    rarity: 'mythic',
    kind: 'melee',
    damage: 84,
    attackCooldown: 0.38,
    range: 4.35,
    projectileSpeed: 0,
    maxAmmo: null,
    price: 2850,
    upgradeCostBase: 540,
    abilityType: 'celestial_smite',
    abilityName: 'Astral Convergence',
    abilityDesc: 'Unleashes chaining starlight shockwaves while restoring +8 HP per hit.',
    description: 'Apex starlight blade housing a floating prism core of cosmic resonance.',
    accentColor: '#f472b6',
  },
];

export const WEAPON_MAP: Record<WeaponId, WeaponDef> = WEAPON_CATALOG.reduce(
  (acc, w) => {
    acc[w.id] = w;
    return acc;
  },
  {} as Record<WeaponId, WeaponDef>
);

export function getWeaponDef(id: WeaponId): WeaponDef {
  return WEAPON_MAP[id] ?? WEAPON_CATALOG[0];
}

export function getWeaponUpgradeCost(id: WeaponId, currentLevel: number): number {
  const def = getWeaponDef(id);
  const lvl = Math.max(1, Math.min(MAX_WEAPON_UPGRADE, currentLevel));
  if (lvl >= MAX_WEAPON_UPGRADE) return 0;
  return Math.round(def.upgradeCostBase * (lvl === 1 ? 1.0 : 1.75));
}

export function getEffectiveWeaponDef(id: WeaponId, upgradeLevel = 1): WeaponDef {
  const base = getWeaponDef(id);
  const lvl = Math.max(1, Math.min(MAX_WEAPON_UPGRADE, upgradeLevel));
  if (lvl === 1) return base;
  const dmgMult = lvl === 2 ? 1.18 : 1.38;
  const cdMult = lvl === 2 ? 0.94 : 0.87;
  const rangeBonus = base.kind === 'melee' ? (lvl - 1) * 0.22 : (lvl - 1) * 3.0;
  const ammoBonus = base.maxAmmo !== null ? (lvl - 1) * 4 : null;
  return {
    ...base,
    damage: Math.round(base.damage * dmgMult),
    attackCooldown: Number((base.attackCooldown * cdMult).toFixed(2)),
    range: Number((base.range + rangeBonus).toFixed(2)),
    maxAmmo: ammoBonus !== null && base.maxAmmo !== null ? base.maxAmmo + ammoBonus : null,
  };
}

export function getAIWeaponForDifficulty(diff: AIDifficulty): WeaponId {
  if (diff === 'easy') return 'wooden_sword';
  if (diff === 'normal') return 'iron_sword';
  return 'thunder_axe';
}
