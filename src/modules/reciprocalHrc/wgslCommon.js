import { CHORD } from './coneTable';

export const WORKGROUP = 256;

const RAY_FORMAT = /* wgsl */ `
alias Word = vec2u;
fn unpackWord(w: Word) -> vec4f { return vec4f(unpack2x16float(w.x), unpack2x16float(w.y)); }
fn packWord(v: vec4f) -> Word { return vec2u(pack2x16float(v.xy), pack2x16float(v.zw)); }`;

export const adjointFormat = (write) => /* wgsl */ `
@group(0) @binding(3) var<storage, read> adjointsIn: array<u32>;
${write ? '@group(0) @binding(4) var<storage, read_write> adjointsOut: array<u32>;' : ''}
fn getAdjoint(i: i32) -> Adjoint {
  let j = 3 * i;
  let a = unpack2x16float(adjointsIn[j]); let b = unpack2x16float(adjointsIn[j + 1]); let c = unpack2x16float(adjointsIn[j + 2]);
  return Adjoint(vec3f(a, b.x), vec3f(b.y, c));
}
${write ? 'fn setAdjoint(i: i32, v: Adjoint) { let j = 3 * i; adjointsOut[j] = pack2x16float(v.g.xy); adjointsOut[j + 1] = pack2x16float(vec2f(v.g.z, v.h.x)); adjointsOut[j + 2] = pack2x16float(v.h.yz); }' : ''}`;

export const common = (N, tent) => /* wgsl */ `
const N: i32 = ${N};
const ROWS: i32 = ${N + 1};
const TENT: bool = ${tent};
const CHORD = vec2f(${CHORD[0]}, ${CHORD[1]});
struct Params { length: i32, count: u32, orientation: i32, top: i32 };
struct Ray { F: vec3f, B: vec3f, T: f32 };
struct Adjoint { g: vec3f, h: vec3f };
struct Half { radiance: vec3f, T: f32, slope: f32 };
${RAY_FORMAT}
@group(0) @binding(0) var<storage, read> scene: array<vec4f>;
@group(0) @binding(1) var<uniform> params: Params;
@group(0) @binding(11) var<storage, read> leaves: array<Word>;

fn threadIndex(id: vec3u, groups: vec3u) -> u32 { return id.x + id.y * groups.x * ${WORKGROUP}u; }
fn wrap(row: i32) -> i32 { return (row + 2 * ROWS) % ROWS; }
fn slot(length: i32, block: i32, rise: i32, row: i32) -> i32 { return (block * (2 * length + 1) + rise + length) * ROWS + row; }

fn weight(length: i32, rise: i32, bend: i32) -> f32 {
  if (abs(rise) > length || (rise - bend) % 2 != 0) { return 0.0; }
  let tented = TENT && abs(rise) >= 2 && abs(rise) <= length - 2;
  let k = abs(bend);
  if (k == 0) { return select(1.0, 0.75, tented); }
  if (k == 1) { return 0.5; }
  return select(0.0, 0.125, k == 2 && tented);
}

fn material(column: i32, row: i32) -> vec4f {
  return scene[select(row * N + column, column * N + row, params.orientation == 0)];
}
fn extinction(opacity: f32) -> f32 {
  if (opacity < 0.05) { let o = opacity; return o * (1.0 + o * (1.0 / 2.0 + o * (1.0 / 3.0 + o * (1.0 / 4.0 + o * (1.0 / 5.0 + o / 6.0))))); }
  return -log(1.0 - opacity);
}
fn pixelHalf(column: i32, chord: i32, row: i32) -> Half {
  let p = material(column, row);
  if (p.w >= 1.0) { return Half(p.xyz, 0.0, 0.0); }
  let l = 0.5 * CHORD[chord];
  let x = extinction(p.w) * l;
  let T = exp(-x);
  var g = (1.0 - T) / x;
  if (x < 0.1) { g = 1.0 - x / 2.0 * (1.0 - x / 3.0 * (1.0 - x / 4.0 * (1.0 - x / 5.0 * (1.0 - x / 6.0)))); }
  return Half(p.xyz * (x * g), T, l * g);
}
fn half(column: i32, chord: i32, row: i32) -> Half {
  if (row == N) { return Half(vec3f(0.0), 0.0, 0.0); }
  let v = unpackWord(leaves[(chord * N + column) * N + row]);
  return Half(v.xyz, v.w, 0.0);
}
fn over(p: Ray, q: Ray) -> Ray { return Ray(q.F + q.T * p.F, p.B + p.T * q.B, p.T * q.T); }
fn leafRay(column: i32, rise: i32, row: i32) -> Ray {
  let p = half(column, abs(rise), row); let q = half(column, abs(rise), wrap(row + rise));
  return over(Ray(p.radiance, p.radiance, p.T), Ray(q.radiance, q.radiance, q.T));
}
`;
