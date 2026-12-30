import '../editor/asset-editor.css';
import type * as THREE from 'three';
import type { GameScreen } from '@core/ScreenRouter';
import type { HullData, ShipObjectData, SuperstructureData, WeaponData } from '@data/types';
import {
  applyFieldEdit,
  bindSlotEditorEvents,
  CATEGORY_META,
  createBlankAsset,
  type EditableAsset,
  type EditorCategory,
  fetchDevAssetList,
  getSlotsForAsset,
  renderAssetFields,
  saveCategoryToDevServer,
} from '../editor/AssetEditorForms';
import { AssetEditorViewport } from '../editor/AssetEditorViewport';
import type { ScreenContext } from './MainMenuScreen';

type ViewLevel = 'categories' | 'list' | 'edit';

export class AssetEditorScreen implements GameScreen {
  private readonly ctx: ScreenContext;
  private viewport: AssetEditorViewport | null = null;
  private level: ViewLevel = 'categories';
  private category: EditorCategory = 'hulls';
  private items: EditableAsset[] = [];
  private devModels: string[] = [];
  private searchFilter = '';
  private selectedIndex = 0;
  private selectedSlotIndex = -1;
  private gizmoMode: 'translate' | 'rotate' = 'translate';

  private breadcrumbEl: HTMLDivElement | null = null;
  private bodyEl: HTMLDivElement | null = null;
  private statusEl: HTMLDivElement | null = null;

  constructor(ctx: ScreenContext) {
    this.ctx = ctx;
  }

  async mount(uiRoot: HTMLElement, width: number, height: number): Promise<void> {
    this.viewport = new AssetEditorViewport(this.ctx.canvas, this.ctx.assets);
    this.resize(width, height);

    const overlay = document.createElement('div');
    overlay.className = 'ae-overlay';
    overlay.innerHTML = `
      <div class="ae-panel">
        <div class="ae-topbar">
          <h2 class="ae-title">Editor Assets (Dev)</h2>
          <button type="button" class="ae-btn" id="ae-back">← Menú</button>
        </div>
        <div class="ae-breadcrumb" id="ae-breadcrumb"></div>
        <div id="ae-body" style="display:flex;flex-direction:column;gap:10px;"></div>
        <div class="ae-status" id="ae-status"></div>
      </div>
    `;
    uiRoot.appendChild(overlay);
    this.breadcrumbEl = overlay.querySelector('#ae-breadcrumb') as HTMLDivElement;
    this.bodyEl = overlay.querySelector('#ae-body') as HTMLDivElement;
    this.statusEl = overlay.querySelector('#ae-status') as HTMLDivElement;
    overlay.querySelector('#ae-back')?.addEventListener('click', () => this.ctx.navigate('main-menu'));

    await this.viewport.mount((idx, slot) => {
      if (!this.bodyEl) return;
      this.bodyEl.querySelectorAll<HTMLInputElement>('#ae-slots input[data-vec]').forEach((inp) => {
        const vec = inp.dataset.vec === 'pos' ? slot.localPosition : slot.localRotation;
        inp.value = String(vec[Number(inp.dataset.axis)] ?? 0);
      });
      this.setStatus(`Slot #${idx + 1} actualizado`);
    });

    const devAssets = await fetchDevAssetList();
    this.devModels = devAssets.models;

    this.renderView();
  }

  private getCategoryItems(cat: EditorCategory): EditableAsset[] {
    if (cat === 'hulls') return this.ctx.catalog.getAllHulls();
    if (cat === 'superstructures') return this.ctx.catalog.getAllSuperstructures();
    if (cat === 'weapons') return this.ctx.catalog.getAllWeapons();
    return this.ctx.catalog.getAllObjects();
  }

  private openCategory(cat: EditorCategory): void {
    this.category = cat;
    this.items = structuredClone(this.getCategoryItems(cat));
    this.searchFilter = '';
    this.level = 'list';
    void this.viewport?.loadModel('');
    this.viewport?.setSlots([], -1);
    this.renderView();
  }

  private async openEdit(index: number): Promise<void> {
    this.selectedIndex = Math.max(0, Math.min(index, this.items.length - 1));
    const item = this.items[this.selectedIndex];
    const slots = item ? getSlotsForAsset(item) : null;
    this.selectedSlotIndex = slots && slots.length > 0 ? 0 : -1;
    this.level = 'edit';
    this.renderView();
    if (item && this.viewport) {
      await this.viewport.loadModel(item.modelUrl);
      this.viewport.setSlots(slots ?? [], this.selectedSlotIndex);
      this.viewport.setGizmoMode(this.gizmoMode);
    }
  }

  private renderView(): void {
    this.renderBreadcrumb();
    if (this.level === 'categories') this.renderCategoriesStep();
    else if (this.level === 'list') this.renderListStep();
    else this.renderEditStep();
  }

  private renderBreadcrumb(): void {
    if (!this.breadcrumbEl) return;
    const catLabel = CATEGORY_META.find((c) => c.id === this.category)?.label ?? this.category;
    const itemName = this.items[this.selectedIndex]?.name || 'Elemento';

    if (this.level === 'categories') {
      this.breadcrumbEl.innerHTML = `<span class="ae-crumb-current">1. Elegir tipo de asset</span>`;
      return;
    }
    if (this.level === 'list') {
      this.breadcrumbEl.innerHTML = `
        <button type="button" class="ae-crumb-btn" data-nav="categories">Editor</button>
        <span>/</span>
        <span class="ae-crumb-current">${catLabel}</span>
      `;
    } else {
      this.breadcrumbEl.innerHTML = `
        <button type="button" class="ae-crumb-btn" data-nav="categories">Editor</button>
        <span>/</span>
        <button type="button" class="ae-crumb-btn" data-nav="list">${catLabel}</button>
        <span>/</span>
        <span class="ae-crumb-current">${itemName}</span>
      `;
    }
    this.breadcrumbEl.querySelector('[data-nav="categories"]')?.addEventListener('click', () => {
      this.level = 'categories';
      void this.viewport?.loadModel('');
      this.viewport?.setSlots([], -1);
      this.renderView();
    });
    this.breadcrumbEl.querySelector('[data-nav="list"]')?.addEventListener('click', () => {
      this.level = 'list';
      void this.viewport?.loadModel('');
      this.viewport?.setSlots([], -1);
      this.renderView();
    });
  }

  private renderCategoriesStep(): void {
    if (!this.bodyEl) return;
    this.bodyEl.innerHTML = `
      <div class="ae-section-title">¿Con qué quieres trabajar?</div>
      <div class="ae-cat-grid">
        ${CATEGORY_META.map(
          (c) => `
          <button type="button" class="ae-cat-card" data-cat="${c.id}">
            <strong>${c.label}</strong>
            <span>${this.getCategoryItems(c.id).length} elementos</span>
            <span>${c.desc}</span>
          </button>`,
        ).join('')}
      </div>
    `;
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => this.openCategory(btn.dataset.cat as EditorCategory));
    });
  }

  private renderListStep(): void {
    if (!this.bodyEl) return;
    const q = this.searchFilter.toLowerCase();
    const filtered = this.items
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => !q || item.name.toLowerCase().includes(q) || item.id.toLowerCase().includes(q));

    this.bodyEl.innerHTML = `
      <div class="ae-topbar">
        <input class="ae-input" id="ae-search" type="text" placeholder="Buscar..." value="${this.searchFilter.replace(/"/g, '&quot;')}">
        <button type="button" class="ae-btn primary" id="ae-new" style="white-space:nowrap;">+ Nuevo</button>
      </div>
      <div class="ae-list" style="max-height:360px;overflow-y:auto;">
        ${filtered
          .map(
            ({ item, idx }) => `
          <div class="ae-list-item">
            <button type="button" class="ae-list-main" data-edit="${idx}">
              <strong>${item.name}</strong><small>${item.id}</small>
            </button>
            <button type="button" class="ae-btn" data-edit="${idx}">Editar</button>
            <button type="button" class="ae-btn danger" data-del="${idx}" title="Eliminar">✕</button>
          </div>`,
          )
          .join('')}
      </div>
      <button type="button" class="ae-btn primary" id="ae-save">Guardar cambios en JSON (Dev)</button>
    `;

    this.bodyEl.querySelector('#ae-search')?.addEventListener('input', (ev) => {
      this.searchFilter = (ev.target as HTMLInputElement).value;
      this.renderListStep();
    });
    this.bodyEl.querySelector('#ae-new')?.addEventListener('click', () => {
      this.items.push(createBlankAsset(this.category));
      void this.openEdit(this.items.length - 1);
      this.setStatus('Nuevo elemento creado (sin guardar)');
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => void this.openEdit(Number(btn.dataset.edit)));
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.items.length <= 1) return;
        this.items.splice(Number(btn.dataset.del), 1);
        this.renderListStep();
        this.setStatus('Elemento eliminado (recuerda guardar JSON)');
      });
    });
    this.bodyEl.querySelector('#ae-save')?.addEventListener('click', () => void this.saveCurrentCategory());
  }

  private renderEditStep(): void {
    const item = this.items[this.selectedIndex];
    if (!this.bodyEl || !item) return;

    this.bodyEl.innerHTML = `
      <div class="ae-row-2">
        <button type="button" class="ae-btn${this.gizmoMode === 'translate' ? ' primary' : ''}" id="ae-mode-move">Mover Gizmo</button>
        <button type="button" class="ae-btn${this.gizmoMode === 'rotate' ? ' primary' : ''}" id="ae-mode-rot">Rotar Gizmo</button>
      </div>
      <div id="ae-fields" style="display:flex;flex-direction:column;gap:8px;">${renderAssetFields(this.category, item, this.devModels, this.items)}</div>
      <div id="ae-slots" style="display:flex;flex-direction:column;gap:8px;"></div>
      <button type="button" class="ae-btn primary" id="ae-save">Guardar JSON (Dev)</button>
    `;

    this.bodyEl.querySelector('#ae-mode-move')?.addEventListener('click', () => this.setGizmoMode('translate'));
    this.bodyEl.querySelector('#ae-mode-rot')?.addEventListener('click', () => this.setGizmoMode('rotate'));
    this.bodyEl.querySelector('#ae-save')?.addEventListener('click', () => void this.saveCurrentCategory());

    this.bodyEl.querySelectorAll<HTMLInputElement | HTMLSelectElement>('#ae-fields [data-field]').forEach((el) => {
      el.addEventListener('change', () => {
        const reload = applyFieldEdit(item, el.dataset.field ?? '', el.value);
        this.renderBreadcrumb();
        if (reload) void this.viewport?.loadModel(item.modelUrl);
      });
    });

    this.bindSlotsSection(item);
  }

  private bindSlotsSection(item: EditableAsset): void {
    const slotsEl = this.bodyEl?.querySelector('#ae-slots') as HTMLElement | null;
    const slots = getSlotsForAsset(item);
    if (!slotsEl || !slots) return;

    bindSlotEditorEvents(slotsEl, slots, this.selectedSlotIndex, {
      onSelect: (idx) => {
        this.selectedSlotIndex = idx;
        this.viewport?.selectSlot(idx);
        this.bindSlotsSection(item);
      },
      onSlotsChanged: (nextIdx) => {
        this.selectedSlotIndex = nextIdx;
        this.viewport?.setSlots(slots, nextIdx);
        this.bindSlotsSection(item);
      },
    });
  }

  private setGizmoMode(mode: 'translate' | 'rotate'): void {
    this.gizmoMode = mode;
    this.viewport?.setGizmoMode(mode);
    this.bodyEl?.querySelector('#ae-mode-move')?.classList.toggle('primary', mode === 'translate');
    this.bodyEl?.querySelector('#ae-mode-rot')?.classList.toggle('primary', mode === 'rotate');
  }

  private async saveCurrentCategory(): Promise<void> {
    try {
      const count = await saveCategoryToDevServer(this.category, this.items);
      if (this.category === 'hulls') this.ctx.catalog.replaceHulls(structuredClone(this.items) as HullData[]);
      else if (this.category === 'superstructures') this.ctx.catalog.replaceSuperstructures(structuredClone(this.items) as SuperstructureData[]);
      else if (this.category === 'weapons') this.ctx.catalog.replaceWeapons(structuredClone(this.items) as WeaponData[]);
      else this.ctx.catalog.replaceObjects(structuredClone(this.items) as ShipObjectData[]);
      this.setStatus(`Guardado en public/data/${this.category}.json (${count} items)`, '#4ade80');
    } catch (err) {
      this.setStatus(`Error al guardar: ${String(err)}`, '#f87171');
    }
  }

  private setStatus(msg: string, color = '#9ca3af'): void {
    if (!this.statusEl) return;
    this.statusEl.textContent = msg;
    this.statusEl.style.color = color;
  }

  update(dt: number, elapsed: number): void {
    this.viewport?.update(dt, elapsed);
  }
  render(renderer: THREE.WebGLRenderer): void {
    this.viewport?.render(renderer);
  }
  resize(width: number, height: number): void {
    this.viewport?.resize(width, height);
  }
  dispose(): void {
    this.viewport?.dispose();
    this.viewport = null;
    this.breadcrumbEl = null;
    this.bodyEl = null;
    this.statusEl = null;
  }
}
