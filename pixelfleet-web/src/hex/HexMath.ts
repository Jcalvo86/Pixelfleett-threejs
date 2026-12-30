export interface HexCoord {
  x: number;
  y: number;
}

export interface WorldPoint {
  x: number;
  y: number;
  z: number;
}

/** Exact spacing constants from Unity HexGridService.cs (flat-topped honeycomb). */
export const HEX_SPACING_X = 3.4641016; // 2 * sqrt(3)
export const HEX_SPACING_Y = 4.0;
export const HEX_RADIUS = 4.0 / Math.sqrt(3); // ~2.309401

export function hexKey(coord: HexCoord): string {
  return `${coord.x},${coord.y}`;
}

export function hexToWorld(coord: HexCoord, heightY = 0.05, out?: WorldPoint): WorldPoint {
  const x = coord.x * HEX_SPACING_X;
  let z = -coord.y * HEX_SPACING_Y;
  if (Math.abs(coord.x) % 2 !== 0) {
    z += HEX_SPACING_Y * 0.5;
  }
  if (out) {
    out.x = x;
    out.y = heightY;
    out.z = z;
    return out;
  }
  return { x, y: heightY, z };
}

export function worldToHex(worldX: number, worldZ: number): HexCoord {
  const x = Math.round(worldX / HEX_SPACING_X);
  let z = worldZ;
  if (Math.abs(x) % 2 !== 0) {
    z -= HEX_SPACING_Y * 0.5;
  }
  const y = Math.round(-z / HEX_SPACING_Y);
  return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y };
}

const EVEN_NEIGHBORS: readonly HexCoord[] = [
  { x: 0, y: 1 },
  { x: 1, y: 1 },
  { x: 1, y: 0 },
  { x: 0, y: -1 },
  { x: -1, y: 0 },
  { x: -1, y: 1 },
];

const ODD_NEIGHBORS: readonly HexCoord[] = [
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: 1, y: -1 },
  { x: 0, y: -1 },
  { x: -1, y: -1 },
  { x: -1, y: 0 },
];

export function getNeighbors(coord: HexCoord): HexCoord[] {
  const dirs = Math.abs(coord.x) % 2 === 0 ? EVEN_NEIGHBORS : ODD_NEIGHBORS;
  return dirs.map((d) => ({ x: coord.x + d.x, y: coord.y + d.y }));
}

export function getHexDistance(a: HexCoord, b: HexCoord): number {
  const ax = a.x;
  const az = a.y - ((a.x - (a.x & 1)) / 2);
  const ay = -ax - az;

  const bx = b.x;
  const bz = b.y - ((b.x - (b.x & 1)) / 2);
  const by = -bx - bz;

  return (Math.abs(ax - bx) + Math.abs(ay - by) + Math.abs(az - bz)) / 2;
}
