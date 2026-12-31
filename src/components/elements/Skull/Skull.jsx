import React, { useEffect, useMemo } from 'react';

import { useGLTF } from '@react-three/drei';

import useMaterialVariants from '@hooks/useMaterialVariants';
import { modelFile } from '@utils/appUtils';

// The model splits these bones over two meshes that share an edge.
const SPLIT_BONES = { Ethmoid_1: 'Ethmoid', Left_maxilla_1: 'Left_maxilla' };

export default function Skull({
  geometryTransform = null,
  materialTransform = null,
  showCranium,
  showLeftZygomatic,
  showOccipital,
  showRightLacrimal,
  showRightMaxilla,
  showRightNasal,
  showRightPalatine,
  showRightParietal,
  showRightTemporal,
  showRightZygomatic,
  showSphenoid,
  showTeeth,
  showVomer,
  showEthmoid,
  showFrontal,
  showInferiorConchae,
  showLeftLacrimal,
  showLeftMaxilla,
  showLeftNasal,
  showLeftPalatine,
  showLeftParietal,
  showLeftTemporal,
  showMandible,
  showMandibleBone,
  showMandibleTeeth,
  ...props
}) {
  const { nodes, materials: sourceMaterials } = useGLTF(modelFile(`Skull.glb`));
  const boneSources = useMemo(
    () => ({
      Lower_teeth: sourceMaterials.phong3,
      Mandible: sourceMaterials.lambert5,
      Left_zygomatic: sourceMaterials.lambert5,
      Occipital: sourceMaterials.lambert5,
      Right_lacrimal: sourceMaterials.lambert5,
      Right_max: sourceMaterials.lambert5,
      Right_nasal: sourceMaterials.lambert5,
      Right_palatine: sourceMaterials.lambert5,
      Right_Parietal: sourceMaterials.lambert5,
      Right_temporal: sourceMaterials.lambert5,
      Right_zygomatic: sourceMaterials.lambert5,
      Sphenoid: sourceMaterials.lambert5,
      Teeth: sourceMaterials.phong3,
      Vomer: sourceMaterials.lambert5,
      Ethmoid: sourceMaterials.lambert5,
      Ethmoid_1: sourceMaterials.lambert5,
      Frontal: sourceMaterials.lambert5,
      Inferior_conchae: sourceMaterials.lambert5,
      Left_lacrimal: sourceMaterials.lambert5,
      Left_maxilla: sourceMaterials.lambert5,
      Left_maxilla_1: sourceMaterials.lambert5,
      Left_nasal: sourceMaterials.lambert5,
      Left_palatine: sourceMaterials.lambert5,
      Left_parietal: sourceMaterials.lambert5,
      Left_temporal: sourceMaterials.lambert5,
    }),
    [sourceMaterials]
  );
  const materials = useMaterialVariants(boneSources, materialTransform);
  const geometries = useMemo(() => {
    const names = Object.keys(boneSources);
    if (!geometryTransform) {
      return Object.fromEntries(
        names.map((name) => [name, nodes[name].geometry])
      );
    }
    const bones = Object.groupBy(names, (name) => SPLIT_BONES[name] ?? name);
    return Object.fromEntries(
      Object.values(bones).flatMap((pieces) => {
        const shaped = geometryTransform(
          pieces.map((name) => nodes[name].geometry)
        );
        return pieces.map((name, i) => [name, shaped[i]]);
      })
    );
  }, [boneSources, geometryTransform, nodes]);
  useEffect(() => {
    if (!geometryTransform) return undefined;
    const unique = new Set(Object.values(geometries));
    return () => {
      unique.forEach((geo) => geo.dispose());
    };
  }, [geometries, geometryTransform]);

  return (
    <group {...props} dispose={null}>
      <group
        position={[-0.249, 5.881, 0.961]}
        rotation={[-2.352, 0.002, -0.08]}
      >
        <group
          position={[-0.418, -1.66, 0.931]}
          rotation={[-0.154, 0.022, 0.045]}
          visible={showMandible}
        >
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Lower_teeth}
            material={materials.Lower_teeth}
            visible={showMandibleTeeth}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Mandible}
            material={materials.Mandible}
            visible={showMandibleBone}
          />
        </group>
        <group visible={showCranium}>
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Left_zygomatic}
            material={materials.Left_zygomatic}
            visible={showLeftZygomatic}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Occipital}
            material={materials.Occipital}
            visible={showOccipital}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Right_lacrimal}
            material={materials.Right_lacrimal}
            visible={showRightLacrimal}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Right_max}
            material={materials.Right_max}
            visible={showRightMaxilla}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Right_nasal}
            material={materials.Right_nasal}
            visible={showRightNasal}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Right_palatine}
            material={materials.Right_palatine}
            visible={showRightPalatine}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Right_Parietal}
            material={materials.Right_Parietal}
            visible={showRightParietal}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Right_temporal}
            material={materials.Right_temporal}
            visible={showRightTemporal}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Right_zygomatic}
            material={materials.Right_zygomatic}
            visible={showRightZygomatic}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Sphenoid}
            material={materials.Sphenoid}
            visible={showSphenoid}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Teeth}
            material={materials.Teeth}
            visible={showTeeth}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Vomer}
            material={materials.Vomer}
            visible={showVomer}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Ethmoid}
            material={materials.Ethmoid}
            visible={showEthmoid}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Ethmoid_1}
            material={materials.Ethmoid_1}
            visible={showEthmoid}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Frontal}
            material={materials.Frontal}
            visible={showFrontal}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Inferior_conchae}
            material={materials.Inferior_conchae}
            visible={showInferiorConchae}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Left_lacrimal}
            material={materials.Left_lacrimal}
            visible={showLeftLacrimal}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Left_maxilla}
            material={materials.Left_maxilla}
            visible={showLeftMaxilla}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Left_maxilla_1}
            material={materials.Left_maxilla_1}
            visible={showLeftMaxilla}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Left_nasal}
            material={materials.Left_nasal}
            visible={showLeftNasal}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Left_palatine}
            material={materials.Left_palatine}
            visible={showLeftPalatine}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Left_parietal}
            material={materials.Left_parietal}
            visible={showLeftParietal}
          />
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.Left_temporal}
            material={materials.Left_temporal}
            visible={showLeftTemporal}
          />
        </group>
      </group>
    </group>
  );
}

useGLTF.preload(modelFile(`Skull.glb`));
