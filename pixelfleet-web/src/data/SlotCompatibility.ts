export type WeaponCategory = 'AC' | 'AH' | 'AS' | 'AL' | 'AAH' | 'AAL' | 'TRP' | 'DC';

const HIERARCHY: readonly WeaponCategory[] = ['AC', 'AH', 'AS', 'AL', 'AAH', 'AAL'];

export function isWeaponCompatible(slotCategory: WeaponCategory, weaponCategory: WeaponCategory): boolean {
  if (slotCategory === 'TRP' || slotCategory === 'DC') {
    return weaponCategory === slotCategory;
  }
  const slotIdx = HIERARCHY.indexOf(slotCategory);
  const weaponIdx = HIERARCHY.indexOf(weaponCategory);
  if (slotIdx === -1 || weaponIdx === -1) return false;
  return weaponIdx >= slotIdx;
}
