# Evolution pipeline

Soft-bodied tetrahedral creatures that learn to reach goals and play soccer,
after Junior Rojas's [algovivo](https://github.com/juniorrojas/algovivo) (MIT;
read-only clone at `~/dev/examples/algovivo`) and his 3D/multi-agent posts.

- Kernel: `src/modules/evolution/` (`@modules/evolution`), three-free `.mjs`
  with explicit `.mjs` imports. Node worker_threads and browser Web Workers
  run the same files. ESLint bans three/react/leva/app imports there.
- Scene: `src/components/scenes/WebGPU/Evolution/`.
- CLIs: `npm run evolution:train`, `npm run evolution:still`.

## Clay Beings

The Clay Beings preset uses First Steps as its base. Enable Clay Beings
under Look to apply the same skin to other body plans. The renderer
subdivides the boundary triangles once and updates the rounded skin at
12 poses per second. The material samples the rest pose so the marks move
with the skin. Simulation, training and camera tracking keep their original
timing.

## Physics (what is algovivo, what is not)

One backward-Euler step is posed as a minimization, exactly as in algovivo:
`0.5 Σ m|x − (x0 + h v0)|² + h² E(x)`, with `E` the sum of:

| Term                                      | algovivo                                      | here                                                 |
| ----------------------------------------- | --------------------------------------------- | ---------------------------------------------------- |
| Elements                                  | neo-Hookean triangles, quadratic log J        | the same energy on tetrahedra (`tetEnergy.mjs`)      |
| μ / λ                                     | 500 / 50                                      | 500 / **1000** (× `stiffness` genome)                |
| Muscles                                   | `0.5k((l − a·l0)/(a·l0))²`, k 90              | same form, k **1000**                                |
| min actuation                             | 0.25                                          | **0.5**                                              |
| Gravity, ground, friction, h, vertex mass | 9.8, 14000 y², 300 vx²(ε − y0), 0.033, 6.0714 | same, friction on x and z                            |
| Body–body contact                         | none                                          | vertex-sphere penalty, spatial hash (`contacts.mjs`) |
| Arena                                     | none                                          | box walls with goal mouths for soccer (`arena.mjs`)  |
| Optimizer                                 | gradient descent + backtracking               | L-BFGS (history 6, mass-scaled H0, Armijo)           |

Why the bold values moved: tet energy is weighted by rest volume, which is
tiny for a 3D voxel body (cell³ ≈ 0.07), while muscle energy is not. With
algovivo's 2D constants, a fully contracted body crushes to under 5 % of its
height. λ 1000 makes the tissue resist volume loss, so muscles bulge it
instead of flattening it. A stronger k and a higher min actuation keep it
moving. A fully contracted
quadruped keeps about 63 % of its height and a hand-made wave gait still
travels about 3 units in 10 s. Retrain every shipped brain whenever any of
these constants change.

The optimizer is called an implementation detail in algovivo's own code;
L-BFGS reaches the same minimizer in far fewer energy evaluations. Each
contact island (bodies linked by contact pairs) is solved separately. One
stiff, light ball coupled to soft bodies in a single solve stalled at the
iteration cap.

Arena goal mouths are chosen from start-of-step positions, and contact pairs
are gathered once per step with a margin, so the energy stays smooth within a
solve.

## Bodies

`body/plans.mjs` turns a genome (plan + proportions) into an SDF. These plans
exist: blob, biped, quadruped, hexapod, worm and tripod. `mesher.mjs`
voxelizes it with alternating-parity 5-tet cubes. It keeps the largest
component, then snaps boundary vertices toward the surface, rolling back any
move that would flatten an incident tet below cell³/30. `buildBody` picks
muscles as a seeded random subset of edges (`muscleDensity`).

## Brains

- `mlp`: algovivo's MLPPolicy (Linear → ReLU → Linear → Tanh) over body-frame
  positions and velocities, plus 16 task observations. It outputs Δa clamped
  to ±0.3. It is wired to one exact vertex and muscle count.
- `muscle` (an addition): one small net shared by every muscle. Its inputs
  are muscle features, the task observations and two clocks. It names a
  target contraction, reached at most 0.3 per step. Because it never sees
  counts, a trained one drives any body. `brains/library.js` falls back from
  an exact genome match to the same plan, then to any brain for the task.

Task observations are beacons in the body frame: the target, aim, nearest
ally, nearest rival, motion and flags (`tasks/beacons.mjs`).

## Training

OpenAI-ES (`train/es.mjs`) uses antithetic pairs, seed-regenerated noise,
centered ranks, Adam and weight decay. A job is plain data, so the same
evaluator runs in Node worker_threads (CLI) and Web Workers (the scene's
Evolve mode). `train/recipes.mjs` holds the reproducible recipe per
task/plan/kind:

- Reach: four episodes with fixed headings around the body, so a brain must
  turn, not only walk forward.
- Soccer: starts from the reach brain, trains two learners against two
  opponents, and copies the learners to the opponents every 5 generations
  (self-play).

```bash
npm run evolution:train -- --task reach --plan quadruped --kind muscle --generations 150
```

The CLI writes `src/modules/evolution/brains/<task>-<plan>-<kind>.json` every
10 generations. `--resume` continues training from an existing file;
`--from <name>` starts from another brain. Reach takes about 15 s a
generation on 7 workers.

## Headless stills

`npm run evolution:still -- --presets "First Steps,Two on Two" --out <dir>`
mounts the real scene through `createStageRoot`. It stubs leva, CameraRig and
the overlay portal, and runs `sim.worker.js` in-process by rewriting its
`globalThis` messaging. It steps the sim `--seconds` before capturing and
prints ms/step and mesh counts. `--eye x,y,z --at x,y,z` override the
preset's camera. Write output to scratch, never to the repo.
