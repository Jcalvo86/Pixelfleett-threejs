import { describe, expect, it } from 'vitest';
import { getHitChance, resolveWeaponHit } from '../DamageResolver';

describe('DamageResolver', () => {
  const rangeEfficacy: [number, number, number, number] = [100, 70, 30, 0];
  const rangeAccuracy: [number, number, number, number] = [95, 80, 40, 0];

  it('returns zero damage when out of range (0% efficacy)', () => {
    const res = resolveWeaponHit({
      baseDamage: 40,
      penetration: 50,
      targetArmor: 10,
      range: 4,
      rangeEfficacy,
    });
    expect(res).toEqual({ finalDamage: 0, penetrated: false, outOfRange: true, fireRisk: false });
  });

  it('applies full effective damage when penetration exceeds armor', () => {
    const res = resolveWeaponHit({
      baseDamage: 40,
      penetration: 50,
      targetArmor: 20,
      range: 2,
      rangeEfficacy,
    });
    expect(res.penetrated).toBe(true);
    expect(res.outOfRange).toBe(false);
    expect(res.fireRisk).toBe(false);
    expect(res.finalDamage).toBe(28);
  });

  it('mitigates damage by half of remaining armor with fire risk when penetration <= armor', () => {
    // efficacy = 0.3 -> effectiveDamage = 12, effectivePen = 9
    // effectiveArmor = max(0, 20 - 9) = 11 -> finalDamage = max(1, round(12 - 5.5)) = 7
    const res = resolveWeaponHit({
      baseDamage: 40,
      penetration: 30,
      targetArmor: 20,
      range: 3,
      rangeEfficacy,
    });
    expect(res.penetrated).toBe(false);
    expect(res.fireRisk).toBe(true);
    expect(res.finalDamage).toBe(7);
  });

  it('clamps hit chance to [0, 1]', () => {
    expect(getHitChance(rangeAccuracy, 1, 1.5)).toBe(1);
    expect(getHitChance(rangeAccuracy, 4, 1)).toBe(0);
    expect(getHitChance(rangeAccuracy, 2, 0.5)).toBeCloseTo(0.4, 5);
  });
});
