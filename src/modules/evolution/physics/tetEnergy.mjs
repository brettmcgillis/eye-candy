export function restShapeInverse(pos, tets, count) {
  const rsi = new Float64Array(count * 9);
  for (let t = 0; t < count; t += 1) {
    const ia = tets[t * 4] * 3;
    const ib = tets[t * 4 + 1] * 3;
    const ic = tets[t * 4 + 2] * 3;
    const id = tets[t * 4 + 3] * 3;
    const m00 = pos[ib] - pos[ia];
    const m10 = pos[ib + 1] - pos[ia + 1];
    const m20 = pos[ib + 2] - pos[ia + 2];
    const m01 = pos[ic] - pos[ia];
    const m11 = pos[ic + 1] - pos[ia + 1];
    const m21 = pos[ic + 2] - pos[ia + 2];
    const m02 = pos[id] - pos[ia];
    const m12 = pos[id + 1] - pos[ia + 1];
    const m22 = pos[id + 2] - pos[ia + 2];
    const c00 = m11 * m22 - m12 * m21;
    const c01 = m12 * m20 - m10 * m22;
    const c02 = m10 * m21 - m11 * m20;
    const det = m00 * c00 + m01 * c01 + m02 * c02;
    const inv = 1 / det;
    const o = t * 9;
    rsi[o] = c00 * inv;
    rsi[o + 1] = (m02 * m21 - m01 * m22) * inv;
    rsi[o + 2] = (m01 * m12 - m02 * m11) * inv;
    rsi[o + 3] = c01 * inv;
    rsi[o + 4] = (m00 * m22 - m02 * m20) * inv;
    rsi[o + 5] = (m02 * m10 - m00 * m12) * inv;
    rsi[o + 6] = c02 * inv;
    rsi[o + 7] = (m01 * m20 - m00 * m21) * inv;
    rsi[o + 8] = (m00 * m11 - m01 * m10) * inv;
  }
  return rsi;
}

export function tetVolume(pos, a, b, c, d) {
  const ax = pos[b * 3] - pos[a * 3];
  const ay = pos[b * 3 + 1] - pos[a * 3 + 1];
  const az = pos[b * 3 + 2] - pos[a * 3 + 2];
  const bx = pos[c * 3] - pos[a * 3];
  const by = pos[c * 3 + 1] - pos[a * 3 + 1];
  const bz = pos[c * 3 + 2] - pos[a * 3 + 2];
  const cx = pos[d * 3] - pos[a * 3];
  const cy = pos[d * 3 + 1] - pos[a * 3 + 1];
  const cz = pos[d * 3 + 2] - pos[a * 3 + 2];
  return (
    (ax * (by * cz - bz * cy) -
      ay * (bx * cz - bz * cx) +
      az * (bx * cy - by * cx)) /
    6
  );
}

export function accumulateTets(body, off, x, grad) {
  const { tets, rsi, mu: m, lambda: l } = body;
  const tetCount = tets.length / 4;
  const base = off * 3;
  let energy = 0;
  for (let t = 0; t < tetCount; t += 1) {
    const ia = base + tets[t * 4] * 3;
    const ib = base + tets[t * 4 + 1] * 3;
    const ic = base + tets[t * 4 + 2] * 3;
    const id = base + tets[t * 4 + 3] * 3;
    const d00 = x[ib] - x[ia];
    const d10 = x[ib + 1] - x[ia + 1];
    const d20 = x[ib + 2] - x[ia + 2];
    const d01 = x[ic] - x[ia];
    const d11 = x[ic + 1] - x[ia + 1];
    const d21 = x[ic + 2] - x[ia + 2];
    const d02 = x[id] - x[ia];
    const d12 = x[id + 1] - x[ia + 1];
    const d22 = x[id + 2] - x[ia + 2];
    const o = t * 9;
    const r00 = rsi[o];
    const r01 = rsi[o + 1];
    const r02 = rsi[o + 2];
    const r10 = rsi[o + 3];
    const r11 = rsi[o + 4];
    const r12 = rsi[o + 5];
    const r20 = rsi[o + 6];
    const r21 = rsi[o + 7];
    const r22 = rsi[o + 8];
    const f00 = d00 * r00 + d01 * r10 + d02 * r20;
    const f01 = d00 * r01 + d01 * r11 + d02 * r21;
    const f02 = d00 * r02 + d01 * r12 + d02 * r22;
    const f10 = d10 * r00 + d11 * r10 + d12 * r20;
    const f11 = d10 * r01 + d11 * r11 + d12 * r21;
    const f12 = d10 * r02 + d11 * r12 + d12 * r22;
    const f20 = d20 * r00 + d21 * r10 + d22 * r20;
    const f21 = d20 * r01 + d21 * r11 + d22 * r21;
    const f22 = d20 * r02 + d21 * r12 + d22 * r22;
    const c00 = f11 * f22 - f12 * f21;
    const c01 = f12 * f20 - f10 * f22;
    const c02 = f10 * f21 - f11 * f20;
    const c10 = f02 * f21 - f01 * f22;
    const c11 = f00 * f22 - f02 * f20;
    const c12 = f01 * f20 - f00 * f21;
    const c20 = f01 * f12 - f02 * f11;
    const c21 = f02 * f10 - f00 * f12;
    const c22 = f00 * f11 - f01 * f10;
    const J = f00 * c00 + f01 * c01 + f02 * c02;
    const I1 =
      f00 * f00 +
      f01 * f01 +
      f02 * f02 +
      f10 * f10 +
      f11 * f11 +
      f12 * f12 +
      f20 * f20 +
      f21 * f21 +
      f22 * f22;
    const qlogJ = -1.5 + 2 * J - 0.5 * J * J;
    energy += 0.5 * m * (I1 - 3) - m * qlogJ + 0.5 * l * qlogJ * qlogJ;
    if (grad) {
      const s = (l * qlogJ - m) * (2 - J);
      const p00 = m * f00 + s * c00;
      const p01 = m * f01 + s * c01;
      const p02 = m * f02 + s * c02;
      const p10 = m * f10 + s * c10;
      const p11 = m * f11 + s * c11;
      const p12 = m * f12 + s * c12;
      const p20 = m * f20 + s * c20;
      const p21 = m * f21 + s * c21;
      const p22 = m * f22 + s * c22;
      const hb0 = p00 * r00 + p01 * r01 + p02 * r02;
      const hb1 = p10 * r00 + p11 * r01 + p12 * r02;
      const hb2 = p20 * r00 + p21 * r01 + p22 * r02;
      const hc0 = p00 * r10 + p01 * r11 + p02 * r12;
      const hc1 = p10 * r10 + p11 * r11 + p12 * r12;
      const hc2 = p20 * r10 + p21 * r11 + p22 * r12;
      const hd0 = p00 * r20 + p01 * r21 + p02 * r22;
      const hd1 = p10 * r20 + p11 * r21 + p12 * r22;
      const hd2 = p20 * r20 + p21 * r21 + p22 * r22;
      grad[ib] += hb0;
      grad[ib + 1] += hb1;
      grad[ib + 2] += hb2;
      grad[ic] += hc0;
      grad[ic + 1] += hc1;
      grad[ic + 2] += hc2;
      grad[id] += hd0;
      grad[id + 1] += hd1;
      grad[id + 2] += hd2;
      grad[ia] -= hb0 + hc0 + hd0;
      grad[ia + 1] -= hb1 + hc1 + hd1;
      grad[ia + 2] -= hb2 + hc2 + hd2;
    }
  }
  return energy;
}
