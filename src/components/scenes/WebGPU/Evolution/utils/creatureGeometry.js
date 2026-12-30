import * as THREE from 'three/webgpu';

function quadGeometry(count, attributes, corners) {
  const geometry = new THREE.BufferGeometry();
  const index = new Uint32Array(count * 6);
  for (let q = 0; q < count; q += 1) {
    const v = q * 4;
    index.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], q * 6);
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const corner = new Float32Array(count * 8);
  for (let q = 0; q < count; q += 1) corner.set(corners, q * 8);
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(count * 12), 3)
  );
  geometry.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
  attributes.forEach(([name, size]) => {
    const attr = new THREE.BufferAttribute(
      new Float32Array(count * 4 * size),
      size
    );
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attr);
  });
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  return geometry;
}

function muscleLookup(body) {
  const lookup = new Map();
  for (let m = 0; m < body.muscles.length / 2; m += 1) {
    const i = Math.min(body.muscles[m * 2], body.muscles[m * 2 + 1]);
    const j = Math.max(body.muscles[m * 2], body.muscles[m * 2 + 1]);
    lookup.set(i * 65536 + j, m);
  }
  const edgeMuscle = new Int32Array(body.edges.length / 2);
  for (let e = 0; e < edgeMuscle.length; e += 1) {
    edgeMuscle[e] =
      lookup.get(body.edges[e * 2] * 65536 + body.edges[e * 2 + 1]) ?? -1;
  }
  return edgeMuscle;
}

export function createCreatureBuffers(body) {
  const vertexCount = body.pos.length / 3;
  const edgeCount = body.edges.length / 2;
  const edges = quadGeometry(
    edgeCount,
    [
      ['aA', 3],
      ['aB', 3],
      ['aTone', 1],
    ],
    [0, -1, 0, 1, 1, -1, 1, 1]
  );
  const dots = quadGeometry(
    vertexCount,
    [['aC', 3]],
    [-1, -1, -1, 1, 1, -1, 1, 1]
  );
  const hull = new THREE.BufferGeometry();
  const hullPos = new THREE.BufferAttribute(
    new Float32Array(vertexCount * 3),
    3
  );
  hullPos.setUsage(THREE.DynamicDrawUsage);
  hull.setAttribute('position', hullPos);
  hull.setIndex(new THREE.BufferAttribute(Uint32Array.from(body.faces), 1));
  hull.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  return {
    edges,
    dots,
    hull,
    edgeMuscle: muscleLookup(body),
    vertexCount,
    edgeCount,
  };
}

export function writeCreature(
  buffers,
  body,
  pos,
  vertexStart,
  act,
  muscleStart,
  minA
) {
  const { edges, dots, hull, edgeMuscle, vertexCount, edgeCount } = buffers;
  const base = vertexStart * 3;
  const hp = hull.attributes.position.array;
  for (let i = 0; i < vertexCount * 3; i += 1) hp[i] = pos[base + i];
  const c = dots.attributes.aC.array;
  for (let v = 0; v < vertexCount; v += 1) {
    for (let k = 0; k < 4; k += 1) {
      c[(v * 4 + k) * 3] = hp[v * 3];
      c[(v * 4 + k) * 3 + 1] = hp[v * 3 + 1];
      c[(v * 4 + k) * 3 + 2] = hp[v * 3 + 2];
    }
  }
  const A = edges.attributes.aA.array;
  const B = edges.attributes.aB.array;
  const T = edges.attributes.aTone.array;
  const span = 1 - minA;
  for (let e = 0; e < edgeCount; e += 1) {
    const i = body.edges[e * 2] * 3;
    const j = body.edges[e * 2 + 1] * 3;
    const m = edgeMuscle[e];
    const tone = m < 0 ? -1 : (1 - act[muscleStart + m]) / span;
    for (let k = 0; k < 4; k += 1) {
      const o = (e * 4 + k) * 3;
      A[o] = hp[i];
      A[o + 1] = hp[i + 1];
      A[o + 2] = hp[i + 2];
      B[o] = hp[j];
      B[o + 1] = hp[j + 1];
      B[o + 2] = hp[j + 2];
      T[e * 4 + k] = tone;
    }
  }
  edges.attributes.aA.needsUpdate = true;
  edges.attributes.aB.needsUpdate = true;
  edges.attributes.aTone.needsUpdate = true;
  dots.attributes.aC.needsUpdate = true;
  hull.attributes.position.needsUpdate = true;
  hull.computeVertexNormals();
}
