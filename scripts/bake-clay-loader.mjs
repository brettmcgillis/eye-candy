/* eslint-disable no-console */
import { writeFile } from 'node:fs/promises';

import createBrowser from './lib/cumulusBrowser.mjs';

const browser = await createBrowser(
  {},
  { api: 'clayLoaderBake', entry: 'scripts/lib/clayLoaderBake.js' }
);
try {
  const { width, height, data, debug, meta } = await browser.capture();
  console.log(JSON.stringify({ width, height, debug }));
  await writeFile(
    new URL('../src/app/scaffold/loader/clayAtlas.webp', import.meta.url),
    data
  );
  await writeFile(
    new URL('../src/app/scaffold/loader/clayAtlas.json', import.meta.url),
    `${JSON.stringify(
      {
        source:
          'scripts/bake-clay-loader.mjs; claymation/kit sculpt + clay material + claySet studio; 11 tiles × 3 colours × 8 boil poses; RGBA slab with baked contact shadow',
        ...meta,
      },
      null,
      2
    )}\n`
  );
  console.log(
    'Baked 11 clay tiles × 3 colours × 8 boil poses into src/app/scaffold/loader/clayAtlas.webp'
  );
} finally {
  await browser.dispose();
}
