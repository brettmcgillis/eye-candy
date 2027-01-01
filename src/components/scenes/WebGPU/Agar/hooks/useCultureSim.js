import { useEffect, useLayoutEffect, useMemo } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { isMessageLayout } from '@modules/agarPatterns';

import createCulture from '../utils/culture';

export default function useCultureSim(config, paused) {
  const cinema = config.film !== 'Standard';
  const sim = useMemo(
    () =>
      createCulture(
        config.resolution,
        config.macro || config.volume || cinema,
        config.volume || cinema,
        config.branching,
        cinema
      ),
    [config.resolution, config.macro, config.volume, config.branching, cinema]
  );
  const gl = useThree((state) => state.gl);
  const { seed, layout, revision, message, messageSpecies } = config;
  const activeMessage = isMessageLayout(layout) ? message : '';
  const activeSpecies = isMessageLayout(layout) ? messageSpecies : '';
  useLayoutEffect(() => sim.configure(config), [sim, config]);
  useLayoutEffect(() => {
    sim.reset(gl, seed, layout, false, {
      message: activeMessage,
      messageSpecies: activeSpecies,
    });
  }, [sim, gl, seed, layout, revision, activeMessage, activeSpecies]);
  useEffect(() => () => sim.dispose(), [sim]);
  useFrame((_, delta) => sim.step(gl, delta, paused ? 0 : config.speed), -1);
  return sim;
}
