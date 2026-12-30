import * as THREE from 'three';
import type { AssetManager } from '@assets/AssetManager';
import { applyToonPixelMaterials, createToonPixelMaterial } from './ToonPixelMaterial';
import { createPixelSeaMaterial } from './PixelSeaMaterial';

export interface PortSceneResult {
  root: THREE.Group;
  seaMesh: THREE.Mesh;
  seaMaterial: THREE.ShaderMaterial;
  dispose: () => void;
}

const CRANE_MODEL_URL = '/assets/models/objects/ob_crane_smallCrane.glb';

/**
 * Builds a low-poly modular harbor scene with calm pixel-art water and zero extra textures.
 * Repeated props use InstancedMesh; individual structures can be swapped 1:1 with Tripo3D .glb assets later.
 */
export async function buildPortScene(
  assets: AssetManager,
  seaTexture: THREE.Texture,
  sunDirection: THREE.Vector3,
): Promise<PortSceneResult> {
  const root = new THREE.Group();
  root.name = 'PortHarbor';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = (color: THREE.ColorRepresentation, shadowColor = 0x5c6a7a) => {
    const mat = createToonPixelMaterial({ color, shadowColor, lightDir: sunDirection });
    materials.push(mat);
    return mat;
  };

  // 1. Calm harbor water (2 triangles, zero vertex waves + very gentle UV drift)
  const seaGeo = trackGeo(new THREE.PlaneGeometry(400, 400, 1, 1));
  seaGeo.rotateX(-Math.PI / 2);
  const seaMaterial = createPixelSeaMaterial(seaTexture, sunDirection, 1.0);
  seaMaterial.uniforms.uWaveAmplitude.value = 0;
  seaMaterial.uniforms.uWaveSpeed.value = 0.25;
  (seaMaterial.uniforms.uScrollSpeed1.value as THREE.Vector2).set(0, -0.18);
  (seaMaterial.uniforms.uScrollSpeed2.value as THREE.Vector2).set(0.06, -0.1);
  const seaMesh = new THREE.Mesh(seaGeo, seaMaterial);
  seaMesh.name = 'CalmHarborSea';
  root.add(seaMesh);

  // Shared toon materials (0 extra textures)
  const concreteMat = trackMat(0xb6b2a6);
  const concreteTrimMat = trackMat(0x8c8a82);
  const woodMat = trackMat(0x7c583a, 0x463120);
  const wallMat = trackMat(0xd6d2c4);
  const roofMat = trackMat(0x3f5b73, 0x263847);
  const darkMetalMat = trackMat(0x363c44, 0x1e2228);
  const lighthouseRedMat = trackMat(0xc4483a, 0x70261e);
  const beaconMat = trackMat(0xffe08a, 0xd4a64a);
  const crateMat = trackMat(0x9e7448, 0x5b4024);

  // 2. Main quay & finger pier
  const quayGeo = trackGeo(new THREE.BoxGeometry(19, 0.75, 4.8));
  const quay = new THREE.Mesh(quayGeo, concreteMat);
  quay.position.set(-2.2, 0.35, -4.6);
  root.add(quay);

  const quayTrimGeo = trackGeo(new THREE.BoxGeometry(19.2, 0.16, 5.0));
  const quayTrim = new THREE.Mesh(quayTrimGeo, concreteTrimMat);
  quayTrim.position.set(-2.2, 0.68, -4.6);
  root.add(quayTrim);

  const fingerGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.65, 6.4));
  const fingerPier = new THREE.Mesh(fingerGeo, concreteMat);
  fingerPier.position.set(-7.2, 0.3, 0.8);
  root.add(fingerPier);

  // 3. Naval warehouse / hangar
  const warehouseBodyGeo = trackGeo(new THREE.BoxGeometry(5.6, 2.0, 2.9));
  const warehouseBody = new THREE.Mesh(warehouseBodyGeo, wallMat);
  warehouseBody.position.set(-4.6, 1.72, -5.0);
  root.add(warehouseBody);

  const warehouseRoofGeo = trackGeo(new THREE.ConeGeometry(3.8, 1.15, 4));
  warehouseRoofGeo.rotateY(Math.PI / 4);
  warehouseRoofGeo.scale(1.18, 1, 0.62);
  const warehouseRoof = new THREE.Mesh(warehouseRoofGeo, roofMat);
  warehouseRoof.position.set(-4.6, 3.28, -5.0);
  root.add(warehouseRoof);

  const doorGeo = trackGeo(new THREE.BoxGeometry(1.7, 1.3, 0.12));
  const door = new THREE.Mesh(doorGeo, darkMetalMat);
  door.position.set(-4.6, 1.38, -3.52);
  root.add(door);

  // 4. Harbor lighthouse on the eastern quay tip
  const lhBaseGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.82, 2.2, 8));
  const lhBase = new THREE.Mesh(lhBaseGeo, wallMat);
  lhBase.position.set(5.6, 1.82, -4.3);
  root.add(lhBase);

  const lhBandGeo = trackGeo(new THREE.CylinderGeometry(0.52, 0.58, 0.85, 8));
  const lhBand = new THREE.Mesh(lhBandGeo, lighthouseRedMat);
  lhBand.position.set(5.6, 3.34, -4.3);
  root.add(lhBand);

  const lhLanternGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.55, 8));
  const lhLantern = new THREE.Mesh(lhLanternGeo, beaconMat);
  lhLantern.position.set(5.6, 4.02, -4.3);
  root.add(lhLantern);

  const lhCapGeo = trackGeo(new THREE.ConeGeometry(0.58, 0.45, 8));
  const lhCap = new THREE.Mesh(lhCapGeo, lighthouseRedMat);
  lhCap.position.set(5.6, 4.52, -4.3);
  root.add(lhCap);

  // 5. Instanced pilings, bollards, and cargo crates
  addInstancedPilings(root, trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 1.25, 6)), woodMat);
  addInstancedBollards(root, trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 6)), darkMetalMat);
  addInstancedCrates(root, trackGeo(new THREE.BoxGeometry(0.55, 0.5, 0.55)), crateMat);

  // 6. Existing dockside crane .glb
  try {
    const crane = await assets.loadModel(CRANE_MODEL_URL);
    applyToonPixelMaterials(crane, sunDirection);
    crane.position.set(1.2, 0.75, -3.1);
    crane.rotation.y = Math.PI * 0.15;
    crane.scale.setScalar(1.35);
    root.add(crane);
  } catch {
    // Non-fatal if crane asset is missing
  }

  const dispose = () => {
    seaMaterial.dispose();
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
  };

  return { root, seaMesh, seaMaterial, dispose };
}

function addInstancedPilings(
  root: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
): void {
  const positions: [number, number, number][] = [
    [-11.2, 0.25, -2.15],
    [-8.6, 0.25, -2.15],
    [-4.8, 0.25, -2.15],
    [-1.8, 0.25, -2.15],
    [1.2, 0.25, -2.15],
    [4.2, 0.25, -2.15],
    [6.8, 0.25, -2.15],
    [-5.55, 0.25, -0.5],
    [-5.55, 0.25, 1.8],
    [-5.55, 0.25, 3.8],
  ];
  const mesh = new THREE.InstancedMesh(geo, mat, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  root.add(mesh);
}

function addInstancedBollards(
  root: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
): void {
  const positions: [number, number, number][] = [
    [-3.2, 0.9, -2.45],
    [-0.4, 0.9, -2.45],
    [2.6, 0.9, -2.45],
    [5.0, 0.9, -2.45],
    [-5.9, 0.78, 0.4],
    [-5.9, 0.78, 3.1],
  ];
  const mesh = new THREE.InstancedMesh(geo, mat, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  root.add(mesh);
}

function addInstancedCrates(
  root: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
): void {
  const transforms: [number, number, number, number][] = [
    [-1.1, 1.0, -4.1, 0.1],
    [-0.5, 1.0, -4.25, -0.25],
    [-0.8, 1.5, -4.18, 0.35],
    [2.8, 1.0, -4.4, 0.05],
    [3.4, 1.0, -4.25, -0.15],
    [-7.4, 0.88, -1.0, 0.2],
  ];
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach(([x, y, z, ry], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  root.add(mesh);
}
