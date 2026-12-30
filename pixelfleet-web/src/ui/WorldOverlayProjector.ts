import * as THREE from 'three';
import type { CombatPhase } from '@combat/CombatEvents';
import type { ShipActor } from '@combat/ShipActor';
import type { WeaponUnit } from '@combat/WeaponUnit';

interface ShipOverlayEntry {
  ship: ShipActor;
  container: HTMLDivElement;
  fill: HTMLDivElement;
}

interface WeaponOverlayEntry {
  unit: WeaponUnit;
  badge: HTMLDivElement;
  fill: HTMLDivElement;
  alert: HTMLSpanElement;
}

const scratchWorld = new THREE.Vector3();

export class WorldOverlayProjector {
  private readonly layer: HTMLDivElement;
  private readonly shipEntries: ShipOverlayEntry[] = [];
  private readonly weaponEntries: WeaponOverlayEntry[] = [];
  private readonly reticle: HTMLDivElement;

  constructor(
    root: HTMLElement,
    playerShips: ShipActor[],
    enemyShips: ShipActor[],
    onWeaponBadgeClick: (unit: WeaponUnit) => void,
  ) {
    this.layer = document.createElement('div');
    this.layer.className = 'world-overlay-layer';
    root.appendChild(this.layer);

    for (const ship of [...playerShips, ...enemyShips]) {
      const container = document.createElement('div');
      container.className = 'world-ship-hp';
      const fill = document.createElement('div');
      fill.className = ship.faction === 'Enemy' ? 'world-ship-hp-fill enemy' : 'world-ship-hp-fill';
      container.appendChild(fill);
      this.layer.appendChild(container);
      this.shipEntries.push({ ship, container, fill });
    }

    for (const ship of playerShips) {
      for (const unit of ship.weapons) {
        const badge = document.createElement('div');
        badge.className = 'world-weapon-badge';
        const alert = document.createElement('span');
        alert.className = 'world-weapon-alert';
        alert.textContent = '!';
        const bar = document.createElement('div');
        bar.className = 'world-weapon-reload';
        const fill = document.createElement('div');
        fill.className = 'world-weapon-reload-fill';
        bar.appendChild(fill);
        badge.append(alert, bar);
        badge.addEventListener('click', (e) => {
          e.stopPropagation();
          onWeaponBadgeClick(unit);
        });
        this.layer.appendChild(badge);
        this.weaponEntries.push({ unit, badge, fill, alert });
      }
    }

    this.reticle = document.createElement('div');
    this.reticle.className = 'target-reticle';
    this.reticle.style.display = 'none';
    this.layer.appendChild(this.reticle);
  }

  update(
    playerCamera: THREE.Camera,
    enemyCamera: THREE.Camera,
    width: number,
    height: number,
    splitValue: number,
    phase: CombatPhase,
    selectedWeapon: WeaponUnit | null,
  ): void {
    const showEnemySplit = splitValue > 0.05;

    for (const entry of this.shipEntries) {
      const { ship, container, fill } = entry;
      if (ship.isSunk || (ship.faction === 'Enemy' && !showEnemySplit)) {
        container.style.display = 'none';
        continue;
      }

      const isEnemy = ship.faction === 'Enemy';
      const cam = isEnemy ? enemyCamera : playerCamera;
      ship.getWorldCenter(scratchWorld).project(cam);
      const x = (scratchWorld.x * 0.5 + 0.5) * width;
      const y = (-scratchWorld.y * 0.5 + 0.5) * height;
      const normX = x / Math.max(1, width);
      const insideSplit = !showEnemySplit || (isEnemy ? normX < splitValue : normX >= splitValue);

      if (scratchWorld.z < -1 || scratchWorld.z > 1 || !insideSplit) {
        container.style.display = 'none';
        continue;
      }

      const pct = Math.max(0, Math.min(100, (ship.totalHealth / Math.max(1, ship.maxTotalHealth)) * 100));
      fill.style.width = `${pct.toFixed(1)}%`;
      container.style.display = 'block';
      container.style.transform = `translate3d(${(x - 32).toFixed(1)}px, ${(y - 12).toFixed(1)}px, 0)`;
    }

    for (const entry of this.weaponEntries) {
      const { unit, badge, fill, alert } = entry;
      if (unit.isDestroyed) {
        badge.style.display = 'none';
        continue;
      }

      unit.getWorldPosition(scratchWorld);
      scratchWorld.y += 0.75;
      scratchWorld.project(playerCamera);
      const x = (scratchWorld.x * 0.5 + 0.5) * width;
      const y = (-scratchWorld.y * 0.5 + 0.5) * height;
      const normX = x / Math.max(1, width);
      const insideSplit = !showEnemySplit || normX >= splitValue;

      if (scratchWorld.z < -1 || scratchWorld.z > 1 || !insideSplit) {
        badge.style.display = 'none';
        continue;
      }

      badge.classList.toggle('selected', selectedWeapon === unit);
      alert.style.display = phase === 'Action' && unit.needsTargetMarker ? 'block' : 'none';
      fill.style.width = `${(unit.reloadProgress * 100).toFixed(1)}%`;
      badge.style.display = 'flex';
      badge.style.transform = `translate3d(${(x - 16).toFixed(1)}px, ${(y - 16).toFixed(1)}px, 0)`;
    }

    const tgt = selectedWeapon?.assignedTarget;
    if (showEnemySplit && tgt && !tgt.isDestroyed) {
      tgt.getWorldPosition(scratchWorld).project(enemyCamera);
      const x = (scratchWorld.x * 0.5 + 0.5) * width;
      const y = (-scratchWorld.y * 0.5 + 0.5) * height;
      if (x / Math.max(1, width) < splitValue) {
        this.reticle.textContent = `⌖ ${tgt.name.toUpperCase()}`;
        this.reticle.style.display = 'block';
        this.reticle.style.transform = `translate3d(${(x - 28).toFixed(1)}px, ${(y - 12).toFixed(1)}px, 0)`;
        return;
      }
    }
    this.reticle.style.display = 'none';
  }

  dispose(): void {
    this.layer.remove();
  }
}
