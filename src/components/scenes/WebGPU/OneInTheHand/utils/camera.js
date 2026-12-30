import * as THREE from 'three';

const SCRATCH_OFFSET = new THREE.Vector3();
const SCRATCH_SPHERICAL = new THREE.Spherical();

export const CAMERA_DECLARATION = {
  autoFit: false,
  defaultMode: 'orbit',
  far: 50,
  near: 0.05,
  orbit: {
    desktop: {
      fov: 28,
      pivot: { x: -0.05, y: 1.47, z: 0.08 },
      position: { x: 0.42, y: 1.45, z: 1.38 },
      target: { x: -0.05, y: 1.47, z: 0.08 },
    },
    mobile: {
      fov: 34,
      pivot: { x: -0.06, y: 1.47, z: 0.08 },
      position: { x: 0.34, y: 1.45, z: 1.66 },
      target: { x: -0.06, y: 1.47, z: 0.08 },
    },
  },
  spline: {
    closed: true,
    duration: 12,
    forwardDistance: 1,
    orientationMode: 'authored',
    points: [
      {
        lookAt: { x: -0.02, y: 1.5, z: 0.09 },
        position: { x: 0.54, y: 1.57, z: 1.32 },
      },
      {
        lookAt: { x: -0.02, y: 1.51, z: 0.12 },
        position: { x: 0.1, y: 1.61, z: 1.38 },
      },
      {
        lookAt: { x: -0.02, y: 1.5, z: 0.09 },
        position: { x: -0.34, y: 1.55, z: 1.34 },
      },
      {
        lookAt: { x: -0.01, y: 1.48, z: 0.08 },
        position: { x: 0.14, y: 1.5, z: 1.4 },
      },
    ],
    preset: 'Default',
    showPath: false,
    tension: 0.45,
  },
};

// Deterministic seamless looping camera sway around the active orbit target.
// Shared identically by browser CameraMotion and headless social video capture.
export function evaluateCameraSway(
  basePosition,
  target,
  timeSeconds,
  {
    azimuthDeg = 14,
    breatheDepth = 0.05,
    elevationDeg = 3.5,
    period = 12,
  } = {},
  outPosition = new THREE.Vector3()
) {
  const phase = (timeSeconds * Math.PI * 2) / Math.max(period, 0.1);
  const dAzimuth = Math.sin(phase) * (azimuthDeg * (Math.PI / 180));
  const dElevation =
    Math.sin(phase * 2 + 0.6) * (elevationDeg * (Math.PI / 180));
  const dRadius = Math.cos(phase) * breatheDepth;

  SCRATCH_OFFSET.set(
    basePosition.x - target.x,
    basePosition.y - target.y,
    basePosition.z - target.z
  );
  SCRATCH_SPHERICAL.setFromVector3(SCRATCH_OFFSET);
  SCRATCH_SPHERICAL.theta += dAzimuth;
  SCRATCH_SPHERICAL.phi = THREE.MathUtils.clamp(
    SCRATCH_SPHERICAL.phi - dElevation,
    0.15,
    Math.PI - 0.15
  );
  SCRATCH_SPHERICAL.radius = Math.max(0.35, SCRATCH_SPHERICAL.radius + dRadius);

  outPosition.setFromSpherical(SCRATCH_SPHERICAL).add(target);
  return outPosition;
}
