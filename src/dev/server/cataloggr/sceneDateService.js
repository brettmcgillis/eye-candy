import fs from 'node:fs/promises';
import path from 'node:path';

import { CatalogRequestError } from './service';

const SCENE_SOURCE_PATTERN =
  /^src\/components\/scenes\/(?:WebGL|WebGPU|Shared)\/[A-Za-z0-9_-]+$/u;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;

export default async function writeSceneAddedAt({
  addedAt,
  rootDir,
  sourcePath,
}) {
  if (!SCENE_SOURCE_PATTERN.test(String(sourcePath ?? ''))) {
    throw new CatalogRequestError(
      400,
      'INVALID_SOURCE_PATH',
      'Scene date can only belong to a scene folder.'
    );
  }

  const date = String(addedAt ?? '').trim();
  if (!ISO_DATE_PATTERN.test(date)) {
    throw new CatalogRequestError(
      400,
      'INVALID_DATE',
      'Showcase date must be YYYY-MM-DD.'
    );
  }

  const configPath = path.join(
    rootDir,
    ...sourcePath.split('/'),
    'scene.config.jsx'
  );
  const source = await fs.readFile(configPath, 'utf8');

  let next;
  if (/^[ \t]*addedAt:\s*['"][^'"]*['"],?/mu.test(source)) {
    next = source.replace(
      /^([ \t]*addedAt:\s*)['"][^'"]*['"]/mu,
      `$1'${date}'`
    );
  } else if (/^[ \t]*area:\s*['"]showcase['"],?\n/mu.test(source)) {
    next = source.replace(
      /^(([ \t]*)area:\s*['"]showcase['"],?\n)/mu,
      `$1$2addedAt: '${date}',\n`
    );
  } else {
    throw new CatalogRequestError(
      400,
      'NOT_SHOWCASE',
      'Showcase date can only be set on Showcase scenes.'
    );
  }

  await fs.writeFile(configPath, next, 'utf8');
  return { ok: true, sourcePath, addedAt: date };
}
