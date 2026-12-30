import { useEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { buildPalette, createSwarm, paletteKey } from '@modules/radiantSwarm';

import createCascadePipeline from '../utils/cascade/createCascadePipeline';
import stepCascade from '../utils/cascade/stepCascade';
import createRefractStage from '../utils/createRefractStage';
import { MAX_BODIES } from '../utils/sceneTSL';

const MAX_DELTA = 1 / 30;

export default function useCascadePipeline(config) {
  const { camera, gl, scene, size } = useThree();
  const aspect = size.width / size.height;

  const live = useRef(config);
  live.current = config;

  const swarm = useMemo(
    () =>
      createSwarm({
        aspect,
        count: Math.min(config.particleCount, MAX_BODIES),
        seed: config.seed,
      }),
    [config.particleCount, config.seed]
  );

  const N = Number(config.cascadeResolution);
  const pipeline = useMemo(
    () => createCascadePipeline({ N, tent: config.cascadeTent }),
    [N, config.cascadeTent]
  );
  useEffect(() => () => pipeline.dispose(), [pipeline]);

  const stage = useMemo(() => createRefractStage(), []);
  useEffect(
    () => () => {
      stage.litTarget.dispose();
      stage.refractMaterial.dispose();
      stage.passMesh.geometry.dispose();
    },
    [stage]
  );

  const paletteSignature = paletteKey(config);
  const palette = useMemo(() => buildPalette(config), [paletteSignature]);
  const paletteRef = useRef(palette);
  paletteRef.current = palette;

  useFrame((state, delta) => {
    const c = live.current;

    swarm.setAspect(aspect);
    swarm.step(Math.min(delta, MAX_DELTA), state.clock.elapsedTime, {
      ...c,
      pointerX: (state.pointer.x * 0.5 + 0.5) * aspect,
      pointerY: (1 - state.pointer.y) * 0.5,
    });

    const refractors = stepCascade({
      config: c,
      height: size.height,
      palette: paletteRef.current,
      pipeline,
      renderer: gl,
      stage,
      swarm,
      time: state.clock.elapsedTime,
      width: size.width,
    });

    const previousTarget = gl.getRenderTarget?.() ?? null;
    if (refractors === 0) {
      gl.setRenderTarget(previousTarget);
      gl.render(scene, camera);
      return;
    }

    if (stage.litTarget.width !== size.width) {
      stage.litTarget.setSize(size.width, size.height);
    }
    gl.setRenderTarget(stage.litTarget);
    gl.render(scene, camera);
    gl.setRenderTarget(previousTarget);
    gl.render(stage.passScene, stage.refractCamera);
  }, 1);

  return pipeline.composeMaterial;
}
