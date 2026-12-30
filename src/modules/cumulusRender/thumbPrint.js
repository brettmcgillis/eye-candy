import { useEffect, useMemo } from 'react';

import { useFrame } from '@react-three/fiber';

import { Matrix3, TextureLoader, Vector3, Vector4 } from 'three';

import { performancePress, thumbPress } from '@modules/cumulus';

import { joltAt } from './Jolt';
import { momentTime, performanceTime, posed, ramp } from './clayMoments';
import printUrl from './thumbprint.png';
import { TAP_HOLD, tapNow } from './useSkullTap';

const PRESS_AT = [-0.1, 0.83, 0.71];
const DEPTH = 0.05;
const UP = new Vector3(0, 1, 0);
const side = new Vector3();
const top = new Vector3();

// World to the pad's own axes: across it, up it, and out along `normal`.
function facePad(basis, normal) {
  side.crossVectors(UP, normal);
  if (side.lengthSq() < 0.001) side.set(1, 0, 0);
  side.normalize();
  top.crossVectors(normal, side);
  basis.set(...side.toArray(), ...top.toArray(), ...normal.toArray());
}

// Uniforms for an invisible thumb pressing the forehead: xyz where, w how deep.
export default function useThumbPrint(controls) {
  const uniforms = useMemo(
    () => ({
      uThumb: { value: new Vector4(...PRESS_AT, 0) },
      uThumbBasis: { value: new Matrix3() },
      uThumbMap: { value: new TextureLoader().load(printUrl) },
    }),
    []
  );
  useEffect(() => () => uniforms.uThumbMap.value.dispose(), [uniforms]);
  useFrame(({ clock }) => {
    const tap = tapNow(controls, posed(clock.elapsedTime));
    if (tap) {
      const { depth } = thumbPress(tap.since, TAP_HOLD);
      const { x, y, z } = tap.point;
      facePad(uniforms.uThumbBasis.value, tap.normal);
      uniforms.uThumb.value.set(x, y, z, DEPTH * depth);
      return;
    }
    uniforms.uThumbBasis.value.identity();
    const t = momentTime(controls, 'thumbprint', clock);
    let depth = 0;
    if (t !== null) {
      const spring = Math.max(0, t - 2.6);
      const release = Math.exp(-spring * 2.2) * Math.cos(spring * 8);
      depth = DEPTH * ramp(t, 0.5, 1.0) * release * (1 - ramp(t, 3.5, 3.9));
    }
    const performing = performanceTime(controls, clock);
    if (performing !== null) depth = DEPTH * performancePress(performing).depth;
    const jolt = joltAt(controls, clock);
    const { x, y, z } = controls.skullPosition ?? { x: 0, y: 0, z: 0 };
    uniforms.uThumb.value.set(
      PRESS_AT[0] + x + jolt[0],
      PRESS_AT[1] + y + jolt[1],
      PRESS_AT[2] + z + jolt[2],
      depth
    );
  });
  return uniforms;
}

const shared = `
uniform vec4 uThumb;
uniform mat3 uThumbBasis;
varying vec4 vThumb;
`;

// The pad is an ellipse leaning the way a right thumb lands.
const pad = `
vec2 thumbPad(vec3 away) {
  vec2 p = mat2(0.906, 0.423, -0.423, 0.906) * away.xy;
  return p / vec2(0.23, 0.33);
}
`;

// The dent also tilts the normal, or it would not catch any light.
const press = `
{
  vec3 world = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vec3 away = world - uThumb.xyz;
  vec3 onPad = uThumbBasis * away;
  float r = length(vec3(thumbPad(onPad), onPad.z / 0.33));
  float dent = 1.0 - smoothstep(0.55, 1.1, r);
  float lip = exp(-pow((r - 1.2) / 0.18, 2.0));
  float slopeX = clamp((r - 0.55) / 0.55, 0.0, 1.0);
  float slope = (6.0 * slopeX * (1.0 - slopeX) / 0.55
    - 0.45 * lip * 2.0 * (r - 1.2) / 0.0324) * uThumb.w / 0.28;
  transformed += normalize(normal) * (0.45 * lip - dent) * uThumb.w
    / max(length(modelMatrix[0].xyz), 0.001);
  vec3 n = normalize(mat3(modelMatrix) * objectNormal);
  vec3 radial = away / max(length(away), 0.0001);
  vec3 tangent = radial - n * dot(radial, n);
  vNormal = normalize((viewMatrix * vec4(n - tangent * slope, 0.0)).xyz);
  vThumb = vec4(onPad, uThumb.w);
}
`;

const ridgeFn = `
uniform sampler2D uThumbMap;
`;

const groove = `
float thumbInk = 0.0;
{
  vec2 p = thumbPad(vThumb.xyz);
  float inside = (1.0 - smoothstep(0.82, 1.02, length(p)))
    * clamp(vThumb.w / 0.02, 0.0, 1.0);
  // The image holds the print as dark ridges on white.
  thumbInk = (1.0 - texture2D(uThumbMap, p * 0.5 + 0.5).r) * inside;
  float height = -thumbInk * 0.012;
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  normal = normalize(abs(det) * normal
    - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2));
}
`;

export function addThumbPrint(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms);
  Object.assign(shader, {
    vertexShader: shader.vertexShader
      .replace('#include <common>', `#include <common>\n${shared}${pad}`)
      .replace(
        '#include <project_vertex>',
        `${press}\n#include <project_vertex>`
      ),
    fragmentShader: shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${shared}${pad}${ridgeFn}`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `${groove}\n#include <lights_physical_fragment>`
      )
      .replace(
        '#include <dithering_fragment>',
        `gl_FragColor.rgb *= 1.0 - 0.2 * thumbInk;\n#include <dithering_fragment>`
      ),
  });
}
