import { useMemo } from 'react';

import { useFrame } from '@react-three/fiber';

import { clay } from 'claymation/kit';

const clayGrain = `
float clayHash(vec3 p) {
  uvec3 cell = floatBitsToUint(p + 128.0);
  cell ^= cell >> 16u;
  cell *= uvec3(1597334677u, 3812015801u, 2798796415u);
  uint n = cell.x ^ cell.y ^ cell.z;
  n = (n ^ (n >> 16u)) * 2246822519u;
  return float(n >> 8u) / 16777216.0;
}
`;

const claySmear = `
  vec3 stroke = o * uClayScale;
  float smearTurn = clayBoilActive * (clayHash(vec3(uClaySeed, 41.0, 53.0)) - 0.5) * 1.6;
  float sc = cos(smearTurn), ss = sin(smearTurn);
  vec2 stRot = vec2(sc * stroke.x - ss * stroke.y, ss * stroke.x + sc * stroke.y);
  float sweep = stRot.y + 0.4 * stRot.x + 0.65 * drift + 0.14 * clayNoise(stroke * 1.2);
  float line = sweep * 39.0;
  float drag = (1.0 - smoothstep(1.0, 2.8, fwidth(line))) * smoothstep(-0.45, 0.55, clayNoise(stroke * 0.8));
  smudge += 0.36 * drag * (0.18 * sin(line) + 0.11 * sin(line * 1.32 + 0.7));
`;

// The dome is textured as if it were a wall this far off, about the camera's
// distance to the halo, so its surface reads at the same size as the rings'.
export const SKY_RADIUS = 26;

function finish(color, settings, options = {}) {
  const { seed, smears, printScale, ...surface } = settings;
  const {
    bone = false,
    sky = false,
    keyShade = false,
    ...materialOptions
  } = options;
  const isSky = Boolean(sky);
  const material = clay(color, { ...surface, ...materialOptions });
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader) => {
    compile(shader);
    Object.assign(shader.uniforms, {
      uClaySeed: seed,
      uSmears: { value: smears },
      uPrintScale: { value: printScale ?? 4.5 },
    });
    if (isSky) {
      Object.assign(shader, {
        vertexShader: shader.vertexShader.replace(
          'vClayPos = position;',
          `vClayPos = normalize(position) * ${SKY_RADIUS.toFixed(1)};`
        ),
      });
    } else {
      // Measure texture and displacement in scene units without sliding the clay as parts move.
      const vertexShader = shader.vertexShader
        .replace(
          'vClayPos = position;',
          `
          float claySize = length(modelMatrix[0].xyz);
          #ifdef USE_INSTANCING
            claySize *= length(instanceMatrix[0].xyz);
          #endif
          vClayPos = position * claySize;
          #ifdef USE_INSTANCING
            vClayPos += fract(float(gl_InstanceID) * vec3(0.41, 0.73, 0.53));
          #endif`
        )
        .replace(
          'if (uClayBoil > 0.0) transformed += normal * uClayBoil * clayNoise(position * 9.0 + vec3(uClaySeed * 3.17, uClaySeed * 1.91, uClaySeed * 2.53));',
          `if (uClayBoil > 0.0) {
            vec3 clayBoilShift = vec3(uClaySeed * 3.17, uClaySeed * 1.91, uClaySeed * 2.53);
            float clayBoilWave = 0.72 * clayNoise(vClayPos * 2.3 + clayBoilShift)
                               + 0.28 * clayNoise(vClayPos * 5.6 - clayBoilShift * 1.41);
            float clayBoilLocal = min(uClayBoil, 0.065) / max(claySize, 0.001);
            transformed += normal * clayBoilLocal * clayBoilWave;
          }`
        );
      Object.assign(shader, { vertexShader });
    }

    let fragmentShader = shader.fragmentShader
      .replace(/float clayHash\(vec3 p\)\{[^}]*\}/u, clayGrain)
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uClaySeed, uClayBoil, uSmears, uPrintScale;'
      );

    fragmentShader = fragmentShader
      .replace(
        'vec3 o = p + uClayOff;',
        `float clayBoilActive = step(1e-5, uClayBoil);
        vec3 clayPoseOffset = clayBoilActive * vec3(
          clayHash(vec3(uClaySeed, 1.0, 3.0)),
          clayHash(vec3(uClaySeed, 7.0, 11.0)),
          clayHash(vec3(uClaySeed, 19.0, 29.0))
        ) * 11.0;
        vec3 o = p + uClayOff + clayPoseOffset;`
      )
      .replace('float press =', `${claySmear}float press =`)
      .replace('smudge + press', 'smudge * uSmears + press')
      .replace(
        'clayPrints(o * uClayScale * 0.9)',
        'clayPrints(o * uClayScale * 0.6)'
      )
      .replace(
        'clayHash(bestCell + 11.3) < 0.62',
        'clayHash(bestCell + 11.3) < 0.18'
      )
      .replace(
        'return (smudge * uSmears + press + pits + prints) * uClayDetail;',
        `vec3 clayBoilShiftF = vec3(uClaySeed * 3.17, uClaySeed * 1.91, uClaySeed * 2.53);
        float clayBoilRelief = (0.72 * clayNoise(p * 2.3 + clayBoilShiftF)
                              + 0.28 * clayNoise(p * 5.6 - clayBoilShiftF * 1.41)) * uClayBoil * 0.72;
        ${
          bone
            ? `float boneDentA = smoothstep(0.10, 0.82, clayNoise((p + uClayOff) * 2.0 + vec3(13.4, 7.1, 21.8)));
        float boneDentB = smoothstep(0.16, 0.85, clayNoise((p + uClayOff) * 3.4 + vec3(31.2, 19.5, 4.7)));
        float boneThumbDents = -(boneDentA * 2.6 + boneDentB * 1.35);
        return (smudge * uSmears * 0.55 + press * 0.85 + boneThumbDents + pits * 0.08 + prints * 0.72) * uClayDetail + clayBoilRelief;`
            : `return (smudge * uSmears + press + pits + prints) * uClayDetail + clayBoilRelief;`
        }`
      )
      .replace(
        'clayFbm(vClayPos * uClayScale * 0.6 + 4.0)',
        'clayFbm((vClayPos + step(1e-5, uClayBoil) * vec3(clayHash(vec3(uClaySeed, 2.0, 5.0)), clayHash(vec3(uClaySeed, 8.0, 13.0)), clayHash(vec3(uClaySeed, 21.0, 34.0))) * 7.0) * uClayScale * 0.6 + 4.0)'
      );
    if (isSky) {
      // Hardly any direct light reaches the dome, so its bumps are shaded from
      // the key light's side to show as strongly as they do on the rings.
      fragmentShader = fragmentShader.replace(
        '#include <lights_physical_fragment>',
        `diffuseColor.rgb *= clamp(
          1.0 + 0.25 * dot(normal - nonPerturbedNormal, vec3(0.45, 0.8, 0.0)),
          0.9, 1.08);
        #include <lights_physical_fragment>`
      );
      // Keeps the bump from flipping where the dome is seen at a grazing angle.
      fragmentShader = fragmentShader.replace(
        'return normalize(abs(det) * surfNorm - grad);',
        `grad /= max(1.0, length(grad) / (abs(det) * 0.78 + 1e-12));
        return normalize(abs(det) * surfNorm - grad);`
      );
    }
    if (keyShade) {
      // For pieces out at the dome, where the lamps do not reach to model them.
      fragmentShader = fragmentShader.replace(
        '#include <lights_physical_fragment>',
        `diffuseColor.rgb *= 0.55 + 0.6 * clamp(
          dot(normal, normalize(vec3(-0.45, 0.75, 0.5))), 0.0, 1.0);
        #include <lights_physical_fragment>`
      );
    }
    Object.assign(shader, { fragmentShader });
  };
  let variant = 'part';
  if (isSky) variant = 'sky';
  else if (bone) variant = 'bone';
  else if (keyShade) variant = 'shaded';
  material.customProgramCacheKey = () => `${key}-cumulus-${variant}`;
  return material;
}

export default function useClayFinish(controls, part) {
  const prefix = `clay${part}`;
  const {
    clayAmount: amount,
    [`${prefix}Scale`]: scale,
    [`${prefix}Detail`]: detail,
    [`${prefix}Prints`]: prints,
    [`${prefix}Smears`]: smears,
    [`${prefix}Grip`]: grip,
    [`${prefix}Tint`]: tint,
    [`${prefix}Shine`]: shine,
    [`${prefix}Wax`]: wax,
    [`${prefix}Boil`]: boil,
    [`${prefix}Fps`]: fps,
    [`${prefix}PrintScale`]: printScale,
  } = controls;
  const seed = useMemo(() => ({ value: 0 }), []);
  useFrame(({ clock }) => {
    seed.value = fps > 0 ? Math.floor(clock.elapsedTime * fps + 1e-6) % 997 : 0;
  });
  return useMemo(() => {
    const settings = {
      seed,
      scale,
      detail: detail * amount,
      prints,
      smears,
      printScale,
      grip: grip * amount,
      tint,
      shine,
      wax,
    };
    return (color, strength, options) =>
      finish(color, settings, { ...options, boil: strength * boil * amount });
  }, [
    seed,
    scale,
    detail,
    amount,
    prints,
    smears,
    printScale,
    grip,
    tint,
    shine,
    wax,
    boil,
  ]);
}
