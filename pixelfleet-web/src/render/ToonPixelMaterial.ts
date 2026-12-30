import * as THREE from 'three';

const TOON_VERTEX = /* glsl */ `
  varying vec3 vNormalWS;
  varying vec2 vUv;

  void main() {
    vNormalWS = normalize(mat3(modelMatrix) * normal);
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TOON_FRAGMENT = /* glsl */ `
  uniform sampler2D uBaseMap;
  uniform float uHasMap;
  uniform vec3 uBaseColor;
  uniform vec3 uShadowColor;
  uniform vec3 uLightColor;
  uniform vec3 uLightDir;
  uniform float uToonSteps;
  uniform float uShadowThreshold;
  uniform float uShadowSmoothness;

  varying vec3 vNormalWS;
  varying vec2 vUv;

  void main() {
    vec4 texSample = uHasMap > 0.5 ? texture2D(uBaseMap, vUv) : vec4(1.0);
    vec3 albedo = texSample.rgb * uBaseColor;

    float nDotL = dot(normalize(vNormalWS), normalize(uLightDir));
    float lightIntensity = nDotL * 0.5 + 0.5;

    float stepSize = 1.0 / max(1.0, uToonSteps);
    float steppedLight = floor(lightIntensity / stepSize) * stepSize;
    float toonLight = smoothstep(
      uShadowThreshold - uShadowSmoothness,
      uShadowThreshold + uShadowSmoothness,
      steppedLight
    );

    vec3 lightInfluence = mix(uShadowColor, vec3(1.0), toonLight);
    vec3 finalColor = albedo * (uLightColor * lightInfluence);

    gl_FragColor = vec4(finalColor, texSample.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface ToonPixelOptions {
  map?: THREE.Texture | null;
  color?: THREE.ColorRepresentation;
  shadowColor?: THREE.ColorRepresentation;
  lightColor?: THREE.ColorRepresentation;
  lightDir?: THREE.Vector3;
  toonSteps?: number;
  shadowThreshold?: number;
  shadowSmoothness?: number;
}

export function createToonPixelMaterial(options: ToonPixelOptions = {}): THREE.ShaderMaterial {
  const hasMap = options.map instanceof THREE.Texture;
  const lightDir = options.lightDir ? options.lightDir.clone().normalize() : new THREE.Vector3(0.55, 0.75, 0.35).normalize();

  return new THREE.ShaderMaterial({
    vertexShader: TOON_VERTEX,
    fragmentShader: TOON_FRAGMENT,
    uniforms: {
      uBaseMap: { value: hasMap ? options.map : null },
      uHasMap: { value: hasMap ? 1.0 : 0.0 },
      uBaseColor: { value: new THREE.Color(options.color ?? 0xffffff) },
      uShadowColor: { value: new THREE.Color(options.shadowColor ?? 0x6b7788) },
      uLightColor: { value: new THREE.Color(options.lightColor ?? 0xfff8ee) },
      uLightDir: { value: lightDir },
      uToonSteps: { value: options.toonSteps ?? 2.0 },
      uShadowThreshold: { value: options.shadowThreshold ?? 0.3 },
      uShadowSmoothness: { value: options.shadowSmoothness ?? 0.02 },
    },
  });
}

function toToonMaterial(source: THREE.Material, lightDir: THREE.Vector3): THREE.ShaderMaterial {
  const map = 'map' in source && source.map instanceof THREE.Texture ? source.map : null;
  const color = map
    ? 0xffffff
    : 'color' in source && source.color instanceof THREE.Color
      ? source.color
      : 0xffffff;
  return createToonPixelMaterial({ map, color, lightDir });
}

export function applyToonPixelMaterials(root: THREE.Object3D, lightDir: THREE.Vector3): void {
  const converted = new Map<THREE.Material, THREE.ShaderMaterial>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.frustumCulled = false;
    if (Array.isArray(node.material)) {
      node.material = node.material.map((m) => {
        let next = converted.get(m);
        if (!next) {
          next = toToonMaterial(m, lightDir);
          converted.set(m, next);
        }
        return next;
      });
    } else if (node.material) {
      let next = converted.get(node.material);
      if (!next) {
        next = toToonMaterial(node.material, lightDir);
        converted.set(node.material, next);
      }
      node.material = next;
    }
  });
}
