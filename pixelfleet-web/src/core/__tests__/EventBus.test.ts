import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../EventBus';
import { clamp, degToRad, lerp } from '../MathUtils';

interface TestEvents {
  [key: string]: unknown;
  ping: { value: number };
  reset: undefined;
}

describe('EventBus', () => {
  it('emits typed payloads to subscribers', () => {
    const bus = new EventBus<TestEvents>();
    const handler = vi.fn();
    bus.on('ping', handler);
    bus.emit('ping', { value: 42 });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ value: 42 });
  });

  it('unsubscribes cleanly via returned function', () => {
    const bus = new EventBus<TestEvents>();
    const handler = vi.fn();
    const unsub = bus.on('ping', handler);
    unsub();
    bus.emit('ping', { value: 7 });
    expect(handler).not.toHaveBeenCalled();
  });

  it('clears all listeners', () => {
    const bus = new EventBus<TestEvents>();
    const handler = vi.fn();
    bus.on('ping', handler);
    bus.clear();
    bus.emit('ping', { value: 1 });
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('MathUtils', () => {
  it('clamps values to bounds', () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
    expect(clamp(4, 0, 10)).toBe(4);
  });

  it('interpolates linearly and converts degrees', () => {
    expect(lerp(0, 100, 0.25)).toBe(25);
    expect(degToRad(180)).toBeCloseTo(Math.PI, 6);
  });
});
