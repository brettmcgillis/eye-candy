import React, { useCallback, useEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { Box3, Vector3 } from 'three';

import { PRESETS, controlsFor, performanceFront } from '@modules/cumulus';

import CumulusSubject from './CumulusSubject';
import { performanceTime } from './clayMoments';
import patchFront from './frontMaterial';

const POSES_PER_SECOND = 12;
const CLAY_HOLD = 2;
const BARE_HOLD = 1;

// Each item's share of the whole front, and the way the clay crosses it.
const ITEMS = [
  { name: 'front-halo', from: 0, to: 0.3, dir: [1, 0, 0] },
  { name: 'front-skull', from: 0.18, to: 0.48, dir: [0, -1, 0] },
  { name: 'front-femur', from: 0.36, to: 0.66, dir: [0.85, 0.53, 0] },
  { name: 'front-cloud', from: 0.52, to: 0.76, dir: [0, 1, 0] },
];
const SKY = { from: 0.68, to: 1 };

// What the clay rolls over: the standard look, in the clay layout.
const BEFORE_KEYS = [
  'backgroundColor',
  'ambientIntensity',
  'plIntensity',
  'spotlightEnabled',
  'cloudPosition',
  'cloudScale',
  'cloudBoundsX',
  'cloudBoundsY',
  'cloudBoundsZ',
  'cloudVolume',
  'cloudColor',
  'ringsSilver',
  'ringsWhite',
  'ringsBlack',
  'ringsBlue',
  'ringsLightblue',
  'ringsSm',
  'censorPanelScale',
  'censorPixelSize',
];

const clamp = (value) => Math.min(1, Math.max(0, value));

function playedProgress(time, seconds) {
  const t = time % (seconds * 2 + CLAY_HOLD + BARE_HOLD);
  const retreat = t - seconds - CLAY_HOLD;
  const progress = retreat > 0 ? 1 - retreat / seconds : t / seconds;
  const poses = seconds * POSES_PER_SECOND;
  return Math.round(clamp(progress) * poses) / poses;
}

const thresholdFor = (progress, min, max) => {
  if (progress <= 0) return -1e5;
  if (progress >= 1) return 1e5;
  return min + (max - min) * progress;
};

function extent(objects, dir) {
  const box = new Box3();
  objects.forEach((object) => object && box.expandByObject(object));
  if (box.isEmpty()) return [0, 0];
  const points = [box.min.x, box.max.x].flatMap((x) =>
    [box.min.y, box.max.y].flatMap((y) =>
      [box.min.z, box.max.z].map((z) => new Vector3(x, y, z).dot(dir))
    )
  );
  return [Math.min(...points) - 0.35, Math.max(...points) + 0.35];
}

export default function ClayFront({ controls: c, transparent = false }) {
  const scene = useThree((state) => state.scene);
  const touched = useRef(new Set());
  const active = c.claymation && (c.clayFrontPlay || c.clayFront < 1);
  const startedAt = useRef(null);

  const before = useMemo(() => {
    const look = controlsFor(PRESETS['Default Rings'], false);
    return {
      ...c,
      ...Object.fromEntries(BEFORE_KEYS.map((key) => [key, look[key]])),
      claymation: false,
    };
  }, [c]);

  const apply = useCallback(
    (object, mode, set) => {
      object?.traverse(({ material }) => {
        [material].flat().forEach((entry) => {
          if (!entry) return;
          const uniforms = patchFront(entry);
          uniforms.uFrontMode.value = mode;
          set(uniforms);
          touched.current.add(uniforms);
        });
      });
    },
    [touched]
  );

  const light = useCallback(
    (progress) => {
      const levels = {
        'clay-ambient': [before.ambientIntensity, c.ambientIntensity],
        'clay-point': [before.plIntensity, c.plIntensity],
        'clay-spot': [
          before.spotlightEnabled ? before.spotlightIntensity : 0,
          c.spotlightIntensity,
        ],
      };
      Object.entries(levels).forEach(([name, [from, to]]) => {
        const lamp = scene.getObjectByName(name);
        if (lamp) lamp.intensity = from + (to - from) * progress;
      });
      if (!transparent && scene.background?.isColor) {
        scene.background.set(
          progress < 1 ? before.backgroundColor : c.backgroundColor
        );
      }
    },
    [before, c, scene, transparent]
  );

  useEffect(() => {
    startedAt.current = null;
  }, [c.clayFrontPlay, c.clayFrontSeconds]);

  useEffect(() => {
    if (!active) return undefined;
    const patched = touched.current;
    return () => {
      patched.forEach(({ uFrontMode }) =>
        Object.assign(uFrontMode, { value: 0 })
      );
      light(1);
    };
  }, [active, light]);

  useFrame(({ clock }) => {
    if (!active) return;
    if (startedAt.current === null) startedAt.current = clock.elapsedTime;
    const performing = performanceTime(c, clock);
    let progress = c.clayFront;
    if (performing !== null) progress = performanceFront(performing);
    else if (c.clayFrontPlay)
      progress = playedProgress(
        clock.elapsedTime - startedAt.current,
        c.clayFrontSeconds
      );
    const after = scene.getObjectByName('cumulusSubject');
    const bare = scene.getObjectByName('cumulusBefore');
    ITEMS.forEach(({ name, from, to, dir }) => {
      const objects = [bare, after].map((root) => root?.getObjectByName(name));
      const direction = new Vector3(...dir).normalize();
      const at = thresholdFor(
        (progress - from) / (to - from),
        ...extent(objects, direction)
      );
      const set = ({ uFrontAt, uFrontDir }) => {
        Object.assign(uFrontAt, { value: at });
        uFrontDir.value.copy(direction);
      };
      apply(objects[0], -1, set);
      apply(objects[1], 1, set);
    });
    const censor = bare?.getObjectByName('front-censor');
    if (censor) censor.visible = progress < ITEMS[0].to / 2;
    const skyAt = thresholdFor(
      (progress - SKY.from) / (SKY.to - SKY.from),
      -1.4,
      1.4
    );
    apply(
      scene.getObjectByName('ClaySky'),
      1,
      ({ uFrontAt, uFrontScreen, uFrontBand, uFrontNoise }) => {
        Object.assign(uFrontAt, { value: skyAt });
        Object.assign(uFrontScreen, { value: 1 });
        Object.assign(uFrontBand, { value: 0.05 });
        Object.assign(uFrontNoise, { value: 0.16 });
      }
    );
    light(progress);
  });

  return active ? (
    <CumulusSubject controls={before} name="cumulusBefore" />
  ) : null;
}
