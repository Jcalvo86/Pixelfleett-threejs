export type Vec3Tuple = [number, number, number];

export type SlotType = 'weapon' | 'superstructure' | 'object';

export type WeaponGroupType =
  | 'MainBattery'
  | 'SecondaryBattery'
  | 'AntiAirLight'
  | 'AntiAirHeavy'
  | 'Torpedoes';

export interface SlotDefinition {
  slotId: string;
  localPosition: Vec3Tuple;
  localRotation: Vec3Tuple;
  slotType: SlotType;
}

export interface HullData {
  id: string;
  name: string;
  modelUrl: string;
  baseHealth: number;
  baseArmor: number;
  hexLength: number;
  installedSlots: SlotDefinition[];
}

export interface SuperstructureData {
  id: string;
  name: string;
  modelUrl: string;
  health: number;
  armor: number;
  subSlots: SlotDefinition[];
}

export interface WeaponData {
  id: string;
  name: string;
  groupType: WeaponGroupType;
  modelUrl: string;
  health: number;
  shieldArmor: number;
  baseDamage: number;
  penetration: number;
  fireRateCooldown: number;
  rangeEfficacy: [number, number, number, number];
  rangeAccuracy: [number, number, number, number];
}

export interface ShipObjectData {
  id: string;
  name: string;
  modelUrl: string;
}

export interface InstalledComponent {
  slotPath: string;
  superstructureId?: string;
  weaponId?: string;
  objectId?: string;
}

export interface ShipAppearanceConfig {
  hullTexture?: string;
  deckTexture?: string;
  hullMaterialSlotIndex?: number;
  deckMaterialSlotIndex?: number;
  superstructureTexture?: string;
  weaponTexture?: string;
}

export interface ConfiguredShipData {
  id: string;
  shipName: string;
  hullId: string;
  installations: InstalledComponent[];
  appearance?: ShipAppearanceConfig;
}

export interface FleetShipEntry {
  shipId: string;
  deployPosition: { x: number; y: number };
  facingYawDeg?: number;
}

export interface FleetData {
  id: string;
  fleetName: string;
  faction: 'Player' | 'Enemy';
  gridSize: { cols: number; rows: number };
  ships: FleetShipEntry[];
}

export interface MissionData {
  id: string;
  title: string;
  description: string;
  creditsReward: number;
  xpReward: number;
  enemyFleetId: string;
  introSpeaker: string;
  introPortrait: 'sailor' | 'officer' | 'pilot';
  introDialogues: string[];
}

export interface PlayerProfileData {
  version: number;
  credits: number;
  xp: number;
  completedMissionIds: string[];
  customShips: Record<string, ConfiguredShipData>;
  playerFleetShips: FleetShipEntry[];
}
