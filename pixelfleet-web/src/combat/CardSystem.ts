import type { TacticalCardData } from '@data/types';

export interface AggregatedCardMods {
  armorBonus: number;
  accuracyBonus: number;
  damageMult: number;
  cooldownMult: number;
  penetrationBonus: number;
  aaDamageMult: number;
}

export const MAX_ACTIVE_CARDS = 3;
export const OFFERED_CARDS_PER_ROUND = 3;

export class CardSystem {
  private readonly pool: TacticalCardData[];
  private readonly active: TacticalCardData[] = [];
  private offered: TacticalCardData[] = [];
  private pickedThisRound = false;

  constructor(catalog: readonly TacticalCardData[]) {
    this.pool = [...catalog];
  }

  get activeCards(): readonly TacticalCardData[] {
    return this.active;
  }

  get offeredCards(): readonly TacticalCardData[] {
    return this.offered;
  }

  get hasPickedThisRound(): boolean {
    return this.pickedThisRound;
  }

  rollOffers(rng: () => number = Math.random): readonly TacticalCardData[] {
    this.pickedThisRound = false;
    const activeIds = new Set(this.active.map((c) => c.id));
    const preferred = this.pool.filter((c) => !activeIds.has(c.id));
    const source = preferred.length >= OFFERED_CARDS_PER_ROUND ? preferred : [...this.pool];
    const shuffled = [...source];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    this.offered = shuffled.slice(0, OFFERED_CARDS_PER_ROUND);
    return this.offered;
  }

  equipOffer(
    offerIndex: number,
    replaceSlotIndex?: number,
  ): { equipped: TacticalCardData; replaced?: TacticalCardData } | null {
    if (this.pickedThisRound) return null;
    const card = this.offered[offerIndex];
    if (!card) return null;

    let replaced: TacticalCardData | undefined;
    if (this.active.length < MAX_ACTIVE_CARDS) {
      this.active.push(card);
    } else {
      if (replaceSlotIndex === undefined || replaceSlotIndex < 0 || replaceSlotIndex >= MAX_ACTIVE_CARDS) {
        return null;
      }
      replaced = this.active[replaceSlotIndex];
      this.active[replaceSlotIndex] = card;
    }

    this.pickedThisRound = true;
    this.offered = [];
    return { equipped: card, replaced };
  }

  getAggregatedMods(): AggregatedCardMods {
    const agg: AggregatedCardMods = {
      armorBonus: 0,
      accuracyBonus: 0,
      damageMult: 1,
      cooldownMult: 1,
      penetrationBonus: 0,
      aaDamageMult: 1,
    };
    for (const card of this.active) {
      const m = card.mods;
      if (m.armorBonus) agg.armorBonus += m.armorBonus;
      if (m.accuracyBonus) agg.accuracyBonus += m.accuracyBonus;
      if (m.damageMult) agg.damageMult *= m.damageMult;
      if (m.cooldownMult) agg.cooldownMult *= m.cooldownMult;
      if (m.penetrationBonus) agg.penetrationBonus += m.penetrationBonus;
      if (m.aaDamageMult) agg.aaDamageMult *= m.aaDamageMult;
    }
    return agg;
  }

  reset(): void {
    this.active.length = 0;
    this.offered = [];
    this.pickedThisRound = false;
  }
}
