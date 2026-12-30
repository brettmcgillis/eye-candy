import { useEffect, useMemo, useRef } from 'react';

import { folder, useControls } from 'leva';

import usePresetsFolder from '@hooks/usePresetsFolder';
import {
  getCameraControlsKey,
  useSceneCameraControls,
} from '@modules/cameraRig';
import {
  getLightingControlsKey,
  useSceneLightingControls,
} from '@modules/lightingRig';
import { useMediaRecorder } from '@modules/mediaRecorder';

import PRESETS, {
  DEFAULT_PRESET as DEFAULT_PRESET_KEY,
} from '../presets/presets';
import { ALL_BIRD_CLIPS, BIRD_MODEL_OPTIONS } from '../utils/birds';
import { CAMERA_DECLARATION } from '../utils/camera';
import LIGHTING from '../utils/lighting';
import { SKELETON_POSE_OPTIONS } from '../utils/skeletonPose';

const SCENE_LABEL = 'One In The Hand';
const CAMERA_FOLDER_PATH = `${SCENE_LABEL}.Camera`;
const LIGHTING_FOLDER_PATH = `${SCENE_LABEL}.Lighting`;
const COLLAPSED = { collapsed: true };

const BIRD_ANCHOR_OPTIONS = {
  'Index Finger': 'finger',
  'Ribcage Branch': 'chest',
  'Free (World)': 'world',
};

function getPresetControls({ currentControls, presetSnapshot }) {
  return Object.fromEntries(
    Object.keys(currentControls)
      .filter((key) => Object.hasOwn(presetSnapshot, key))
      .map((key) => [key, presetSnapshot[key]])
  );
}

function buildBirdControls(prefix, preset) {
  return folder(
    {
      [`${prefix}Model`]: {
        label: 'Species',
        options: BIRD_MODEL_OPTIONS,
        value: preset[`${prefix}Model`],
      },
      [`${prefix}Clip`]: {
        label: 'Animation Clip',
        options: ALL_BIRD_CLIPS,
        value: preset[`${prefix}Clip`],
      },
      [`${prefix}Anchor`]: {
        label: 'Perch Anchor',
        options: BIRD_ANCHOR_OPTIONS,
        value: preset[`${prefix}Anchor`],
      },
      [`${prefix}Speed`]: {
        label: 'Anim Speed',
        max: 2.5,
        min: 0,
        step: 0.05,
        value: preset[`${prefix}Speed`],
      },
      [`${prefix}Position`]: {
        label: 'Offset',
        step: 0.005,
        value: preset[`${prefix}Position`],
      },
      [`${prefix}Rotation`]: {
        label: 'Rotation',
        step: 0.02,
        value: preset[`${prefix}Rotation`],
      },
      [`${prefix}Scale`]: {
        label: 'Scale',
        max: 2.5,
        min: 0.2,
        step: 0.01,
        value: preset[`${prefix}Scale`],
      },
      [`${prefix}Color`]: {
        label: 'Tint',
        value: preset[`${prefix}Color`],
      },
    },
    COLLAPSED
  );
}

export default function useSceneControls() {
  const {
    attachSetControls,
    controlsSnapshotRef,
    initialPreset,
    presetsFolder,
  } = usePresetsFolder({
    defaultPreset: DEFAULT_PRESET_KEY,
    getPresetControls,
    presets: PRESETS,
  });

  const p = PRESETS[initialPreset] || PRESETS[DEFAULT_PRESET_KEY];
  const cameraApiRef = useRef(null);

  const { buildCamera, cameraControls } = useSceneCameraControls({
    apiRef: cameraApiRef,
    camera: CAMERA_DECLARATION,
    cameraFolderPath: CAMERA_FOLDER_PATH,
    controlsSnapshotRef,
  });

  const { buildLighting, lightingControls } = useSceneLightingControls({
    controlsSnapshotRef,
    lighting: LIGHTING,
    lightingFolderPath: LIGHTING_FOLDER_PATH,
  });

  const [controls, setControls] = useControls(SCENE_LABEL, () => ({
    Presets: presetsFolder,
    Camera: folder(cameraControls, COLLAPSED),
    Lighting: folder(lightingControls, COLLAPSED),
    'Camera Motion': folder(
      {
        cameraSwayEnabled: {
          label: 'Cinematic Sway',
          value: p.cameraSwayEnabled,
        },
        cameraSwayAzimuth: {
          label: 'Sway Arc (°)',
          max: 45,
          min: 0,
          step: 0.5,
          value: p.cameraSwayAzimuth,
        },
        cameraSwayElevation: {
          label: 'Vertical Drift (°)',
          max: 15,
          min: 0,
          step: 0.25,
          value: p.cameraSwayElevation,
        },
        cameraSwayDepth: {
          label: 'Zoom Breath',
          max: 0.4,
          min: 0,
          step: 0.01,
          value: p.cameraSwayDepth,
        },
        cameraSwayPeriod: {
          label: 'Loop Period (s)',
          max: 30,
          min: 4,
          step: 1,
          value: p.cameraSwayPeriod,
        },
      },
      COLLAPSED
    ),
    Atmosphere: folder(
      {
        backgroundColor: { label: 'Backdrop Low', value: p.backgroundColor },
        backdropTopColor: { label: 'Backdrop High', value: p.backdropTopColor },
        fogColor: { label: 'Fog Color', value: p.fogColor },
        fogNear: {
          label: 'Fog Near',
          max: 12,
          min: 0.5,
          step: 0.1,
          value: p.fogNear,
        },
        fogFar: {
          label: 'Fog Far',
          max: 30,
          min: 2,
          step: 0.2,
          value: p.fogFar,
        },
        envIntensity: {
          label: 'Studio IBL',
          max: 2,
          min: 0,
          step: 0.02,
          value: p.envIntensity,
        },
        envRotation: {
          label: 'IBL Rotation',
          max: 6.28,
          min: 0,
          step: 0.05,
          value: p.envRotation,
        },
        dustVisible: { label: 'Dust Motes', value: p.dustVisible },
        dustColor: { label: 'Dust Color', value: p.dustColor },
        dustOpacity: {
          label: 'Dust Opacity',
          max: 1,
          min: 0,
          step: 0.02,
          value: p.dustOpacity,
        },
      },
      COLLAPSED
    ),
    'Post Processing': folder(
      {
        postEnabled: { label: 'Enabled', value: p.postEnabled },
        postAO: {
          label: 'Ambient Occlusion',
          max: 1.2,
          min: 0,
          step: 0.05,
          value: p.postAO,
        },
        postBloom: {
          label: 'Bloom',
          max: 0.3,
          min: 0,
          step: 0.005,
          value: p.postBloom,
        },
        postGrain: {
          label: 'Film Grain',
          max: 0.1,
          min: 0,
          step: 0.002,
          value: p.postGrain,
        },
        postVignette: {
          label: 'Vignette',
          max: 1,
          min: 0,
          step: 0.02,
          value: p.postVignette,
        },
      },
      COLLAPSED
    ),
    Skeleton: folder(
      {
        skeletonPose: {
          label: 'Pose',
          options: SKELETON_POSE_OPTIONS,
          value: p.skeletonPose,
        },
        skeletonMotion: {
          label: 'Breathing Motion',
          max: 2.5,
          min: 0,
          step: 0.05,
          value: p.skeletonMotion,
        },
        boneTint: { label: 'Bone Tint', value: p.boneTint },
        boneRoughness: {
          label: 'Bone Roughness',
          max: 1,
          min: 0.1,
          step: 0.02,
          value: p.boneRoughness,
        },
        skeletonPosition: {
          label: 'Position',
          step: 0.01,
          value: p.skeletonPosition,
        },
        skeletonRotation: {
          label: 'Rotation',
          step: 0.01,
          value: p.skeletonRotation,
        },
        skeletonScale: {
          label: 'Scale',
          max: 0.3,
          min: 0.02,
          step: 0.005,
          value: p.skeletonScale,
        },
      },
      COLLAPSED
    ),
    Branch: folder(
      {
        branchColor: { label: 'Bark Tint', value: p.branchColor },
        branchPosition: {
          label: 'Offset',
          step: 0.005,
          value: p.branchPosition,
        },
        branchRotation: {
          label: 'Rotation',
          step: 0.02,
          value: p.branchRotation,
        },
        branchScale: {
          label: 'Scale',
          step: 0.001,
          value: p.branchScale,
        },
      },
      COLLAPSED
    ),
    'Bird 1': buildBirdControls('bird1', p),
    'Bird 2': buildBirdControls('bird2', p),
  }));

  useEffect(() => {
    attachSetControls(setControls);
  }, [attachSetControls, setControls]);

  useEffect(() => {
    controlsSnapshotRef.current = { ...controls };
  }, [controls, controlsSnapshotRef]);

  useMediaRecorder({ fileName: SCENE_LABEL });

  const cameraControlsKey = useMemo(
    () => getCameraControlsKey(controls),
    [controls]
  );
  const camera = useMemo(
    () => buildCamera(controls),
    [buildCamera, cameraControlsKey]
  );

  const lightingControlsKey = useMemo(
    () => getLightingControlsKey(controls),
    [controls]
  );
  const lighting = useMemo(
    () => buildLighting(controls),
    [buildLighting, lightingControlsKey]
  );

  return useMemo(
    () => ({
      ...controls,
      camera,
      cameraApiRef,
      cameraControlsKey,
      lighting,
    }),
    [camera, cameraControlsKey, controls, lighting]
  );
}
