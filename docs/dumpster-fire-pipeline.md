# DumpsterFire pipeline

DumpsterFireCLI renders, films and plots the Dumpster Fire scene from rolled
generations, and its Live tab burns one in the page for you to orbit and
capture. It is the BirdsArentReal arrangement
(`docs/birds-arent-real-pipeline.md`): the stage is a **real R3F component
tree** built from the scene's own elements, mounted on the headless WebGPU
renderer by the CLI and in a `<Canvas>` by the Live tab. The WebGL scene
reads the same generation through Leva folders built from the same schema.
Run `npm run dumpster-fire:check` after changing any piece below.

## The shape

```
@modules/dumpsterFire         three-free: option schema, roll, trash / wall / smoke layouts,
        │                       framing, flame-noise mirror, plot
@modules/dumpsterFireRender   DumpsterStage (R3F stage), capture readbacks, and what the
        │                       scene shares with it: SidewalkGround, useCinderblocks,
        │                       FireLights, the fire/smoke authoring, applySmokeGeneration
        │   over @modules/renderStage and @modules/plotKit
        ├─ WebGL/DumpsterFire           Generation folders (utils/controls.js), physics
        │                               items, wall and smoke from the generation
  scripts/lib/dumpsterFireRender.mjs    src/dev/tools/dumpsterFire
    ├─ dumpster-fire-generate.mjs         DumpsterFireWorkbenchPage (RollWorkbench)
    │    stills + plot, or --capture       └─ LiveDumpster (Live tab)
    └─ dumpster-fire-video.mjs                    │ POST /dev-api/dumpsterFire/captures
         burn / turntable               src/dev/server/dumpsterFire → generate --capture,
                                          /presets → the scene's PRESETS
```

| Piece                         | Rule                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@modules/dumpsterFire`       | **Three-free.** May import only `@modules/flora` (`createRng`), `@modules/plotKit` and `@modules/materialxNoise` (the shared three-free MaterialX noise mirror). The check enforces it. Owns the scene-space constants (`SCENE_ROOT_POSITION`, the wall coursing, `BLOCK_SIZE`); the scene re-exports them. |
| `@modules/dumpsterFireRender` | The only home of the stage, and of anything the scene and the stage both draw. **No drei**: models load through `@hooks/useDracoGltf`, the environment is renderStage's `StudioEnvironment`.                                                                                                                |
| `renderOptions.mjs`           | Every knob, once. Facets `trash`, `wall`, `smoke`, `dumpster`, `stage`, `camera`. Scene keys keep the names the scene's Leva and presets already used (`brickWall*`, `scene*`, `dumpster*LidRotation`).                                                                                                     |
| CLI-only keys                 | `mood`, `settle`, `viewFrame` and `view*` are generation keys (`config: true`, `scene: false`): rolled, kept in sidecars, never in a scene preset. Camera keys are `view*` because scene keys must not start with `camera`.                                                                                 |

`noise.js` re-exports `perlin3` and `fractal3` from `@modules/materialxNoise`;
its flame displacement mirror stays local. BurningCash/GhostBuster share the
same CPU noise without depending on the DumpsterFire kernel.

## A generation

Every default reproduces the authored scene exactly — the check holds it to
33 fixed + 20 loose pieces, the 212-block wall and an untouched smoke path.

- **Trash** (`layoutTrash`): `none` removes ground trash while leaving
  `dumpsterContents` independent. `authored` is the scene's hand-placed litter,
  verbatim (including its degrees-as-radians yaws). `rolled` redraws which
  pieces, how many and where from `trashSeed`, each in an authored **rest
  pose** (its height and tilt) turned by a world yaw (`composeYaw`). Pieces
  scatter round the dumpster weighted by `trashHuddle`, keep their footprints
  apart (flat litter may lie under anything) and stay out of the dumpster;
  the three-box stack moves as one piece (`trashStacks`).
  `dumpsterContents` picks what sits in the dumpster.
- **Wall** (`layoutWall`): the scene's running-bond courses, local to the
  wall group with the bottom course on y = 0. `brickWallCrumble` drops a
  ragged run off the top, `brickWallHoles` knocks out noise patches, and any
  block left with nothing under it falls too; `brickWallRubble` of the fallen
  lie at the foot of the wall. The scene keeps its wall group at
  `brickWallPosition` (y 1, so physics drops it the last metre); the stage
  stands it on the ground.
- **Smoke** (`smokeVisibility`, `bendSmokePoints`): `smokeSystem` picks the
  plume (FireAndSmoke's growing blobs), the particle system as Particle,
  Volumetric or Both, or plume + particles as authored. `none` disables fire,
  smoke and fire lights together; it is selectable but never randomly rolled.
  The path is bent in
  its own frame — mirrored, leaned, stretched, swayed and jittered, all
  growing from the dumpster — on both the plume and the particle smoke; the
  generated paths launch upward from their emitter, with lateral movement
  eased in over distance and a buoyant rise beneath it. Mirroring applies
  to that whole bend, so a leftward plume never starts right then doubles
  back. Default controls preserve the authored paths exactly. The same field
  also bends the fire path. `applySmokeGeneration` does this to the scene's
  smoke state; the scene skips it while Edit Mode is on, so handles edit the
  authored path.
- **Fire and smoke systems** (`flameSystemConfig`, `particleSystemConfig`):
  each system's knobs are a section of their own (`plume`, `fire`,
  `particles`), titled with the smoke systems that use them
  (`SMOKE_SECTION_LABELS`) in the CLI help, the workbench (which follows
  `when`, so picking Plume hides the particle smoke) and the scene's Leva
  folders. `plume*` and `fire*` scale each FireAndSmoke's authored config —
  `Particles` (particles per spawn, through the element's `particleRate`,
  with `particleCount` grown to fit), `ParticleSpread`, `Travel`
  (`pathTravel`: above 1 blobs and particles reach the end early and gather
  there), `Speed` (`timeScale`, so how far a settle gets), `Blobs` (spawn
  rate), `BlobSize`, `Detail`, `Drift`, `Rise`. `particles*` scale the
  particle smoke's Particle and Volumetric layers alike. Every knob is a
  multiplier defaulting to 1 and is never rolled, so batch names keep their
  generations; pin them to hold a look across a job. The plume's particles
  are the specks off its end: `--smokeSystem plume --plumeParticles 8
--plumeParticleSpread 2 --svgSmokeDots 1` plots ~20× the default.
- **Stage**: the `stage` roll picks a `mood` and sets the scene's light keys
  from it (paper-white day, or the Dark Mode look); a pinned mood steers it.
  Night also lightens the particle smoke and raises the fire light, as the
  Dark Mode presets do.

The Ground controls `carpetEnabled` and `sidewalkGroundEnabled` independently
hide the carpet and concrete sidewalk in the scene, Live view and exports.
Trash settles on the ground when the carpet is hidden.

## The stage and capture

`DumpsterStage` is the scene without physics, camera rig or interaction:
the dumpster (shell and hinged lids, as ArticulatedDumpster places them),
rug, litter (`createPropAsset` / `createTrashAsset` components), the wall as
instanced cinderblocks, the sidewalk, and the scene's FireAndSmoke / smoke
elements (their WebGPU variants) with FireLights. Solid pieces are tagged
`userData.plotObject` (a wall block each via `plotPerInstance`), fire and
smoke `userData.effect` (`fire`, `plume`, `particles`).

- **Determinism.** The particle and flame sims use `Math.random`; the CLI
  swaps in `burnRandom(name)` for the generation, so a still repeats. Particle
  smoke prefills its path headlessly so a few seconds of `settle` show it.
- **Framing** fits what actually burned: after the settle, `measureSmoke`
  takes the live particles and flame blobs (trimmed of strays) and
  `subjectBounds` adds the dumpster and litter. The spline's far end is never
  used — the smoke fades long before it. `viewFrame: dumpster` frames tight on
  the dumpster and lets the smoke leave the frame.
- **Fog** is tuned for the scene's ~13 m establishing camera; `fitFog`
  pushes it back by however much farther the capture camera stands.
- **Trash catalog.** `@modules/trashCatalog` stays drei-free (plain
  components); the instanced shot pools the scene throws live in
  `@modules/trashShots`, and each element's drei `createInstances` pool in a
  sibling `*Instances.jsx`.

## The plot

`renderDumpsterSvg` layers, each projected through the capture camera and
cut by the solids-only depth pass (`svgOcclusion`):

- **Solids** (`readSolids`): section cuts per piece in its own frame
  (`svgStyle`, pen-0), contours (pen-3), creases (pen-5), plus plotKit's
  silhouette (pen-1), shading (pen-2), halo (pen-4) and texture (pen-6).
  The sidewalk is drawn only with `svgSidewalk`, so it never joins the
  silhouette otherwise.
- **Flames** (`readFlames`, pen-7): the fire and plume blobs as contours and
  slices. Their shape comes from a vertex displacement, so each blob's
  icosphere is displaced on the CPU by `noise.js` — a port of three's
  MaterialX `mx_perlin_noise_float` / `mx_fractal_noise_float` — at the
  uniforms it was drawn with. The check renders the blobs alone and requires
  the mirror's silhouette to cover the shader's at IoU > 0.75.
- **Smoke dots** (`readSmokeDots`, pen-8): live particles as stipple, thinned
  by `svgSmokeDots` × their fade. **Flow lines** (`flowLines`, pen-9):
  streamlines wound along each visible smoke path's tube. `svgSmokeStyle`
  switches between smoke only and smoke with flow lines; `svgSmokeFlow`
  controls the line count. **Smoke shading**
  (pen-10): plotKit shading of the render with smoke against one without
  (`smokeContrast`), so it reads the same on day and night streets.
- The blobs are drawn without depth, so they hide line work themselves: a
  point inside a nearer blob's disc and behind its middle is dropped — solids,
  dots and flow lines behind the fire and plume vanish as in the render.

## Colour plots

`svgColors` (1–8) plots in the scene's own inks; `svgColorLayers` picks what
takes them — `all` (every line, the shading as per-ink region fills, the
fire and smoke), `lines` (shading stays black) or `sections` (the old
section-only split). The pieces are plotKit's, for any bench:

- **Albedo, not the render.** `createAlbedoCapture` (renderStage) draws the
  solids in their flat material colour × map — no light, fog or background
  — so the inks are the dumpster's green and the brick's red whatever the
  light or mood. The fire and smoke inks come from the render (what differs
  from the frame's corner, off the solids).
- **Palette** (`samplePalette`): ~24 weighted k-means clusters, chroma
  boosted (`vivid`), merged down by Ward's cost to `svgColors`. Specks fold
  into their neighbours; large distinct areas keep an ink each. Farthest-
  first alone gave tiny red pieces an ink and merged the dumpster into the
  street grey.
- **Layers** (`inkMap`, `inkAt`, `inkMask`, `composeInks`): one SVG layer
  per ink (`pen-20+`, `ink N #rrggbb`); runs split by the ink under them,
  dots take the ink they sit on, shading is drawn once per ink inside that
  ink's region, and silhouette and halo go to the darkest ink.

The check requires a 6-ink plot to have four or more inks and a green one.

### Plotting in your own pens

`svgInks` (comma-separated hex, in pen order) replaces the sampled palette
with the pens you own; leave `svgColors` at 0 so `inkLayers` doesn't re-merge
them. With it:

- **`svgInkBy piece`** (default): each piece's cuts and creases take the ink
  most of its albedo snaps to (`pieceInk`), so the dumpster is green and a
  block is red, grime and all. `surface` keeps the per-stroke ink under it.
- **`svgInkRoles`**: silhouette, contours and halo leave the inks for a last
  `outlines` layer in the darkest pen (plot it last); the fire takes the
  yellowest pen, the plume, stipple and flow lines the greyest of the rest.
- **`svgDetail`**: plotKit `inkEdgeRuns` traces where the albedo's ink
  changes — stickers, labels, paint — mode-filtered over
  `svgDetailSmoothing` px, each boundary once in the ink of the smaller
  region, strokes under `svgDetailLength` px dropped. It reads only the
  dumpster and trash: a second depth pass without the wall, rug and ground
  litter (whose mortar, pattern and scraps are noise), after an
  `advanceFrame` — a pass renders once per frame, so without it the capture
  reads back the first depth pass.
- **`svgLineSpacing`** (metres) spaces cuts by size instead of `svgLines`
  per piece, so the dumpster gets ~30 cuts and a block a handful.

The check requires a fixed-ink plot to end on its outlines layer, keep a
green dumpster and red wall, and draw only its own pens.

## The scene

`utils/controls.js` builds the Scene, Dumpster, Trash, Brick Wall and Smoke
folders from the schema (`createSchemaFolders`), each headed by a Roll
button that rolls that facet with the rest held. `buildSceneItems` turns the
trash layout into rigid-body items; `DumpsterBrickWall` turns the wall
layout into physics blocks. Presets contain complete literal artwork snapshots;
the workbench's **Save as scene preset** expands the frozen scene base and the
generation into a new literal entry. Existing presets never inherit current
schema defaults (`docs/scene-presets.md`).

### ClayFire64

This Free Play preset starts from Default. Under Scene → Clay, Clay look
keeps the original catalog meshes and printed artwork for both placed and
thrown trash. The dumpster and pavement keep their image textures on softened,
hand-pressed copies of their original meshes. The collider shapes stay
unchanged. WebGL uses the kit's plasticine shader. The WebGPU capture stage
uses a node material with procedural dents. Both share the clay blocks,
flames and smoke puffs.

Clay amount (0–2, 1.35 in ClayFire64) adjusts the depth and shading of the
surface marks on the street, objects, flame and smoke. In WebGL it also
sets the strength of the wax shading and stop-motion boil. Zero keeps
the sculpted shapes. Turn off Clay look to restore the original scene.
Adjusting the amount reuses the meshes and leaves physics intact.

Malleable Clay lets a tap compress one movable brick or trash item. Drag
to throw, or use Space to fire. A hard collision flattens the object along
the local axis closest to the contact normal. Deform Colliders is off by
default. Turning it on resizes boxes and rebuilds convex hulls on those
events, preserving mass. Changing either physics switch clears the
deformations, as do cleanup and reuse of a projectile slot. The physics
switches apply only in Free Play.

### DumpsterFire64

Open `/dumpsterFire?game=64&ig=post&noLeva` for the title screen. The
game uses a procedural skyline and a separate DOM overlay. The regular
scene URL opens Free Play with a Games 64 button. Audio cues follow the
scene mute switch. Best results stay on the device in local storage under
`dumpsterFire64.<mode id>.<level>` with `main` for modes without difficulty.
The mode tile shows a medal if any difficulty has earned gold.

Run `node scripts/dumpster-fire-roster.mjs` with GPU access to rebuild
`components/items.webp` after a model change. It renders 16 angles per
model at 96 px from the GLBs. Keep the row mapping in `Roster.jsx` in
sync with the script. CSS steps through the frames, respecting reduced motion.

Free play opens the saved scene. The Games button selects a temporary round
from `MODES` in the scene's `hooks/useGame.js`. `useGameSetup` supplies the
round camera and layout without writing to Leva. Each round gets a fresh
`PhysicsScene`. Returning to Free play restores the selected artwork with
fresh physics.

- Brick Blaster uses a 24 m wall with 212 blocks. The launcher and roster
  share the lineup in `utils/difficulties.js`. Easy has 12 heavy bags,
  Medium has 10 mixed throws, and Hard has eight distinct items including
  small litter. Gold requires 130, 100 or 70 displaced blocks respectively.
  `WallScore` counts each brick once and waits 150 steps after the last shot.
- Clean Up Your Mess and Everything Is Fine share `CleanupGame`. A tap
  tosses the nearest projected pickup. Cleanup rolls the Default counts
  through `layoutTrash` each round and marks the last eight items.
  Survival has 12 slots. The three difficulties use different item pools,
  initial loads and refill rates. Survive 30, 45 or 60 seconds to win.
  A full street ends the round once all 12 items land.
- Trash Trick Shots uses relative pointer drags to set launch velocity.
  Dots preview gravity and bank angles. Rapier simulates the throw.
  Bankruptcy and Absolutely Filthy require one or two distinct wall
  contacts before bin entry. Lid Flip opens the struck lid for the next
  throw. Taking Out the Trash counts cases falling off the sidewalk across
  throws. Chain Reaction and Brick by Brick require all the staged objects
  to enter the bin during one throw. Arsonist lights the fire on a side
  shot. Each challenge gets a fresh physics world. Gold takes at most
  14 throws across the seven challenges.

For another mode, add its menu entry and rules to `MODES`, its portrait and
score display to `TrashBlasterOverlay`, and any new simulation under
`PhysicsScene`. Keep round data out of artwork presets and CLI generations.
Check the menu, play and results with `?ig=post&noLeva` in both orientations.
