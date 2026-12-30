import { useCallback, useEffect, useRef, useState } from 'react';

const HUD_MS = 200;

export default function useSimulation(
  spec,
  { speed, paused, physics, restartKey }
) {
  const workerRef = useRef(null);
  const epochRef = useRef(0);
  const framesRef = useRef({ prev: null, curr: null, at: 0, interval: 33 });
  const eventsRef = useRef([]);
  const [layout, setLayout] = useState(null);
  const [hud, setHud] = useState(null);
  const hudAt = useRef(0);

  useEffect(() => {
    const worker = new Worker(
      new URL('../utils/sim.worker.js', import.meta.url),
      {
        type: 'module',
      }
    );
    worker.onmessage = ({ data }) => {
      if (data.epoch !== epochRef.current) return;
      if (data.type === 'layout') {
        framesRef.current = { prev: null, curr: null, at: 0, interval: 33 };
        setLayout({ bodies: data.bodies, minA: data.minA, epoch: data.epoch });
        return;
      }
      const f = framesRef.current;
      const now = performance.now();
      if (f.curr)
        f.interval = f.interval * 0.8 + Math.min(100, now - f.at) * 0.2;
      f.prev = f.curr;
      f.curr = data;
      f.at = now;
      if (data.events.length) eventsRef.current.push(...data.events);
      if (now - hudAt.current > HUD_MS) {
        hudAt.current = now;
        setHud({
          time: data.time,
          fitness: data.fitness,
          reached: data.reached,
          score: data.score,
        });
      }
    };
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!spec) return;
    epochRef.current += 1;
    workerRef.current?.postMessage({
      type: 'start',
      epoch: epochRef.current,
      ...spec,
    });
  }, [spec, restartKey]);

  useEffect(() => {
    workerRef.current?.postMessage({ type: 'speed', value: speed });
  }, [speed]);

  useEffect(() => {
    workerRef.current?.postMessage({ type: 'pause', value: paused });
  }, [paused]);

  useEffect(() => {
    workerRef.current?.postMessage({ type: 'physics', params: physics });
  }, [physics]);

  const send = useCallback(
    (message) => workerRef.current?.postMessage(message),
    []
  );

  return { eventsRef, framesRef, hud, layout, send };
}
