import * as THREE from 'three';
import { TransformControls, type TransformControlsMode } from 'three/examples/jsm/controls/TransformControls.js';
import type { AssetManager } from '@assets/AssetManager';
import type { SlotDefinition, SlotType } from '@data/types';
import { PointerGestureController } from '@input/PointerGestureController';
import { TacticalCamera } from '@input/TacticalCamera';
import { createBaseScene } from '@render/SceneFactory';
import { applyToonPixelMaterials } from '@render/ToonPixelMaterial';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

const SLOT_COLORS: Record<SlotType, number> = {
  weapon: 0xf97316,
  superstructure: 0x38bdf8,
  object: 0x22c55e,
};

function roundTo(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

export class AssetEditorViewport {
  private readonly bundle = createBaseScene();
  private readonly cam = new TacticalCamera(this.bundle.camera);
  private readonly assets: AssetManager;
  private readonly canvas: HTMLCanvasElement;
  private readonly modelGroup = new THREE.Group();
  private readonly markersGroup = new THREE.Group();
  private readonly markerGeo = new THREE.SphereGeometry(0.22, 12, 10);
  private readonly forwardArrowGeo = new THREE.ConeGeometry(0.1, 0.32, 8);
  private readonly slotMarkers: THREE.Group[] = [];

  private gestures: PointerGestureController | null = null;
  private transformControls: TransformControls | null = null;
  private seaMaterial: THREE.ShaderMaterial | null = null;
  private gizmoDragging = false;
  private activeSlots: SlotDefinition[] = [];
  private selectedSlotIndex = -1;
  private loadToken = 0;
  private onSlotTransform?: (index: number, slot: SlotDefinition) => void;

  constructor(canvas: HTMLCanvasElement, assets: AssetManager) {
    this.canvas = canvas;
    this.assets = assets;
    this.bundle.scene.add(this.modelGroup);
    this.bundle.scene.add(this.markersGroup);
  }

  async mount(onSlotTransform: (index: number, slot: SlotDefinition) => void): Promise<void> {
    this.onSlotTransform = onSlotTransform;
    const seaTex = await this.assets.loadTexture('/assets/textures/T_Sea_PixelArt.png', true, true);
    const sea = this.bundle.createSeaMesh(seaTex);
    this.seaMaterial = sea.material;
    this.bundle.scene.add(sea.mesh);

    this.cam.focusOn(0, 0.5, 0);
    this.cam.azimuthDeg = 35;
    this.cam.elevationDeg = 28;
    this.cam.snapToTarget();

    this.gestures = new PointerGestureController(this.canvas, {
      onPan: (dx, dy) => {
        if (!this.gizmoDragging) this.cam.orbitBy(dx, dy);
      },
      onOrbit: (dx, dy) => {
        if (!this.gizmoDragging) this.cam.orbitBy(dx, dy);
      },
      onZoom: (delta) => {
        if (!this.gizmoDragging) this.cam.zoomBy(delta);
      },
      onTap: () => undefined,
    });

    const tc = new TransformControls(this.bundle.camera, this.canvas);
    tc.setSize(0.85);
    tc.addEventListener('dragging-changed', (ev) => {
      this.gizmoDragging = Boolean((ev as { value?: unknown }).value);
    });
    tc.addEventListener('objectChange', () => this.syncSelectedMarkerToSlot());
    this.bundle.scene.add(tc.getHelper());
    this.transformControls = tc;
  }

  async loadModel(modelUrl: string): Promise<void> {
    const token = ++this.loadToken;
    this.clearModel();
    if (!modelUrl.trim()) return;

    const root = await this.assets.loadModel(modelUrl.trim());
    if (token !== this.loadToken) return;
    applyToonPixelMaterials(root, this.bundle.sunDirection);
    this.modelGroup.add(root);
  }

  setSlots(slots: SlotDefinition[], selectedIndex: number): void {
    this.activeSlots = slots;
    this.selectedSlotIndex = selectedIndex;
    this.rebuildMarkers();
    this.attachGizmoToSelected();
  }

  selectSlot(index: number): void {
    this.selectedSlotIndex = index;
    this.refreshMarkerStyles();
    this.attachGizmoToSelected();
  }

  setGizmoMode(mode: TransformControlsMode): void {
    if (this.transformControls) {
      this.transformControls.setMode(mode);
    }
  }

  update(dt: number, elapsed: number): void {
    this.cam.update(dt);
    if (this.seaMaterial) {
      this.seaMaterial.uniforms.uTime.value = elapsed;
    }
  }

  render(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.bundle.scene, this.bundle.camera);
  }

  resize(width: number, height: number): void {
    this.bundle.camera.aspect = width / Math.max(1, height);
    this.bundle.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.loadToken += 1;
    this.transformControls?.detach();
    this.transformControls?.dispose();
    this.transformControls = null;
    this.gestures?.dispose();
    this.gestures = null;
    this.clearMarkers();
    this.clearModel();
    this.markerGeo.dispose();
    this.forwardArrowGeo.dispose();
  }

  private clearModel(): void {
    while (this.modelGroup.children.length > 0) {
      this.modelGroup.remove(this.modelGroup.children[0]);
    }
  }

  private clearMarkers(): void {
    this.transformControls?.detach();
    for (const marker of this.slotMarkers) {
      marker.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.Material) {
          obj.material.dispose();
        }
      });
      this.markersGroup.remove(marker);
    }
    this.slotMarkers.length = 0;
  }

  private rebuildMarkers(): void {
    this.clearMarkers();
    for (let i = 0; i < this.activeSlots.length; i++) {
      const slot = this.activeSlots[i];
      const group = new THREE.Group();
      group.position.set(slot.localPosition[0], slot.localPosition[1], slot.localPosition[2]);
      group.rotation.set(
        slot.localRotation[0] * DEG_TO_RAD,
        slot.localRotation[1] * DEG_TO_RAD,
        slot.localRotation[2] * DEG_TO_RAD,
      );

      const baseColor = SLOT_COLORS[slot.slotType] ?? 0xffffff;
      const mat = new THREE.MeshBasicMaterial({ color: baseColor, depthTest: false, transparent: true, opacity: 0.9 });
      const sphere = new THREE.Mesh(this.markerGeo, mat);
      sphere.renderOrder = 10;

      const arrow = new THREE.Mesh(this.forwardArrowGeo, mat);
      arrow.rotation.x = Math.PI * 0.5;
      arrow.position.z = 0.34;
      arrow.renderOrder = 10;

      group.add(sphere, arrow);
      this.markersGroup.add(group);
      this.slotMarkers.push(group);
    }
    this.refreshMarkerStyles();
  }

  private refreshMarkerStyles(): void {
    for (let i = 0; i < this.slotMarkers.length; i++) {
      const isSelected = i === this.selectedSlotIndex;
      this.slotMarkers[i].scale.setScalar(isSelected ? 1.35 : 0.95);
    }
  }

  private attachGizmoToSelected(): void {
    if (!this.transformControls) return;
    if (this.selectedSlotIndex >= 0 && this.selectedSlotIndex < this.slotMarkers.length) {
      this.transformControls.attach(this.slotMarkers[this.selectedSlotIndex]);
    } else {
      this.transformControls.detach();
    }
  }

  private syncSelectedMarkerToSlot(): void {
    const idx = this.selectedSlotIndex;
    if (idx < 0 || idx >= this.activeSlots.length || idx >= this.slotMarkers.length) return;
    const marker = this.slotMarkers[idx];
    const slot = this.activeSlots[idx];
    slot.localPosition = [
      roundTo(marker.position.x, 3),
      roundTo(marker.position.y, 3),
      roundTo(marker.position.z, 3),
    ];
    slot.localRotation = [
      roundTo(marker.rotation.x * RAD_TO_DEG, 1),
      roundTo(marker.rotation.y * RAD_TO_DEG, 1),
      roundTo(marker.rotation.z * RAD_TO_DEG, 1),
    ];
    this.onSlotTransform?.(idx, slot);
  }
}
