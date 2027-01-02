import * as THREE from 'three';
import type { PixelFxPool } from '@vfx/PixelFxPool';
import type { TacticalRange } from './CombatEvents';
import { resolveWeaponHit, type HitResult } from './DamageResolver';
import type { WeaponUnit } from './WeaponUnit';

const SHARED_BOX_GEO = new THREE.BoxGeometry(1.8, 1.8, 3.0);
const SHARED_HITBOX_MAT = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
});

const scratchVfxPos = new THREE.Vector3();

export class ShipSection {
  readonly index: number;
  readonly name: string;
  readonly faction: 'Player' | 'Enemy';
  readonly shipName: string;
  readonly maxHealth: number;
  readonly armor: number;
  readonly hitbox: THREE.Mesh;
  readonly associatedWeapons: WeaponUnit[] = [];

  currentHealth: number;
  armorBonus = 0;
  private vfxTimer = 0;

  constructor(
    index: number,
    name: string,
    faction: 'Player' | 'Enemy',
    shipName: string,
    maxHealth: number,
    armor: number,
    localZ: number,
  ) {
    this.index = index;
    this.name = name;
    this.faction = faction;
    this.shipName = shipName;
    this.maxHealth = maxHealth;
    this.currentHealth = maxHealth;
    this.armor = armor;

    this.hitbox = new THREE.Mesh(SHARED_BOX_GEO, SHARED_HITBOX_MAT);
    this.hitbox.position.set(0, 1.0, localZ);
    this.hitbox.name = `Section_${name}`;
    this.hitbox.userData.section = this;
  }

  get isDestroyed(): boolean {
    return this.currentHealth <= 0;
  }

  get healthRatio(): number {
    return this.maxHealth > 0 ? this.currentHealth / this.maxHealth : 0;
  }

  getWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    return this.hitbox.getWorldPosition(out);
  }

  reset(): void {
    this.currentHealth = this.maxHealth;
    this.vfxTimer = 0;
  }

  applyHit(
    rawDamage: number,
    penetration: number,
    range: TacticalRange,
    rangeEfficacy: [number, number, number, number],
  ): HitResult & { wasDestroyedNow: boolean } {
    if (this.isDestroyed) {
      return { finalDamage: 0, penetrated: false, outOfRange: false, fireRisk: false, wasDestroyedNow: false };
    }
    const result = resolveWeaponHit({
      baseDamage: rawDamage,
      penetration,
      targetArmor: Math.max(0, this.armor + this.armorBonus),
      range,
      rangeEfficacy,
    });
    if (result.finalDamage > 0) {
      this.currentHealth = Math.max(0, this.currentHealth - result.finalDamage);
    }
    const wasDestroyedNow = this.currentHealth <= 0;
    if (wasDestroyedNow) {
      for (const w of this.associatedWeapons) {
        w.currentHealth = 0;
      }
    }
    return { ...result, wasDestroyedNow };
  }

  /**
   * Spec SectionDamageVfx:
   * >70% clean | 40-70% light gray smoke | 1-40% fire + dark smoke | 0% dense black smoke
   */
  updateDamageVfx(dt: number, fx: PixelFxPool | null): void {
    if (!fx) return;
    const ratio = this.healthRatio;
    if (ratio > 0.7) return;

    this.vfxTimer -= dt;
    if (this.vfxTimer > 0) return;

    this.getWorldPosition(scratchVfxPos);
    scratchVfxPos.y += 0.5;
    if (ratio <= 0) {
      this.vfxTimer = 0.55;
      fx.spawn('smoke_dark', scratchVfxPos, 2.2, 8);
    } else if (ratio <= 0.4) {
      this.vfxTimer = 0.65;
      fx.spawn('fire', scratchVfxPos, 1.5, 10);
      scratchVfxPos.y += 0.4;
      fx.spawn('smoke_dark', scratchVfxPos, 1.6, 8);
    } else {
      this.vfxTimer = 0.9;
      fx.spawn('smoke', scratchVfxPos, 1.4, 7);
    }
  }
}
