import { FLOW_TEXELS, laneRadii, planLaneFlow } from '@modules/trucheterieBlob';

import { strokeRadii } from './strands';

// The flat artwork's lane flow laid along the tubes: when a front reaches each
// chain sample on the way in and on the way out, and how fast it is going.
//
// One vec4 per sample: the two times, then the two speeds in grid units, each
// signed by whether its front runs up the chain or down it.
const SLOWEST = 0.4;
const FASTEST = 2.5;

function arrivalAt(texels, id, leaving, u) {
  const at = (id * FLOW_TEXELS + (leaving ? 2 : 0)) * 4;
  const [end0, end1, run, seed, , aside] = texels.subarray(at, at + 6);
  return Math.min(
    end0 + u * run,
    end1 + (1 - u) * run,
    seed + Math.hypot((u - 0.5) * run, aside)
  );
}

// The lanes either side of each of a family's strokes, by the stroke's index.
function lanesBeside(type, size, pathDiv) {
  const lanes = laneRadii(type, size, pathDiv);
  return strokeRadii(type, size, pathDiv).map((radius) =>
    lanes.flatMap((edges, lane) =>
      edges.some((edge) => Math.abs(edge - radius) < 1e-6) ? [lane] : []
    )
  );
}

export default function buildTubeFlow(field, tubes, config) {
  const pathDiv = config.blobPathsPerUnit;
  const plan = planLaneFlow(
    { ...field, gridSize: tubes.gridSize },
    {
      pathDiv,
      stagger: config.motionStagger,
      weave: config.junction === 'weave',
    }
  );
  const { maxLanes, texels } = plan;
  const beside = new Map();
  const lanesOf = ({ cell, kind, lane, slot }, k) => {
    if (kind !== 'wire') return [lane[k]];
    const entry = field.cells[cell[k]];
    const [type] = entry.connections[slot[k]];
    const key = `${type}:${entry.cell.size}`;
    if (!beside.has(key)) {
      beside.set(key, lanesBeside(type, entry.cell.size, pathDiv));
    }
    return beside.get(key)[lane[k]] ?? [0];
  };

  const flowOf = (chain) => {
    const n = chain.cell.length;
    const flow = new Float32Array(n * 4);
    const paces = [new Float32Array(n), new Float32Array(n)];
    for (let k = 0; k < n; k += 1) {
      const first = (chain.cell[k] * 2 + chain.slot[k]) * maxLanes;
      const lanes = lanesOf(chain, k);
      // A stroke keeps to where both its lanes are drawn.
      const [into, away] = [false, true].map((leaving) =>
        lanes.map((lane) =>
          arrivalAt(texels, first + lane, leaving, chain.u[k])
        )
      );
      flow[k * 4] = Math.max(...into);
      flow[k * 4 + 1] = Math.min(...away);
      const at = (first + lanes[0]) * FLOW_TEXELS * 4;
      paces[0][k] = texels[at + 4];
      paces[1][k] = texels[at + 12];
    }
    const near = (k) =>
      chain.loop ? (k + n) % n : Math.min(n - 1, Math.max(0, k));
    for (let k = 0; k < n; k += 1) {
      const [a, b] = [near(k - 1), near(k + 1)];
      const far = Math.hypot(
        chain.points[b * 3] - chain.points[a * 3],
        chain.points[b * 3 + 1] - chain.points[a * 3 + 1]
      );
      paces.forEach((pace, w) => {
        const took = flow[b * 4 + w] - flow[a * 4 + w];
        const speed = Math.min(
          pace[k] * FASTEST,
          Math.max(pace[k] * SLOWEST, far / Math.max(Math.abs(took), 1e-9))
        );
        flow[k * 4 + 2 + w] = took < 0 ? -speed : speed;
      });
    }
    return flow;
  };

  const flows = tubes.chains.map(flowOf);
  const out = new Float32Array(
    flows.reduce((sum, { length }) => sum + length, 0)
  );
  let at = 0;
  flows.forEach((flow) => {
    out.set(flow, at);
    at += flow.length;
  });
  return out;
}
