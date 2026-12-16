import React, { memo, useMemo } from 'react';

import useGraffitiTexture from '../hooks/useGraffitiTexture';
import { GRAFFITI_ASPECT } from '../utils/alley/graffitiTexture';
import { NEON_ASPECT } from '../utils/alley/neonTexture';
import AlleyProps from './alley/AlleyProps';
import BackDoor from './alley/BackDoor';
import BackGlow from './alley/BackGlow';
import BrickWall from './alley/BrickWall';
import NeonSign from './alley/NeonSign';
import Window from './alley/Window';

export const ALLEY_NEAR_Z = 8;
export const ALLEY_FAR_Z = -15;
const WALL_LENGTH = ALLEY_NEAR_Z - ALLEY_FAR_Z;
const WALL_CENTER_Z = (ALLEY_NEAR_Z + ALLEY_FAR_Z) / 2;
const FACE_RIGHT = [0, Math.PI / 2, 0];
const FACE_LEFT = [0, -Math.PI / 2, 0];
const NEON_WIDTH = 0.62 * NEON_ASPECT;

const leftWallU = (z) => WALL_LENGTH / 2 - (z - WALL_CENTER_Z);

function Alley({ c }) {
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
    brickColor: c.brickColor,
    brickColor2: c.brickColor2,
    mortarColor: c.mortarColor,
    brickScale: c.brickScale,
    grime: c.wallGrime,
    wetness: c.wallWetness,
  };
  const wallY = c.alleyWallHeight / 2;
  const { alleyLeftX: leftX, alleyRightX: rightX } = c;

  return (
    <group>
      <BrickWall
        {...bricks}
        position={[leftX, wallY, WALL_CENTER_Z]}
        rotation={FACE_RIGHT}
        graffiti={graffiti}
      />
      <BrickWall
        {...bricks}
        position={[rightX, wallY, WALL_CENTER_Z]}
        rotation={FACE_LEFT}
        seed={3}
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

      <BackGlow
        z={ALLEY_FAR_Z + 0.5}
        width={rightX - leftX}
        color={c.backGlowColor}
        intensity={c.backGlowIntensity}
        lightIntensity={c.backLightIntensity}
      />

      <AlleyProps
        leftX={leftX}
        rightX={rightX}
        wallHeight={c.alleyWallHeight}
        fenceZ={c.fenceZ}
        dumpsterZ={c.dumpsterZ}
        dumpsterRotY={c.dumpsterRotY}
      />
    </group>
  );
}

export default memo(Alley);
