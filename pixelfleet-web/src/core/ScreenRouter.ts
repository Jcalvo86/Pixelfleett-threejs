import type * as THREE from 'three';

export type ScreenId = 'main-menu' | 'missions' | 'fleet' | 'shipyard' | 'combat' | 'asset-editor';

export interface GameScreen {
  mount(uiRoot: HTMLElement, width: number, height: number): Promise<void> | void;
  update(dt: number, elapsed: number): void;
  render(renderer: THREE.WebGLRenderer): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

export class ScreenRouter {
  private readonly uiRoot: HTMLElement;
  private readonly factories = new Map<ScreenId, () => GameScreen>();
  private active: GameScreen | null = null;
  private activeId: ScreenId | null = null;
  private width = window.innerWidth;
  private height = window.innerHeight;
  private transitionToken = 0;

  constructor(uiRoot: HTMLElement) {
    this.uiRoot = uiRoot;
  }

  register(id: ScreenId, factory: () => GameScreen): void {
    this.factories.set(id, factory);
  }

  get currentScreenId(): ScreenId | null {
    return this.activeId;
  }

  async goTo(id: ScreenId): Promise<void> {
    const factory = this.factories.get(id);
    if (!factory) {
      throw new Error(`ScreenRouter: unknown screen '${id}'`);
    }

    const token = ++this.transitionToken;
    if (this.active) {
      this.active.dispose();
      this.active = null;
    }
    this.uiRoot.innerHTML = '';

    const next = factory();
    await next.mount(this.uiRoot, this.width, this.height);
    if (token !== this.transitionToken) {
      next.dispose();
      return;
    }
    this.active = next;
    this.activeId = id;
  }

  update(dt: number, elapsed: number): void {
    this.active?.update(dt, elapsed);
  }

  render(renderer: THREE.WebGLRenderer): void {
    this.active?.render(renderer);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.active?.resize(width, height);
  }

  dispose(): void {
    this.transitionToken += 1;
    this.active?.dispose();
    this.active = null;
    this.activeId = null;
  }
}
