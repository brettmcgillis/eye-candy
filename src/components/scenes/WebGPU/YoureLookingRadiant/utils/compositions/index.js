import { blast, clockwork, neonVortex, sawtoothFence } from './blades';
import createContext from './context';
import { louvres, orbLattice, pegBoard } from './grids';
import { gearLights, neonHeart, ribbons } from './rings';
import { lightningTree, smokeSignals, twoSkies } from './scatter';

const COMPOSITIONS = {
  blast,
  clockwork,
  gearLights,
  lightningTree,
  louvres,
  neonHeart,
  neonVortex,
  orbLattice,
  pegBoard,
  ribbons,
  sawtoothFence,
  smokeSignals,
  swarm: () => {},
  twoSkies,
};

export const COMPOSITION_OPTIONS = {
  'Swarm Only': 'swarm',
  'Peg Board': 'pegBoard',
  'Sawtooth Fence': 'sawtoothFence',
  Clockwork: 'clockwork',
  'Gear Lights': 'gearLights',
  'Lightning Tree': 'lightningTree',
  Blast: 'blast',
  'Orb Lattice': 'orbLattice',
  'Two Skies': 'twoSkies',
  'Smoke Signals': 'smokeSignals',
  Ribbons: 'ribbons',
  Louvres: 'louvres',
  'Neon Vortex': 'neonVortex',
  'Neon Heart': 'neonHeart',
};

export default function writeComposition(shapes, frame) {
  const draw = COMPOSITIONS[frame.config.composition] ?? COMPOSITIONS.swarm;
  draw(shapes, createContext(frame));
}
