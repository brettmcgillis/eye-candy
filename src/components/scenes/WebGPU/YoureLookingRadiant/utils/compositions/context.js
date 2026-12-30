import { mulberry32 } from '@utils/noise2d';

export const TAU = Math.PI * 2;

export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// What every composition is handed each frame. `rand` is reseeded per frame,
// so a layout drawn from it in a fixed order is the same every frame.
export default function createContext({ aspect, config, palette, span, time }) {
  const strength = config.lightStrength;

  const ink = (i, k) => {
    const c = palette[((i % palette.length) + palette.length) % palette.length];
    const s = k * strength;
    return [c.r * s, c.g * s, c.b * s];
  };

  return {
    aspect,
    c: config,
    density: config.compositionDensity,
    edgeX: (side, radius) => side * (aspect / 2 + radius + 0.015),
    edgeY: (side, radius) => side * (0.5 + radius + 0.015),
    halfW: aspect / 2,
    ink,
    mixInk(i, j, f, k) {
      const a = ink(i, k);
      const b = ink(j, k);
      return [
        a[0] + (b[0] - a[0]) * f,
        a[1] + (b[1] - a[1]) * f,
        a[2] + (b[2] - a[2]) * f,
      ];
    },
    rand: mulberry32(config.seed),
    reach: span / 2,
    scale: config.compositionScale,
    shape: config.compositionShape,
    t: time * config.compositionSpeed,
    white: (k) => [k * strength, k * strength, k * strength],
  };
}
