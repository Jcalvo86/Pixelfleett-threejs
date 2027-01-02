import * as THREE from 'three';
import { createPixelSeaMaterial } from './PixelSeaMaterial';

export interface SceneBundle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sunDirection: THREE.Vector3;
  createSeaMesh: (
    seaTexture: THREE.Texture,
    flowSign?: number,
    size?: number,
  ) => {
    mesh: THREE.Mesh;
    material: THREE.ShaderMaterial;
  };
  createOrthoCamera: (orthoSize?: number, aspect?: number) => THREE.OrthographicCamera;
}

export function createBaseScene(): SceneBundle {
  const skyColor = 0x7aa2c4;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, 85, 300);

  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 450);
  const sunDirection = new THREE.Vector3(0.55, 0.75, 0.35).normalize();

  const createSeaMesh = (seaTexture: THREE.Texture, flowSign = 1.0, size = 400) => {
    const geometry = new THREE.PlaneGeometry(size, size, 128, 128);
    geometry.rotateX(-Math.PI / 2);
    const material = createPixelSeaMaterial(seaTexture, sunDirection, flowSign);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = flowSign >= 0 ? 'PlayerSea' : 'EnemySea';
    return { mesh, material };
  };

  const createOrthoCamera = (orthoSize = 8.5, aspect = 16 / 9) => {
    const halfW = orthoSize * aspect;
    const cam = new THREE.OrthographicCamera(-halfW, halfW, orthoSize, -orthoSize, -80, 350);
    return cam;
  };

  return { scene, camera, sunDirection, createSeaMesh, createOrthoCamera };
}
