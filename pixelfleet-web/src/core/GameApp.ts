import * as THREE from 'three';

export interface GameLoopCallbacks {
  update: (dt: number, elapsed: number) => void;
  render: (renderer: THREE.WebGLRenderer) => void;
  onResize?: (width: number, height: number) => void;
  onFps?: (fps: number) => void;
}

const MAX_DT_SECONDS = 0.05;
const MAX_PIXEL_RATIO = 1.5;

export class GameApp {
  readonly renderer: THREE.WebGLRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: GameLoopCallbacks;
  private readonly resizeObserver: ResizeObserver;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedSeconds = 0;
  private fpsAccumTime = 0;
  private fpsFrameCount = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, callbacks: GameLoopCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(canvas);
    window.addEventListener('resize', this.handleResize);
    this.handleResize();
  }

  start(): void {
    if (this.rafId !== null || this.disposed) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }

  private readonly handleResize = (): void => {
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
    this.callbacks.onResize?.(width, height);
  };

  private readonly tick = (now: number): void => {
    if (this.disposed) return;

    const rawDt = (now - this.lastTimestamp) * 0.001;
    this.lastTimestamp = now;
    const dt = rawDt > MAX_DT_SECONDS ? MAX_DT_SECONDS : rawDt > 0 ? rawDt : 0;
    this.elapsedSeconds += dt;

    this.callbacks.update(dt, this.elapsedSeconds);
    this.callbacks.render(this.renderer);

    if (this.callbacks.onFps) {
      this.fpsAccumTime += rawDt;
      this.fpsFrameCount += 1;
      if (this.fpsAccumTime >= 0.5) {
        const fps = Math.round(this.fpsFrameCount / this.fpsAccumTime);
        this.callbacks.onFps(fps);
        this.fpsAccumTime = 0;
        this.fpsFrameCount = 0;
      }
    }

    this.rafId = requestAnimationFrame(this.tick);
  };
}
