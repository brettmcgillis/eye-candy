import React, { useMemo, useRef } from 'react';

import { useFrame } from '@react-three/fiber';

import { CameraRig } from '@modules/cameraRig';
import Bloom from '@postprocessing/WebGPU/bloom/Bloom';

import Alley from './components/Alley';
import PosedRaccoon from './components/PosedRaccoon';
import Rain from './components/Rain';
import Streetlight from './components/Streetlight';
import TrashScene from './components/TrashScene';
import WetGround from './components/WetGround';
import { ALLEY_KEYS, RAIN_KEYS } from './components/getAlleyControls';
import useRainSetup from './hooks/useRainSetup';
import useSceneControls from './hooks/useSceneControls';
import useStablePick from './hooks/useStablePick';
import useStoryCast from './hooks/useStoryCast';
import { createSplashes } from './utils/alley/splashes';
import createStory from './utils/story';

// The sodium-vapor lamp inside the streetlight head, with a subtle flicker.
const LampLight = React.memo(function LampLight({
  position,
  color,
  intensity,
  distance,
  decay,
  flicker,
}) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    const noise =
      Math.sin(t * 13.1) * 0.5 +
      Math.sin(t * 27.7 + 1.7) * 0.3 +
      Math.sin(t * 6.3 + 3.1) * 0.2;
    ref.current.intensity = intensity * (1 + noise * flicker);
  });
  return (
    <pointLight
      ref={ref}
      position={position}
      color={color}
      intensity={intensity}
      distance={distance}
      decay={decay}
      castShadow
      shadow-mapSize={[1024, 1024]}
      shadow-bias={-0.0015}
    />
  );
});

export default function UrbanWildlife() {
  const config = useSceneControls();
  const alley = useStablePick(config, ALLEY_KEYS);
  const rain = useStablePick(config, RAIN_KEYS);

  const { rainBounds, rainLights } = useRainSetup(config, alley);
  const splashes = useMemo(createSplashes, []);
  const story = useMemo(createStory, []);
  const { cast, fade } = useStoryCast(alley.story, config, story);

  const gunTransform = useMemo(
    () => ({
      scale: config.gunScale,
      posX: config.gunPosX,
      posY: config.gunPosY,
      posZ: config.gunPosZ,
      rotX: config.gunRotX,
      rotY: config.gunRotY,
      rotZ: config.gunRotZ,
    }),
    [
      config.gunScale,
      config.gunPosX,
      config.gunPosY,
      config.gunPosZ,
      config.gunRotX,
      config.gunRotY,
      config.gunRotZ,
    ]
  );

  const knifeTransform = useMemo(
    () => ({
      scale: config.knifeScale,
      posX: config.knifePosX,
      posY: config.knifePosY,
      posZ: config.knifePosZ,
      rotX: config.knifeRotX,
      rotY: config.knifeRotY,
      rotZ: config.knifeRotZ,
    }),
    [
      config.knifeScale,
      config.knifePosX,
      config.knifePosY,
      config.knifePosZ,
      config.knifeRotX,
      config.knifeRotY,
      config.knifeRotZ,
    ]
  );

  const trashCans = useMemo(
    () =>
      [1, 2, 3, 4].reduce((acc, i) => {
        acc[`t${i}`] = {
          position: [
            config[`t${i}PosX`],
            config[`t${i}PosY`],
            config[`t${i}PosZ`],
          ],
          rotation: [
            config[`t${i}RotX`],
            config[`t${i}RotY`],
            config[`t${i}RotZ`],
          ],
        };
        return acc;
      }, {}),
    [config]
  );

  const raccoons = useMemo(
    () =>
      [1, 2, 3].map((i) => ({
        key: i,
        pose: cast[`r${i}Pose`],
        position: [cast[`r${i}X`], 0, cast[`r${i}Z`]],
        rotationY: cast[`r${i}RotY`],
        scale: cast[`r${i}Scale`],
        weapon: cast[`r${i}Weapon`],
        weaponHand: cast[`r${i}WeaponHand`],
        reach: cast[`r${i}Reach`],
      })),
    [cast]
  );

  return (
    <>
      <CameraRig camera={config.camera} />

      <color attach="background" args={[config.bgColor]} />
      <fog
        attach="fog"
        args={[config.fogColor, config.fogNear, config.fogFar]}
      />

      <ambientLight
        intensity={config.ambientIntensity}
        color={config.ambientColor}
      />
      {/* Cool moonlight fill from above-left */}
      <directionalLight
        position={[-6, 8, -4]}
        intensity={config.moonIntensity}
        color={config.moonColor}
      />
      <LampLight
        position={[config.streetlightX, config.lampHeight, config.streetlightZ]}
        color={config.lampColor}
        intensity={config.lampIntensity}
        distance={config.lampDistance}
        decay={config.lampDecay}
        flicker={config.lampFlicker}
      />

      <WetGround
        asphaltColor={config.asphaltColor}
        puddleColor={config.puddleColor}
        puddleScale={config.puddleScale}
        puddleAmount={config.puddleAmount}
        texScale={config.texScale}
        reflectStrength={config.reflectStrength}
        reflectTint={config.reflectTint}
        rippleScale={config.rippleScale}
        rippleStrength={config.rippleStrength}
        rippleSpeed={config.rippleSpeed}
        roughDry={config.roughDry}
        roughWet={config.roughWet}
        size={alley.alleyEnabled ? 80 : 44}
        splashes={alley.alleyEnabled ? splashes : null}
      />

      <Streetlight
        position={[config.streetlightX, 0, config.streetlightZ]}
        scale={config.streetlightScale}
        glassColor={config.glassColor}
        glassEmissive={config.glassEmissive}
        showBase={config.showBase}
      />

      {config.showTrash && <TrashScene cans={trashCans} />}

      {alley.alleyEnabled && (
        <Alley c={alley} splashes={splashes} story={story} />
      )}
      {rain.rainEnabled && (
        <Rain
          count={rain.rainCount}
          speed={rain.rainSpeed}
          length={rain.rainLength}
          opacity={rain.rainOpacity}
          color={rain.rainColor}
          bounds={rainBounds}
          lights={rainLights}
        />
      )}

      {raccoons.map((r) => (
        <group
          key={r.key}
          position={r.position}
          rotation={[0, r.rotationY, 0]}
          scale={r.scale}
        >
          <PosedRaccoon
            pose={r.pose}
            animate={cast.animatePoses}
            weapon={r.weapon}
            weaponHand={r.weaponHand}
            reach={r.reach}
            fade={fade}
            phase={r.key * 1.7}
            gunTransform={gunTransform}
            knifeTransform={knifeTransform}
          />
        </group>
      ))}

      {config.bloomEnabled && (
        <Bloom
          threshold={config.bloomThreshold}
          strength={config.bloomStrength}
          radius={config.bloomRadius}
        />
      )}
    </>
  );
}
