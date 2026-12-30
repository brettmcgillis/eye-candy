import { WORKGROUP, adjointFormat, common } from './wgslCommon';

export const leavesShader = (N, tent) => /* wgsl */ `
${common(N, tent)}
@group(0) @binding(12) var<storage, read_write> leavesOut: array<Word>;

@compute @workgroup_size(${WORKGROUP})
fn leaf(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) groups: vec3u) {
  let i = threadIndex(id, groups);
  if (i >= params.count) { return; }
  let row = i32(i) % N; let column = (i32(i) / N) % N; let chord = i32(i) / (N * N);
  let h = pixelHalf(column, chord, row);
  leavesOut[i] = packWord(vec4f(h.radiance, h.T));
}
`;

export const upShader = (N, tent) => /* wgsl */ `
${common(N, tent)}
@group(0) @binding(2) var<storage, read> keptIn: array<Word>;
@group(0) @binding(3) var<storage, read> otherIn: array<Word>;
@group(0) @binding(4) var<storage, read_write> keptOut: array<Word>;
@group(0) @binding(5) var<storage, read_write> otherOut: array<Word>;

fn child(length: i32, block: i32, rise: i32, row: i32) -> Ray {
  if (length == 1) { return leafRay(block, rise, row); }
  let i = slot(length, block, rise, row);
  let k = unpackWord(keptIn[i]); let other = unpackWord(otherIn[i]).xyz;
  if ((block & 1) == 0) { return Ray(k.xyz, other, k.w); }
  return Ray(other, k.xyz, k.w);
}

@compute @workgroup_size(${WORKGROUP})
fn up(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) groups: vec3u) {
  let i = threadIndex(id, groups);
  if (i >= params.count) { return; }
  let length = params.length; let h = length / 2;
  let row = i32(i) % ROWS; let rest = i32(i) / ROWS; let rise = rest % (2 * length + 1) - length; let block = rest / (2 * length + 1);
  var sum = Ray(vec3f(0.0), vec3f(0.0), 0.0);
  for (var bend = -2; bend <= 2; bend++) {
    let w = weight(length, rise, bend);
    if (w == 0.0) { continue; }
    let a = (rise - bend) / 2;
    let r = over(child(h, 2 * block, a, row), child(h, 2 * block + 1, rise - a, wrap(row + a)));
    sum = Ray(sum.F + w * r.F, sum.B + w * r.B, sum.T + w * r.T);
  }
  let first = (block & 1) == 0;
  keptOut[i] = packWord(vec4f(select(sum.B, sum.F, first), sum.T));
  if (params.top == 0) { otherOut[i] = packWord(vec4f(select(sum.F, sum.B, first), 0.0)); }
}
`;

export const downShader = (N, tent) => /* wgsl */ `
${common(N, tent)}
@group(0) @binding(2) var<storage, read> kept: array<Word>;
${adjointFormat(true)}
@group(0) @binding(6) var<storage, read> cones: array<f32>;

fn cone(length: i32, rise: i32) -> f32 { return cones[2 * length - 2 + i32(firstTrailingBit(u32(length))) + rise + length]; }
fn sibling(length: i32, block: i32, rise: i32, row: i32) -> vec4f {
  if (length == 1) {
    let r = leafRay(block, rise, row);
    return vec4f(select(r.B, r.F, (block & 1) == 0), r.T);
  }
  return unpackWord(kept[slot(length, block, rise, row)]);
}
fn parent(length: i32, block: i32, rise: i32, row: i32) -> Adjoint {
  if (params.top == 1) { return Adjoint(vec3f(0.0), vec3f(0.0)); }
  return getAdjoint(slot(length, block, rise, row));
}

@compute @workgroup_size(${WORKGROUP})
fn down(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) groups: vec3u) {
  let i = threadIndex(id, groups);
  if (i >= params.count) { return; }
  let length = params.length; let P = 2 * length;
  let row = i32(i) % ROWS; let rest = i32(i) / ROWS; let a = rest % (2 * length + 1) - length; let block = rest / (2 * length + 1);
  var out = Adjoint(vec3f(0.0), vec3f(0.0));
  if ((block & 1) == 0) {
    for (var bend = -2; bend <= 2; bend++) {
      let rise = 2 * a + bend; let w = weight(P, rise, bend);
      if (w == 0.0) { continue; }
      let q = sibling(length, block + 1, rise - a, wrap(row + a)); let m = parent(P, block / 2, rise, row);
      out.g += w * (cone(P, rise) * q.xyz + q.w * m.g);
      out.h += w * m.h;
    }
  } else {
    for (var bend = -2; bend <= 2; bend++) {
      let rise = 2 * a + bend; let w = weight(P, rise, bend);
      if (w == 0.0) { continue; }
      let start = wrap(row - (rise - a));
      let p = sibling(length, block - 1, rise - a, start); let m = parent(P, block / 2, rise, start);
      out.g += w * m.g;
      out.h += w * (cone(P, rise) * p.xyz + p.w * m.h);
    }
  }
  setAdjoint(i32(i), out);
}
`;

export const pixelsShader = (N, tent) => /* wgsl */ `
${common(N, tent)}
${adjointFormat(false)}
@group(0) @binding(6) var<storage, read> cones: array<f32>;
@group(0) @binding(10) var<storage, read_write> fluence: array<vec4f>;

@compute @workgroup_size(${WORKGROUP})
fn pixels(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) groups: vec3u) {
  let i = threadIndex(id, groups);
  if (i >= params.count) { return; }
  let column = i32(i) / N; let row = i32(i) % N;
  var sum = vec3f(0.0);
  var mine = array<Half, 2>(pixelHalf(column, 0, row), pixelHalf(column, 1, row));
  for (var a = -1; a <= 1; a++) {
    let k = cones[a + 1];
    let m = getAdjoint(slot(1, column, a, row));
    let next = half(column, abs(a), wrap(row + a));
    let left = k * next.radiance + next.T * m.g + m.h;
    let start = wrap(row - a);
    let n = getAdjoint(slot(1, column, a, start));
    let before = half(column, abs(a), start);
    let right = n.g + k * before.radiance + before.T * n.h;
    sum += (left + right) * mine[abs(a)].slope;
  }
  var own = 0.0;
  for (var chord = 0; chord < 2; chord++) {
    let k = select(cones[0] + cones[2], cones[1], chord == 0);
    own += k * 4.0 * (0.5 * CHORD[chord] - mine[chord].slope);
  }
  let world = select(row * N + column, column * N + row, params.orientation == 0);
  var value = 0.5 * (sum + own * material(column, row).xyz);
  if (params.orientation == 1) { value += fluence[world].xyz; }
  fluence[world] = vec4f(value, dot(value, vec3f(0.2126, 0.7152, 0.0722)));
}
`;
