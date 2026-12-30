import { describe, expect, it } from 'vitest';
import { isWeaponCompatible } from '../SlotCompatibility';

describe('SlotCompatibility', () => {
  it('follows descending size hierarchy AC > AH > AS > AL > AAH > AAL', () => {
    expect(isWeaponCompatible('AC', 'AAL')).toBe(true);
    expect(isWeaponCompatible('AL', 'AL')).toBe(true);
    expect(isWeaponCompatible('AL', 'AAH')).toBe(true);
    expect(isWeaponCompatible('AL', 'AS')).toBe(false);
    expect(isWeaponCompatible('AAL', 'AAH')).toBe(false);
  });

  it('keeps TRP and DC dedicated', () => {
    expect(isWeaponCompatible('TRP', 'TRP')).toBe(true);
    expect(isWeaponCompatible('TRP', 'AL')).toBe(false);
    expect(isWeaponCompatible('DC', 'DC')).toBe(true);
    expect(isWeaponCompatible('AC', 'TRP')).toBe(false);
  });
});
