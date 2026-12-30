import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import * as THREE from 'three/webgpu';

import useSceneBackdrop from '@hooks/useSceneBackdrop';
import { CameraRig } from '@modules/cameraRig';
import { LightingRig } from '@modules/lightingRig';

import Creatures from './components/Creatures';
import Floor from './components/Floor';
import Hud from './components/Hud';
import { Goals, TeamRings } from './components/Markers';
import Pitch from './components/Pitch';
import useLiveEvolution from './hooks/useLiveEvolution';
import useScenario from './hooks/useScenario';
import useSceneControls from './hooks/useSceneControls';
import useSimulation from './hooks/useSimulation';
import {
  createPalettes,
  disposePalettes,
  syncPalettes,
} from './utils/palettes';

export default function Evolution() {
  const config = useSceneControls();
  const [restartKey, setRestartKey] = useState(0);
  const followRef = useRef(new THREE.Vector3(0, 0.7, 0));
  const { evolveSettings, evolving, genome, physics, seedBrain, spec } =
    useScenario(config);

  useSceneBackdrop({ color: config.backgroundColor, fogFar: 70, fogNear: 28 });

  const sim = useSimulation(spec, {
    paused: config.paused,
    physics,
    restartKey,
    speed: config.speed,
  });
  const { send } = sim;
  const agentCount = spec.roster.length;

  const onBrain = useCallback(
    (brain) =>
      send({ type: 'brain', agents: [...Array(agentCount).keys()], brain }),
    [agentCount, send]
  );
  const evolution = useLiveEvolution({
    active: evolving,
    genome,
    onBrain,
    seedBrain,
    settings: evolveSettings,
  });

  const palettes = useMemo(createPalettes, []);
  useEffect(() => () => disposePalettes(palettes), [palettes]);
  useEffect(() => syncPalettes(palettes, config), [config, palettes]);

  config.actionsRef.current = {
    restart: () => setRestartKey((k) => k + 1),
    copyBrain: () => {
      const brain = evolution.latestRef.current ?? spec.roster[0].brain;
      navigator.clipboard?.writeText(JSON.stringify({ genome, brain }));
    },
  };

  const soccer = config.mode === 'soccer';
  const onPick = useCallback(
    (x, z) => {
      if (!soccer) send({ type: 'goal', x, z });
    },
    [send, soccer]
  );

  const colors = useMemo(
    () => ({ home: config.activeColor, away: config.rivalActiveColor }),
    [config.activeColor, config.rivalActiveColor]
  );

  return (
    <>
      <CameraRig
        camera={config.camera}
        followDamping={2.5}
        followEnabled={config.follow && !soccer}
        followTarget={followRef}
      />
      <LightingRig lighting={config.lighting} />
      <Floor config={config} onPick={onPick} visible />
      {soccer ? <Pitch config={config} /> : null}
      {sim.layout ? (
        <Creatures
          followRef={followRef}
          framesRef={sim.framesRef}
          layout={sim.layout}
          palettes={palettes}
          clay={config.clayBeings}
          showDots={config.showDots}
          showFaces={config.showFaces}
        />
      ) : null}
      {soccer && sim.layout ? (
        <TeamRings
          awayColor={config.rivalActiveColor}
          framesRef={sim.framesRef}
          homeColor={config.activeColor}
          layout={sim.layout}
        />
      ) : null}
      {!soccer ? (
        <Goals color={config.goalColor} framesRef={sim.framesRef} />
      ) : null}
      <Hud
        brainLabel={spec.brainLabel}
        colors={colors}
        hud={sim.hud}
        mode={config.mode}
        progress={evolution.progress}
      />
    </>
  );
}
