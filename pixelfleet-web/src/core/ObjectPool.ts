export class ObjectPool<T> {
  private readonly free: T[] = [];
  private readonly active: T[] = [];
  private readonly factory: () => T;
  private readonly reset: (item: T) => void;

  constructor(factory: () => T, reset: (item: T) => void, initialSize = 0) {
    this.factory = factory;
    this.reset = reset;
    for (let i = 0; i < initialSize; i++) {
      const item = this.factory();
      this.reset(item);
      this.free.push(item);
    }
  }

  acquire(): T {
    const item = this.free.length > 0 ? (this.free.pop() as T) : this.factory();
    this.active.push(item);
    return item;
  }

  release(item: T): void {
    const idx = this.active.indexOf(item);
    if (idx === -1) return;
    const lastIdx = this.active.length - 1;
    if (idx !== lastIdx) {
      this.active[idx] = this.active[lastIdx];
    }
    this.active.pop();
    this.reset(item);
    this.free.push(item);
  }

  getActive(): readonly T[] {
    return this.active;
  }

  releaseAll(): void {
    while (this.active.length > 0) {
      const item = this.active.pop() as T;
      this.reset(item);
      this.free.push(item);
    }
  }
}
