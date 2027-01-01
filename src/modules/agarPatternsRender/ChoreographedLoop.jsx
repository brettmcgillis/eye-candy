import React, { memo, useEffect, useMemo, useRef } from 'react';

import { useFrame, useThree } from '@react-three/fiber';

import { Vector3 } from 'three/webgpu';

import {
  createStrokeTimeline,
  getLayoutChoreography,
} from '@modules/agarPatterns';

// Vertical ray yields zero parallax slope in Agar's macro surface picker,
// so choreographed UV coordinates land with exact 1:1 registration on the dish.
const STRAIGHT_DOWN = new Vector3(0, -1, 0);

// Headless-compatible driver for advancing a logo scrape or streak choreography
// on an Agar sim instance (shared by both the R3F component and video scripts).
export function createChoreographyDriver(layout, options = {}) {
  const meta = getLayoutChoreography(layout);
  if (!meta) return null;
  const timeline = createStrokeTimeline(meta.logo, {
    radiusScale: meta.radiusScale,
    ...options,
  });
  let time = 0;

  function step(gl, sim, dt) {
    if (time >= timeline.duration) {
      return timeline.sample(timeline.duration);
    }
    const prev = time;
    time = Math.min(timeline.duration, time + Math.max(0, dt));
    const segments = timeline.sampleSubsteps(prev, time);
    if (sim.paintSegments) sim.paintSegments(gl, meta.tool, segments);
    else
      for (let i = 0; i < segments.length; i += 1) {
        const seg = segments[i];
        sim.paint(
          gl,
          meta.tool,
          seg.x0,
          seg.y0,
          seg.x1,
          seg.y1,
          seg.radius,
          STRAIGHT_DOWN,
          seg.begin
        );
      }
    return timeline.sample(time);
  }

  function reset() {
    time = 0;
  }

  return {
    meta,
    timeline,
    get duration() {
      return timeline.duration;
    },
    get time() {
      return time;
    },
    step,
    reset,
  };
}

// Animated stainless-steel inoculating loop / scraper that physically draws
// Bret or Reversal in hand-drawn stroke order across the Agar dish.
function ChoreographedLoop({
  sim,
  layout,
  paused = false,
  replayKey = 0,
  playbackRate = 1,
}) {
  const groupRef = useRef(null);
  const tipRef = useRef(null);
  const gl = useThree((state) => state.gl);

  const driver = useMemo(
    () => createChoreographyDriver(layout),
    [layout, replayKey]
  );

  useEffect(() => {
    driver?.reset();
    if (groupRef.current) groupRef.current.visible = false;
  }, [driver, sim]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group || !driver) return;
    if (paused) return;
    const state = driver.step(gl, sim, Math.min(delta, 0.05) * playbackRate);
    group.visible = state.active && !state.done;
    if (!group.visible) return;

    const worldX = (state.u - 0.5) * 6;
    const worldZ = (0.5 - state.v) * 6;
    const surfaceY = sim.macro ? 0.25 : 0.1;
    const liftY = state.liftHeight * 0.58;
    group.position.set(worldX, surfaceY + liftY, worldZ);

    // Subtle hand tilt when lifted vs pressing into the agar bed.
    group.rotation.z = -0.06 - state.liftHeight * 0.18;
    if (tipRef.current) {
      if (state.nib) {
        // Align flat chisel spatula edge with the nib angle in dish XZ plane.
        tipRef.current.rotation.y = state.nib.angleRad;
        tipRef.current.scale.set(
          Math.max(0.4, (state.nib.halfWidth * 12) / 0.28),
          1,
          Math.max(0.4, (state.nib.halfThickness * 12) / 0.07)
        );
      } else {
        const s = Math.max(0.45, state.radius / 0.022);
        tipRef.current.scale.setScalar(s);
      }
    }
  }, -2);

  if (!driver) return null;
  const isScrape = driver.meta.tool === 5;
  const usesChisel = Boolean(driver.timeline.strokes[0]?.nib);

  return (
    <group ref={groupRef} visible={false}>
      {usesChisel ? (
        <mesh ref={tipRef} position={[0, 0.02, 0]}>
          <boxGeometry args={[0.28, 0.045, 0.07]} />
          <meshStandardMaterial
            color="#e4f0f2"
            metalness={0.62}
            roughness={0.18}
          />
        </mesh>
      ) : (
        <mesh ref={tipRef} rotation-x={-Math.PI / 2}>
          <torusGeometry args={[0.132, 0.01, 8, 48]} />
          <meshStandardMaterial
            color="#e4f0f2"
            metalness={0.55}
            roughness={0.2}
          />
        </mesh>
      )}
      <mesh
        position={isScrape ? [0.42, 0.34, 0] : [0.36, 0.42, 0]}
        rotation-z={isScrape ? -0.88 : -0.68}
      >
        <cylinderGeometry args={[0.032, 0.013, 0.92, 12]} />
        <meshStandardMaterial
          color="#b8c9d4"
          metalness={0.62}
          roughness={0.18}
        />
      </mesh>
    </group>
  );
}

export default memo(ChoreographedLoop);
