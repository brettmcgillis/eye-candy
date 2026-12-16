import { useEffect, useMemo, useState } from 'react';

import { fontFile } from '@utils/appUtils';

import graffitiTexture from '../utils/alley/graffitiTexture';

export const GRAFFITI_FONTS = {
  'Muro Slant': { family: 'Muro Slant', file: 'Muroslant.ttf' },
  Impact: { family: 'Impact' },
};

const loaded = new Map();

function loadFont({ family, file }) {
  if (!file) return Promise.resolve(family);
  if (!loaded.has(family)) {
    const face = new FontFace(family, `url(${fontFile(file)})`);
    loaded.set(
      family,
      face.load().then((f) => {
        document.fonts.add(f);
        return family;
      })
    );
  }
  return loaded.get(family);
}

export default function useGraffitiTexture({
  text,
  font,
  fill,
  fill2,
  outline,
  highlight,
  seed,
}) {
  const spec = GRAFFITI_FONTS[font] ?? GRAFFITI_FONTS['Muro Slant'];
  const [family, setFamily] = useState(null);

  useEffect(() => {
    let live = true;
    loadFont(spec).then((f) => live && setFamily(f));
    return () => {
      live = false;
    };
  }, [spec]);

  const texture = useMemo(
    () =>
      family &&
      graffitiTexture({ text, family, fill, fill2, outline, highlight, seed }),
    [text, family, fill, fill2, outline, highlight, seed]
  );
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}
