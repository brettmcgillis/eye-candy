import { attribute, mx_noise_vec3 as noise, normalView, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';

export function claySkinMaterial() {
  const m = new THREE.MeshPhysicalNodeMaterial({
    roughness: 0.68,
    sheen: 0.4,
    sheenColor: 0xffe4d0,
    side: THREE.DoubleSide,
  });
  const rest = attribute('rest', 'vec3');
  const dents = noise(rest.mul(6)).mul(0.24);
  const ridges = noise(rest.mul(vec3(80, 22, 80))).mul(0.08);
  m.normalNode = normalView.add(dents).add(ridges).normalize();
  return m;
}

// Precompute the subdivision stencil once. Only positions change as the tets move.
export default function createClaySkin(body) {
  const count = body.pos.length / 3;
  const edges = new Map();
  const neighbors = Array.from({ length: count }, () => new Set());
  const triangles = [];
  const edge = (a, b, opposite) => {
    neighbors[a].add(b);
    neighbors[b].add(a);
    const key = Math.min(a, b) * count + Math.max(a, b);
    if (!edges.has(key))
      edges.set(key, {
        index: count + edges.size,
        a,
        b,
        c: opposite,
        d: opposite,
      });
    const e = edges.get(key);
    e.d = opposite;
    return e.index;
  };
  for (let i = 0; i < body.faces.length; i += 3) {
    const a = body.faces[i];
    const b = body.faces[i + 1];
    const c = body.faces[i + 2];
    const u = edge(a, b, c);
    const v = edge(b, c, a);
    const w = edge(c, a, b);
    triangles.push(a, u, w, b, v, u, c, w, v, u, v, w);
  }
  const links = neighbors.map((set) => Array.from(set));
  const midpoints = Array.from(edges.values());
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(triangles);
  const position = new THREE.BufferAttribute(
    new Float32Array((count + edges.size) * 3),
    3
  );
  geometry.setAttribute('position', position.setUsage(THREE.DynamicDrawUsage));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  function update(src, base) {
    const out = position.array;
    for (let i = 0; i < count; i += 1) {
      const list = links[i];
      const beta =
        list.length === 3 ? 3 / 16 : 0.375 / Math.max(1, list.length);
      for (let j = 0; j < 3; j += 1) {
        let sum = 0;
        for (let k = 0; k < list.length; k += 1)
          sum += src[base + 3 * list[k] + j];
        out[3 * i + j] =
          src[base + 3 * i + j] * (1 - list.length * beta) + sum * beta;
      }
    }
    for (let i = 0; i < midpoints.length; i += 1) {
      const { a, b, c, d, index } = midpoints[i];
      for (let j = 0; j < 3; j += 1) {
        const o = base + j;
        out[3 * index + j] =
          0.375 * (src[o + 3 * a] + src[o + 3 * b]) +
          0.125 * (src[o + 3 * c] + src[o + 3 * d]);
      }
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  update(body.pos, 0);
  geometry.setAttribute(
    'rest',
    new THREE.BufferAttribute(position.array.slice(), 3)
  );
  return { geometry, update };
}
