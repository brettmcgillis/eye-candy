/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-restricted-syntax */
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

// A disposable headless Chrome that films a page of the running dev server
// frame by frame. The page's clocks and animation frames stay real while it
// loads, then `freeze` hands them to the film: every `step` is one animation
// frame at a chosen time, so a slow frame never drops or stretches.

const CHROME =
  process.env.FILM_CHROME ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const delay = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/* eslint-disable no-underscore-dangle */
function installFilmClock() {
  const realNow = performance.now.bind(performance);
  const realRaf = window.requestAnimationFrame.bind(window);
  const realCancel = window.cancelAnimationFrame.bind(window);
  const RealDate = Date;
  const queue = new Map();
  let frozen = null;
  let lastId = 1e9;
  let epoch = 0;

  performance.now = () => frozen ?? realNow();
  window.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [window.Date.now()]));
    }

    static now() {
      return frozen === null ? RealDate.now() : epoch + frozen;
    }
  };
  window.requestAnimationFrame = (callback) => {
    if (frozen === null) {
      return realRaf((time) => {
        if (frozen === null) callback(time);
        else window.requestAnimationFrame(callback);
      });
    }
    lastId += 1;
    queue.set(lastId, callback);
    return lastId;
  };
  window.cancelAnimationFrame = (id) => {
    if (!queue.delete(id)) realCancel(id);
  };
  window.__film = {
    freeze() {
      frozen = realNow();
      epoch = RealDate.now() - frozen;
    },
    async step(ms) {
      frozen += ms;
      const due = [...queue.values()];
      queue.clear();
      due.forEach((callback) => callback(frozen));
      await new Promise((resolve) => {
        realRaf(() => realRaf(resolve));
      });
    },
  };
}
/* eslint-enable no-underscore-dangle */

// The dev server reloads every open page when a file is saved, which would
// start the film over halfway through, so the filmed page never hears it.
function muteHotReload() {
  const silence = { close() {}, readyState: 0, send() {} };
  window.WebSocket = new Proxy(window.WebSocket, {
    construct: (Socket, [url, protocol]) =>
      protocol === 'vite-hmr'
        ? Object.assign(new EventTarget(), silence)
        : new Socket(url, protocol),
  });
}

export default async function openPage({
  height,
  scale = 1,
  software = false,
  url,
  width,
}) {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'page-film-'));
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--ignore-certificate-errors',
      '--enable-unsafe-webgpu',
      // Software drawing is slow but never reaches the graphics driver.
      ...(software
        ? [
            '--disable-gpu',
            '--use-angle=swiftshader',
            '--use-webgpu-adapter=swiftshader',
            '--enable-unsafe-swiftshader',
          ]
        : ['--use-angle=metal']),
      '--hide-scrollbars',
      '--mute-audio',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );
  const pending = new Map();
  const log = [];
  let sequence = 0;
  let socket;

  async function close() {
    socket?.close();
    const exited = new Promise((resolve) => {
      chrome.once('exit', resolve);
      setTimeout(resolve, 3000);
    });
    chrome.kill();
    await exited;
    await rm(profile, { force: true, maxRetries: 5, recursive: true });
  }

  const send = (method, params = {}) => {
    sequence += 1;
    const id = sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`timed out: ${method}`));
      }, 120000);
      pending.set(id, { method, reject, resolve, timer });
      socket.send(JSON.stringify({ id, method, params }));
    });
  };

  const evaluate = async (expression) => {
    const { exceptionDetails, result } = await send('Runtime.evaluate', {
      awaitPromise: true,
      expression,
      returnByValue: true,
    });
    if (exceptionDetails)
      throw new Error(
        exceptionDetails.exception?.description ?? exceptionDetails.text
      );
    return result.value;
  };

  try {
    let port;
    for (let i = 0; i < 200 && !port; i += 1) {
      const info = await readFile(
        path.join(profile, 'DevToolsActivePort'),
        'utf8'
      ).catch(() => '');
      port = Number(info.split('\n')[0]);
      if (!port) await delay(50);
    }
    if (!port) throw new Error('headless Chrome did not start');
    const tabs = await (
      await fetch(`http://127.0.0.1:${port}/json/list`)
    ).json();
    socket = new WebSocket(
      tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl,
      { maxPayload: 256 * 1024 * 1024 }
    );
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = reject;
    });
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === 'Runtime.consoleAPICalled')
        log.push({
          text: message.params.args
            .map((arg) => arg.value ?? arg.description ?? '')
            .join(' '),
          type: message.params.type,
        });
      if (message.method === 'Runtime.exceptionThrown')
        log.push({
          text:
            message.params.exceptionDetails.exception?.description ??
            message.params.exceptionDetails.text,
          type: 'exception',
        });
      const task = pending.get(message.id);
      if (!task) return;
      pending.delete(message.id);
      clearTimeout(task.timer);
      if (message.error)
        task.reject(new Error(`${task.method}: ${message.error.message}`));
      else task.resolve(message.result);
    };
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      deviceScaleFactor: scale,
      height,
      mobile: false,
      width,
    });
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(${installFilmClock})();(${muteHotReload})()`,
    });
    await send('Page.navigate', { url });
  } catch (error) {
    await close();
    throw error;
  }

  return {
    close,
    evaluate,
    freeze: () => evaluate('window.__film.freeze()'),
    log,
    async screenshot({ format = 'png', quality } = {}) {
      const { data } = await send('Page.captureScreenshot', {
        format,
        ...(quality && { quality }),
        optimizeForSpeed: format === 'png',
      });
      return Buffer.from(data, 'base64');
    },
    send,
    step: (ms) => evaluate(`window.__film.step(${ms})`),
    async waitFor(expression, { label = expression, timeout = 90000 } = {}) {
      const until = Date.now() + timeout;
      while (Date.now() < until) {
        if (await evaluate(expression)) return;
        await delay(100);
      }
      throw new Error(`timed out waiting for ${label}`);
    },
  };
}
