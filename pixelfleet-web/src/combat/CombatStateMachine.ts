import type { RoundDefinition } from '@data/types';
import type { EventBus } from '@core/EventBus';
import type { CombatEventMap, CombatOutcome, CombatPhase, RoundEndConfig, TacticalRange } from './CombatEvents';
import { CombatRoundRules, getRangeMeters } from './CombatRoundRules';

export class CombatStateMachine {
  readonly rules = new CombatRoundRules();
  private readonly bus: EventBus<CombatEventMap>;
  private _phase: CombatPhase = 'Start';
  private _outcome: CombatOutcome = null;
  private lastEmittedSecond = -1;

  constructor(bus: EventBus<CombatEventMap>, roundEnd?: RoundEndConfig, rounds?: RoundDefinition[]) {
    this.bus = bus;
    this.rules.configure(roundEnd, rounds);
  }

  get phase(): CombatPhase {
    return this._phase;
  }

  get outcome(): CombatOutcome {
    return this._outcome;
  }

  /** Fase 1 — Inicio: narrativa previa, muestra fuerzas aliadas y preparación inicial. */
  enterStart(): void {
    this._phase = 'Start';
    this.lastEmittedSecond = -1;
    this.bus.emit('phaseChanged', { phase: this._phase, round: this.rules.roundNumber });
    this.bus.emit('rangeChanged', {
      range: this.rules.tacticalRange,
      distanceMeters: getRangeMeters(this.rules.tacticalRange),
    });
    this.emitProgress();
  }

  /** Fase 2 — Acción: inicia el combate (desde Inicio o tras Preparación). */
  startAction(): void {
    if (this._phase !== 'Start' && this._phase !== 'Preparation') return;
    if (this.rules.pendingRangeDelta !== 0) {
      this.rules.applyPendingRangeOrder();
      this.bus.emit('rangeChanged', {
        range: this.rules.tacticalRange,
        distanceMeters: getRangeMeters(this.rules.tacticalRange),
      });
    }
    if (this._phase === 'Preparation') {
      this.rules.startNextRound();
    } else {
      this.rules.roundScore = 0;
      this.rules.roundElapsedSec = 0;
    }
    this.lastEmittedSecond = -1;
    this._phase = 'Action';
    this.bus.emit('phaseChanged', { phase: this._phase, round: this.rules.roundNumber });
    this.emitProgress();
  }

  /** Fase 3 — Preparación: pausa entre rondas para reagrupar y ajustar rango R1–R4. */
  enterPreparation(): void {
    this._phase = 'Preparation';
    this.bus.emit('phaseChanged', {
      phase: this._phase,
      round: this.rules.roundNumber,
      allowRangeChange: this.rules.allowRangeChange,
    });
    this.bus.emit('rangeChanged', {
      range: this.rules.tacticalRange,
      distanceMeters: getRangeMeters(this.rules.tacticalRange),
    });
    this.emitProgress();
  }

  /** Alias compatible: desde Preparación reinicia el loop hacia Acción. */
  nextRound(): void {
    if (this._phase !== 'Preparation') return;
    this.startAction();
  }

  /** Fase 4 — Resolución: se rompe el loop al cumplir el objetivo o caer la flota. */
  finishMission(outcome: Exclude<CombatOutcome, null>): void {
    this._outcome = outcome;
    this._phase = 'Resolution';
    this.bus.emit('phaseChanged', { phase: this._phase, round: this.rules.roundNumber });
    this.bus.emit('missionEnded', { outcome, round: this.rules.roundNumber });
  }

  setRangeOrder(delta: -1 | 0 | 1): void {
    if (this._phase !== 'Start' && (this._phase !== 'Preparation' || !this.rules.allowRangeChange)) return;
    this.rules.setRangeOrder(delta);
    const target = this.rules.plannedRange;
    this.bus.emit('rangeOrderChanged', {
      currentRange: this.rules.tacticalRange,
      delta: this.rules.pendingRangeDelta,
      targetRange: target,
      distanceMeters: getRangeMeters(target),
    });
  }

  setRange(range: TacticalRange): void {
    if (this._phase === 'Start') {
      this.rules.setRange(range);
      this.bus.emit('rangeChanged', { range, distanceMeters: getRangeMeters(range) });
      return;
    }
    if (this._phase !== 'Preparation' || !this.rules.allowRangeChange) return;
    this.rules.setRange(range);
    this.bus.emit('rangeChanged', { range, distanceMeters: getRangeMeters(range) });
  }

  reset(): void {
    this._outcome = null;
    this.rules.reset();
    this.enterStart();
  }

  recordRoundScore(points: number): void {
    if (this._phase !== 'Action') return;
    this.rules.addRoundScore(points);
    this.emitProgress();
  }

  update(dt: number, playerAlive: number, enemyAlive: number, objectiveMet = false): void {
    if (this._phase !== 'Action') return;
    this.rules.tick(dt);
    if (this.rules.mode === 'time') {
      const sec = Math.ceil(this.rules.timeRemainingSec);
      if (sec !== this.lastEmittedSecond) {
        this.lastEmittedSecond = sec;
        this.emitProgress();
      }
    }
    if (enemyAlive <= 0) {
      this.finishMission('Victory');
      return;
    }
    if (playerAlive <= 0) {
      this.finishMission('Defeat');
      return;
    }
    if (objectiveMet && (!this.rules.currentRoundDef || this.rules.breaksToResolution)) {
      this.finishMission('Victory');
      return;
    }
    if (this.rules.isActionComplete(objectiveMet)) {
      if (this.rules.breaksToResolution) {
        this.finishMission('Victory');
      } else {
        this.enterPreparation();
      }
    }
  }

  private emitProgress(): void {
    this.bus.emit('roundProgress', {
      mode: this.rules.mode,
      score: this.rules.roundScore,
      target: this.rules.roundScoreTarget,
      timeRemainingSec: this.rules.timeRemainingSec,
      durationSec: this.rules.roundDurationSec,
    });
  }
}
