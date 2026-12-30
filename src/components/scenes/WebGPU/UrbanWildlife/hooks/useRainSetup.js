import { useMemo } from 'react';

import { ALLEY_FAR_Z, ALLEY_NEAR_Z } from '../components/Alley';
import { STREET_DEPTH } from '../components/alley/CrossStreet';

const OPEN_RAIN_BOUNDS = [[-6, -10], [6, 8], 7];

export default function useRainSetup(config, alley) {
  const rainBounds = useMemo(
    () =>
      alley.alleyEnabled
        ? [
            [alley.alleyLeftX - 2, ALLEY_FAR_Z - STREET_DEPTH],
            [alley.alleyRightX + 2, ALLEY_NEAR_Z],
            alley.alleyWallHeight,
          ]
        : OPEN_RAIN_BOUNDS,
    [alley]
  );

  const rainLights = useMemo(() => {
    const lights = [
      {
        position: [config.streetlightX, config.lampHeight, config.streetlightZ],
        color: config.lampColor,
        strength: 1.4,
        reach: 5,
      },
    ];
    if (alley.alleyEnabled) {
      lights.push(
        {
          position: [alley.alleyLeftX + 1.3, alley.neonY, alley.neonZ],
          color: alley.neonColor,
          strength: 1,
          reach: 2.6,
        },
        {
          position: [alley.alleyLeftX + 0.4, 2.4, alley.doorZ],
          color: alley.doorLightColor,
          strength: 1,
          reach: 3.2,
        },
        {
          position: [5.2, 6.5, ALLEY_FAR_Z - STREET_DEPTH + 3.6],
          color: alley.streetLightColor,
          strength: 0.8,
          reach: 7,
        }
      );
    }
    return lights;
  }, [
    alley,
    config.streetlightX,
    config.lampHeight,
    config.streetlightZ,
    config.lampColor,
  ]);

  return { rainBounds, rainLights };
}
