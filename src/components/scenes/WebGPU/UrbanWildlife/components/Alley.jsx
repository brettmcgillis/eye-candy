import React, { memo, useEffect, useMemo, useRef } from 'react';

import useGraffitiTexture from '../hooks/useGraffitiTexture';
import useStoryBeat from '../hooks/useStoryBeat';
import useSurfaceMaps from '../hooks/useSurfaceMaps';
import { GRAFFITI_ASPECT } from '../utils/alley/graffitiTexture';
import { NEON_ASPECT } from '../utils/alley/neonTexture';
import AlleyProps from './alley/AlleyProps';
import BackDoor from './alley/BackDoor';
import BackGlow from './alley/BackGlow';
import BrickWall from './alley/BrickWall';
import CrossStreet, { STREET_DEPTH } from './alley/CrossStreet';
import NeonSign from './alley/NeonSign';
import RatCam from './alley/RatCam';
import StoryCamera from './alley/StoryCamera';
import ViewerLight from './alley/ViewerLight';
import Window from './alley/Window';
import WindowAc from './alley/WindowAc';
import { SurfaceContext, createSurfaceSet } from './alley/surfaceContext';

const STORY_LIGHT = { crew: 0, find: 0, standoff: 0.55, tape: 0.3 };

export const ALLEY_NEAR_Z = 8;
export const ALLEY_FAR_Z = -15;
const WALL_LENGTH = ALLEY_NEAR_Z - ALLEY_FAR_Z;
const WALL_CENTER_Z = (ALLEY_NEAR_Z + ALLEY_FAR_Z) / 2;
const FACE_RIGHT = [0, Math.PI / 2, 0];
const FACE_LEFT = [0, -Math.PI / 2, 0];
const NEON_WIDTH = 0.62 * NEON_ASPECT;

const leftWallU = (z) => WALL_LENGTH / 2 - (z - WALL_CENTER_Z);

function Corner({ x, height, material }) {
  return (
    <mesh
      position={[x, height / 2, ALLEY_FAR_Z + 0.2]}
      material={material}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[0.36, height, 0.4]} />
    </mesh>
  );
}

function Alley({ c, splashes, story }) {
  const beat = useStoryBeat(story);
  const maps = useSurfaceMaps();
  const rats = useRef({});
  const surfaces = useMemo(() => createSurfaceSet(maps), [maps]);
  useEffect(
    () => () => Object.values(surfaces).forEach((m) => m.dispose()),
    [surfaces]
  );
  const graffitiMap = useGraffitiTexture({
    text: c.graffitiText,
    font: c.graffitiFont,
    fill: c.graffitiFill,
    fill2: c.graffitiFill2,
    outline: c.graffitiOutline,
    highlight: c.graffitiHighlight,
    seed: c.graffitiSeed,
  });

  const graffiti = useMemo(
    () =>
      graffitiMap && {
        texture: graffitiMap,
        center: [leftWallU(c.graffitiZ), c.graffitiY],
        size: [c.graffitiWidth, c.graffitiWidth / GRAFFITI_ASPECT],
        opacity: c.graffitiOpacity,
      },
    [graffitiMap, c.graffitiZ, c.graffitiY, c.graffitiWidth, c.graffitiOpacity]
  );

  const bricks = {
    width: WALL_LENGTH,
    height: c.alleyWallHeight,
    tint: c.wallTint,
    brickScale: c.brickScale,
    grime: c.wallGrime,
    wetness: c.wallWetness,
  };
  const wallY = c.alleyWallHeight / 2;
  const { alleyLeftX: leftX, alleyRightX: rightX } = c;

  return (
    <SurfaceContext.Provider value={surfaces}>
      <BrickWall
        {...bricks}
        maps={maps[c.wallTexture]}
        position={[leftX, wallY, WALL_CENTER_Z]}
        rotation={FACE_RIGHT}
        graffiti={graffiti}
      />
      <BrickWall
        {...bricks}
        maps={maps[c.wallTexture2]}
        position={[rightX, wallY, WALL_CENTER_Z]}
        rotation={FACE_LEFT}
        seed={3}
      />
      <Corner
        x={leftX - 0.18}
        height={c.alleyWallHeight}
        material={surfaces.facadeDark}
      />
      <Corner
        x={rightX + 0.18}
        height={c.alleyWallHeight}
        material={surfaces.facadeDark}
      />

      <BackDoor
        position={[leftX, 0, c.doorZ]}
        rotation={FACE_RIGHT}
        lightColor={c.doorLightColor}
        lightIntensity={c.doorLightIntensity}
      />
      <Window position={[leftX, 4.3, -0.4]} rotation={FACE_RIGHT} />
      <Window position={[leftX, 4.3, 3.2]} rotation={FACE_RIGHT} />
      <Window
        position={[rightX, 4.1, -5.2]}
        rotation={FACE_LEFT}
        lit
        color={c.windowColor}
      />
      <Window position={[rightX, 4.1, -1.8]} rotation={FACE_LEFT} />
      <WindowAc position={[rightX, 4.1, -1.8]} rotation={FACE_LEFT} />

      <NeonSign
        text={c.neonText}
        color={c.neonColor}
        color2={c.neonColor2}
        intensity={c.neonIntensity}
        lightIntensity={c.neonLight}
        flicker={c.neonFlicker}
        position={[leftX + NEON_WIDTH / 2 + 0.44, c.neonY, c.neonZ]}
        mountSide={-1}
      />

      <CrossStreet
        z={ALLEY_FAR_Z}
        lampColor={c.streetLightColor}
        lampIntensity={c.backLightIntensity}
      />
      <BackGlow
        z={ALLEY_FAR_Z - STREET_DEPTH - 3}
        bottom={9}
        width={70}
        height={22}
        color={c.backGlowColor}
        intensity={c.backGlowIntensity}
      />

      <AlleyProps
        leftX={leftX}
        rightX={rightX}
        wallHeight={c.alleyWallHeight}
        fenceZ={c.fenceZ}
        gateAngle={c.gateAngle}
        lidLeft={c.dumpsterLidLeft}
        lidRight={c.dumpsterLidRight}
        rats={rats}
        splashes={splashes}
        dumpsterZ={c.dumpsterZ}
        dumpsterRotY={c.dumpsterRotY}
      />
      {c.ratCam && !c.story && <RatCam rats={rats} route={c.ratCamRoute} />}
      {c.story && <StoryCamera rats={rats} story={story} />}
      {(c.story || c.viewerLight > 0) && (
        <ViewerLight
          intensity={c.viewerLight * (c.story ? (STORY_LIGHT[beat] ?? 1) : 1)}
          color={c.viewerLightColor}
        />
      )}
    </SurfaceContext.Provider>
  );
}

export default memo(Alley);
