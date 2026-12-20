/**
 * Safe static geometry batching helpers for Three.js.
 *  1) `mergeStaticHierarchyByMaterial`: merges meshes strictly by shared Material reference.
 *  2) `mergeStaticWorldByPBR`: collapses all non-textured, non-emissive opaque MeshStandardMaterials
 *     into just 2 vertex-colored Lit PBR buckets (metallic brass + satin marble/enamel) while keeping
 *     emissive light-source materials intact — slashing dozens of static prop/track draw calls to ~6!
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface Bucket {
  material: THREE.Material;
  geometries: THREE.BufferGeometry[];
  castShadow: boolean;
  receiveShadow: boolean;
}

function normalizeGeometryForMerge(
  src: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  vertexColor?: THREE.Color
): THREE.BufferGeometry {
  const geo = src.index ? src.toNonIndexed() : src.clone();
  geo.applyMatrix4(matrix);

  // Ensure uniform attributes (position, normal, uv) so mergeGeometries never rejects a pair
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
  const posAttr = geo.getAttribute('position');
  if (!geo.getAttribute('uv') && posAttr) {
    const uvs = new Float32Array(posAttr.count * 2);
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  // Strip extra mismatched attributes (e.g. tangent/old color) before optional color bake
  for (const name of Object.keys(geo.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      geo.deleteAttribute(name);
    }
  }

  if (vertexColor && posAttr) {
    const colors = new Float32Array(posAttr.count * 3);
    const r = vertexColor.r;
    const g = vertexColor.g;
    const b = vertexColor.b;
    for (let i = 0; i < posAttr.count; i++) {
      const o = i * 3;
      colors[o] = r;
      colors[o + 1] = g;
      colors[o + 2] = b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  geo.clearGroups();
  return geo;
}

/**
 * Merges all static `THREE.Mesh` children inside `sourceRoot` by exact material reference.
 */
export function mergeStaticHierarchyByMaterial(
  sourceRoot: THREE.Object3D
): THREE.Group {
  sourceRoot.updateMatrixWorld(true);
  const invRoot = sourceRoot.matrixWorld.clone().invert();
  const buckets = new Map<THREE.Material, Bucket>();

  sourceRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
    if (!obj.visible || !obj.geometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (!mat) return;

    const relMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);
    const normalized = normalizeGeometryForMerge(obj.geometry, relMatrix);

    let bucket = buckets.get(mat);
    if (!bucket) {
      bucket = {
        material: mat,
        geometries: [],
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
      };
      buckets.set(mat, bucket);
    }
    bucket.geometries.push(normalized);
    if (obj.castShadow) bucket.castShadow = true;
    if (obj.receiveShadow) bucket.receiveShadow = true;
  });

  const outGroup = new THREE.Group();
  for (const bucket of buckets.values()) {
    if (bucket.geometries.length === 0) continue;
    const merged = mergeGeometries(bucket.geometries, false);
    for (const g of bucket.geometries) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    outGroup.add(mesh);
  }
  return outGroup;
}

/**
 * Collapses static opaque untextured MeshStandardMaterials into 2 vertex-colored Lit PBR buckets
 * (dielectric marble/enamel/deck + metallic antique-brass) while preserving emissive/textured
 * materials as separate buckets.
 */
export function mergeStaticWorldByPBR(sourceRoot: THREE.Object3D): THREE.Group {
  sourceRoot.updateMatrixWorld(true);
  const invRoot = sourceRoot.matrixWorld.clone().invert();

  const dielectricMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.27,
    metalness: 0.14,
  });
  const metallicMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.21,
    metalness: 0.84,
  });

  const buckets = new Map<THREE.Material, Bucket>();

  sourceRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
    if (!obj.visible || !obj.geometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (!mat) return;

    const relMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);

    let targetMat: THREE.Material = mat;
    let bakeColor: THREE.Color | undefined;

    if (
      mat instanceof THREE.MeshStandardMaterial &&
      !mat.map &&
      !mat.emissiveMap &&
      !mat.transparent &&
      mat.emissive.getHex() === 0x000000
    ) {
      targetMat = mat.metalness >= 0.55 ? metallicMat : dielectricMat;
      bakeColor = mat.color;
    }

    const normalized = normalizeGeometryForMerge(obj.geometry, relMatrix, bakeColor);

    let bucket = buckets.get(targetMat);
    if (!bucket) {
      bucket = {
        material: targetMat,
        geometries: [],
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
      };
      buckets.set(targetMat, bucket);
    }
    bucket.geometries.push(normalized);
    if (obj.castShadow) bucket.castShadow = true;
    if (obj.receiveShadow) bucket.receiveShadow = true;
  });

  const outGroup = new THREE.Group();
  for (const bucket of buckets.values()) {
    if (bucket.geometries.length === 0) continue;
    const merged = mergeGeometries(bucket.geometries, false);
    for (const g of bucket.geometries) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    outGroup.add(mesh);
  }
  return outGroup;
}
