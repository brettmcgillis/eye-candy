import { Vector3 } from 'three';

const shared = `
uniform float uFrontMode, uFrontAt, uFrontScreen, uFrontBand, uFrontLip, uFrontNoise;
uniform vec3 uFrontDir;
varying vec3 vFrontPos;
varying vec4 vFrontClip;
float frontHash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}
float frontNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(frontHash(i), frontHash(i + vec3(1, 0, 0)), f.x),
        mix(frontHash(i + vec3(0, 1, 0)), frontHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(frontHash(i + vec3(0, 0, 1)), frontHash(i + vec3(1, 0, 1)), f.x),
        mix(frontHash(i + vec3(0, 1, 1)), frontHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float frontWorld(vec3 p) {
  return dot(p, uFrontDir) + (frontNoise(p * 4.5) - 0.5) * 2.0 * uFrontNoise - uFrontAt;
}
`;

const vertexLip = `
{
  mat4 frontModel = modelMatrix;
  #ifdef USE_INSTANCING
    frontModel = modelMatrix * instanceMatrix;
  #endif
  if (uFrontMode > 0.5 && uFrontScreen < 0.5) {
    float x = (frontWorld((frontModel * vec4(transformed, 1.0)).xyz) + uFrontBand) / uFrontBand;
    transformed += normalize(normal) * uFrontLip * exp(-x * x * 2.0)
      / max(length(frontModel[0].xyz), 0.0001);
  }
  vFrontPos = (frontModel * vec4(transformed, 1.0)).xyz;
}
`;

const fragmentCut = `
  float frontD = 0.0;
  if (uFrontMode != 0.0) {
    vec2 ndc = vFrontClip.xy / vFrontClip.w;
    frontD = uFrontScreen > 0.5
      ? ndc.y + (frontNoise(vec3(ndc * vec2(3.0, 5.0), 0.0)) - 0.5) * 2.0 * uFrontNoise - uFrontAt
      : frontWorld(vFrontPos);
    if (uFrontMode > 0.5 && frontD > 0.0) discard;
    if (uFrontMode < -0.5 && frontD < 0.0) discard;
  }
`;

// A rolled edge: a lit crest just behind the front, a crease on it, and the
// shadow it throws onto the surface it has not reached yet.
const fragmentEdge = `
  if (uFrontMode > 0.5) {
    float crest = (frontD + uFrontBand) / uFrontBand;
    float crease = frontD / (uFrontBand * 0.3);
    gl_FragColor.rgb *= 1.0 + 0.22 * exp(-crest * crest * 3.0) - 0.3 * exp(-crease * crease);
  } else if (uFrontMode < -0.5) {
    float shade = frontD / uFrontBand;
    gl_FragColor.rgb *= 1.0 - 0.35 * exp(-shade * shade);
  }
`;

export default function patchFront(material) {
  if (material.userData.front) return material.userData.front;
  const uniforms = {
    uFrontMode: { value: 0 },
    uFrontAt: { value: 0 },
    uFrontDir: { value: new Vector3(1, 0, 0) },
    uFrontScreen: { value: 0 },
    uFrontBand: { value: 0.14 },
    uFrontLip: { value: 0.05 },
    uFrontNoise: { value: 0.14 },
  };
  const compile = material.onBeforeCompile;
  // Read before the hook is replaced: the default key is the hook's source.
  const key = material.customProgramCacheKey();
  Object.assign(material, {
    onBeforeCompile(shader, renderer) {
      compile.call(this, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      Object.assign(shader, {
        vertexShader: shader.vertexShader
          .replace('#include <common>', `#include <common>\n${shared}`)
          .replace(
            '#include <project_vertex>',
            `${vertexLip}\n#include <project_vertex>\nvFrontClip = gl_Position;`
          ),
        fragmentShader: shader.fragmentShader
          .replace('#include <common>', `#include <common>\n${shared}`)
          .replace('void main() {', `void main() {\n${fragmentCut}`)
          .replace(
            '#include <dithering_fragment>',
            `#include <dithering_fragment>\n${fragmentEdge}`
          ),
      });
    },
    customProgramCacheKey: () => `${key}-front`,
    needsUpdate: true,
  });
  Object.assign(material.userData, { front: uniforms });
  return uniforms;
}
