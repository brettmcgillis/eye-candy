const visibilityFiles = import.meta.glob(
  '../components/scenes/*/*/presets/visibility.json',
  { eager: true, import: 'default' }
);

const VISIBILITY_BY_DIR = Object.fromEntries(
  Object.entries(visibilityFiles).map(([file, visibility]) => {
    const sourceDir = file
      .replace(/^\.\.\/components\/scenes\//u, '')
      .replace(/\/presets\/visibility\.json$/u, '');
    const publicNames = Array.isArray(visibility?.public)
      ? visibility.public
      : [];
    const rawDates =
      visibility?.publicAddedAt &&
      typeof visibility.publicAddedAt === 'object' &&
      !Array.isArray(visibility.publicAddedAt)
        ? visibility.publicAddedAt
        : {};
    const publicSet = new Set(publicNames);
    const publicAddedAt = Object.fromEntries(
      Object.entries(rawDates).filter(
        ([name, date]) => publicSet.has(name) && typeof date === 'string'
      )
    );
    const latestPublicPresetAt =
      Object.values(publicAddedAt).sort().pop() ?? null;

    return [sourceDir, { publicNames, publicAddedAt, latestPublicPresetAt }];
  })
);

export function getLatestPublicPresetDate(sourceDir) {
  return VISIBILITY_BY_DIR[sourceDir]?.latestPublicPresetAt ?? null;
}

export default function getPublicPresets(sourceDir) {
  return VISIBILITY_BY_DIR[sourceDir]?.publicNames ?? [];
}
