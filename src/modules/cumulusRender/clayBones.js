import { useCallback } from 'react';

import { BufferGeometry, DoubleSide } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import useThumbPrint, { addThumbPrint } from './thumbPrint';
import useClayFinish from './useClayFinish';

// Weld split scan vertices and run zero-shrinkage Taubin smoothing on interior
// vertices (pinning open suture edges so adjacent skull plates never pull apart).
export function smoothBoneGeometry(
  source,
  {
    iterations = 10,
    pinBoundaries = true,
    weldTolerance = 1e-4,
    inflate = -0.53,
  } = {}
) {
  const scan = new BufferGeometry();
  scan.setAttribute('position', source.attributes.position);
  const joined = mergeVertices(scan, weldTolerance);
  if (source.index) {
    const remap = joined.index.array;
    const index = source.index.clone();
    for (let i = 0; i < index.count; i += 1) {
      index.array[i] = remap[index.array[i]];
    }
    joined.setIndex(index);
  }
  const posAttr = joined.attributes.position;
  const idxAttr = joined.index;
  if (!idxAttr || iterations <= 0) {
    joined.computeVertexNormals();
    return joined;
  }

  const vCount = posAttr.count;
  const pos = posAttr.array;
  const idx = idxAttr.array;
  const triCount = idx.length;

  const pinned = new Uint8Array(vCount);
  if (pinBoundaries) {
    const edgeCounts = new Map();
    const countEdge = (a, b) => {
      const lo = a < b ? a : b;
      const hi = a < b ? b : a;
      const key = lo * vCount + hi;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
    };
    for (let i = 0; i < triCount; i += 3) {
      const a = idx[i];
      const b = idx[i + 1];
      const c = idx[i + 2];
      countEdge(a, b);
      countEdge(b, c);
      countEdge(c, a);
    }
    edgeCounts.forEach((count, key) => {
      if (count === 1) {
        const hi = key % vCount;
        const lo = (key - hi) / vCount;
        pinned[lo] = 1;
        pinned[hi] = 1;
      }
    });
  }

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
  posAttr.needsUpdate = true;
  joined.computeVertexNormals();
  return joined;
}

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
