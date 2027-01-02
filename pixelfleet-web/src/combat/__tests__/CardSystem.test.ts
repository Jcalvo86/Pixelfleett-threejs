import { describe, expect, it } from 'vitest';
import type { TacticalCardData } from '@data/types';
import { CardSystem } from '../CardSystem';

const CARDS: TacticalCardData[] = [
  { id: 'c1', name: 'A', category: 'defense', icon: '🛡', summary: '+5 Arm', advisorText: 'A', mods: { armorBonus: 5 } },
  { id: 'c2', name: 'B', category: 'offense', icon: '⌖', summary: '+10% Acc', advisorText: 'B', mods: { accuracyBonus: 0.1 } },
  { id: 'c3', name: 'C', category: 'offense', icon: '💥', summary: '+20% Dmg', advisorText: 'C', mods: { damageMult: 1.2 } },
  { id: 'c4', name: 'D', category: 'utility', icon: '⚡', summary: '-10% CD', advisorText: 'D', mods: { cooldownMult: 0.9 } },
];

describe('CardSystem', () => {
  it('offers 3 cards and equips up to 3 active slots', () => {
    const sys = new CardSystem(CARDS);
    expect(sys.rollOffers(() => 0.1)).toHaveLength(3);

    const first = sys.equipOffer(0);
    expect(first?.equipped).toBeDefined();
    expect(first?.replaced).toBeUndefined();
    expect(sys.activeCards).toHaveLength(1);
    // Cannot pick twice in the same round
    expect(sys.equipOffer(1)).toBeNull();

    sys.rollOffers(() => 0.2);
    sys.equipOffer(0);
    sys.rollOffers(() => 0.3);
    sys.equipOffer(0);
    expect(sys.activeCards).toHaveLength(3);
  });

  it('requires replaceSlotIndex when 3 cards are already active and replaces properly', () => {
    const sys = new CardSystem(CARDS);
    for (let i = 0; i < 3; i++) {
      sys.rollOffers(() => 0);
      sys.equipOffer(0);
    }
    sys.rollOffers(() => 0.99);
    expect(sys.equipOffer(0)).toBeNull();
    const res = sys.equipOffer(0, 1);
    expect(res?.replaced).toBeDefined();
    expect(sys.activeCards).toHaveLength(3);
  });

  it('aggregates multiplicative and additive modifiers and resets cleanly', () => {
    const sys = new CardSystem([CARDS[0], CARDS[1], CARDS[2]]);
    for (const id of ['c1', 'c2', 'c3']) {
      sys.rollOffers(() => 0.25);
      const idx = sys.offeredCards.findIndex((c) => c.id === id);
      sys.equipOffer(idx);
    }

    const mods = sys.getAggregatedMods();
    expect(mods.armorBonus).toBe(5);
    expect(mods.accuracyBonus).toBeCloseTo(0.1);
    expect(mods.damageMult).toBeCloseTo(1.2);

    sys.reset();
    expect(sys.activeCards).toHaveLength(0);
    expect(sys.offeredCards).toHaveLength(0);
    expect(sys.getAggregatedMods().damageMult).toBe(1);
  });
});
