import type * as THREE from 'three';
import { ShipAssembler } from '@assembly/ShipAssembler';
import type { AssetManager } from '@assets/AssetManager';
import type { GameScreen, ScreenId } from '@core/ScreenRouter';
import type { CatalogRepository } from '@data/CatalogRepository';
import type { ProfileStorage } from '@data/ProfileStorage';
import { createBaseScene } from '@render/SceneFactory';

export interface ScreenContext {
  canvas: HTMLCanvasElement;
  assets: AssetManager;
  catalog: CatalogRepository;
  profile: ProfileStorage;
  navigate: (id: ScreenId) => void;
}

export class MainMenuScreen implements GameScreen {
  private readonly ctx: ScreenContext;
  private readonly bundle = createBaseScene();
  private seaMaterial: THREE.ShaderMaterial | null = null;
  private heroShip: THREE.Group | null = null;

  constructor(ctx: ScreenContext) {
    this.ctx = ctx;
  }

  async mount(uiRoot: HTMLElement, width: number, height: number): Promise<void> {
    this.resize(width, height);
    const seaTex = await this.ctx.assets.loadTexture('/assets/textures/T_Sea_PixelArt.png', true, true);
    const sea = this.bundle.createSeaMesh(seaTex);
    this.seaMaterial = sea.material;
    this.bundle.scene.add(sea.mesh);

    const assembler = new ShipAssembler(this.ctx.assets, this.ctx.catalog, this.bundle.sunDirection);
    const assembled = await assembler.buildShip('ship_uss_ward');
    assembled.root.position.set(3.5, 0.02, 0);
    assembled.root.rotation.y = Math.PI * 0.22;
    this.heroShip = assembled.root;
    this.bundle.scene.add(assembled.root);

    this.bundle.camera.position.set(11, 6.2, 13);
    this.bundle.camera.lookAt(1.8, 0.8, 0);

    const p = this.ctx.profile.profile;
    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';
    overlay.innerHTML = `
      <div class="screen-card menu-stack">
        <h1 class="menu-title">⚓ PixelFleet</h1>
        <div class="menu-meta">
          <span>Créditos: <strong>${p.credits}</strong></span>
          <span>XP: <strong>${p.xp}</strong></span>
          <span>Misiones: <strong>${p.completedMissionIds.length}/3</strong></span>
        </div>
        <button type="button" class="nav-btn primary" id="menu-missions">Misiones</button>
        <button type="button" class="nav-btn" id="menu-shipyard">Astillero</button>
        <button type="button" class="nav-btn" id="menu-quick">Combate Rápido</button>
        <a class="nav-btn" href="/portal.html" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;text-decoration:none;">Documentación</a>
      </div>
    `;
    overlay.querySelector('#menu-missions')?.addEventListener('click', () => this.ctx.navigate('missions'));
    overlay.querySelector('#menu-shipyard')?.addEventListener('click', () => this.ctx.navigate('shipyard'));
    overlay.querySelector('#menu-quick')?.addEventListener('click', () => this.ctx.navigate('combat'));
    uiRoot.appendChild(overlay);
  }

  update(_dt: number, elapsed: number): void {
    if (this.seaMaterial) this.seaMaterial.uniforms.uTime.value = elapsed;
    if (this.heroShip) {
      this.heroShip.position.y = Math.sin(elapsed * 1.2) * 0.05 + 0.02;
      this.heroShip.rotation.y = Math.PI * 0.22 + Math.sin(elapsed * 0.2) * 0.08;
    }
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
    this.seaMaterial?.dispose();
  }
}
