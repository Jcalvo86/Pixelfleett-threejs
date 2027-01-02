import * as THREE from 'three';
import type { FxKind } from './PixelFxAtlas';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  sizeStart: number;
  sizeEnd: number;
  age: number;
  lifetime: number;
  c0: number;
  c1: number;
  c2: number;
  stopAtSea: boolean;
}

const MAX_PARTICLES = 1920;
const scratchMatrix = new THREE.Matrix4();
const scratchPos = new THREE.Vector3();
const scratchScale = new THREE.Vector3();
const scratchQuat = new THREE.Quaternion();
const scratchColor = new THREE.Color();

export class PixelParticleSystem {
  readonly mesh: THREE.InstancedMesh;
  private readonly slots: ParticleSlot[] = [];
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        drag: 0,
        sizeStart: 0.12,
        sizeEnd: 0.04,
        age: 0,
        lifetime: 1,
        c0: 0xffffff,
        c1: 0xf97316,
        c2: 0x334155,
        stopAtSea: true,
      });
    }
  }

  emit(kind: FxKind, pos: THREE.Vector3, scale = 1.0): void {
    switch (kind) {
      case 'explosion':
        this.burst(pos, Math.round(54 * Math.min(1.5, scale)), 5.5, 9.5, 14, 0.11, 0.03, 0.45, 0xffffff, 0xf97316, 0xef4444, true);
        this.burst(pos, 30, 3.2, 6.8, 16, 0.09, 0.06, 0.75, 0x475569, 0x1e293b, 0x0f172a, true);
        this.burst(pos, 30, 1.4, 3.2, -1.8, 0.14, 0.24, 1.05, 0x94a3b8, 0x475569, 0x1e293b, false);
        break;
      case 'hit':
        this.burst(pos, 36, 3.8, 6.2, 13, 0.07, 0.02, 0.38, 0xfef08a, 0xf97316, 0x64748b, true);
        break;
      case 'muzzle':
        this.burst(pos, 21, 2.5, 4.5, 4, 0.06, 0.02, 0.22, 0xffffff, 0xfef08a, 0xf97316, false);
        this.burst(pos, 9, 0.9, 1.8, -1.0, 0.09, 0.15, 0.45, 0xcbd5e1, 0x64748b, 0x475569, false);
        break;
      case 'splash':
        this.burst(pos, 54, 2.6, 8.2, 15, 0.075, 0.03, 0.62, 0xffffff, 0xbae6fd, 0x38bdf8, true);
        break;
      case 'fire':
        this.burst(pos, 9, 0.6, 2.2, -1.6, 0.08, 0.03, 0.45, 0xfde047, 0xf97316, 0xdc2626, false);
        break;
      case 'smoke':
        this.burst(pos, 9, 0.7, 2.0, -1.2, 0.11, 0.19, 0.95, 0xcbd5e1, 0x94a3b8, 0x64748b, false);
        break;
      case 'smoke_dark':
        this.burst(pos, 12, 0.8, 2.3, -1.4, 0.12, 0.21, 1.05, 0x475569, 0x334155, 0x1e293b, false);
        break;
    }
  }

  emitWakeFoam(
    pos: THREE.Vector3,
    backX: number,
    backZ: number,
    sideX: number,
    sideZ: number,
    isBow: boolean,
  ): void {
    const count = isBow ? 6 : 3;
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < count; i++) {
        const slot = this.slots[this.cursor];
        this.cursor = (this.cursor + 1) % MAX_PARTICLES;
        const backSpd = (isBow ? 2.4 : 1.5) + Math.random() * 1.4;
        const sideSpd = (isBow ? 1.5 : 0.75) + Math.random() * 0.9;
        slot.active = true;
        slot.x = pos.x + sideX * s * (isBow ? 0.35 : 0.55);
        slot.y = Math.max(0.04, pos.y + 0.06);
        slot.z = pos.z + sideZ * s * (isBow ? 0.35 : 0.55);
        slot.vx = backX * backSpd + sideX * s * sideSpd;
        slot.vy = (isBow ? 2.9 : 1.7) + Math.random() * 1.1;
        slot.vz = backZ * backSpd + sideZ * s * sideSpd;
        slot.gravity = 11.5;
        slot.drag = 0.6;
        slot.sizeStart = isBow ? 0.07 : 0.06;
        slot.sizeEnd = 0.025;
        slot.age = 0;
        slot.lifetime = (isBow ? 0.55 : 0.45) + Math.random() * 0.18;
        // Blue -> light cyan -> white across particle lifetime
        slot.c0 = 0x38bdf8;
        slot.c1 = 0xbae6fd;
        slot.c2 = 0xffffff;
        slot.stopAtSea = true;
      }
    }
  }

  private burst(
    pos: THREE.Vector3,
    count: number,
    spreadXZ: number,
    upVel: number,
    gravity: number,
    sizeStart: number,
    sizeEnd: number,
    lifetime: number,
    c0: number,
    c1: number,
    c2: number,
    stopAtSea: boolean,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      const angle = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * spreadXZ;
      slot.active = true;
      slot.x = pos.x + (Math.random() - 0.5) * 0.35;
      slot.y = pos.y + Math.random() * 0.25;
      slot.z = pos.z + (Math.random() - 0.5) * 0.35;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = upVel * (0.45 + Math.random() * 0.65);
      slot.vz = Math.sin(angle) * spd;
      slot.gravity = gravity;
      slot.drag = 1.6;
      slot.sizeStart = sizeStart * (0.8 + Math.random() * 0.45);
      slot.sizeEnd = sizeEnd;
      slot.age = 0;
      slot.lifetime = lifetime * (0.75 + Math.random() * 0.45);
      slot.c0 = c0;
      slot.c1 = c1;
      slot.c2 = c2;
      slot.stopAtSea = stopAtSea;
    }
  }

  update(dt: number): void {
    let instanceCount = 0;
    const dampFactor = Math.max(0, 1 - dt * 1.4);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const s = this.slots[i];
      if (!s.active) continue;

      s.age += dt;
      if (s.age >= s.lifetime) {
        s.active = false;
        continue;
      }

      s.vy -= s.gravity * dt;
      s.vx *= dampFactor;
      s.vz *= dampFactor;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      if (s.stopAtSea && s.y < 0.04) {
        s.active = false;
        continue;
      }

      const t = s.age / s.lifetime;
      const size = s.sizeStart + (s.sizeEnd - s.sizeStart) * t;
      scratchPos.set(s.x, s.y, s.z);
      scratchScale.set(size, size, size);
      scratchMatrix.compose(scratchPos, scratchQuat, scratchScale);
      this.mesh.setMatrixAt(instanceCount, scratchMatrix);

      scratchColor.setHex(t < 0.33 ? s.c0 : t < 0.7 ? s.c1 : s.c2);
      this.mesh.setColorAt(instanceCount, scratchColor);
      instanceCount += 1;
    }

    this.mesh.count = instanceCount;
    if (instanceCount > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.slots[i].active = false;
    }
    this.mesh.count = 0;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
