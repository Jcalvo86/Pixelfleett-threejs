import * as THREE from 'three';

/**
 * Applies PixelFleet's mandatory pixel-art texture filtering:
 * NearestFilter (mag & min), no mipmaps, and sRGB color space.
 */
export function applyPixelArtTexture(
  texture: THREE.Texture,
  repeat = false,
  flipY = false,
): THREE.Texture {
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = flipY;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  texture.needsUpdate = true;
  return texture;
}
