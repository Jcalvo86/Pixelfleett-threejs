import type { ConfiguredShipData, FleetShipEntry, PlayerProfileData } from './types';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const PROFILE_STORAGE_KEY = 'pixelfleet_web_profile_v1';

export function createDefaultProfile(): PlayerProfileData {
  return {
    version: 1,
    credits: 1500,
    xp: 0,
    completedMissionIds: [],
    customShips: {},
    playerFleetShips: [
      { shipId: 'ship_uss_ward', deployPosition: { x: 3, y: 1 }, facingYawDeg: 90 },
      { shipId: 'ship_uss_ward', deployPosition: { x: 3, y: 3 }, facingYawDeg: 90 },
    ],
  };
}

export class ProfileStorage {
  private readonly storage: StorageLike;
  private data: PlayerProfileData;

  constructor(storage: StorageLike = window.localStorage) {
    this.storage = storage;
    this.data = this.load();
  }

  get profile(): PlayerProfileData {
    return this.data;
  }

  load(): PlayerProfileData {
    try {
      const raw = this.storage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return createDefaultProfile();
      const parsed = JSON.parse(raw) as Partial<PlayerProfileData>;
      if (parsed.version !== 1) return createDefaultProfile();
      return {
        version: 1,
        credits: typeof parsed.credits === 'number' ? parsed.credits : 1500,
        xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
        completedMissionIds: Array.isArray(parsed.completedMissionIds) ? parsed.completedMissionIds : [],
        customShips: parsed.customShips && typeof parsed.customShips === 'object' ? parsed.customShips : {},
        playerFleetShips:
          Array.isArray(parsed.playerFleetShips) && parsed.playerFleetShips.length > 0
            ? parsed.playerFleetShips
            : createDefaultProfile().playerFleetShips,
      };
    } catch {
      return createDefaultProfile();
    }
  }

  save(): void {
    this.storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(this.data));
  }

  saveCustomShip(ship: ConfiguredShipData): void {
    this.data.customShips[ship.id] = structuredClone(ship);
    this.save();
  }

  setPlayerFleet(ships: FleetShipEntry[]): void {
    if (ships.length === 0) return;
    this.data.playerFleetShips = ships.map((s) => ({
      shipId: s.shipId,
      deployPosition: { x: s.deployPosition.x, y: s.deployPosition.y },
      facingYawDeg: s.facingYawDeg,
    }));
    this.save();
  }

  grantMissionReward(missionId: string, credits: number, xp: number): boolean {
    const firstTime = !this.data.completedMissionIds.includes(missionId);
    if (firstTime) {
      this.data.completedMissionIds.push(missionId);
      this.data.credits += credits;
      this.data.xp += xp;
    } else {
      this.data.credits += Math.round(credits * 0.25);
      this.data.xp += Math.round(xp * 0.25);
    }
    this.save();
    return firstTime;
  }

  reset(): void {
    this.data = createDefaultProfile();
    this.save();
  }
}
