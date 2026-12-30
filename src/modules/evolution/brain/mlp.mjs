export function mlpSize({ inputs, hidden, outputs }) {
  return inputs * hidden + hidden + hidden * outputs + outputs;
}

export function initMlp(spec, rng, outputScale = 0.1) {
  const params = new Float64Array(mlpSize(spec));
  const { inputs, hidden, outputs } = spec;
  const s1 = 1 / Math.sqrt(inputs);
  const s2 = outputScale / Math.sqrt(hidden);
  let o = 0;
  for (let i = 0; i < inputs * hidden; i += 1) {
    params[o] = rng.range(-s1, s1);
    o += 1;
  }
  o += hidden;
  for (let i = 0; i < hidden * outputs; i += 1) {
    params[o] = rng.range(-s2, s2);
    o += 1;
  }
  return params;
}

export function forwardMlp(spec, params, input, out, hiddenBuf) {
  const { inputs, hidden, outputs } = spec;
  const b1 = inputs * hidden;
  const w2 = b1 + hidden;
  const b2 = w2 + hidden * outputs;
  for (let h = 0; h < hidden; h += 1) {
    let sum = params[b1 + h];
    const row = h * inputs;
    for (let i = 0; i < inputs; i += 1) sum += params[row + i] * input[i];
    hiddenBuf[h] = sum > 0 ? sum : 0;
  }
  for (let k = 0; k < outputs; k += 1) {
    let sum = params[b2 + k];
    const row = w2 + k * hidden;
    for (let h = 0; h < hidden; h += 1) sum += params[row + h] * hiddenBuf[h];
    out[k] = Math.tanh(sum);
  }
}
