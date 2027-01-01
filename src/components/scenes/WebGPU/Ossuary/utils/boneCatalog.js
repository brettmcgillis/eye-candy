/* eslint-disable no-continue */
// Extracts 12 real, museum-grade anatomical human bone geometries directly
// from `male_skeleton.glb` and `femur.glb` by splitting each anatomical mesh
// into connected bone components — zero fake bent tubes, zero lumpy spheres,
// and zero fleshy arms.
import { useEffect, useMemo } from 'react';

import { useGLTF } from '@react-three/drei';

import {
  mergeGeometries,
  mergeVertices,
} from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';

import { modelFile } from '@utils/appUtils';

const SKELETON_URL = modelFile('/male_skeleton.glb');
const FEMUR_URL = modelFile('femur.glb');

useGLTF.preload(SKELETON_URL);
useGLTF.preload(FEMUR_URL);

// Strips skinning/extra attributes into a clean non-indexed position+normal geo.
function toStaticClean(src) {
  const g = src.index ? src.toNonIndexed() : src.clone();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position.clone());
  g.computeVertexNormals();
  out.setAttribute('normal', g.attributes.normal.clone());
  g.dispose();
  return out;
}

// Splits a BufferGeometry into connected triangle components (welding vertices
// within 0.2mm so seam splits stay joined), sorted largest-first by tri count.
export function splitBoneComponents(src) {
  const posAttr = src.attributes.position;
  const idxAttr = src.index;
  const vCount = posAttr.count;

  const parent = new Int32Array(vCount);
  for (let i = 0; i < vCount; i += 1) parent[i] = i;

  const find = (start) => {
    let x = start;
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  // Spatial weld map to unite UV/normal-split vertices on the same bone.
  const weldMap = new Map();
  for (let i = 0; i < vCount; i += 1) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const key = `${Math.round(vx * 500)},${Math.round(vy * 500)},${Math.round(vz * 500)}`;
    const prev = weldMap.get(key);
    if (prev !== undefined) union(i, prev);
    else weldMap.set(key, i);
  }

  const triCount = idxAttr ? idxAttr.count / 3 : vCount / 3;
  const getIdx = (k) => (idxAttr ? idxAttr.getX(k) : k);
  for (let t = 0; t < triCount; t += 1) {
    const a = getIdx(t * 3);
    const b = getIdx(t * 3 + 1);
    const c = getIdx(t * 3 + 2);
    union(a, b);
    union(b, c);
  }

  const groups = new Map();
  for (let t = 0; t < triCount; t += 1) {
    const a = getIdx(t * 3);
    const b = getIdx(t * 3 + 1);
    const c = getIdx(t * 3 + 2);
    const root = find(a);
    let grp = groups.get(root);
    if (!grp) {
      grp = {
        tris: [],
        min: [Infinity, Infinity, Infinity],
        max: [-Infinity, -Infinity, -Infinity],
      };
      groups.set(root, grp);
    }
    grp.tris.push(a, b, c);
    const verts = [a, b, c];
    for (let k = 0; k < 3; k += 1) {
      const vi = verts[k];
      const coords = [posAttr.getX(vi), posAttr.getY(vi), posAttr.getZ(vi)];
      for (let ax = 0; ax < 3; ax += 1) {
        const val = coords[ax];
        if (val < grp.min[ax]) grp.min[ax] = val;
        if (val > grp.max[ax]) grp.max[ax] = val;
      }
    }
  }

  return [...groups.values()]
    .map((grp) => {
      const outPos = new Float32Array(grp.tris.length * 3);
      for (let i = 0; i < grp.tris.length; i += 1) {
        const vi = grp.tris[i];
        outPos[i * 3] = posAttr.getX(vi);
        outPos[i * 3 + 1] = posAttr.getY(vi);
        outPos[i * 3 + 2] = posAttr.getZ(vi);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
      geo.computeVertexNormals();
      return {
        geo,
        triCount: grp.tris.length / 3,
        center: [
          (grp.min[0] + grp.max[0]) * 0.5,
          (grp.min[1] + grp.max[1]) * 0.5,
          (grp.min[2] + grp.max[2]) * 0.5,
        ],
        size: [
          grp.max[0] - grp.min[0],
          grp.max[1] - grp.min[1],
          grp.max[2] - grp.min[2],
        ],
      };
    })
    .sort((a, b) => b.triCount - a.triCount);
}

// Welds coincident vertices for silky smooth anatomical normals, normalizes
// longest axis to 1.0, optionally auto-aligns longest axis onto X (for
// horizontal long-bone cribbing), and centers or bottom-anchors pivot.
function normalizeGeo(
  raw,
  {
    alignLongestX = false,
    anchorBottom = false,
    rotX = 0,
    rotY = 0,
    rotZ = 0,
  } = {}
) {
  let g = raw.clone();
  if (rotX || rotY || rotZ) {
    g.applyMatrix4(
      new THREE.Matrix4().makeRotationFromEuler(
        new THREE.Euler(rotX, rotY, rotZ)
      )
    );
  }
  g.computeBoundingBox();
  const size = new THREE.Vector3();
  g.boundingBox.getSize(size);

  if (alignLongestX) {
    if (size.y >= size.x && size.y >= size.z) {
      g.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5));
    } else if (size.z >= size.x && size.z >= size.y) {
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI * 0.5));
    }
    g.computeBoundingBox();
    g.boundingBox.getSize(size);
  }

  const box = g.boundingBox;
  const center = new THREE.Vector3();
  box.getCenter(center);
  const inv = 1 / Math.max(size.x, size.y, size.z, 1e-4);
  g.translate(-center.x, anchorBottom ? -box.min.y : -center.y, -center.z);
  g.scale(inv, inv, inv);

  // Strip old normals, weld vertices within 1e-4, and recompute smooth normals
  // so skulls, vertebrae, and femurs never look flat-shaded / faceted.
  const posOnly = new THREE.BufferGeometry();
  posOnly.setAttribute('position', g.attributes.position.clone());
  g.dispose();
  g = mergeVertices(posOnly, 1e-4);
  posOnly.dispose();
  g.computeVertexNormals();
  return g;
}

function mergeNormalized(list, opts) {
  const cleaned = list.map((g) => toStaticClean(g));
  const merged = mergeGeometries(cleaned, false);
  cleaned.forEach((g) => g.dispose());
  const norm = normalizeGeo(merged, opts);
  merged.dispose();
  return norm;
}

// Builds the full 12-bone anatomical catalog from loaded GLTF nodes.
// Exported so both the R3F hook and headless verification scripts use identical meshes.
export function buildRealBoneCatalog(skelNodes, femurNodes) {
  // Helper to grab the skeleton geometry by material name (works across loader exports).
  const byMat = {};
  Object.values(skelNodes).forEach((node) => {
    const matName = node?.material?.name;
    if (matName && node.geometry) byMat[matName] = node.geometry;
  });

  const ribs = splitBoneComponents(byMat.Ribs);
  const spine = splitBoneComponents(byMat.Spine);
  const hipsLegs = splitBoneComponents(byMat.HipsLegs);
  const armsHands = splitBoneComponents(byMat.ArmsHands);
  const upperTeeth = splitBoneComponents(byMat.UpperTeeth);

  // 1. High-res femur guaranteed horizontal along X for tight log-cabin cribbing.
  const femur = normalizeGeo(toStaticClean(femurNodes.Femur.geometry), {
    alignLongestX: true,
  });

  // 2. Real anatomical tibia guaranteed horizontal along X.
  const tibiaComp = hipsLegs[4] ?? hipsLegs[2] ?? hipsLegs[0];
  const tibia = normalizeGeo(tibiaComp.geo, { alignLongestX: true });

  // 3. Real anatomical humerus guaranteed horizontal along X.
  const humerusComp = armsHands[2] ?? armsHands[0];
  const humerus = normalizeGeo(humerusComp.geo, { alignLongestX: true });

  // 4 & 5. Real left & right mid-thoracic curved human ribs.
  const ribLComp = ribs.find((c) => c.center[0] < -40) ?? ribs[0];
  const ribRComp = ribs.find((c) => c.center[0] > 40) ?? ribs[1] ?? ribs[0];
  const ribL = normalizeGeo(ribLComp.geo);
  const ribR = normalizeGeo(ribRComp.geo);

  // 6. Real lumbar vertebra with spinous process & transverse wings.
  const lumbar =
    spine.find((c) => c.center[1] > 1060 && c.center[1] < 1200) ?? spine[0];
  const vertebra = normalizeGeo(lumbar.geo);

  // 7. Real human pelvis ilium wing.
  const pelvisComp = hipsLegs[0];
  const pelvis = normalizeGeo(pelvisComp.geo);

  // 8. Real human sacrum.
  const sacrum = normalizeGeo(toStaticClean(byMat.Sacrum));

  // 9. Real anatomical full skull (cranium + upper teeth).
  const skull = mergeNormalized([byMat.Cranium, byMat.UpperTeeth], {
    anchorBottom: true,
  });

  // 10. Real anatomical dislocated mandible + lower teeth.
  const jaw = mergeNormalized([byMat.Mandible, byMat.LowerTeeth], {
    anchorBottom: true,
  });

  // 11. Real articulated skeletal hand (all carpal/metacarpal/phalanx bones
  //     with center X > 495 merged into one cohesive bony skeleton hand!).
  const handParts = armsHands
    .filter((c) => c.center[0] > 495)
    .map((c) => c.geo);
  const skeletalHand =
    handParts.length > 0
      ? mergeNormalized(handParts, { anchorBottom: true, rotZ: -0.65 })
      : normalizeGeo(armsHands[4].geo, { anchorBottom: true });

  // 12. Real anatomical single molar + real curved multi-tooth dental arcade!
  const molarComp = upperTeeth[1] ?? upperTeeth[0];
  const molar = normalizeGeo(molarComp.geo, {
    anchorBottom: true,
    rotX: Math.PI,
  });
  const toothRow = normalizeGeo(toStaticClean(byMat.LowerTeeth), {
    anchorBottom: true,
  });

  // Dispose temporary split geometries.
  [...ribs, ...spine, ...hipsLegs, ...armsHands, ...upperTeeth].forEach((c) =>
    c.geo.dispose()
  );

  return {
    femur,
    tibia,
    humerus,
    ribL,
    ribR,
    vertebra,
    pelvis,
    sacrum,
    skull,
    jaw,
    skeletalHand,
    molar,
    toothRow,
  };
}

export default function useBoneCatalog() {
  const skelGltf = useGLTF(SKELETON_URL);
  const femurGltf = useGLTF(FEMUR_URL);

  const catalog = useMemo(
    () => buildRealBoneCatalog(skelGltf.nodes, femurGltf.nodes),
    [femurGltf.nodes, skelGltf.nodes]
  );

  useEffect(
    () => () => {
      Object.values(catalog).forEach((geo) => geo.dispose());
    },
    [catalog]
  );

  return catalog;
}
