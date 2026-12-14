import { useEffect } from 'react';

import useSceneAudioStore from '@store/useSceneAudioStore';

import { getLook, isCctv, isOutdoor } from '../utils/story/steps';
import { createStoryAudio, renderCues } from '../utils/story/storyAudio';
import useStoryStore from './useStoryStore';

let live = null;
let cues = [];

// Every sound goes through here: played if the visitor has sound on, and
// written down if the story is being filmed.
export function cue(name, levels) {
  if (useStoryStore.getState().film)
    cues.push({ at: performance.now() / 1000, levels, name });
  if (live?.ctx.state === 'running')
    live.audio.play[name](live.ctx.currentTime, levels);
}

function getLevels(moment) {
  const { look } = moment;
  const preset = getLook(moment);
  const lens = preset.blackHoleEnabled ? preset.legacyLensDiameter : 0;
  const distance = isCctv(look) ? 0.45 : 1;
  const outdoor = isOutdoor(look);
  return {
    hum: outdoor ? 0.12 : 0.6,
    night: outdoor && preset.skyboxMode === 'night' ? 0.7 : 0.05,
    rumble: Math.min(lens / 3.5, 1) * distance * 0.75,
  };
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
    live = { audio: createStoryAudio(ctx), ctx };
    ctx.resume().then(() => {
      const { beat, index, steps } = useStoryStore.getState();
      const step = steps[index];
      live?.audio.play.mood(
        ctx.currentTime,
        getLevels({ ...step, ...step.beats?.[beat] })
      );
    });
    return () => {
      live = null;
      ctx.close();
    };
  }, [audioEnabled]);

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
