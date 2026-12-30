import {
  Fn,
  attribute,
  cameraPosition,
  cross,
  float,
  length,
  mix,
  normalize,
  smoothstep,
  step,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

export function createEdgeMaterial() {
  const u = {
    width: uniform(0.03),
    passive: uniform(new THREE.Color('#1b1b1f')),
    relaxed: uniform(new THREE.Color('#f4a6b4')),
    active: uniform(new THREE.Color('#e3123b')),
  };
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const a = attribute('aA', 'vec3');
  const b = attribute('aB', 'vec3');
  const corner = attribute('aCorner', 'vec2');
  const tone = attribute('aTone', 'float');
  material.positionNode = Fn(() => {
    const p = mix(a, b, corner.x);
    const dir = normalize(b.sub(a));
    const toCam = normalize(cameraPosition.sub(p));
    const side = normalize(cross(dir, toCam));
    return p.add(side.mul(corner.y.mul(u.width).mul(0.5)));
  })();
  const muscle = mix(u.relaxed, u.active, tone.clamp(0, 1));
  material.colorNode = mix(u.passive, muscle, step(float(-0.5), tone));
  return { material, uniforms: u };
}

export function createDotMaterial() {
  const u = {
    radius: uniform(0.045),
    fill: uniform(new THREE.Color('#ffffff')),
    rim: uniform(new THREE.Color('#1b1b1f')),
  };
  const material = new THREE.MeshBasicNodeMaterial({ alphaTest: 0.5 });
  const c = attribute('aC', 'vec3');
  const corner = attribute('aCorner', 'vec2');
  material.positionNode = Fn(() => {
    const toCam = normalize(cameraPosition.sub(c));
    const side = normalize(cross(vec3(0, 1, 0.001), toCam));
    const up = cross(toCam, side);
    const lift = toCam.mul(u.radius);
    return c
      .add(lift)
      .add(side.mul(corner.x).add(up.mul(corner.y)).mul(u.radius));
  })();
  const r = length(corner);
  material.colorNode = mix(u.fill, u.rim, smoothstep(0.55, 0.7, r));
  material.opacityNode = step(r, float(1));
  return { material, uniforms: u };
}

export function setColor(uniformNode, hex) {
  uniformNode.value.set(hex);
}
