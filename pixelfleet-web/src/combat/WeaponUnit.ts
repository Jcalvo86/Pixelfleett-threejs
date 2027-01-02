import * as THREE from 'three';
import type { AssembledWeapon } from '@assembly/ShipAssembler';
import { damp, degToRad } from '@core/MathUtils';
import type { CombatPhase, TacticalRange, WeaponMode } from './CombatEvents';
import type { ShipSection } from './ShipSection';

export const PLAYER_ARTILLERY_WORLD_DIR = new THREE.Vector3(0.82, 0, -0.3).normalize();
export const ENEMY_ARTILLERY_WORLD_DIR = new THREE.Vector3(-0.82, 0, -0.3).normalize();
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
const scratchParentQuat = new THREE.Quaternion();
const scratchParentEuler = new THREE.Euler(0, 0, 0, 'YXZ');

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
  private muzzleCycleIndex = 0;
  cooldownMult = 1;

  constructor(id: string, faction: 'Player' | 'Enemy', assembled: AssembledWeapon) {
    this.id = id;
    this.faction = faction;
    this.assembled = assembled;
    this.maxHealth = assembled.data.health;
    this.currentHealth = this.maxHealth;
    this.mode = this.faction === 'Player' && this.isAntiAirWeapon ? 'AntiAir' : 'AutoFire';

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
    return Math.max(0.4, this.assembled.data.fireRateCooldown * this.cooldownMult);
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

  isInRange(range: TacticalRange): boolean {
    return this.assembled.data.rangeEfficacy[range - 1] > 0;
  }

  get needsTargetMarker(): boolean {
    if (this.faction !== 'Player' || this.isDestroyed) return false;
    if (this.mode === 'AntiAir' || this.mode === 'Repair' || this.mode === 'HoldFire') return false;
    return this.assignedTarget === null || this.assignedTarget.isDestroyed;
  }

  getWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    return this.assembled.yawNode.getWorldPosition(out);
  }

  getMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    const { muzzleNodes, muzzleOffsets, pitchNode, yawNode } = this.assembled;
    if (muzzleNodes.length > 0) {
      const node = muzzleNodes[this.muzzleCycleIndex % muzzleNodes.length];
      this.muzzleCycleIndex += 1;
      return node.getWorldPosition(out);
    }
    const offset = muzzleOffsets[this.muzzleCycleIndex % muzzleOffsets.length];
    this.muzzleCycleIndex += 1;
    const refNode = pitchNode ?? yawNode;
    out.set(offset[0], offset[1], offset[2]);
    return refNode.localToWorld(out);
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
    range: TacticalRange,
    targetPos: THREE.Vector3 | null,
    airTargetPos: THREE.Vector3 | null,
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
    const inSurfaceRange = this.isInRange(range);
    const canEngageSurface =
      inSurfaceRange &&
      (this.mode === 'AutoFire' || this.mode === 'Artillery') &&
      (this.faction === 'Enemy' ? targetPos !== null : activeTarget !== null);
    const canEngageAir = this.faction === 'Player' && this.mode === 'AntiAir' && airTargetPos !== null;

    if (!canEngageSurface && !canEngageAir) {
      this.returnToNeutral(dt);
      return;
    }

    let aligned = true;
    if (canEngageSurface || canEngageAir) {
      let desiredWorldYaw: number;
      if (canEngageAir && airTargetPos) {
        this.getWorldPosition(scratchPos);
        scratchTarget.copy(airTargetPos).sub(scratchPos);
        desiredWorldYaw = Math.atan2(scratchTarget.x, scratchTarget.z);
      } else if (this.faction === 'Player') {
        desiredWorldYaw = Math.atan2(PLAYER_ARTILLERY_WORLD_DIR.x, PLAYER_ARTILLERY_WORLD_DIR.z);
      } else {
        desiredWorldYaw = Math.atan2(ENEMY_ARTILLERY_WORLD_DIR.x, ENEMY_ARTILLERY_WORLD_DIR.z);
      }
      const yawNode = this.assembled.yawNode;
      let parentYaw = 0;
      if (yawNode.parent) {
        yawNode.parent.getWorldQuaternion(scratchParentQuat);
        scratchParentEuler.setFromQuaternion(scratchParentQuat, 'YXZ');
        parentYaw = scratchParentEuler.y;
      }
      const desiredLocalYaw = desiredWorldYaw - parentYaw;
      // Side-mounted turrets (port/starboard) only engage targets on their exposed side (not through the hull).
      const path = this.assembled.slotPath.toLowerCase();
      const isSideMount = path.includes('babor') || path.includes('estribor') || path.includes('port') || path.includes('starboard');
      if (isSideMount && Math.abs(shortestAngleDiff(0, desiredLocalYaw)) > degToRad(95)) {
        this.returnToNeutral(dt);
        if (this.cooldownTimer > 0) this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
        return;
      }
      const diff = shortestAngleDiff(yawNode.rotation.y, desiredLocalYaw);
      yawNode.rotation.y += diff * Math.min(1, dt * 4.5);
      aligned = Math.abs(diff) <= ALIGNMENT_TOLERANCE_RAD;

      if (this.assembled.pitchNode) {
        let desiredPitch = 0;
        if (canEngageAir && airTargetPos) {
          const horizDist = Math.hypot(scratchTarget.x, scratchTarget.z) || 0.001;
          desiredPitch = -Math.min(1.25, Math.max(0.08, Math.atan2(scratchTarget.y, horizDist)));
        } else {
          desiredPitch = -0.14;
        }
        this.assembled.pitchNode.rotation.x = damp(this.assembled.pitchNode.rotation.x, desiredPitch, 5, dt);
      }
    }

    if (!aligned) {
      if (this.cooldownTimer > 0) this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
      return;
    }

    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
      if (this.cooldownTimer > 0) return;
    }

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
    this.assembled.yawNode.rotation.y = damp(this.assembled.yawNode.rotation.y, 0, 5, dt);
    if (this.assembled.pitchNode) {
      this.assembled.pitchNode.rotation.x = damp(this.assembled.pitchNode.rotation.x, 0, 5, dt);
    }
  }
}
