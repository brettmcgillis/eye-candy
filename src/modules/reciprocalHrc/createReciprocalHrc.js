/* global GPUBufferUsage, GPUMapMode */
import { coneTable, rayCount } from './coneTable';
import { WORKGROUP } from './wgslCommon';
import { downShader, leavesShader, pixelsShader, upShader } from './wgslPasses';

const MAX_GROUPS_X = 32768;
const PARAM_STRIDE = 256;
const RAY_BYTES = 8;
const ADJOINT_BYTES = 12;

// Reciprocal HRC (Orion Reed, github.com/OrionReed/radiance, ported with
// permission). `scene` and `fluence` may be supplied so another renderer owns
// them; both are world [x * N + y], y up, vec4f.
export default function createReciprocalHrc(
  device,
  N,
  { fluence: fluenceIn, scene: sceneIn, tent = false } = {}
) {
  if (N < 4 || !Number.isInteger(Math.log2(N))) {
    throw new Error('reciprocalHrc: N must be a power of 2, at least 4');
  }

  const owned = [];
  const buffer = (
    label,
    size,
    // eslint-disable-next-line no-bitwise
    usage = GPUBufferUsage.STORAGE |
      GPUBufferUsage.COPY_DST |
      GPUBufferUsage.COPY_SRC
  ) => {
    const b = device.createBuffer({
      label: `reciprocal HRC ${label}`,
      size: Math.max(16, size),
      usage,
    });
    owned.push(b);
    return b;
  };

  const fluence = fluenceIn ?? buffer('fluence', N * N * 16);
  const scene = sceneIn ?? buffer('scene', N * N * 16);
  const none = buffer('unread', 32);
  const kept = new Map();
  for (let length = 2; length < N; length *= 2) {
    kept.set(length, buffer(`kept ${length}`, rayCount(N, length) * RAY_BYTES));
  }
  const shared = [0, 1].map((k) =>
    buffer(
      `other and adjoints ${k}`,
      Math.max(
        // eslint-disable-next-line no-bitwise
        rayCount(N, 2 << k) * RAY_BYTES,
        // eslint-disable-next-line no-bitwise
        rayCount(N, 1 << k) * ADJOINT_BYTES
      )
    )
  );
  const other = (length) => shared[1 - (Math.log2(length) % 2)];
  const adjoints = (length) => shared[Math.log2(length) % 2];

  const cones = coneTable(N, tent);
  const conesBuffer = buffer('cones', cones.byteLength);
  device.queue.writeBuffer(conesBuffer, 0, cones);
  const leaves = buffer('leaves', 2 * N * N * RAY_BYTES);
  const dispatchCount = 2 * (2 * Math.log2(N) + 1);
  const paramsBuffer = buffer(
    'params',
    dispatchCount * PARAM_STRIDE,
    // eslint-disable-next-line no-bitwise
    GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
  );

  const pipeline = (code, entryPoint) =>
    device.createComputePipeline({
      compute: {
        entryPoint,
        module: device.createShaderModule({
          code,
          label: `reciprocal HRC ${entryPoint}`,
        }),
      },
      label: `reciprocal HRC ${entryPoint}`,
      layout: 'auto',
    });
  const pipelines = {
    down: pipeline(downShader(N, tent), 'down'),
    leaf: pipeline(leavesShader(N, tent), 'leaf'),
    pixels: pipeline(pixelsShader(N, tent), 'pixels'),
    up: pipeline(upShader(N, tent), 'up'),
  };

  const program = [];
  const params = new Int32Array((dispatchCount * PARAM_STRIDE) / 4);
  const add = (label, kind, length, orientation, top, count, buffers) => {
    const offset = program.length * PARAM_STRIDE;
    params.set([length, count, orientation, top], offset / 4);
    const p = pipelines[kind];
    const entries = [
      { binding: 1, resource: { buffer: paramsBuffer, offset, size: 16 } },
      ...Object.entries(buffers).map(([binding, b]) => ({
        binding: Number(binding),
        resource: { buffer: b },
      })),
    ];
    program.push({
      bindGroup: device.createBindGroup({
        entries,
        layout: p.getBindGroupLayout(0),
      }),
      count,
      label,
      pipeline: p,
    });
  };

  for (let orientation = 0; orientation < 2; orientation += 1) {
    add('leaves', 'leaf', 1, orientation, 0, 2 * N * N, {
      0: scene,
      12: leaves,
    });
    for (let length = 2; length < N; length *= 2) {
      const top = 2 * length === N ? 1 : 0;
      add(`up ${length}`, 'up', length, orientation, top, rayCount(N, length), {
        2: length === 2 ? none : kept.get(length / 2),
        3: length === 2 ? none : other(length / 2),
        4: kept.get(length),
        5: top ? none : other(length),
        11: leaves,
      });
    }
    for (let length = N / 2; length >= 1; length /= 2) {
      const top = 2 * length === N ? 1 : 0;
      add(
        `down ${length}`,
        'down',
        length,
        orientation,
        top,
        rayCount(N, length),
        {
          2: length === 1 ? none : kept.get(length),
          3: top ? none : adjoints(2 * length),
          4: adjoints(length),
          6: conesBuffer,
          11: leaves,
        }
      );
    }
    add('pixels', 'pixels', 1, orientation, 0, N * N, {
      0: scene,
      3: adjoints(1),
      6: conesBuffer,
      10: fluence,
      11: leaves,
    });
  }
  device.queue.writeBuffer(paramsBuffer, 0, params);

  function encode(encoder, pass = encoder.beginComputePass()) {
    program.forEach((d) => {
      pass.setPipeline(d.pipeline);
      pass.setBindGroup(0, d.bindGroup);
      const groups = Math.ceil(d.count / WORKGROUP);
      pass.dispatchWorkgroups(
        Math.min(groups, MAX_GROUPS_X),
        Math.ceil(groups / MAX_GROUPS_X)
      );
    });
    pass.end();
  }

  return {
    N,
    bytes: owned.reduce((s, b) => s + b.size, 0),
    dispatches: program.length,
    fluence,
    scene,
    tent,

    encode,

    run() {
      const encoder = device.createCommandEncoder({ label: 'reciprocal HRC' });
      encode(encoder);
      device.queue.submit([encoder.finish()]);
    },

    upload(data) {
      device.queue.writeBuffer(scene, 0, data);
    },

    async read(source = fluence) {
      const staging = device.createBuffer({
        // eslint-disable-next-line no-bitwise
        usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
        size: source.size,
      });
      const encoder = device.createCommandEncoder();
      encoder.copyBufferToBuffer(source, 0, staging, 0, source.size);
      device.queue.submit([encoder.finish()]);
      await staging.mapAsync(GPUMapMode.READ);
      const out = new Float32Array(staging.getMappedRange().slice(0));
      staging.destroy();
      return out;
    },

    destroy() {
      owned.forEach((b) => b.destroy());
    },
  };
}
