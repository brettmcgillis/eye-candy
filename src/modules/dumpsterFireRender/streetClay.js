import { clay } from 'claymation/kit';
import {
  materialColor,
  mx_noise_vec3 as noise,
  normalView,
  positionLocal,
  positionViewDirection,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';

export default function streetClay(color, gpu, scale, pressed = false) {
  if (!gpu) {
    const material = clay(color, { scale, hand: pressed ? 1 : 0 });
    const u = material.userData.clay;
    return {
      material,
      setAmount(amount) {
        u.uClayDetail.value = 0.007 * (pressed ? 2.15 : 1.65) * amount;
        u.uClayGrip.value = (pressed ? 0.82 : 0.7) * amount;
        u.uClayPrints.value = 1.2;
        u.uClayWax.value = 1.3 * amount;
        u.uClayTint.value = 1.65 * amount;
        u.uClayBoil.value = (0.01 * amount) / scale;
        if (pressed) u.uClayHand.value = amount;
      },
    };
  }

  const material = new MeshPhysicalNodeMaterial({
    color,
    roughness: 0.69,
    sheen: 0.38,
    sheenColor: 0xffebda,
  });
  const strength = uniform(1);
  const p = positionLocal.mul(scale);
  const dents = noise(p.mul(2));
  const grain = noise(p.mul(vec3(20, 9, 20)));
  const pressedNormal = normalView
    .add(
      dents
        .mul(pressed ? 0.49 : 0.34)
        .add(grain.mul(0.13))
        .mul(strength)
    )
    .normalize();
  // Keep deep impressions facing the viewer at grazing angles for the sheen BRDF.
  const facing = pressedNormal.dot(positionViewDirection);
  material.normalNode = pressedNormal
    .add(positionViewDirection.mul(facing.negate().add(0.04).max(0)))
    .normalize();
  const shade = dents.x.mul(0.21).add(grain.y.mul(0.04)).sub(0.05);
  material.colorNode = materialColor.mul(
    vec4(vec3(shade.mul(strength).add(1)), 1)
  );
  return {
    material,
    setAmount(amount) {
      strength.value = amount;
    },
  };
}
