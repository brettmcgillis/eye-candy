import { useCallback } from 'react';

import { BufferAttribute, BufferGeometry, DoubleSide } from 'three';
import {
  mergeGeometries,
  mergeVertices,
} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import useThumbPrint, { addThumbPrint } from './thumbPrint';
import useClayFinish from './useClayFinish';

const SEAM_TOLERANCE = 0.02;
const PINHOLE_EDGES = 16;

// Vertices on an edge that only one triangle uses.
function openVertices(index, count) {
  const edges = new Map();
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = index[i + k];
      const b = index[i + ((k + 1) % 3)];
      const key = Math.min(a, b) * count + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  const open = new Uint8Array(count);
  edges.forEach((uses, key) => {
    if (uses !== 1) return;
    const hi = key % count;
    open[hi] = 1;
    open[(key - hi) / count] = 1;
  });
  return open;
}

// The scan cut some bones in two along an edge whose sides no longer quite
// meet. Maps each open vertex to the nearest one already kept.
function closeSeams(position, index, tolerance) {
  const open = openVertices(index, position.count);
  const cells = new Map();
  const cellOf = (value) => Math.floor(value / tolerance);
  const remap = Uint32Array.from({ length: position.count }, (_, i) => i);
  const around = [-1, 0, 1];
  const near = (x, y, z) => {
    let best = -1;
    let reach = tolerance * tolerance;
    const nearby = around.flatMap((i) =>
      around.flatMap((j) =>
        around.flatMap(
          (k) =>
            cells.get(`${cellOf(x) + i},${cellOf(y) + j},${cellOf(z) + k}`) ??
            []
        )
      )
    );
    nearby.forEach((v) => {
      const d =
        (position.getX(v) - x) ** 2 +
        (position.getY(v) - y) ** 2 +
        (position.getZ(v) - z) ** 2;
      if (d < reach) {
        reach = d;
        best = v;
      }
    });
    return best;
  };
  for (let v = 0; v < position.count; v += 1) {
    if (open[v]) {
      const x = position.getX(v);
      const y = position.getY(v);
      const z = position.getZ(v);
      const kept = near(x, y, z);
      if (kept >= 0) remap[v] = kept;
      else {
        const key = `${cellOf(x)},${cellOf(y)},${cellOf(z)}`;
        cells.set(key, [...(cells.get(key) ?? []), v]);
      }
    }
  }
  return remap;
}

// Triangles over the pinholes a closed seam still leaves. Wider openings are
// the bone's own and stay.
function fillPinholes(index, count) {
  const edges = new Set();
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k += 1)
      edges.add(index[i + k] * count + index[i + ((k + 1) % 3)]);
  }
  const next = new Map();
  edges.forEach((key) => {
    const to = key % count;
    const from = (key - to) / count;
    if (!edges.has(to * count + from)) next.set(from, to);
  });
  const filled = [];
  [...next.keys()].forEach((start) => {
    const rim = [];
    let at = start;
    while (next.has(at) && rim.length <= PINHOLE_EDGES) {
      rim.push(at);
      at = next.get(at);
      if (at === start) break;
    }
    if (at !== start || rim.length < 3 || rim.length > PINHOLE_EDGES) return;
    rim.forEach((v) => next.delete(v));
    for (let i = 1; i < rim.length - 1; i += 1)
      filled.push(rim[0], rim[i + 1], rim[i]);
  });
  return filled;
}

function weldPieces(sources, weldTolerance) {
  const scan = mergeGeometries(
    sources.map((source) => {
      const piece = new BufferGeometry();
      piece.setAttribute('position', source.attributes.position);
      return piece;
    })
  );
  const joined = mergeVertices(scan, weldTolerance);
  const welded = joined.index.array;
  let offset = 0;
  let pieces = sources.map((source) => {
    const { count } = source.attributes.position;
    const own =
      source.index?.array ?? Uint32Array.from({ length: count }, (_, i) => i);
    const start = offset;
    offset += count;
    return Uint32Array.from(own, (v) => welded[start + v]);
  });
  if (pieces.length > 1) {
    const whole = Uint32Array.from(pieces.flatMap((piece) => [...piece]));
    const remap = closeSeams(joined.attributes.position, whole, SEAM_TOLERANCE);
    pieces = pieces.map((piece) => {
      const kept = [];
      for (let i = 0; i < piece.length; i += 3) {
        const a = remap[piece[i]];
        const b = remap[piece[i + 1]];
        const c = remap[piece[i + 2]];
        if (a !== b && b !== c && c !== a) kept.push(a, b, c);
      }
      return Uint32Array.from(kept);
    });
    const holes = fillPinholes(
      pieces.flatMap((piece) => [...piece]),
      joined.attributes.position.count
    );
    pieces[0] = Uint32Array.from([...pieces[0], ...holes]);
  }
  joined.setIndex(
    new BufferAttribute(
      Uint32Array.from(pieces.flatMap((piece) => [...piece])),
      1
    )
  );
  return { joined, pieces };
}

// Weld split scan vertices and run zero-shrinkage Taubin smoothing on interior
// vertices (pinning open suture edges so adjacent skull plates never pull
// apart). Pieces of one bone are smoothed and shaded as a single surface, then
// handed back in the order they came.
export function smoothBonePieces(
  sources,
  {
    iterations = 10,
    pinBoundaries = true,
    weldTolerance = 1e-4,
    inflate = -0.53,
  } = {}
) {
  const { joined, pieces } = weldPieces(sources, weldTolerance);
  const posAttr = joined.attributes.position;
  const vCount = posAttr.count;
  const pos = posAttr.array;
  const idx = joined.index.array;
  const triCount = idx.length;
  const pinned = pinBoundaries
    ? openVertices(idx, vCount)
    : new Uint8Array(vCount);

  const sum = new Float32Array(vCount * 3);
  const deg = new Uint16Array(vCount);
  const step = (factor) => {
    sum.fill(0);
    deg.fill(0);
    const addEdge = (u, v) => {
      const u3 = u * 3;
      const v3 = v * 3;
      sum[u3] += pos[v3];
      sum[u3 + 1] += pos[v3 + 1];
      sum[u3 + 2] += pos[v3 + 2];
      deg[u] += 1;
      sum[v3] += pos[u3];
      sum[v3 + 1] += pos[u3 + 1];
      sum[v3 + 2] += pos[u3 + 2];
      deg[v] += 1;
    };
    for (let i = 0; i < triCount; i += 3) {
      const a = idx[i];
      const b = idx[i + 1];
      const c = idx[i + 2];
      addEdge(a, b);
      addEdge(b, c);
      addEdge(c, a);
    }
    for (let v = 0; v < vCount; v += 1) {
      if (!pinned[v] && deg[v] !== 0) {
        const v3 = v * 3;
        const inv = 1 / deg[v];
        pos[v3] += factor * (sum[v3] * inv - pos[v3]);
        pos[v3 + 1] += factor * (sum[v3 + 1] * inv - pos[v3 + 1]);
        pos[v3 + 2] += factor * (sum[v3 + 2] * inv - pos[v3 + 2]);
      }
    }
  };

  for (let iter = 0; iter < iterations; iter += 1) {
    step(0.55);
    if (inflate !== 0) step(inflate);
  }
  joined.computeVertexNormals();
  if (pieces.length === 1) return [joined];
  return pieces.map((piece) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', joined.attributes.position);
    geometry.setAttribute('normal', joined.attributes.normal);
    geometry.setIndex(new BufferAttribute(piece, 1));
    return geometry;
  });
}

export const smoothBoneGeometry = (source, options) =>
  smoothBonePieces([source], options)[0];

function boneCoating(finish, color, depth, amount, thumb) {
  const thickness = depth * amount;
  const material = finish(color, 0.005, { side: DoubleSide, bone: true });
  const applyClay = material.onBeforeCompile;
  const clayKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader) => {
    applyClay(shader);
    Object.assign(shader.uniforms, {
      coatingThickness: { value: thickness },
      boneDentDepth: { value: 0.01 * amount },
    });
    Object.assign(shader, {
      vertexShader: shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float coatingThickness, boneDentDepth;'
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float boneScale = max(length(modelMatrix[0].xyz), 0.001);
          vec3 boneWorldSample = position * boneScale;
          float boneDent1 = smoothstep(0.10, 0.82, clayNoise(boneWorldSample * 2.0 + vec3(13.4, 7.1, 21.8)));
          float boneDent2 = smoothstep(0.16, 0.85, clayNoise(boneWorldSample * 3.4 + vec3(31.2, 19.5, 4.7)));
          float boneDentLocal = ((boneDent1 * 0.68 + boneDent2 * 0.32) * boneDentDepth) / boneScale;
          transformed += normal * (coatingThickness - boneDentLocal);`
        ),
    });
    if (thumb) addThumbPrint(shader, thumb);
  };
  material.customProgramCacheKey = () =>
    `${clayKey}-bone${thumb ? '-thumb' : ''}`;
  return material;
}

export default function useBoneCoating(controls, part) {
  const finish = useClayFinish(controls, part);
  const prefix = `clay${part}`;
  const color = controls[`${prefix}Color`];
  const depth = controls[`${prefix}Thickness`];
  const amount = controls.clayAmount;
  const thumb = useThumbPrint(controls);
  const pressed = part === 'Skull' ? thumb : null;
  return useCallback(
    () => boneCoating(finish, color, depth, amount, pressed),
    [finish, color, depth, amount, pressed]
  );
}
