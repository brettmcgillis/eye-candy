import React, { memo, useEffect, useRef, useState } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { DefaultLoadingManager } from 'three';

const ITEM = 'aisle9:warm-up';
const REVEAL_FRAMES = 6;
const WARM_FRAMES = 10;
const GIVE_UP_MS = 20000;
const BEFORE_RENDER = 0.5;
const AFTER_RENDER = 2;

let held = false;

function release() {
  if (!held) return;
  held = false;
  DefaultLoadingManager.itemEnd(ITEM);
}

// Keeps the app's loader up, as one more thing loading, from the story's
// first render until it has drawn everything once.
export function holdLoader() {
  if (held) return;
  held = true;
  DefaultLoadingManager.itemStart(ITEM);
  setTimeout(release, GIVE_UP_MS);
}

function setAll(objects, key, value) {
  objects.forEach((object) => {
    Object.assign(object, { [key]: value });
  });
}

// The first draw of anything builds its shaders and uploads its textures,
// which froze the opening shot for seconds once the black hole first showed.
// So under the loader, a few frames draw the whole scene: nothing culled and
// nothing hidden, each hidden thing put back as soon as the frame is drawn,
// then a few as the scene really is.
const Frames = memo(function Frames({ onDone }) {
  const scene = useThree((state) => state.scene);
  const frames = useRef(0);
  const shown = useRef([]);

  useFrame(() => {
    if (frames.current >= REVEAL_FRAMES) return;
    const culled = [];
    const hidden = [];
    scene.traverse((object) => {
      if (object.frustumCulled) culled.push(object);
      if (!object.visible && !object.isLight) hidden.push(object);
    });
    setAll(culled, 'frustumCulled', false);
    setAll(hidden, 'visible', true);
    shown.current = [culled, hidden];
  }, BEFORE_RENDER);

  useFrame(() => {
    const [culled = [], hidden = []] = shown.current;
    setAll(culled, 'frustumCulled', true);
    setAll(hidden, 'visible', false);
    shown.current = [];
    frames.current += 1;
    if (frames.current >= WARM_FRAMES) onDone();
  }, AFTER_RENDER);

  return null;
});

const WarmUp = memo(function WarmUp() {
  const [done, setDone] = useState(!held);

  useEffect(() => release, []);

  if (done) return null;
  return (
    <Frames
      onDone={() => {
        release();
        setDone(true);
      }}
    />
  );
});

export default WarmUp;
