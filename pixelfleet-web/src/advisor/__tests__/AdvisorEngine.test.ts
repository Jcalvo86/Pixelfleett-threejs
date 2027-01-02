import { describe, expect, it } from 'vitest';
import { AdvisorEngine } from '../AdvisorEngine';
import type { AdvisorCatalog } from '../types';

const TEST_CATALOG: AdvisorCatalog = {
  maxLines: 2,
  rules: [
    {
      id: 'low_hp',
      priority: 100,
      speaker: 'Marino',
      portrait: 'sailor',
      condition: { metric: 'worstHpRatio', op: '<', value: 0.45 },
      template: '¡{worstShipName} está al {worstHpPct}%!',
    },
    {
      id: 'lost_turrets',
      priority: 80,
      speaker: 'Oficial',
      portrait: 'officer',
      condition: { metric: 'destroyedWeapons', op: '>', value: 0 },
      template: 'Perdimos {destroyedWeapons} torreta(s).',
    },
    {
      id: 'out_of_range',
      priority: 60,
      speaker: 'Oficial',
      portrait: 'officer',
      condition: { metric: 'outOfRangeWeapons', op: '>=', value: 1 },
      template: '{outOfRangeWeapons} fuera de alcance en R{range}.',
    },
  ],
  fallback: {
    speaker: 'Oficial',
    portrait: 'officer',
    text: 'Todo en orden, Almirante.',
  },
  actionFeedback: {
    range_close: 'Más cerca para cañones cortos.',
    mode_repair: 'Reparando la torreta.',
  },
};

describe('AdvisorEngine', () => {
  it('returns prioritized interpolated lines capped at maxLines', () => {
    const engine = new AdvisorEngine(TEST_CATALOG);
    const result = engine.evaluate({
      worstHpRatio: 0.3,
      worstHpPct: 30,
      worstShipName: 'USS Ward',
      destroyedWeapons: 2,
      outOfRangeWeapons: 1,
      range: 3,
    });
    expect(result.speaker).toBe('Marino');
    expect(result.portrait).toBe('sailor');
    expect(result.lines).toEqual([
      '¡USS Ward está al 30%!',
      'Perdimos 2 torreta(s).',
    ]);
  });

  it('returns fallback when no rule matches', () => {
    const engine = new AdvisorEngine(TEST_CATALOG);
    const result = engine.evaluate({
      worstHpRatio: 1,
      destroyedWeapons: 0,
      outOfRangeWeapons: 0,
    });
    expect(result.speaker).toBe('Oficial');
    expect(result.lines).toEqual(['Todo en orden, Almirante.']);
  });

  it('looks up action feedback by id and returns empty string when unknown', () => {
    const engine = new AdvisorEngine(TEST_CATALOG);
    expect(engine.getActionFeedback('range_close')).toBe('Más cerca para cañones cortos.');
    expect(engine.getActionFeedback('mode_repair')).toBe('Reparando la torreta.');
    expect(engine.getActionFeedback('unknown_action')).toBe('');
  });
});
