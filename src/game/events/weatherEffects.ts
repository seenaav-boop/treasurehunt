import { DynamicEventType } from '@/src/types/game';

export interface EventGameplayModifiers {
  speedMultiplier: number;
  staminaDrainMultiplier: number;
  visionRangeMultiplier: number;
  windPushX: number;
  windPushZ: number;
  fogDensityOverride: number | null;
  hudTag: string | null;
  obscuresVision: boolean;
}

const CLEAR_MODIFIERS: EventGameplayModifiers = {
  speedMultiplier: 1.0,
  staminaDrainMultiplier: 1.0,
  visionRangeMultiplier: 1.0,
  windPushX: 0,
  windPushZ: 0,
  fogDensityOverride: null,
  hudTag: null,
  obscuresVision: false,
};

export function getEventGameplayModifiers(
  event: DynamicEventType,
  isUnderground: boolean
): EventGameplayModifiers {
  // Underground caverns shelter both competitors from surface weather
  if (isUnderground && event !== 'earthquake' && event !== 'eruption') {
    return CLEAR_MODIFIERS;
  }

  switch (event) {
    case 'rain':
      return {
        speedMultiplier: 0.85,
        staminaDrainMultiplier: 1.12,
        visionRangeMultiplier: 0.72,
        windPushX: 0.55,
        windPushZ: 0.25,
        fogDensityOverride: 0.025,
        hudTag: '-15% SPD • LOW VIS',
        obscuresVision: true,
      };
    case 'fog':
      return {
        speedMultiplier: 0.9,
        staminaDrainMultiplier: 1.0,
        visionRangeMultiplier: 0.56,
        windPushX: 0,
        windPushZ: 0,
        fogDensityOverride: 0.041,
        hudTag: '-10% SPD • DENSE FOG',
        obscuresVision: true,
      };
    case 'sandstorm':
      return {
        speedMultiplier: 0.78,
        staminaDrainMultiplier: 1.24,
        visionRangeMultiplier: 0.58,
        windPushX: 1.55,
        windPushZ: 0.65,
        fogDensityOverride: 0.036,
        hudTag: '-22% SPD • GALE',
        obscuresVision: true,
      };
    case 'snowstorm':
      return {
        speedMultiplier: 0.8,
        staminaDrainMultiplier: 1.22,
        visionRangeMultiplier: 0.62,
        windPushX: 1.05,
        windPushZ: 0.45,
        fogDensityOverride: 0.034,
        hudTag: '-20% SPD • BLIZZARD',
        obscuresVision: true,
      };
    case 'eruption':
      return {
        speedMultiplier: 0.86,
        staminaDrainMultiplier: 1.15,
        visionRangeMultiplier: 0.74,
        windPushX: 0,
        windPushZ: 0,
        fogDensityOverride: 0.027,
        hudTag: '-14% SPD • ASH HAZE',
        obscuresVision: true,
      };
    case 'earthquake':
      return {
        speedMultiplier: 0.88,
        staminaDrainMultiplier: 1.1,
        visionRangeMultiplier: 1.0,
        windPushX: 0,
        windPushZ: 0,
        fogDensityOverride: null,
        hudTag: '-12% SPD • TREMORS',
        obscuresVision: false,
      };
    case 'night':
      return {
        speedMultiplier: 1.0,
        staminaDrainMultiplier: 1.0,
        visionRangeMultiplier: 0.76,
        windPushX: 0,
        windPushZ: 0,
        fogDensityOverride: null,
        hudTag: 'LOW VISIBILITY',
        obscuresVision: true,
      };
    case 'golden_treasure':
      return {
        ...CLEAR_MODIFIERS,
        hudTag: 'BONUS RELIC',
      };
    case 'none':
    default:
      return CLEAR_MODIFIERS;
  }
}
