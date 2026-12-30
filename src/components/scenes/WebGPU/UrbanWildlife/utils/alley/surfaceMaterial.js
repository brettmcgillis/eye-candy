import {
  abs,
  cameraViewMatrix,
  color,
  float,
  normalWorldGeometry,
  positionWorld,
  texture,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

function triplanar(map, p, w) {
  return texture(map, p.zy)
    .mul(w.x)
    .add(texture(map, p.xz).mul(w.y))
    .add(texture(map, p.xy).mul(w.z));
}

function triplanarNormal(map, p, w, n, strength) {
  const unpack = (uvNode) => {
    const t = texture(map, uvNode).xyz.mul(2).sub(1);
    return vec3(t.xy.mul(strength), t.z);
  };
  const tx = unpack(p.zy);
  const ty = unpack(p.xz);
  const tz = unpack(p.xy);
  const wx = vec3(abs(tx.z).mul(n.x), tx.y.add(n.y), tx.x.add(n.z));
  const wy = vec3(ty.x.add(n.x), abs(ty.z).mul(n.y), ty.y.add(n.z));
  const wz = vec3(tz.x.add(n.x), tz.y.add(n.y), abs(tz.z).mul(n.z));
  return wx.mul(w.x).add(wy.mul(w.y)).add(wz.mul(w.z)).normalize();
}

export default function createSurfaceMaterial(
  maps,
  {
    tile = 1,
    tint = '#ffffff',
    roughness = 1,
    metalness = 0,
    normalStrength = 1,
  } = {}
) {
  const m = new THREE.MeshStandardNodeMaterial();
  const p = positionWorld.div(tile);
  const n = normalWorldGeometry;
  const w4 = abs(n).pow(4);
  const w = w4.div(w4.x.add(w4.y).add(w4.z));
  m.colorNode = triplanar(maps.diff, p, w).rgb.mul(color(tint));
  m.roughnessNode = triplanar(maps.rough, p, w).r.mul(roughness).clamp(0.04, 1);
  m.metalnessNode = float(metalness);
  const nW = triplanarNormal(maps.nor, p, w, n, normalStrength);
  m.normalNode = cameraViewMatrix.mul(vec4(nW, 0)).xyz.normalize();
  return m;
}
