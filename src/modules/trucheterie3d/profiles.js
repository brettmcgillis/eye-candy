// Cross-sections in the tube's own frame, unit radius: `a` across the strand
// (horizontal), `b` up. Every profile fits inside the unit circle, which is
// what keeps the kernel's clearance guarantee true whatever the profile.
// A point repeated with a different normal is a hard edge.
function round(segments) {
  return Array.from({ length: segments }, (_, i) => {
    const t = (i / segments) * Math.PI * 2;
    const a = Math.cos(t);
    const b = Math.sin(t);
    return { a, b, na: a, nb: b };
  });
}

function half(segments) {
  const arc = Math.max(2, Math.round(segments / 2));
  const top = Array.from({ length: arc + 1 }, (_, i) => {
    const t = (i / arc) * Math.PI;
    const a = Math.cos(t);
    const b = Math.sin(t);
    return { a, b, na: a, nb: b };
  });
  return [
    ...top,
    { a: -1, b: 0, na: 0, nb: -1 },
    { a: 1, b: 0, na: 0, nb: -1 },
  ];
}

const POWER = 4;
const signedPow = (v, p) => Math.sign(v) * Math.abs(v) ** p;

function ribbon(segments, height) {
  return Array.from({ length: segments }, (_, i) => {
    const t = (i / segments) * Math.PI * 2;
    const a = signedPow(Math.cos(t), 2 / POWER);
    const b = signedPow(Math.sin(t), 2 / POWER) * height;
    const ga = signedPow(a, POWER - 1);
    const gb = signedPow(b / height, POWER - 1) / height;
    const length = Math.hypot(ga, gb) || 1;
    return { a, b, na: ga / length, nb: gb / length };
  });
}

// Sculpted architectural bevel (typo.toys/gadget aesthetic): flat top face,
// crisp 45-degree chamfered shoulders catching specular rim light, vertical
// milled walls, and a flat base. Every vertex stays strictly inside the unit
// circle (a^2 + b^2 <= 1) so the kernel's clearance guarantee holds.
function monolith() {
  const s = Math.SQRT1_2;
  const topA = 0.64;
  const topB = 0.76;
  const wallA = 0.94;
  const shoulderB = 0.34;
  const baseB = -0.34;
  const botB = -0.76;
  return [
    // Right vertical wall -> right upper chamfer -> flat top -> left upper chamfer
    { a: wallA, b: baseB, na: 1, nb: 0 },
    { a: wallA, b: shoulderB, na: 1, nb: 0 },
    { a: wallA, b: shoulderB, na: s, nb: s },
    { a: topA, b: topB, na: s, nb: s },
    { a: topA, b: topB, na: 0, nb: 1 },
    { a: -topA, b: topB, na: 0, nb: 1 },
    { a: -topA, b: topB, na: -s, nb: s },
    { a: -wallA, b: shoulderB, na: -s, nb: s },
    // Left vertical wall -> left lower chamfer -> flat bottom -> right lower chamfer
    { a: -wallA, b: shoulderB, na: -1, nb: 0 },
    { a: -wallA, b: baseB, na: -1, nb: 0 },
    { a: -wallA, b: baseB, na: -s, nb: -s },
    { a: -topA, b: botB, na: -s, nb: -s },
    { a: -topA, b: botB, na: 0, nb: -1 },
    { a: topA, b: botB, na: 0, nb: -1 },
    { a: topA, b: botB, na: s, nb: -s },
    { a: wallA, b: baseB, na: s, nb: -s },
  ];
}

export default function profileRing({
  ribbonHeight,
  tubeProfile,
  tubeSegments,
}) {
  const segments = Math.max(4, Math.round(tubeSegments));
  if (tubeProfile === 'half') return half(segments);
  if (tubeProfile === 'ribbon') return ribbon(segments, ribbonHeight);
  if (tubeProfile === 'monolith') return monolith();
  return round(segments);
}
