import { clamp } from '@core/MathUtils';
import type { TacticalRange } from './CombatEvents';

export interface HitInput {
  baseDamage: number;
  penetration: number;
  targetArmor: number;
  range: TacticalRange;
  rangeEfficacy: [number, number, number, number];
}

export interface HitResult {
  finalDamage: number;
  penetrated: boolean;
  outOfRange: boolean;
  fireRisk: boolean;
}

/**
 * Exact section damage formula from BATTLE_SYSTEM_SPEC.md:
 *   effectiveArmor = max(0, armor - effectivePen)
 *   finalDamage    = max(1, rawDamage - effectiveArmor * 0.5)
 */
export function resolveWeaponHit(input: HitInput): HitResult {
  const efficacy = input.rangeEfficacy[input.range - 1] / 100;
  if (efficacy <= 0) {
    return { finalDamage: 0, penetrated: false, outOfRange: true, fireRisk: false };
  }

  const effectivePen = input.penetration * efficacy;
  const effectiveDamage = input.baseDamage * efficacy;
  const effectiveArmor = Math.max(0, input.targetArmor - effectivePen);
  const finalDamage = Math.max(1, Math.round(effectiveDamage - effectiveArmor * 0.5));
  const penetrated = effectivePen > input.targetArmor;

  return {
    finalDamage,
    penetrated,
    outOfRange: false,
    fireRisk: !penetrated,
  };
}

export function getHitChance(
  rangeAccuracy: [number, number, number, number],
  range: TacticalRange,
  multiplier = 1,
): number {
  const base = rangeAccuracy[range - 1] / 100;
  return clamp(base * multiplier, 0, 1);
}
