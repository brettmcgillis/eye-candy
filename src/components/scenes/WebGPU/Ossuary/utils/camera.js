const TARGET = [0, 0.25, 0];

const CAMERA = {
  defaultMode: 'orbit',
  orbit: {
    desktop: {
      position: [0.35, 6.4, 6.9],
      target: TARGET,
      pivot: TARGET,
      fov: 34,
    },
    mobile: {
      position: [0.25, 8.6, 8.2],
      target: TARGET,
      pivot: TARGET,
      fov: 40,
    },
  },
};

export default CAMERA;
