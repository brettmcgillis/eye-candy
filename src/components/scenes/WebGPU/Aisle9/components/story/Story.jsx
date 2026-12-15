import React, { memo, useEffect, useMemo, useRef, useState } from 'react';

import { useGLTF, useTexture } from '@react-three/drei';

import { modelFile, textureFile } from '@utils/appUtils';

import useStoryAudio from '../../hooks/useStoryAudio';
import useStoryStore, { isFilm } from '../../hooks/useStoryStore';
import { WORLD_SCALE } from '../../utils/story/shots';
import { getLook, resolveMoment } from '../../utils/story/steps';
import LotBackdrop from '../LotBackdrop';
import Stage from '../Stage';
import Birds from './Birds';
import Checkpoints, { FindMarker } from './Checkpoints';
import Director from './Director';
import Rats from './Rats';
import StoryCamera from './StoryCamera';
import StoryOverlay from './StoryOverlay';
import WarmUp, { holdLoader } from './WarmUp';

const EXTERIOR = modelFile('aisle9Store.glb');
const INTERIOR = modelFile('711_low.glb');
const RAT = modelFile('low_poly_rat.glb');
const GALAXY = textureFile('blackhole/legacy-milkyway.jpg');
const NOISE = textureFile('blackhole/singularity-noise-deep.png');
const LEGACY_HOLE = [
  textureFile('blackhole/legacy-accretion-disk.png'),
  GALAXY,
  textureFile('blackhole/legacy-stars.png'),
];

// Everything any step needs loads behind the app loader, so none has to wait
// for it later. Loads are cached by the exact list asked for, so each of these
// must be requested just as the component that uses it requests it.
function useStoryAssets() {
  useGLTF(EXTERIOR);
  useGLTF(INTERIOR);
  useGLTF(RAT);
  useTexture(GALAXY);
  useTexture(NOISE);
  useTexture(LEGACY_HOLE);
}

[EXTERIOR, INTERIOR, RAT].forEach((path) => useGLTF.preload(path));
[GALAXY, NOISE, LEGACY_HOLE].forEach((path) => useTexture.preload(path));

// The black hole as the camera nears it, in metres, for the aberration.
const PROXIMITY = { far: 3.4, near: 1.2, unit: WORLD_SCALE };

function getSeconds() {
  const { startedAt } = useStoryStore.getState();
  return startedAt === null ? 0 : (performance.now() - startedAt) / 1000;
}

const Story = memo(function Story() {
  holdLoader();
  useStoryAssets();
  const open = useStoryStore((state) => state.open);
  const [opened, setOpened] = useState(false);
  const step = useStoryStore((state) => state.steps[state.index]);
  const beat = useStoryStore((state) => state.beat);
  const holeRef = useRef(null);
  const moment = useMemo(() => resolveMoment(step, beat), [beat, step]);

  useEffect(() => {
    open(isFilm());
    setOpened(true);
  }, [open]);

  const shelfPull = useMemo(
    () => (step.shelves ? { ...step.shelves, getSeconds } : null),
    [step]
  );

  const config = getLook(moment);
  const night = config.skyboxMode === 'night';
  const backdrop = useMemo(() => <LotBackdrop night={night} />, [night]);

  useStoryAudio(moment);

  if (!opened) return null;

  return (
    <>
      <StoryCamera moment={moment} />
      <Stage
        cameraLabel={moment.label ?? 'CAM 01'}
        backdrop={backdrop}
        config={config}
        holeRef={holeRef}
        proximity={step.closing ? PROXIMITY : null}
        shelfPull={shelfPull}
      />
      {step.checkpoints ? <Checkpoints spots={step.checkpoints} /> : null}
      {step.find ? <FindMarker spot={step.find.marker} /> : null}
      <Rats moment={moment} />
      <Birds moment={moment} walking={step.explore === 'walk'} />
      <Director holeRef={holeRef} moment={moment} />
      <StoryOverlay moment={moment} />
      <WarmUp />
    </>
  );
});

export default Story;
