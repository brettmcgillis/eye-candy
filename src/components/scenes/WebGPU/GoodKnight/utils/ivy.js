import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Vector3,
} from 'three/webgpu';

import { mulberry32 } from '@utils/noise2d';

export default function ivyGeometry(placements, origin) {
  const rand = mulberry32(83);
  const pos = [];
  const roots = [];
  const growth = [];
  const rgb = [];
  const stalk = new Color('#547321');
  const lime = new Color('#afcb37');
  const dark = new Color('#2e601e');
  function vertex(p, root, t, c, k = 1) {
    pos.push(p.x - origin.x, p.y - origin.y, p.z - origin.z);
    roots.push(root.x - origin.x, root.y - origin.y, root.z - origin.z);
    growth.push(t);
    rgb.push(c.r * k, c.g * k, c.b * k);
  }
  function trail(path, count, start, range) {
    let last = path(0);
    const side = new Vector3(0.004, 0, 0.003);
    for (let i = 1; i <= count; i += 1) {
      const u = i / count;
      const p = path(u);
      const t = start + u * range;
      const low = t - range / count;
      vertex(last.clone().sub(side), last, low, stalk);
      vertex(last.clone().add(side), last, low, stalk);
      vertex(p.clone().add(side), p, t, stalk);
      vertex(p.clone().add(side), p, t, stalk);
      vertex(p.clone().sub(side), p, t, stalk);
      vertex(last.clone().sub(side), last, low, stalk);
      if (i % 3 === 0) {
        const a = rand() * Math.PI * 2;
        const scale = 0.032 + rand() * 0.034;
        const dir = new Vector3(Math.cos(a), rand() - 0.86, Math.sin(a))
          .normalize()
          .multiplyScalar(scale);
        const cross = new Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(
          scale * 0.46
        );
        const tip = p.clone().add(dir);
        const base = p.clone().addScaledVector(dir, 0.31);
        const c = dark.clone().lerp(lime, rand());
        for (let s = -1; s <= 1; s += 2) {
          const edge = base.clone().addScaledVector(cross, s);
          const shoulder = edge
            .clone()
            .addScaledVector(dir, -0.32)
            .addScaledVector(cross, -0.42 * s);
          const mid = base.clone().add(new Vector3(0, 0.012, 0));
          vertex(p, p, t, c);
          vertex(shoulder, p, t, c);
          vertex(mid, p, t, c, 0.5);
          vertex(shoulder, p, t, c);
          vertex(edge, p, t, c);
          vertex(mid, p, t, c, 0.5);
          vertex(edge, p, t, c);
          vertex(tip, p, t, c, 1.2);
          vertex(mid, p, t, c, 0.5);
        }
      }
      last = p;
    }
  }
  for (let strand = 0; strand < 4; strand += 1) {
    trail(
      (u) => {
        const y = 0.91 + u * 0.46;
        const angle = strand * 1.57 + u * 5.2 + 0.48 * Math.sin(u * 9);
        return new Vector3(
          Math.cos(angle) * (0.155 + 0.041 * u),
          y,
          0.025 + Math.sin(angle) * (0.151 + 0.028 * u)
        );
      },
      96,
      0,
      0.45
    );
  }
  placements.forEach(({ world, gap, host }, i) => {
    if (host !== 'chest' || i % 3 === 1) return;
    trail(
      (u) =>
        new Vector3(
          Math.cos(16 * u) * 0.027,
          gap * (1 - u),
          Math.sin(16 * u) * 0.025
        ).applyMatrix4(world),
      42,
      0.26 + rand() * 0.21,
      0.46
    );
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(rgb, 3));
  geometry.setAttribute('root', new Float32BufferAttribute(roots, 3));
  geometry.setAttribute('growth', new Float32BufferAttribute(growth, 1));
  geometry.computeVertexNormals();
  return geometry;
}
