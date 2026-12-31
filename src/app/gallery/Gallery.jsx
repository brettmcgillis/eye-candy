import React, { useMemo, useState } from 'react';

import useDocumentTitle from '../scaffold/hooks/useDocumentTitle';
import { getLoader } from '../scaffold/loader/loaders';
import './Gallery.css';
import GalleryModal from './GalleryModal';
import SHOWCASE_SCENES from './showcaseScenes';

const BrandLoader = getLoader('figureEight', 'solid');

const HOMEPAGE_URL = 'https://brettmcgillis.github.io/';

const SORT_OPTIONS = [
  { id: 'alpha', label: 'A–Z' },
  { id: 'scene', label: 'Newest' },
  { id: 'preset', label: 'Updated' },
];

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatDate(isoDate) {
  if (!isoDate) return null;
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : DATE_FORMATTER.format(parsed);
}

function compareAlpha(a, b) {
  return a.label.localeCompare(b.label, undefined, { sensitivity: 'base' });
}

function compareDatesDesc(a, b) {
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return b.localeCompare(a);
}

function getPresetSortDate(scene) {
  if (!scene.latestPresetAt) return scene.addedAt;
  if (!scene.addedAt) return scene.latestPresetAt;
  return scene.latestPresetAt > scene.addedAt
    ? scene.latestPresetAt
    : scene.addedAt;
}

function sortScenes(scenes, sortBy) {
  if (sortBy === 'alpha') return scenes;
  if (sortBy === 'scene') {
    return [...scenes].sort(
      (a, b) => compareDatesDesc(a.addedAt, b.addedAt) || compareAlpha(a, b)
    );
  }
  return [...scenes].sort(
    (a, b) =>
      compareDatesDesc(getPresetSortDate(a), getPresetSortDate(b)) ||
      compareDatesDesc(a.addedAt, b.addedAt) ||
      compareAlpha(a, b)
  );
}

function CardDate({ scene, sortBy }) {
  if (sortBy === 'alpha') return null;

  const isoDate = sortBy === 'scene' ? scene.addedAt : getPresetSortDate(scene);
  const formatted = formatDate(isoDate);

  if (!formatted) return null;

  return (
    <time className="gallery-card__date" dateTime={isoDate}>
      {formatted}
    </time>
  );
}

export default function Gallery() {
  const [open, setOpen] = useState(null);
  const [sortBy, setSortBy] = useState('alpha');
  useDocumentTitle(null);

  const scenes = useMemo(() => sortScenes(SHOWCASE_SCENES, sortBy), [sortBy]);

  return (
    <div className="gallery">
      <header className="gallery__header">
        <div className="gallery__brand">
          <div className="gallery__loader" aria-hidden="true">
            <BrandLoader />
          </div>
          <div>
            <h1>Eye Candy</h1>
            <p>Digital canvas. Experiments in 3D.</p>
          </div>
        </div>
        <a className="gallery__home" href={HOMEPAGE_URL}>
          Brett McGillis ↗
        </a>
      </header>

      <main className="gallery__main">
        <div className="gallery__toolbar">
          <p className="gallery__count">
            <span>{SHOWCASE_SCENES.length}</span>{' '}
            {SHOWCASE_SCENES.length === 1 ? 'scene' : 'scenes'}
          </p>
          <div className="gallery__sort">
            <span className="gallery__sort-label" id="gallery-sort-label">
              Sort
            </span>
            <div
              className="gallery__sort-group"
              role="group"
              aria-labelledby="gallery-sort-label"
            >
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="gallery__sort-button"
                  aria-pressed={sortBy === option.id}
                  onClick={() => setSortBy(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <ul className="gallery__grid">
          {scenes.map((scene, i) => (
            <li key={scene.path}>
              <button
                type="button"
                className="gallery-card"
                aria-haspopup="dialog"
                onClick={() => setOpen(scene)}
              >
                <span className="gallery-card__frame">
                  {scene.thumbnail && (
                    <img
                      src={scene.thumbnail}
                      alt=""
                      loading="lazy"
                      width={640}
                      height={400}
                    />
                  )}
                  <span className="gallery-badge">{scene.channel}</span>
                </span>
                <span className="gallery-card__caption">
                  <span>
                    <span className="gallery-card__n">
                      {String(i + 1).padStart(2, '0')}
                    </span>{' '}
                    {scene.label}
                  </span>
                  <span aria-hidden="true">+</span>
                </span>
                <CardDate scene={scene} sortBy={sortBy} />
              </button>
            </li>
          ))}
        </ul>
      </main>

      <GalleryModal scene={open} onClose={() => setOpen(null)} />
    </div>
  );
}
