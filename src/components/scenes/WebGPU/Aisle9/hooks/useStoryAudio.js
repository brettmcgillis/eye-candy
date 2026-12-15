import { useEffect } from 'react';

import { useFrame } from '@react-three/fiber';

import useSceneAudioStore from '@store/useSceneAudioStore';

import getLevels from '../utils/story/audio/levels';
import listenerPose from '../utils/story/audio/pose';
import { isCctv } from '../utils/story/steps';
import {
  createStoryAudio,
  renderCues,
  renderMuzak,
} from '../utils/story/storyAudio';
import useStoryStore from './useStoryStore';

const POSE_SECONDS = 1 / 30;
const MUZAK_FADE = 3;

let live = null;
let cues = [];
let lastPoseAt = -1;

// Every sound goes through here: played if the visitor has sound on, and
// written down if the story is being filmed.
export function cue(name, options) {
  if (useStoryStore.getState().film)
    cues.push({ at: performance.now() / 1000, levels: options, name });
  if (live?.ctx.state === 'running')
    live.audio.play[name](live.ctx.currentTime, options);
}

export default function useStoryAudio(moment) {
  const audioEnabled = useSceneAudioStore((state) => state.audioEnabled);
  const registerAudio = useSceneAudioStore((state) => state.registerAudio);
  const unregisterAudio = useSceneAudioStore((state) => state.unregisterAudio);

  useEffect(() => {
    registerAudio();
    return () => unregisterAudio();
  }, [registerAudio, unregisterAudio]);

  useEffect(() => {
    if (!audioEnabled) return undefined;
    const ctx = new AudioContext();
    const audio = createStoryAudio(ctx);
    live = { audio, ctx };
    ctx.resume().then(() => {
      const { beat, index, steps } = useStoryStore.getState();
      const step = steps[index];
      if (live?.ctx === ctx)
        audio.play.mood(
          ctx.currentTime,
          getLevels({ ...step, ...step.beats?.[beat] })
        );
    });
    renderMuzak().then((buffer) => {
      if (live?.ctx === ctx) audio.attachMuzak(buffer, MUZAK_FADE);
    });
    return () => {
      if (live?.ctx === ctx) live = null;
      ctx.close();
    };
  }, [audioEnabled]);

  useFrame(({ camera }) => {
    const { film } = useStoryStore.getState();
    if (!film && !live) return;
    const now = performance.now() / 1000;
    if (film && now - lastPoseAt < POSE_SECONDS * 0.9) return;
    lastPoseAt = now;
    cue('listener', listenerPose(camera));
  }, -0.4);

  useEffect(() => {
    cue('mood', getLevels(moment));
    if (isCctv(moment.look)) cue('static');
    if (moment.chime) cue('chime');
  }, [moment]);

  useEffect(() => {
    if (!useStoryStore.getState().film) return undefined;
    window.aisle9Film = {
      renderAudio: (startMs, seconds) =>
        renderCues(
          cues.map((entry) => ({ ...entry, at: entry.at - startMs / 1000 })),
          seconds
        ),
      restart: () => useStoryStore.setState({ startedAt: performance.now() }),
      reset: () => {
        cues = [];
        cue('mood', getLevels(moment));
      },
    };
    return () => {
      delete window.aisle9Film;
    };
  }, [moment]);
}
