import type { RoundDefinition } from '@data/types';
import type { RoundEndConfig, RoundEndMode, TacticalRange } from './CombatEvents';

export const TACTICAL_RANGE_METERS: readonly [number, number, number, number] = [500, 1200, 2500, 4000];

export function getRangeMeters(range: TacticalRange): number {
  return TACTICAL_RANGE_METERS[range - 1];
}

export class CombatRoundRules {
  tacticalRange: TacticalRange = 2;
  pendingRangeDelta: -1 | 0 | 1 = 0;
  roundNumber = 1;
  roundScore = 0;
  roundScoreTarget = 500;
  mode: RoundEndMode = 'score';
  roundDurationSec = 45;
  roundElapsedSec = 0;
  objectiveShipId: string | null = null;
  airRaidsEnabled = false;
  breaksToResolution = false;

  private defaultConfig?: RoundEndConfig;
  private rounds: RoundDefinition[] = [];

  configure(config?: RoundEndConfig, rounds?: RoundDefinition[]): void {
    this.defaultConfig = config;
    this.rounds = rounds ?? [];
    this.applyCurrentRoundConfig();
  }

  get currentRoundDef(): RoundDefinition | null {
    return this.rounds.find((r) => r.round === this.roundNumber) ?? null;
  }

  get allowRangeChange(): boolean {
    const prep = this.currentRoundDef?.preparation;
    return prep?.allowRangeChange !== false;
  }

  private applyCurrentRoundConfig(): void {
    const def = this.currentRoundDef;
    if (def) {
      const a = def.action;
      this.mode = a.endCondition;
      this.roundScoreTarget = a.scoreTarget ?? this.defaultConfig?.scoreTarget ?? 500;
      this.roundDurationSec = a.durationSec ?? this.defaultConfig?.durationSec ?? 45;
      this.objectiveShipId = a.targetId ?? this.defaultConfig?.objectiveShipId ?? null;
      this.airRaidsEnabled = Boolean(a.spawnAirRaid || a.objectiveType === 'shoot_down_air');
      this.breaksToResolution = Boolean(a.breaksToResolution);
      return;
    }

    this.mode = this.defaultConfig?.mode ?? 'score';
    this.roundScoreTarget = this.defaultConfig?.scoreTarget ?? 500;
    this.roundDurationSec = this.defaultConfig?.durationSec ?? 45;
    this.objectiveShipId = this.defaultConfig?.objectiveShipId ?? null;
    this.airRaidsEnabled = false;
    this.breaksToResolution = false;
  }

  get timeRemainingSec(): number {
    return Math.max(0, this.roundDurationSec - this.roundElapsedSec);
  }

  setRange(range: TacticalRange): void {
    this.tacticalRange = range;
    this.pendingRangeDelta = 0;
  }

  get plannedRange(): TacticalRange {
    const next = this.tacticalRange + this.pendingRangeDelta;
    return Math.max(1, Math.min(4, next)) as TacticalRange;
  }

  setRangeOrder(delta: -1 | 0 | 1): void {
    const next = this.tacticalRange + delta;
    if (next < 1 || next > 4) {
      this.pendingRangeDelta = 0;
      return;
    }
    this.pendingRangeDelta = delta;
  }

  applyPendingRangeOrder(): void {
    this.tacticalRange = this.plannedRange;
    this.pendingRangeDelta = 0;
  }

  tick(dt: number): void {
    if (this.mode === 'time' && dt > 0) {
      this.roundElapsedSec += dt;
    }
  }

  addRoundScore(points: number): void {
    if (points > 0) {
      this.roundScore += points;
    }
  }

  isActionComplete(objectiveMet = false): boolean {
    if (this.mode === 'time') return this.roundElapsedSec >= this.roundDurationSec;
    if (this.mode === 'objective') return objectiveMet;
    return this.roundScore >= this.roundScoreTarget;
  }

  startNextRound(): void {
    this.roundNumber += 1;
    this.roundScore = 0;
    this.roundElapsedSec = 0;
    this.applyCurrentRoundConfig();
  }

  reset(): void {
    this.tacticalRange = 2;
    this.pendingRangeDelta = 0;
    this.roundNumber = 1;
    this.roundScore = 0;
    this.roundElapsedSec = 0;
    this.applyCurrentRoundConfig();
  }
}
