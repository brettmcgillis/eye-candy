const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const PAN_RAMP_SECONDS = 2;
const MIN_TIER_HEIGHT = 24;

function centreFor(across) {
  return Math.round(across) % 2 === 0 ? 0.5 : 0;
}

function panDistance(elapsed, speed, ramp) {
  if (elapsed <= 0 || speed === 0) return 0;
  if (ramp <= 0) return speed * elapsed;
  if (elapsed < ramp) {
    const u = elapsed / ramp;
    return speed * ramp * (u ** 3 - u ** 4 / 2);
  }
  return speed * (ramp / 2 + (elapsed - ramp));
}

// The same pan, braking to a stop over `brake` seconds once `cruise` has run,
// so the camera comes to rest on the mosaic.
function stoppingPanDistance(elapsed, speed, ramp, cruise, brake) {
  if (elapsed <= cruise || brake <= 0) {
    return panDistance(Math.min(elapsed, cruise), speed, ramp);
  }
  const s = clamp01((elapsed - cruise) / brake);
  return panDistance(cruise, speed, ramp) + speed * brake * (s - (s * s) / 2);
}

export function zoomTimeline(options) {
  const factor = options.zoomFactor;
  const levels = options.zoomLevels;
  const segments = [];
  let clock = 0;
  const push = (segment) => {
    segments.push({ ...segment, start: clock });
    clock += segment.duration;
  };

  push({
    duration: options.zoomGrowth + options.zoomIntroHold,
    from: 1,
    to: 1,
    type: 'hold',
  });
  for (let level = 1; level <= levels; level += 1) {
    push({
      duration: options.zoomTransition,
      from: factor ** (level - 1),
      to: factor ** level,
      type: 'zoom',
    });
    push({
      duration: options.zoomHold,
      from: factor ** level,
      to: factor ** level,
      type: 'hold',
    });
  }
  const last = factor ** levels;
  const panStart = clock;
  push({ duration: options.zoomPan, from: last, to: last, type: 'pan' });
  push({
    duration: options.zoomPullback,
    from: last,
    to: options.zoomPullbackAcross,
    type: 'zoom',
  });
  const end = options.zoomPullbackAcross;
  const mosaic = Boolean(options.zoomMosaic);
  const settleTime = clock;
  if (mosaic) {
    push({
      duration: options.zoomMosaicHold,
      from: end,
      to: end,
      type: 'hold',
    });
  }
  const fadeStart = clock;
  push({ duration: options.zoomFade, from: end, to: end, type: 'fade' });

  const angle = (options.zoomPanAngle * Math.PI) / 180;
  const ramp = Math.min(PAN_RAMP_SECONDS, options.zoomPan);

  function at(time) {
    const segment =
      segments.find(
        ({ duration, start }) => time >= start && time < start + duration
      ) ?? segments[segments.length - 1];
    const u = smoother(
      clamp01(
        segment.duration > 0 ? (time - segment.start) / segment.duration : 1
      )
    );
    const across = segment.from * (segment.to / segment.from) ** u;
    const centre =
      centreFor(segment.from) +
      (centreFor(segment.to) - centreFor(segment.from)) * u;
    const travelled = mosaic
      ? stoppingPanDistance(
          time - panStart,
          options.zoomPanSpeed,
          ramp,
          options.zoomPan,
          options.zoomPullback
        )
      : panDistance(time - panStart, options.zoomPanSpeed, ramp);
    return {
      across,
      cx: centre + Math.cos(angle) * travelled,
      cy: centre + Math.sin(angle) * travelled,
      fade:
        options.zoomFade > 0
          ? smoother(clamp01((time - fadeStart) / options.zoomFade))
          : 0,
    };
  }

  return { at, duration: clock, settled: mosaic ? at(settleTime) : null };
}

const zigzag = (n) => (n >= 0 ? 2 * n : -2 * n - 1);

export function cellIndex(i, j) {
  const a = zigzag(i);
  const b = zigzag(j);
  return ((a + b) * (a + b + 1)) / 2 + b;
}

export function visibleCells(camera, width, height) {
  const { across, cx, cy } = camera;
  const cellWidth = width / across;
  const cellHeight = height / across;
  const toX = (x) => Math.round((x - cx) * cellWidth + width / 2);
  const toY = (y) => Math.round((y - cy) * cellHeight + height / 2);
  const cells = [];
  const i0 = Math.floor(cx - across / 2 + 0.5);
  const i1 = Math.ceil(cx + across / 2 - 0.5);
  const j0 = Math.floor(cy - across / 2 + 0.5);
  const j1 = Math.ceil(cy + across / 2 - 0.5);
  for (let j = j0; j <= j1; j += 1) {
    for (let i = i0; i <= i1; i += 1) {
      const left = toX(i - 0.5);
      const right = toX(i + 0.5);
      const top = toY(j - 0.5);
      const bottom = toY(j + 0.5);
      if (
        right > 0 &&
        bottom > 0 &&
        left < width &&
        top < height &&
        right > left &&
        bottom > top
      ) {
        cells.push({ bottom, i, j, left, right, top });
      }
    }
  }
  return cells;
}

export function createTiers({ factor, height, width }) {
  const ratio = Math.sqrt(factor);
  const even = (value) => Math.max(2, Math.round(value / 2) * 2);
  const tiers = [];
  for (let k = 0; height / ratio ** k >= MIN_TIER_HEIGHT; k += 1) {
    const tierHeight = even(height / ratio ** k);
    tiers.push({
      height: tierHeight,
      k,
      steps: Math.min(400, Math.max(8, Math.round(tierHeight / 6))),
      width: even(width / ratio ** k),
    });
  }

  function pick(onScreenHeight) {
    const position = Math.max(
      0,
      (2 * Math.log(height / onScreenHeight)) / Math.log(factor)
    );
    const lower = Math.min(tiers.length - 1, Math.floor(position));
    const fraction = lower === tiers.length - 1 ? 0 : position - lower;
    if (fraction < 0.02) return [{ tier: tiers[lower], weight: 1 }];
    if (fraction > 0.98) return [{ tier: tiers[lower + 1], weight: 1 }];
    return [
      { tier: tiers[lower], weight: 1 - fraction },
      { tier: tiers[lower + 1], weight: fraction },
    ];
  }

  return { pick, tiers };
}

export function growthStep(tier, fraction) {
  return Math.round(clamp01(fraction) * tier.steps);
}

const GROUND_SCALE = 1 / 4;

const ANCHOR_REACH = 1.2;
const ANCHOR_STRENGTH = 0.85;

function mixHex(a, b, weight) {
  const rgb = (hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x
    .map((value, n) =>
      Math.round(value + (y[n] - value) * weight)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
}

export function groundAt(i, j, seed, kernel, anchor = null) {
  const hash = (x, y, salt) =>
    kernel.combineSeed(seed, cellIndex(x, y), salt) / 4294967296;
  const noise = (x, y, salt) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smoother(x - x0);
    const fy = smoother(y - y0);
    const top =
      hash(x0, y0, salt) + (hash(x0 + 1, y0, salt) - hash(x0, y0, salt)) * fx;
    const bottom =
      hash(x0, y0 + 1, salt) +
      (hash(x0 + 1, y0 + 1, salt) - hash(x0, y0 + 1, salt)) * fx;
    return top + (bottom - top) * fy;
  };
  const x = i * GROUND_SCALE;
  const y = j * GROUND_SCALE;
  const hue = (noise(x, y, 1) * 1.4 + (i + j) * 0.012 + 10) % 1;
  const saturation = 0.15 + noise(x, y, 2) * 0.5;
  const band = smoother(clamp01((noise(x, y, 3) - 0.3) / 0.4));
  const lightness = 0.08 + band * 0.78 + (hash(i, j, 4) - 0.5) * 0.03;
  const ground = kernel.hslToHex(hue, saturation, lightness);
  if (!anchor) return ground;
  const weight =
    ANCHOR_STRENGTH * Math.exp(-(i * i + j * j) / (2 * ANCHOR_REACH ** 2));
  return mixHex(ground, anchor, weight);
}

// Every frame's camera and the cells it shows, planned without rendering a
// thing. Each cell records the frame it first appears on, its on-screen rect
// there, and every tile (size tier and growth step) it will ever need. The
// video renders from this plan; the score is written from it.
export function planZoom(options, { height, width }) {
  const timeline = zoomTimeline(options);
  const total = Math.max(1, Math.round(timeline.duration * options.fps));
  const growthFrames = Math.max(1, options.zoomGrowth * options.fps);
  const { pick, tiers: tierList } = createTiers({
    factor: options.zoomFactor,
    height,
    width,
  });

  const cells = new Map();
  const cellAt = (rect, frame) => {
    const id = cellIndex(rect.i, rect.j);
    if (!cells.has(id)) {
      cells.set(id, {
        firstRect: rect,
        i: rect.i,
        id,
        j: rect.j,
        start: id === 0 ? 0 : frame,
        tiles: new Map(),
      });
    }
    return cells.get(id);
  };
  const layersFor = (cell, rect, frame) => {
    const growth = (frame - cell.start) / growthFrames;
    return pick(rect.bottom - rect.top).map(({ tier, weight }) => ({
      step: growthStep(tier, growth),
      tier,
      weight,
    }));
  };

  for (let frame = 0; frame < total; frame += 1) {
    const camera = timeline.at(frame / options.fps);
    visibleCells(camera, width, height).forEach((rect) => {
      const cell = cellAt(rect, frame);
      layersFor(cell, rect, frame).forEach(({ step, tier }) => {
        if (!cell.tiles.has(tier.k)) cell.tiles.set(tier.k, new Set());
        cell.tiles.get(tier.k).add(step);
      });
    });
  }

  const ordered = [...cells.values()].sort(
    (a, b) => a.start - b.start || a.id - b.id
  );
  return { cells, growthFrames, layersFor, ordered, tierList, timeline, total };
}
