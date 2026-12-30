import type * as THREE from 'three';
import type { GameScreen } from '@core/ScreenRouter';
import type { GameSessionStore } from '@data/GameSessionStore';
import type { MissionData } from '@data/types';
import { createBaseScene } from '@render/SceneFactory';
import type { ScreenContext } from './MainMenuScreen';

export class MissionSelectScreen implements GameScreen {
  private readonly ctx: ScreenContext;
  private readonly session: GameSessionStore;
  private readonly bundle = createBaseScene();
  private seaMaterial: THREE.ShaderMaterial | null = null;

  constructor(ctx: ScreenContext, session: GameSessionStore) {
    this.ctx = ctx;
    this.session = session;
  }

  async mount(uiRoot: HTMLElement, width: number, height: number): Promise<void> {
    this.resize(width, height);
    const seaTex = await this.ctx.assets.loadTexture('/assets/textures/T_Sea_PixelArt.png', true, true);
    const sea = this.bundle.createSeaMesh(seaTex);
    this.seaMaterial = sea.material;
    this.bundle.scene.add(sea.mesh);
    this.bundle.camera.position.set(0, 14, 18);
    this.bundle.camera.lookAt(0, 0, 0);

    const missions = this.ctx.catalog.getMissions();
    const completed = this.ctx.profile.profile.completedMissionIds;
    let selected: MissionData =
      this.ctx.catalog.getMission(this.session.selectedMissionId) ?? missions[0];

    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';
    overlay.innerHTML = `
      <div class="mission-layout">
        <div class="screen-card">
          <div class="panel-header">
            <h2>Misiones</h2>
            <button type="button" class="nav-btn" id="ms-back">← Menú</button>
          </div>
          <div id="ms-list"></div>
        </div>
        <div class="screen-card" style="display:flex;flex-direction:column;gap:12px;">
          <h2 id="ms-title" style="margin:0;color:#38bdf8;font-size:1.15rem;"></h2>
          <p id="ms-desc" style="margin:0;color:#cbd5e1;font-size:0.9rem;"></p>
          <div class="menu-meta" id="ms-reward"></div>
          <button type="button" class="nav-btn primary" id="ms-next" style="margin-top:auto;">Configurar Flota →</button>
        </div>
      </div>
    `;

    const listEl = overlay.querySelector('#ms-list') as HTMLDivElement;
    const titleEl = overlay.querySelector('#ms-title') as HTMLHeadingElement;
    const descEl = overlay.querySelector('#ms-desc') as HTMLParagraphElement;
    const rewardEl = overlay.querySelector('#ms-reward') as HTMLDivElement;

    const renderDetails = (): void => {
      titleEl.textContent = selected.title;
      descEl.textContent = selected.description;
      const done = completed.includes(selected.id);
      rewardEl.innerHTML = `
        <span>Créditos: <strong>+${selected.creditsReward}</strong></span>
        <span>XP: <strong>+${selected.xpReward}</strong></span>
        <span>${done ? '✅ Completada' : 'Pendiente'}</span>
      `;
    };

    const buttons: HTMLButtonElement[] = missions.map((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = m.id === selected.id ? 'mission-item active' : 'mission-item';
      btn.innerHTML = `<span>${m.title}</span><span>${completed.includes(m.id) ? '✅' : '›'}</span>`;
      btn.addEventListener('click', () => {
        selected = m;
        this.session.selectedMissionId = m.id;
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderDetails();
      });
      listEl.appendChild(btn);
      return btn;
    });

    overlay.querySelector('#ms-back')?.addEventListener('click', () => this.ctx.navigate('main-menu'));
    overlay.querySelector('#ms-next')?.addEventListener('click', () => {
      this.session.selectedMissionId = selected.id;
      this.ctx.navigate('fleet');
    });

    renderDetails();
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
    this.seaMaterial?.dispose();
  }
}
