import React, { memo, useCallback, useMemo, useRef, useState } from 'react';

import { useFrame } from '@react-three/fiber';

import {
  glideOffset,
  glideStep,
  motionOptionsOf,
  motionStateAt,
  seedFor,
} from '@modules/trucheterieBlob';
import {
  createFlowUniforms,
  setFlowState,
} from '@modules/trucheterieBlobRender';

import BlobFieldMesh from './BlobFieldMesh';

const MAX_DELTA = 1 / 15;

// Plays a field's motion on @modules/trucheterieBlob's clock, the one the
// video CLI steps through. A drift glides off the finished design towards an
// empty field, so one mesh is enough: it takes the next seed once it is out of
// sight. The glide runs along the screen's diagonal whatever the plane's turn.
function MovingBlobField({ config }) {
  const { blobCanvasSize, blobDesign, blobSeed, planeRotation = 0 } = config;
  const groupRef = useRef(null);
  const elapsedRef = useRef(0);
  const mountedRef = useRef(null);
  const [slot, setSlot] = useState(0);
  const motion = useMemo(() => createFlowUniforms(), []);

  const seedAt = (index) =>
    blobDesign || index === 0 ? blobSeed : seedFor(blobSeed || 'drift', index);
  const seed = seedAt(slot);
  const shown = useMemo(
    () => (seed === blobSeed ? config : { ...config, blobSeed: seed }),
    [blobSeed, config, seed]
  );

  const startRef = useRef(null);
  const onField = useCallback((mounted) => {
    mountedRef.current = mounted;
  }, []);

  useFrame(({ camera, viewport }, delta) => {
    const start = `${config.blobMotionMode}:${blobDesign}:${blobSeed}`;
    if (startRef.current !== start) {
      startRef.current = start;
      elapsedRef.current = 0;
    } else {
      elapsedRef.current += Math.min(delta, MAX_DELTA);
    }
    const state = motionStateAt(elapsedRef.current, motionOptionsOf(config));
    const wanted = state.drifting ? state.slot : 0;
    if (wanted !== slot) setSlot(wanted);

    const ready = mountedRef.current === seedAt(wanted);
    const drawn = ready ? state : { exit: 0, grow: 0 };
    setFlowState(motion, drawn);

    const step = glideStep(
      blobCanvasSize,
      viewport.getCurrentViewport(camera, [0, 0, 0])
    );
    const [x, y] = glideOffset(state.glide, step, planeRotation);
    groupRef.current?.position.set(x, y, 0);
  });

  return (
    <group ref={groupRef}>
      <BlobFieldMesh config={shown} motion={motion} onField={onField} />
    </group>
  );
}

export default memo(MovingBlobField);
