export function noiseBuffer(ctx, seconds = 4) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 9;
  for (let i = 0; i < data.length; i += 1) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return buffer;
}

export function gainTo(ctx, destination, value = 0) {
  const gain = ctx.createGain();
  gain.gain.value = value;
  gain.connect(destination);
  return gain;
}

export function tone(ctx, destination, { frequency, level, type = 'sine' }) {
  const oscillator = ctx.createOscillator();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  oscillator.connect(gainTo(ctx, destination, level));
  oscillator.start();
  return oscillator;
}

export function filterTo(ctx, destination, { frequency, q = 0.7, type }) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  filter.connect(destination);
  return filter;
}

export function hiss(ctx, destination, { frequency, level, q = 0.7, type }) {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  source.loop = true;
  source.connect(
    filterTo(ctx, gainTo(ctx, destination, level), { frequency, q, type })
  );
  source.start();
}

export function setPoint(point, [x, y, z]) {
  const { positionX, positionY, positionZ } = point;
  if (positionX) {
    positionX.value = x;
    positionY.value = y;
    positionZ.value = z;
  } else point.setPosition(x, y, z);
}

export function makePanner(ctx, destination, position, { ref, rolloff }) {
  const panner = ctx.createPanner();
  panner.panningModel = 'equalpower';
  panner.distanceModel = 'inverse';
  panner.refDistance = ref;
  panner.rolloffFactor = rolloff;
  setPoint(panner, position);
  panner.connect(destination);
  return panner;
}
