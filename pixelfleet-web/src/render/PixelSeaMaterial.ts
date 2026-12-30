import * as THREE from 'three';

const SEA_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uWaveAmplitude;
  uniform float uWaveFrequency;
  uniform float uWaveSpeed;
  uniform float uFlowSign;

  varying vec3 vWorldPos;
  varying vec3 vNormalWS;
  varying float vWaveNorm;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float f1 = uWaveFrequency;
    float f2 = uWaveFrequency * 0.82;
    float f3 = uWaveFrequency * 1.15;

    float t = uTime * uFlowSign;
    float p1 = wp.z * f1 - t * uWaveSpeed;
    float p2 = (wp.z * 0.92 + wp.x * 0.39) * f2 - t * (uWaveSpeed * 1.25);
    float p3 = (wp.z * 0.92 - wp.x * 0.39) * f3 - t * (uWaveSpeed * 0.85);

    float waveSum = sin(p1) * 0.5 + sin(p2) * 0.3 + sin(p3) * 0.2;
    float waveNorm = clamp(waveSum * 0.5 + 0.5, 0.0, 1.0);

    // Negative-biased displacement: crests peak at Y = 0 so grids/wakes never clip.
    wp.y += (waveNorm - 1.0) * (uWaveAmplitude * 2.0);

    float dhdx = (cos(p2) * (0.39 * f2) * 0.3 - cos(p3) * (0.39 * f3) * 0.2) * uWaveAmplitude;
    float dhdz = (cos(p1) * f1 * 0.5 + cos(p2) * (0.92 * f2) * 0.3 + cos(p3) * (0.92 * f3) * 0.2) * uWaveAmplitude;

    vWorldPos = wp.xyz;
    vNormalWS = normalize(vec3(-dhdx, 1.0, -dhdz));
    vWaveNorm = waveNorm;

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SEA_FRAGMENT = /* glsl */ `
  uniform sampler2D uBaseMap;
  uniform float uTime;
  uniform float uFlowSign;
  uniform float uWorldTileSize;
  uniform float uPixelsPerTile;
  uniform vec2 uScrollSpeed1;
  uniform vec2 uScrollSpeed2;
  uniform float uWaveSpeed;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uLightColor;
  uniform vec3 uLightDir;
  uniform float uFoamThreshold;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;

  varying vec3 vWorldPos;
  varying vec3 vNormalWS;
  varying float vWaveNorm;

  void main() {
    float tileSize = max(0.01, uWorldTileSize);
    float pxPerTile = max(1.0, uPixelsPerTile);
    vec2 baseUV = vWorldPos.xz / tileSize;

    float t = uTime * uFlowSign;
    float rippleX = sin(vWorldPos.z * 0.7 + t * uWaveSpeed * 1.1) / pxPerTile;
    float rippleZ = cos(vWorldPos.x * 0.65 + t * uWaveSpeed * 0.9) / pxPerTile;
    vec2 ripple = vec2(rippleX, rippleZ);

    vec2 uv1 = baseUV + (uScrollSpeed1 * (t / tileSize)) + ripple;
    vec2 uv2 = (baseUV * 0.73) + (uScrollSpeed2 * (t / tileSize)) - ripple * 0.5;

    uv1 = floor(uv1 * pxPerTile) / pxPerTile;
    uv2 = floor(uv2 * pxPerTile) / pxPerTile;

    vec3 tex1 = texture2D(uBaseMap, uv1).rgb;
    vec3 tex2 = texture2D(uBaseMap, uv2).rgb;
    vec3 blendedTex = mix(tex1, tex2, 0.32);

    vec3 waterTint = mix(uDeepColor, uShallowColor, vWaveNorm);
    vec3 albedo = blendedTex * waterTint;

    float texLuma = dot(blendedTex, vec3(0.299, 0.587, 0.114));
    float crestMetric = clamp(vWaveNorm * 0.65 + texLuma * 0.45, 0.0, 1.0);
    float foamMask = step(uFoamThreshold, crestMetric);
    albedo = mix(albedo, uFoamColor, foamMask * 0.35);

    float slopeShade = mix(0.84, 1.12, clamp(dot(normalize(vNormalWS), normalize(uLightDir)) * 0.5 + 0.5, 0.0, 1.0));
    vec3 finalColor = albedo * uLightColor * slopeShade;

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = smoothstep(uFogNear, uFogFar, dist);
    finalColor = mix(finalColor, uFogColor, fogFactor);

    gl_FragColor = vec4(finalColor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createPixelSeaMaterial(
  seaTexture: THREE.Texture,
  lightDir: THREE.Vector3,
  flowSign = 1.0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SEA_VERTEX,
    fragmentShader: SEA_FRAGMENT,
    uniforms: {
      uBaseMap: { value: seaTexture },
      uTime: { value: 0 },
      uFlowSign: { value: flowSign },
      uWorldTileSize: { value: 14.0 },
      uPixelsPerTile: { value: 128.0 },
      uScrollSpeed1: { value: new THREE.Vector2(0.0, -2.2) },
      uScrollSpeed2: { value: new THREE.Vector2(0.0, -1.35) },
      uWaveAmplitude: { value: 0.11 },
      uWaveFrequency: { value: 0.35 },
      uWaveSpeed: { value: 1.2 },
      uDeepColor: { value: new THREE.Color(0x9eb8d6) },
      uShallowColor: { value: new THREE.Color(0xebfafc) },
      uFoamColor: { value: new THREE.Color(0x6ba8c7) },
      uLightColor: { value: new THREE.Color(0xfff8ee) },
      uLightDir: { value: lightDir.clone().normalize() },
      uFoamThreshold: { value: 0.9 },
      uFogColor: { value: new THREE.Color(0x7aa2c4) },
      uFogNear: { value: 85.0 },
      uFogFar: { value: 300.0 },
    },
  });
}
