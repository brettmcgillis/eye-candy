/* eslint-disable no-param-reassign */
import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import {
  createCreatureBuffers,
  writeCreature,
} from '../utils/creatureGeometry';
import { paletteFor } from '../utils/palettes';

function lerpFrame(frames, scratch) {
  const { prev, curr, at, interval } = frames;
  if (!curr) return null;
  if (!prev || prev.pos.length !== curr.pos.length) return curr.pos;
  const t = Math.min(1, (performance.now() - at) / Math.max(8, interval));
  for (let i = 0; i < curr.pos.length; i += 1) {
    scratch[i] = prev.pos[i] + (curr.pos[i] - prev.pos[i]) * t;
  }
  return scratch;
}

function Creatures({
  layout,
  framesRef,
  palettes,
  showDots,
  showFaces,
  followRef,
}) {
  const items = useMemo(
    () =>
      layout.bodies.map((entry) => ({
        entry,
        buffers: createCreatureBuffers(entry.body),
        palette: palettes[paletteFor(entry)],
      })),
    [layout, palettes]
  );
  const scratch = useRef(new Float32Array(0));

  useEffect(
    () => () =>
      items.forEach(({ buffers }) => {
        buffers.edges.dispose();
        buffers.dots.dispose();
        buffers.hull.dispose();
      }),
    [items]
  );

  useFrame(() => {
    const frames = framesRef.current;
    if (!frames.curr) return;
    if (scratch.current.length !== frames.curr.pos.length) {
      scratch.current = new Float32Array(frames.curr.pos.length);
    }
    const pos = lerpFrame(frames, scratch.current);
    items.forEach(({ entry, buffers }) =>
      writeCreature(
        buffers,
        entry.body,
        pos,
        entry.vertexStart,
        frames.curr.act,
        entry.muscleStart,
        layout.minA
      )
    );
    const lead = items[0];
    if (followRef && lead) {
      const n = lead.buffers.vertexCount;
      let x = 0;
      let y = 0;
      let z = 0;
      for (let i = 0; i < n; i += 1) {
        x += pos[(lead.entry.vertexStart + i) * 3];
        y += pos[(lead.entry.vertexStart + i) * 3 + 1];
        z += pos[(lead.entry.vertexStart + i) * 3 + 2];
      }
      followRef.current.set(x / n, y / n, z / n);
    }
  });

  return items.map(({ entry, buffers, palette }) => (
    <group key={entry.index}>
      <mesh
        castShadow
        frustumCulled={false}
        geometry={buffers.hull}
        material={palette.hull}
        visible={showFaces}
      />
      <mesh
        frustumCulled={false}
        geometry={buffers.edges}
        material={palette.edge.material}
      />
      <mesh
        frustumCulled={false}
        geometry={buffers.dots}
        material={palette.dot.material}
        visible={showDots}
      />
    </group>
  ));
}

export default memo(Creatures);
