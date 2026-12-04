import { KeyBindings, TutorialStageId } from '@/src/types/game';
import { formatKeyCode } from '@/src/game/input/useInput';

export interface TutorialStepDef {
  id: string;
  label: (kb: KeyBindings) => string;
  check: (ctx: TutorialEvalContext) => boolean;
}

export interface TutorialStageDef {
  id: TutorialStageId;
  title: string;
  summary: string;
  steps: TutorialStepDef[];
}

export interface TutorialEvalContext {
  flags: {
    moved: boolean;
    sprinted: boolean;
    jumped: boolean;
    crouched: boolean;
    swam: boolean;
    dived: boolean;
    climbed: boolean;
    zipped: boolean;
    attacked: boolean;
    collectedTreasure: boolean;
    usedDetector: boolean;
  };
  playerTreasuresCount: number;
  playerScore: number;
  hitsLanded: number;
  activeMenuModal: string;
  discoveredSecretsCount: number;
  solvedPuzzlesCount: number;
  wildlifeKillsMatch: number;
  activePowerUpType: string | null;
  checklist: Record<string, boolean>;
}

export const TUTORIAL_STAGES: TutorialStageDef[] = [
  {
    id: 1,
    title: 'Movement, Stealth & Camera',
    summary: 'Master third-person exploration, sprint pacing, jumping, and crouch stealth.',
    steps: [
      {
        id: 'move',
        label: (kb) =>
          `Move with [${formatKeyCode(kb.forward)}/${formatKeyCode(kb.left)}/${formatKeyCode(kb.backward)}/${formatKeyCode(kb.right)}] & orbit with Mouse`,
        check: (c) => c.flags.moved || Boolean(c.checklist.move),
      },
      {
        id: 'sprint',
        label: (kb) => `Hold [${formatKeyCode(kb.sprint)}] to Sprint across trails`,
        check: (c) => c.flags.sprinted || Boolean(c.checklist.sprint),
      },
      {
        id: 'jump',
        label: (kb) => `Press [${formatKeyCode(kb.jump)}] to Jump over roots & gaps`,
        check: (c) => c.flags.jumped || Boolean(c.checklist.jump),
      },
      {
        id: 'crouch',
        label: (kb) => `Hold [${formatKeyCode(kb.crouch)}] to Crouch (reduces wildlife detection!)`,
        check: (c) => c.flags.crouched || Boolean(c.checklist.crouch),
      },
    ],
  },
  {
    id: 2,
    title: 'River Swimming & Treasure Hunting',
    summary: 'Cross the jungle river, pick up field power-ups, and claim glowing relics.',
    steps: [
      {
        id: 'swim',
        label: () => 'Enter the river water to Swim',
        check: (c) => c.flags.swam || Boolean(c.checklist.swim),
      },
      {
        id: 'powerup',
        label: () => 'Collect a Speed, Shield, or Treasure Detector orb',
        check: (c) =>
          c.flags.usedDetector || c.activePowerUpType !== null || Boolean(c.checklist.powerup),
      },
      {
        id: 'treasure',
        label: (kb) => `Approach a glowing Treasure & press [${formatKeyCode(kb.interact)}] to claim it`,
        check: (c) =>
          c.flags.collectedTreasure || c.playerTreasuresCount > 0 || Boolean(c.checklist.treasure),
      },
    ],
  },
  {
    id: 3,
    title: 'Weapons, Combat & Armory Shop',
    summary: 'Wield melee & ranged weapons, spar with targets, and browse the Camp Weapon Shop.',
    steps: [
      {
        id: 'attack',
        label: (kb) => `Press [${formatKeyCode(kb.attack)}] or Left-Click to swing your weapon`,
        check: (c) => c.flags.attacked || Boolean(c.checklist.attack),
      },
      {
        id: 'hit',
        label: () => 'Land a hit on a Wild Animal, Guardian, or the Rival',
        check: (c) => c.hitsLanded > 0 || c.wildlifeKillsMatch > 0 || Boolean(c.checklist.hit),
      },
      {
        id: 'shop',
        label: (kb) => `Return to Camp Safe Zone & press [${formatKeyCode(kb.shop)}] to open Weapon Shop`,
        check: (c) => c.activeMenuModal === 'shop' || Boolean(c.checklist.shop),
      },
    ],
  },
  {
    id: 4,
    title: 'Zip-Lines & Deep Diving',
    summary: 'Traverse high cliffs with ropes & zip-lines, and dive deep for submerged relics.',
    steps: [
      {
        id: 'zipline',
        label: (kb) => `Approach a Zip-Line post & press [${formatKeyCode(kb.interact)}] to glide`,
        check: (c) => c.flags.zipped || Boolean(c.checklist.zipline),
      },
      {
        id: 'dive',
        label: (kb) => `While swimming, hold [${formatKeyCode(kb.dive)}] to Dive underwater (watch Oxygen!)`,
        check: (c) => c.flags.dived || Boolean(c.checklist.dive),
      },
    ],
  },
  {
    id: 5,
    title: 'Secrets, Puzzles & Apex Wildlife',
    summary: 'Discover hidden shrines, crack ancient puzzles, and survive dangerous wildlife.',
    steps: [
      {
        id: 'secret',
        label: () => 'Discover a Secret Location (Waterfall Bank, Canyon Grotto, or Secret Sanctuary)',
        check: (c) => c.discoveredSecretsCount > 0 || Boolean(c.checklist.secret),
      },
      {
        id: 'puzzle',
        label: (kb) => `Solve an Ancient Cipher Puzzle [${formatKeyCode(kb.interact)}]`,
        check: (c) => c.solvedPuzzlesCount > 0 || Boolean(c.checklist.puzzle),
      },
      {
        id: 'wildlife',
        label: () => 'Defeat a dangerous wild animal (Tiger, Snake, Crocodile, Boar, or Eagle)',
        check: (c) => c.wildlifeKillsMatch > 0 || Boolean(c.checklist.wildlife),
      },
    ],
  },
  {
    id: 6,
    title: 'Expedition Readiness',
    summary: 'Put all survival and treasure-hunting skills together before entering competitive matches.',
    steps: [
      {
        id: 'score3',
        label: () => 'Reach at least 3 Treasure Points in the Training Grounds',
        check: (c) => c.playerScore >= 3 || Boolean(c.checklist.score3),
      },
      {
        id: 'combat_ready',
        label: () => 'Have at least 1 Treasure claimed & 1 Weapon attack completed',
        check: (c) =>
          ((c.flags.collectedTreasure || c.playerTreasuresCount > 0) && c.flags.attacked) ||
          Boolean(c.checklist.combat_ready),
      },
    ],
  },
];

export function evaluateStageSteps(
  stageId: TutorialStageId,
  ctx: TutorialEvalContext
): Record<string, boolean> {
  const stage = TUTORIAL_STAGES.find((s) => s.id === stageId) ?? TUTORIAL_STAGES[0];
  const result: Record<string, boolean> = {};
  for (const step of stage.steps) {
    result[step.id] = step.check(ctx);
  }
  return result;
}
