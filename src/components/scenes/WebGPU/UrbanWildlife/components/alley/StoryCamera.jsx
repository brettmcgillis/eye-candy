import { memo, useEffect, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { Vector3 } from 'three';

import { shotAt } from '../../utils/storyShots';
import { FREE, RAT_FOLLOW } from './RatCam';

const eye = new Vector3();
const look = new Vector3();
const lerp3 = (out, a, b, k) =>
  out.set(
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k
  );

function StoryCamera({ rats, story }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const start = useRef(null);
  const current = useRef(null);

  useEffect(() => {
    if (!controls) return undefined;
    const saved = Object.fromEntries(
      Object.keys(FREE).map((k) => [k, controls[k]])
    );
    Object.assign(controls, FREE, { enabled: false });
    return () => Object.assign(controls, saved, { enabled: true });
  }, [controls]);

  useFrame(({ clock }) => {
    start.current ??= clock.elapsedTime;
    const { shot, beat, k } = shotAt(clock.elapsedTime - start.current);
    story.set(beat);
    const rat = shot.follow && rats.current[shot.follow];
    if (shot.follow && !rat) return;
    if (current.current !== shot) {
      current.current = shot;
      if (shot.cue) rat?.userData.cue?.(shot.cue);
    }
    if (rat) {
      const p = rat.position;
      eye.set(
        p.x + RAT_FOLLOW.offset[0],
        RAT_FOLLOW.offset[1],
        p.z + RAT_FOLLOW.offset[2]
      );
      look.set(p.x, RAT_FOLLOW.lookY, p.z);
    } else {
      lerp3(eye, shot.from.eye, shot.to.eye, k);
      lerp3(look, shot.from.target, shot.to.target, k);
    }
    camera.position.copy(eye);
    if (controls) {
      controls.target.copy(look);
      controls.update();
    } else {
      camera.lookAt(look);
    }
  });

  return null;
}

export default memo(StoryCamera);
