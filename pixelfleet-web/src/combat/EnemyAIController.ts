import type { ShipActor } from './ShipActor';
import type { ShipSection } from './ShipSection';

export type EnemyAITactic = 'Balanced' | 'FocusDamaged';

export function pickEnemyTargetSection(
  playerShips: readonly ShipActor[],
  tactic: EnemyAITactic,
  attackerIndex: number,
): ShipSection | null {
  if (tactic === 'FocusDamaged') {
    let best: ShipSection | null = null;
    let bestRatio = Infinity;
    for (const ship of playerShips) {
      if (ship.isSunk) continue;
      for (const sec of ship.sections) {
        if (sec.isDestroyed) continue;
        const ratio = sec.currentHealth / Math.max(1, sec.maxHealth);
        if (ratio < bestRatio) {
          bestRatio = ratio;
          best = sec;
        }
      }
    }
    return best;
  }

  const aliveShips = playerShips.filter((s) => !s.isSunk);
  if (aliveShips.length === 0) return null;
  const chosen = aliveShips[attackerIndex % aliveShips.length];
  return chosen.getAliveSection(null);
}

export class EnemyAIController {
  tactic: EnemyAITactic = 'Balanced';
  retargetInterval = 1.8;
  private timer = 0;

  toggleTactic(): EnemyAITactic {
    this.tactic = this.tactic === 'Balanced' ? 'FocusDamaged' : 'Balanced';
    this.timer = 0;
    return this.tactic;
  }

  tick(dt: number): boolean {
    this.timer += dt;
    if (this.timer >= this.retargetInterval) {
      this.timer = 0;
      return true;
    }
    return false;
  }

  getTargetForShip(attackerIndex: number, playerShips: readonly ShipActor[]): ShipSection | null {
    return pickEnemyTargetSection(playerShips, this.tactic, attackerIndex);
  }
}
