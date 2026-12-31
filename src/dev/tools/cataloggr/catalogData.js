import {
  AREAS,
  CHANNELS,
  getScenePath,
  getScenesFor,
} from '@app/sceneRegistry';

const sceneConfigModules = import.meta.glob(
  '../../../components/scenes/**/scene.config.jsx',
  { eager: true }
);

const AREA_ORDER = ['showcase', 'wip', 'toolbox', 'testlab'];
const SCENE_PATH_PATTERN =
  /components\/scenes\/(WebGL|WebGPU|Shared)\/([^/]+)/u;

function getSceneSource(modulePath) {
  const match = modulePath.match(SCENE_PATH_PATTERN);

  if (!match) return null;

  return {
    folderKey: `${match[1]}/${match[2]}`,
    sourcePath: `src/components/scenes/${match[1]}/${match[2]}`,
  };
}

function findRegisteredScene(entry) {
  return getScenesFor(entry.channel, entry.area).find(
    (scene) =>
      scene.id === entry.id && scene.route === (entry.route ?? entry.id)
  );
}

// Configs created after page load are missing from the static glob.
export async function loadSceneConfigModules(sceneConfigPaths) {
  const staticModules = new Map(
    Object.entries(sceneConfigModules).map(([globKey, module]) => [
      `src/${globKey.replace(/^(?:\.\.\/)+/u, '')}`,
      module,
    ])
  );
  const entries = await Promise.all(
    sceneConfigPaths.map(async (configPath) => {
      if (staticModules.has(configPath)) {
        return [configPath, staticModules.get(configPath)];
      }

      try {
        return [configPath, await import(/* @vite-ignore */ `/${configPath}`)];
      } catch {
        return null;
      }
    })
  );

  return Object.fromEntries(entries.filter(Boolean));
}

export function buildCatalogScenes(
  presetsByFolder = {},
  configModules = sceneConfigModules
) {
  return Object.entries(configModules)
    .flatMap(([modulePath, module]) => {
      const source = getSceneSource(modulePath);
      const entries = Array.isArray(module.default)
        ? module.default
        : [module.default];

      if (!source) return [];

      return entries.map((entry) => {
        const registeredScene = findRegisteredScene(entry);
        const presetNames = presetsByFolder[source.folderKey] ?? [];

        return {
          key: `${entry.channel}:${entry.id}`,
          id: entry.id,
          label: entry.label,
          channel: entry.channel,
          channelLabel: CHANNELS[entry.channel],
          icon: entry.icon ?? null,
          area: entry.area,
          areaLabel: AREAS[entry.area],
          addedAt: entry.addedAt ?? null,
          path:
            registeredScene?.path ??
            getScenePath(entry.area, entry.route ?? entry.id),
          presetNames,
          slug: registeredScene?.route ?? entry.route ?? entry.id,
          sourcePath: source.sourcePath,
        };
      });
    })
    .sort(
      (left, right) =>
        AREA_ORDER.indexOf(left.area) - AREA_ORDER.indexOf(right.area) ||
        left.label.localeCompare(right.label) ||
        left.channel.localeCompare(right.channel)
    );
}

export function needsByline(entry, bylines) {
  return entry.area === 'showcase' && !bylines[entry.sourcePath];
}

export function getStatusKey(sceneKey, presetName = null) {
  return `${sceneKey}::${presetName ?? '$scene'}`;
}

export function getSceneTargets(scene) {
  return [null, ...scene.presetNames];
}

export function toCatalogDevTool(tool) {
  return {
    area: 'toolbox',
    areaLabel: 'Dev Tool',
    channelLabel: 'Local Only',
    key: `devtool:${tool.slug}`,
    label: tool.label,
    path: tool.path,
    presetNames: [],
    progressLabel: 'dev tool posted',
    slug: tool.slug,
    sourcePath: tool.sourcePath,
    statusKey: `devtool:${tool.slug}`,
    targetLabel: 'Dev tool',
  };
}

export function toCatalogTodoOnly(todo) {
  return {
    area: 'other',
    areaLabel: 'Other',
    channelLabel: 'TODO only',
    key: `todo:${todo.sourcePath}`,
    label: todo.title || todo.sourcePath.split('/').pop(),
    path: null,
    presetNames: [],
    slug: todo.sourcePath.replace(/^src\//u, ''),
    sourcePath: todo.sourcePath,
    trackPosting: false,
  };
}

export function getProgress(scene, statuses) {
  if (scene.trackPosting === false) return { postedCount: 0, totalCount: 0 };
  const targets = getSceneTargets(scene);
  const postedCount = targets.filter(
    (presetName) =>
      statuses[scene.statusKey ?? getStatusKey(scene.key, presetName)]
  ).length;

  return { postedCount, totalCount: targets.length };
}

export { AREA_ORDER };

const EMPTY_VISIBILITY = { public: [], private: [] };

export function getPresetVisibilityState(visibility, presetName) {
  if (visibility?.public?.includes(presetName)) return 'public';
  if (visibility?.private?.includes(presetName)) return 'private';
  return null;
}

export function getPresetAudit(scene, presetVisibility, screenshotPresets) {
  const visibility = presetVisibility[scene.sourcePath] ?? EMPTY_VISIBILITY;
  const shots = new Set(screenshotPresets[scene.sourcePath] ?? []);
  const names = new Set(scene.presetNames);
  const publicNames = scene.presetNames.filter((name) =>
    visibility.public.includes(name)
  );

  return {
    publicNames,
    publicNoShot: publicNames.filter((name) => !shots.has(name)),
    shotNotPublic: [...shots].filter(
      (name) => names.has(name) && !visibility.public.includes(name)
    ),
    stale: [...visibility.public, ...visibility.private].filter(
      (name) => !names.has(name)
    ),
    staleShots: [...shots].filter((name) => !names.has(name)),
    unreviewed: scene.presetNames.filter(
      (name) => !getPresetVisibilityState(visibility, name)
    ),
  };
}

export function needsPresetReview(audit) {
  return Boolean(audit.unreviewed.length || audit.stale.length);
}
