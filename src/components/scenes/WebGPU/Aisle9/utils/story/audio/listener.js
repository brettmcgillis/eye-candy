const FIELDS = [
  ['positionX', 'positionY', 'positionZ'],
  ['forwardX', 'forwardY', 'forwardZ'],
  ['upX', 'upY', 'upZ'],
];
const SMOOTH = 0.04;
const JUMP_METRES = 0.5;
const JUMP_TURN = 0.35;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The listener follows the camera, in metres, in the same frame as every
// emitter. Walks glide; a cut jumps (over a few ms, so it does not click).
export default function createListener(ctx) {
  const { listener } = ctx;
  let last = null;

  const isCut = ({ forward, position }) =>
    last &&
    (Math.hypot(...position.map((v, i) => v - last.position[i])) >
      JUMP_METRES ||
      Math.acos(Math.min(1, dot(forward, last.forward))) > JUMP_TURN);

  return (when, pose) => {
    const cut = !last || isCut(pose);
    if (!listener.positionX) {
      listener.setPosition(...pose.position);
      listener.setOrientation(...pose.forward, ...pose.up);
    } else {
      [pose.position, pose.forward, pose.up].forEach((vector, group) =>
        FIELDS[group].forEach((field, i) => {
          const param = listener[field];
          if (!last || cut) {
            param.cancelScheduledValues(when);
            param.setValueAtTime(
              last ? last[['position', 'forward', 'up'][group]][i] : vector[i],
              when
            );
            param.linearRampToValueAtTime(vector[i], when + 0.02);
          } else param.setTargetAtTime(vector[i], when, SMOOTH);
        })
      );
    }
    last = pose;
  };
}
