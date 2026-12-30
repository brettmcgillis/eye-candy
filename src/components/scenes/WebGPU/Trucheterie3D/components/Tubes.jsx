import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { MESH_KEYS, TUBE_KEYS, hasSnakes } from '@modules/trucheterie3d';
import { createTubeRig } from '@modules/trucheterie3dRender';

import createDriver from '../utils/createDriver';
import createFieldQueue from '../utils/createFieldQueue';

function Tubes({ config }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const configRef = useRef(config);
  configRef.current = config;
  // The seed on stage: a drift moves on from the one in the controls.
  const seedRef = useRef(config.blobSeed);

  const rig = useMemo(createTubeRig, []);
  const driver = useMemo(createDriver, []);
  const queue = useMemo(
    () =>
      createFieldQueue({
        onShow(shown, { field, membrane, mesh, moving, tubes }) {
          seedRef.current = shown.blobSeed;
          rig.setTubes({
            config: { ...configRef.current, blobSeed: shown.blobSeed },
            field,
            membrane,
            mesh,
            moving,
            tubes,
          });
        },
      }),
    [rig]
  );

  const tubeKey = [...TUBE_KEYS, ...MESH_KEYS]
    .map((key) => config[key])
    .concat(hasSnakes(config))
    .join('|');
  useEffect(() => {
    driver.restart();
    queue.restart(configRef.current);
  }, [driver, queue, tubeKey]);

  // A drift frames the field itself; the view it took over comes back after.
  const drifting = config.motionMode === 'drift';
  useEffect(() => {
    if (!drifting) return undefined;
    const position = camera.position.clone();
    const quaternion = camera.quaternion.clone();
    return () => {
      camera.position.copy(position);
      camera.quaternion.copy(quaternion);
    };
  }, [camera, drifting]);

  useEffect(() => {
    rig.apply({ ...config, blobSeed: seedRef.current });
    rig.updateEnvironment(gl, scene, config);
  }, [config, gl, rig, scene]);

  useEffect(
    () => () => {
      queue.dispose();
      scene.environment = null;
      rig.dispose();
    },
    [queue, rig, scene]
  );

  useFrame((state, delta) => {
    driver.step(
      { ...configRef.current, blobSeed: seedRef.current },
      delta,
      rig,
      gl,
      { camera: state.camera, field: queue, size: state.size }
    );
  });

  return <primitive object={rig.group} />;
}

export default memo(Tubes);
