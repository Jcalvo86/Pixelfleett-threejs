import * as THREE from 'three';
import { ObjectPool } from '@core/ObjectPool';
import type { TacticalRange } from './CombatEvents';
import type { ShipSection } from './ShipSection';
import { ENEMY_ARTILLERY_WORLD_DIR, PLAYER_ARTILLERY_WORLD_DIR } from './WeaponUnit';

interface ProjectileItem {
  mesh: THREE.Mesh;
  faction: 'Player' | 'Enemy';
  attackerShipName: string;
  twoStage: boolean;
  isTracer: boolean;
  stage: 1 | 2;
  willHit: boolean;
  start: THREE.Vector3;
  end: THREE.Vector3;
  target: ShipSection | null;
  elapsed: number;
  stage1Duration: number;
  stage2Duration: number;
  arcHeight: number;
  damage: number;
  penetration: number;
  range: TacticalRange;
  rangeEfficacy: [number, number, number, number];
}

const PROJ_GEO = new THREE.BoxGeometry(0.16, 0.16, 0.7);
const ALLY_MAT = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const ENEMY_MAT = new THREE.MeshBasicMaterial({ color: 0xfb923c });
const AA_TRACER_MAT = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
const scratchPrev = new THREE.Vector3();

export class ProjectilePool {
  private readonly pool: ObjectPool<ProjectileItem>;
  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene, initialSize = 48) {
    this.scene = scene;
    this.pool = new ObjectPool<ProjectileItem>(
      () => {
        const mesh = new THREE.Mesh(PROJ_GEO, ALLY_MAT);
        mesh.visible = false;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        return {
          mesh,
          faction: 'Player',
          attackerShipName: '',
          twoStage: false,
          isTracer: false,
          stage: 1,
          willHit: true,
          start: new THREE.Vector3(),
          end: new THREE.Vector3(),
          target: null,
          elapsed: 0,
          stage1Duration: 0.75,
          stage2Duration: 0.55,
          arcHeight: 2.4,
          damage: 0,
          penetration: 0,
          range: 2,
          rangeEfficacy: [100, 70, 30, 0],
        };
      },
      (item) => {
        item.mesh.visible = false;
        item.target = null;
        item.elapsed = 0;
        item.stage = 1;
      },
      initialSize,
    );
  }

  /**
   * 2-stage ballistics across dual arenas:
   * Stage 1 exits the shooter's arena; Stage 2 drops onto the target's arena or water miss.
   */
  spawnTwoStage(
    origin: THREE.Vector3,
    target: ShipSection,
    willHit: boolean,
    damage: number,
    penetration: number,
    range: TacticalRange,
    rangeEfficacy: [number, number, number, number],
    faction: 'Player' | 'Enemy' = 'Player',
    attackerShipName = '',
  ): void {
    const item = this.pool.acquire();
    const exitDir = faction === 'Player' ? PLAYER_ARTILLERY_WORLD_DIR : ENEMY_ARTILLERY_WORLD_DIR;
    item.mesh.material = faction === 'Player' ? ALLY_MAT : ENEMY_MAT;
    item.faction = faction;
    item.attackerShipName = attackerShipName;
    item.twoStage = true;
    item.isTracer = false;
    item.stage = 1;
    item.willHit = willHit;
    item.start.copy(origin);
    item.end.copy(origin).addScaledVector(exitDir, 26);
    item.end.y += 1.5;
    item.target = target;
    item.elapsed = 0;
    item.stage1Duration = 0.42;
    item.stage2Duration = 0.28 + range * 0.05;
    item.arcHeight = 0.9;
    item.damage = damage;
    item.penetration = penetration;
    item.range = range;
    item.rangeEfficacy = rangeEfficacy;
    item.mesh.position.copy(origin);
    item.mesh.visible = true;
  }

  spawnDirect(
    origin: THREE.Vector3,
    target: ShipSection,
    faction: 'Player' | 'Enemy',
    damage: number,
    penetration: number,
    range: TacticalRange,
    rangeEfficacy: [number, number, number, number],
  ): void {
    const item = this.pool.acquire();
    item.mesh.material = faction === 'Player' ? ALLY_MAT : ENEMY_MAT;
    item.twoStage = false;
    item.isTracer = false;
    item.stage = 2;
    item.willHit = true;
    item.start.copy(origin);
    target.getWorldPosition(item.end);
    item.target = target;
    item.elapsed = 0;
    item.stage2Duration = 0.36 + range * 0.08;
    item.arcHeight = 0.9 + range * 0.35;
    item.damage = damage;
    item.penetration = penetration;
    item.range = range;
    item.rangeEfficacy = rangeEfficacy;
    item.mesh.position.copy(origin);
    item.mesh.visible = true;
  }

  spawnTracer(origin: THREE.Vector3, targetPos: THREE.Vector3): void {
    const item = this.pool.acquire();
    item.mesh.material = AA_TRACER_MAT;
    item.twoStage = false;
    item.isTracer = true;
    item.stage = 2;
    item.willHit = false;
    item.start.copy(origin);
    item.end.copy(targetPos);
    item.target = null;
    item.elapsed = 0;
    item.stage2Duration = 0.14;
    item.arcHeight = 0.08;
    item.mesh.position.copy(origin);
    item.mesh.visible = true;
  }

  update(
    dt: number,
    onImpact: (target: ShipSection, result: ReturnType<ShipSection['applyHit']>, attackerShipName: string) => void,
    onMissSplash: (pos: THREE.Vector3) => void,
  ): void {
    const active = this.pool.getActive();
    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      p.elapsed += dt;
      const dur = p.stage === 1 ? p.stage1Duration : p.stage2Duration;
      const t = Math.min(1, p.elapsed / dur);

      scratchPrev.copy(p.mesh.position);
      p.mesh.position.lerpVectors(p.start, p.end, t);
      p.mesh.position.y += Math.sin(t * Math.PI) * p.arcHeight;
      if (t < 0.99 && scratchPrev.distanceToSquared(p.mesh.position) > 0.0001) {
        p.mesh.lookAt(
          p.mesh.position.x + (p.mesh.position.x - scratchPrev.x),
          p.mesh.position.y + (p.mesh.position.y - scratchPrev.y),
          p.mesh.position.z + (p.mesh.position.z - scratchPrev.z),
        );
      }

      if (t >= 1) {
        if (p.twoStage && p.stage === 1 && p.target) {
          p.stage = 2;
          p.elapsed = 0;
          p.target.getWorldPosition(p.end);
          if (!p.willHit) {
            p.end.x += (Math.random() - 0.5) * 4.5;
            p.end.z += (Math.random() - 0.5) * 4.5;
            p.end.y = 0.25;
          }
          if (p.faction === 'Player') {
            p.start.set(p.end.x - 16, p.end.y + 5.5, p.end.z - 11);
          } else {
            p.start.set(p.end.x + 16, p.end.y + 5.5, p.end.z - 11);
          }
          p.arcHeight = 0.65;
          continue;
        }

        if (p.willHit && p.target) {
          const hit = p.target.applyHit(p.damage, p.penetration, p.range, p.rangeEfficacy);
          onImpact(p.target, hit, p.attackerShipName);
        } else if (!p.isTracer) {
          onMissSplash(p.end);
        }
        this.pool.release(p);
      }
    }
  }

  clear(): void {
    this.pool.releaseAll();
  }
}
