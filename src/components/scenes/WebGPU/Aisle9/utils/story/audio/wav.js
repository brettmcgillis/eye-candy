export default function toWav(buffer) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i)
  );
  const count = channels.length;
  const frames = channels[0].length;
  const view = new DataView(new ArrayBuffer(44 + frames * count * 2));
  const text = (offset, value) =>
    [...value].forEach((char, i) =>
      view.setUint8(offset + i, char.charCodeAt(0))
    );
  text(0, 'RIFF');
  view.setUint32(4, 36 + frames * count * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, count, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * count * 2, true);
  view.setUint16(32, count * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, frames * count * 2, true);
  for (let i = 0; i < frames; i += 1)
    for (let c = 0; c < count; c += 1)
      view.setInt16(
        44 + (i * count + c) * 2,
        Math.max(-1, Math.min(1, channels[c][i])) * 32767,
        true
      );
  const bytes = new Uint8Array(view.buffer);
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 32768)
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 32768)));
  return btoa(chunks.join(''));
}
