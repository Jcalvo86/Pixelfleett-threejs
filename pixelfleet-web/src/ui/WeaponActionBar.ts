import type { EventBus } from '@core/EventBus';
import { clamp } from '@core/MathUtils';
import type { CombatEventMap, WeaponMode, WeaponSelectionPayload } from '@combat/CombatEvents';
import { TACTICAL_RANGE_METERS } from '@combat/CombatRoundRules';

export interface OfficerCallout {
  speaker: string;
  portrait: 'sailor' | 'officer' | 'pilot';
  text: string;
}

export interface WeaponActionCallbacks {
  onSelectMode: (mode: WeaponMode) => void;
  onToggleGroupArtillery: () => boolean;
  isGroupArtilleryEnabled: () => boolean;
  getModeFeedback?: (mode: WeaponMode) => string;
  getOfficerCallout?: (payload: WeaponSelectionPayload) => OfficerCallout | null;
}

export class WeaponActionBar {
  private readonly el: HTMLDivElement;
  private readonly officerEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly prepStatsEl: HTMLDivElement;
  private readonly actionsContainer: HTMLDivElement;
  private readonly unsubscribe: () => void;
  private readonly callbacks: WeaponActionCallbacks;

  constructor(root: HTMLElement, bus: EventBus<CombatEventMap>, callbacks: WeaponActionCallbacks) {
    this.callbacks = callbacks;
    this.el = document.createElement('div');
    this.el.className = 'weapon-action-bar hidden';

    this.officerEl = document.createElement('div');
    this.officerEl.className = 'weapon-officer-row hidden';
    this.titleEl = document.createElement('div');
    this.titleEl.className = 'weapon-action-title';
    this.prepStatsEl = document.createElement('div');
    this.prepStatsEl.className = 'weapon-prep-stats';
    this.actionsContainer = document.createElement('div');
    this.actionsContainer.style.display = 'flex';
    this.actionsContainer.style.flexDirection = 'column';
    this.actionsContainer.style.gap = '6px';

    this.el.append(this.officerEl, this.titleEl, this.prepStatsEl, this.actionsContainer);
    root.appendChild(this.el);

    this.unsubscribe = bus.on('weaponSelected', (payload) => this.render(payload));
  }

  private render(payload: WeaponSelectionPayload | null): void {
    if (!payload) {
      this.el.classList.add('hidden');
      return;
    }

    const callout = payload.phase === 'Action' ? this.callbacks.getOfficerCallout?.(payload) ?? null : null;
    if (callout) {
      this.officerEl.innerHTML = `
        <img class="weapon-officer-portrait" src="/assets/textures/portraits/portrait_${callout.portrait}.png" alt="${callout.speaker}" />
        <div class="weapon-officer-body">
          <div class="weapon-officer-speaker">${callout.speaker}</div>
          <div class="weapon-officer-text">${callout.text}</div>
        </div>
      `;
      this.officerEl.classList.remove('hidden');
    } else {
      this.officerEl.classList.add('hidden');
    }

    this.titleEl.textContent = `${payload.name} (${payload.health}/${payload.maxHealth} HP)`;
    this.actionsContainer.innerHTML = '';

    let maxMeters = 0;
    for (let i = 0; i < 4; i++) {
      if (payload.rangeEfficacy[i] > 0) maxMeters = TACTICAL_RANGE_METERS[i];
    }
    const efficacy = payload.rangeEfficacy[payload.currentRange - 1];
    const inRange = efficacy > 0;
    const statusClass = inRange ? 'in-range' : 'out-of-range';
    const statusText = inRange ? `EN ALCANCE (${efficacy}%)` : 'FUERA DE ALCANCE';
    const badgeHtml = `<div class="weapon-range-badge ${statusClass}">${statusText} · R${payload.currentRange} (${payload.currentDistanceMeters}m / máx ${maxMeters}m)</div>`;

    if (payload.phase === 'Start' || payload.phase === 'Preparation') {
      this.prepStatsEl.innerHTML = `
        ${badgeHtml}
        <div>Daño: ${payload.baseDamage} · Pen: ${payload.penetration} · Recarga: ${payload.cooldown}s</div>
        <div>R1–R4: ${payload.rangeEfficacy.join('% / ')}%</div>
      `;
      this.prepStatsEl.style.display = 'block';
    } else {
      this.prepStatsEl.innerHTML = badgeHtml;
      this.prepStatsEl.style.display = 'block';
      const isAAHeavy = payload.groupType === 'AntiAirHeavy';
      const isAALight = payload.groupType === 'AntiAirLight';

      if (isAAHeavy || isAALight) {
        this.addBtn('✈ ANTIAÉREO (AA)', payload.mode === 'AntiAir', () => this.callbacks.onSelectMode('AntiAir'));
        if (isAAHeavy) {
          this.addBtn('🎯 ATACAR BARCO', payload.mode === 'Artillery', () => this.callbacks.onSelectMode('Artillery'));
        }
      } else {
        const groupBtn = this.addBtn(
          `⚓ TODA ARTILLERÍA: ${this.callbacks.isGroupArtilleryEnabled() ? 'ON' : 'OFF'}`,
          this.callbacks.isGroupArtilleryEnabled(),
          () => {
            const next = this.callbacks.onToggleGroupArtillery();
            groupBtn.textContent = `⚓ TODA ARTILLERÍA: ${next ? 'ON' : 'OFF'}`;
            groupBtn.classList.toggle('active', next);
          },
        );
      }

      this.addBtn('✚ REPARAR', payload.mode === 'Repair', () => this.callbacks.onSelectMode('Repair'));
      this.addBtn('⏸ ESPERA', payload.mode === 'HoldFire', () => this.callbacks.onSelectMode('HoldFire'));

      const modeHint = this.callbacks.getModeFeedback?.(payload.mode);
      if (modeHint) {
        const hintEl = document.createElement('div');
        hintEl.className = 'weapon-mode-hint';
        hintEl.textContent = modeHint;
        this.actionsContainer.appendChild(hintEl);
      }
    }

    this.el.classList.remove('hidden');
    const x = clamp(payload.screenX + 14, 10, Math.max(10, window.innerWidth - 236));
    const y = clamp(payload.screenY - 120, 64, Math.max(64, window.innerHeight - 280));
    this.el.style.left = `${x}px`;
    this.el.style.top = `${y}px`;
  }

  private addBtn(label: string, active: boolean, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = active ? 'weapon-mode-btn active' : 'weapon-mode-btn';
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    this.actionsContainer.appendChild(btn);
    return btn;
  }

  dispose(): void {
    this.unsubscribe();
    this.el.remove();
  }
}
