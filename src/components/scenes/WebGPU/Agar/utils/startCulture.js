import { buildPatternField, isPatternLayout } from '@modules/agarPatterns';
import { createPatternUploader } from '@modules/agarPatternsRender';

import { portraitSites, portraits } from './portraits';
import { drift, inoculations, shallows, sporeSites } from './speciesPalette';

export default function startCulture(
  n,
  a,
  uniforms,
  seeds,
  empty,
  init,
  scatter
) {
  const {
    lifecycle,
    bolts,
    boltGrowth,
    seed: seedValue,
    tick,
    scraped,
    replace,
    active,
    stroke,
    radius,
    count,
  } = uniforms;
  let uploader;
  function reset(gl, seed, layout, blank, patternOptions) {
    const life = layout === 'spores';
    lifecycle.value = Number(life);
    bolts.value = 0;
    boltGrowth.value = Number(!blank && layout === 'turboflex-grow');
    seedValue.value = seed;
    tick.value = 0;
    scraped.value = Number(!blank && layout === 'scraped');
    replace.value = 1;
    active.value = 0;
    if (blank) {
      gl.compute(empty);
      gl.compute(scatter);
      return false;
    }
    if (isPatternLayout(layout)) {
      const field = buildPatternField(layout, {
        n,
        seed,
        message: patternOptions?.message,
        messageSpecies: patternOptions?.messageSpecies,
      });
      uploader ??= createPatternUploader(n, a);
      uploader.upload(gl, field);
      if (field.enableSlime && field.physarumOrigins.length) {
        bolts.value = 1;
        count.value = field.physarumOrigins.length;
        field.physarumOrigins.forEach(([x, y, r], i) =>
          seeds[i].set(x, y, r, 0)
        );
        active.value = 0.85;
      }
      gl.compute(scatter);
      return field.enableSlime;
    }
    const portrait = portraits.includes(layout);
    const layouts = { drift, shallows, spores: sporeSites };
    const layoutSites = portrait
      ? portraitSites
      : (layouts[layout] ?? inoculations);
    const sites = layoutSites(seed, layout);
    const origin = life ? sites.pop() : sites.find(([, , r]) => r < 0.036);
    sites.forEach((point, i) => seeds[i].fromArray(point));
    count.value = sites.length;
    const [x, y] = origin ?? [0.5, 0.5];
    const web = layout === 'network';
    stroke.value.set(0, 0, web ? 0.5 : x, web ? 0.5 : y);
    radius.value = web ? 0.36 : 0.092;
    active.value = web ? 1 : 0.11;
    if (layout === 'shallows') {
      stroke.value.set(0, 0, 0.51, 0.48);
      radius.value = 0.052;
      active.value = 0.038;
    }
    if (portrait) {
      stroke.value.set(0, 0, 0.5, 0.5);
      radius.value = 0.215;
      active.value = layout === 'gold' ? 0.57 : 0;
    }
    if (life) {
      radius.value = 0.005;
      active.value = 0.072;
    }
    gl.compute(init);
    gl.compute(scatter);
    return active.value > 0;
  }
  return { reset, dispose: () => uploader?.dispose() };
}
