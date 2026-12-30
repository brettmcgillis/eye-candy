/* eslint-disable no-param-reassign */
const DEG = Math.PI / 180;

const CERVICAL_BONES = [
  'c7_071',
  'c6_072',
  'c5_073',
  'c4_074',
  'c3_075',
  'c2_076',
  'c1_077',
];

function fingerCurl(side, base, mid, tip, sign) {
  return {
    [`${side}1_${base}`]: [0, 0, sign * 74],
    [`${side}2_${mid}`]: [0, 0, sign * 82],
    [`${side}3_${tip}`]: [0, 0, sign * 52],
  };
}

function softFingerCurve(side, base, mid, tip, sign, amount = 1) {
  return {
    [`${side}1_${base}`]: [0, 0, sign * 18 * amount],
    [`${side}2_${mid}`]: [0, 0, sign * 24 * amount],
    [`${side}3_${tip}`]: [0, 0, sign * 15 * amount],
  };
}

export const SKELETON_POSES = {
  one_in_the_hand: {
    abdomen_03: [2, -4, 0],
    chest_04: [3, -6, -1],
    neck_05: [9, -15, 3],
    head_06: [13, -19, 4],
    lowerJaw_09: [2, 0, 0],
    rCollar_017: [-2, 8, -3],
    rClavicle_069: [-2, 8, -3],
    rShldr_018: [-38, 30, 56],
    rForeArm_019: [18, 56, -8],
    rHand_020: [-18, 12, 14],
    rThumb1_021: [8, 18, 36],
    rThumb2_022: [6, 12, 26],
    rThumb3_023: [4, 10, 18],
    rIndex1_025: [0, -2, 2],
    rIndex2_026: [0, 0, 3],
    rIndex3_027: [0, 0, 2],
    ...fingerCurl('rMid', '028', '029', '030', 1),
    ...fingerCurl('rRing', '031', '032', '033', 1),
    ...fingerCurl('rPinky', '034', '035', '036', 1),
    lCollar_041: [0, -2, 3],
    lClavicle_068: [0, -2, 3],
    lShldr_042: [-6, -8, -74],
    lForeArm_043: [0, -22, 0],
    lHand_044: [0, -6, -6],
    ...softFingerCurve('lIndex', '049', '050', '051', -1, 0.9),
    ...softFingerCurve('lMid', '052', '053', '054', -1, 1.0),
    ...softFingerCurve('lRing', '055', '056', '057', -1, 1.1),
    ...softFingerCurve('lPinky', '058', '059', '060', -1, 1.2),
  },
  two_in_the_chest: {
    abdomen_03: [4, 0, 0],
    chest_04: [8, 2, 0],
    neck_05: [17, 2, 2],
    head_06: [25, 3, 4],
    lowerJaw_09: [2, 0, 0],
    rCollar_017: [-1, 5, -2],
    rClavicle_069: [-1, 5, -2],
    rShldr_018: [-22, 20, 62],
    rForeArm_019: [16, 48, -10],
    rHand_020: [-14, 14, 10],
    rThumb1_021: [10, -6, 12],
    ...softFingerCurve('rIndex', '025', '026', '027', 1, 1.05),
    ...softFingerCurve('rMid', '028', '029', '030', 1, 1.2),
    ...softFingerCurve('rRing', '031', '032', '033', 1, 1.3),
    ...softFingerCurve('rPinky', '034', '035', '036', 1, 1.4),
    lCollar_041: [-1, -5, 2],
    lClavicle_068: [-1, -5, 2],
    lShldr_042: [-22, -18, -60],
    lForeArm_043: [16, -46, 10],
    lHand_044: [-14, -14, -10],
    lThumb1_045: [10, 6, -12],
    ...softFingerCurve('lIndex', '049', '050', '051', -1, 1.05),
    ...softFingerCurve('lMid', '052', '053', '054', -1, 1.2),
    ...softFingerCurve('lRing', '055', '056', '057', -1, 1.3),
    ...softFingerCurve('lPinky', '058', '059', '060', -1, 1.4),
  },
};

export const SKELETON_POSE_OPTIONS = {
  'One In The Hand': 'one_in_the_hand',
  'Two In The Cage': 'two_in_the_chest',
};

export function captureRestRotations(root) {
  const rest = {};
  root.traverse((obj) => {
    if (obj.isBone) {
      rest[obj.name] = [obj.rotation.x, obj.rotation.y, obj.rotation.z];
    }
  });
  return rest;
}

export function applySkeletonPose(
  bones,
  rest,
  poseKey,
  timeSeconds,
  motionScale = 1
) {
  const pose = SKELETON_POSES[poseKey] || SKELETON_POSES.one_in_the_hand;

  // 12-second base period so idle motion loops cleanly with the camera sway.
  const breath = Math.sin((timeSeconds * Math.PI * 2) / 6) * motionScale;
  const sway = Math.sin((timeSeconds * Math.PI * 2) / 12) * motionScale;
  const nod = Math.sin((timeSeconds * Math.PI * 2) / 12 + 0.8) * motionScale;

  Object.entries(rest).forEach(([name, baseRot]) => {
    const bone = bones[name];
    if (!bone) return;
    const deg = pose[name];
    if (deg) {
      bone.rotation.set(deg[0] * DEG, deg[1] * DEG, deg[2] * DEG);
    } else {
      bone.rotation.set(baseRot[0], baseRot[1], baseRot[2]);
    }
  });

  // Distribute neck bend/turn across the cervical spine vertebrae (c7..c1)
  // so the skull stays anatomically seated on the cervical column.
  const neckDeg = pose.neck_05 || [0, 0, 0];
  const cervicalCount = CERVICAL_BONES.length;
  CERVICAL_BONES.forEach((name) => {
    const bone = bones[name];
    if (!bone) return;
    bone.rotation.set(
      ((neckDeg[0] + nod * 1.1) / cervicalCount) * DEG,
      ((neckDeg[1] + sway * 1.4) / cervicalCount) * DEG,
      (neckDeg[2] / cervicalCount) * DEG
    );
  });

  if (bones.abdomen_03) {
    bones.abdomen_03.rotation.x += breath * 0.7 * DEG;
    bones.abdomen_03.rotation.z += sway * 0.5 * DEG;
  }
  if (bones.chest_04) {
    bones.chest_04.rotation.x += breath * 1.1 * DEG;
    bones.chest_04.rotation.y += sway * 0.8 * DEG;
  }
  if (bones.neck_05) {
    bones.neck_05.rotation.x += nod * 1.1 * DEG;
    bones.neck_05.rotation.y += sway * 1.4 * DEG;
  }
  if (bones.head_06) {
    bones.head_06.rotation.x += nod * 1.8 * DEG;
    bones.head_06.rotation.y += sway * 2.2 * DEG;
    bones.head_06.rotation.z += breath * 0.8 * DEG;
  }
  if (bones.rCollar_017) {
    bones.rCollar_017.rotation.z -= breath * 0.7 * DEG;
  }
  if (bones.rClavicle_069) {
    bones.rClavicle_069.rotation.z -= breath * 0.7 * DEG;
  }
  if (bones.lCollar_041) {
    bones.lCollar_041.rotation.z += breath * 0.7 * DEG;
  }
  if (bones.lClavicle_068) {
    bones.lClavicle_068.rotation.z += breath * 0.7 * DEG;
  }
  if (bones.rForeArm_019) {
    bones.rForeArm_019.rotation.y += breath * 0.9 * DEG;
  }
  if (bones.rHand_020) {
    bones.rHand_020.rotation.z += sway * 1.1 * DEG;
  }
  if (bones.lForeArm_043) {
    bones.lForeArm_043.rotation.y -= breath * 0.9 * DEG;
  }
}
