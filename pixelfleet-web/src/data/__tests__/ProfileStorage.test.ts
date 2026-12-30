import { describe, expect, it } from 'vitest';
import { ProfileStorage, type StorageLike } from '../ProfileStorage';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('ProfileStorage', () => {
  it('persists mission rewards and reduces repeat rewards', () => {
    const store = createMemoryStorage();
    const profile = new ProfileStorage(store);
    const baseCredits = profile.profile.credits;

    const first = profile.grantMissionReward('m1', 1000, 100);
    expect(first).toBe(true);
    expect(profile.profile.credits).toBe(baseCredits + 1000);
    expect(profile.profile.xp).toBe(100);

    const second = profile.grantMissionReward('m1', 1000, 100);
    expect(second).toBe(false);
    expect(profile.profile.credits).toBe(baseCredits + 1250);

    const reloaded = new ProfileStorage(store);
    expect(reloaded.profile.completedMissionIds).toContain('m1');
  });

  it('saves and reloads custom ship blueprints', () => {
    const store = createMemoryStorage();
    const profile = new ProfileStorage(store);
    profile.saveCustomShip({
      id: 'ship_uss_ward',
      shipName: 'USS Ward',
      hullId: 'lac_uss_ward',
      installations: [{ slotPath: 'Cañon de proa', weaponId: 'ek_al_do98' }],
    });

    const reloaded = new ProfileStorage(store);
    expect(reloaded.profile.customShips.ship_uss_ward.installations[0].weaponId).toBe('ek_al_do98');
  });
});
