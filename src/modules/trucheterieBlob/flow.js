// The snaking reveal, planned three-free. A front runs along every lane of the
// finished artwork and on into whichever lane it joins, so a lane is only ever
// its own colour and nothing is drawn that the artwork does not hold. The
// lanes of one stroke travel in lockstep, the middle ahead of the edges, which
// makes the end of the bundle round. The exit runs the same fronts as tails.
//
// Each lane gets two texels for the reveal and then two for the exit, in
// laneChannels.js's id order:
//   0  when a front reaches its end 0 and its end 1, how long one takes to run
//      its length, and when it starts from the middle (past 2 for never)
//   1  how far a front gets per unit of time, in grid units, and how long one
//      takes to cross from the stroke's centreline to this lane
import buildLaneChannels, { cellCenterOf, laneEnds } from './laneChannels';
import { isTriangleCell } from './triangle';

export const FLOW_TEXELS = 4;
const NEVER = 4;
const MAX_ROOTS = 5;
// A closed ring standing alone is two half turns, or one whole one.
const RING_STROKES = 2;
// How long a front takes to spread across a stroke, against running along it.
const SIDEWAYS = 0.8;

// Lanes as offsets across their stroke from its centreline, with the half-width
// they round off over. A stub's two ends share one side, either side of centre.
function acrossOf(type, size, count, pathDiv) {
  if (type === 1) {
    const odd = (size * pathDiv) % 2 === 1 ? 0.5 : 0;
    return {
      half: size / 2,
      offset: (lane) => Math.max(0, lane + 0.5 - odd) / pathDiv,
    };
  }
  const width = count / pathDiv;
  return {
    half: width / 2,
    offset: (lane) => (lane + 0.5) / pathDiv - width / 2,
  };
}

// How far a lane trails the middle one: a round end, drawn out a little so it
// still reads as round across a stroke of only a few lanes.
const TRAIL = 1.15;
const lagAt = (offset, half) =>
  TRAIL * (half - Math.sqrt(Math.max(0, half * half - offset * offset))) +
  0.2 * Math.abs(offset);

function createHeap() {
  const items = [];
  const swap = (a, b) => {
    [items[a], items[b]] = [items[b], items[a]];
  };
  return {
    pop() {
      const [top] = items;
      const last = items.pop();
      if (items.length > 0) {
        items[0] = last;
        let at = 0;
        for (;;) {
          const left = at * 2 + 1;
          let least = at;
          if (left < items.length && items[left][0] < items[least][0])
            least = left;
          if (left + 1 < items.length && items[left + 1][0] < items[least][0])
            least = left + 1;
          if (least === at) break;
          swap(at, least);
          at = least;
        }
      }
      return top;
    },
    push(time, node) {
      items.push([time, node]);
      let at = items.length - 1;
      while (at > 0) {
        const up = Math.floor((at - 1) / 2);
        if (items[up][0] <= items[at][0]) break;
        swap(up, at);
        at = up;
      }
    },
    get size() {
      return items.length;
    },
  };
}

function buildStrokes(field, solved, pathDiv, stagger) {
  const { channelOf, lengthOf, maxLanes, slotStride } = solved;
  const biggest = field.cells.reduce(
    (m, { cell }) => Math.max(m, cell.size),
    1
  );
  const strokes = [];
  const strokeOf = new Int32Array(channelOf.length).fill(-1);
  field.cells.forEach((entry, cellIndex) => {
    entry.connections.forEach(([type], slot) => {
      const first = cellIndex * slotStride + slot * maxLanes;
      const ids = [];
      for (let j = 0; j < maxLanes; j += 1) {
        if (channelOf[first + j] >= 0) ids.push(first + j);
      }
      if (ids.length === 0) return;
      const { size } = entry.cell;
      const { half, offset } = acrossOf(type, size, ids.length, pathDiv);
      const length =
        ids.reduce((sum, id) => sum + lengthOf[id], 0) / ids.length;
      const speed =
        1 - (0.25 + 0.35 * stagger) * (1 - Math.sqrt(size / biggest));
      const offsets = ids.map((_, j) => offset(j));
      const stroke = {
        across: offsets.map((x) => x / speed),
        asides: offsets.map((x) => Math.abs(x) / speed),
        centre: cellCenterOf(entry.cell),
        half,
        ids,
        isolated: type === 0,
        lags: offsets.map((x) => lagAt(x, half) / speed),
        size,
        span: Math.max(length, 0.2) / speed,
        speed,
        stub: type === 1,
      };
      ids.forEach((id) => {
        strokeOf[id] = strokes.length;
      });
      strokes.push(stroke);
    });
  });
  return { biggest, strokeOf, strokes };
}

// A lane that finishes underneath the stroke on top has nothing to join, and
// would show cut square whenever the lane covering that end is not there. This
// pairs the two, end for end, so that fronts pass between them.
function findSeams(cells, { links, maxLanes, slotStride }, pathDiv) {
  const seams = new Int32Array(links.length).fill(-1);
  cells.forEach(({ cell, connections }, cellIndex) => {
    if (connections.length < 2) return;
    const [over, under] = connections.map((connection) =>
      laneEnds(cell, connection, pathDiv)
    );
    const top = cellIndex * slotStride;
    under.forEach((ends, j) =>
      ends.forEach(([x, y], end) => {
        const hidden = (top + maxLanes + j) * 2 + end;
        if (links[hidden] >= 0) return;
        over.forEach((covers, k) =>
          covers.forEach(([cx, cy], coverEnd) => {
            if (Math.hypot(cx - x, cy - y) > 0.25 / pathDiv) return;
            const cover = (top + k) * 2 + coverEnd;
            seams[hidden] = cover;
            seams[cover] = hidden;
          })
        );
      })
    );
  });
  return seams;
}

// One flood of fronts over the whole field. `leaving` runs them as tails: the
// edges of each stroke go ahead of its middle, so what is left ends round. A
// stroke may leave from under its cover, but never the cover first.
function flood({ leaving, links, seams, seeds, strokeOf, strokes }) {
  const arrival = new Float64Array(links.length).fill(Infinity);
  const middle = new Float64Array(links.length / 2).fill(Infinity);
  const runs = new Float64Array(links.length / 2);
  const entered = new Map(strokes.map((stroke) => [stroke, []]));
  const heap = createHeap();
  const reach = (node, time) => {
    if (time >= arrival[node] - 1e-9) return;
    arrival[node] = time;
    heap.push(time, node);
  };
  const trailing = ({ lags }, j) =>
    leaving ? Math.max(...lags) - lags[j] : lags[j];

  // A stroke moves as a bundle: whichever lane is reached first sets the whole
  // of it off behind one round front, which every lane has fallen in with by
  // the far end. The front spreads sideways from that lane.
  const enter = (stroke, end, lane, time) => {
    const ends = entered.get(stroke);
    const far = 1 - end;
    const passes = !stroke.stub && ends[far] === undefined;
    ends[end] = time;
    if (stroke.stub) ends[far] = time;
    const { across, ids, span } = stroke;
    const nearest = Math.min(...across.map(Math.abs));
    const lead = leaving
      ? time
      : time + SIDEWAYS * (Math.abs(across[lane]) - nearest);
    ids.forEach((id, j) => {
      const fallenIn = lead + trailing(stroke, j);
      const at = Math.max(
        time + SIDEWAYS * Math.abs(across[j] - across[lane]),
        fallenIn
      );
      reach(id * 2 + end, at);
      if (stroke.stub) {
        reach(id * 2 + far, at);
        runs[id] = span;
      }
      if (passes) {
        const out = Math.max(at, fallenIn + span);
        runs[id] = Math.max(1e-3, out - arrival[id * 2 + end]);
        reach(id * 2 + far, out);
      }
    });
  };

  const start = (stroke, time) => {
    entered.set(stroke, [time, time]);
    stroke.ids.forEach((id, j) => {
      const late = trailing(stroke, j);
      const aside = leaving ? 0 : stroke.asides[j];
      const out = Math.max(
        stroke.span / 2 + (leaving ? 0 : late),
        aside * 1.01
      );
      middle[id] = leaving ? time + late : time;
      runs[id] = 2 * Math.sqrt(out * out - aside * aside);
      reach(id * 2, middle[id] + out);
      reach(id * 2 + 1, middle[id] + out);
    });
  };

  seeds.forEach(({ time }, i) => heap.push(time, -1 - i));
  while (heap.size > 0) {
    const [time, node] = heap.pop();
    if (node < 0) {
      const { stroke } = seeds[-1 - node];
      if (entered.get(stroke).length === 0) start(stroke, time);
    } else if (time <= arrival[node]) {
      const id = Math.floor(node / 2);
      const stroke = strokes[strokeOf[id]];
      const end = node % 2;
      if (links[node] >= 0) reach(links[node], time);
      const covered = links[node] < 0;
      if (seams[node] >= 0 && !(leaving && covered)) reach(seams[node], time);
      if (entered.get(stroke)[end] === undefined) {
        enter(stroke, end, id - stroke.ids[0], time);
      }
      if (runs[id] > 0) reach(id * 2 + 1 - end, time + runs[id]);
    }
  }
  return { arrival, entered, middle, runs };
}

// The rings that stand alone, each as its strokes.
function findLoners(strokes, strokeOf, links, seams) {
  const seen = new Set();
  const loners = [];
  strokes.forEach((first) => {
    if (seen.has(first)) return;
    seen.add(first);
    const group = [first];
    for (let i = 0; i < group.length; i += 1) {
      group[i].ids.forEach((id) =>
        [id * 2, id * 2 + 1].forEach((node) =>
          [links[node], seams[node]].forEach((other) => {
            if (other < 0) return;
            const next = strokes[strokeOf[Math.floor(other / 2)]];
            if (seen.has(next)) return;
            seen.add(next);
            group.push(next);
          })
        )
      );
    }
    const rings = group.every(({ isolated, stub }) => isolated || stub);
    if (rings && group.length <= RING_STROKES) loners.push(group);
  });
  return loners;
}

// Which strokes set off on their own, and when: a few of the biggest first,
// then one in each part of the pattern no lane joins to those, the smaller the
// later, and the lone circles last.
function chooseSeeds(strokes, run, { biggest, gridSize, loners, stagger }) {
  const alone = new Set(loners.flat());
  const ranked = strokes
    .filter((stroke) => !alone.has(stroke))
    .sort((a, b) => b.size - a.size || a.ids[0] - b.ids[0]);
  const wanted = Math.max(
    2,
    Math.min(MAX_ROOTS, Math.round(strokes.length / 40))
  );
  const roots = [];
  ranked.forEach((stroke) => {
    if (roots.length >= wanted || stroke.size < biggest * 0.5) return;
    const apart = roots.every(
      ({ centre: [x, y] }) =>
        Math.hypot(stroke.centre[0] - x, stroke.centre[1] - y) > gridSize * 0.35
    );
    if (apart) roots.push(stroke);
  });
  const seeds = roots.map((stroke, i) => ({
    stroke,
    time: i * stagger * biggest * 0.5,
  }));
  let { arrival, entered } = run(seeds);

  const latest = () =>
    arrival.reduce((m, t) => (Number.isFinite(t) ? Math.max(m, t) : m), 1);
  const swept = latest();
  ranked.forEach((stroke) => {
    if (entered.get(stroke).length > 0) return;
    seeds.push({
      stroke,
      time: swept * stagger * 0.5 * (1 - stroke.size / biggest),
    });
    ({ arrival, entered } = run(seeds));
  });
  const whole = latest();
  loners.forEach(([stroke], i) =>
    seeds.push({
      stroke,
      time: whole * (0.75 + (0.2 * i) / loners.length),
    })
  );
  return seeds;
}

// A triangle's strokes end under others in cells beyond their own, where no seam
// is found to hide the cut.
export const hasLaneFlow = (field) =>
  !field.cells.some(({ cell }) => isTriangleCell(cell));

// `stagger` 0 lets everything follow close behind; 1 slows the small strokes
// and holds back the ones nothing flows into. Times run 0..1 over the reveal,
// and 0..1 again over the exit.
export default function planLaneFlow(
  field,
  { pathDiv, stagger = 0.75, weave = false }
) {
  const solved = buildLaneChannels(field.cells, pathDiv, { weave });
  const { links, maxLanes, slotStride } = solved;
  const seams = findSeams(field.cells, solved, pathDiv);
  const { biggest, strokeOf, strokes } = buildStrokes(
    field,
    solved,
    pathDiv,
    stagger
  );
  const loners = findLoners(strokes, strokeOf, links, seams);
  const texels = new Float32Array(
    solved.channelOf.length * FLOW_TEXELS * 4
  ).fill(NEVER);
  [false, true].forEach((leaving) => {
    const run = (seeds) =>
      flood({ leaving, links, seams, seeds, strokeOf, strokes });
    const { arrival, middle, runs } = run(
      chooseSeeds(strokes, run, {
        biggest,
        gridSize: field.gridSize,
        loners,
        stagger,
      })
    );
    // Two fronts in one lane finish where they meet.
    const last = strokes.reduce(
      (most, { ids, speed }) =>
        ids.reduce((m, id) => {
          const [a, b] = [arrival[id * 2], arrival[id * 2 + 1]];
          const met = Number.isFinite(middle[id])
            ? Math.max(a, b)
            : Math.max(a, b, (a + b + runs[id]) / 2);
          return Math.max(m, met + 1 / pathDiv / speed);
        }, most),
      1
    );
    const norm = (time) => (Number.isFinite(time) ? time / last : NEVER);
    strokes.forEach(({ asides, ids, speed }) =>
      ids.forEach((id, j) => {
        const base = (id * FLOW_TEXELS + (leaving ? 2 : 0)) * 4;
        texels[base] = norm(arrival[id * 2]);
        texels[base + 1] = norm(arrival[id * 2 + 1]);
        texels[base + 2] = runs[id] / last;
        texels[base + 3] = norm(middle[id]);
        texels[base + 4] = speed * last;
        texels[base + 5] = leaving ? 0 : asides[j] / last;
      })
    );
  });
  return {
    count: field.cells.length,
    maxLanes,
    texels,
    width: slotStride * FLOW_TEXELS,
  };
}
