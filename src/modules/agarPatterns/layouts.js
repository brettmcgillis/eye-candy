import {
  MARK_FIT,
  fbm2d,
  rasterizeMarkLayers,
  rasterizeTurboFlex,
} from './rasterize';
import { sampleOrderedStrokePoints } from './strokePlayer';

// Species channel indices matching Agar's mass vec4 + Physarum bed.w:
//   0 = Velvet Penicillium (sage/cream velvet, white when young)
//   1 = Pleated Biofilm (warm fleshy folded peach/tan)
//   2 = Black Aspergillus (deep velvet charcoal-black)
//   3 = Crimson Yeast (glossy wet scarlet-red)
//   4 = Golden Physarum (glowing yellow slime veins in bed.w)
export const SPECIES = {
  PENICILLIUM: 0,
  BIOFILM: 1,
  ASPERGILLUS: 2,
  YEAST: 3,
  PHYSARUM: 4,
};

export const PATTERN_LAYOUT_IDS = [
  'bret-inner',
  'reversal-inner',
  'bret-dual',
  'reversal-dual',
  'turboflex',
  'bret-grow',
  'reversal-grow',
  'turboflex-grow',
  'bret-scraped',
  'reversal-scraped',
  'bret-scrape-live',
  'reversal-scrape-live',
  'bret-streak-live',
  'reversal-streak-live',
];

const PATTERN_SET = new Set(PATTERN_LAYOUT_IDS);

export function isPatternLayout(layout) {
  return PATTERN_SET.has(layout);
}

// Choreography metadata for layouts that drive the virtual inoculating loop.
export function getLayoutChoreography(layout) {
  if (layout === 'bret-scrape-live') {
    return { mode: 'scrape', logo: 'bret', tool: 5, radiusScale: 1.04 };
  }
  if (layout === 'reversal-scrape-live') {
    return { mode: 'scrape', logo: 'reversal', tool: 5, radiusScale: 1.06 };
  }
  if (layout === 'bret-streak-live') {
    return {
      mode: 'streak',
      logo: 'bret',
      tool: SPECIES.PENICILLIUM,
      radiusScale: 0.72,
    };
  }
  if (layout === 'reversal-streak-live') {
    return {
      mode: 'streak',
      logo: 'reversal',
      tool: SPECIES.PENICILLIUM,
      radiusScale: 0.75,
    };
  }
  return null;
}

function clamp(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function dishFalloff(u, v) {
  const d = Math.hypot(u - 0.5, v - 0.5);
  return 1 - smoothstep(0.478, 0.496, d);
}

/* eslint-disable no-bitwise */
function cellHash(ix, iy, seed) {
  let h =
    Math.imul(ix | 0, 374761393) ^
    Math.imul(iy | 0, 668265263) ^
    Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/* eslint-enable no-bitwise */

// Organic jittered-cell droplet mask in [0, 1] (zero grid-line artifacts).
function organicDroplet(u, v, freq, radiusFrac, seed) {
  const gx = u * freq;
  const gy = v * freq;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  let best = 0;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const cx = ix + dx;
      const cy = iy + dy;
      const h1 = cellHash(cx, cy, seed);
      const h2 = cellHash(cx, cy, seed + 137);
      const h3 = cellHash(cx, cy, seed + 293);
      if (h3 >= 0.22) {
        const px = cx + 0.08 + h1 * 0.84;
        const py = cy + 0.08 + h2 * 0.84;
        const d = Math.hypot(gx - px, gy - py);
        const r = radiusFrac * (0.65 + 0.7 * h3);
        if (d < r) {
          const val = 1 - d / r;
          if (val > best) best = val;
        }
      }
    }
  }
  return best;
}

/* eslint-disable no-param-reassign */
// Write a mature multi-species background lawn covering the whole dish.
// Used as the starting canvas for pre-scraped and live-scraped Bret/Reversal.
function fillLushLawn(mass, bed, signal, n, seed) {
  const sites = [
    [0.36, 0.52, 0.34, SPECIES.PENICILLIUM],
    [0.67, 0.62, 0.29, SPECIES.BIOFILM],
    [0.62, 0.31, 0.27, SPECIES.ASPERGILLUS],
    [0.29, 0.28, 0.25, SPECIES.PENICILLIUM],
    [0.5, 0.8, 0.22, SPECIES.YEAST],
    [0.22, 0.72, 0.24, SPECIES.ASPERGILLUS],
    [0.79, 0.48, 0.24, SPECIES.PENICILLIUM],
    [0.48, 0.19, 0.23, SPECIES.BIOFILM],
  ];
  const angle = ((seed % 360) * Math.PI) / 180;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const rotSites = sites.map(([sx, sy, r, sp]) => {
    const dx = sx - 0.5;
    const dy = sy - 0.5;
    return [0.5 + dx * ca - dy * sa, 0.5 + dx * sa + dy * ca, r, sp];
  });

  for (let y = 0; y < n; y += 1) {
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x += 1) {
      const u = (x + 0.5) / n;
      const rim = dishFalloff(u, v);
      const idx = (y * n + x) * 4;
      if (rim <= 0.001) {
        bed[idx] = 0.88;
      } else {
        const warpX = (fbm2d(u + 0.13, v + 0.27, seed) - 0.5) * 0.045;
        const warpY = (fbm2d(u + 0.71, v + 0.19, seed + 29) - 0.5) * 0.045;
        const wobble = (fbm2d(u * 2.1, v * 2.1, seed + 61) - 0.5) * 0.014;
        const ages = [0, 0, 0, 0];
        for (let i = 0; i < rotSites.length; i += 1) {
          const [sx, sy, r, sp] = rotSites[i];
          const depth = Math.max(
            0,
            (r - Math.hypot(u + warpX - sx, v + warpY - sy) + wobble) * 420
          );
          if (depth > ages[sp]) ages[sp] = depth;
        }
        // Keep dominant species with subtle inter-species inhibition moat.
        let bestSp = 0;
        let bestVal = 0;
        let secondVal = 0;
        for (let s = 0; s < 4; s += 1) {
          if (ages[s] > bestVal) {
            secondVal = bestVal;
            bestVal = ages[s];
            bestSp = s;
          } else if (ages[s] > secondVal) {
            secondVal = ages[s];
          }
        }
        // Ensure complete lawn coverage everywhere inside the dish so scraping
        // reveals crisp high-contrast logo strokes across the entire mark.
        const baseAge = Math.max(32, Math.min(115, bestVal));
        const moat = secondVal > 0 ? Math.min(bestVal, secondVal) * 0.45 : 0;
        const finalAge = Math.max(12, (baseAge - moat) * rim);
        mass[idx + bestSp] = finalAge;
        signal[idx + bestSp] = Math.min(1, finalAge * 0.12);
        bed[idx] = Math.max(0.32, 0.88 - finalAge * 0.004);
      }
    }
  }
}

// Carve a crisp scraped logo trench into an existing lush lawn.
function carveLogoScrape(mass, bed, signal, n, logoId, seed) {
  const { innerSdf } = rasterizeMarkLayers(logoId, n);
  for (let y = 0; y < n; y += 1) {
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x += 1) {
      const u = (x + 0.5) / n;
      const px = y * n + x;
      const idx = px * 4;
      const jitter = (fbm2d(u * 2.6, v * 2.6, seed + 101) - 0.5) * 0.0055;
      const d = innerSdf[px] + jitter;
      const cut = smoothstep(-0.0045, 0.0045, d);
      if (cut > 0.001) {
        // Leave tiny organic micro-smears on the trench edge just like CursorTool scrape.
        const keep = 1 - smoothstep(0, 0.52, cut);
        mass[idx] *= keep;
        mass[idx + 1] *= keep;
        mass[idx + 2] *= keep;
        mass[idx + 3] *= keep;
        signal[idx] *= 1 - cut;
        signal[idx + 1] *= 1 - cut;
        signal[idx + 2] *= 1 - cut;
        signal[idx + 3] *= 1 - cut;
        bed[idx + 1] = Math.max(bed[idx + 1], cut);
      }
    }
  }
}

// Grown logo (inner-only or dual inner+outer antagonistic species).
function fillGrownMark(mass, bed, signal, n, logoId, dual, seed) {
  const { innerSdf, outerSdf } = rasterizeMarkLayers(logoId, n);
  const innerSpecies = dual ? SPECIES.ASPERGILLUS : SPECIES.PENICILLIUM;
  const outerSpecies = SPECIES.YEAST;

  for (let y = 0; y < n; y += 1) {
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x += 1) {
      const u = (x + 0.5) / n;
      const px = y * n + x;
      const idx = px * 4;
      const rim = dishFalloff(u, v);
      const edgeNoise = (fbm2d(u * 2.4, v * 2.4, seed + 13) - 0.5) * 0.008;
      const dIn = innerSdf[px] + edgeNoise;
      const dOut = outerSdf[px] + edgeNoise * 1.25;

      // Lean nutrient outside the logo so the grown mark holds its silhouette
      // even when the live simulation continues gently evolving.
      let nutrient = 0.05;
      if (dIn > 0) {
        const mound = clamp(dIn * 2100, 3, 96) * rim;
        mass[idx + innerSpecies] = mound;
        signal[idx + innerSpecies] = Math.min(1, mound * 0.12);
        nutrient = Math.max(0.35, 0.88 - mound * 0.004);
      } else if (dual && dOut > 0) {
        // Biological zone of inhibition cleft between Aspergillus inner & Crimson outer.
        const cleft = smoothstep(-0.0055, -0.001, dIn);
        const outerDepth = Math.min(dOut, -dIn - 0.0012);
        if (outerDepth > 0) {
          const mound =
            clamp(outerDepth * 1950, 3, 72) * (1 - cleft * 0.85) * rim;
          mass[idx + outerSpecies] = mound;
          signal[idx + outerSpecies] = Math.min(1, mound * 0.12);
          nutrient = Math.max(0.35, 0.88 - mound * 0.004);
        }
      }
      bed[idx] = nutrient;
    }
  }
}

// Grown TurboFlex using all 5 Agar native cultures.
function fillTurboFlex(mass, bed, signal, n, seed, timelapse = false) {
  const tf = rasterizeTurboFlex(n);
  const { classes, solidSdf, boltSdf } = tf;
  const origins = [];
  // The rim must be wider than a Physarum step, including on the 512 grid.
  const rimWidth = 0.005 + 1 / n;

  // For timelapse mode, place crisp spore dots across each class zone so the
  // colonies visibly bloom outward and coalesce along the nutrient template.
  for (let y = 0; y < n; y += 1) {
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x += 1) {
      const u = (x + 0.5) / n;
      const px = y * n + x;
      const idx = px * 4;
      const rim = dishFalloff(u, v);
      const cls = classes[px];
      const noise = fbm2d(u * 3.1, v * 3.1, seed + 47);

      if (boltSdf[px] < 0 && boltSdf[px] >= -rimWidth) {
        bed[idx + 2] = 1;
      } else if (!cls || rim <= 0.001) {
        // Lean outside agar so timelapse growth stays tightly true to TurboFlex.
        bed[idx] = timelapse ? 0.03 : 0.06;
      } else if (cls === 6) {
        const sd = boltSdf[px];
        // Inscribed discs keep the initial scatter inside even the narrow zigzags.
        const band = Math.floor(v * 42) * 2 + Number(u >= 0.5);
        const radius = sd - 0.75 / n;
        if (radius > (origins[band]?.[2] ?? 0)) origins[band] = [u, v, radius];
        bed[idx] = timelapse ? 1.35 : 1.18;
        if (timelapse) {
          // Seed initial lightning spark at the skull junction; agents crawl down bolts.
          const spark = v > 0.37 && sd > 0.004 && noise > 0.58 ? 0.55 : 0;
          bed[idx + 3] = spark;
        } else {
          // Rich glowing golden slime network filling both bolts with organic veining.
          const veinTex =
            0.58 + 0.42 * Math.sin((u * 42 + noise * 4) * Math.PI);
          const edge = smoothstep(0, 0.006, sd + (noise - 0.5) * 0.004);
          bed[idx + 3] = clamp(edge * veinTex * rim, 0, 1);
        }
      } else {
        const sd = solidSdf[px];
        // Map TurboFlex semantic classes to Agar species & age targets.
        let sp = SPECIES.PENICILLIUM;
        let targetAge = 11;
        if (cls === 1) {
          sp = SPECIES.PENICILLIUM;
          targetAge = 9 + noise * 4.5;
        } else if (cls === 2) {
          sp = SPECIES.PENICILLIUM;
          targetAge = 19 + noise * 7;
        } else if (cls === 3) {
          sp = SPECIES.ASPERGILLUS;
          targetAge = 56 + noise * 34;
        } else if (cls === 4) {
          sp = SPECIES.BIOFILM;
          targetAge = 34 + noise * 34;
        } else if (cls === 5) {
          sp = SPECIES.YEAST;
          targetAge = 24 + noise * 22;
        }

        if (timelapse) {
          // Nutrient-rich blueprint + organic jittered spore droplets balanced
          // against species growth rates so skull, arms, and shades bloom in sync.
          bed[idx] = 1.08;
          const drop = organicDroplet(
            u,
            v,
            cls === 3 ? 34 : 26,
            cls === 3 ? 0.24 : 0.28,
            seed + cls * 19
          );
          if (drop > 0.12 && sd > 0.001) {
            let baseSeed = 3.4;
            if (cls === 4 || cls === 5) baseSeed = 4.4;
            else if (cls === 3) baseSeed = 2.8;
            mass[idx + sp] = drop * baseSeed * rim;
            signal[idx + sp] = 0.12;
          }
        } else {
          const edge = smoothstep(-0.002, 0.007, sd + (noise - 0.5) * 0.004);
          const age = Math.max(2.5, targetAge * (0.45 + 0.55 * edge)) * rim;
          mass[idx + sp] = age;
          signal[idx + sp] = Math.min(1, age * 0.12);
          bed[idx] = Math.max(0.36, 0.9 - age * 0.004);
        }
      }
    }
  }

  return origins.filter(Boolean);
}

// Timelapse inoculation: nutrient-patterned agar inside the mark + tiny spore
// nuclei staggered along the hand-drawn stroke order so growth ripples along
// the calligraphy!
function fillTimelapseMark(mass, bed, signal, n, logoId, dual, seed) {
  const { innerSdf, outerSdf } = rasterizeMarkLayers(logoId, n);
  const innerSpecies = dual ? SPECIES.ASPERGILLUS : SPECIES.PENICILLIUM;
  const outerSpecies = SPECIES.YEAST;

  // 1. Lay down nutrient template: lush food inside logo, lean food outside.
  for (let y = 0; y < n; y += 1) {
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x += 1) {
      const u = (x + 0.5) / n;
      const px = y * n + x;
      const idx = px * 4;
      const jitter = (fbm2d(u * 2.5, v * 2.5, seed + 19) - 0.5) * 0.007;
      const d = (dual ? outerSdf[px] : innerSdf[px]) + jitter;
      const inside = smoothstep(-0.006, 0.006, d);
      bed[idx] = 0.02 + inside * 1.12;
    }
  }

  // 2. Drop tiny staggered spore nuclei along the hand-drawn stroke path!
  const waypoints = sampleOrderedStrokePoints(logoId, MARK_FIT[logoId]);
  const stride = Math.max(1, Math.floor(waypoints.length / 64));
  for (let i = 0; i < waypoints.length; i += stride) {
    const wp = waypoints[i];
    // Earlier strokes start slightly stronger so the logo blooms in drawing order!
    const headStart = 1.4 + (1 - wp.t) * 4.2;
    const dotR = Math.max(0.0055, wp.r * 0.38);
    const x0 = Math.max(0, Math.floor((wp.u - dotR) * n));
    const x1 = Math.min(n - 1, Math.ceil((wp.u + dotR) * n));
    const y0 = Math.max(0, Math.floor((wp.v - dotR) * n));
    const y1 = Math.min(n - 1, Math.ceil((wp.v + dotR) * n));
    for (let y = y0; y <= y1; y += 1) {
      const v = (y + 0.5) / n;
      for (let x = x0; x <= x1; x += 1) {
        const u = (x + 0.5) / n;
        const dist = Math.hypot(u - wp.u, v - wp.v);
        if (dist < dotR) {
          const px = y * n + x;
          const idx = px * 4;
          const fall = 1 - dist / dotR;
          const age = fall * headStart;
          if (age > mass[idx + innerSpecies]) {
            mass[idx + innerSpecies] = age;
            signal[idx + innerSpecies] = Math.min(1, age * 0.12);
          }
        }
      }
    }
  }

  // 3. In dual mode, also plant organic Crimson Yeast droplets in the outer halo band.
  if (dual) {
    for (let y = 0; y < n; y += 1) {
      const v = (y + 0.5) / n;
      for (let x = 0; x < n; x += 1) {
        const u = (x + 0.5) / n;
        const px = y * n + x;
        if (innerSdf[px] <= -0.005 && outerSdf[px] >= 0.006) {
          const drop = organicDroplet(u, v, 28, 0.26, seed + 73);
          if (drop > 0.15) {
            const idx = px * 4;
            const age = drop * 3.8;
            if (age > mass[idx + outerSpecies]) {
              mass[idx + outerSpecies] = age;
              signal[idx + outerSpecies] = Math.min(1, age * 0.12);
            }
          }
        }
      }
    }
  }
}

// Bare nutrient-templated dish ready for live hand-drawn streaking choreography.
function fillStreakCanvas(bed, n, logoId, seed) {
  const { innerSdf } = rasterizeMarkLayers(logoId, n);
  for (let y = 0; y < n; y += 1) {
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x += 1) {
      const u = (x + 0.5) / n;
      const px = y * n + x;
      const jitter = (fbm2d(u * 2.4, v * 2.4, seed + 37) - 0.5) * 0.008;
      const inside = smoothstep(-0.009, 0.007, innerSdf[px] + jitter);
      bed[px * 4] = 0.03 + inside * 1.15;
    }
  }
}

// Synthesize the initial (mass, bed, signal) Float32 RGBA planes for any logo layout.
export function buildPatternField(layout, { n = 512, seed = 184 } = {}) {
  const mass = new Float32Array(n * n * 4);
  const bed = new Float32Array(n * n * 4);
  const signal = new Float32Array(n * n * 4);
  let physarumOrigins = [];
  let enableSlime = false;

  switch (layout) {
    case 'bret-inner':
      fillGrownMark(mass, bed, signal, n, 'bret', false, seed);
      break;
    case 'reversal-inner':
      fillGrownMark(mass, bed, signal, n, 'reversal', false, seed);
      break;
    case 'bret-dual':
      fillGrownMark(mass, bed, signal, n, 'bret', true, seed);
      break;
    case 'reversal-dual':
      fillGrownMark(mass, bed, signal, n, 'reversal', true, seed);
      break;
    case 'turboflex':
      physarumOrigins = fillTurboFlex(mass, bed, signal, n, seed, false);
      enableSlime = true;
      break;
    case 'bret-grow':
      fillTimelapseMark(mass, bed, signal, n, 'bret', true, seed);
      break;
    case 'reversal-grow':
      fillTimelapseMark(mass, bed, signal, n, 'reversal', true, seed);
      break;
    case 'turboflex-grow':
      physarumOrigins = fillTurboFlex(mass, bed, signal, n, seed, true);
      enableSlime = true;
      break;
    case 'bret-scraped':
      fillLushLawn(mass, bed, signal, n, seed);
      carveLogoScrape(mass, bed, signal, n, 'bret', seed);
      break;
    case 'reversal-scraped':
      fillLushLawn(mass, bed, signal, n, seed);
      carveLogoScrape(mass, bed, signal, n, 'reversal', seed);
      break;
    case 'bret-scrape-live':
    case 'reversal-scrape-live':
      fillLushLawn(mass, bed, signal, n, seed);
      break;
    case 'bret-streak-live':
      fillStreakCanvas(bed, n, 'bret', seed);
      break;
    case 'reversal-streak-live':
      fillStreakCanvas(bed, n, 'reversal', seed);
      break;
    default:
      throw new Error(`Unsupported agar pattern layout: ${layout}`);
  }

  return {
    layout,
    n,
    mass,
    bed,
    signal,
    physarumOrigins,
    enableSlime,
    choreography: getLayoutChoreography(layout),
  };
}
