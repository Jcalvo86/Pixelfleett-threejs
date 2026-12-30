export type CombatPhase = 'Preparation' | 'Action' | 'Resolution' | 'MissionEnd';

export type TacticalRange = 1 | 2 | 3 | 4;

export type WeaponMode = 'AutoFire' | 'AntiAir' | 'Artillery' | 'Repair' | 'HoldFire';

export type CombatOutcome = 'Victory' | 'Defeat' | null;

export type WeaponGroup =
  | 'MainBattery'
  | 'SecondaryBattery'
  | 'AntiAirLight'
  | 'AntiAirHeavy'
  | 'Torpedoes';

export interface WeaponSelectionPayload {
  weaponId: string;
  name: string;
  groupType: WeaponGroup;
  mode: WeaponMode;
  phase: CombatPhase;
  health: number;
  maxHealth: number;
  baseDamage: number;
  penetration: number;
  cooldown: number;
  rangeEfficacy: [number, number, number, number];
  currentRange: TacticalRange;
  currentDistanceMeters: number;
  hasTarget: boolean;
  targetSectionName: string | null;
  screenX: number;
  screenY: number;
}

export interface CombatEventMap {
  [key: string]: unknown;
  phaseChanged: { phase: CombatPhase; round: number };
  rangeChanged: { range: TacticalRange; distanceMeters: number };
  roundProgress: { score: number; target: number };
  damageDealt: { targetFaction: 'Player' | 'Enemy'; damage: number; penetrated: boolean; fireRisk: boolean };
  sectionDestroyed: { shipName: string; sectionName: string; faction: 'Player' | 'Enemy' };
  shipSunk: { shipName: string; faction: 'Player' | 'Enemy' };
  missionEnded: { outcome: Exclude<CombatOutcome, null>; round: number };
  weaponSelected: WeaponSelectionPayload | null;
}
