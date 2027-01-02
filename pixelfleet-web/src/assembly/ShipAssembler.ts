import * as THREE from 'three';
import type { AssetManager } from '@assets/AssetManager';
import type { CatalogRepository } from '@data/CatalogRepository';
import type { ConfiguredShipData, WeaponData } from '@data/types';
import { applyToonPixelMaterials } from '@render/ToonPixelMaterial';
import { applyShipAppearance } from './ShipAppearanceApplier';
import { SocketRegistry } from './SocketRegistry';

export interface AssembledWeapon {
  data: WeaponData;
  root: THREE.Group;
  slotPath: string;
  yawNode: THREE.Object3D;
  pitchNode: THREE.Object3D | null;
  muzzleNodes: THREE.Object3D[];
  muzzleOffsets: Array<[number, number, number]>;
}

function resolveWeaponRig(model: THREE.Group, data: WeaponData): Omit<AssembledWeapon, 'data' | 'root' | 'slotPath'> {
  const rig = data.rig;
  const yawNode = (rig?.yawNodeName && model.getObjectByName(rig.yawNodeName)) || model;
  const pitchNode = (rig?.pitchNodeName && model.getObjectByName(rig.pitchNodeName)) || null;
  const muzzleNodes: THREE.Object3D[] = [];

  if (rig?.muzzleNodeNames?.length) {
    for (const name of rig.muzzleNodeNames) {
      const found = model.getObjectByName(name);
      if (found) muzzleNodes.push(found);
    }
  } else {
    model.traverse((child) => {
      const n = child.name.toLowerCase();
      if (n.includes('muzzle') || n.includes('firepoint') || n.includes('boca')) {
        muzzleNodes.push(child);
      }
    });
  }

  const muzzleOffsets: Array<[number, number, number]> = rig?.muzzleOffsets?.length
    ? rig.muzzleOffsets
    : [[0, 0.25, 0.9]];

  return { yawNode, pitchNode, muzzleNodes, muzzleOffsets };
}

export interface AssembledShip {
  config: ConfiguredShipData;
  root: THREE.Group;
  sockets: SocketRegistry;
  superstructures: THREE.Group[];
  weapons: AssembledWeapon[];
}

export class ShipAssembler {
  private readonly assets: AssetManager;
  private readonly catalog: CatalogRepository;
  private readonly sunDirection: THREE.Vector3;

  constructor(assets: AssetManager, catalog: CatalogRepository, sunDirection: THREE.Vector3) {
    this.assets = assets;
    this.catalog = catalog;
    this.sunDirection = sunDirection;
  }

  async buildShip(shipId: string): Promise<AssembledShip> {
    const config = this.catalog.getShip(shipId);
    if (!config) {
      throw new Error(`ShipAssembler: unknown shipId '${shipId}'`);
    }
    const hullData = this.catalog.getHull(config.hullId);
    if (!hullData) {
      throw new Error(`ShipAssembler: unknown hullId '${config.hullId}'`);
    }

    const root = new THREE.Group();
    root.name = config.shipName;

    const hullModel = await this.assets.loadModel(hullData.modelUrl);
    root.add(hullModel);

    const sockets = new SocketRegistry();
    sockets.registerSlots(root, hullData.installedSlots);

    const superstructures: THREE.Group[] = [];
    const weapons: AssembledWeapon[] = [];
    const weaponRoots: THREE.Object3D[] = [];

    // Pass 1: mount superstructures first so their subSlots become available
    for (const entry of config.installations) {
      if (!entry.superstructureId) continue;
      const ssData = this.catalog.getSuperstructure(entry.superstructureId);
      const target = sockets.findFree(entry.slotPath);
      if (!ssData || !target) continue;

      const model = await this.assets.loadModel(ssData.modelUrl);
      target.node.add(model);
      target.occupied = true;
      superstructures.push(model);

      if (ssData.subSlots.length > 0) {
        sockets.registerSlots(model, ssData.subSlots, target.slotPath);
      }
    }

    // Pass 2: mount weapons and objects
    for (const entry of config.installations) {
      if (entry.weaponId) {
        const wData = this.catalog.getWeapon(entry.weaponId);
        const target = sockets.findFree(entry.slotPath);
        if (!wData || !target) continue;

        const model = await this.assets.loadModel(wData.modelUrl);
        target.node.add(model);
        target.occupied = true;
        const rig = resolveWeaponRig(model, wData);
        weapons.push({ data: wData, root: model, slotPath: target.slotPath, ...rig });
        weaponRoots.push(model);
      } else if (entry.objectId) {
        const oData = this.catalog.getObject(entry.objectId);
        const target = sockets.findFree(entry.slotPath);
        if (!oData || !target) continue;

        const model = await this.assets.loadModel(oData.modelUrl);
        target.node.add(model);
        target.occupied = true;
        superstructures.push(model);
      }
    }

    applyToonPixelMaterials(root, this.sunDirection);
    await applyShipAppearance(this.assets, hullModel, superstructures, weaponRoots, config.appearance);

    return { config, root, sockets, superstructures, weapons };
  }
}
