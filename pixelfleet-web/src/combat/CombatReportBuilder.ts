import type { AdvisorEngine } from '@advisor/AdvisorEngine';
import type { AdvisorMessageEntry, AdvisorSnapshot } from '@advisor/types';
import type { MissionDialogueConfig } from '@data/types';
import type { AggregatedCardMods } from './CardSystem';
import type { TacticalRange, WeaponMode } from './CombatEvents';
import type { ShipActor } from './ShipActor';

export interface CombatReportInput {
  playerShips: readonly ShipActor[];
  range: TacticalRange;
  shotsFired: number;
  shotsHit: number;
  activeCardsCount?: number;
  cardMods?: AggregatedCardMods;
}

export function getRangeActionId(delta: -1 | 0 | 1): string {
  if (delta < 0) return 'range_close';
  if (delta > 0) return 'range_open';
  return 'range_hold';
}

export function getModeActionId(mode: WeaponMode): string | null {
  if (mode === 'AntiAir') return 'mode_antiair';
  if (mode === 'Repair') return 'mode_repair';
  if (mode === 'HoldFire') return 'mode_holdfire';
  return null;
}

export function buildCombatAdvisorSnapshot(input: CombatReportInput): AdvisorSnapshot {
  let worstHpRatio = 1;
  let worstShipName = '';
  let destroyedWeapons = 0;
  let outOfRangeWeapons = 0;

  for (const ship of input.playerShips) {
    if (ship.isSunk) continue;
    const ratio = ship.totalHealth / Math.max(1, ship.maxTotalHealth);
    if (ratio < worstHpRatio) {
      worstHpRatio = ratio;
      worstShipName = ship.assembled.config.shipName;
    }
    for (const w of ship.weapons) {
      if (w.isDestroyed) {
        destroyedWeapons += 1;
      } else if (w.mode !== 'AntiAir' && w.mode !== 'Repair' && w.mode !== 'HoldFire' && !w.isInRange(input.range)) {
        outOfRangeWeapons += 1;
      }
    }
  }

  const accuracyPct = input.shotsFired > 0 ? Math.round((input.shotsHit / input.shotsFired) * 100) : 100;
  const lowAccuracyFlag = input.shotsFired >= 3 && accuracyPct < 45 ? 1 : 0;

  return {
    worstHpRatio,
    worstHpPct: Math.round(worstHpRatio * 100),
    worstShipName,
    destroyedWeapons,
    outOfRangeWeapons,
    shotsFired: input.shotsFired,
    accuracyPct,
    lowAccuracyFlag,
    range: input.range,
    activeCardsCount: input.activeCardsCount ?? 0,
    armorBonus: input.cardMods?.armorBonus ?? 0,
    accuracyBonusPct: Math.round((input.cardMods?.accuracyBonus ?? 0) * 100),
    damageBonusPct: Math.round(((input.cardMods?.damageMult ?? 1) - 1) * 100),
  };
}

export function buildPreparationReportDialogue(
  input: CombatReportInput,
  engine: AdvisorEngine,
): MissionDialogueConfig & { entries: AdvisorMessageEntry[] } {
  const snapshot = buildCombatAdvisorSnapshot(input);
  const evaluation = engine.evaluate(snapshot);
  return {
    speaker: evaluation.speaker,
    portrait: evaluation.portrait,
    lines: evaluation.lines,
    entries: evaluation.messages,
  };
}
