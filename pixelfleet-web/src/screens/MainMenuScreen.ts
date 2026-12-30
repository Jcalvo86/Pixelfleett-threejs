import type * as THREE from 'three';
import { ShipAssembler } from '@assembly/ShipAssembler';
import type { AssetManager } from '@assets/AssetManager';
import type { GameScreen, ScreenId } from '@core/ScreenRouter';
import type { CatalogRepository } from '@data/CatalogRepository';
import type { ProfileStorage } from '@data/ProfileStorage';
import { buildPortScene, type PortSceneResult } from '@render/PortSceneBuilder';
import { createBaseScene } from '@render/SceneFactory';

export interface ScreenContext {
  canvas: HTMLCanvasElement;
  assets: AssetManager;
  catalog: CatalogRepository;
  profile: ProfileStorage;
  navigate: (id: ScreenId) => void;
}

const ARRIVAL_DURATION_SEC = 3.2;
const START_X = 28;
const START_Z = 4.5;
const START_YAW = Math.PI * 0.48;
const DOCK_X = 2.2;
const DOCK_Z = 0.6;
const DOCK_YAW = Math.PI * 0.34;
const WATERLINE_Y = 0.02;

export class MainMenuScreen implements GameScreen {
  private readonly ctx: ScreenContext;
  private readonly bundle = createBaseScene();
  private portScene: PortSceneResult | null = null;
  private heroShip: THREE.Group | null = null;
  private arrivalElapsed = 0;
  private arrivalDone = false;
  private disposed = false;

  constructor(ctx: ScreenContext) {
    this.ctx = ctx;
  }

  async mount(uiRoot: HTMLElement, width: number, height: number): Promise<void> {
    this.disposed = false;
    this.resize(width, height);

    this.bundle.camera.position.set(10.5, 5.8, 12.5);
    this.bundle.camera.lookAt(0.8, 0.9, -1.0);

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
        ${import.meta.env.DEV ? '<button type="button" class="nav-btn" id="menu-asset-editor">Editor Assets (Dev)</button>' : ''}
        <a class="nav-btn" href="/portal.html" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;text-decoration:none;">Documentación</a>
      </div>
    `;
    overlay.querySelector('#menu-missions')?.addEventListener('click', () => this.ctx.navigate('missions'));
    overlay.querySelector('#menu-shipyard')?.addEventListener('click', () => this.ctx.navigate('shipyard'));
    overlay.querySelector('#menu-quick')?.addEventListener('click', () => this.ctx.navigate('combat'));
    overlay.querySelector('#menu-asset-editor')?.addEventListener('click', () => this.ctx.navigate('asset-editor'));
    uiRoot.appendChild(overlay);

    const seaTex = await this.ctx.assets.loadTexture('/assets/textures/T_Sea_PixelArt.png', true, true);
    if (this.disposed) return;

    this.portScene = await buildPortScene(this.ctx.assets, seaTex, this.bundle.sunDirection);
    if (this.disposed) {
      this.portScene.dispose();
      this.portScene = null;
      return;
    }
    this.bundle.scene.add(this.portScene.root);

    const flagshipId = this.resolvePlayerFlagshipId();
    const assembler = new ShipAssembler(this.ctx.assets, this.ctx.catalog, this.bundle.sunDirection);
    const assembled = await assembler.buildShip(flagshipId);
    if (this.disposed) return;

    assembled.root.position.set(START_X, WATERLINE_Y, START_Z);
    assembled.root.rotation.y = START_YAW;
    this.arrivalElapsed = 0;
    this.arrivalDone = false;
    this.heroShip = assembled.root;
    this.bundle.scene.add(assembled.root);
  }

  private resolvePlayerFlagshipId(): string {
    const candidate = this.ctx.profile.profile.playerFleetShips[0]?.shipId;
    if (candidate && this.ctx.catalog.getShip(candidate)) {
      return candidate;
    }
    return 'ship_uss_ward';
  }

  update(dt: number, elapsed: number): void {
    if (this.portScene) {
      this.portScene.seaMaterial.uniforms.uTime.value = elapsed;
    }
    if (!this.heroShip || this.arrivalDone) return;

    this.arrivalElapsed += dt;
    const rawT = this.arrivalElapsed / ARRIVAL_DURATION_SEC;
    if (rawT >= 1) {
      this.heroShip.position.set(DOCK_X, WATERLINE_Y, DOCK_Z);
      this.heroShip.rotation.y = DOCK_YAW;
      this.arrivalDone = true;
      return;
    }

    // Cubic ease-out for smooth deceleration into the berth
    const inv = 1 - rawT;
    const eased = 1 - inv * inv * inv;
    this.heroShip.position.set(
      START_X + (DOCK_X - START_X) * eased,
      WATERLINE_Y,
      START_Z + (DOCK_Z - START_Z) * eased,
    );
    this.heroShip.rotation.y = START_YAW + (DOCK_YAW - START_YAW) * eased;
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
    this.disposed = true;
    this.portScene?.dispose();
    this.portScene = null;
    this.heroShip = null;
  }
}
