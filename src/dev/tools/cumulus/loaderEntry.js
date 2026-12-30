import { loadClayBake } from '@app/scaffold/loader/clayBake';
import { drawLayers } from '@app/scaffold/loader/drawFrame';
import { getLoader } from '@app/scaffold/loader/loaders';
import { FRAME, INK, SQUARES_V } from '@app/scaffold/loader/primitives';

// The phone width the app lays the loader out for: Loader.jsx draws it at
// min(60vmin, 320px).
const PHONE_WIDTH = 390;

let loader;
let context;
window.clayLoader = {
  async init({ width, height, motion, style }) {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width, height });
    context = canvas.getContext('2d', { willReadFrequently: true });
    loader = getLoader(motion, style);
    if (!(await loadClayBake())) throw new Error('clay loader atlas missing');
  },
  capture(view, seconds) {
    const { canvas } = context;
    const { width, height } = canvas;
    // The clay style boils on the page clock.
    performance.now = () => seconds * 1000;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = INK.paper;
    context.fillRect(0, 0, width, height);
    const size = (Math.min(PHONE_WIDTH * 0.6, 320) * width) / PHONE_WIDTH;
    context.translate((width - size) / 2, (height - size) / 2);
    context.scale(size / FRAME, size / FRAME);
    context.imageSmoothingQuality = 'high';
    drawLayers(context, loader.motion.frame(SQUARES_V, seconds), loader.style);
    const url = canvas.toDataURL('image/png');
    return { data: url.slice(url.indexOf(',') + 1), height, width };
  },
};
