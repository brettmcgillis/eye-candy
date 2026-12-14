import React, { memo, useEffect, useRef } from 'react';

const WIDTH = 96;
const HEIGHT = 128;

const Cover = memo(function Cover({ kind }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!kind || kind === 'black') return undefined;
    const context = canvasRef.current.getContext('2d');
    const image = context.createImageData(WIDTH, HEIGHT);
    let frame = 0;
    const draw = () => {
      for (let i = 0; i < image.data.length; i += 4) {
        const band = Math.floor(i / 4 / WIDTH) % 7 === 0 ? 70 : 0;
        const value = Math.random() * 130 + band;
        image.data[i] = value;
        image.data[i + 1] = value;
        image.data[i + 2] = value * 1.08;
        image.data[i + 3] = 255;
      }
      context.putImageData(image, 0, 0);
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [kind]);

  if (!kind) return null;
  return kind !== 'black' ? (
    <canvas
      ref={canvasRef}
      className="story-cover"
      height={HEIGHT}
      width={WIDTH}
    />
  ) : (
    <div className="story-cover" />
  );
});

export default Cover;
