import * as THREE from 'three';
import { degToRad } from '@core/MathUtils';
import type { SlotDefinition } from '@data/types';

export interface SocketEntry {
  slotPath: string;
  slotId: string;
  slotType: SlotDefinition['slotType'];
  node: THREE.Object3D;
  occupied: boolean;
}

export class SocketRegistry {
  private readonly sockets = new Map<string, SocketEntry>();

  registerSlots(parent: THREE.Object3D, slots: SlotDefinition[], parentPath = ''): void {
    for (const def of slots) {
      const node = new THREE.Object3D();
      node.name = `Socket_${def.slotId}`;
      node.position.set(def.localPosition[0], def.localPosition[1], def.localPosition[2]);
      node.rotation.set(
        degToRad(def.localRotation[0]),
        degToRad(def.localRotation[1]),
        degToRad(def.localRotation[2]),
      );
      parent.add(node);

      const slotPath = parentPath ? `${parentPath}/${def.slotId}` : def.slotId;
      this.sockets.set(slotPath, {
        slotPath,
        slotId: def.slotId,
        slotType: def.slotType,
        node,
        occupied: false,
      });
    }
  }

  findFree(slotPath: string): SocketEntry | undefined {
    const exact = this.sockets.get(slotPath);
    if (exact && !exact.occupied) return exact;

    const slashIdx = slotPath.lastIndexOf('/');
    const localId = slashIdx >= 0 ? slotPath.slice(slashIdx + 1) : slotPath;
    for (const entry of this.sockets.values()) {
      if (entry.slotId === localId && !entry.occupied) {
        return entry;
      }
    }
    return undefined;
  }

  getAll(): SocketEntry[] {
    return Array.from(this.sockets.values());
  }
}
