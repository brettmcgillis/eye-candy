import { useMemo } from 'react';

import * as THREE from 'three';

const probe = new THREE.Vector3();
const jitter = (i) => {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function nearestU(curve, [x, z]) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i <= 400; i += 1) {
    curve.getPointAt(i / 400, probe);
    const d = (probe.x - x) ** 2 + (probe.z - z) ** 2;
    if (d < bestD) [best, bestD] = [i / 400, d];
  }
  return best;
}

function resolveStops(route, curve, length) {
  return route.stops.flatMap((stop, i) => {
    const mark = typeof stop === 'object';
    const u = mark ? nearestU(curve, stop.at) : stop;
    const pause = mark
      ? stop.pause
      : route.pauseTime * (0.6 + jitter(i + route.name.length));
    const entry = { pause, face: mark ? (stop.face ?? null) : null, mark };
    const at = [{ ...entry, s: u * length }];
    if (route.open) at.push({ ...entry, s: (2 - u) * length });
    return at;
  });
}

export function useCurve(points, open) {
  return useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      !open,
      'centripetal'
    );
    curve.arcLengthDivisions = 400;
    const length = curve.getLength();
    return { curve, length, cycle: open ? length * 2 : length };
  }, [points, open]);
}

export function useStops(route, curve, length) {
  return useMemo(
    () => resolveStops(route, curve, length),
    [route, curve, length]
  );
}

export function pathPoint(s, length, open) {
  if (!open || s <= length) return { u: s / length, back: false };
  return { u: 2 - s / length, back: true };
}
