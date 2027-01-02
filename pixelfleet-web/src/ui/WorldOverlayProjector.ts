import * as THREE from 'three';
import type { CombatPhase, TacticalRange } from '@combat/CombatEvents';
import type { ShipActor } from '@combat/ShipActor';
import type { ShipSection } from '@combat/ShipSection';
import type { WeaponUnit } from '@combat/WeaponUnit';
import { DamageNumberOverlay } from './DamageNumberOverlay';

interface ShipOverlayEntry {
  ship: ShipActor;
  container: HTMLDivElement;
  fill: HTMLDivElement;
  label: HTMLSpanElement;
  lastHpText: string;
}

interface SegmentOverlayEntry {
  ship: ShipActor;
  section: ShipSection;
  container: HTMLDivElement;
  ring: SVGCircleElement;
}

interface WeaponOverlayEntry {
  unit: WeaponUnit;
  badge: HTMLDivElement;
  fill: HTMLDivElement;
  alert: HTMLSpanElement;
}

const DONUT_RADIUS = 9;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
const DONUT_SVG =
  `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">` +
  `<circle cx="12" cy="12" r="${DONUT_RADIUS}" fill="rgba(15,23,42,0.72)" stroke="rgba(15,23,42,0.9)" stroke-width="4"/>` +
  `<circle class="donut-fill" cx="12" cy="12" r="${DONUT_RADIUS}" fill="none" stroke="#22c55e" stroke-width="3" ` +
  `stroke-dasharray="${DONUT_CIRCUMFERENCE.toFixed(2)}" stroke-dashoffset="0" transform="rotate(-90 12 12)"/>` +
  `</svg>`;

const SEGMENT_ANCHOR_Y = 0.55;

const CROSSHAIR_SVG =
  '<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">' +
  '<circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" stroke-width="2"/>' +
  '<line x1="18" y1="0" x2="18" y2="7" stroke="currentColor" stroke-width="2"/>' +
  '<line x1="18" y1="29" x2="18" y2="36" stroke="currentColor" stroke-width="2"/>' +
  '<line x1="0" y1="18" x2="7" y2="18" stroke="currentColor" stroke-width="2"/>' +
  '<line x1="29" y1="18" x2="36" y2="18" stroke="currentColor" stroke-width="2"/>' +
  '</svg>';

const scratchWorld = new THREE.Vector3();
const scratchAllTargets: ShipSection[] = [];
const scratchSelectedTargets: ShipSection[] = [];

export class WorldOverlayProjector {
  private readonly layer: HTMLDivElement;
  private readonly shipEntries: ShipOverlayEntry[] = [];
  private readonly segmentEntries: SegmentOverlayEntry[] = [];
  private readonly weaponEntries: WeaponOverlayEntry[] = [];
  private readonly allPlayerWeapons: WeaponUnit[] = [];
  private readonly reticles: HTMLDivElement[] = [];
  private readonly damageNumbers: DamageNumberOverlay;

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
      container.className = 'world-ship-hud';
      const label = document.createElement('span');
      label.className = ship.faction === 'Enemy' ? 'world-ship-hp-label enemy' : 'world-ship-hp-label';
      const bar = document.createElement('div');
      bar.className = 'world-ship-hp';
      const fill = document.createElement('div');
      fill.className = ship.faction === 'Enemy' ? 'world-ship-hp-fill enemy' : 'world-ship-hp-fill';
      bar.appendChild(fill);
      if (ship.faction === 'Enemy') {
        const nameEl = document.createElement('span');
        nameEl.className = 'world-ship-name enemy';
        nameEl.textContent = ship.assembled.config.shipName;
        container.append(nameEl, label, bar);
      } else {
        container.append(label, bar);
      }
      this.layer.appendChild(container);
      this.shipEntries.push({ ship, container, fill, label, lastHpText: '' });

      for (const section of ship.sections) {
        const segEl = document.createElement('div');
        segEl.className = 'world-segment-donut';
        segEl.style.position = 'absolute';
        segEl.style.top = '0';
        segEl.style.left = '0';
        segEl.style.width = '24px';
        segEl.style.height = '24px';
        segEl.innerHTML = DONUT_SVG;
        const ring = segEl.querySelector('.donut-fill') as SVGCircleElement;
        this.layer.appendChild(segEl);
        this.segmentEntries.push({ ship, section, container: segEl, ring });
      }
    }

    for (const ship of playerShips) {
      for (const unit of ship.weapons) {
        this.allPlayerWeapons.push(unit);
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

    for (let i = 0; i < 12; i++) {
      const r = document.createElement('div');
      r.className = 'target-crosshair idle';
      r.innerHTML = CROSSHAIR_SVG;
      r.style.display = 'none';
      this.layer.appendChild(r);
      this.reticles.push(r);
    }

    this.damageNumbers = new DamageNumberOverlay(this.layer, 20);
  }

  spawnDamage(
    pos: { x: number; y: number; z: number },
    damage: number,
    targetFaction: 'Player' | 'Enemy',
    penetrated: boolean,
  ): void {
    this.damageNumbers.spawn(pos, damage, targetFaction, penetrated);
  }

  update(
    dt: number,
    playerCamera: THREE.Camera,
    enemyCamera: THREE.Camera,
    width: number,
    height: number,
    splitValue: number,
    phase: CombatPhase,
    range: TacticalRange,
    selectedWeapons: readonly WeaponUnit[],
  ): void {
    const showEnemySplit = splitValue > 0.05;

    for (const entry of this.shipEntries) {
      const { ship, container, fill, label } = entry;
      if (ship.isSunk || (ship.faction === 'Enemy' && !showEnemySplit)) {
        container.style.display = 'none';
        continue;
      }

      const isEnemy = ship.faction === 'Enemy';
      const cam = isEnemy ? enemyCamera : playerCamera;
      ship.getWorldCenter(scratchWorld).project(cam);
      const x = Math.round((scratchWorld.x * 0.5 + 0.5) * width);
      const y = Math.round((-scratchWorld.y * 0.5 + 0.5) * height);
      const normX = x / Math.max(1, width);
      const insideSplit = !showEnemySplit || (isEnemy ? normX < splitValue : normX >= splitValue);

      if (scratchWorld.z < -1 || scratchWorld.z > 1 || !insideSplit) {
        container.style.display = 'none';
        continue;
      }

      const cur = Math.max(0, Math.round(ship.totalHealth));
      const max = Math.max(1, Math.round(ship.maxTotalHealth));
      const text = `${cur} / ${max}`;
      if (entry.lastHpText !== text) {
        entry.lastHpText = text;
        label.textContent = text;
      }
      fill.style.width = `${Math.max(0, Math.min(100, (cur / max) * 100)).toFixed(1)}%`;
      container.style.display = 'flex';
      container.style.transform = `translate3d(${x - 38}px, ${y - 24}px, 0)`;
    }

    for (const seg of this.segmentEntries) {
      const { ship, section, container, ring } = seg;
      if (ship.isSunk || (ship.faction === 'Enemy' && !showEnemySplit)) {
        container.style.display = 'none';
        continue;
      }
      const isEnemy = ship.faction === 'Enemy';
      const cam = isEnemy ? enemyCamera : playerCamera;
      section.getWorldPosition(scratchWorld);
      scratchWorld.y = SEGMENT_ANCHOR_Y;
      scratchWorld.project(cam);
      const x = Math.round((scratchWorld.x * 0.5 + 0.5) * width);
      const y = Math.round((-scratchWorld.y * 0.5 + 0.5) * height);
      const normX = x / Math.max(1, width);
      const insideSplit = !showEnemySplit || (isEnemy ? normX < splitValue : normX >= splitValue);
      if (scratchWorld.z < -1 || scratchWorld.z > 1 || !insideSplit) {
        container.style.display = 'none';
        continue;
      }
      const ratio = Math.max(0, Math.min(1, section.healthRatio));
      ring.setAttribute('stroke-dashoffset', `${(DONUT_CIRCUMFERENCE * (1 - ratio)).toFixed(2)}`);
      ring.setAttribute('stroke', ratio <= 0.35 ? '#ef4444' : ratio <= 0.7 ? '#facc15' : '#22c55e');
      container.style.display = 'block';
      container.style.transform = `translate3d(${x - 12}px, ${y - 12}px, 0)`;
    }

    const showWeaponBars = phase === 'Action';
    for (const entry of this.weaponEntries) {
      const { unit, badge, fill, alert } = entry;
      if (!showWeaponBars || unit.isDestroyed) {
        badge.style.display = 'none';
        continue;
      }

      unit.getWorldPosition(scratchWorld);
      scratchWorld.y += 0.75;
      scratchWorld.project(playerCamera);
      const x = Math.round((scratchWorld.x * 0.5 + 0.5) * width);
      const y = Math.round((-scratchWorld.y * 0.5 + 0.5) * height);
      const normX = x / Math.max(1, width);
      const insideSplit = !showEnemySplit || normX >= splitValue;

      if (scratchWorld.z < -1 || scratchWorld.z > 1 || !insideSplit) {
        badge.style.display = 'none';
        continue;
      }

      badge.classList.toggle('selected', selectedWeapons.includes(unit));
      const isSurfaceRole = unit.mode !== 'AntiAir' && unit.mode !== 'Repair' && unit.mode !== 'HoldFire';
      const outOfRange = phase === 'Action' && isSurfaceRole && !unit.isDestroyed && !unit.isInRange(range);
      if (outOfRange) {
        alert.textContent = '⊘';
        alert.classList.add('out-of-range');
        alert.style.display = 'block';
      } else if (phase === 'Action' && unit.needsTargetMarker) {
        alert.textContent = '!';
        alert.classList.remove('out-of-range');
        alert.style.display = 'block';
      } else {
        alert.style.display = 'none';
      }
      fill.style.width = `${(unit.reloadProgress * 100).toFixed(1)}%`;
      badge.style.display = 'flex';
      badge.style.transform = `translate3d(${x - 16}px, ${y - 16}px, 0)`;
    }

    scratchAllTargets.length = 0;
    scratchSelectedTargets.length = 0;
    if (showEnemySplit) {
      for (let i = 0; i < selectedWeapons.length; i++) {
        const tgt = selectedWeapons[i].assignedTarget;
        if (tgt && !tgt.isDestroyed && !scratchSelectedTargets.includes(tgt)) {
          scratchSelectedTargets.push(tgt);
        }
      }
      for (let i = 0; i < this.allPlayerWeapons.length; i++) {
        const w = this.allPlayerWeapons[i];
        if (w.isDestroyed || w.mode === 'AntiAir' || w.mode === 'Repair' || w.mode === 'HoldFire') continue;
        const tgt = w.assignedTarget;
        if (tgt && !tgt.isDestroyed && !scratchAllTargets.includes(tgt)) {
          scratchAllTargets.push(tgt);
        }
      }
    }

    for (let i = 0; i < this.reticles.length; i++) {
      const ret = this.reticles[i];
      if (i >= scratchAllTargets.length) {
        ret.style.display = 'none';
        continue;
      }
      const tgt = scratchAllTargets[i];
      tgt.getWorldPosition(scratchWorld);
      scratchWorld.y = SEGMENT_ANCHOR_Y;
      scratchWorld.project(enemyCamera);
      const x = Math.round((scratchWorld.x * 0.5 + 0.5) * width);
      const y = Math.round((-scratchWorld.y * 0.5 + 0.5) * height);
      if (scratchWorld.z >= -1 && scratchWorld.z <= 1 && x / Math.max(1, width) < splitValue) {
        const isSelected = scratchSelectedTargets.includes(tgt);
        ret.classList.toggle('selected', isSelected);
        ret.classList.toggle('idle', !isSelected);
        ret.style.display = 'block';
        ret.style.transform = `translate3d(${x - 18}px, ${y - 18}px, 0)`;
      } else {
        ret.style.display = 'none';
      }
    }

    this.damageNumbers.update(dt, playerCamera, enemyCamera, width, height, splitValue);
  }

  dispose(): void {
    this.layer.remove();
  }
}
