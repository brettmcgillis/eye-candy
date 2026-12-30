import React, { Suspense, useEffect, useMemo } from 'react';

import { Environment } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';

import { controlsFor } from '@modules/cumulus';

import ClayFront from './ClayFront';
import ClaySky from './ClaySky';
import CumulusSubject from './CumulusSubject';
import usePerformance from './usePerformance';

function Ready({ onReady }) {
  const get = useThree((state) => state.get);
  useEffect(() => {
    onReady?.(get());
  }, [get, onReady]);
  return null;
}
export default function CumulusStage({
  config,
  onReady,
  subjectRef,
  transparent = false,
}) {
  const performed = usePerformance(config);
  const c = useMemo(() => controlsFor(performed), [performed]);
  return (
    <>
      {!transparent && <color attach="background" args={[c.backgroundColor]} />}
      {!transparent && c.claymation && <ClaySky controls={c} />}
      <ambientLight name="clay-ambient" intensity={c.ambientIntensity} />
      <pointLight
        name="clay-point"
        position={[c.plPosition.x, c.plPosition.y, c.plPosition.z]}
        decay={c.plDecay}
        distance={c.plDistance}
        intensity={c.plIntensity}
        castShadow={c.plCastShadow}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={4}
        shadow-camera-near={0.5}
        shadow-camera-far={25}
      />
      {c.spotlightEnabled && (
        <spotLight
          name="clay-spot"
          position={[
            c.spotlightPosition.x,
            c.spotlightPosition.y,
            c.spotlightPosition.z,
          ]}
          angle={c.spotlightAngle}
          penumbra={c.spotlightPenumbra}
          intensity={c.spotlightIntensity}
          color={c.spotlightColor}
          castShadow={c.spotlightCastShadow}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
          shadow-radius={4}
          shadow-camera-near={0.5}
          shadow-camera-far={25}
        />
      )}
      <ClayFront controls={c} transparent={transparent} />
      <Suspense fallback={null}>
        <group ref={subjectRef}>
          <CumulusSubject controls={c} />
        </group>
        {c.environmentIntensity > 0 && (
          <Environment
            preset="studio"
            environmentIntensity={c.environmentIntensity}
          />
        )}
        <Ready onReady={onReady} />
      </Suspense>
      {c.bloomEnabled && (
        <EffectComposer disableNormalPass multisampling={0}>
          <Bloom
            intensity={c.bloomIntensity}
            luminanceThreshold={c.bloomLuminanceThreshold}
            luminanceSmoothing={c.bloomLuminanceSmoothing}
            mipmapBlur
            radius={c.bloomRadius}
          />
        </EffectComposer>
      )}
    </>
  );
}
