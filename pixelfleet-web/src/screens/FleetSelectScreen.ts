import type * as THREE from 'three';
import { ShipAssembler } from '@assembly/ShipAssembler';
import type { GameScreen } from '@core/ScreenRouter';
import { degToRad } from '@core/MathUtils';
import type { FleetShipEntry } from '@data/types';
import { HexGridMesh } from '@hex/HexGridMesh';
import { hexToWorld } from '@hex/HexMath';
import { createBaseScene } from '@render/SceneFactory';
import type { ScreenContext } from './MainMenuScreen';

const SLOTS = [
  { x: 3, y: 1 },
  { x: 3, y: 3 },
  { x: 1, y: 2 },
];

export class FleetSelectScreen implements GameScreen {
  private readonly ctx: ScreenContext;
  private readonly bundle = createBaseScene();
  private readonly grid = new HexGridMesh(7, 5, 0.05);
  private readonly shipRoots: THREE.Object3D[] = [];
  private seaMaterial: THREE.ShaderMaterial | null = null;
  private assembler: ShipAssembler | null = null;

  constructor(ctx: ScreenContext) {
    this.ctx = ctx;
  }

  async mount(uiRoot: HTMLElement, width: number, height: number): Promise<void> {
    this.resize(width, height);
    const seaTex = await this.ctx.assets.loadTexture('/assets/textures/T_Sea_PixelArt.png', true, true);
    const sea = this.bundle.createSeaMesh(seaTex);
    this.seaMaterial = sea.material;
    this.bundle.scene.add(sea.mesh, this.grid.group);

    this.assembler = new ShipAssembler(this.ctx.assets, this.ctx.catalog, this.bundle.sunDirection);
    const center = this.grid.getCenterWorld();
    this.bundle.camera.position.set(center.x + 12, 16, center.z + 20);
    this.bundle.camera.lookAt(center.x - 1, 0.5, center.z);

    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';
    overlay.innerHTML = `
      <div class="screen-card side-panel">
        <div class="panel-header">
          <h2>Flota Aliada</h2>
          <button type="button" class="nav-btn" id="fl-back">← Misiones</button>
        </div>
        <div id="fl-ships" style="display:flex;flex-direction:column;gap:8px;"></div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="nav-btn" id="fl-add" style="flex:1;">+ Nave</button>
          <button type="button" class="nav-btn" id="fl-rem" style="flex:1;">- Nave</button>
        </div>
        <button type="button" class="nav-btn primary" id="fl-start">Iniciar Combate →</button>
      </div>
    `;

    const listEl = overlay.querySelector('#fl-ships') as HTMLDivElement;
    const allShips = this.ctx.catalog.getAllShips();
    const fleet: FleetShipEntry[] = this.ctx.profile.profile.playerFleetShips.map((s) => ({
      shipId: s.shipId,
      deployPosition: { x: s.deployPosition.x, y: s.deployPosition.y },
      facingYawDeg: s.facingYawDeg ?? 90,
    }));

    const rebuild3D = async (): Promise<void> => {
      for (const r of this.shipRoots) this.bundle.scene.remove(r);
      this.shipRoots.length = 0;
      this.grid.resetAll();
      if (!this.assembler) return;

      for (const entry of fleet) {
        const built = await this.assembler.buildShip(entry.shipId);
        const wp = hexToWorld(entry.deployPosition, 0.02);
        built.root.position.set(wp.x, wp.y, wp.z);
        built.root.rotation.y = degToRad(entry.facingYawDeg ?? 90);
        this.bundle.scene.add(built.root);
        this.shipRoots.push(built.root);
        this.grid.setCellState(entry.deployPosition, 'occupied');
      }
    };

    const renderList = (): void => {
      listEl.innerHTML = '';
      fleet.forEach((entry, idx) => {
        const row = document.createElement('div');
        row.className = 'slot-row';
        row.innerHTML = `<label>Nave ${idx + 1} · Hex (${entry.deployPosition.x}, ${entry.deployPosition.y})</label>`;
        const sel = document.createElement('select');
        for (const s of allShips) {
          const opt = document.createElement('option');
          opt.value = s.id;
          opt.textContent = s.shipName;
          opt.selected = s.id === entry.shipId;
          sel.appendChild(opt);
        }
        sel.addEventListener('change', () => {
          entry.shipId = sel.value;
          this.ctx.profile.setPlayerFleet(fleet);
          void rebuild3D();
        });
        row.appendChild(sel);
        listEl.appendChild(row);
      });
    };

    overlay.querySelector('#fl-add')?.addEventListener('click', () => {
      if (fleet.length >= SLOTS.length) return;
      fleet.push({ shipId: 'ship_uss_ward', deployPosition: { ...SLOTS[fleet.length] }, facingYawDeg: 90 });
      this.ctx.profile.setPlayerFleet(fleet);
      renderList();
      void rebuild3D();
    });
    overlay.querySelector('#fl-rem')?.addEventListener('click', () => {
      if (fleet.length <= 1) return;
      fleet.pop();
      this.ctx.profile.setPlayerFleet(fleet);
      renderList();
      void rebuild3D();
    });
    overlay.querySelector('#fl-back')?.addEventListener('click', () => this.ctx.navigate('missions'));
    overlay.querySelector('#fl-start')?.addEventListener('click', () => {
      this.ctx.profile.setPlayerFleet(fleet);
      this.ctx.navigate('combat');
    });

    renderList();
    await rebuild3D();
    uiRoot.appendChild(overlay);
  }

  update(_dt: number, elapsed: number): void {
    if (this.seaMaterial) this.seaMaterial.uniforms.uTime.value = elapsed;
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
    this.grid.dispose();
    this.seaMaterial?.dispose();
  }
}
