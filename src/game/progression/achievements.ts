import { AchievementDef, PlayerCareerStats } from '@/src/types/game';
import { createDefaultCareerStats, loadSaveData, writeSaveData } from './saveSystem';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_treasure',
    title: 'First Treasure',
    description: 'Claim your very first ancient relic in any expedition.',
  },
  {
    id: 'secret_explorer',
    title: 'Secret Explorer',
    description: 'Discover a hidden secret chamber, underwater cavern, or grotto.',
  },
  {
    id: 'puzzle_master',
    title: 'Puzzle Master',
    description: 'Solve an ancient stone mechanism to unlock a sealed relic.',
  },
  {
    id: 'legendary_hunter',
    title: 'Legendary Hunter',
    description: 'Collect a Legendary-rarity treasure chest or artifact.',
  },
  {
    id: 'speed_collector',
    title: 'Speed Collector',
    description: 'Win a competitive expedition in under 2 minutes 30 seconds.',
  },
  {
    id: 'jungle_champion',
    title: 'Wild Kingdoms Champion',
    description: 'Defeat the AI rival on Hard difficulty.',
  },
  {
    id: 'wildlife_survivor',
    title: 'Apex Hunter',
    description: 'Defeat 5 dangerous wild predators across the kingdoms.',
  },
  {
    id: 'world_conqueror',
    title: 'Kingdom Conqueror',
    description: 'Unlock all 5 Wild Kingdoms realms through victory.',
  },
];

export function createDefaultStats(): PlayerCareerStats {
  return createDefaultCareerStats();
}

export function loadCareerStats(): PlayerCareerStats {
  return loadSaveData().careerStats;
}

export function saveCareerStats(stats: PlayerCareerStats): void {
  const save = loadSaveData();
  writeSaveData({
    ...save,
    hasExistingSave: true,
    careerStats: stats,
  });
}
