import React, { memo, useLayoutEffect, useState } from 'react';

import { useThree } from '@react-three/fiber';

import { Plane, Raycaster, Vector3 } from 'three/webgpu';

import { ChoreographedLoop } from '@modules/agarPatternsRender';
import { CameraRig } from '@modules/cameraRig';
import { LightingRig } from '@modules/lightingRig';
import { PostRig } from '@modules/postRig';

import AgarBed from './components/AgarBed';
import BlockerObjects from './components/BlockerObjects';
import ButtonOverlay from './components/ButtonOverlay';
import ColonyLayers from './components/ColonyLayers';
import CursorTool from './components/CursorTool';
import DishStage from './components/DishStage';
import GuttationDroplets from './components/GuttationDroplets';
import MacroLens from './components/MacroLens';
import Sporophores from './components/Sporophores';
import Submerged from './components/Submerged';
import useCultureSim from './hooks/useCultureSim';
import useSceneControls from './hooks/useSceneControls';

const lights = {};
const focalPoint = new Vector3(0, 0.24, 0);
const focalPlane = new Plane(new Vector3(0, 1, 0), -0.19);
const ray = new Raycaster();
function focusAt(ndc, camera) {
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(focalPlane, new Vector3());
}
function Agar() {
  const gl = useThree((state) => state.gl);
  const config = useSceneControls();
  const [tool, choose] = useState(0);
  const [paused, pause] = useState(false);
  const [take, replay] = useState(0);
  const [cleared, setCleared] = useState(null);
  const sim = useCultureSim(config, paused);
  const replayKey = `${config.seed}-${config.layout}-${config.revision}-${take}`;
  const under = config.film === 'Submerged';
  const size = useThree((state) => state.size);
  useLayoutEffect(() => {
    // Rebind the WebGPU canvas attachments on a preset switch without changing CSS size or DPR.
    if (size.width && size.height) gl.setSize(size.width, size.height, false);
  }, [gl, config.revision, config.film, size.width, size.height]);
  const fieldKey = `${config.resolution}-${config.macro}-${config.volume}-${config.branching}`;
  return (
    <>
      <CameraRig
        apiRef={config.cameraApiRef}
        camera={config.camera}
        orbitInteractionEnabled={under || tool === 8 || tool === 9}
      />
      <LightingRig lighting={config.lighting} />
      <DishStage
        gel={config.gel}
        tableColor={config.tableColor}
        macro={!!sim.macro}
        volume={!!sim.immersion}
        under={under}
      />
      <AgarBed key={`bed-${fieldKey}-${under}`} sim={sim} under={under} />
      <ColonyLayers
        key={`layers-${fieldKey}-${under}`}
        sim={sim}
        under={under}
      />
      {sim.cinema && <Sporophores sim={sim} under={under} />}
      <GuttationDroplets key={`dew-${fieldKey}`} sim={sim} />
      <BlockerObjects key={fieldKey} sim={sim} />
      {under && <Submerged sim={sim} />}
      {!under && (
        <CursorTool
          key={replayKey}
          sim={sim}
          tool={tool}
          brush={config.brush}
          setBrush={(brush) => config.setControls({ brush })}
        />
      )}
      {cleared !== replayKey && (
        <ChoreographedLoop
          sim={sim}
          layout={config.layout}
          paused={paused || !config.speed}
          replayKey={replayKey}
        />
      )}
      {sim.cinema && (under || config.post.enabled) ? (
        <MacroLens focusAt={focusAt} sim={sim} under={under} config={config} />
      ) : (
        config.post.enabled && (
          <PostRig
            post={config.post}
            lights={lights}
            values={config}
            focusTarget={focalPoint}
            resolveFocusPoint={focusAt}
          />
        )
      )}
      <ButtonOverlay
        under={under}
        layout={config.layout}
        message={config.message}
        messageSpecies={config.messageSpecies}
        applyMessage={(text, mode, species) => {
          config.setControls({
            layout: mode,
            message: text,
            messageSpecies: species,
            speed: mode === 'message-grow' ? 6 : 0.25,
          });
          setCleared(null);
          replay((v) => v + 1);
        }}
        restart={() => {
          sim.reset(gl, config.seed, config.layout, false, {
            message: config.message,
            messageSpecies: config.messageSpecies,
          });
          replay((v) => v + 1);
        }}
        clear={() => {
          sim.reset(gl, config.seed, config.layout, true);
          setCleared(replayKey);
        }}
        tool={tool}
        choose={choose}
        paused={paused || !config.speed}
        toggle={() => {
          if (!config.speed) config.setControls({ speed: 1 });
          pause(!paused && !!config.speed);
        }}
        speed={config.speed}
        setSpeed={(speed) =>
          config.setControls({ speed: Math.min(16, speed || 1) })
        }
        reseed={() => config.setControls({ seed: (config.seed % 99999) + 1 })}
      />
    </>
  );
}
export default memo(Agar);
