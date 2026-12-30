import * as THREE from 'three';
import type { EventBus } from '@core/EventBus';
import type { PixelFxPool } from '@vfx/PixelFxPool';
import type { AirRaidSystem } from './AirRaidSystem';
import type { CombatEventMap, TacticalRange, WeaponMode } from './CombatEvents';
import { getRangeMeters } from './CombatRoundRules';
import { CombatStateMachine } from './CombatStateMachine';
import { getHitChance } from './DamageResolver';
import { EnemyAIController, type EnemyAITactic } from './EnemyAIController';
import { ProjectilePool } from './ProjectilePool';
import type { ShipActor } from './ShipActor';
import type { ShipSection } from './ShipSection';
import type { WeaponUnit } from './WeaponUnit';

const scratchOrigin = new THREE.Vector3();
const scratchHitPos = new THREE.Vector3();
const scratchProj = new THREE.Vector3();
const scratchNdc = new THREE.Vector2();
const scratchRaycaster = new THREE.Raycaster();

export class CombatController {
  readonly stateMachine: CombatStateMachine;
  readonly projectiles: ProjectilePool;
  readonly playerShips: ShipActor[];
  readonly enemyShips: ShipActor[];
  readonly enemyAI = new EnemyAIController();

  private readonly bus: EventBus<CombatEventMap>;
  private readonly fx: PixelFxPool;
  private readonly airRaids: AirRaidSystem;
  private readonly weaponPickMeshes: THREE.Object3D[] = [];
  private readonly enemyHitboxes: THREE.Object3D[] = [];
  private selectedWeapon: WeaponUnit | null = null;
  private applyToShipArtillery = false;

  constructor(
    scene: THREE.Scene,
    bus: EventBus<CombatEventMap>,
    playerShips: ShipActor[],
    enemyShips: ShipActor[],
    fx: PixelFxPool,
    airRaids: AirRaidSystem,
  ) {
    this.bus = bus;
    this.fx = fx;
    this.airRaids = airRaids;
    this.playerShips = playerShips;
    this.enemyShips = enemyShips;
    this.stateMachine = new CombatStateMachine(bus);
    this.projectiles = new ProjectilePool(scene, 64);

    for (const s of playerShips) for (const w of s.weapons) this.weaponPickMeshes.push(w.pickMesh);
    for (const s of enemyShips) for (const sec of s.sections) this.enemyHitboxes.push(sec.hitbox);
  }

  get activeSelectedWeapon(): WeaponUnit | null { return this.selectedWeapon; }
  get isGroupArtilleryEnabled(): boolean { return this.applyToShipArtillery; }
  toggleGroupArtillery(): boolean { this.applyToShipArtillery = !this.applyToShipArtillery; return this.applyToShipArtillery; }
  toggleEnemyTactic(): EnemyAITactic { return this.enemyAI.toggleTactic(); }
  startAction(): void { this.clearWeaponSelection(); this.stateMachine.startAction(); }

  nextRound(): void {
    this.projectiles.clear();
    this.airRaids.clear();
    this.fx.clear();
    this.clearWeaponSelection();
    this.stateMachine.nextRound();
  }

  setRange(range: TacticalRange): void { this.stateMachine.setRange(range); }

  resetMission(): void {
    this.projectiles.clear();
    this.airRaids.clear();
    this.fx.clear();
    this.clearWeaponSelection();
    for (const s of this.playerShips) s.reset();
    for (const s of this.enemyShips) s.reset();
    this.stateMachine.reset();
  }

  selectWeaponUnit(w: WeaponUnit, rect: DOMRect, playerCamera: THREE.Camera): void {
    this.selectedWeapon = w;
    w.getWorldPosition(scratchProj).project(playerCamera);
    const range = this.stateMachine.rules.tacticalRange;
    this.bus.emit('weaponSelected', {
      weaponId: w.id,
      name: w.assembled.data.name,
      groupType: w.assembled.data.groupType,
      mode: w.mode,
      phase: this.stateMachine.phase,
      health: Math.round(w.currentHealth),
      maxHealth: Math.round(w.maxHealth),
      baseDamage: w.assembled.data.baseDamage,
      penetration: w.assembled.data.penetration,
      cooldown: w.cooldownTotal,
      rangeEfficacy: w.assembled.data.rangeEfficacy,
      currentRange: range,
      currentDistanceMeters: getRangeMeters(range),
      hasTarget: w.assignedTarget !== null && !w.assignedTarget.isDestroyed,
      targetSectionName: w.assignedTarget?.name ?? null,
      screenX: rect.left + (scratchProj.x * 0.5 + 0.5) * rect.width,
      screenY: rect.top + (-scratchProj.y * 0.5 + 0.5) * rect.height,
    });
  }

  setSelectedWeaponMode(mode: WeaponMode): void {
    if (!this.selectedWeapon) return;
    this.selectedWeapon.mode = mode;
    if (mode === 'AntiAir' || mode === 'Repair' || mode === 'HoldFire') {
      this.selectedWeapon.assignedTarget = null;
    }
    this.clearWeaponSelection();
  }

  clearWeaponSelection(): void { this.selectedWeapon = null; this.bus.emit('weaponSelected', null); }

  getEnemyFleetStatus(): { current: number; max: number; sections: [number, number, number]; maxSections: [number, number, number] } {
    let current = 0;
    let max = 0;
    const sections: [number, number, number] = [0, 0, 0];
    const maxSections: [number, number, number] = [0, 0, 0];
    for (const s of this.enemyShips) {
      current += s.totalHealth;
      max += s.maxTotalHealth;
      for (let i = 0; i < 3; i++) {
        sections[i] += s.sections[i].currentHealth;
        maxSections[i] += s.sections[i].maxHealth;
      }
    }
    return { current, max, sections, maxSections };
  }

  handleTap(
    clientX: number,
    clientY: number,
    rect: DOMRect,
    playerCamera: THREE.Camera,
    enemyCamera: THREE.Camera,
    splitValue: number,
  ): boolean {
    if (rect.width <= 0 || rect.height <= 0) return false;
    const normX = (clientX - rect.left) / rect.width;
    const normY = (clientY - rect.top) / rect.height;
    const isEnemySide = splitValue > 0.05 && normX < splitValue;

    if (this.stateMachine.phase === 'Action' && isEnemySide && this.selectedWeapon) {
      scratchNdc.set(normX * 2 - 1, -normY * 2 + 1);
      scratchRaycaster.setFromCamera(scratchNdc, enemyCamera);
      const hits = scratchRaycaster.intersectObjects(this.enemyHitboxes, false);
      if (hits.length > 0 && hits[0].object.userData.section) {
        const sec = hits[0].object.userData.section as ShipSection;
        this.assignTarget(sec);
        return true;
      }
    }

    if (!isEnemySide) {
      scratchNdc.set(normX * 2 - 1, -normY * 2 + 1);
      scratchRaycaster.setFromCamera(scratchNdc, playerCamera);
      const hits = scratchRaycaster.intersectObjects(this.weaponPickMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.weapon) {
        this.selectWeaponUnit(hits[0].object.userData.weapon as WeaponUnit, rect, playerCamera);
        return true;
      }
      this.clearWeaponSelection();
    }
    return false;
  }

  private assignTarget(section: ShipSection): void {
    if (!this.selectedWeapon) return;
    if (this.selectedWeapon.isAntiAirWeapon) {
      this.selectedWeapon.mode = 'Artillery';
    }
    if (this.applyToShipArtillery) {
      const owner = this.playerShips.find((s) => s.weapons.includes(this.selectedWeapon as WeaponUnit));
      if (owner) {
        for (const w of owner.weapons) {
          if (!w.isDestroyed && !w.isAntiAirWeapon) {
            w.mode = 'AutoFire';
            w.assignedTarget = section;
          }
        }
      }
    }
    this.selectedWeapon.assignedTarget = section;
    this.clearWeaponSelection();
  }

  update(dt: number, elapsed: number): void {
    const phase = this.stateMachine.phase;
    const round = this.stateMachine.rules.roundNumber;
    const range = this.stateMachine.rules.tacticalRange;
    const hasAir = this.airRaids.getNearestAlive(scratchOrigin) !== null;

    let playerAlive = 0;
    let enemyAlive = 0;

    for (let i = 0; i < this.playerShips.length; i++) {
      const ship = this.playerShips[i];
      if (!ship.isSunk) playerAlive += 1;
      ship.update(dt, elapsed, i, phase, range, null, hasAir, this.fx, (unit, target) =>
        this.fireWeapon(unit, target),
      );
    }

    for (let i = 0; i < this.enemyShips.length; i++) {
      const ship = this.enemyShips[i];
      if (!ship.isSunk) enemyAlive += 1;
      const aiTarget = this.enemyAI.getTargetForShip(i, this.playerShips);
      ship.update(dt, elapsed, i + 10, phase, range, aiTarget, false, this.fx, (unit, target) =>
        this.fireWeapon(unit, target),
      );
    }

    this.airRaids.update(dt, phase, round, range, this.playerShips, (target, pos, damage, hit) => {
      this.fx.spawn(hit ? 'explosion' : 'splash', pos, hit ? 2.4 : 1.8, 12);
      if (hit && damage > 0) {
        this.bus.emit('damageDealt', { targetFaction: target.faction, damage, penetrated: true, fireRisk: false });
      }
    });

    this.projectiles.update(
      dt,
      (target, result) => {
        if (result.finalDamage <= 0) return;
        target.getWorldPosition(scratchHitPos);
        this.fx.spawn(result.wasDestroyedNow ? 'explosion' : 'hit', scratchHitPos, result.wasDestroyedNow ? 2.8 : 1.5, 14);
        this.bus.emit('damageDealt', { targetFaction: target.faction, damage: result.finalDamage, penetrated: result.penetrated, fireRisk: result.fireRisk });
        if (target.faction === 'Enemy') this.stateMachine.recordRoundScore(result.finalDamage);
        if (result.wasDestroyedNow) {
          this.bus.emit('sectionDestroyed', { shipName: target.shipName, sectionName: target.name, faction: target.faction });
        }
      },
      (missPos) => this.fx.spawn('splash', missPos, 1.8, 12),
    );

    if (phase === 'Resolution') {
      this.airRaids.clear();
    }

    this.stateMachine.update(playerAlive, enemyAlive);
  }

  private fireWeapon(unit: WeaponUnit, target: ShipSection | null): void {
    const data = unit.assembled.data;
    const range = this.stateMachine.rules.tacticalRange;
    unit.getWorldPosition(scratchOrigin);
    scratchOrigin.y += 0.35;
    this.fx.spawn('muzzle', scratchOrigin, unit.isAntiAirWeapon ? 0.65 : 1.1, 16);

    if (unit.faction === 'Player' && unit.mode === 'AntiAir') {
      const plane = this.airRaids.getNearestAlive(scratchOrigin);
      if (plane) {
        this.fx.spawn('hit', plane.group.position, 1.2, 14);
        this.airRaids.damageUnit(plane, Math.max(7, data.baseDamage * 0.55), (pos) => {
          this.fx.spawn('explosion', pos, 2.8, 12);
          this.stateMachine.recordRoundScore(25);
        });
      }
      return;
    }

    if (!target) return;
    const hitChance = getHitChance(data.rangeAccuracy, range, unit.faction === 'Enemy' ? 0.85 : 1);
    const willHit = Math.random() <= hitChance;
    const dmg = unit.faction === 'Enemy' ? data.baseDamage * 0.65 : data.baseDamage;

    if (unit.faction === 'Player') {
      this.projectiles.spawnTwoStage(scratchOrigin, target, willHit, dmg, data.penetration, range, data.rangeEfficacy);
    } else if (willHit) {
      this.projectiles.spawnDirect(scratchOrigin, target, 'Enemy', dmg, data.penetration, range, data.rangeEfficacy);
    } else {
      target.getWorldPosition(scratchHitPos);
      scratchHitPos.x += (Math.random() - 0.5) * 3.2;
      scratchHitPos.z += (Math.random() - 0.5) * 3.2;
      scratchHitPos.y = 0.25;
      this.fx.spawn('splash', scratchHitPos, 1.5, 12);
    }
  }
}
