import type { AdvisorCatalog } from '@advisor/types';
import type {
  ConfiguredShipData,
  FleetData,
  HullData,
  MissionData,
  ShipObjectData,
  SuperstructureData,
  TacticalCardData,
  WeaponData,
} from './types';

function toMap<T extends { id: string }>(items: T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(item.id, item);
  }
  return map;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load catalog ${url}: ${res.status}`);
  }
  return (await res.json()) as T;
}

export class CatalogRepository {
  private readonly hulls = new Map<string, HullData>();
  private readonly superstructures = new Map<string, SuperstructureData>();
  private readonly weapons = new Map<string, WeaponData>();
  private readonly objects = new Map<string, ShipObjectData>();
  private readonly ships = new Map<string, ConfiguredShipData>();
  private readonly fleets = new Map<string, FleetData>();
  private readonly missions = new Map<string, MissionData>();
  private readonly cards = new Map<string, TacticalCardData>();
  private advisorCatalog: AdvisorCatalog = {
    maxLines: 2,
    rules: [],
    fallback: { speaker: 'Oficial', portrait: 'officer', text: 'Sin novedades, Almirante.' },
    actionFeedback: {},
  };

  async loadAll(): Promise<void> {
    const [hulls, superstructures, weapons, objects, ships, fleets, missions, advisorCatalog, cards] = await Promise.all([
      fetchJson<HullData[]>('/data/hulls.json'),
      fetchJson<SuperstructureData[]>('/data/superstructures.json'),
      fetchJson<WeaponData[]>('/data/weapons.json'),
      fetchJson<ShipObjectData[]>('/data/objects.json'),
      fetchJson<ConfiguredShipData[]>('/data/ships.json'),
      fetchJson<FleetData[]>('/data/fleets.json'),
      fetchJson<MissionData[]>('/data/missions.json'),
      fetchJson<AdvisorCatalog>('/data/advisor-rules.json'),
      fetchJson<TacticalCardData[]>('/data/cards.json'),
    ]);

    this.replace(this.hulls, toMap(hulls));
    this.replace(this.superstructures, toMap(superstructures));
    this.replace(this.weapons, toMap(weapons));
    this.replace(this.objects, toMap(objects));
    this.replace(this.ships, toMap(ships));
    this.replace(this.fleets, toMap(fleets));
    this.replace(this.missions, toMap(missions));
    this.replace(this.cards, toMap(cards));
    this.advisorCatalog = advisorCatalog;
  }

  getAllCards(): TacticalCardData[] {
    return Array.from(this.cards.values());
  }

  getAdvisorCatalog(): AdvisorCatalog {
    return this.advisorCatalog;
  }

  private replace<T>(target: Map<string, T>, source: Map<string, T>): void {
    target.clear();
    for (const [k, v] of source) target.set(k, v);
  }

  getHull(id: string): HullData | undefined {
    return this.hulls.get(id);
  }

  getSuperstructure(id: string): SuperstructureData | undefined {
    return this.superstructures.get(id);
  }

  getWeapon(id: string): WeaponData | undefined {
    return this.weapons.get(id);
  }

  getObject(id: string): ShipObjectData | undefined {
    return this.objects.get(id);
  }

  getShip(id: string): ConfiguredShipData | undefined {
    return this.ships.get(id);
  }

  getFleet(id: string): FleetData | undefined {
    return this.fleets.get(id);
  }

  getMission(id: string): MissionData | undefined {
    return this.missions.get(id);
  }

  getMissions(): MissionData[] {
    return Array.from(this.missions.values());
  }

  getAllShips(): ConfiguredShipData[] {
    return Array.from(this.ships.values());
  }

  getAllWeapons(): WeaponData[] {
    return Array.from(this.weapons.values());
  }

  getAllHulls(): HullData[] {
    return Array.from(this.hulls.values());
  }

  getAllSuperstructures(): SuperstructureData[] {
    return Array.from(this.superstructures.values());
  }

  getAllObjects(): ShipObjectData[] {
    return Array.from(this.objects.values());
  }

  replaceHulls(items: HullData[]): void {
    this.replace(this.hulls, toMap(items));
  }

  replaceSuperstructures(items: SuperstructureData[]): void {
    this.replace(this.superstructures, toMap(items));
  }

  replaceWeapons(items: WeaponData[]): void {
    this.replace(this.weapons, toMap(items));
  }

  replaceObjects(items: ShipObjectData[]): void {
    this.replace(this.objects, toMap(items));
  }

  setShipOverride(ship: ConfiguredShipData): void {
    this.ships.set(ship.id, ship);
  }
}
