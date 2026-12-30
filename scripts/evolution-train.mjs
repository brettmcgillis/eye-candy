#!/usr/bin/env node

/* eslint-disable no-console, no-await-in-loop */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';

import { createBrain } from '../src/modules/evolution/brain/controller.mjs';
import { createRng } from '../src/modules/evolution/rng.mjs';
import {
  brainFromRecord,
  brainRecord,
} from '../src/modules/evolution/train/brainFile.mjs';
import { bodyFor } from '../src/modules/evolution/train/evaluator.mjs';
import { makeRecipe } from '../src/modules/evolution/train/recipes.mjs';
import createTrainer from '../src/modules/evolution/train/trainer.mjs';
import { parseArgs } from './lib/cliArgs.mjs';

const REPO_ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const BRAINS_DIR = path.join(
  REPO_ROOT,
  'src',
  'modules',
  'evolution',
  'brains'
);

const HELP = `evolution:train — evolve a creature brain with ES and write it to
src/modules/evolution/brains/<name>.json

  --task reach|soccer   task to train (default reach)
  --plan <body plan>    blob, biped, quadruped, hexapod, worm, tripod
  --kind muscle|mlp     brain kind (default muscle)
  --generations N       ES generations (default 100)
  --workers N           worker threads (default cores - 1)
  --resume              continue from the existing brain file
  --from <name>         start from another brain file (soccer defaults to reach)
  --name <name>         output name (default from recipe)`;

function createPool(size) {
  const workers = Array.from(
    { length: size },
    () => new Worker(new URL('./lib/evolutionWorker.mjs', import.meta.url))
  );
  const pending = new Map();
  let nextId = 0;
  workers.forEach((worker) =>
    worker.on('message', ({ id, reply }) => {
      const resolve = pending.get(id);
      pending.delete(id);
      if (reply.type === 'error') throw new Error(reply.error);
      resolve(reply);
    })
  );
  return {
    size,
    send(i, message) {
      const id = nextId;
      nextId += 1;
      return new Promise((resolve) => {
        pending.set(id, resolve);
        workers[i].postMessage({ id, message });
      });
    },
    close: () => Promise.all(workers.map((w) => w.terminate())),
  };
}

async function readBrain(name) {
  const text = await readFile(path.join(BRAINS_DIR, `${name}.json`), 'utf8');
  return JSON.parse(text);
}

async function main() {
  const args = parseArgs(process.argv.slice(2), {
    task: 'reach',
    plan: 'blob',
    kind: 'muscle',
    generations: 100,
    workers: Math.max(1, os.cpus().length - 1),
  });
  if (args.help) {
    console.log(HELP);
    return;
  }
  const recipe = makeRecipe(args);
  if (typeof args.name === 'string') recipe.name = args.name;
  const learner = recipe.job.roster[recipe.job.learners[0]];
  let theta = createBrain({
    ...learner.brain,
    body: bodyFor(learner.genome),
    rng: createRng(recipe.name),
  }).params;
  let history = [];
  const startFrom = args.resume ? recipe.name : (args.from ?? recipe.from);
  if (startFrom) {
    const record = await readBrain(startFrom);
    theta = brainFromRecord(record).params;
    if (args.resume)
      history = record.training.history.map(([generation, mean, best]) => ({
        generation,
        mean,
        best,
      }));
    console.log(`starting from ${startFrom}`);
  }
  recipe.job.roster = recipe.job.roster.map((member) => ({
    ...member,
    brain: { ...member.brain, params: theta },
  }));
  const pool = createPool(args.workers);
  const trainer = createTrainer({
    job: recipe.job,
    theta,
    es: recipe.es,
    pool,
  });
  trainer.es.generation = history.length;
  trainer.es.history = history;
  await mkdir(BRAINS_DIR, { recursive: true });
  const out = path.join(BRAINS_DIR, `${recipe.name}.json`);
  const save = () =>
    writeFile(
      out,
      `${JSON.stringify(brainRecord({ recipe, theta: trainer.es.theta, history: trainer.es.history }))}\n`
    );
  console.log(
    `${recipe.name}: ${theta.length} params, ${args.workers} workers`
  );
  const start = performance.now();
  for (let g = 0; g < args.generations; g += 1) {
    const t0 = performance.now();
    const { mean, best } = await trainer.generation();
    console.log(
      `gen ${trainer.es.generation - 1}  mean ${mean.toFixed(3)}  best ${best.toFixed(3)}  ${((performance.now() - t0) / 1000).toFixed(1)}s`
    );
    if (g % 5 === 4) {
      console.log(`  fixed-seed score ${(await trainer.score(-1)).toFixed(3)}`);
    }
    if (g % 10 === 9) await save();
  }
  await save();
  console.log(
    `wrote ${path.relative(REPO_ROOT, out)} in ${((performance.now() - start) / 60000).toFixed(1)} min`
  );
  await pool.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
