import { folder } from 'leva';

import { GRAFFITI_FONTS } from '../hooks/useGraffitiTexture';

const C = { collapsed: true };

const range = (p, key, label, min, max, step) => ({
  [key]: { value: p[key], min, max, step, label },
});
const color = (p, key, label) => ({ [key]: { value: p[key], label } });

export const ALLEY_KEYS = [
  'alleyEnabled',
  'alleyLeftX',
  'alleyRightX',
  'alleyWallHeight',
  'brickColor',
  'brickColor2',
  'mortarColor',
  'brickScale',
  'wallGrime',
  'wallWetness',
  'graffitiText',
  'graffitiFont',
  'graffitiFill',
  'graffitiFill2',
  'graffitiOutline',
  'graffitiHighlight',
  'graffitiSeed',
  'graffitiZ',
  'graffitiY',
  'graffitiWidth',
  'graffitiOpacity',
  'neonText',
  'neonColor',
  'neonColor2',
  'neonIntensity',
  'neonLight',
  'neonFlicker',
  'neonY',
  'neonZ',
  'doorZ',
  'doorLightColor',
  'doorLightIntensity',
  'windowColor',
  'backGlowColor',
  'backGlowIntensity',
  'backLightIntensity',
  'fenceZ',
  'dumpsterZ',
  'dumpsterRotY',
];

export const RAIN_KEYS = [
  'rainEnabled',
  'rainCount',
  'rainSpeed',
  'rainLength',
  'rainOpacity',
  'rainColor',
];

export default function getAlleyControls(p) {
  return {
    Alley: folder(
      {
        alleyEnabled: { value: p.alleyEnabled, label: 'Enabled' },
        ...range(p, 'alleyLeftX', 'Left Wall X', -8, -1, 0.05),
        ...range(p, 'alleyRightX', 'Right Wall X', 1, 8, 0.05),
        ...range(p, 'alleyWallHeight', 'Wall Height', 3, 14, 0.1),
        Bricks: folder(
          {
            ...color(p, 'brickColor', 'Brick'),
            ...color(p, 'brickColor2', 'Brick 2'),
            ...color(p, 'mortarColor', 'Mortar'),
            ...range(p, 'brickScale', 'Brick Scale', 0.5, 3, 0.05),
            ...range(p, 'wallGrime', 'Grime', 0, 1, 0.01),
            ...range(p, 'wallWetness', 'Wetness', 0, 1, 0.01),
          },
          C
        ),
        Graffiti: folder(
          {
            graffitiText: { value: p.graffitiText, label: 'Text (\\n)' },
            graffitiFont: {
              value: p.graffitiFont,
              options: Object.keys(GRAFFITI_FONTS),
              label: 'Font',
            },
            ...color(p, 'graffitiFill', 'Fill Top'),
            ...color(p, 'graffitiFill2', 'Fill Bottom'),
            ...color(p, 'graffitiOutline', 'Outline'),
            ...color(p, 'graffitiHighlight', 'Highlight'),
            ...range(p, 'graffitiSeed', 'Drip Seed', 0, 99, 1),
            ...range(p, 'graffitiZ', 'Along Wall', -12, 7, 0.05),
            ...range(p, 'graffitiY', 'Height', 0.5, 6, 0.05),
            ...range(p, 'graffitiWidth', 'Width', 1, 8, 0.05),
            ...range(p, 'graffitiOpacity', 'Opacity', 0, 1, 0.01),
          },
          C
        ),
        Neon: folder(
          {
            neonText: { value: p.neonText, label: 'Text' },
            ...color(p, 'neonColor', 'Tube'),
            ...color(p, 'neonColor2', 'Border'),
            ...range(p, 'neonIntensity', 'Glow', 0, 20, 0.1),
            ...range(p, 'neonLight', 'Light', 0, 80, 0.5),
            ...range(p, 'neonFlicker', 'Flicker', 0, 1, 0.01),
            ...range(p, 'neonY', 'Height', 1.5, 6, 0.05),
            ...range(p, 'neonZ', 'Along Wall', -12, 7, 0.05),
          },
          C
        ),
        Door: folder(
          {
            ...range(p, 'doorZ', 'Along Wall', -12, 7, 0.05),
            ...color(p, 'doorLightColor', 'Bulb'),
            ...range(p, 'doorLightIntensity', 'Bulb Light', 0, 80, 0.5),
            ...color(p, 'windowColor', 'Lit Window'),
          },
          C
        ),
        'Far End': folder(
          {
            ...color(p, 'backGlowColor', 'Glow'),
            ...range(p, 'backGlowIntensity', 'Glow Level', 0, 4, 0.01),
            ...range(p, 'backLightIntensity', 'Backlight', 0, 80, 0.5),
            ...range(p, 'fenceZ', 'Fence Z', -14, -3, 0.05),
          },
          C
        ),
        Dumpster: folder(
          {
            ...range(p, 'dumpsterZ', 'Along Wall', -12, 6, 0.05),
            ...range(p, 'dumpsterRotY', 'Rotate Y', -Math.PI, Math.PI, 0.05),
          },
          C
        ),
      },
      C
    ),
    Rain: folder(
      {
        rainEnabled: { value: p.rainEnabled, label: 'Enabled' },
        ...range(p, 'rainCount', 'Drops', 500, 12000, 100),
        ...range(p, 'rainSpeed', 'Speed', 1, 20, 0.1),
        ...range(p, 'rainLength', 'Streak', 0.05, 1.2, 0.01),
        ...range(p, 'rainOpacity', 'Brightness', 0, 3, 0.01),
        ...color(p, 'rainColor', 'Ambient Tint'),
      },
      C
    ),
  };
}
