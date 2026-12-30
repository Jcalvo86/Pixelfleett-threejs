import type * as THREE from 'three';
import { ShipAssembler } from '@assembly/ShipAssembler';
import type { GameScreen } from '@core/ScreenRouter';
import type { ConfiguredShipData } from '@data/types';
import { PointerGestureController } from '@input/PointerGestureController';
import { TacticalCamera } from '@input/TacticalCamera';
import { createBaseScene } from '@render/SceneFactory';
import type { ScreenContext } from './MainMenuScreen';

export class ShipyardScreen implements GameScreen {
  private readonly ctx: ScreenContext;
  private readonly bundle = createBaseScene();
  private readonly cam = new TacticalCamera(this.bundle.camera);
  private gestures: PointerGestureController | null = null;
  private seaMaterial: THREE.ShaderMaterial | null = null;
  private previewShip: THREE.Group | null = null;
  private assembler: ShipAssembler | null = null;

  constructor(ctx: ScreenContext) {
    this.ctx = ctx;
  }

  async mount(uiRoot: HTMLElement, width: number, height: number): Promise<void> {
    this.resize(width, height);
    const seaTex = await this.ctx.assets.loadTexture('/assets/textures/T_Sea_PixelArt.png', true, true);
    const sea = this.bundle.createSeaMesh(seaTex);
    this.seaMaterial = sea.material;
    this.bundle.scene.add(sea.mesh);

    this.assembler = new ShipAssembler(this.ctx.assets, this.ctx.catalog, this.bundle.sunDirection);
    this.cam.focusOn(-1.5, 0, 15);
    this.cam.azimuthDeg = 35;
    this.cam.elevationDeg = 24;
    this.cam.snapToTarget();

    this.gestures = new PointerGestureController(this.ctx.canvas, {
      onPan: (dx, dy) => this.cam.orbitBy(dx, dy),
      onOrbit: (dx, dy) => this.cam.orbitBy(dx, dy),
      onZoom: (delta) => this.cam.zoomBy(delta),
      onTap: () => undefined,
    });

    const ships = this.ctx.catalog.getAllShips();
    const weapons = this.ctx.catalog.getAllWeapons();
    let draft: ConfiguredShipData = structuredClone(ships[0]);

    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';
    overlay.innerHTML = `
      <div class="screen-card side-panel">
        <div class="panel-header">
          <h2>Astillero</h2>
          <button type="button" class="nav-btn" id="sy-back">← Menú</button>
        </div>
        <div class="slot-row">
          <label>Barco</label>
          <select id="sy-ship"></select>
        </div>
        <div id="sy-slots" style="display:flex;flex-direction:column;gap:8px;"></div>
        <button type="button" class="nav-btn primary" id="sy-save">Guardar Plano</button>
        <div id="sy-status" style="font-size:0.78rem;color:#22c55e;"></div>
      </div>
    `;

    const shipSelect = overlay.querySelector('#sy-ship') as HTMLSelectElement;
    const slotsEl = overlay.querySelector('#sy-slots') as HTMLDivElement;
    const statusEl = overlay.querySelector('#sy-status') as HTMLDivElement;

    for (const s of ships) {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.shipName;
      shipSelect.appendChild(opt);
    }

    const rebuildPreview = async (): Promise<void> => {
      if (!this.assembler) return;
      this.ctx.catalog.setShipOverride(structuredClone(draft));
      const built = await this.assembler.buildShip(draft.id);
      if (this.previewShip) this.bundle.scene.remove(this.previewShip);
      this.previewShip = built.root;
      this.bundle.scene.add(built.root);
    };

    const renderSlots = (): void => {
      slotsEl.innerHTML = '';
      for (const inst of draft.installations) {
        if (!inst.weaponId) continue;
        const row = document.createElement('div');
        row.className = 'slot-row';
        row.innerHTML = `<label>Arma · ${inst.slotPath}</label>`;
        const sel = document.createElement('select');
        for (const w of weapons) {
          const opt = document.createElement('option');
          opt.value = w.id;
          opt.textContent = w.name;
          opt.selected = w.id === inst.weaponId;
          sel.appendChild(opt);
        }
        sel.addEventListener('change', () => {
          inst.weaponId = sel.value;
          statusEl.textContent = '';
          void rebuildPreview();
        });
        row.appendChild(sel);
        slotsEl.appendChild(row);
      }
    };

    shipSelect.addEventListener('change', () => {
      const next = this.ctx.catalog.getShip(shipSelect.value);
      if (!next) return;
      draft = structuredClone(next);
      statusEl.textContent = '';
      renderSlots();
      void rebuildPreview();
    });

    overlay.querySelector('#sy-save')?.addEventListener('click', () => {
      this.ctx.profile.saveCustomShip(draft);
      this.ctx.catalog.setShipOverride(structuredClone(draft));
      statusEl.textContent = 'Plano guardado en localStorage.';
    });
    overlay.querySelector('#sy-back')?.addEventListener('click', () => this.ctx.navigate('main-menu'));

    renderSlots();
    await rebuildPreview();
    uiRoot.appendChild(overlay);
  }

  update(dt: number, elapsed: number): void {
    if (this.seaMaterial) this.seaMaterial.uniforms.uTime.value = elapsed;
    if (this.previewShip) {
      this.previewShip.position.y = Math.sin(elapsed * 1.2) * 0.04 + 0.02;
    }
    this.cam.update(dt);
  }

  render(renderer: THREE.WebGLRenderer): void {
    renderer.setRenderTarget(null);
    renderer.render(this.bundle.scene, this.bundle.camera);
  }

  resize(width: number, height: number): void {
    this.bundle.camera.aspect = width / Math.max(1, height);
    this.bundle.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.gestures?.dispose();
    this.seaMaterial?.dispose();
  }
}
