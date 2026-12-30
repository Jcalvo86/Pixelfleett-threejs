import { describe, expect, it } from 'vitest';
import { pickEnemyTargetSection } from '../EnemyAIController';
import type { ShipActor } from '../ShipActor';
import type { ShipSection } from '../ShipSection';

function mockShip(sections: Array<{ name: string; hp: number; max: number }>): ShipActor {
  const mapped = sections.map(
    (s) =>
      ({
        name: s.name,
        currentHealth: s.hp,
        maxHealth: s.max,
        isDestroyed: s.hp <= 0,
      }) as ShipSection,
  );
  return {
    isSunk: mapped.every((s) => s.isDestroyed),
    sections: mapped,
    getAliveSection: () => mapped.find((s) => !s.isDestroyed) ?? null,
  } as unknown as ShipActor;
}

describe('EnemyAIController', () => {
  it('picks the lowest HP ratio section in FocusDamaged mode', () => {
    const ships = [
      mockShip([
        { name: 'Proa', hp: 100, max: 100 },
        { name: 'Centro', hp: 80, max: 100 },
      ]),
      mockShip([
        { name: 'Proa', hp: 30, max: 100 },
        { name: 'Popa', hp: 90, max: 100 },
      ]),
    ];
    const target = pickEnemyTargetSection(ships, 'FocusDamaged', 0);
    expect(target?.name).toBe('Proa');
    expect(target?.currentHealth).toBe(30);
  });

  it('distributes targets across alive ships in Balanced mode', () => {
    const s0 = mockShip([{ name: 'A_Proa', hp: 100, max: 100 }]);
    const s1 = mockShip([{ name: 'B_Proa', hp: 100, max: 100 }]);
    expect(pickEnemyTargetSection([s0, s1], 'Balanced', 0)?.name).toBe('A_Proa');
    expect(pickEnemyTargetSection([s0, s1], 'Balanced', 1)?.name).toBe('B_Proa');
  });
});
