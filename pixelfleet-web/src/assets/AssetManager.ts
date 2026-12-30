import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { applyPixelArtTexture } from './TextureConfig';

function enforcePixelArtOnObject(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const mat of materials) {
      if (mat && 'map' in mat && mat.map instanceof THREE.Texture) {
        applyPixelArtTexture(mat.map, false);
      }
    }
  });
}

export class AssetManager {
  private readonly gltfLoader = new GLTFLoader();
  private readonly textureLoader = new THREE.TextureLoader();

  private readonly modelCache = new Map<string, THREE.Group>();
  private readonly textureCache = new Map<string, THREE.Texture>();

  async loadModel(url: string): Promise<THREE.Group> {
    const cached = this.modelCache.get(url);
    if (cached) {
      return cached.clone(true);
    }

    const gltf = await this.gltfLoader.loadAsync(url);
    enforcePixelArtOnObject(gltf.scene);
    this.modelCache.set(url, gltf.scene);
    return gltf.scene.clone(true);
  }

  async loadTexture(url: string, repeat = false, flipY = false): Promise<THREE.Texture> {
    const cacheKey = `${url}|${repeat ? 'r' : 'c'}|${flipY ? 'y' : 'n'}`;
    const cached = this.textureCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const texture = await this.textureLoader.loadAsync(url);
    applyPixelArtTexture(texture, repeat, flipY);
    this.textureCache.set(cacheKey, texture);
    return texture;
  }

  dispose(): void {
    for (const texture of this.textureCache.values()) {
      texture.dispose();
    }
    this.textureCache.clear();
    this.modelCache.clear();
  }
}
