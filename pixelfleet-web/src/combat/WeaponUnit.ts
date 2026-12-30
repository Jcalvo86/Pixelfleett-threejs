import * as THREE from 'three';
import type { AssembledWeapon } from '@assembly/ShipAssembler';
import { damp, degToRad } from '@core/MathUtils';
import type { CombatPhase, TacticalRange, WeaponMode } from './CombatEvents';
import type { ShipSection } from './ShipSection';

export const PLAYER_ARTILLERY_WORLD_DIR = new THREE.Vector3(0.342, 0, 0.94).normalize();
const ALIGNMENT_TOLERANCE_RAD = degToRad(12);
const AA_BURST_SHOTS = 5;
const AA_BURST_INTERVAL = 0.22;

const SHARED_PICK_GEO = new THREE.SphereGeometry(0.65, 6, 6);
const SHARED_PICK_MAT = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
});

const scratchPos = new THREE.Vector3();
const scratchTarget = new THREE.Vector3();

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class WeaponUnit {
  readonly id: string;
  readonly faction: 'Player' | 'Enemy';
  readonly assembled: AssembledWeapon;
  readonly maxHealth: number;
  readonly pickMesh: THREE.Mesh;

  mode: WeaponMode;
  currentHealth: number;
  cooldownTimer = 0;
  assignedTarget: ShipSection | null = null;

  private aaShotsRemaining = AA_BURST_SHOTS;
  private aaBurstReloading = false;

  constructor(id: string, faction: 'Player' | 'Enemy', assembled: AssembledWeapon) {
    this.id = id;
    this.faction = faction;
    this.assembled = assembled;
    this.maxHealth = assembled.data.health;
    this.currentHealth = this.maxHealth;
    this.mode = this.isAntiAirWeapon ? 'AntiAir' : 'AutoFire';

    this.pickMesh = new THREE.Mesh(SHARED_PICK_GEO, SHARED_PICK_MAT);
    this.pickMesh.position.set(0, 0.35, 0);
    this.pickMesh.userData.weapon = this;
    this.assembled.root.add(this.pickMesh);
  }

  get isAntiAirWeapon(): boolean {
    const g = this.assembled.data.groupType;
    return g === 'AntiAirLight' || g === 'AntiAirHeavy';
  }

  get isDestroyed(): boolean {
    return this.currentHealth <= 0;
  }

  get cooldownTotal(): number {
    return Math.max(0.5, this.assembled.data.fireRateCooldown);
  }

  get reloadProgress(): number {
    if (this.isDestroyed) return 0;
    if (this.isAntiAirWeapon) {
      if (this.aaBurstReloading) {
        return Math.max(0, Math.min(1, 1 - this.cooldownTimer / this.cooldownTotal));
      }
      return this.aaShotsRemaining / AA_BURST_SHOTS;
    }
    return Math.max(0, Math.min(1, 1 - this.cooldownTimer / this.cooldownTotal));
  }

  get needsTargetMarker(): boolean {
    if (this.faction !== 'Player' || this.isDestroyed) return false;
    if (this.mode === 'AntiAir' || this.mode === 'Repair' || this.mode === 'HoldFire') return false;
    return this.assignedTarget === null || this.assignedTarget.isDestroyed;
  }

  getWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    return this.assembled.root.getWorldPosition(out);
  }

  canFireSurface(range: TacticalRange): boolean {
    if (this.isDestroyed) return false;
    if (this.mode === 'AutoFire' || this.mode === 'Artillery') return true;
    if (this.mode === 'AntiAir') {
      return this.assembled.data.groupType === 'AntiAirHeavy' && range === 1 ? false : false;
    }
    return false;
  }

  reset(initialDelay: number): void {
    this.currentHealth = this.maxHealth;
    this.cooldownTimer = initialDelay;
    this.assignedTarget = null;
    this.aaShotsRemaining = AA_BURST_SHOTS;
    this.aaBurstReloading = false;
  }

  update(
    dt: number,
    phase: CombatPhase,
    _range: TacticalRange,
    targetPos: THREE.Vector3 | null,
    hasAirTarget: boolean,
    onFire: (unit: WeaponUnit) => void,
  ): void {
    if (this.isDestroyed) return;

    if (this.assignedTarget && this.assignedTarget.isDestroyed) {
      this.assignedTarget = null;
    }

    if (phase === 'Action' && this.mode === 'Repair') {
      this.currentHealth = Math.min(this.maxHealth, this.currentHealth + dt * 8);
      this.returnToNeutral(dt);
      return;
    }

    if (phase !== 'Action' || this.mode === 'HoldFire') {
      this.returnToNeutral(dt);
      return;
    }

    const activeTarget = this.faction === 'Player' && this.mode !== 'AntiAir' ? this.assignedTarget : null;
    const canEngageSurface =
      (this.mode === 'AutoFire' || this.mode === 'Artillery') &&
      (this.faction === 'Enemy' ? targetPos !== null : activeTarget !== null);
    const canEngageAir = this.faction === 'Player' && this.mode === 'AntiAir' && hasAirTarget;

    if (!canEngageSurface && !canEngageAir) {
      this.returnToNeutral(dt);
      return;
    }

    let aligned = true;
    if (canEngageSurface) {
      const desiredWorldYaw =
        this.faction === 'Player'
          ? Math.atan2(PLAYER_ARTILLERY_WORLD_DIR.x, PLAYER_ARTILLERY_WORLD_DIR.z)
          : (() => {
              this.getWorldPosition(scratchPos);
              scratchTarget.copy(targetPos as THREE.Vector3).sub(scratchPos);
              return Math.atan2(scratchTarget.x, scratchTarget.z);
            })();
      const parentYaw = this.assembled.root.parent ? this.assembled.root.parent.rotation.y : 0;
      const desiredLocalYaw = desiredWorldYaw - parentYaw;
      const diff = shortestAngleDiff(this.assembled.root.rotation.y, desiredLocalYaw);
      this.assembled.root.rotation.y += diff * Math.min(1, dt * 4.5);
      aligned = Math.abs(diff) <= ALIGNMENT_TOLERANCE_RAD;
    }

    if (!aligned) return;

    this.cooldownTimer -= dt;
    if (this.cooldownTimer > 0) return;

    if (this.isAntiAirWeapon && this.mode === 'AntiAir') {
      if (this.aaBurstReloading) {
        this.aaBurstReloading = false;
        this.aaShotsRemaining = AA_BURST_SHOTS;
      }
      this.aaShotsRemaining -= 1;
      onFire(this);
      if (this.aaShotsRemaining <= 0) {
        this.aaBurstReloading = true;
        this.cooldownTimer = this.cooldownTotal;
      } else {
        this.cooldownTimer = AA_BURST_INTERVAL;
      }
      return;
    }

    this.cooldownTimer = this.cooldownTotal;
    onFire(this);
  }

  private returnToNeutral(dt: number): void {
    this.assembled.root.rotation.y = damp(this.assembled.root.rotation.y, 0, 5, dt);
  }
}
