import meta from './clayAtlas.json';

const atlas = { image: null, promise: null };

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('clay atlas image failed'));
    image.src = url;
  });
}

export function loadClayBake() {
  atlas.promise ??= import('./clayAtlas.webp')
    .then(({ default: url }) => loadImage(url))
    .then(
      (image) => {
        atlas.image = image;
        return image;
      },
      (error) => {
        // eslint-disable-next-line no-console
        console.warn('loader clay bake failed', error);
        return null;
      }
    );
  return atlas.promise;
}

export function clayImage() {
  return atlas.image;
}

export const CLAY = meta;
