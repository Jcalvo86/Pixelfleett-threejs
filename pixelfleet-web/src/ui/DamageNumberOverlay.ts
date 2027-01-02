import * as THREE from 'three';

interface FloatingDamageItem {
  el: HTMLDivElement;
  active: boolean;
  elapsed: number;
  duration: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  isEnemy: boolean;
  driftX: number;
}

const scratchProj = new THREE.Vector3();

export class DamageNumberOverlay {
  private readonly items: FloatingDamageItem[] = [];

  constructor(layer: HTMLElement, poolSize = 20) {
    for (let i = 0; i < poolSize; i++) {
      const el = document.createElement('div');
      el.className = 'floating-damage';
      el.style.display = 'none';
      layer.appendChild(el);
      this.items.push({
        el,
        active: false,
        elapsed: 0,
        duration: 0.85,
        worldX: 0,
        worldY: 0,
        worldZ: 0,
        isEnemy: true,
        driftX: 0,
      });
    }
  }

  spawn(
    pos: { x: number; y: number; z: number },
    damage: number,
    targetFaction: 'Player' | 'Enemy',
    penetrated: boolean,
  ): void {
    const slot = this.items.find((it) => !it.active) ?? this.items[0];
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = penetrated ? 0.95 : 0.8;
    slot.worldX = pos.x;
    slot.worldY = pos.y + 0.9;
    slot.worldZ = pos.z;
    slot.isEnemy = targetFaction === 'Enemy';
    slot.driftX = (Math.random() - 0.5) * 24;
    slot.el.textContent = `-${Math.round(damage)}`;
    slot.el.className = `floating-damage ${slot.isEnemy ? 'to-enemy' : 'to-player'}${penetrated ? ' crit' : ''}`;
    slot.el.style.opacity = '1';
    slot.el.style.display = 'block';
  }

  update(
    dt: number,
    playerCamera: THREE.Camera,
    enemyCamera: THREE.Camera,
    width: number,
    height: number,
    splitValue: number,
  ): void {
    const showEnemySplit = splitValue > 0.05;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.active) continue;
      it.elapsed += dt;
      if (it.elapsed >= it.duration) {
        it.active = false;
        it.el.style.display = 'none';
        continue;
      }
      const t = it.elapsed / it.duration;
      const cam = it.isEnemy ? enemyCamera : playerCamera;
      scratchProj.set(it.worldX, it.worldY, it.worldZ).project(cam);
      const x = Math.round((scratchProj.x * 0.5 + 0.5) * width + it.driftX * t);
      const y = Math.round((-scratchProj.y * 0.5 + 0.5) * height - t * 44);
      const inBounds = !showEnemySplit || (it.isEnemy ? x / Math.max(1, width) < splitValue : x / Math.max(1, width) >= splitValue);
      if (scratchProj.z < -1 || scratchProj.z > 1 || !inBounds) {
        it.el.style.display = 'none';
        continue;
      }
      it.el.style.display = 'block';
      it.el.style.opacity = `${(1 - t * t).toFixed(2)}`;
      it.el.style.transform = `translate3d(${x - 16}px, ${y - 10}px, 0)`;
    }
  }
}
