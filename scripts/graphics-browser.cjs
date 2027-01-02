'use strict';

// Also installed as ~/.codex/tools/graphics-browser.cjs for ad hoc graphics QA.
// Always launch. Attaching to another Chrome, even in an incognito context,
// would share its GPU process and its graphics fallback state.
const { createRequire } = require('node:module');
const { resolve } = require('node:path');

function installGraphicsGuard() {
  if (globalThis.__graphicsGuardInstalled) return;
  const report = console.error.bind(console);
  const armed = new WeakSet();
  const intentional = new WeakSet();
  const watched = new WeakSet();

  function lost(event) {
    if (intentional.delete(event.target)) return;
    report('[graphics-guard] WebGL context lost');
  }
  // Loss events do not bubble. Capture in the window and listen directly
  // on detached canvases, offscreen surfaces and closed shadow trees too.
  globalThis.addEventListener(
    'webglcontextlost',
    (event) => {
      if (!watched.has(event.target)) lost(event);
    },
    true,
  );
  function watch(canvas) {
    if (watched.has(canvas)) return;
    watched.add(canvas);
    canvas.addEventListener('webglcontextlost', lost, true);
    canvas.addEventListener(
      'contextlost',
      () => report('[graphics-guard] Canvas context lost'),
      true,
    );
  }
  for (const Canvas of [globalThis.HTMLCanvasElement, globalThis.OffscreenCanvas]) {
    if (!Canvas) continue;
    const original = Canvas.prototype.getContext;
    Canvas.prototype.getContext = function (...args) {
      watch(this);
      return original.apply(this, args);
    };
  }
  for (const GL of [globalThis.WebGLRenderingContext, globalThis.WebGL2RenderingContext]) {
    if (!GL) continue;
    const original = GL.prototype.getExtension;
    GL.prototype.getExtension = function (...args) {
      const extension = original.apply(this, args);
      if (extension?.loseContext && !armed.has(extension)) {
        armed.add(extension);
        const gl = this;
        const lose = extension.loseContext;
        extension.loseContext = function (...values) {
          // Deliberate disposal or a recovery test. Suppress exactly the
          // corresponding native event, never a previous or unrelated loss.
          if (gl.isContextLost()) return lose.apply(this, values);
          const result = lose.apply(this, values);
          if (gl.isContextLost()) intentional.add(gl.canvas);
          return result;
        };
      }
      return extension;
    };
  }
  if (globalThis.GPUAdapter) {
    const request = GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice = async function (...args) {
      const device = await request.apply(this, args);
      device.lost.then((info) => {
        if (info.reason !== 'destroyed') report('[graphics-guard] WebGPU device lost');
      });
      return device;
    };
  }
  Object.defineProperty(globalThis, '__graphicsGuardInstalled', { value: true });
}

function localChromium() {
  // The repository has a pinned Playwright. The Mac copy can also be used
  // from a different project without installing a second browser runtime.
  const from = createRequire(resolve(process.cwd(), 'package.json'));
  const entry = from.resolve('@playwright/test', {
    paths: [__dirname, process.cwd(), resolve(require('node:os').homedir(), 'games')],
  });
  return from(entry).chromium;
}

async function withGraphicsBrowser(
  run,
  { chromium = localChromium(), headless = true, timeout = 120000 } = {},
) {
  if (
    process.env.SELENIUM_REMOTE_URL ||
    process.env.PW_TEST_CONNECT_WS_ENDPOINT ||
    process.env.PW_TEST_REUSE_CONTEXT
  )
    throw new Error(
      'Graphics tests require a fresh Chrome process. Remote and reused sessions are blocked.',
    );
  // Playwright allocates a new temporary --user-data-dir, uses a private
  // debugging pipe and owns shutdown/cleanup, including on SIGINT and SIGTERM.
  // Do not inherit per-spec GPU override arguments from the test runner.
  const browser = await chromium.launch({
    channel: process.platform === 'darwin' ? 'chrome' : 'chromium',
    headless,
    args: ['--enable-automation'],
    ignoreDefaultArgs: false,
    executablePath: undefined,
    timeout: 20000,
    handleSIGINT: true,
    handleSIGTERM: true,
  });
  let failure, timer, monitor, closing;
  let rejectLoss;
  const aborted = new Promise((_, reject) => {
    rejectLoss = reject;
  });
  const close = () => (closing ??= Promise.resolve().then(() => browser.close()));
  function stop(reason) {
    if (failure || closing) return;
    failure = new Error('[graphics-guard] STOP: ' + reason);
    console.error(failure.message);
    rejectLoss(failure);
    void close().catch(() => {});
  }
  const assertHealthy = () => {
    if (failure) throw failure;
  };

  async function start() {
    const session = await browser.newBrowserCDPSession();
    const { arguments: args } = await session.send('Browser.getBrowserCommandLine');
    const profiles = args.filter((a) => a.startsWith('--user-data-dir='));
    if (
      profiles.length !== 1 ||
      !/[/\\]playwright_chromiumdev_profile-[^/\\]+$/.test(profiles[0]) ||
      !args.includes('--remote-debugging-pipe') ||
      args.includes('--ignore-gpu-blocklist')
    )
      throw new Error('Chrome isolation check failed. Refusing to open test pages.');
    // A GPU helper can restart without delivering a DOM event (e.g. while
    // drawing in a worker). Observe only the processes in this owned browser.
    let gpu;
    async function sample(final = false) {
      const { processInfo } = await session.send('SystemInfo.getProcessInfo');
      const current = processInfo.find((p) => p.type === 'GPU')?.id;
      if (gpu && current !== gpu) return stop('Chrome GPU process lost');
      gpu = current;
      if (!closing && !final)
        monitor = setTimeout(() => sample().catch(() => stop('GPU monitor disconnected')), 750);
    }
    await sample();
    browser.on('disconnected', () => stop('Chrome disconnected'));
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (options) => {
      assertHealthy();
      const context = await newContext(options);
      context.on('console', (message) => {
        const text = message.text();
        if (/^\[graphics-guard\] (WebGL context|WebGPU device|Canvas context) lost$/.test(text))
          stop(text.slice('[graphics-guard] '.length));
      });
      context.on('page', (page) => {
        page.on('crash', () => stop('Chrome page crashed'));
        page.on('worker', (worker) => {
          // Dedicated workers have their own OffscreenCanvas and WebGPU APIs.
          worker.evaluate(installGraphicsGuard).catch(() => {
            if (page.workers().includes(worker)) stop('Could not monitor graphics worker');
          });
        });
      });
      // Playwright's browser.newPage also uses this method. Install before
      // returning so the caller cannot navigate ahead of the guard.
      await context.addInitScript(installGraphicsGuard);
      assertHealthy();
      return context;
    };
    assertHealthy();
    const result = await run(browser, assertHealthy);
    assertHealthy();
    await sample(true);
    return result;
  }

  try {
    timer = setTimeout(() => stop('Graphics run timed out'), timeout);
    const value = await Promise.race([start(), aborted]);
    assertHealthy();
    return value;
  } finally {
    clearTimeout(timer);
    clearTimeout(monitor);
    await close();
  }
}

module.exports = { withGraphicsBrowser };

if (require.main === module) {
  // Standalone driver for the two generated Last Local verification pages.
  const target = new URL(process.argv[2]);
  if (
    target.protocol !== 'file:' &&
    !(target.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname))
  )
    throw new Error('Supply a loopback or file URL for a local scene check.');
  withGraphicsBrowser(async (browser) => {
    const page = await browser.newPage();
    await page.goto(target.href, { timeout: 15000 });
    await page.waitForFunction(
      () => ['Finished', 'Scene verified', 'Render failed'].includes(document.title),
      null,
      { timeout: 60000 },
    );
    if ((await page.title()) === 'Render failed') throw new Error('Scene verification failed');
    console.log(await page.locator('output').innerText());
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
