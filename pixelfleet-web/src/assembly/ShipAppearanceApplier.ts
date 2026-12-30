import * as THREE from 'three';
import type { AssetManager } from '@assets/AssetManager';
import type { ShipAppearanceConfig } from '@data/types';

function setMaterialTexture(material: THREE.Material, texture: THREE.Texture): void {
  if (material instanceof THREE.ShaderMaterial && material.uniforms.uBaseMap) {
    material.uniforms.uBaseMap.value = texture;
    if (material.uniforms.uHasMap) {
      material.uniforms.uHasMap.value = 1.0;
    }
    if (material.uniforms.uBaseColor?.value instanceof THREE.Color) {
      material.uniforms.uBaseColor.value.setHex(0xffffff);
    }
    material.needsUpdate = true;
  } else if ('map' in material) {
    (material as THREE.MeshStandardMaterial).map = texture;
    material.needsUpdate = true;
  }
}

export async function applyShipAppearance(
  assets: AssetManager,
  hullRoot: THREE.Object3D,
  superstructures: THREE.Object3D[],
  weapons: THREE.Object3D[],
  appearance?: ShipAppearanceConfig,
): Promise<void> {
  if (!appearance) return;

  const [hullTex, deckTex, ssTex, weaponTex] = await Promise.all([
    appearance.hullTexture ? assets.loadTexture(appearance.hullTexture, false, false) : Promise.resolve(null),
    appearance.deckTexture ? assets.loadTexture(appearance.deckTexture, false, false) : Promise.resolve(null),
    appearance.superstructureTexture
      ? assets.loadTexture(appearance.superstructureTexture, false, false)
      : Promise.resolve(null),
    appearance.weaponTexture ? assets.loadTexture(appearance.weaponTexture, false, false) : Promise.resolve(null),
  ]);

  const hullSlot = appearance.hullMaterialSlotIndex ?? 0;
  const deckSlot = appearance.deckMaterialSlotIndex ?? 1;

  const hullMeshes: THREE.Mesh[] = [];
  hullRoot.traverse((node) => {
    if (node instanceof THREE.Mesh) hullMeshes.push(node);
  });

  if (hullMeshes.length > 1) {
    // GLTFLoader splits multi-primitive glTF meshes into sibling Mesh objects.
    const hMesh = hullMeshes[hullSlot];
    const dMesh = hullMeshes[deckSlot];
    if (hullTex && hMesh && !Array.isArray(hMesh.material)) setMaterialTexture(hMesh.material, hullTex);
    if (deckTex && dMesh && !Array.isArray(dMesh.material)) setMaterialTexture(dMesh.material, deckTex);
  } else {
    for (const node of hullMeshes) {
      if (Array.isArray(node.material)) {
        if (hullTex && node.material[hullSlot]) setMaterialTexture(node.material[hullSlot], hullTex);
        if (deckTex && node.material[deckSlot]) setMaterialTexture(node.material[deckSlot], deckTex);
      } else if (hullTex) {
        setMaterialTexture(node.material, hullTex);
      }
    }
  }

  if (ssTex) {
    for (const ss of superstructures) {
      ss.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (const m of mats) setMaterialTexture(m, ssTex);
      });
    }
  }

  if (weaponTex) {
    for (const wp of weapons) {
      wp.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (const m of mats) setMaterialTexture(m, weaponTex);
      });
    }
  }
}
