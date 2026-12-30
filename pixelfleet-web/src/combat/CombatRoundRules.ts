import type { TacticalRange } from './CombatEvents';

export const TACTICAL_RANGE_METERS: readonly [number, number, number, number] = [500, 1200, 2500, 4000];

export function getRangeMeters(range: TacticalRange): number {
  return TACTICAL_RANGE_METERS[range - 1];
}

export class CombatRoundRules {
  tacticalRange: TacticalRange = 2;
  roundNumber = 1;
  roundScore = 0;
  readonly roundScoreTarget = 150;

  setRange(range: TacticalRange): void {
    this.tacticalRange = range;
  }

  addRoundScore(points: number): void {
    if (points > 0) {
      this.roundScore += points;
    }
  }

  isActionComplete(): boolean {
    return this.roundScore >= this.roundScoreTarget;
  }

  startNextRound(): void {
    this.roundNumber += 1;
    this.roundScore = 0;
  }

  reset(): void {
    this.tacticalRange = 2;
    this.roundNumber = 1;
    this.roundScore = 0;
  }
}
