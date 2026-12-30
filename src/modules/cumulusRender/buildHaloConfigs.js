import getColorsInRange from '@utils/colors';
import {
  getPaletteStops,
  rgbToHex,
  samplePaletteColors,
} from '@utils/gradientPalette';

function ringGradientColors(controls) {
  const stops = getPaletteStops(controls.ringsPalette);
  if (!stops) {
    return getColorsInRange(
      controls.ringsStart,
      controls.ringsEnd,
      controls.ringsSteps
    );
  }
  return samplePaletteColors(
    stops,
    controls.ringsSteps,
    controls.ringsPaletteExact
  ).map(rgbToHex);
}

export function buildRingsConfig(controls) {
  const width = controls.ringsOuterRadius - controls.ringsInnerRadius;

  if (controls.ringsStyle === 'gradient') {
    const gradientColors = ringGradientColors(controls).map((value) => ({
      width: width / controls.ringsSteps,
      color: value,
    }));

    return { innerRadius: controls.ringsInnerRadius, rings: gradientColors };
  }

  const stops = getPaletteStops(controls.ringsSetPalette);
  const [edge, stripe, inset, first, second] = stops
    ? samplePaletteColors(stops, 5, controls.ringsPaletteExact).map(rgbToHex)
    : [
        controls.ringsSilver,
        controls.ringsBlack,
        controls.ringsWhite,
        controls.ringsBlue,
        controls.ringsLightblue,
      ];
  const colors = [
    { width: controls.ringsLg, color: edge },
    { width: controls.ringsSm, color: stripe },
    { width: controls.ringsMed, color: inset },
    { width: controls.ringsXl, color: stripe },
    { width: controls.ringsXl, color: first },
    { width: controls.ringsXl, color: second },
    { width: controls.ringsSm, color: stripe },
    { width: controls.ringsLg, color: edge },
  ];

  const totalWidthRatio = colors.reduce((total, ring) => total + ring.width, 0);
  const rings = colors.map((ring) => ({
    ...ring,
    width: Math.round((ring.width / totalWidthRatio) * width * 100) / 100,
  }));

  return { innerRadius: controls.ringsInnerRadius, rings };
}

export function buildNetworkConfig(controls) {
  return {
    shape: 'ring',
    innerDiameter: 3,
    outerDiameter: 7,
    height: 0.2,
    networkWidth: 7,
    networkHeight: 3,
    networkDepth: 7,
    particleCount: controls.networkParticleCount,
    maxParticleCount: 1000,
    minConnections: 1,
    maxConnections: 8,
    minDistance: 0.2,
    maxDistance: controls.networkMaxDistance,
    pointColor: controls.networkPointColor,
    lineColor: controls.networkLineColor,
    pointSize: controls.networkPointSize,
    pointBlending: 'normal',
    pointsToneMapped: false,
    pointsTransparent: true,
    pointsOpacity: 1,
    lineWidth: 1,
    linesToneMapped: false,
    linesTransparent: true,
    linesOpacity: 1,
    lineBlending: 'normal',
    timeScale: controls.networkTimeScale,
    angularSpeed: controls.networkAngularSpeed,
    radialSpeed: 1,
    verticalSpeed: 1,
    systemRotation: 1,
  };
}
