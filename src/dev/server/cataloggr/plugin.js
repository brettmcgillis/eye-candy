import { listBylines, readByline, writeByline } from './bylineService';
import writeSceneAddedAt from './sceneDateService';
import {
  addScreenshot,
  addScreenshotVideo,
  getScreenshotContentType,
  listScreenshotPresets,
  listScreenshots,
  readScreenshotFile,
  writeScreenshots,
} from './screenshotService';
import {
  CatalogRequestError,
  readCatalog,
  readJsonBody,
  writeCatalog,
} from './service';
import {
  listThumbnails,
  readBinaryBody,
  readThumbnail,
  writeThumbnail,
} from './thumbnailService';
import { listSceneTodos, readSceneTodo, writeSceneTodo } from './todoService';
import {
  listPresetVisibility,
  writePresetVisibility,
} from './visibilityService';

const CATALOG_PATH = '/dev-api/cataloggr';
const TODOS_PATH = '/dev-api/cataloggr/todos';
const THUMBNAIL_PATH = '/dev-api/cataloggr/thumbnail';
const BYLINE_PATH = '/dev-api/cataloggr/byline';
const SCREENSHOTS_PATH = '/dev-api/cataloggr/screenshots';
const VISIBILITY_PATH = '/dev-api/cataloggr/preset-visibility';
const SCENE_DATE_PATH = '/dev-api/cataloggr/scene-date';

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload, null, 2));
}

async function handleRequest(res, handler) {
  try {
    sendJson(res, 200, await handler());
  } catch (error) {
    if (error instanceof CatalogRequestError) {
      sendJson(res, error.statusCode, {
        ok: false,
        code: error.code,
        message: error.message,
      });
      return;
    }

    sendJson(res, 500, {
      ok: false,
      code: 'INTERNAL_ERROR',
      message: error instanceof Error ? error.message : 'Unexpected error.',
    });
  }
}

export default function cataloggrDevPlugin() {
  return {
    name: 'cataloggr-dev-plugin',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = req.url?.split('?')[0];
        const rootDir = server.config.root;

        if (req.method === 'GET' && pathname === CATALOG_PATH) {
          await handleRequest(res, async () => {
            const [
              catalog,
              thumbnails,
              bylines,
              presetVisibility,
              screenshotPresets,
            ] = await Promise.all([
              readCatalog(rootDir, {
                loadPresetModule: (modulePath) =>
                  server.ssrLoadModule(modulePath),
                resolvePresetModule: async (specifier, importer) =>
                  (await server.pluginContainer.resolveId(specifier, importer))
                    ?.id ?? null,
              }),
              listThumbnails(rootDir),
              listBylines(rootDir),
              listPresetVisibility(rootDir),
              listScreenshotPresets(rootDir),
            ]);
            return {
              ...catalog,
              bylines,
              presetVisibility,
              screenshotPresets,
              thumbnails,
            };
          });
          return;
        }

        if (pathname === THUMBNAIL_PATH) {
          const sourcePath = new URL(
            req.url,
            'http://localhost'
          ).searchParams.get('sourcePath');

          if (req.method === 'GET') {
            try {
              const image = await readThumbnail(rootDir, sourcePath);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'image/webp');
              res.setHeader('Cache-Control', 'no-cache');
              res.end(image);
            } catch (error) {
              await handleRequest(res, () => {
                throw error;
              });
            }
            return;
          }

          if (req.method === 'POST') {
            await handleRequest(res, async () =>
              writeThumbnail({
                body: await readBinaryBody(req),
                rootDir,
                sourcePath,
              })
            );
            return;
          }
        }

        if (pathname?.startsWith(SCREENSHOTS_PATH)) {
          const params = new URL(req.url, 'http://localhost').searchParams;
          const sourcePath = params.get('sourcePath');
          const route = pathname.slice(SCREENSHOTS_PATH.length);

          if (req.method === 'GET' && route === '') {
            await handleRequest(res, () =>
              listScreenshots(rootDir, sourcePath)
            );
            return;
          }

          if (req.method === 'GET' && route === '/file') {
            try {
              const image = await readScreenshotFile(
                rootDir,
                sourcePath,
                params.get('file')
              );
              res.statusCode = 200;
              res.setHeader(
                'Content-Type',
                getScreenshotContentType(params.get('file'))
              );
              res.setHeader('Cache-Control', 'no-cache');
              res.end(image);
            } catch (error) {
              await handleRequest(res, () => {
                throw error;
              });
            }
            return;
          }

          if (req.method === 'POST' && route === '/video') {
            await handleRequest(res, () =>
              addScreenshotVideo({
                preset: params.get('preset') ?? '',
                req,
                rootDir,
                sourcePath,
              })
            );
            return;
          }

          if (req.method === 'POST' && route === '') {
            await handleRequest(res, async () =>
              addScreenshot({
                body: await readBinaryBody(req),
                preset: params.get('preset') ?? '',
                rootDir,
                sourcePath,
              })
            );
            return;
          }

          if (req.method === 'POST' && route === '/manifest') {
            await handleRequest(res, async () => {
              const payload = await readJsonBody(req);
              return writeScreenshots({
                rootDir,
                mainCaption: payload.mainCaption,
                mainPreset: payload.mainPreset,
                screenshots: payload.screenshots,
                sourcePath,
              });
            });
            return;
          }
        }

        if (req.method === 'POST' && pathname === VISIBILITY_PATH) {
          await handleRequest(res, async () => {
            const payload = await readJsonBody(req);
            return writePresetVisibility({
              presetName: payload.presetName,
              rootDir,
              sourcePath: payload.sourcePath,
              visibility: payload.visibility ?? null,
            });
          });
          return;
        }

        if (req.method === 'POST' && pathname === SCENE_DATE_PATH) {
          await handleRequest(res, async () => {
            const payload = await readJsonBody(req);
            return writeSceneAddedAt({
              addedAt: payload.addedAt,
              rootDir,
              sourcePath: payload.sourcePath,
            });
          });
          return;
        }

        if (pathname === BYLINE_PATH) {
          const sourcePath = new URL(
            req.url,
            'http://localhost'
          ).searchParams.get('sourcePath');

          if (req.method === 'GET') {
            await handleRequest(res, () => readByline(rootDir, sourcePath));
            return;
          }

          if (req.method === 'POST') {
            await handleRequest(res, async () => {
              const payload = await readJsonBody(req);
              return writeByline({
                byline: payload.byline,
                rootDir,
                sourcePath,
              });
            });
            return;
          }
        }

        if (req.method === 'POST' && pathname === CATALOG_PATH) {
          await handleRequest(res, async () => {
            const payload = await readJsonBody(req);
            return writeCatalog({ payload, rootDir });
          });
          return;
        }

        if (req.method === 'GET' && pathname === TODOS_PATH) {
          await handleRequest(res, () => listSceneTodos(rootDir));
          return;
        }

        if (pathname === `${TODOS_PATH}/file`) {
          const sourcePath = new URL(
            req.url,
            'http://localhost'
          ).searchParams.get('sourcePath');

          if (req.method === 'GET') {
            await handleRequest(res, () => readSceneTodo(rootDir, sourcePath));
            return;
          }

          if (req.method === 'POST') {
            await handleRequest(res, async () => {
              const payload = await readJsonBody(req);
              return writeSceneTodo({ ...payload, rootDir, sourcePath });
            });
            return;
          }
        }

        next();
      });
    },
  };
}
