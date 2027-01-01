/* eslint-disable camelcase */
import {
  abs,
  clamp,
  cross,
  dot,
  float,
  fwidth,
  length,
  mix,
  mx_fractal_noise_float,
  mx_noise_float,
  normalLocal,
  normalView,
  positionLocal,
  positionView,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

// Screen-space procedural height -> view-space normal perturbation.
export function bumpNormal(height) {
  const dpdx = positionView.dFdx();
  const dpdy = positionView.dFdy();
  const r1 = cross(dpdy, normalView);
  const r2 = cross(normalView, dpdx);
  const det = dot(dpdx, r1);
  const grad = r1.mul(height.dFdx()).add(r2.mul(height.dFdy())).mul(det.sign());
  return normalView.mul(abs(det)).sub(grad).normalize();
}

// Helper: rotate a 2D point by angle (radians) using precomputed cos/sin.
function rot2(p, c, s) {
  return vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c)));
}

// Thin zero-crossing hairline scratch band masked into organic patches.
function scratchLayer(p2, c, s, freqAlong, freqAcross, patchFreq, width, off) {
  const rp = rot2(p2, c, s);
  const n = mx_noise_float(
    vec2(rp.x.mul(freqAlong).add(off), rp.y.mul(freqAcross).sub(off * 0.7))
  );
  const line = smoothstep(width, 0, abs(n));
  const mask = smoothstep(
    0.18,
    0.58,
    mx_noise_float(p2.mul(patchFreq).add(vec2(off * 1.9, off * -1.3)))
  );
  return line.mul(mask);
}

export function createTrayUniforms() {
  return {
    steelTint: uniform(new THREE.Color('#cfd5dc')),
    scratchIntensity: uniform(0.85),
    wearIntensity: uniform(0.65),
    brushStrength: uniform(0.8),
    smudgeIntensity: uniform(0.55),
    tableColor: uniform(new THREE.Color('#13161b')),
  };
}

// Pro-level brushed & scarred hospital/autopsy stainless-steel tray shader:
// - Anisotropic-feel directional brushing along the tray's long X axis
// - Four rotated families of scalpel & bone-scrape hairline scratches
//   concentrated in the central work basin
// - Faint circular steel-wool scouring swirl micro-marks
// - Oily fingerprints, sterilization water spots, and recessed fillet patina
// - Burnished bright specular rolled outer lip
export function createStainlessTrayMaterial(u) {
  const p = positionLocal;
  const n = normalLocal;
  const p2 = vec2(p.x, p.z);

  // Fade ultra-fine brushing softly when camera pulls far away to stop shimmer.
  const fineFade = smoothstep(0.06, 0.012, fwidth(p.z));

  // Center working zone mask (strongest scrapes/scratches in the inner basin).
  const centerDist = length(vec2(p.x.div(3.7), p.z.div(2.35)));
  const workZone = smoothstep(1.18, 0.35, centerDist);

  // Rolled lip & inner fillet masks derived from tray geometry height & normal.
  const isLip = smoothstep(0.32, 0.44, p.y);
  const isFillet = smoothstep(0.14, 0.01, p.y)
    .mul(smoothstep(0.82, 0.25, abs(n.y)))
    .mul(smoothstep(0.5, 0.98, centerDist));
  const isGroove = smoothstep(-0.004, -0.017, p.y);

  // 1. Directional brushed stainless grain along X (silky & firefly-free).
  const brushMacro = mx_noise_float(
    vec3(p.x.mul(0.65), p.z.mul(18), p.y.mul(12))
  );
  const brushFine = mx_noise_float(
    vec3(p.x.mul(1.8), p.z.mul(72), p.y.mul(36))
  ).mul(fineFade);
  const brush = brushMacro
    .mul(0.52)
    .add(brushFine.mul(0.48))
    .mul(u.brushStrength);

  // 2. Four rotated scalpel & bone-scrape scratch families across the basin.
  const s1 = scratchLayer(p2, 0.94, 0.34, 0.95, 7.5, 0.62, 0.026, 1.7);
  const s2 = scratchLayer(p2, 0.62, -0.78, 1.25, 10.5, 0.82, 0.022, 5.3);
  const s3 = scratchLayer(p2, 0.24, 0.97, 1.6, 12.5, 0.98, 0.019, 9.1);
  // Deep heavy bone-drag gouges concentrated near the center basin.
  const gouge = scratchLayer(p2, 0.87, -0.49, 0.72, 5.2, 0.48, 0.025, 13.4).mul(
    workZone
  );
  const scratches = clamp(
    s1.mul(0.6).add(s2.mul(0.55)).add(s3.mul(0.48)).add(gouge.mul(1.0)),
    0,
    1
  )
    .mul(u.scratchIntensity)
    .mul(mix(float(0.32), float(1.0), workZone));

  // 3. Soft circular steel-wool scouring swirls.
  const swirlCenter = p2.sub(vec2(0.55, -0.25));
  const swirlR = length(swirlCenter);
  const swirl = smoothstep(
    0.055,
    0,
    abs(mx_noise_float(vec2(swirlR.mul(16), swirlCenter.x.mul(1.2))))
  )
    .mul(
      smoothstep(0.2, 0.68, mx_noise_float(p2.mul(0.85).add(vec2(4.2, 2.1))))
    )
    .mul(0.22)
    .mul(u.wearIntensity)
    .mul(workZone);

  // 4. Oily fingerprints & soft mottled sterilization mineral haze.
  const smudgeWarp = mx_fractal_noise_float(
    vec3(p.x.mul(0.75), p.z.mul(0.75), 2.3),
    3
  );
  const smudge = smoothstep(
    0.16,
    0.66,
    mx_noise_float(p2.mul(1.1).add(vec2(smudgeWarp.mul(0.75))))
  ).mul(u.smudgeIntensity);

  // Soft cloudy mineral deposit patches (no harsh oval rings).
  const waterRing = smoothstep(
    0.34,
    0.72,
    mx_fractal_noise_float(vec3(p.x.mul(1.5), p.z.mul(1.5), 4.1), 3)
  )
    .mul(workZone)
    .mul(u.wearIntensity)
    .mul(0.32);

  // Subtle autoclave tonal speckling (albedo/roughness only, zero bump fireflies).
  const pits = smoothstep(0.68, 0.88, mx_noise_float(p2.mul(16))).mul(
    u.wearIntensity
  );

  // Combine surface color: authentic 316L brushed stainless steel.
  const stainTint = vec3(0.76, 0.73, 0.67);
  const darkPatina = vec3(0.34, 0.35, 0.36);
  const freshSteel = vec3(0.95, 0.97, 1.0);

  let col = u.steelTint.mul(float(0.92).add(brush.mul(0.08)));
  col = mix(col, col.mul(stainTint), smudge.mul(0.18).add(waterRing.mul(0.24)));
  col = mix(
    col,
    darkPatina,
    isFillet.mul(0.28).add(isGroove.mul(0.24)).mul(u.wearIntensity)
  );
  col = mix(col, darkPatina, pits.mul(0.14));
  col = mix(
    col,
    freshSteel,
    clamp(scratches.mul(0.45).add(swirl.mul(0.2)), 0, 0.52)
  );
  col = mix(col, freshSteel, isLip.mul(0.1));

  // Roughness: silky brushed stainless (0.28..0.40); fresh scratches glint
  // sharply (~0.10); rolled lip is burnished (~0.17); smudges dull to ~0.52.
  let rough = float(0.32).add(brush.mul(0.095));
  rough = rough.add(smudge.mul(0.2)).add(waterRing.mul(0.16));
  rough = rough.add(
    isFillet.mul(0.15).add(isGroove.mul(0.12)).mul(u.wearIntensity)
  );
  rough = mix(rough, float(0.17), isLip.mul(0.62));
  rough = mix(
    rough,
    float(0.1),
    clamp(scratches.mul(0.85).add(swirl.mul(0.4)), 0, 0.88)
  );
  rough = clamp(rough, 0.09, 0.68);

  // Metalness stays genuinely metallic (~0.92) except inside organic smudges/patina.
  const metal = clamp(
    float(0.93)
      .sub(smudge.mul(0.12))
      .sub(waterRing.mul(0.18))
      .sub(isFillet.mul(0.12).mul(u.wearIntensity)),
    0.62,
    0.96
  );

  // Smooth, low-frequency micro-bump only (zero pixel fireflies!).
  const bumpDamp = mix(
    float(0.18),
    float(1.0),
    smoothstep(0.55, 0.94, abs(n.y))
  );
  const height = brushMacro
    .mul(0.00055)
    .sub(scratches.mul(0.0016))
    .mul(bumpDamp);

  const material = new THREE.MeshPhysicalNodeMaterial({
    envMapIntensity: 0.92,
  });
  material.colorNode = col;
  material.roughnessNode = rough;
  material.metalnessNode = metal;
  // Subtle oily/moisture film clearcoat only over smudge patches.
  material.clearcoatNode = smudge.mul(0.28);
  material.clearcoatRoughnessNode = float(0.24);
  material.normalNode = bumpNormal(height);
  return material;
}

// Matte dark slate clinical exam table underneath the stainless-steel tray.
export function createExamTableMaterial(u) {
  const p = positionLocal;
  const p2 = vec2(p.x, p.z);
  const grain = mx_fractal_noise_float(
    vec3(p.x.mul(1.4), p.z.mul(1.4), 0.5),
    3
  );
  const fine = mx_noise_float(p2.mul(24));
  // Subtle dark contact vignette directly under the tray footprint.
  const dist = length(vec2(p.x.div(5.2), p.z.div(3.8)));
  const ao = smoothstep(0.55, 1.35, dist);
  const radialFade = smoothstep(14.5, 4.8, length(p2));

  const col = u.tableColor
    .mul(float(0.84).add(grain.mul(0.14)).add(fine.mul(0.04)))
    .mul(mix(float(0.42), float(1.0), ao))
    .mul(mix(float(0.35), float(1.0), radialFade));

  const material = new THREE.MeshStandardNodeMaterial({
    envMapIntensity: 0.45,
  });
  material.colorNode = col;
  material.roughnessNode = clamp(float(0.86).add(grain.mul(0.08)), 0.72, 0.96);
  material.metalnessNode = float(0.04);
  return material;
}
