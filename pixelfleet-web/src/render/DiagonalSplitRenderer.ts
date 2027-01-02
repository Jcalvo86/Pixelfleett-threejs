import * as THREE from 'three';
import { damp } from '@core/MathUtils';

const SPLIT_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const SPLIT_FRAGMENT = /* glsl */ `
  uniform sampler2D uEnemyTex;
  uniform float uSplitValue;
  uniform float uAngleDegrees;
  uniform float uLineWidth;
  uniform vec3 uLineColor;
  uniform float uAspect;

  varying vec2 vUv;

  void main() {
    float aspectCorrection = 1.0 / max(uAspect, 0.01);
    float slope = tan(radians(uAngleDegrees)) * aspectCorrection;
    float dividerX = uSplitValue + (vUv.y - 0.5) * slope;
    float dist = abs(vUv.x - dividerX);

    if (vUv.x > dividerX + uLineWidth) {
      discard;
    }

    vec4 col = texture2D(uEnemyTex, vUv);
    if (dist < uLineWidth && uLineWidth > 0.00001) {
      float lineAlpha = 1.0 - (dist / uLineWidth);
      col.rgb = mix(col.rgb, uLineColor, lineAlpha);
      col.a = max(col.a, lineAlpha);
    }

    gl_FragColor = vec4(col.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class DiagonalSplitRenderer {
  private readonly enemyTarget: THREE.WebGLRenderTarget;
  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quadMaterial: THREE.ShaderMaterial;
  private readonly quadMesh: THREE.Mesh;

  private currentSplit = 0;
  private targetSplit = 0;

  constructor(width = 1280, height = 720) {
    this.enemyTarget = new THREE.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });

    this.quadMaterial = new THREE.ShaderMaterial({
      vertexShader: SPLIT_VERTEX,
      fragmentShader: SPLIT_FRAGMENT,
      uniforms: {
        uEnemyTex: { value: this.enemyTarget.texture },
        uSplitValue: { value: 0 },
        uAngleDegrees: { value: 10 },
        uLineWidth: { value: 0.0035 },
        uLineColor: { value: new THREE.Color(0x59d9ff) },
        uAspect: { value: width / Math.max(1, height) },
      },
      depthTest: false,
      depthWrite: false,
      transparent: true,
    });

    this.quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.quadMaterial);
    this.quadScene.add(this.quadMesh);
  }

  get splitValue(): number {
    return this.currentSplit;
  }

  setTargetSplit(value: number): void {
    this.targetSplit = value;
  }

  setSize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.enemyTarget.setSize(w, h);
    this.quadMaterial.uniforms.uAspect.value = w / h;
  }

  update(dt: number): void {
    this.currentSplit = damp(this.currentSplit, this.targetSplit, 5, dt);
    if (Math.abs(this.currentSplit - this.targetSplit) < 0.0008) {
      this.currentSplit = this.targetSplit;
    }
    this.quadMaterial.uniforms.uSplitValue.value = this.currentSplit;
  }

  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    playerCamera: THREE.Camera,
    enemyCamera: THREE.Camera,
  ): void {
    if (this.currentSplit <= 0.001) {
      renderer.setRenderTarget(null);
      renderer.render(scene, playerCamera);
      return;
    }

    renderer.setRenderTarget(this.enemyTarget);
    renderer.render(scene, enemyCamera);

    renderer.setRenderTarget(null);
    renderer.render(scene, playerCamera);

    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.quadScene, this.quadCamera);
    renderer.autoClear = prevAutoClear;
  }

  dispose(): void {
    this.enemyTarget.dispose();
    this.quadMesh.geometry.dispose();
    this.quadMaterial.dispose();
  }
}
