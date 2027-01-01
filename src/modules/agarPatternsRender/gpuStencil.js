import { Fn, instanceIndex, ivec2, textureLoad, textureStore } from 'three/tsl';
import {
  DataTexture,
  FloatType,
  NearestFilter,
  RGBAFormat,
} from 'three/webgpu';

import { writeOnly } from '@utils/storageField';

function createFloatPlane(n) {
  const tex = new DataTexture(new Float32Array(n * n * 4), n, n);
  tex.format = RGBAFormat;
  tex.type = FloatType;
  tex.minFilter = NearestFilter;
  tex.magFilter = NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// Reusable WebGPU uploader that copies CPU-synthesized (mass, bed, signal)
// Float32 RGBA planes directly into Agar's StorageTexture triad [a[0], a[1], a[2]].
export default function createPatternUploader(n, targets) {
  const [massDst, bedDst, signalDst] = targets.map(writeOnly);
  const srcMass = createFloatPlane(n);
  const srcBed = createFloatPlane(n);
  const srcSignal = createFloatPlane(n);

  const copyPass = Fn(() => {
    const p = ivec2(instanceIndex.mod(n), instanceIndex.div(n));
    textureStore(massDst, p, textureLoad(srcMass, p));
    textureStore(bedDst, p, textureLoad(srcBed, p));
    textureStore(signalDst, p, textureLoad(srcSignal, p));
  })().compute(n * n);

  function upload(gl, field) {
    if (field.n !== n) {
      throw new Error(
        `Pattern grid mismatch: expected ${n}, received ${field.n}`
      );
    }
    srcMass.image.data.set(field.mass);
    srcBed.image.data.set(field.bed);
    srcSignal.image.data.set(field.signal);
    srcMass.needsUpdate = true;
    srcBed.needsUpdate = true;
    srcSignal.needsUpdate = true;
    gl.compute(copyPass);
  }

  function dispose() {
    copyPass.dispose();
    srcMass.dispose();
    srcBed.dispose();
    srcSignal.dispose();
  }

  return { upload, dispose };
}
