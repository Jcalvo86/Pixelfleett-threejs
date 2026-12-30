import * as THREE from 'three';
import { HEX_RADIUS, hexKey, hexToWorld, type HexCoord } from './HexMath';

export type HexCellState = 'empty' | 'occupied' | 'selected' | 'hover';

const STATE_RING_COLORS: Record<HexCellState, number> = {
  empty: 0x38bdf8,
  occupied: 0x22c55e,
  selected: 0xfacc15,
  hover: 0x7dd3fc,
};

const STATE_FILL_COLORS: Record<HexCellState, number> = {
  empty: 0x0ea5e9,
  occupied: 0x16a34a,
  selected: 0xeab308,
  hover: 0x38bdf8,
};

const scratchMatrix = new THREE.Matrix4();
const scratchColor = new THREE.Color();

export class HexGridMesh {
  readonly group = new THREE.Group();
  readonly cols: number;
  readonly rows: number;
  readonly heightY: number;

  private readonly ringMesh: THREE.InstancedMesh;
  private readonly fillMesh: THREE.InstancedMesh;
  private readonly indexByKey = new Map<string, number>();
  private readonly coords: HexCoord[] = [];
  private readonly centerWorld = new THREE.Vector3();

  constructor(cols = 7, rows = 5, heightY = 0.05) {
    this.cols = cols;
    this.rows = rows;
    this.heightY = heightY;

    const list: HexCoord[] = [];
    for (let x = 0; x < cols; x++) {
      const colRows = x % 2 !== 0 ? rows + 1 : rows;
      for (let y = 0; y < colRows; y++) {
        list.push({ x, y });
      }
    }
    this.coords = list;

    const ringGeo = new THREE.RingGeometry(HEX_RADIUS * 0.84, HEX_RADIUS * 0.96, 6);
    ringGeo.rotateX(-Math.PI / 2);

    const fillGeo = new THREE.CircleGeometry(HEX_RADIUS * 0.84, 6);
    fillGeo.rotateX(-Math.PI / 2);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });

    this.ringMesh = new THREE.InstancedMesh(ringGeo, ringMat, list.length);
    this.fillMesh = new THREE.InstancedMesh(fillGeo, fillMat, list.length);

    let sumX = 0;
    let sumZ = 0;
    for (let i = 0; i < list.length; i++) {
      const coord = list[i];
      const wp = hexToWorld(coord, heightY);
      sumX += wp.x;
      sumZ += wp.z;

      scratchMatrix.makeTranslation(wp.x, wp.y, wp.z);
      this.ringMesh.setMatrixAt(i, scratchMatrix);
      this.fillMesh.setMatrixAt(i, scratchMatrix);

      scratchColor.setHex(STATE_RING_COLORS.empty);
      this.ringMesh.setColorAt(i, scratchColor);
      scratchColor.setHex(STATE_FILL_COLORS.empty);
      this.fillMesh.setColorAt(i, scratchColor);

      this.indexByKey.set(hexKey(coord), i);
    }

    this.ringMesh.instanceMatrix.needsUpdate = true;
    this.fillMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;
    if (this.fillMesh.instanceColor) this.fillMesh.instanceColor.needsUpdate = true;

    this.centerWorld.set(sumX / Math.max(1, list.length), heightY, sumZ / Math.max(1, list.length));
    this.group.add(this.fillMesh, this.ringMesh);
  }

  setCellState(coord: HexCoord, state: HexCellState): void {
    const idx = this.indexByKey.get(hexKey(coord));
    if (idx === undefined) return;
    scratchColor.setHex(STATE_RING_COLORS[state]);
    this.ringMesh.setColorAt(idx, scratchColor);
    scratchColor.setHex(STATE_FILL_COLORS[state]);
    this.fillMesh.setColorAt(idx, scratchColor);
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;
    if (this.fillMesh.instanceColor) this.fillMesh.instanceColor.needsUpdate = true;
  }

  resetAll(): void {
    for (const c of this.coords) {
      this.setCellState(c, 'empty');
    }
  }

  hasCell(coord: HexCoord): boolean {
    return this.indexByKey.has(hexKey(coord));
  }

  getCenterWorld(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.centerWorld).add(this.group.position);
  }

  tryGetCellAtWorldPos(worldX: number, worldZ: number): HexCoord | null {
    const localX = worldX - this.group.position.x;
    const localZ = worldZ - this.group.position.z;
    const maxDistSq = (HEX_RADIUS * 1.05) * (HEX_RADIUS * 1.05);
    let bestDistSq = Infinity;
    let best: HexCoord | null = null;

    for (let i = 0; i < this.coords.length; i++) {
      const c = this.coords[i];
      const wp = hexToWorld(c, this.heightY);
      const dx = localX - wp.x;
      const dz = localZ - wp.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= maxDistSq && distSq < bestDistSq) {
        bestDistSq = distSq;
        best = c;
      }
    }
    return best;
  }

  dispose(): void {
    this.ringMesh.geometry.dispose();
    this.fillMesh.geometry.dispose();
    (this.ringMesh.material as THREE.Material).dispose();
    (this.fillMesh.material as THREE.Material).dispose();
  }
}
