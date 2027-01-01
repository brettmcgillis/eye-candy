import {
  cameraProjectionMatrix,
  color,
  float,
  hash,
  instanceIndex,
  mix,
  normalView,
  positionLocal,
  positionView,
  positionViewDirection,
  refract,
  screenUV,
  smoothstep,
  texture,
  varying,
  vec2,
  vec3,
  viewportSharedTexture,
} from 'three/tsl';

export function meniscus(center, height, r, mass, amber) {
  const v = positionLocal;
  const phase = hash(instanceIndex.add(938));
  const fog = smoothstep(80, 142, mass.x.add(mass.z).add(mass.w));
  const radius = r.mul(fog.mul(0.72).oneMinus());
  const merge = smoothstep(0.42, 0.9, phase).mul(
    smoothstep(15, 46, mass.x.add(mass.z).add(mass.w)).oneMinus()
  );
  const neck = v.x.mul(v.x).mul(2).sub(0.65).mul(merge).add(1);
  const lobe = vec3(
    v.x.mul(merge.mul(1.15).add(1)),
    v.y.mul(neck).mul(0.84).max(-0.32),
    v.z.mul(neck)
  );
  const angle = hash(instanceIndex.add(612)).mul(6.28);
  const body = vec3(
    lobe.x.mul(angle.cos()).sub(lobe.z.mul(angle.sin())),
    lobe.y,
    lobe.z.mul(angle.cos()).add(lobe.x.mul(angle.sin()))
  );
  const positionNode = body
    .mul(radius)
    .add(
      vec3(center.x, height.add(radius.mul(0.33)).add(0.003), center.y.negate())
    );
  const tint = varying(mix(amber, color('#c81914'), smoothstep(0, 1, mass.w)));
  const incident = positionViewDirection.negate();
  const ray = refract(incident, normalView, 1 / 1.335);
  const facing = normalView.dot(positionViewDirection).saturate();
  const shift = ray.xy
    .sub(incident.xy)
    .mul(vec2(1, -1))
    .mul(varying(radius))
    .mul(cameraProjectionMatrix.element(1).y)
    .div(positionView.z.abs().max(0.01));
  const backdrop = viewportSharedTexture(
    screenUV.add(shift).clamp(vec2(0.002), vec2(0.998))
  ).rgb;
  const absorption = tint.max(vec3(0.006)).log().mul(facing.mul(0.56)).exp();
  const catchlight = smoothstep(
    0.82,
    0.93,
    normalView.y.sub(normalView.x.mul(0.38))
  ).mul(smoothstep(0.11, 0.19, normalView.x.add(0.26).abs()).oneMinus());
  const colorNode = tint.mul(0.086);
  const emissiveNode = backdrop
    .mul(absorption)
    .mul(0.91)
    .add(tint.mul(facing).mul(0.09))
    .add(vec3(1, 0.95, 0.86).mul(catchlight).mul(2.2));
  const opacityNode = float(0.97);
  const roughnessNode = float(0.105);
  return { positionNode, colorNode, emissiveNode, opacityNode, roughnessNode };
}
export function slime(sim, p, bulk) {
  const read = (at) => texture(sim.bed, at).level(0).w;
  const left = read(p.sub(vec2(0.004, 0)));
  const right = read(p.add(vec2(0.004, 0)));
  const top = read(p.add(vec2(0, 0.004)));
  const bottom = read(p.sub(vec2(0, 0.004)));
  const flow = read(p)
    .mul(0.36)
    .add(left.add(right).add(top).add(bottom).mul(0.16));
  const normal = vec3(left.sub(right), 0.93, bottom.sub(top)).normalize();
  const grazing = normal.dot(vec3(-0.51, 0.75, 0.42)).max(0);
  const glint = normal
    .dot(vec3(-0.41, 0.82, 0.4))
    .saturate()
    .pow(48);
  const pulse = sim.u.clock
    .mul(2.8)
    .sub(p.x.mul(68))
    .add(p.y.mul(46))
    .add(flow.mul(3))
    .sin();
  const flesh = mix(
    color('#b56a06'),
    color('#ffd744'),
    flow.mul(0.82).add(pulse.mul(0.16)).saturate()
  );
  const edge = smoothstep(0.03, 0.59, flow);
  const wet = flesh
    .mul(grazing.mul(0.79).add(0.22))
    .add(bulk.mul(0.15))
    .add(vec3(1, 0.95, 0.81).mul(glint.mul(1.7)));
  return mix(bulk, wet, edge.mul(0.97));
}
