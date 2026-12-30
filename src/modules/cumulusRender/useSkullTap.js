import { useEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { Matrix3, Raycaster, Vector2, Vector3 } from 'three';

import { nextScheme } from '@modules/cumulus';

import { isPerforming } from './clayMoments';

// A tap that moved further, or was held longer, was an orbit drag.
const DRAG_PIXELS = 6;
const TAP_MS = 400;
// The thumb takes this long to land, and swaps never come faster than three a
// second: quicker full-screen colour changes can trigger seizures.
const LAND = 0.17;
const REST = 0.35;
// A tapped print stays long enough to be read.
export const TAP_HOLD = 1;

const isVisible = (node) =>
  node === null || (node.visible && isVisible(node.parent));

const isUnder = (node, root) =>
  node !== null && (node === root || isUnder(node.parent, root));

// Lets a tap on the clay skull press a thumb where it landed and move on to the
// next colour scheme. Returns the controls carrying the press.
export default function useSkullTap(controls, onScheme) {
  const get = useThree((state) => state.get);
  const canvas = useThree((state) => state.gl.domElement);
  const press = useRef(null);
  const enabled =
    controls.claymation &&
    controls.claySkullTap &&
    controls.clayFront >= 1 &&
    !controls.clayFrontPlay &&
    !isPerforming(controls);
  const latest = useRef(null);
  latest.current = { onScheme, scheme: controls.clayScheme };

  useEffect(() => {
    if (!enabled) return undefined;
    const raycaster = new Raycaster();
    let down = null;

    const onDown = (event) => {
      down = event.isPrimary
        ? { x: event.clientX, y: event.clientY, at: event.timeStamp }
        : null;
    };
    const onUp = (event) => {
      const from = down;
      down = null;
      if (
        !from ||
        !event.isPrimary ||
        event.button !== 0 ||
        event.timeStamp - from.at > TAP_MS ||
        Math.hypot(event.clientX - from.x, event.clientY - from.y) > DRAG_PIXELS
      )
        return;
      const { camera, clock, scene } = get();
      const now = clock.elapsedTime;
      if (press.current && now < press.current.at + REST) return;
      const skull = scene
        .getObjectByName('cumulusSubject')
        ?.getObjectByName('front-skull');
      if (!skull) return;
      const box = canvas.getBoundingClientRect();
      raycaster.setFromCamera(
        new Vector2(
          ((event.clientX - box.left) / box.width) * 2 - 1,
          1 - ((event.clientY - box.top) / box.height) * 2
        ),
        camera
      );
      const hit = raycaster
        .intersectObject(scene.getObjectByName('cumulusSubject'), true)
        .find(({ object }) => isVisible(object));
      if (!hit?.face || !isUnder(hit.object, skull)) return;
      const normal = (hit.normal ?? hit.face.normal)
        .clone()
        .applyNormalMatrix(
          new Matrix3().getNormalMatrix(hit.object.matrixWorld)
        );
      // The clay is coated past the bone, so the back of a face can be hit.
      if (normal.dot(raycaster.ray.direction) > 0) normal.negate();
      const inverse = skull.matrixWorld.clone().invert();
      press.current = {
        at: now + LAND,
        point: hit.point.clone().applyMatrix4(inverse),
        normal: normal.transformDirection(inverse),
        skull,
        swapped: false,
      };
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      press.current = null;
    };
  }, [enabled, canvas, get]);

  useFrame(({ clock }) => {
    const tap = press.current;
    if (!tap || tap.swapped || clock.elapsedTime < tap.at) return;
    tap.swapped = true;
    latest.current.onScheme(nextScheme(latest.current.scheme));
  });

  return useMemo(
    () => (enabled ? { ...controls, skullTap: press } : controls),
    [controls, enabled]
  );
}

const world = new Vector3();

// The live tap on a clock held on twos: where it is now, which way it faces
// and seconds since it landed. Null when there is none.
export function tapNow(controls, seconds) {
  const tap = controls.skullTap?.current;
  if (!tap) return null;
  const since = seconds - tap.at;
  if (since > 6) return null;
  tap.skull.updateWorldMatrix(true, false);
  return {
    since,
    point: world.copy(tap.point).applyMatrix4(tap.skull.matrixWorld),
    normal: tap.normal.clone().transformDirection(tap.skull.matrixWorld),
    localNormal: tap.normal,
  };
}
