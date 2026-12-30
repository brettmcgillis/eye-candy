import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { sd } from 'claymation/kit';
import { Color, Object3D } from 'three';

import { clayBall, sculptClay } from '@modules/claymation';
import { performanceRing } from '@modules/cumulus';
import { createRng } from '@modules/flora';

import CloudRain from './CloudRain';
import { isPerforming, momentTime, performanceTime, ramp } from './clayMoments';
import haloTubes from './haloTubes';
import useClayFinish from './useClayFinish';

const WHITE = new Color('#ffffff');

function stepColorIndex(index, count, direction, step) {
  if (!count || direction === 'off' || !step) return index;
  const shift = direction === 'inward' ? step : -step;
  return (((index + shift) % count) + count) % count;
}

function Batch({
  controls,
  geometry,
  items,
  tint,
  speed = 0,
  shake = false,
  bandColors = null,
  colorStep = 'off',
  colorStepSpeed = 4,
  grow = null,
}) {
  const ref = useRef();
  const part = shake ? 'Censor' : 'Cloud';
  const finish = useClayFinish(controls, part);
  const fps = controls[`clay${part}Fps`];
  const material = useMemo(
    () => finish(tint, shake ? 0.012 : 0.018, { vertexColors: true }),
    [tint, finish, shake]
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const pose = useMemo(() => new Object3D(), []);
  const last = useRef(-1);
  const lastColorStep = useRef(-1);
  const lastGrow = useRef(null);

  function arrange(frame) {
    const time = fps ? (frame * speed) / fps : 0;
    for (let i = 0; i < items.length; i += 1) {
      const { position, size, angle } = items[i];
      const t = time * 3 + angle;
      pose.position.set(...position);
      if (shake) {
        const { tilt, twist, squash } = items[i];
        pose.rotation.set(tilt, twist, angle);
        pose.scale.set(size * squash, size / squash, size);
        if (grow) {
          const band = grow.current[items[i].bandIndex] ?? 1;
          // Cubes pop in whole, as if set down by hand.
          if (band < 0.93) pose.scale.setScalar(0);
        }
      } else {
        if (speed) {
          pose.position.x += 0.13 * Math.cos(t);
          pose.position.y += 0.18 * Math.sin(t);
        }
        pose.rotation.set(angle * 0.4, angle * 0.2, angle + time * 0.12);
        pose.scale.setScalar(size);
      }
      pose.updateMatrix();
      ref.current.setMatrixAt(i, pose.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    last.current = frame;
    lastGrow.current = grow?.current;
  }

  function applyColors(step) {
    if (!ref.current) return;
    if (bandColors) {
      const count = bandColors.length;
      for (let i = 0; i < items.length; i += 1) {
        const src = stepColorIndex(items[i].bandIndex, count, colorStep, step);
        ref.current.setColorAt(i, bandColors[src]);
      }
    } else {
      const color = new Color();
      for (let i = 0; i < items.length; i += 1) {
        ref.current.setColorAt(i, color.set(items[i].shade));
      }
    }
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    lastColorStep.current = step;
  }

  useLayoutEffect(() => {
    lastColorStep.current = -1;
    applyColors(0);
    arrange(0);
    ref.current.computeBoundingSphere();
  }, [
    items,
    geometry,
    material,
    fps,
    speed,
    bandColors,
    colorStep,
    colorStepSpeed,
    grow,
  ]);

  useFrame(({ clock }) => {
    if ((speed && fps > 0) || grow) {
      const frame = Math.floor(clock.elapsedTime * fps + 1e-6);
      const grown = grow && lastGrow.current !== grow.current;
      if (last.current !== frame || grown) arrange(frame);
    }
    if (bandColors) {
      const step =
        colorStep === 'off' || colorStepSpeed <= 0
          ? 0
          : Math.floor(clock.elapsedTime * colorStepSpeed + 1e-6);
      if (lastColorStep.current !== step) applyColors(step);
    }
  });

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow
      receiveShadow
    />
  );
}

function ClayPixels({
  controls,
  pixelSize,
  innerRadius,
  rings,
  bandColors,
  colorStep,
  colorStepSpeed,
  grow,
}) {
  const geometry = useMemo(
    () =>
      sculptClay(
        sd.box(0, 0, 0, 0.48, 0.48, 0.48, 0.15),
        [-0.65, -0.65, -0.65, 0.65, 0.65, 0.65],
        13,
        0.04
      ),
    []
  );
  const items = useMemo(() => {
    const rng = createRng('cubes');
    let outer = innerRadius;
    const bands = rings.map(({ width, color }) => {
      outer += width;
      return { edge: outer, color };
    });
    const n = Math.min(24, Math.max(6, Math.round(240 / pixelSize)));
    const step = outer / n;
    const cubes = [];
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const r = Math.hypot(x + 0.5, y + 0.5) * step;
        if (r >= innerRadius && r <= outer) {
          const found = bands.findIndex((b) => r <= b.edge);
          const bandIndex = found >= 0 ? found : bands.length - 1;
          cubes.push({
            position: [
              -(x + 0.5) * step,
              (y + 0.5) * step,
              (rng() - 0.5) * step * 0.16,
            ],
            size: step,
            angle: Math.floor(rng() * 4) * (Math.PI / 2) + (rng() - 0.5) * 0.14,
            tilt: (rng() - 0.5) * 0.12,
            twist: (rng() - 0.5) * 0.12,
            squash: 0.95 + rng() * 0.1,
            bandIndex,
            shade: bands[bandIndex].color,
          });
        }
      }
    }
    return cubes;
  }, [pixelSize, rings, innerRadius]);
  return (
    <Batch
      geometry={geometry}
      items={items}
      tint="#ffffff"
      controls={controls}
      shake
      bandColors={bandColors}
      colorStep={colorStep}
      colorStepSpeed={colorStepSpeed}
      grow={grow}
    />
  );
}

export function ClayCloud({ controls: c }) {
  const geometry = useMemo(clayBall, []);
  const items = useMemo(() => {
    const rng = createRng(String(c.cloudSeed));
    return Array.from(
      { length: Math.max(1, Math.min(24, c.cloudSegments)) },
      () => ({
        position: [
          (rng() - 0.5) * c.cloudBoundsX * 2,
          (rng() - 0.5) * c.cloudBoundsY * 2,
          (rng() - 0.5) * c.cloudBoundsZ * 2,
        ],
        size: c.cloudVolume * (0.18 + 0.23 * rng()),
        angle: rng() * 6,
        shade: rng() > 0.5 ? '#ffffff' : '#eef3f8',
      })
    );
  }, [
    c.cloudSeed,
    c.cloudSegments,
    c.cloudVolume,
    c.cloudBoundsX,
    c.cloudBoundsY,
    c.cloudBoundsZ,
  ]);
  return (
    <CloudRain controls={c}>
      <Batch
        geometry={geometry}
        items={items}
        speed={c.cloudSpeed}
        tint={c.cloudColor}
        controls={c}
      />
    </CloudRain>
  );
}

export function ClayHalo({
  controls,
  innerRadius,
  rings,
  pixels,
  pixelSize,
  colorStep = 'off',
  colorStepSpeed = 4,
}) {
  const finish = useClayFinish(controls, 'Halo');
  const bands = useMemo(() => rings.filter(({ width }) => width > 0), [rings]);
  const bandColors = useMemo(
    () => bands.map(({ color }) => new Color(color)),
    [bands]
  );
  const geometry = useMemo(
    () => haloTubes(innerRadius, bands, pixels),
    [innerRadius, bands, pixels]
  );
  const materials = useMemo(
    () =>
      bands.map(({ color, width }) =>
        finish(color, Math.min(0.013, width * 0.085))
      ),
    [bands, finish]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);

  const lastStep = useRef(-1);
  const applyBandColors = (step) => {
    const count = bandColors.length;
    for (let i = 0; i < count; i += 1) {
      const src = bandColors[stepColorIndex(i, count, colorStep, step)];
      materials[i].color.copy(src);
      if (materials[i].sheenColor) {
        materials[i].sheenColor.copy(src).lerp(WHITE, 0.55);
      }
    }
    lastStep.current = step;
  };

  useLayoutEffect(() => {
    lastStep.current = -1;
    applyBandColors(0);
  }, [materials, bandColors, colorStep, colorStepSpeed]);

  useFrame(({ clock }) => {
    const step =
      colorStep === 'off' || colorStepSpeed <= 0
        ? 0
        : Math.floor(clock.elapsedTime * colorStepSpeed + 1e-6);
    if (lastStep.current !== step) applyBandColors(step);
  });

  const grow = useRef([]);
  const tubes = useRef();
  const laid = useRef(null);
  const rebuilding =
    isPerforming(controls) || (controls.claymation && controls.clayHaloRebuild);

  const relay = (next) => {
    laid.current?.geometry.dispose();
    laid.current = next;
    Object.assign(tubes.current, { geometry: next?.geometry ?? geometry });
  };
  useEffect(() => () => laid.current?.geometry.dispose(), []);
  const growTime = (at) =>
    performanceTime(controls, at) ?? momentTime(controls, 'halo rebuild', at);
  const grownAt = (t) =>
    bands.map((_, i) => {
      const order = i / Math.max(1, bands.length - 1);
      if (isPerforming(controls)) return performanceRing(t, order);
      return (
        1 -
        ramp(t, 0.3 + (1 - order) * 1.2, 1.5 + (1 - order) * 1.2) +
        ramp(t, 3 + order * 1.2, 4.4 + order * 1.2)
      );
    });
  const clockNow = useThree((state) => state.clock);
  useLayoutEffect(() => {
    // New colours can change how many rings there are midway through growing.
    const t = growTime(clockNow);
    grow.current = t === null ? [] : grownAt(t);
    if (tubes.current) relay(null);
  }, [geometry, rebuilding]);

  // Unrolls each ring from the outside in, then rolls them back inside out.
  useFrame(({ clock }) => {
    const t = growTime(clock);
    if (t === null || laid.current?.time === t) return;
    grow.current = grownAt(t);
    if (grow.current.every((laidShare) => laidShare > 0.9999)) {
      if (laid.current) relay(null);
      return;
    }
    relay({
      time: t,
      geometry: haloTubes(innerRadius, bands, pixels, grow.current),
    });
  });

  return (
    <group>
      <mesh
        ref={tubes}
        geometry={geometry}
        material={materials}
        castShadow
        receiveShadow
      />
      {pixels && (
        <ClayPixels
          controls={controls}
          pixelSize={pixelSize}
          innerRadius={innerRadius}
          rings={bands}
          bandColors={bandColors}
          colorStep={colorStep}
          colorStepSpeed={colorStepSpeed}
          grow={rebuilding ? grow : null}
        />
      )}
    </group>
  );
}
