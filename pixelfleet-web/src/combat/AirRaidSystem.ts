import * as THREE from 'three';
import { ObjectPool } from '@core/ObjectPool';
import { applyToonPixelMaterials } from '@render/ToonPixelMaterial';
import type { CombatPhase, TacticalRange } from './CombatEvents';
import type { ShipActor } from './ShipActor';
import type { ShipSection } from './ShipSection';

export interface AirUnitItem {
  group: THREE.Group;
  hp: number;
  maxHp: number;
  dirX: number;
  dirZ: number;
  speed: number;
  lifetime: number;
  bankPhase: number;
  targetSection: ShipSection | null;
  droppedBomb: boolean;
  alive: boolean;
}

const AIR_RANGE_EFFICACY: [number, number, number, number] = [100, 100, 100, 100];
const scratchTarget = new THREE.Vector3();
const scratchPos = new THREE.Vector3();

export class AirRaidSystem {
  private readonly pool: ObjectPool<AirUnitItem>;
  private spawnTimer = 2.0;
  readonly spawnInterval = 4.5;

  constructor(
    scene: THREE.Scene,
    planeTemplate: THREE.Group,
    planeTexture: THREE.Texture | null,
    sunDirection: THREE.Vector3,
    initialSize = 8,
  ) {
    this.pool = new ObjectPool<AirUnitItem>(
      () => {
        const group = planeTemplate.clone(true);
        applyToonPixelMaterials(group, sunDirection);
        if (planeTexture) {
          group.traverse((node) => {
            if (!(node instanceof THREE.Mesh)) return;
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            for (const mat of mats) {
              if (mat instanceof THREE.ShaderMaterial && mat.uniforms.uBaseMap) {
                mat.uniforms.uBaseMap.value = planeTexture;
                if (mat.uniforms.uHasMap) mat.uniforms.uHasMap.value = 1.0;
                if (mat.uniforms.uBaseColor?.value instanceof THREE.Color) {
                  mat.uniforms.uBaseColor.value.setHex(0xffffff);
                }
              }
            }
          });
        }
        group.visible = false;
        scene.add(group);
        return {
          group,
          hp: 25,
          maxHp: 25,
          dirX: -1,
          dirZ: 0,
          speed: 9.5,
          lifetime: 0,
          bankPhase: 0,
          targetSection: null,
          droppedBomb: false,
          alive: false,
        };
      },
      (item) => {
        item.group.visible = false;
        item.alive = false;
        item.targetSection = null;
        item.droppedBomb = false;
        item.lifetime = 0;
      },
      initialSize,
    );
  }

  getNearestAlive(origin: THREE.Vector3): AirUnitItem | null {
    let best: AirUnitItem | null = null;
    let bestDistSq = Infinity;
    for (const u of this.pool.getActive()) {
      if (!u.alive) continue;
      const distSq = origin.distanceToSquared(u.group.position);
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = u;
      }
    }
    return best;
  }

  damageUnit(unit: AirUnitItem, amount: number, onDestroyed: (pos: THREE.Vector3) => void): boolean {
    if (!unit.alive) return false;
    unit.hp -= amount;
    if (unit.hp <= 0) {
      scratchPos.copy(unit.group.position);
      onDestroyed(scratchPos);
      this.pool.release(unit);
      return true;
    }
    return false;
  }

  clear(): void {
    this.spawnTimer = 2.0;
    this.pool.releaseAll();
  }

  update(
    dt: number,
    phase: CombatPhase,
    roundNumber: number,
    range: TacticalRange,
    playerShips: readonly ShipActor[],
    onBombImpact: (target: ShipSection, pos: THREE.Vector3, damage: number, hit: boolean) => void,
  ): void {
    // Spec: Round 1 = surface only, Round 2 = surface + air raids, Round 3+ = surface only
    if (phase !== 'Action' || roundNumber !== 2) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.spawnInterval;
      this.spawnRaidPlane(playerShips);
    }

    const active = this.pool.getActive();
    for (let i = active.length - 1; i >= 0; i--) {
      const u = active[i];
      u.lifetime += dt;
      u.group.position.x += u.dirX * u.speed * dt;
      u.group.position.z += u.dirZ * u.speed * dt;
      u.group.rotation.z = Math.sin(u.lifetime * 2.6 + u.bankPhase) * 0.14;

      if (!u.droppedBomb && u.targetSection && !u.targetSection.isDestroyed) {
        u.targetSection.getWorldPosition(scratchTarget);
        const dx = u.group.position.x - scratchTarget.x;
        const dz = u.group.position.z - scratchTarget.z;
        if (dx * dx + dz * dz < 3.6) {
          u.droppedBomb = true;
          const hit = Math.random() <= 0.75;
          let dmg = 0;
          if (hit) {
            dmg = u.targetSection.applyHit(14, 15, range, AIR_RANGE_EFFICACY).finalDamage;
          }
          onBombImpact(u.targetSection, scratchTarget, dmg, hit);
        }
      }

      if (u.lifetime > 10) {
        this.pool.release(u);
      }
    }
  }

  private spawnRaidPlane(playerShips: readonly ShipActor[]): void {
    const alive = playerShips.filter((s) => !s.isSunk);
    if (alive.length === 0) return;
    const ship = alive[Math.floor(Math.random() * alive.length)];
    const target = ship.getAliveSection(null);
    if (!target) return;

    target.getWorldPosition(scratchTarget);
    const startX = scratchTarget.x + 22;
    const startZ = scratchTarget.z + (Math.random() - 0.5) * 6;
    const dx = scratchTarget.x - startX;
    const dz = scratchTarget.z - startZ;
    const len = Math.hypot(dx, dz) || 1;

    const unit = this.pool.acquire();
    unit.dirX = dx / len;
    unit.dirZ = dz / len;
    unit.speed = 9.5;
    unit.hp = 25;
    unit.maxHp = 25;
    unit.alive = true;
    unit.droppedBomb = false;
    unit.lifetime = 0;
    unit.bankPhase = Math.random() * Math.PI * 2;
    unit.targetSection = target;

    unit.group.position.set(startX, 5.2, startZ);
    unit.group.rotation.set(0, Math.atan2(unit.dirX, unit.dirZ), 0);
    unit.group.visible = true;
  }
}
