import * as THREE from 'three';
import type { RoundDefinition, TacticalCardData } from '@data/types';
import type { EventBus } from '@core/EventBus';
import type { PixelFxPool } from '@vfx/PixelFxPool';
import type { AirRaidSystem } from './AirRaidSystem';
import { CardSystem } from './CardSystem';
import type { CombatEventMap, RoundEndConfig, TacticalRange, WeaponMode } from './CombatEvents';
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
const noopFire = (): void => {};
const ACTION_FIRE_DELAY_SEC = 2.0;

export class CombatController {
  readonly stateMachine: CombatStateMachine;
  readonly projectiles: ProjectilePool;
  readonly playerShips: ShipActor[];
  readonly enemyShips: ShipActor[];
  readonly enemyAI = new EnemyAIController();
  readonly cards: CardSystem;

  private readonly bus: EventBus<CombatEventMap>;
  private readonly fx: PixelFxPool;
  private readonly airRaids: AirRaidSystem;
  private readonly weaponPickMeshes: THREE.Object3D[] = [];
  private readonly enemyHitboxes: THREE.Object3D[] = [];
  private readonly playerShipRoots: THREE.Object3D[] = [];
  private selectedWeapon: WeaponUnit | null = null;
  private selectedWeapons: WeaponUnit[] = [];
  private applyToShipArtillery = false;
  private actionWarmupTimer = 0;
  roundShotsFired = 0;
  roundShotsHit = 0;

  constructor(
    scene: THREE.Scene,
    bus: EventBus<CombatEventMap>,
    playerShips: ShipActor[],
    enemyShips: ShipActor[],
    fx: PixelFxPool,
    airRaids: AirRaidSystem,
    roundEnd?: RoundEndConfig,
    rounds?: RoundDefinition[],
    cardCatalog: readonly TacticalCardData[] = [],
  ) {
    this.bus = bus;
    this.fx = fx;
    this.airRaids = airRaids;
    this.playerShips = playerShips;
    this.enemyShips = enemyShips;
    this.cards = new CardSystem(cardCatalog);
    this.stateMachine = new CombatStateMachine(bus, roundEnd, rounds);
    this.projectiles = new ProjectilePool(scene, 64);

    for (const s of playerShips) {
      this.playerShipRoots.push(s.assembled.root);
      for (const w of s.weapons) this.weaponPickMeshes.push(w.pickMesh);
    }
    for (const s of enemyShips) for (const sec of s.sections) this.enemyHitboxes.push(sec.hitbox);
  }

  get activeSelectedWeapon(): WeaponUnit | null { return this.selectedWeapon; }
  get activeSelectedWeapons(): readonly WeaponUnit[] { return this.selectedWeapons; }
  get isGroupArtilleryEnabled(): boolean { return this.applyToShipArtillery; }
  toggleGroupArtillery(): boolean { this.applyToShipArtillery = !this.applyToShipArtillery; return this.applyToShipArtillery; }
  toggleEnemyTactic(): EnemyAITactic { return this.enemyAI.toggleTactic(); }
  startAction(): void { this.clearWeaponSelection(); this.roundShotsFired = 0; this.roundShotsHit = 0; this.actionWarmupTimer = ACTION_FIRE_DELAY_SEC; this.stateMachine.startAction(); }

  nextRound(): void {
    this.projectiles.clear();
    this.airRaids.clear();
    this.fx.clear();
    this.clearWeaponSelection();
    this.roundShotsFired = 0;
    this.roundShotsHit = 0;
    this.actionWarmupTimer = ACTION_FIRE_DELAY_SEC;
    this.stateMachine.nextRound();
  }

  setRange(range: TacticalRange): void { this.stateMachine.setRange(range); }
  setRangeOrder(delta: -1 | 0 | 1): void { this.stateMachine.setRangeOrder(delta); }

  equipCard(offerIndex: number, replaceSlotIndex?: number): boolean {
    const res = this.cards.equipOffer(offerIndex, replaceSlotIndex);
    if (!res) return false;
    this.syncCardModsToShips();
    this.bus.emit('cardsChanged', { active: this.cards.activeCards, offered: this.cards.offeredCards, equipped: res.equipped, replaced: res.replaced });
    return true;
  }

  prepareCardOffers(): void {
    this.cards.rollOffers();
    this.bus.emit('cardsChanged', { active: this.cards.activeCards, offered: this.cards.offeredCards });
  }

  private syncCardModsToShips(): void {
    const mods = this.cards.getAggregatedMods();
    for (const s of this.playerShips) {
      for (const sec of s.sections) sec.armorBonus = mods.armorBonus;
      for (const w of s.weapons) w.cooldownMult = mods.cooldownMult;
    }
  }

  resetMission(): void {
    this.projectiles.clear();
    this.airRaids.clear();
    this.fx.clear();
    this.clearWeaponSelection();
    this.cards.reset();
    this.syncCardModsToShips();
    this.bus.emit('cardsChanged', { active: this.cards.activeCards, offered: this.cards.offeredCards });
    for (const s of this.playerShips) s.reset();
    for (const s of this.enemyShips) s.reset();
    this.stateMachine.reset();
  }

  selectWeaponUnit(w: WeaponUnit, rect: DOMRect, playerCamera: THREE.Camera): void {
    this.selectedWeapon = w;
    this.selectedWeapons = [w];
    this.emitWeaponSelection(w, w.assembled.data.name, rect, playerCamera, false);
  }

  selectShipWeapons(ship: ShipActor, rect: DOMRect, playerCamera: THREE.Camera): void {
    const alive = ship.weapons.filter((w) => !w.isDestroyed);
    if (alive.length === 0) { this.clearWeaponSelection(); return; }
    this.selectedWeapons = alive;
    this.selectedWeapon = alive[0];
    this.emitWeaponSelection(alive[0], `${ship.assembled.config.shipName} (${alive.length} armas)`, rect, playerCamera, true);
  }

  private emitWeaponSelection(w: WeaponUnit, name: string, rect: DOMRect, playerCamera: THREE.Camera, isShipSelection: boolean): void {
    w.getWorldPosition(scratchProj).project(playerCamera);
    const range = this.stateMachine.rules.tacticalRange;
    this.bus.emit('weaponSelected', {
      weaponId: w.id, name, groupType: w.assembled.data.groupType, mode: w.mode,
      phase: this.stateMachine.phase, health: Math.round(w.currentHealth), maxHealth: Math.round(w.maxHealth),
      baseDamage: w.assembled.data.baseDamage, penetration: w.assembled.data.penetration, cooldown: w.cooldownTotal,
      rangeEfficacy: w.assembled.data.rangeEfficacy, currentRange: range, currentDistanceMeters: getRangeMeters(range),
      hasTarget: w.assignedTarget !== null && !w.assignedTarget.isDestroyed,
      targetSectionName: w.assignedTarget ? `${w.assignedTarget.shipName} (${w.assignedTarget.name})` : null,
      screenX: rect.left + (scratchProj.x * 0.5 + 0.5) * rect.width, screenY: rect.top + (-scratchProj.y * 0.5 + 0.5) * rect.height,
      isShipSelection,
    });
  }

  setSelectedWeaponMode(mode: WeaponMode): void {
    if (this.selectedWeapons.length === 0) return;
    for (const w of this.selectedWeapons) {
      w.mode = mode;
      if (mode === 'AntiAir' || mode === 'Repair' || mode === 'HoldFire') w.assignedTarget = null;
    }
    this.clearWeaponSelection();
  }

  clearWeaponSelection(): void { this.selectedWeapon = null; this.selectedWeapons = []; this.bus.emit('weaponSelected', null); }

  getEnemyFleetStatus(): { current: number; max: number; sections: [number, number, number]; maxSections: [number, number, number] } {
    let current = 0;
    let max = 0;
    const sections: [number, number, number] = [0, 0, 0];
    const maxSections: [number, number, number] = [0, 0, 0];
    for (const s of this.enemyShips) {
      current += s.totalHealth;
      max += s.maxTotalHealth;
    const secCount = Math.min(3, s.sections.length);
      for (let i = 0; i < secCount; i++) { sections[i] += s.sections[i].currentHealth; maxSections[i] += s.sections[i].maxHealth; }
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

    if (this.stateMachine.phase === 'Action' && isEnemySide && this.selectedWeapons.length > 0) {
      scratchNdc.set(normX * 2 - 1, -normY * 2 + 1);
      scratchRaycaster.setFromCamera(scratchNdc, enemyCamera);
      const hits = scratchRaycaster.intersectObjects(this.enemyHitboxes, false);
      if (hits.length > 0 && hits[0].object.userData.section) { this.assignTarget(hits[0].object.userData.section as ShipSection); return true; }
    }

    if (!isEnemySide) {
      scratchNdc.set(normX * 2 - 1, -normY * 2 + 1);
      scratchRaycaster.setFromCamera(scratchNdc, playerCamera);
      const wHits = scratchRaycaster.intersectObjects(this.weaponPickMeshes, false);
      if (wHits.length > 0 && wHits[0].object.userData.weapon) {
        this.selectWeaponUnit(wHits[0].object.userData.weapon as WeaponUnit, rect, playerCamera);
        return true;
      }
      const sHits = scratchRaycaster.intersectObjects(this.playerShipRoots, true);
      if (sHits.length > 0) {
        let node: THREE.Object3D | null = sHits[0].object;
        while (node) {
          const ship = this.playerShips.find((s) => s.assembled.root === node);
          if (ship) { this.selectShipWeapons(ship, rect, playerCamera); return true; }
          node = node.parent;
        }
      }
      this.clearWeaponSelection();
    }
    return false;
  }

  private assignTarget(section: ShipSection): void {
    if (this.selectedWeapons.length === 0) return;
    for (const w of this.selectedWeapons) {
      if (w.isDestroyed) continue;
      if (w.isAntiAirWeapon) w.mode = 'Artillery';
      w.assignedTarget = section;
    }
    const owner = this.selectedWeapon ? this.playerShips.find((s) => s.weapons.includes(this.selectedWeapon as WeaponUnit)) : undefined;
    if (this.applyToShipArtillery && owner) {
      for (const w of owner.weapons) if (!w.isDestroyed && !w.isAntiAirWeapon) { w.mode = 'AutoFire'; w.assignedTarget = section; }
    }
    this.bus.emit('targetAssigned', { targetName: `${section.shipName} (${section.name})`, attackerShipName: owner?.assembled.config.shipName });
    this.clearWeaponSelection();
  }

  update(dt: number, elapsed: number): void {
    const phase = this.stateMachine.phase;
    if (phase === 'Action' && this.actionWarmupTimer > 0) this.actionWarmupTimer = Math.max(0, this.actionWarmupTimer - dt);
    const canFire = phase === 'Action' && this.actionWarmupTimer <= 0;
    const onFire = canFire ? (unit: WeaponUnit, target: ShipSection | null) => this.fireWeapon(unit, target) : noopFire;
    const range = this.stateMachine.rules.tacticalRange;
    const airRaidsEnabled = this.stateMachine.rules.airRaidsEnabled;
    const nearestPlane = this.airRaids.getNearestAlive(scratchOrigin);
    const airTargetPos = nearestPlane ? nearestPlane.group.position : null;

    let playerAlive = 0;
    let enemyAlive = 0;

    for (let i = 0; i < this.playerShips.length; i++) {
      const ship = this.playerShips[i];
      if (!ship.isSunk) playerAlive += 1;
      ship.update(dt, elapsed, i, phase, range, null, airTargetPos, this.fx, onFire);
    }

    for (let i = 0; i < this.enemyShips.length; i++) {
      const ship = this.enemyShips[i];
      if (!ship.isSunk) enemyAlive += 1;
      const aiTarget = this.enemyAI.getTargetForShip(i, this.playerShips);
      ship.update(dt, elapsed, i + 10, phase, range, aiTarget, null, this.fx, onFire);
    }

    if (canFire) {
      this.airRaids.update(dt, phase, airRaidsEnabled, range, this.playerShips, (target, pos, damage, hit) => {
        this.fx.spawn(hit ? 'explosion' : 'splash', pos, hit ? 2.4 : 1.8, 12);
        if (hit && damage > 0) this.bus.emit('damageDealt', { targetFaction: target.faction, damage, penetrated: true, fireRisk: false, worldPos: { x: pos.x, y: pos.y, z: pos.z } });
        else this.bus.emit('waterSplash', { isBomb: true });
      });
    }

    if (phase === 'Action') {
      this.projectiles.update(
        dt,
        (target, result, attackerShipName) => {
          if (result.finalDamage <= 0) return;
          target.getWorldPosition(scratchHitPos);
          this.fx.spawn(result.wasDestroyedNow ? 'explosion' : 'hit', scratchHitPos, result.wasDestroyedNow ? 2.8 : 1.5, 14);
          this.bus.emit('damageDealt', { targetFaction: target.faction, damage: result.finalDamage, penetrated: result.penetrated, fireRisk: result.fireRisk, worldPos: { x: scratchHitPos.x, y: scratchHitPos.y, z: scratchHitPos.z } });
          if (target.faction === 'Enemy') { this.roundShotsHit += 1; this.stateMachine.recordRoundScore(result.finalDamage); }
          if (result.wasDestroyedNow) {
            this.bus.emit('sectionDestroyed', { shipName: target.shipName, sectionName: target.name, faction: target.faction, attackerShipName });
          }
        },
        (missPos) => { this.fx.spawn('splash', missPos, 1.8, 12); this.bus.emit('waterSplash', {}); },
      );
    }

    if (phase === 'Resolution') {
      this.airRaids.clear();
    }

    const objectiveShipId = this.stateMachine.rules.objectiveShipId;
    let objectiveMet = false;
    if (objectiveShipId) {
      const targetShip = this.enemyShips.find((s) => s.assembled.config.id === objectiveShipId || s.id === objectiveShipId);
      objectiveMet = targetShip !== undefined && targetShip.isSunk;
    }

    this.stateMachine.update(dt, playerAlive, enemyAlive, objectiveMet);
  }

  private fireWeapon(unit: WeaponUnit, target: ShipSection | null): void {
    const data = unit.assembled.data;
    const range = this.stateMachine.rules.tacticalRange;
    unit.getMuzzleWorldPosition(scratchOrigin);
    this.fx.spawn('muzzle', scratchOrigin, unit.isAntiAirWeapon ? 0.28 : 0.48, 24);
    this.bus.emit('weaponFired', { isAntiAir: unit.isAntiAirWeapon, isHeavy: data.groupType === 'MainBattery', faction: unit.faction });

    const cardMods = unit.faction === 'Player' ? this.cards.getAggregatedMods() : null;
    if (unit.faction === 'Player' && unit.mode === 'AntiAir') {
      const plane = this.airRaids.getNearestAlive(scratchOrigin);
      if (plane) {
        this.projectiles.spawnTracer(scratchOrigin, plane.group.position);
        this.fx.spawn('hit', plane.group.position, 1.2, 14);
        const aaDmg = Math.max(7, data.baseDamage * 0.55) * (cardMods?.aaDamageMult ?? 1);
        this.airRaids.damageUnit(plane, aaDmg, (pos) => {
          this.fx.spawn('explosion', pos, 2.8, 12);
          this.stateMachine.recordRoundScore(25);
        });
      }
      return;
    }

    if (!target) return;
    const baseHit = getHitChance(data.rangeAccuracy, range, unit.faction === 'Enemy' ? 0.85 : 1);
    const hitChance = Math.max(0.05, Math.min(1, baseHit + (cardMods?.accuracyBonus ?? 0)));
    const willHit = Math.random() <= hitChance;
    const dmg = (unit.faction === 'Enemy' ? data.baseDamage * 0.65 : data.baseDamage) * (cardMods?.damageMult ?? 1);
    const pen = data.penetration + (cardMods?.penetrationBonus ?? 0);

    const owner = (unit.faction === 'Player' ? this.playerShips : this.enemyShips).find((s) => s.weapons.includes(unit));
    const shooterName = owner?.assembled.config.shipName ?? '';
    if (unit.faction === 'Player') {
      this.roundShotsFired += 1;
      this.projectiles.spawnTwoStage(scratchOrigin, target, willHit, dmg, pen, range, data.rangeEfficacy, 'Player', shooterName);
    } else {
      this.projectiles.spawnTwoStage(scratchOrigin, target, willHit, dmg, pen, range, data.rangeEfficacy, 'Enemy', shooterName);
    }
  }
}
