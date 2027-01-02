import { describe, expect, it } from 'vitest';
import { EventBus } from '@core/EventBus';
import type { CombatEventMap } from '../CombatEvents';
import { CombatStateMachine } from '../CombatStateMachine';

describe('CombatStateMachine (4-phase loop)', () => {
  it('starts in Start, enters Action, loops to Preparation on score target, then returns to Action', () => {
    const bus = new EventBus<CombatEventMap>();
    const sm = new CombatStateMachine(bus, { mode: 'score', scoreTarget: 150 });
    expect(sm.phase).toBe('Start');

    sm.enterStart();
    sm.setRange(3);
    expect(sm.rules.tacticalRange).toBe(3);

    sm.startAction();
    expect(sm.phase).toBe('Action');
    expect(sm.rules.roundNumber).toBe(1);

    // Reaching score target loops to Preparation
    sm.recordRoundScore(150);
    sm.update(0.1, 2, 2, false);
    expect(sm.phase).toBe('Preparation');

    // In Preparation player can change range and start next round back into Action
    sm.setRange(1);
    expect(sm.rules.tacticalRange).toBe(1);
    sm.nextRound();
    expect(sm.phase).toBe('Action');
    expect(sm.rules.roundNumber).toBe(2);
    expect(sm.rules.roundScore).toBe(0);

    // Breaking the loop on victory enters Resolution
    sm.update(0.1, 2, 0, false);
    expect(sm.phase).toBe('Resolution');
    expect(sm.outcome).toBe('Victory');
  });

  it('ends round by time when configured with mode=time', () => {
    const bus = new EventBus<CombatEventMap>();
    const sm = new CombatStateMachine(bus, { mode: 'time', durationSec: 10 });
    sm.enterStart();
    sm.startAction();

    sm.update(5, 2, 2, false);
    expect(sm.phase).toBe('Action');
    sm.update(5.1, 2, 2, false);
    expect(sm.phase).toBe('Preparation');
  });

  it('breaks straight to Resolution when mission objective is met', () => {
    const bus = new EventBus<CombatEventMap>();
    const sm = new CombatStateMachine(bus, { mode: 'objective', objectiveShipId: 'boss' });
    sm.enterStart();
    sm.startAction();

    sm.update(1, 2, 2, false);
    expect(sm.phase).toBe('Action');
    sm.update(1, 2, 2, true);
    expect(sm.phase).toBe('Resolution');
    expect(sm.outcome).toBe('Victory');
  });

  it('supports scripted per-round rules, air raid flags, range locking and breaksToResolution', () => {
    const bus = new EventBus<CombatEventMap>();
    const sm = new CombatStateMachine(bus, undefined, [
      {
        round: 1,
        action: { endCondition: 'objective', objectiveType: 'collect_crate', targetId: 'crate_1' },
        preparation: {
          dialogue: { speaker: 'Marino', portrait: 'sailor', lines: ['Caja recogida'] },
          allowRangeChange: false,
        },
      },
      {
        round: 2,
        action: { endCondition: 'score', scoreTarget: 50, spawnAirRaid: true, breaksToResolution: true },
      },
    ]);

    sm.enterStart();
    expect(sm.rules.airRaidsEnabled).toBe(false);
    sm.startAction();
    sm.update(0.1, 2, 2, true);
    expect(sm.phase).toBe('Preparation');
    expect(sm.rules.allowRangeChange).toBe(false);
    expect(sm.rules.currentRoundDef?.preparation?.dialogue?.lines[0]).toBe('Caja recogida');

    sm.setRange(4);
    expect(sm.rules.tacticalRange).toBe(2); // locked

    sm.nextRound();
    expect(sm.phase).toBe('Action');
    expect(sm.rules.roundNumber).toBe(2);
    expect(sm.rules.airRaidsEnabled).toBe(true);
    sm.recordRoundScore(50);
    sm.update(0.1, 2, 2, false);
    expect(sm.phase).toBe('Resolution');
    expect(sm.outcome).toBe('Victory');
  });

  it('queues range movement by at most 1 step and applies it only on startAction', () => {
    const bus = new EventBus<CombatEventMap>();
    const sm = new CombatStateMachine(bus);
    sm.enterStart();
    expect(sm.rules.tacticalRange).toBe(2);

    sm.setRangeOrder(-1);
    expect(sm.rules.tacticalRange).toBe(2); // unchanged during Start/Preparation
    expect(sm.rules.plannedRange).toBe(1);

    sm.startAction();
    expect(sm.rules.tacticalRange).toBe(1); // applied when Action starts
    expect(sm.rules.pendingRangeDelta).toBe(0);

    sm.enterPreparation();
    sm.setRangeOrder(-1); // cannot go below R1
    expect(sm.rules.plannedRange).toBe(1);
    expect(sm.rules.pendingRangeDelta).toBe(0);

    sm.setRangeOrder(1);
    expect(sm.rules.tacticalRange).toBe(1);
    expect(sm.rules.plannedRange).toBe(2);
  });
});
