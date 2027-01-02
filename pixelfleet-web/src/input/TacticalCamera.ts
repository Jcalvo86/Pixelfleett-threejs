import * as THREE from 'three';
import { clamp, damp, degToRad } from '@core/MathUtils';

const scratchLook = new THREE.Vector3();

export type SupportedCamera = THREE.PerspectiveCamera | THREE.OrthographicCamera;

export class TacticalCamera {
  readonly camera: SupportedCamera;

  targetX = 0;
  targetZ = 0;
  azimuthDeg = 110;
  elevationDeg = 24;
  distance = 28;
  orthoSize = 8.5;
  /** Shifts target horizontally in screen-width fraction (e.g. 1/6 centers it in the right 2/3). */
  screenCenterOffsetX = 0;

  private curX = 0;
  private curZ = 0;
  private curAzimuth = 110;
  private curElevation = 24;
  private curDistance = 28;
  private curOrthoSize = 8.5;
  private aspect = 16 / 9;

  readonly minDistance = 5;
  readonly maxDistance = 75;
  readonly minOrthoSize = 5;
  readonly maxOrthoSize = 24;
  readonly minElevation = 10;
  readonly maxElevation = 80;

  constructor(camera: SupportedCamera) {
    this.camera = camera;
    this.snapToTarget();
  }

  setAspect(aspect: number): void {
    this.aspect = Math.max(0.1, aspect);
    if (this.camera instanceof THREE.PerspectiveCamera) {
      this.camera.aspect = this.aspect;
      this.camera.updateProjectionMatrix();
    } else {
      this.updateOrthoFrustum();
    }
  }

  focusOn(x: number, z: number, zoomValue?: number): void {
    this.targetX = x;
    this.targetZ = z;
    if (zoomValue !== undefined) {
      if (this.camera instanceof THREE.OrthographicCamera) {
        this.orthoSize = clamp(zoomValue, this.minOrthoSize, this.maxOrthoSize);
      } else {
        this.distance = clamp(zoomValue, this.minDistance, this.maxDistance);
      }
    }
  }

  orbitBy(dx: number, dy: number): void {
    this.azimuthDeg -= dx * 0.25;
    this.elevationDeg = clamp(this.elevationDeg + dy * 0.2, this.minElevation, this.maxElevation);
  }

  zoomBy(delta: number): void {
    if (this.camera instanceof THREE.OrthographicCamera) {
      this.orthoSize = clamp(this.orthoSize + delta * 0.45, this.minOrthoSize, this.maxOrthoSize);
    } else {
      this.distance = clamp(this.distance + delta, this.minDistance, this.maxDistance);
    }
  }

  panByScreenDelta(dx: number, dy: number): void {
    const scale =
      this.camera instanceof THREE.OrthographicCamera
        ? this.curOrthoSize * 0.0026
        : this.curDistance * 0.0022;
    const az = degToRad(this.curAzimuth);
    const cosAz = Math.cos(az);
    const sinAz = Math.sin(az);

    const rightX = cosAz;
    const rightZ = -sinAz;
    const forwardX = -sinAz;
    const forwardZ = -cosAz;

    this.targetX -= (dx * rightX - dy * forwardX) * scale;
    this.targetZ -= (dx * rightZ - dy * forwardZ) * scale;
  }

  snapToTarget(): void {
    this.curX = this.targetX;
    this.curZ = this.targetZ;
    this.curAzimuth = this.azimuthDeg;
    this.curElevation = this.elevationDeg;
    this.curDistance = this.distance;
    this.curOrthoSize = this.orthoSize;
    this.applyTransform();
  }

  update(dt: number): void {
    const lambda = 10;
    this.curX = damp(this.curX, this.targetX, lambda, dt);
    this.curZ = damp(this.curZ, this.targetZ, lambda, dt);
    this.curAzimuth = damp(this.curAzimuth, this.azimuthDeg, lambda, dt);
    this.curElevation = damp(this.curElevation, this.elevationDeg, lambda, dt);
    this.curDistance = damp(this.curDistance, this.distance, lambda, dt);
    this.curOrthoSize = damp(this.curOrthoSize, this.orthoSize, lambda, dt);
    this.applyTransform();
  }

  private updateOrthoFrustum(): void {
    if (!(this.camera instanceof THREE.OrthographicCamera)) return;
    const halfH = this.curOrthoSize;
    const halfW = halfH * this.aspect;
    const shiftX = -halfW * 2 * this.screenCenterOffsetX;
    this.camera.left = -halfW + shiftX;
    this.camera.right = halfW + shiftX;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  private applyTransform(): void {
    const az = degToRad(this.curAzimuth);
    const el = degToRad(this.curElevation);
    const horiz = this.curDistance * Math.cos(el);

    scratchLook.set(this.curX, 0.4, this.curZ);
    this.camera.position.set(
      scratchLook.x + Math.sin(az) * horiz,
      scratchLook.y + Math.sin(el) * this.curDistance,
      scratchLook.z + Math.cos(az) * horiz,
    );
    this.camera.lookAt(scratchLook);
    this.updateOrthoFrustum();
  }
}
