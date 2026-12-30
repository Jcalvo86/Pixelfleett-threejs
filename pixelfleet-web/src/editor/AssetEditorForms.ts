import type {
  HullData,
  ShipObjectData,
  SlotDefinition,
  SlotType,
  SuperstructureData,
  WeaponData,
  WeaponGroupType,
} from '@data/types';

export type EditorCategory = 'hulls' | 'superstructures' | 'weapons' | 'objects';
export type EditableAsset = HullData | SuperstructureData | WeaponData | ShipObjectData;

export interface DevAssetLists {
  models: string[];
  textures: string[];
}

export const CATEGORY_META: { id: EditorCategory; label: string; desc: string }[] = [
  { id: 'hulls', label: 'Cascos', desc: 'Cascos base y slots principales' },
  { id: 'superstructures', label: 'Superestructuras', desc: 'Puentes, motores y sub-slots' },
  { id: 'weapons', label: 'Armas', desc: 'Torretas, AA, torpedos y stats' },
  { id: 'objects', label: 'Objetos', desc: 'Radares y props auxiliares' },
];

const WEAPON_GROUPS: WeaponGroupType[] = [
  'MainBattery',
  'SecondaryBattery',
  'AntiAirLight',
  'AntiAirHeavy',
  'Torpedoes',
];

const SLOT_TYPES: SlotType[] = ['weapon', 'superstructure', 'object'];

export async function fetchDevAssetList(): Promise<DevAssetLists> {
  const res = await fetch('/__dev/assets');
  if (!res.ok) return { models: [], textures: [] };
  return (await res.json()) as DevAssetLists;
}

export async function saveCategoryToDevServer(category: EditorCategory, items: EditableAsset[]): Promise<number> {
  const res = await fetch(`/__dev/data/${category}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(items),
  });
  if (!res.ok) {
    throw new Error((await res.text()) || `HTTP ${res.status}`);
  }
  const json = (await res.json()) as { count: number };
  return json.count;
}

export function createBlankAsset(category: EditorCategory): EditableAsset {
  const stamp = Date.now().toString(36).slice(-4);
  if (category === 'hulls') {
    return { id: `hull_${stamp}`, name: 'Nuevo Casco', modelUrl: '', baseHealth: 1000, baseArmor: 10, hexLength: 3, installedSlots: [] };
  }
  if (category === 'superstructures') {
    return { id: `ss_${stamp}`, name: 'Nueva Superestructura', modelUrl: '', health: 200, armor: 5, subSlots: [] };
  }
  if (category === 'weapons') {
    return {
      id: `wpn_${stamp}`,
      name: 'Nueva Arma',
      groupType: 'MainBattery',
      modelUrl: '',
      health: 60,
      shieldArmor: 10,
      baseDamage: 25,
      penetration: 30,
      fireRateCooldown: 3.0,
      rangeEfficacy: [100, 75, 35, 0],
      rangeAccuracy: [95, 80, 40, 0],
    };
  }
  return { id: `obj_${stamp}`, name: 'Nuevo Objeto', modelUrl: '' };
}

export function getSlotsForAsset(item: EditableAsset): SlotDefinition[] | null {
  if ('installedSlots' in item) return item.installedSlots;
  if ('subSlots' in item) return item.subSlots;
  return null;
}

function escapeAttr(v: string): string {
  return v.replace(/"/g, '&quot;');
}

function numField(label: string, key: string, value: number, step = '1'): string {
  return `<div class="ae-field"><label>${label}</label><input class="ae-input" type="number" step="${step}" data-field="${key}" value="${value}"></div>`;
}

function textField(label: string, key: string, value: string, listId?: string): string {
  const listAttr = listId ? ` list="${listId}"` : '';
  return `<div class="ae-field"><label>${label}</label><input class="ae-input" type="text" data-field="${key}" value="${escapeAttr(value)}"${listAttr}></div>`;
}

function modelSelectField(
  category: EditorCategory,
  currentUrl: string,
  allModels: string[],
  categoryItems: EditableAsset[],
): string {
  const prefix = `/assets/models/${category}/`;
  const filtered = allModels.filter((m) => m.startsWith(prefix));
  const counts = new Map<string, number>();
  for (const it of categoryItems) {
    if (it.modelUrl) counts.set(it.modelUrl, (counts.get(it.modelUrl) ?? 0) + 1);
  }
  const hasCurrent = !currentUrl || filtered.includes(currentUrl);
  const options = [
    `<option value="">-- Seleccionar modelo (${category}) --</option>`,
    ...(!hasCurrent ? [`<option value="${escapeAttr(currentUrl)}" selected>${escapeAttr(currentUrl)} [Personalizado]</option>`] : []),
    ...filtered.map((m) => {
      const name = m.slice(prefix.length);
      const count = counts.get(m) ?? 0;
      const badge = count > 0 ? `[${count} JSON]` : '[Sin JSON]';
      return `<option value="${escapeAttr(m)}"${m === currentUrl ? ' selected' : ''}>${name} — ${badge}</option>`;
    }),
  ];
  return `<div class="ae-field"><label>Modelo (.glb) — carpeta ${category}/</label><select class="ae-select" data-field="modelUrl">${options.join('')}</select></div>`;
}

export function renderAssetFields(
  category: EditorCategory,
  item: EditableAsset,
  allModels: string[] = [],
  categoryItems: EditableAsset[] = [],
): string {
  const parts = [
    `<div class="ae-row-2">${textField('ID', 'id', item.id)}${textField('Nombre', 'name', item.name)}</div>`,
    modelSelectField(category, item.modelUrl, allModels, categoryItems),
  ];

  if (category === 'hulls') {
    const h = item as HullData;
    parts.push(`<div class="ae-row-3">${numField('Vida Base', 'baseHealth', h.baseHealth, '50')}${numField('Blindaje', 'baseArmor', h.baseArmor, '1')}${numField('Largo Hex', 'hexLength', h.hexLength, '1')}</div>`);
  } else if (category === 'superstructures') {
    const s = item as SuperstructureData;
    parts.push(`<div class="ae-row-2">${numField('Vida', 'health', s.health, '25')}${numField('Blindaje', 'armor', s.armor, '1')}</div>`);
  } else if (category === 'weapons') {
    const w = item as WeaponData;
    const opts = WEAPON_GROUPS.map((g) => `<option value="${g}"${g === w.groupType ? ' selected' : ''}>${g}</option>`).join('');
    parts.push(
      `<div class="ae-field"><label>Grupo</label><select class="ae-select" data-field="groupType">${opts}</select></div>`,
      `<div class="ae-row-2">${numField('Vida', 'health', w.health, '5')}${numField('Escudo', 'shieldArmor', w.shieldArmor, '1')}</div>`,
      `<div class="ae-row-3">${numField('Daño', 'baseDamage', w.baseDamage, '1')}${numField('Penetr.', 'penetration', w.penetration, '1')}${numField('Cooldown', 'fireRateCooldown', w.fireRateCooldown, '0.1')}</div>`,
      `<div class="ae-row-2">${textField('Eficacia [4]', 'rangeEfficacy', w.rangeEfficacy.join(', '))}${textField('Precisión [4]', 'rangeAccuracy', w.rangeAccuracy.join(', '))}</div>`,
    );
  }
  return parts.join('');
}

export function applyFieldEdit(item: EditableAsset, field: string, raw: string): boolean {
  if (field === 'id' || field === 'name' || field === 'modelUrl') {
    (item as unknown as Record<string, string>)[field] = raw.trim();
    return field === 'modelUrl';
  }
  if (field === 'groupType' && 'groupType' in item) {
    item.groupType = raw as WeaponGroupType;
    return false;
  }
  if ((field === 'rangeEfficacy' || field === 'rangeAccuracy') && 'rangeEfficacy' in item) {
    const nums = raw.split(',').map((s) => Number(s.trim()) || 0);
    if (nums.length === 4) item[field] = [nums[0], nums[1], nums[2], nums[3]];
    return false;
  }
  const num = Number(raw);
  if (!Number.isNaN(num)) (item as unknown as Record<string, number>)[field] = num;
  return false;
}

export function renderSlotEditor(slots: SlotDefinition[], selectedIdx: number): string {
  const list = slots
    .map(
      (s, i) => `
      <div class="ae-list-item${i === selectedIdx ? ' active' : ''}" style="padding:5px 8px;">
        <button type="button" class="ae-list-main" data-slot-idx="${i}">
          <strong>${s.slotId}</strong><small>${s.slotType}</small>
        </button>
        <button type="button" class="ae-btn danger" data-slot-del="${i}" style="min-height:28px;padding:0 8px;" title="Eliminar slot">✕</button>
      </div>`,
    )
    .join('');

  const sel = selectedIdx >= 0 && selectedIdx < slots.length ? slots[selectedIdx] : null;
  const selHtml = sel
    ? `
    <div style="border-top:1px solid #374151;padding-top:8px;display:flex;flex-direction:column;gap:8px;">
      <div class="ae-row-2">
        <div class="ae-field"><label>Slot ID</label><input class="ae-input" type="text" id="ae-slot-id" value="${escapeAttr(sel.slotId)}"></div>
        <div class="ae-field"><label>Tipo</label><select class="ae-select" id="ae-slot-type">${SLOT_TYPES.map((t) => `<option value="${t}"${t === sel.slotType ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      </div>
      <div class="ae-field"><label>Posición (X, Y, Z)</label>
        <div class="ae-row-3">
          <input class="ae-input" type="number" step="0.05" data-vec="pos" data-axis="0" value="${sel.localPosition[0]}">
          <input class="ae-input" type="number" step="0.05" data-vec="pos" data-axis="1" value="${sel.localPosition[1]}">
          <input class="ae-input" type="number" step="0.05" data-vec="pos" data-axis="2" value="${sel.localPosition[2]}">
        </div>
      </div>
      <div class="ae-field"><label>Rotación° (X, Y, Z)</label>
        <div class="ae-row-3">
          <input class="ae-input" type="number" step="5" data-vec="rot" data-axis="0" value="${sel.localRotation[0]}">
          <input class="ae-input" type="number" step="5" data-vec="rot" data-axis="1" value="${sel.localRotation[1]}">
          <input class="ae-input" type="number" step="5" data-vec="rot" data-axis="2" value="${sel.localRotation[2]}">
        </div>
      </div>
    </div>`
    : '';

  return `
    <div class="ae-topbar">
      <span class="ae-section-title" style="margin:0;">Slots (${slots.length})</span>
      <button type="button" class="ae-btn" id="ae-add-slot" style="min-height:28px;padding:2px 10px;">+ Slot</button>
    </div>
    <div class="ae-list" style="max-height:150px;overflow-y:auto;">${list}</div>
    ${selHtml}
  `;
}

export function bindSlotEditorEvents(
  slotsEl: HTMLElement,
  slots: SlotDefinition[],
  selectedIdx: number,
  callbacks: {
    onSelect: (idx: number) => void;
    onSlotsChanged: (nextIdx: number) => void;
  },
): void {
  slotsEl.innerHTML = renderSlotEditor(slots, selectedIdx);
  slotsEl.querySelector('#ae-add-slot')?.addEventListener('click', () => {
    slots.push({ slotId: `Slot ${slots.length + 1}`, localPosition: [0, 0.5, 0], localRotation: [0, 0, 0], slotType: 'weapon' });
    callbacks.onSlotsChanged(slots.length - 1);
  });
  slotsEl.querySelectorAll<HTMLButtonElement>('[data-slot-idx]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onSelect(Number(btn.dataset.slotIdx)));
  });
  slotsEl.querySelectorAll<HTMLButtonElement>('[data-slot-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      slots.splice(Number(btn.dataset.slotDel), 1);
      callbacks.onSlotsChanged(Math.min(selectedIdx, slots.length - 1));
    });
  });
  const slot = slots[selectedIdx];
  if (!slot) return;
  slotsEl.querySelector('#ae-slot-id')?.addEventListener('change', (ev) => {
    slot.slotId = (ev.target as HTMLInputElement).value.trim() || slot.slotId;
    callbacks.onSelect(selectedIdx);
  });
  slotsEl.querySelector('#ae-slot-type')?.addEventListener('change', (ev) => {
    slot.slotType = (ev.target as HTMLSelectElement).value as SlotType;
    callbacks.onSlotsChanged(selectedIdx);
  });
  slotsEl.querySelectorAll<HTMLInputElement>('input[data-vec]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const vec = inp.dataset.vec === 'pos' ? slot.localPosition : slot.localRotation;
      vec[Number(inp.dataset.axis)] = Number(inp.value) || 0;
      callbacks.onSlotsChanged(selectedIdx);
    });
  });
}
