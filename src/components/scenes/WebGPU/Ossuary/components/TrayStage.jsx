import React, { memo, useEffect, useMemo } from 'react';

import * as THREE from 'three/webgpu';

import {
  SCULPT_HALF_X,
  SCULPT_HALF_Z,
  TRAY_FLOOR_Y,
  TRAY_HALF_X,
  TRAY_HALF_Z,
  buildSurgicalTrayGeometry,
  buildTrayFeetGeometry,
} from '../utils/trayGeometry';
import {
  createExamTableMaterial,
  createStainlessTrayMaterial,
  createTrayUniforms,
} from '../utils/trayMaterial';

const FEET_OFFSETS = [
  [-TRAY_HALF_X + 0.95, 0, -TRAY_HALF_Z + 0.75],
  [TRAY_HALF_X - 0.95, 0, -TRAY_HALF_Z + 0.75],
  [-TRAY_HALF_X + 0.95, 0, TRAY_HALF_Z - 0.75],
  [TRAY_HALF_X - 0.95, 0, TRAY_HALF_Z - 0.75],
];

function TrayStage({
  brushStrength,
  onPointerDown,
  onPointerLeave,
  onPointerMove,
  onPointerUp,
  scratchIntensity,
  smudgeIntensity,
  steelTint,
  tableColor,
  wearIntensity,
}) {
  const uniforms = useMemo(() => createTrayUniforms(), []);
  const trayGeometry = useMemo(() => buildSurgicalTrayGeometry(), []);
  const footGeometry = useMemo(() => buildTrayFeetGeometry(), []);
  const tableGeometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(36, 36);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);
  const hitGeometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(
      SCULPT_HALF_X * 2.15,
      SCULPT_HALF_Z * 2.15
    );
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const trayMaterial = useMemo(
    () => createStainlessTrayMaterial(uniforms),
    [uniforms]
  );
  const tableMaterial = useMemo(
    () => createExamTableMaterial(uniforms),
    [uniforms]
  );
  const footMaterial = useMemo(
    () =>
      new THREE.MeshStandardNodeMaterial({
        color: '#111317',
        roughness: 0.92,
        metalness: 0.05,
      }),
    []
  );

  useEffect(() => {
    uniforms.steelTint.value.set(steelTint);
    uniforms.scratchIntensity.value = scratchIntensity;
    uniforms.wearIntensity.value = wearIntensity;
    uniforms.brushStrength.value = brushStrength;
    uniforms.smudgeIntensity.value = smudgeIntensity;
    uniforms.tableColor.value.set(tableColor);
  }, [
    brushStrength,
    scratchIntensity,
    smudgeIntensity,
    steelTint,
    tableColor,
    uniforms,
    wearIntensity,
  ]);

  useEffect(
    () => () => {
      trayGeometry.dispose();
      footGeometry.dispose();
      tableGeometry.dispose();
      hitGeometry.dispose();
      trayMaterial.dispose();
      tableMaterial.dispose();
      footMaterial.dispose();
    },
    [
      footGeometry,
      footMaterial,
      hitGeometry,
      tableGeometry,
      tableMaterial,
      trayGeometry,
      trayMaterial,
    ]
  );

  return (
    <group>
      {/* Brushed, scarred surgical stainless-steel tray */}
      <mesh
        geometry={trayGeometry}
        material={trayMaterial}
        castShadow
        receiveShadow
      />

      {/* Four neoprene anti-slip tray pads */}
      {FEET_OFFSETS.map((pos, idx) => (
        <mesh
          // eslint-disable-next-line react/no-array-index-key
          key={idx}
          geometry={footGeometry}
          material={footMaterial}
          position={pos}
          castShadow
        />
      ))}

      {/* Dark clinical exam table surface */}
      <mesh
        geometry={tableGeometry}
        material={tableMaterial}
        position={[0, -0.085, 0]}
        receiveShadow
      />

      {/* Invisible tabletop raycast surface for smooth sculpting & cursor ring */}
      <mesh
        geometry={hitGeometry}
        position={[0, TRAY_FLOOR_Y + 0.015, 0]}
        visible={false}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerLeave}
      >
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </group>
  );
}

export default memo(TrayStage);
