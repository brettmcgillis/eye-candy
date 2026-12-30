import { seedFor } from '@modules/trucheterie3d';

import createTubeClient from './createTubeClient';

// Which seed of a drift each turn draws; a hand-made design has only itself.
export const configAt = (config, slot) =>
  slot === 0 || config.blobDesign
    ? config
    : { ...config, blobSeed: seedFor(config.blobSeed || 'drift', slot) };

// The fields a scene shows, solved in a worker one ahead of time: a drift's
// next field is built while the current one plays, so it is there when the
// glide reaches its empty floor.
export default function createFieldQueue({ onShow }) {
  let base = null;
  let shown = null;
  let spare = null;
  let asked = null;
  let wanted = 0;

  const show = (slot, config, built) => {
    shown = slot;
    onShow(config, built);
  };

  const client = createTubeClient((built, config) => {
    const { slot, source } = config;
    if (source !== base) return;
    asked = null;
    if (slot === wanted) show(slot, config.shown, built);
    else spare = { built, config: config.shown, slot };
  });

  const ask = (slot) => {
    if (asked === slot || shown === slot || spare?.slot === slot) return;
    asked = slot;
    const config = configAt(base, slot);
    client.build({ ...config, shown: config, slot, source: base });
  };

  return {
    // A new design: everything built so far is stale.
    restart(config) {
      base = config;
      shown = null;
      spare = null;
      asked = null;
      wanted = 0;
      ask(0);
    },

    ready: (slot) => shown === slot,

    // Puts `slot` on stage as soon as it is built, then readies the one after.
    want(slot, ahead) {
      if (!base) return;
      wanted = slot;
      if (spare?.slot === slot) {
        const { built, config } = spare;
        spare = null;
        show(slot, config, built);
      }
      if (shown !== slot) ask(slot);
      else if (ahead && !base.blobDesign) ask(slot + 1);
    },

    dispose: () => client.dispose(),
  };
}
