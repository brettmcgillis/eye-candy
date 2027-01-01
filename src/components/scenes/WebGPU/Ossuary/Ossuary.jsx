import React from 'react';

import { CameraRig } from '@modules/cameraRig';
import { LightingRig } from '@modules/lightingRig';

import BoneField from './components/BoneField';
import ButtonOverlay from './components/ButtonOverlay';
import CursorRing from './components/CursorRing';
import StudioEnvironment from './components/StudioEnvironment';
import TrayStage from './components/TrayStage';
import useSceneControls from './hooks/useSceneControls';
import useSculptState from './hooks/useSculptState';

export default function Ossuary() {
  const config = useSceneControls();
  const sculpt = useSculptState({
    density: config.density,
    mutation: config.mutation,
    sculptPreset: config.sculptPreset,
    seed: config.seed,
  });

  return (
    <>
      <color attach="background" args={[config.tableColor]} />
      <CameraRig
        apiRef={config.cameraApiRef}
        camera={config.camera}
        orbitInteractionEnabled={sculpt.orbitInteractionEnabled}
      />
      <LightingRig lighting={config.lighting} />
      <StudioEnvironment envIntensity={config.envIntensity} />

      <TrayStage
        brushStrength={config.brushStrength}
        onPointerDown={sculpt.onPointerDown}
        onPointerLeave={sculpt.onPointerLeave}
        onPointerMove={sculpt.onPointerMove}
        onPointerUp={sculpt.onPointerUp}
        scratchIntensity={config.scratchIntensity}
        smudgeIntensity={config.smudgeIntensity}
        steelTint={config.steelTint}
        tableColor={config.tableColor}
        wearIntensity={config.wearIntensity}
      />

      <BoneField
        agedColor={config.agedColor}
        boneAge={config.boneAge}
        boneGrease={config.boneGrease}
        bonePorosity={config.bonePorosity}
        creviceColor={config.creviceColor}
        ivoryColor={config.ivoryColor}
        motionStateRef={sculpt.motionStateRef}
        needsFlushRef={sculpt.needsFlushRef}
        onPlaySlideTick={sculpt.onPlaySlideTick}
        playing={sculpt.playing}
        slideSpeed={config.slideSpeed}
      />

      <CursorRing
        brushSize={sculpt.brushSize}
        cursorRef={sculpt.cursorRef}
        mirror={sculpt.mirror}
        tool={sculpt.tool}
      />

      <ButtonOverlay
        brush={sculpt.brush}
        brushSize={sculpt.brushSize}
        canRedo={sculpt.canRedo}
        canUndo={sculpt.canUndo}
        clearTray={sculpt.clearTray}
        mirror={sculpt.mirror}
        playing={sculpt.playing}
        redo={sculpt.redo}
        setBrush={sculpt.setBrush}
        setBrushSize={sculpt.setBrushSize}
        setMirror={sculpt.setMirror}
        setPlaying={sculpt.setPlaying}
        setSoundEnabled={sculpt.setSoundEnabled}
        setTool={sculpt.setTool}
        shuffle={sculpt.shuffle}
        soundEnabled={sculpt.soundEnabled}
        tool={sculpt.tool}
        undo={sculpt.undo}
      />
    </>
  );
}
