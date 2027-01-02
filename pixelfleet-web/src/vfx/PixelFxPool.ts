import * as THREE from 'three';
import { ObjectPool } from '@core/ObjectPool';
import { createPixelFxAtlases, FX_FRAME_COUNT, type FxKind } from './PixelFxAtlas';
import { PixelParticleSystem } from './PixelParticleSystem';

const FX_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FX_FRAGMENT = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uFrameIndex;
  uniform float uFrameCount;
  varying vec2 vUv;

  void main() {
    float u = (vUv.x + uFrameIndex) / max(1.0, uFrameCount);
    vec4 col = texture2D(uAtlas, vec2(u, vUv.y));
    if (col.a < 0.1) discard;
    gl_FragColor = col;
  }
`;

interface FxItem {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  frame: number;
  frameTimer: number;
  fps: number;
  loop: boolean;
  remainingLoopTime: number;
}

const SHARED_QUAD = new THREE.PlaneGeometry(1, 1);

export class PixelFxPool {
  private readonly atlases: Record<FxKind, THREE.CanvasTexture>;
  private readonly pool: ObjectPool<FxItem>;
  private readonly particles: PixelParticleSystem;

  constructor(scene: THREE.Scene, initialSize = 48) {
    this.atlases = createPixelFxAtlases();
    this.particles = new PixelParticleSystem(scene);
    this.pool = new ObjectPool<FxItem>(
      () => {
        const material = new THREE.ShaderMaterial({
          vertexShader: FX_VERTEX,
          fragmentShader: FX_FRAGMENT,
          uniforms: {
            uAtlas: { value: this.atlases.explosion },
            uFrameIndex: { value: 0 },
            uFrameCount: { value: FX_FRAME_COUNT },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(SHARED_QUAD, material);
        mesh.visible = false;
        mesh.frustumCulled = false;
        scene.add(mesh);
        return {
          mesh,
          material,
          frame: 0,
          frameTimer: 0,
          fps: 12,
          loop: false,
          remainingLoopTime: 0,
        };
      },
      (item) => {
        item.mesh.visible = false;
        item.frame = 0;
        item.frameTimer = 0;
        item.loop = false;
        item.remainingLoopTime = 0;
      },
      initialSize,
    );
  }

  spawn(kind: FxKind, position: THREE.Vector3, size = 1.6, fps = 12, loopDuration = 0): void {
    this.particles.emit(kind, position, kind === 'muzzle' ? size * 0.28 : size * 0.65);

    if (kind === 'smoke' || kind === 'smoke_dark') return;

    const item = this.pool.acquire();
    item.material.uniforms.uAtlas.value = this.atlases[kind];
    item.material.uniforms.uFrameIndex.value = 0;
    item.mesh.position.copy(position);
    const scaleFactor = kind === 'muzzle' ? 0.65 : 0.85;
    item.mesh.scale.set(size * scaleFactor, size * scaleFactor, 1);
    item.mesh.visible = true;
    item.frame = 0;
    item.frameTimer = 0;
    item.fps = fps;
    item.loop = loopDuration > 0;
    item.remainingLoopTime = loopDuration;
  }

  spawnWakeFoam(
    position: THREE.Vector3,
    backX: number,
    backZ: number,
    sideX: number,
    sideZ: number,
    isBow: boolean,
  ): void {
    this.particles.emitWakeFoam(position, backX, backZ, sideX, sideZ, isBow);
  }

  update(dt: number, camera: THREE.Camera, frozen = false): void {
    if (!frozen) this.particles.update(dt);

    const active = this.pool.getActive();
    for (let i = active.length - 1; i >= 0; i--) {
      const item = active[i];
      item.mesh.quaternion.copy(camera.quaternion);
      if (frozen) continue;
      item.frameTimer += dt;
      const frameDuration = 1 / Math.max(1, item.fps);

      if (item.frameTimer >= frameDuration) {
        item.frameTimer -= frameDuration;
        item.frame += 1;
        if (item.frame >= FX_FRAME_COUNT) {
          if (item.loop && item.remainingLoopTime > 0) {
            item.frame = 0;
          } else {
            this.pool.release(item);
            continue;
          }
        }
        item.material.uniforms.uFrameIndex.value = item.frame;
      }

      if (item.loop) {
        item.remainingLoopTime -= dt;
        if (item.remainingLoopTime <= 0) {
          this.pool.release(item);
        }
      }
    }
  }

  clear(): void {
    this.pool.releaseAll();
    this.particles.clear();
  }

  dispose(): void {
    this.pool.releaseAll();
    this.particles.dispose();
    SHARED_QUAD.dispose();
    for (const tex of Object.values(this.atlases)) {
      tex.dispose();
    }
  }
}
