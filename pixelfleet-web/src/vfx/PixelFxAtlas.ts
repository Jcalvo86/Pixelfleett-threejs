import * as THREE from 'three';
import { applyPixelArtTexture } from '@assets/TextureConfig';

export type FxKind = 'muzzle' | 'hit' | 'explosion' | 'splash' | 'fire' | 'smoke' | 'smoke_dark';

const FRAME_SIZE = 16;
export const FX_FRAME_COUNT = 6;

function drawCirclePx(
  ctx: CanvasRenderingContext2D,
  ox: number,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  const rSq = r * r;
  for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
    for (let x = -Math.ceil(r); x <= Math.ceil(r); x++) {
      if (x * x + y * y <= rSq) {
        ctx.fillRect(ox + Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
    }
  }
}

function buildStripTexture(drawFrame: (ctx: CanvasRenderingContext2D, ox: number, frame: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_SIZE * FX_FRAME_COUNT;
  canvas.height = FRAME_SIZE;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let f = 0; f < FX_FRAME_COUNT; f++) {
    drawFrame(ctx, f * FRAME_SIZE, f);
  }

  const tex = new THREE.CanvasTexture(canvas);
  applyPixelArtTexture(tex, false, true);
  return tex;
}

export function createPixelFxAtlases(): Record<FxKind, THREE.CanvasTexture> {
  return {
    muzzle: buildStripTexture((ctx, ox, f) => {
      const t = f / (FX_FRAME_COUNT - 1);
      const r = (1 - t * 0.65) * 5.2;
      drawCirclePx(ctx, ox, 8, 8, r, f < 2 ? '#fef08a' : '#f97316');
      if (f < 3) drawCirclePx(ctx, ox, 8, 8, r * 0.55, '#ffffff');
    }),
    hit: buildStripTexture((ctx, ox, f) => {
      const t = f / (FX_FRAME_COUNT - 1);
      const r = 2 + t * 5;
      drawCirclePx(ctx, ox, 8, 8, r, f < 3 ? '#fb923c' : '#64748b');
      if (f < 2) drawCirclePx(ctx, ox, 8, 8, r * 0.5, '#fef9c3');
    }),
    explosion: buildStripTexture((ctx, ox, f) => {
      const t = f / (FX_FRAME_COUNT - 1);
      const r = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.7) * 7.2;
      drawCirclePx(ctx, ox, 8, 8, r, f < 2 ? '#f97316' : f < 4 ? '#ef4444' : '#334155');
      if (f < 3) drawCirclePx(ctx, ox, 8, 8, r * 0.6, '#fef08a');
      if (f < 2) drawCirclePx(ctx, ox, 8, 8, r * 0.3, '#ffffff');
    }),
    splash: buildStripTexture((ctx, ox, f) => {
      const t = f / (FX_FRAME_COUNT - 1);
      const h = (1 - Math.abs(t - 0.35)) * 10;
      const spread = 1 + t * 4.5;
      drawCirclePx(ctx, ox, 8 - spread * 0.4, 13 - h * 0.6, 2.2, '#e0f2fe');
      drawCirclePx(ctx, ox, 8 + spread * 0.4, 13 - h * 0.5, 2.2, '#bae6fd');
      drawCirclePx(ctx, ox, 8, 13 - h * 0.9, 2.4, '#ffffff');
    }),
    fire: buildStripTexture((ctx, ox, f) => {
      const sway = Math.sin(f * 1.7) * 1.5;
      drawCirclePx(ctx, ox, 8 + sway * 0.4, 11, 4.2, '#dc2626');
      drawCirclePx(ctx, ox, 8 - sway * 0.5, 8.5, 3.2, '#f97316');
      drawCirclePx(ctx, ox, 8 + sway, 6.2, 1.8, '#fde047');
    }),
    smoke: buildStripTexture((ctx, ox, f) => {
      const t = f / (FX_FRAME_COUNT - 1);
      const y = 12 - t * 6.5;
      const sway = Math.sin(f * 1.3) * 1.6;
      drawCirclePx(ctx, ox, 8 + sway, y, 2.5 + t * 2.2, '#94a3b8');
    }),
    smoke_dark: buildStripTexture((ctx, ox, f) => {
      const t = f / (FX_FRAME_COUNT - 1);
      const y = 12 - t * 7.0;
      const sway = Math.cos(f * 1.4) * 1.8;
      drawCirclePx(ctx, ox, 8 + sway, y, 3.0 + t * 2.8, '#1e293b');
      drawCirclePx(ctx, ox, 8 - sway * 0.5, y + 1, 1.8 + t * 1.4, '#334155');
    }),
  };
}
