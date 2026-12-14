import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { CameraRig } from '@modules/cameraRig';

import { SURVEILLANCE_SHOT_LABELS } from '../presets/presets';
import transformSpline from '../utils/splineTransform';
import Stage from './Stage';

const ORBIT_CONTROLS_PROPS = { dampingFactor: 0.08, enableDamping: true };

const PresetView = memo(function PresetView({ config }) {
  const [storeSpace, setStoreSpace] = useState(null);
  const [activeShotLabel, setActiveShotLabel] = useState(
    () => config.surveillanceCameraLabel
  );

  useEffect(() => {
    setActiveShotLabel(config.surveillanceCameraLabel);
  }, [config.surveillanceCameraLabel]);

  const handleShotChange = useCallback((shotId) => {
    const label = SURVEILLANCE_SHOT_LABELS[shotId];
    if (label) setActiveShotLabel(label);
  }, []);

  const transformMatrix = storeSpace?.storeLocalToWorldMatrix ?? null;
  const speed = config.storeScale * 2;

  const cameraConfig = useMemo(
    () => ({
      autoFit: config.cameraAutoFit,
      far: config.cameraFar,
      fixed: config.cameraFixed,
      mode: config.cameraMode,
      near: config.cameraNear,
      operator: { liftSpeed: speed, moveSpeed: speed },
      orbit: config.cameraOrbit,
      spline: transformSpline(config.cameraSpline, transformMatrix),
    }),
    [
      config.cameraAutoFit,
      config.cameraFar,
      config.cameraFixed,
      config.cameraMode,
      config.cameraNear,
      config.cameraOrbit,
      config.cameraSpline,
      speed,
      transformMatrix,
    ]
  );

  return (
    <>
      <CameraRig
        apiRef={config.cameraApiRef}
        camera={cameraConfig}
        onShotChange={handleShotChange}
        orbitControlsProps={ORBIT_CONTROLS_PROPS}
      />
      <Stage
        cameraLabel={activeShotLabel}
        config={config}
        onStoreSpaceChange={setStoreSpace}
      />
    </>
  );
});

export default PresetView;
