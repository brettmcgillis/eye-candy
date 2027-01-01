import { LOGO_STROKES } from './bakedStrokes';
import { MARK_FIT, markToUv } from './rasterize';

// Centripetal Catmull-Rom interpolation over [x, y, radius] control points.
function sampleCatmullRom(points, samplesPerSegment = 18) {
  if (points.length < 2) return points.map((pt) => [...pt]);
  const padded = [points[0], ...points, points[points.length - 1]];
  const dense = [];
  for (let i = 1; i < padded.length - 2; i += 1) {
    const p0 = padded[i - 1];
    const p1 = padded[i];
    const p2 = padded[i + 1];
    const p3 = padded[i + 2];
    const d01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) ** 0.5 || 1e-4;
    const d12 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) ** 0.5 || 1e-4;
    const d23 = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]) ** 0.5 || 1e-4;
    const t0 = 0;
    const t1 = t0 + d01;
    const t2 = t1 + d12;
    const t3 = t2 + d23;
    const lerp3 = (a, b, ta, tb, t) => {
      const w = (t - ta) / (tb - ta);
      return [
        a[0] + (b[0] - a[0]) * w,
        a[1] + (b[1] - a[1]) * w,
        a[2] + (b[2] - a[2]) * w,
      ];
    };
    for (let s = 0; s < samplesPerSegment; s += 1) {
      const t = t1 + ((t2 - t1) * s) / samplesPerSegment;
      const a1 = lerp3(p0, p1, t0, t1, t);
      const a2 = lerp3(p1, p2, t1, t2, t);
      const a3 = lerp3(p2, p3, t2, t3, t);
      const b1 = lerp3(a1, a2, t0, t2, t);
      const b2 = lerp3(a2, a3, t1, t3, t);
      dense.push(lerp3(b1, b2, t1, t2, t));
    }
  }
  dense.push([...points[points.length - 1]]);
  return dense;
}

const smoothstep01 = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

// Build dense UV polyline with curvature-weighted hand-drawing timestamps
// so the virtual loop naturally slows into tight bends and glides on straights.
function buildTimedStroke(rawStroke, fit, radiusScale, baseSpeed) {
  const dense = sampleCatmullRom(rawStroke.points, 18).map(([x, y, r]) => {
    const [u, v] = markToUv(x, y, fit);
    return [u, v, r * fit.scale * radiusScale];
  });

  const times = new Float32Array(dense.length);
  let totalTime = 0;
  for (let i = 1; i < dense.length; i += 1) {
    const prev = dense[i - 1];
    const curr = dense[i];
    const segLen = Math.hypot(curr[0] - prev[0], curr[1] - prev[1]);
    // Measure local turning angle to ease speed around tight loops/flicks.
    let turn = 0;
    if (i > 1 && i < dense.length - 1) {
      const a = dense[i - 2];
      const c = dense[i + 1];
      const v1x = curr[0] - a[0];
      const v1y = curr[1] - a[1];
      const v2x = c[0] - prev[0];
      const v2y = c[1] - prev[1];
      const denom = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
      if (denom > 1e-6) {
        const cosA = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / denom));
        turn = Math.acos(cosA);
      }
    }
    // Slight start/end ease-in and ease-out per stroke for organic wrist inertia.
    const frac = i / (dense.length - 1);
    const endpointEase = 0.68 + 0.32 * Math.sin(frac * Math.PI);
    const curveSlow = 1 / (1 + turn * 0.85);
    const localSpeed = Math.max(0.18, baseSpeed * endpointEase * curveSlow);
    totalTime += segLen / localSpeed;
    times[i] = totalTime;
  }

  const nib = rawStroke.nib
    ? {
        angleRad: (rawStroke.nib.angleDeg * Math.PI) / 180,
        halfWidth: rawStroke.nib.halfWidth * fit.scale * radiusScale,
        halfThickness: rawStroke.nib.halfThickness * fit.scale * radiusScale,
      }
    : null;

  return {
    letter: rawStroke.letter ?? null,
    name: rawStroke.name,
    nib,
    points: dense,
    times,
    duration: totalTime,
  };
}

function sampleStrokeAt(stroke, localTime) {
  const { points, times, duration } = stroke;
  if (localTime <= 0) return points[0];
  if (localTime >= duration) return points[points.length - 1];
  let lo = 0;
  let hi = times.length - 1;
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (times[mid] <= localTime) lo = mid;
    else hi = mid;
  }
  const dt = times[hi] - times[lo] || 1e-6;
  const f = (localTime - times[lo]) / dt;
  const a = points[lo];
  const b = points[hi];
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f,
  ];
}

// Create a playable hand-drawn choreography timeline for 'bret' or 'reversal'.
// Timeline structure:
//   [leadIn] -> stroke 0 -> [lift/travel] -> stroke 1 -> ... -> [tailHold]
export function createStrokeTimeline(
  logoId,
  {
    fit = MARK_FIT[logoId],
    radiusScale = 1,
    speed = logoId === 'reversal' ? 0.42 : 0.46,
    leadIn = 0.5,
    travelDuration = 0.2,
    letterGap = 0.34,
    tailHold = 0.8,
  } = {}
) {
  const rawList = LOGO_STROKES[logoId];
  if (!rawList) throw new Error(`No stroke paths defined for logo: ${logoId}`);

  const timed = rawList.map((st) =>
    buildTimedStroke(st, fit, radiusScale, speed)
  );
  const phases = [];
  let cursor = 0;

  // Approach from dish rim to first stroke start.
  const firstPt = timed[0].points[0];
  const entryPt = [firstPt[0], Math.min(0.92, firstPt[1] + 0.14), firstPt[2]];
  phases.push({
    kind: 'travel',
    startTime: cursor,
    endTime: cursor + leadIn,
    from: entryPt,
    to: firstPt,
    strokeIndex: 0,
    strokeName: timed[0].name,
  });
  cursor += leadIn;

  timed.forEach((stroke, index) => {
    phases.push({
      kind: 'draw',
      startTime: cursor,
      endTime: cursor + stroke.duration,
      stroke,
      strokeIndex: index,
      strokeName: stroke.name,
    });
    cursor += stroke.duration;

    if (index < timed.length - 1) {
      const nextStroke = timed[index + 1];
      const endPt = stroke.points[stroke.points.length - 1];
      const nextPt = nextStroke.points[0];
      const jumpDist = Math.hypot(nextPt[0] - endPt[0], nextPt[1] - endPt[1]);
      const newLetter =
        stroke.letter &&
        nextStroke.letter &&
        stroke.letter !== nextStroke.letter;
      const isCornerPivot = !newLetter && jumpDist < 0.032;
      let gap = travelDuration * (0.7 + Math.min(1.4, jumpDist * 1.9));
      if (isCornerPivot) gap = 0.07;
      else if (newLetter) gap += letterGap;
      phases.push({
        kind: 'travel',
        pivot: isCornerPivot,
        startTime: cursor,
        endTime: cursor + gap,
        from: endPt,
        to: nextPt,
        strokeIndex: index + 1,
        strokeName: nextStroke.name,
      });
      cursor += gap;
    }
  });

  const lastStroke = timed[timed.length - 1];
  const lastPt = lastStroke.points[lastStroke.points.length - 1];
  const exitPt = [
    Math.min(0.94, lastPt[0] + 0.12),
    Math.max(0.08, lastPt[1] - 0.08),
    lastPt[2],
  ];
  phases.push({
    kind: 'exit',
    startTime: cursor,
    endTime: cursor + tailHold,
    from: lastPt,
    to: exitPt,
    strokeIndex: timed.length - 1,
    strokeName: lastStroke.name,
  });
  cursor += tailHold;

  const drawStart = leadIn;
  const drawEnd = cursor - tailHold;
  const duration = cursor;

  function sample(time) {
    const t = Math.max(0, Math.min(duration, time));
    const phase =
      phases.find((p) => t >= p.startTime && t <= p.endTime) ??
      phases[phases.length - 1];
    const span = phase.endTime - phase.startTime || 1e-6;
    const localFrac = Math.max(0, Math.min(1, (t - phase.startTime) / span));

    if (phase.kind === 'draw') {
      const [u, v, radius] = sampleStrokeAt(phase.stroke, t - phase.startTime);
      return {
        active: true,
        painting: true,
        lifted: false,
        liftHeight: 0,
        u,
        v,
        radius,
        nib: phase.stroke.nib,
        strokeIndex: phase.strokeIndex,
        strokeName: phase.strokeName,
        progress: Math.max(
          0,
          Math.min(1, (t - drawStart) / (drawEnd - drawStart))
        ),
        done: false,
      };
    }

    const eased = smoothstep01(localFrac);
    const u = phase.from[0] + (phase.to[0] - phase.from[0]) * eased;
    const v = phase.from[1] + (phase.to[1] - phase.from[1]) * eased;
    const radius = phase.from[2] + (phase.to[2] - phase.from[2]) * eased;
    let liftHeight = phase.pivot
      ? Math.sin(localFrac * Math.PI) * 0.16
      : Math.sin(localFrac * Math.PI);
    if (phase.kind === 'travel' && phase.startTime === 0) {
      liftHeight = 1 - eased;
    } else if (phase.kind === 'exit') {
      liftHeight = eased;
    }

    return {
      active: t < duration,
      painting: false,
      lifted: true,
      liftHeight,
      u,
      v,
      radius,
      nib: timed[phase.strokeIndex]?.nib ?? null,
      strokeIndex: phase.strokeIndex,
      strokeName: phase.strokeName,
      progress:
        t >= drawEnd ? 1 : Math.max(0, (t - drawStart) / (drawEnd - drawStart)),
      done: time >= duration,
    };
  }

  // Emit continuous sub-segments between prevTime and nextTime so fast playback
  // or low FPS never breaks a stroke into disconnected dots. When a stroke has
  // a broad-edge chisel `nib`, each step is expanded into parallel sub-capsules
  // across the angled nib edge so thin back-pulls and wide chisel sweeps match
  // the real calligraphy marker natively through Agar's circular sim.paint().
  function sampleSubsteps(prevTime, nextTime, maxStepSeconds = 0.014) {
    if (nextTime <= prevTime) return [];
    const segments = [];
    phases.forEach((phase) => {
      if (phase.kind !== 'draw') return;
      const a = Math.max(prevTime, phase.startTime);
      const b = Math.min(nextTime, phase.endTime);
      if (b <= a) return;
      const steps = Math.max(1, Math.ceil((b - a) / maxStepSeconds));
      let p0 = sampleStrokeAt(phase.stroke, a - phase.startTime);
      let isBegin = prevTime <= phase.startTime;
      const { nib } = phase.stroke;
      const nibOffsets = [];
      if (nib) {
        const span = Math.max(0, nib.halfWidth - nib.halfThickness);
        const taps = Math.max(
          3,
          Math.ceil((span * 2) / (nib.halfThickness * 0.9)) + 1
        );
        const nx = Math.cos(nib.angleRad);
        const ny = Math.sin(nib.angleRad);
        for (let k = 0; k < taps; k += 1) {
          const frac = taps === 1 ? 0 : (k / (taps - 1)) * 2 - 1;
          nibOffsets.push([nx * span * frac, ny * span * frac]);
        }
      }
      for (let s = 1; s <= steps; s += 1) {
        const ts = a + ((b - a) * s) / steps;
        const p1 = sampleStrokeAt(phase.stroke, ts - phase.startTime);
        if (nib) {
          for (let k = 0; k < nibOffsets.length; k += 1) {
            const [ox, oy] = nibOffsets[k];
            segments.push({
              x0: p0[0] + ox,
              y0: p0[1] + oy,
              x1: p1[0] + ox,
              y1: p1[1] + oy,
              radius: nib.halfThickness,
              begin: true,
              strokeIndex: phase.strokeIndex,
            });
          }
        } else {
          segments.push({
            x0: p0[0],
            y0: p0[1],
            x1: p1[0],
            y1: p1[1],
            radius: (p0[2] + p1[2]) * 0.5,
            begin: isBegin,
            strokeIndex: phase.strokeIndex,
          });
        }
        p0 = p1;
        isBegin = false;
      }
    });
    return segments;
  }

  return {
    logoId,
    duration,
    drawStart,
    drawEnd,
    strokeCount: timed.length,
    strokes: timed,
    sample,
    sampleSubsteps,
  };
}

// Return an array of dense UV waypoints [{ u, v, r, t }] along all strokes in
// drawing order, with normalized arrival t in [0, 1]. Used both for stroke-wave
// timelapse seeding and diagnostics.
export function sampleOrderedStrokePoints(logoId, fit = MARK_FIT[logoId]) {
  const timeline = createStrokeTimeline(logoId, { fit });
  const waypoints = [];
  let totalLen = 0;
  const lengths = timeline.strokes.map((st) => {
    let len = 0;
    for (let i = 1; i < st.points.length; i += 1) {
      len += Math.hypot(
        st.points[i][0] - st.points[i - 1][0],
        st.points[i][1] - st.points[i - 1][1]
      );
    }
    totalLen += len;
    return len;
  });

  let acc = 0;
  timeline.strokes.forEach((st, idx) => {
    let local = 0;
    for (let i = 0; i < st.points.length; i += 1) {
      if (i > 0) {
        local += Math.hypot(
          st.points[i][0] - st.points[i - 1][0],
          st.points[i][1] - st.points[i - 1][1]
        );
      }
      waypoints.push({
        u: st.points[i][0],
        v: st.points[i][1],
        r: st.points[i][2],
        t: (acc + local) / (totalLen || 1),
        strokeIndex: idx,
      });
    }
    acc += lengths[idx];
  });
  return waypoints;
}
