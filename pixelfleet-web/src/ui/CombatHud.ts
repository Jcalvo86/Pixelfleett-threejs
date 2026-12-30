import type { EventBus } from '@core/EventBus';
import type { CombatEventMap, CombatPhase, TacticalRange } from '@combat/CombatEvents';

export interface CombatHudActions {
  onStartAction: () => void;
  onNextRound: () => void;
  onReset: () => void;
  onSelectRange: (range: TacticalRange) => void;
  onToggleEnemyAI: () => string;
  onBackToMenu?: () => void;
}

export class CombatHud {
  private readonly topBar: HTMLDivElement;
  private readonly bottomBar: HTMLDivElement;
  private readonly modal: HTMLDivElement;
  private readonly bossBar: HTMLDivElement;

  private readonly phaseLabel: HTMLSpanElement;
  private readonly scoreLabel: HTMLSpanElement;
  private readonly fpsLabel: HTMLSpanElement;
  private readonly enemyHpTrail: HTMLDivElement;
  private readonly enemyHpFill: HTMLDivElement;
  private readonly enemyHpText: HTMLSpanElement;
  private readonly enemyDistText: HTMLDivElement;
  private readonly miniFills: HTMLDivElement[] = [];
  private readonly actionBtn: HTMLButtonElement;
  private readonly rangeBtns: HTMLButtonElement[] = [];
  private readonly modalTitle: HTMLHeadingElement;
  private readonly modalSub: HTMLParagraphElement;

  private readonly unsubs: Array<() => void> = [];
  private currentPhase: CombatPhase = 'Preparation';

  constructor(root: HTMLElement, bus: EventBus<CombatEventMap>, actions: CombatHudActions) {
    this.topBar = document.createElement('div');
    this.topBar.className = 'combat-top-bar';
    this.topBar.innerHTML = `
      <div class="enemy-boss-bar hidden" id="boss-bar">
        <div class="enemy-boss-header">
          <span>FLOTA ENEMIGA</span>
          <span id="boss-hp-text">0 / 0</span>
        </div>
        <div class="enemy-hp-bar">
          <div class="enemy-hp-trail" id="boss-hp-trail"></div>
          <div class="enemy-hp-fill" id="boss-hp-fill"></div>
        </div>
        <div class="enemy-mini-sections">
          <div class="enemy-mini-bar"><div class="enemy-mini-fill" id="mini-0"></div></div>
          <div class="enemy-mini-bar"><div class="enemy-mini-fill" id="mini-1"></div></div>
          <div class="enemy-mini-bar"><div class="enemy-mini-fill" id="mini-2"></div></div>
        </div>
        <div class="enemy-distance-tag" id="boss-dist">⌖ DISTANCIA: 1200 mts (R2)</div>
      </div>
      <div class="hud-chip">
        <button type="button" class="range-btn" id="btn-menu" style="min-height:30px;padding:0 8px;font-size:0.72rem;">← Menú</button>
        <span id="hud-phase">RONDA 1 | FASE: Preparation</span>
        <span id="hud-score" style="color:#38bdf8;font-weight:700;">PUNTAJE RONDA: 0 / 150 PTS</span>
      </div>
      <div class="hud-chip">
        <button type="button" class="range-btn" id="btn-ai-toggle" style="min-height:30px;padding:0 8px;font-size:0.72rem;">IA: Balanced</button>
        <span id="hud-fps" style="color:#22c55e;font-weight:700;">-- FPS</span>
      </div>
    `;
    root.appendChild(this.topBar);

    this.bottomBar = document.createElement('div');
    this.bottomBar.className = 'combat-bottom-bar';
    for (const r of [1, 2, 3, 4] as TacticalRange[]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = r === 2 ? 'range-btn active' : 'range-btn';
      btn.textContent = `R${r}`;
      btn.addEventListener('click', () => actions.onSelectRange(r));
      this.rangeBtns.push(btn);
      this.bottomBar.appendChild(btn);
    }

    this.actionBtn = document.createElement('button');
    this.actionBtn.type = 'button';
    this.actionBtn.className = 'action-btn';
    this.actionBtn.textContent = 'INICIAR ACCIÓN';
    this.actionBtn.addEventListener('click', () => {
      if (this.currentPhase === 'Preparation') actions.onStartAction();
      else if (this.currentPhase === 'Resolution') actions.onNextRound();
      else if (this.currentPhase === 'MissionEnd') actions.onReset();
    });
    this.bottomBar.appendChild(this.actionBtn);
    root.appendChild(this.bottomBar);

    this.modal = document.createElement('div');
    this.modal.className = 'mission-modal hidden';
    this.modal.innerHTML = `
      <div class="mission-modal-card">
        <h2 id="modal-title">Victoria</h2>
        <p id="modal-sub"></p>
        <button type="button" class="action-btn" id="modal-reset">Reiniciar Batalla</button>
        <button type="button" class="range-btn" id="modal-menu" style="margin-left:8px;">← Menú</button>
      </div>
    `;
    root.appendChild(this.modal);
    this.modal.querySelector('#modal-reset')?.addEventListener('click', () => actions.onReset());
    this.modal.querySelector('#modal-menu')?.addEventListener('click', () => actions.onBackToMenu?.());
    this.topBar.querySelector('#btn-menu')?.addEventListener('click', () => actions.onBackToMenu?.());

    this.bossBar = this.topBar.querySelector('#boss-bar') as HTMLDivElement;
    this.phaseLabel = this.topBar.querySelector('#hud-phase') as HTMLSpanElement;
    this.scoreLabel = this.topBar.querySelector('#hud-score') as HTMLSpanElement;
    this.fpsLabel = this.topBar.querySelector('#hud-fps') as HTMLSpanElement;
    this.enemyHpTrail = this.topBar.querySelector('#boss-hp-trail') as HTMLDivElement;
    this.enemyHpFill = this.topBar.querySelector('#boss-hp-fill') as HTMLDivElement;
    this.enemyHpText = this.topBar.querySelector('#boss-hp-text') as HTMLSpanElement;
    this.enemyDistText = this.topBar.querySelector('#boss-dist') as HTMLDivElement;
    for (let i = 0; i < 3; i++) {
      this.miniFills.push(this.topBar.querySelector(`#mini-${i}`) as HTMLDivElement);
    }
    this.modalTitle = this.modal.querySelector('#modal-title') as HTMLHeadingElement;
    this.modalSub = this.modal.querySelector('#modal-sub') as HTMLParagraphElement;

    const aiBtn = this.topBar.querySelector('#btn-ai-toggle') as HTMLButtonElement;
    aiBtn.addEventListener('click', () => {
      const tactic = actions.onToggleEnemyAI();
      aiBtn.textContent = tactic === 'FocusDamaged' ? 'IA: Focus' : 'IA: Balanced';
    });

    this.unsubs.push(
      bus.on('phaseChanged', ({ phase, round }) => this.applyPhase(phase, round)),
      bus.on('rangeChanged', ({ range, distanceMeters }) => {
        this.rangeBtns.forEach((btn, idx) => btn.classList.toggle('active', idx + 1 === range));
        this.enemyDistText.textContent = `⌖ DISTANCIA: ${distanceMeters} mts (R${range})`;
      }),
      bus.on('roundProgress', ({ score, target }) => {
        this.scoreLabel.textContent = `PUNTAJE RONDA: ${Math.round(score)} / ${target} PTS`;
      }),
      bus.on('missionEnded', ({ outcome, round }) => {
        this.modalTitle.textContent = outcome === 'Victory' ? 'Victoria Naval' : 'Flota Hundida';
        this.modalSub.textContent = `Combate finalizado en ronda ${round}`;
        this.modal.classList.remove('hidden');
      }),
    );
  }

  setFps(fps: number): void {
    this.fpsLabel.textContent = `${fps} FPS`;
  }

  setEnemyFleetStatus(
    current: number,
    max: number,
    sections: [number, number, number],
    maxSections: [number, number, number],
  ): void {
    const pct = max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;
    this.enemyHpFill.style.width = `${pct.toFixed(1)}%`;
    this.enemyHpTrail.style.width = `${pct.toFixed(1)}%`;
    this.enemyHpText.textContent = `${Math.round(current)} / ${Math.round(max)}`;
    for (let i = 0; i < 3; i++) {
      const sPct = maxSections[i] > 0 ? Math.max(0, Math.min(100, (sections[i] / maxSections[i]) * 100)) : 0;
      this.miniFills[i].style.width = `${sPct.toFixed(1)}%`;
    }
  }

  private applyPhase(phase: CombatPhase, round: number): void {
    this.currentPhase = phase;
    const isPrep = phase === 'Preparation';
    const isAction = phase === 'Action';

    this.phaseLabel.textContent = `RONDA ${round} | FASE: ${phase}`;
    this.bossBar.classList.toggle('hidden', !isAction);
    if (phase !== 'MissionEnd') this.modal.classList.add('hidden');

    for (const btn of this.rangeBtns) btn.disabled = !isPrep;
    if (isPrep) {
      this.actionBtn.disabled = false;
      this.actionBtn.textContent = 'INICIAR ACCIÓN';
    } else if (isAction) {
      this.actionBtn.disabled = true;
      this.actionBtn.textContent = 'EN COMBATE...';
    } else if (phase === 'Resolution') {
      this.actionBtn.disabled = false;
      this.actionBtn.textContent = 'SIGUIENTE RONDA';
    } else {
      this.actionBtn.disabled = false;
      this.actionBtn.textContent = 'REINICIAR';
    }
  }

  dispose(): void {
    for (const unsub of this.unsubs) unsub();
    this.topBar.remove();
    this.bottomBar.remove();
    this.modal.remove();
  }
}
