import React, { memo, useEffect, useMemo } from 'react';

import { EffectComposer } from '@react-three/postprocessing';

import { Effect } from 'postprocessing';
import * as THREE from 'three';

const N64_FRAGMENT = /* glsl */ `
  uniform float virtualHeight;
  uniform float colorLevels;
  uniform float viBlur;
  uniform float scanlineStrength;
  uniform float vignetteStrength;

  // 4x4 ordered Bayer matrix matching N64 RDP framebuffer dithering.
  float bayer4x4(vec2 p) {
    vec2 c = mod(floor(p), 4.0);
    int idx = int(c.x) + int(c.y) * 4;
    float m = 0.0;
    if (idx == 0) m = 0.0;
    else if (idx == 1) m = 8.0;
    else if (idx == 2) m = 2.0;
    else if (idx == 3) m = 10.0;
    else if (idx == 4) m = 12.0;
    else if (idx == 5) m = 4.0;
    else if (idx == 6) m = 14.0;
    else if (idx == 7) m = 6.0;
    else if (idx == 8) m = 3.0;
    else if (idx == 9) m = 11.0;
    else if (idx == 10) m = 1.0;
    else if (idx == 11) m = 9.0;
    else if (idx == 12) m = 15.0;
    else if (idx == 13) m = 7.0;
    else if (idx == 14) m = 13.0;
    else m = 5.0;
    return (m + 0.5) / 16.0 - 0.5;
  }

  // N64 3-point bilinear-style sample on the low-res virtual pixel grid.
  vec4 sampleN64(vec2 uv, vec2 vRes) {
    vec2 coord = uv * vRes - 0.5;
    vec2 base = floor(coord);
    vec2 f = fract(coord);

    vec2 uv00 = (base + 0.5) / vRes;
    vec2 uv10 = (base + vec2(1.5, 0.5)) / vRes;
    vec2 uv01 = (base + vec2(0.5, 1.5)) / vRes;
    vec2 uv11 = (base + vec2(1.5, 1.5)) / vRes;

    vec4 c00 = texture2D(inputBuffer, uv00);
    vec4 c10 = texture2D(inputBuffer, uv10);
    vec4 c01 = texture2D(inputBuffer, uv01);
    vec4 c11 = texture2D(inputBuffer, uv11);

    // 3-point triangle interpolation (classic N64 RDP texture/VI feel).
    if (f.x + f.y <= 1.0) {
      return c00 + f.x * (c10 - c00) + f.y * (c01 - c00);
    }
    vec2 inv = 1.0 - f;
    return c11 + inv.x * (c01 - c11) + inv.y * (c10 - c11);
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    float aspect = resolution.x / max(resolution.y, 1.0);
    vec2 vRes = vec2(max(1.0, floor(virtualHeight * aspect + 0.5)), virtualHeight);

    // Soft VI horizontal anti-alias blend across adjacent virtual pixels.
    vec4 center = sampleN64(uv, vRes);
    vec2 hStep = vec2(0.5 / vRes.x, 0.0);
    vec4 left = sampleN64(uv - hStep, vRes);
    vec4 right = sampleN64(uv + hStep, vRes);
    vec3 col = mix(center.rgb, (left.rgb + center.rgb * 2.0 + right.rgb) * 0.25, viBlur);

    // 15-bit (5-5-5) RGB quantization with virtual-pixel ordered Bayer dither.
    float dither = bayer4x4(uv * vRes);
    col = floor(clamp(col, 0.0, 1.0) * colorLevels + dither + 0.5) / colorLevels;

    // Subtle 240p/270p CRT scanline modulation.
    float scan = sin(uv.y * vRes.y * 3.14159265 * 2.0) * 0.5 + 0.5;
    col *= 1.0 - scanlineStrength * (1.0 - scan);

    // Gentle warm CRT edge vignette.
    vec2 centered = uv * 2.0 - 1.0;
    float vig = 1.0 - dot(centered, centered) * vignetteStrength;
    col *= clamp(vig, 0.72, 1.0);

    outputColor = vec4(col, inputColor.a);
  }
`;

class N64VideoEffectImpl extends Effect {
  constructor({
    virtualHeight = 270,
    colorLevels = 31,
    viBlur = 0.55,
    scanlineStrength = 0.035,
    vignetteStrength = 0.12,
  } = {}) {
    super('N64VideoEffect', N64_FRAGMENT, {
      uniforms: new Map([
        ['virtualHeight', new THREE.Uniform(virtualHeight)],
        ['colorLevels', new THREE.Uniform(colorLevels)],
        ['viBlur', new THREE.Uniform(viBlur)],
        ['scanlineStrength', new THREE.Uniform(scanlineStrength)],
        ['vignetteStrength', new THREE.Uniform(vignetteStrength)],
      ]),
    });
  }
}

/**
 * N64 Video Interface (VI) post-processing pass, mounted only while
 * DumpsterFire64 arcade modes or title screen are active.
 */
export default memo(function N64Post() {
  const effect = useMemo(() => new N64VideoEffectImpl(), []);

  useEffect(() => () => effect.dispose(), [effect]);

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <primitive object={effect} />
    </EffectComposer>
  );
});
