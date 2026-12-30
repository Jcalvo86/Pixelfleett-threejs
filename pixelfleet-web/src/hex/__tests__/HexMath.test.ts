import { describe, expect, it } from 'vitest';
import { getHexDistance, getNeighbors, hexToWorld, worldToHex } from '../HexMath';

describe('HexMath', () => {
  it('round-trips hexToWorld and worldToHex for even and odd columns', () => {
    const coords = [
      { x: 0, y: 0 },
      { x: 1, y: 2 },
      { x: 2, y: 3 },
      { x: 3, y: 1 },
      { x: 6, y: 4 },
    ];
    for (const c of coords) {
      const wp = hexToWorld(c);
      const back = worldToHex(wp.x, wp.z);
      expect(back).toEqual(c);
    }
  });

  it('returns 6 unique neighbors', () => {
    const even = getNeighbors({ x: 2, y: 2 });
    const odd = getNeighbors({ x: 3, y: 2 });
    expect(even).toHaveLength(6);
    expect(odd).toHaveLength(6);
    expect(new Set(even.map((c) => `${c.x},${c.y}`)).size).toBe(6);
    expect(new Set(odd.map((c) => `${c.x},${c.y}`)).size).toBe(6);
  });

  it('computes hex distance accurately', () => {
    expect(getHexDistance({ x: 0, y: 0 }, { x: 0, y: 0 })).toBe(0);
    expect(getHexDistance({ x: 2, y: 2 }, { x: 3, y: 2 })).toBe(1);
    expect(getHexDistance({ x: 0, y: 0 }, { x: 2, y: 2 })).toBe(3);
  });
});
