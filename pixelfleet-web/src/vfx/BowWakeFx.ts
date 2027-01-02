import * as THREE from 'three';

const WAKE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WAKE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  varying vec2 vUv;

  void main() {
    vec2 p = floor(vUv * vec2(18.0, 40.0)) / vec2(18.0, 40.0);
    // After PlaneGeometry.rotateX(-PI/2): p.y = 0 is bow (+Z), p.y = 1 is far stern wake (-Z).
    float distFromBow = p.y;
    float center = abs(p.x - 0.5);
    float arm = 0.08 + distFromBow * 0.36;
    float band = 1.0 - smoothstep(0.0, 0.085, abs(center - arm));
    float ripple = step(0.38, sin(p.y * 38.0 - uTime * 5.2) * 0.5 + 0.5);
    float fade = (1.0 - distFromBow) * smoothstep(0.0, 0.14, distFromBow);
    float mask = band * ripple * fade * uAlpha;
    if (mask < 0.08) discard;
    vec3 color = mix(vec3(0.65, 0.88, 0.98), vec3(1.0), step(0.55, mask));
    gl_FragColor = vec4(color, mask * 0.72);
  }
`;

const SHARED_WAKE_GEO = new THREE.PlaneGeometry(3.2, 13.0);
SHARED_WAKE_GEO.rotateX(-Math.PI / 2);

export class BowWakeFx {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;

  constructor() {
    this.material = new THREE.ShaderMaterial({
      vertexShader: WAKE_VERTEX,
      fragmentShader: WAKE_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uAlpha: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(SHARED_WAKE_GEO, this.material);
    this.mesh.position.set(0, 0.015, -1.6);
    this.mesh.frustumCulled = false;
  }

  update(elapsed: number, sunk: boolean): void {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uAlpha.value = sunk ? 0 : 1;
    this.mesh.visible = !sunk;
  }

  dispose(): void {
    this.material.dispose();
  }
}
