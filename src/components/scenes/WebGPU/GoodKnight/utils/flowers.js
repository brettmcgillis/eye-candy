import { BufferGeometry, Color, Float32BufferAttribute } from 'three/webgpu';

import { mulberry32 } from '@utils/noise2d';

export default function wildflowers(mood) {
  const rng = mulberry32(541);
  const positions = [];
  const colors = [];
  const green = new Color('#364a19');
  const heart = new Color('#2c1020');
  const pale = new Color(mood === 'mist' ? '#b0bfc7' : '#fff2d1');
  const red = new Color(mood === 'night' ? '#ff3c13' : '#e41c0c');
  const point = (x, y, z, c, k = 1) => {
    positions.push(x, y, z);
    colors.push(c.r * k, c.g * k, c.b * k);
  };
  for (let cluster = 0; cluster < 225; cluster += 1) {
    const a = rng() * Math.PI * 2;
    const r = 0.54 + rng() * 3.27;
    const poppy = rng() < (mood === 'mist' ? 0.07 : 0.41);
    const c = poppy ? red : pale;
    for (let j = 0; j < 6; j += 1) {
      const x = Math.cos(a) * r + rng() * 0.38 - 0.19;
      const z = Math.sin(a) * r + rng() * 0.38 - 0.19;
      const h = 0.13 + 0.15 * rng();
      const radius = (poppy ? 0.034 : 0.015) * (0.46 + rng() * 0.68);
      const tilt = rng() - 0.5;
      const count = poppy ? 10 : 6;
      if (Math.abs(x) > 0.47 || Math.abs(z) > 0.97) {
        point(x - 0.003, 0, z - 0.002, green);
        point(x + 0.003, 0, z + 0.002, green);
        point(x, h, z, green);
        for (let petal = 0; petal < count; petal += 1) {
          const theta = (petal * Math.PI * 2) / count;
          const edge = theta + (Math.PI * 2) / count;
          const dx = Math.cos(theta) * radius;
          const dz = Math.sin(theta) * radius;
          const dy = tilt * dx + radius * (poppy ? 0.54 : 0.25);
          const k = 0.62 + 0.72 * rng();
          point(x, h, z, c, 0.34);
          point(x + dx, h + dy, z + dz, c, k);
          point(
            x + Math.cos(edge) * radius,
            h + tilt * Math.cos(edge) * radius + radius * (poppy ? 0.61 : 0.19),
            z + Math.sin(edge) * radius,
            c,
            k
          );
        }
        point(x - radius * 0.4, h + radius * 0.28, z, heart);
        point(x + radius * 0.4, h + radius * 0.28, z, heart);
        point(x, h + radius * 0.35, z + radius * 0.4, heart);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
