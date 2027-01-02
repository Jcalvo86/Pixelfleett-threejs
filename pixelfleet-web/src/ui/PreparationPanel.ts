import type { EventBus } from '@core/EventBus';
import type { CombatEventMap, CombatPhase, TacticalRange } from '@combat/CombatEvents';
import { TACTICAL_RANGE_METERS } from '@combat/CombatRoundRules';
import type { RoundObjectiveType, TacticalCardData } from '@data/types';

export interface PreparationPanelContext {
  round: number;
  range: TacticalRange;
  pendingDelta: -1 | 0 | 1;
  mode: 'score' | 'time' | 'objective';
  scoreTarget: number;
  durationSec: number;
  objectiveType?: RoundObjectiveType;
  targetId?: string | null;
  allowRangeChange: boolean;
  activeCards: readonly TacticalCardData[];
  offeredCards: readonly TacticalCardData[];
}

const OBJECTIVE_LABELS: Record<RoundObjectiveType, string> = {
  collect_crate: 'Recoger caja de suministros',
  destroy_target: 'Destruir blanco designado',
  shoot_down_air: 'Derribar avión enemigo',
  sink_enemy: 'Hundir buque enemigo',
};

export class PreparationPanel {
  private readonly el: HTMLElement;
  private readonly unsubs: Array<() => void> = [];
  private readonly getContext: () => PreparationPanelContext;
  private readonly onSelectRangeOrder: (delta: -1 | 0 | 1) => void;
  private readonly onEquipCard: (offerIndex: number, replaceSlotIndex?: number) => void;
  private currentPhase: CombatPhase = 'Start';
  private currentRange: TacticalRange = 2;
  private currentDelta: -1 | 0 | 1 = 0;
  private pendingReplaceOfferIndex: number | null = null;

  constructor(
    root: HTMLElement,
    bus: EventBus<CombatEventMap>,
    getContext: () => PreparationPanelContext,
    onSelectRangeOrder: (delta: -1 | 0 | 1) => void,
    onEquipCard: (offerIndex: number, replaceSlotIndex?: number) => void,
  ) {
    this.getContext = getContext;
    this.onSelectRangeOrder = onSelectRangeOrder;
    this.onEquipCard = onEquipCard;
    this.el = document.createElement('aside');
    this.el.className = 'prep-left-panel hidden';
    root.appendChild(this.el);

    this.unsubs.push(
      bus.on('phaseChanged', ({ phase }) => {
        this.currentPhase = phase;
        this.pendingReplaceOfferIndex = null;
        this.render();
      }),
      bus.on('cardsChanged', () => {
        this.pendingReplaceOfferIndex = null;
        if (this.currentPhase === 'Start' || this.currentPhase === 'Preparation') {
          this.render();
        }
      }),
      bus.on('rangeChanged', ({ range }) => {
        this.currentRange = range;
        this.currentDelta = 0;
        if (this.currentPhase === 'Start' || this.currentPhase === 'Preparation') {
          this.render();
        }
      }),
      bus.on('rangeOrderChanged', ({ currentRange, delta }) => {
        this.currentRange = currentRange;
        this.currentDelta = delta;
        if (this.currentPhase === 'Start' || this.currentPhase === 'Preparation') {
          this.render();
        }
      }),
    );
  }

  private render(): void {
    const visible = this.currentPhase === 'Start' || this.currentPhase === 'Preparation';
    this.el.classList.toggle('hidden', !visible);
    if (!visible) return;

    const ctx = this.getContext();
    const activeRange = ctx.range || this.currentRange;
    const pendingDelta = this.currentDelta;
    const targetRange = Math.max(1, Math.min(4, activeRange + pendingDelta)) as TacticalRange;
    const activeMeters = TACTICAL_RANGE_METERS[activeRange - 1];
    const targetMeters = TACTICAL_RANGE_METERS[targetRange - 1];

    let objectiveText: string;
    if (ctx.mode === 'time') {
      objectiveText = `Completar ronda de ${ctx.durationSec}s`;
    } else if (ctx.mode === 'objective') {
      const label = ctx.objectiveType ? OBJECTIVE_LABELS[ctx.objectiveType] : 'Cumplir objetivo de la misión';
      objectiveText = ctx.targetId ? `${label} (${ctx.targetId})` : label;
    } else {
      objectiveText = `Alcanzar ${ctx.scoreTarget} PTS de daño/derribos`;
    }

    const allowRange = this.currentPhase === 'Start' || ctx.allowRangeChange;
    const canClose = allowRange && activeRange > 1;
    const canOpen = allowRange && activeRange < 4;
    const ticks = ([1, 2, 3, 4] as TacticalRange[])
      .map((r) => {
        const meters = TACTICAL_RANGE_METERS[r - 1];
        const isCurrent = r === activeRange;
        const isTarget = pendingDelta !== 0 && r === targetRange;
        const arrow = isTarget ? (pendingDelta < 0 ? '← ' : '→ ') : '';
        return `<div class="prep-slider-tick${isCurrent ? ' active' : ''}${isTarget ? ' target' : ''}"><span>${arrow}R${r}</span><span>${meters}m</span></div>`;
      })
      .join('');

    const orderLabel =
      pendingDelta === 0
        ? 'Mantener posición'
        : pendingDelta < 0
          ? `Próxima ronda: <strong>← R${targetRange} (${targetMeters} mts)</strong>`
          : `Próxima ronda: <strong>→ R${targetRange} (${targetMeters} mts)</strong>`;

    const cardsHtml = this.buildCardsHtml(ctx);
    this.el.innerHTML = `
      <div class="prep-panel-title">PREPARACIÓN · RONDA ${ctx.round}</div>
      ${cardsHtml}
      <div class="prep-section">
        <div class="prep-section-label">OBJETIVO DE LA RONDA</div>
        <div class="prep-objective-text">${objectiveText}</div>
      </div>
      <div class="prep-section">
        <div class="prep-section-label">DISTANCIA ACTUAL: <strong>R${activeRange} (${activeMeters} mts)</strong></div>
        <div class="prep-distance-widget">
          <div class="prep-distance-ends">
            <span class="prep-end enemy">☠ ENEMIGO</span>
            <span class="prep-end ally">⚓ TU FLOTA</span>
          </div>
          <div class="prep-slider-row">
            <button type="button" class="prep-step-btn${pendingDelta === -1 ? ' active' : ''}" data-order="-1"${canClose ? '' : ' disabled'}>◀ Acercar</button>
            <input
              type="range"
              class="prep-range-slider"
              min="1"
              max="4"
              step="1"
              value="${targetRange}"
              aria-label="Orden de distancia para la próxima ronda (±1)"
              ${allowRange ? '' : 'disabled'}
            />
            <button type="button" class="prep-step-btn${pendingDelta === 1 ? ' active' : ''}" data-order="1"${canOpen ? '' : ' disabled'}>Alejar ▶</button>
          </div>
          <div class="prep-slider-ticks">${ticks}</div>
          <div class="prep-order-status">${orderLabel}</div>
        </div>
        ${allowRange ? '<div class="prep-range-hint">Se puede mover 1 posición por turno</div>' : '<div class="prep-locked-note">Distancia fijada para esta ronda</div>'}
      </div>
    `;

    const slider = this.el.querySelector('.prep-range-slider') as HTMLInputElement | null;
    slider?.addEventListener('input', () => {
      const raw = Number(slider.value) - activeRange;
      const clampedDelta = (raw < 0 ? -1 : raw > 0 ? 1 : 0) as -1 | 0 | 1;
      this.onSelectRangeOrder(clampedDelta);
    });
    this.el.querySelectorAll<HTMLButtonElement>('[data-order]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const requested = Number(btn.dataset.order) as -1 | 1;
        this.onSelectRangeOrder(pendingDelta === requested ? 0 : requested);
      });
    });

    this.el.querySelectorAll<HTMLButtonElement>('[data-offer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const offerIdx = Number(btn.dataset.offer);
        if (ctx.activeCards.length < 3) {
          this.onEquipCard(offerIdx);
        } else {
          this.pendingReplaceOfferIndex = this.pendingReplaceOfferIndex === offerIdx ? null : offerIdx;
          this.render();
        }
      });
    });

    this.el.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.pendingReplaceOfferIndex === null) return;
        this.onEquipCard(this.pendingReplaceOfferIndex, Number(btn.dataset.slot));
      });
    });
  }

  private buildCardsHtml(ctx: PreparationPanelContext): string {
    const isReplacing = this.pendingReplaceOfferIndex !== null;
    const showOffers = this.currentPhase === 'Preparation' && ctx.offeredCards.length > 0;
    if (ctx.activeCards.length === 0 && !showOffers) return '';

    const activeSlots = [0, 1, 2]
      .map((idx) => {
        const c = ctx.activeCards[idx];
        if (!c) return `<div class="prep-card empty"><span>Slot ${idx + 1}</span><small>Vacío</small></div>`;
        if (isReplacing) {
          return `<button type="button" class="prep-card active replacing" data-slot="${idx}"><strong>${c.icon} ${c.name}</strong><small>Reemplazar slot ${idx + 1}</small></button>`;
        }
        return `<div class="prep-card active"><strong>${c.icon} ${c.name}</strong><small>${c.summary}</small></div>`;
      })
      .join('');

    const offerBlock = showOffers
      ? `<div class="prep-section">
          <div class="prep-section-label">${isReplacing ? 'ELIGE QUÉ SLOT REEMPLAZAR' : 'ELIGE 1 CARTA (1 DE 3)'}</div>
          <div class="prep-cards-grid">${ctx.offeredCards
            .map(
              (c, i) =>
                `<button type="button" class="prep-card offer${this.pendingReplaceOfferIndex === i ? ' selected' : ''}" data-offer="${i}"><strong>${c.icon} ${c.name}</strong><small>${c.summary}</small></button>`,
            )
            .join('')}</div>
        </div>`
      : '';

    return `<div class="prep-section">
        <div class="prep-section-label">CARTAS ACTIVAS (${ctx.activeCards.length}/3)</div>
        <div class="prep-cards-grid">${activeSlots}</div>
      </div>${offerBlock}`;
  }

  dispose(): void {
    for (const unsub of this.unsubs) unsub();
    this.el.remove();
  }
}
