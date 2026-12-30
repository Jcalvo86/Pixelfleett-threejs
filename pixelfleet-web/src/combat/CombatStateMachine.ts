import type { EventBus } from '@core/EventBus';
import type { CombatEventMap, CombatOutcome, CombatPhase, TacticalRange } from './CombatEvents';
import { CombatRoundRules, getRangeMeters } from './CombatRoundRules';

export class CombatStateMachine {
  readonly rules = new CombatRoundRules();
  private readonly bus: EventBus<CombatEventMap>;
  private _phase: CombatPhase = 'Preparation';
  private _outcome: CombatOutcome = null;

  constructor(bus: EventBus<CombatEventMap>) {
    this.bus = bus;
  }

  get phase(): CombatPhase {
    return this._phase;
  }

  get outcome(): CombatOutcome {
    return this._outcome;
  }

  enterPreparation(): void {
    this._phase = 'Preparation';
    this.bus.emit('phaseChanged', { phase: this._phase, round: this.rules.roundNumber });
    this.bus.emit('rangeChanged', {
      range: this.rules.tacticalRange,
      distanceMeters: getRangeMeters(this.rules.tacticalRange),
    });
    this.emitProgress();
  }

  startAction(): void {
    if (this._phase !== 'Preparation') return;
    this.rules.roundScore = 0;
    this._phase = 'Action';
    this.bus.emit('phaseChanged', { phase: this._phase, round: this.rules.roundNumber });
    this.emitProgress();
  }

  enterResolution(): void {
    this._phase = 'Resolution';
    this.bus.emit('phaseChanged', { phase: this._phase, round: this.rules.roundNumber });
  }

  nextRound(): void {
    if (this._phase !== 'Resolution') return;
    this.rules.startNextRound();
    this.enterPreparation();
  }

  finishMission(outcome: Exclude<CombatOutcome, null>): void {
    this._outcome = outcome;
    this._phase = 'MissionEnd';
    this.bus.emit('phaseChanged', { phase: this._phase, round: this.rules.roundNumber });
    this.bus.emit('missionEnded', { outcome, round: this.rules.roundNumber });
  }

  setRange(range: TacticalRange): void {
    if (this._phase !== 'Preparation') return;
    this.rules.setRange(range);
    this.bus.emit('rangeChanged', { range, distanceMeters: getRangeMeters(range) });
  }

  reset(): void {
    this._outcome = null;
    this.rules.reset();
    this.enterPreparation();
  }

  recordRoundScore(points: number): void {
    if (this._phase !== 'Action') return;
    this.rules.addRoundScore(points);
    this.emitProgress();
  }

  update(playerAlive: number, enemyAlive: number): void {
    if (this._phase !== 'Action') return;
    if (enemyAlive <= 0) {
      this.finishMission('Victory');
      return;
    }
    if (playerAlive <= 0) {
      this.finishMission('Defeat');
      return;
    }
    if (this.rules.isActionComplete()) {
      this.enterResolution();
    }
  }

  private emitProgress(): void {
    this.bus.emit('roundProgress', {
      score: this.rules.roundScore,
      target: this.rules.roundScoreTarget,
    });
  }
}
