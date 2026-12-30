import React, { useState } from 'react';

import { createRoot, extend } from '@react-three/fiber';

import * as THREE from 'three';

import { useSkullTap } from '@modules/cumulusRender';
import CumulusStage from '@modules/cumulusRender/CumulusStage';

let state;
let canvas;
let scheme;
let root;
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

function Tapped({ config, onReady }) {
  const [clayScheme, setScheme] = useState(config.clayScheme);
  scheme = clayScheme;
  const c = useSkullTap({ ...config, clayScheme }, setScheme);
  return <CumulusStage config={c} onReady={onReady} />;
}

window.tapTest = {
  async init({ width, height }) {
    extend(THREE);
    canvas = document.createElement('canvas');
    document.body.style.margin = 0;
    document.body.appendChild(canvas);
    const gl = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true, antialias: true });
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    root = createRoot(canvas);
    await root.configure({ gl, frameloop: 'never', dpr: 1, shadows: 'soft', size: { width, height, top: 0, left: 0 }, camera: { fov: 20, near: 0.01, far: 100 } });
  },
  async load({ config, position, target }) {
    state = null;
    root.render(<Tapped config={config} onReady={(s) => { state = s; }} />);
    for (let i = 0; i < 2000 && !state; i += 1) await wait(20);
    state.camera.position.set(...position);
    state.camera.lookAt(...target);
    state.camera.updateMatrixWorld();
    state.advance(0, true);
  },
  async svg({ x, y, dx = 0 }) {
    const at = (type, px) => canvas.dispatchEvent(new PointerEvent(type, { clientX: px, clientY: y, isPrimary: true, button: 0, bubbles: true }));
    at('pointerdown', x);
    at('pointerup', x + dx);
  },
  async capture(view, seconds) {
    const { render } = state.gl;
    state.gl.render = () => {};
    let t = state.clock.elapsedTime;
    while (t < seconds - 1e-6) { t = Math.min(seconds, t + 1 / 30); state.advance(t, true); }
    await wait(120);
    state.gl.render = render;
    state.advance(seconds, true);
    const url = canvas.toDataURL('image/png');
    return { data: url.slice(url.indexOf(',') + 1), scheme };
  },
};
