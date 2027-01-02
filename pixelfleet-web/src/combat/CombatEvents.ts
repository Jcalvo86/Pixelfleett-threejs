import type { TacticalCardData } from '@data/types';

export type CombatPhase = 'Start' | 'Action' | 'Preparation' | 'Resolution';

export type RoundEndMode = 'score' | 'time' | 'objective';

export interface RoundEndConfig {
  mode: RoundEndMode;
  scoreTarget?: number;
  durationSec?: number;
  objectiveShipId?: string;
}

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
  isShipSelection?: boolean;
}

export interface CombatEventMap {
  [key: string]: unknown;
  phaseChanged: { phase: CombatPhase; round: number; allowRangeChange?: boolean };
  rangeChanged: { range: TacticalRange; distanceMeters: number };
  rangeOrderChanged: { currentRange: TacticalRange; delta: -1 | 0 | 1; targetRange: TacticalRange; distanceMeters: number };
  roundProgress: {
    mode: RoundEndMode;
    score: number;
    target: number;
    timeRemainingSec: number;
    durationSec: number;
  };
  damageDealt: {
    targetFaction: 'Player' | 'Enemy';
    damage: number;
    penetrated: boolean;
    fireRisk: boolean;
    worldPos?: { x: number; y: number; z: number };
  };
  weaponFired: { isAntiAir: boolean; isHeavy: boolean; faction: 'Player' | 'Enemy' };
  waterSplash: { isBomb?: boolean };
  sectionDestroyed: { shipName: string; sectionName: string; faction: 'Player' | 'Enemy'; attackerShipName?: string };
  shipSunk: { shipName: string; faction: 'Player' | 'Enemy' };
  missionEnded: { outcome: Exclude<CombatOutcome, null>; round: number };
  weaponSelected: WeaponSelectionPayload | null;
  targetAssigned: { targetName: string; attackerShipName?: string };
  cardsChanged: {
    active: readonly TacticalCardData[];
    offered: readonly TacticalCardData[];
    equipped?: TacticalCardData;
    replaced?: TacticalCardData;
  };
}
