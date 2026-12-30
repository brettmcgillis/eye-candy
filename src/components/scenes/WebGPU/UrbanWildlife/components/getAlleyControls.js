import { folder } from 'leva';

import { GRAFFITI_FONTS } from '../hooks/useGraffitiTexture';

const C = { collapsed: true };
const WALL_TEXTURES = ['brick', 'brickDark', 'paintedBrick'];
const RAT_ROUTES = ['rightWall', 'leftWall', 'crossing', 'gate'];

const range = (p, key, label, min, max, step) => ({
  [key]: { value: p[key], min, max, step, label },
});
const color = (p, key, label) => ({ [key]: { value: p[key], label } });

export const ALLEY_KEYS = [
  'alleyEnabled',
  'alleyLeftX',
  'alleyRightX',
  'alleyWallHeight',
  'wallTexture',
  'wallTexture2',
  'wallTint',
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
  'streetLightColor',
  'fenceZ',
  'gateAngle',
  'dumpsterZ',
  'dumpsterRotY',
  'dumpsterLidLeft',
  'dumpsterLidRight',
  'ratCam',
  'ratCamRoute',
  'viewerLight',
  'viewerLightColor',
  'story',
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
            wallTexture: {
              value: p.wallTexture,
              options: WALL_TEXTURES,
              label: 'Left Wall',
            },
            wallTexture2: {
              value: p.wallTexture2,
              options: WALL_TEXTURES,
              label: 'Right Wall',
            },
            ...color(p, 'wallTint', 'Tint'),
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
        Street: folder(
          {
            ...color(p, 'backGlowColor', 'Sky Glow'),
            ...range(p, 'backGlowIntensity', 'Sky Level', 0, 4, 0.01),
            ...color(p, 'streetLightColor', 'Street Lamp'),
            ...range(p, 'backLightIntensity', 'Lamp Light', 0, 200, 0.5),
            ...range(p, 'fenceZ', 'Fence Z', -14, -3, 0.05),
            ...range(p, 'gateAngle', 'Gate Open', 0, 2.2, 0.01),
          },
          C
        ),
        'Rat Cam': folder(
          {
            ratCam: { value: p.ratCam, label: 'Follow Rat' },
            ratCamRoute: {
              value: p.ratCamRoute,
              options: RAT_ROUTES,
              label: 'Rat',
            },
          },
          C
        ),
        Story: folder({ story: { value: p.story, label: 'Play Story' } }, C),
        Viewer: folder(
          {
            ...range(p, 'viewerLight', 'Flashlight', 0, 30, 0.1),
            viewerLightColor: { value: p.viewerLightColor, label: 'Color' },
          },
          C
        ),
        Dumpster: folder(
          {
            ...range(p, 'dumpsterZ', 'Along Wall', -12, 6, 0.05),
            ...range(p, 'dumpsterRotY', 'Rotate Y', -Math.PI, Math.PI, 0.05),
            ...range(p, 'dumpsterLidLeft', 'Left Lid', -2, 2, 0.01),
            ...range(p, 'dumpsterLidRight', 'Right Lid', -2, 2, 0.01),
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
