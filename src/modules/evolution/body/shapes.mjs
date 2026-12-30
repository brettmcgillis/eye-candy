export function ellipsoid(cx, cy, cz, rx, ry, rz) {
  return (x, y, z) => {
    const px = (x - cx) / rx;
    const py = (y - cy) / ry;
    const pz = (z - cz) / rz;
    const k = Math.sqrt(px * px + py * py + pz * pz);
    return (k - 1) * Math.min(rx, ry, rz);
  };
}

export function capsule(a, b, r) {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const len2 = bax * bax + bay * bay + baz * baz || 1;
  return (x, y, z) => {
    const pax = x - a[0];
    const pay = y - a[1];
    const paz = z - a[2];
    const t = Math.max(
      0,
      Math.min(1, (pax * bax + pay * bay + paz * baz) / len2)
    );
    return Math.hypot(pax - bax * t, pay - bay * t, paz - baz * t) - r;
  };
}

export function smoothUnion(parts, k) {
  return (x, y, z) => {
    let d = parts[0](x, y, z);
    for (let i = 1; i < parts.length; i += 1) {
      const e = parts[i](x, y, z);
      const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (e - d)) / k));
      d = e * (1 - h) + d * h - k * h * (1 - h);
    }
    return d;
  };
}
