export interface GestureCallbacks {
  onPan: (dx: number, dy: number) => void;
  onOrbit: (dx: number, dy: number) => void;
  onZoom: (delta: number) => void;
  onTap: (clientX: number, clientY: number) => void;
}

interface PointerRecord {
  x: number;
  y: number;
  startX: number;
  startY: number;
  button: number;
  movedSq: number;
}

const TAP_THRESHOLD_SQ = 8 * 8;

export class PointerGestureController {
  private readonly element: HTMLElement;
  private readonly callbacks: GestureCallbacks;
  private readonly pointers = new Map<number, PointerRecord>();
  private lastPinchDist = 0;
  private lastMidX = 0;
  private lastMidY = 0;

  constructor(element: HTMLElement, callbacks: GestureCallbacks) {
    this.element = element;
    this.callbacks = callbacks;

    element.addEventListener('pointerdown', this.onPointerDown);
    element.addEventListener('pointermove', this.onPointerMove);
    element.addEventListener('pointerup', this.onPointerUp);
    element.addEventListener('pointercancel', this.onPointerUp);
    element.addEventListener('wheel', this.onWheel, { passive: false });
    element.addEventListener('contextmenu', this.onContextMenu);
  }

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.element.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      button: e.button,
      movedSq: 0,
    });
    if (this.pointers.size === 2) {
      this.resetTwoFingerMetrics();
    }
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    const rec = this.pointers.get(e.pointerId);
    if (!rec) return;

    const dx = e.clientX - rec.x;
    const dy = e.clientY - rec.y;
    rec.x = e.clientX;
    rec.y = e.clientY;
    const sdx = e.clientX - rec.startX;
    const sdy = e.clientY - rec.startY;
    const distSq = sdx * sdx + sdy * sdy;
    if (distSq > rec.movedSq) rec.movedSq = distSq;

    if (this.pointers.size === 1) {
      if (rec.button === 2 || e.shiftKey) {
        this.callbacks.onOrbit(dx, dy);
      } else {
        this.callbacks.onPan(dx, dy);
      }
      return;
    }

    if (this.pointers.size === 2) {
      const pair = Array.from(this.pointers.values());
      const p0 = pair[0];
      const p1 = pair[1];
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;

      if (this.lastPinchDist > 0) {
        this.callbacks.onZoom((this.lastPinchDist - dist) * 0.08);
        this.callbacks.onOrbit(midX - this.lastMidX, midY - this.lastMidY);
      }
      this.lastPinchDist = dist;
      this.lastMidX = midX;
      this.lastMidY = midY;
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    const rec = this.pointers.get(e.pointerId);
    if (rec && this.pointers.size === 1 && rec.movedSq <= TAP_THRESHOLD_SQ && rec.button === 0) {
      this.callbacks.onTap(e.clientX, e.clientY);
    }
    this.pointers.delete(e.pointerId);
    if (this.element.hasPointerCapture(e.pointerId)) {
      this.element.releasePointerCapture(e.pointerId);
    }
    if (this.pointers.size < 2) {
      this.lastPinchDist = 0;
    }
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.callbacks.onZoom(e.deltaY * 0.025);
  };

  private resetTwoFingerMetrics(): void {
    const pair = Array.from(this.pointers.values());
    if (pair.length < 2) return;
    this.lastPinchDist = Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y);
    this.lastMidX = (pair[0].x + pair[1].x) * 0.5;
    this.lastMidY = (pair[0].y + pair[1].y) * 0.5;
  }

  dispose(): void {
    this.element.removeEventListener('pointerdown', this.onPointerDown);
    this.element.removeEventListener('pointermove', this.onPointerMove);
    this.element.removeEventListener('pointerup', this.onPointerUp);
    this.element.removeEventListener('pointercancel', this.onPointerUp);
    this.element.removeEventListener('wheel', this.onWheel);
    this.element.removeEventListener('contextmenu', this.onContextMenu);
    this.pointers.clear();
  }
}
