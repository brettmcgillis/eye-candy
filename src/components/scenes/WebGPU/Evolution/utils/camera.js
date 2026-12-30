const TARGET = [0, 0.7, 0];

const CAMERA = {
  defaultMode: 'orbit',
  far: 300,
  near: 0.05,
  orbit: {
    autoRotate: false,
    autoRotateSpeed: 0.4,
    azimuthUnlimited: true,
    enablePan: true,
    maxPolarAngle: 86,
    desktop: { fov: 35, pivot: TARGET, position: [9, 6.5, 11], target: TARGET },
    mobile: { fov: 45, pivot: TARGET, position: [12, 9, 15], target: TARGET },
  },
};

export default CAMERA;
