const DEAD_ZONE = 0.18;
const TURN_SPEED = 2.4;
const TURN_CURVE = 1.4;
const FULL_STRIDE = 1.35;

// One thumb does it all: up and down walk, sideways turns. A thumb held
// roughly upright goes straight, and up to 45° off it still walks flat out.
export default function steerStick({ x, y }) {
  const push = Math.hypot(x, y);
  if (!push) return { back: 0, turn: 0 };
  const lean = Math.max(Math.abs(x) - DEAD_ZONE, 0) / (1 - DEAD_ZONE);
  const stride = Math.min((Math.abs(y) / push) * FULL_STRIDE, 1) * push;
  return {
    back: Math.sign(y) * (Math.abs(y) > DEAD_ZONE ? stride : 0),
    turn: -Math.sign(x) * lean ** TURN_CURVE * TURN_SPEED,
  };
}
