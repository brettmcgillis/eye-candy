import React from 'react';

import PresetView from './components/PresetView';
import Story from './components/story/Story';
import useSceneControls from './hooks/useSceneControls';

export default function Aisle9() {
  const config = useSceneControls();
  return config.storyEnabled ? <Story /> : <PresetView config={config} />;
}
