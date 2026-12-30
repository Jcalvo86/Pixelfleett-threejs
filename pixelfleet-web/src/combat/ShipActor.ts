import * as THREE from 'three';
import type { AssembledShip } from '@assembly/ShipAssembler';
import type { PixelFxPool } from '@vfx/PixelFxPool';
import type { CombatPhase, TacticalRange } from './CombatEvents';
import { ShipSection } from './ShipSection';
import { WeaponUnit } from './WeaponUnit';

const scratchTargetPos = new THREE.Vector3();

export class ShipActor {
  readonly id: string;
  readonly faction: 'Player' | 'Enemy';
  readonly assembled: AssembledShip;
  readonly sections: ShipSection[];
  readonly weapons: WeaponUnit[];
  readonly maxTotalHealth: number;
  readonly baseY: number;

  private sinkOffset = 0;

  constructor(
    id: string,
    faction: 'Player' | 'Enemy',
    assembled: AssembledShip,
    totalHealth: number,
    baseArmor: number,
    baseY = 0.02,
  ) {
    this.id = id;
    this.faction = faction;
    this.assembled = assembled;
    this.baseY = baseY;
    this.maxTotalHealth = totalHealth;

    const sectionHp = Math.round(totalHealth / 3);
    const names = ['Proa', 'Centro', 'Popa'];
    const zOffsets = [3.1, 0, -3.1];
    this.sections = names.map((name, idx) => {
      const sec = new ShipSection(idx, name, faction, assembled.config.shipName, sectionHp, baseArmor, zOffsets[idx]);
      assembled.root.add(sec.hitbox);
      return sec;
    });

    this.weapons = assembled.weapons.map((w, idx) => {
      const unit = new WeaponUnit(`${id}_w${idx}`, faction, w);
      unit.cooldownTimer = 0.8 + idx * 0.45;
      // Associate weapon with nearest hull section by local Z
      let bestSec = this.sections[1];
      let bestDist = Infinity;
      const wz = w.root.parent ? w.root.parent.position.z : w.root.position.z;
      for (let sIdx = 0; sIdx < this.sections.length; sIdx++) {
        const d = Math.abs(wz - zOffsets[sIdx]);
        if (d < bestDist) {
          bestDist = d;
          bestSec = this.sections[sIdx];
        }
      }
      bestSec.associatedWeapons.push(unit);
      return unit;
    });
  }

  get totalHealth(): number {
    let sum = 0;
    for (const s of this.sections) sum += s.currentHealth;
    return sum;
  }

  get isSunk(): boolean {
    return this.totalHealth <= 0;
  }

  getAliveSection(preferred?: ShipSection | null): ShipSection | null {
    if (preferred && !preferred.isDestroyed && this.sections.includes(preferred)) {
      return preferred;
    }
    for (const s of this.sections) {
      if (!s.isDestroyed) return s;
    }
    return null;
  }

  getWorldCenter(out: THREE.Vector3): THREE.Vector3 {
    out.copy(this.assembled.root.position);
    out.y += 2.6;
    return out;
  }

  reset(): void {
    this.sinkOffset = 0;
    for (const s of this.sections) s.reset();
    this.weapons.forEach((w, idx) => w.reset(0.8 + idx * 0.45));
    this.assembled.root.position.y = this.baseY;
    this.assembled.root.rotation.z = 0;
  }

  update(
    dt: number,
    elapsed: number,
    phaseIndex: number,
    phase: CombatPhase,
    range: TacticalRange,
    aiTargetSection: ShipSection | null,
    hasAirTarget: boolean,
    fx: PixelFxPool | null,
    onFire: (unit: WeaponUnit, target: ShipSection | null) => void,
  ): void {
    if (this.isSunk) {
      this.sinkOffset = Math.min(2.2, this.sinkOffset + dt * 0.7);
      this.assembled.root.position.y = this.baseY - this.sinkOffset;
      this.assembled.root.rotation.z = Math.min(0.28, this.sinkOffset * 0.14);
      return;
    }

    this.assembled.root.position.y = this.baseY + Math.sin(elapsed * 1.4 + phaseIndex * 1.3) * 0.04;
    this.assembled.root.rotation.z = Math.sin(elapsed * 0.9 + phaseIndex * 0.7) * 0.012;

    for (const sec of this.sections) {
      sec.updateDamageVfx(dt, fx);
    }

    const aiPos = aiTargetSection ? aiTargetSection.getWorldPosition(scratchTargetPos) : null;
    for (const w of this.weapons) {
      const target = this.faction === 'Player' ? w.assignedTarget : aiTargetSection;
      w.update(dt, phase, range, aiPos, hasAirTarget, (unit) => onFire(unit, target));
    }
  }
}
