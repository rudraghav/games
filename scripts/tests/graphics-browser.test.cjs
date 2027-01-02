'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const vm = require('node:vm');
const { withGraphicsBrowser } = require('../graphics-browser.cjs');

// Run the actual init script with deterministic DOM and GPU doubles. No
// driver crash, external page, or browser is needed for these checks.
function environment() {
  let closes = 0;
  let pid = 100;
  const gl = class {
    constructor(canvas) {
      this.canvas = canvas;
    }
    isContextLost() {
      return !!this.lost;
    }
    getExtension() {
      return {
        loseContext: () => {
          this.lost = true;
        },
      };
    }
  };
  const canvas = class extends EventTarget {
    getContext() {
      return new gl(this);
    }
  };
  const adapter = class {
    requestDevice() {
      let lose;
      const lost = new Promise((resolve) => {
        lose = resolve;
      });
      return { lost, lose };
    }
  };
  const browser = Object.assign(new EventEmitter(), {
    async close() {
      closes++;
      browser.emit('disconnected');
    },
    async newBrowserCDPSession() {
      return {
        async send(method) {
          return method === 'Browser.getBrowserCommandLine'
            ? {
                arguments: [
                  '--remote-debugging-pipe',
                  '--user-data-dir=/tmp/playwright_chromiumdev_profile-test',
                ],
              }
            : { processInfo: [{ type: 'GPU', id: pid }] };
        },
      };
    },
    async newContext() {
      const ctx = new EventEmitter();
      ctx.addInitScript = async (fn) => {
        vm.runInNewContext('(' + fn.toString() + ')()', {
          HTMLCanvasElement: canvas,
          WebGL2RenderingContext: gl,
          GPUAdapter: adapter,
          addEventListener: () => {},
          console: { error: (text) => ctx.emit('console', { text: () => text }) },
        });
      };
      return ctx;
    },
  });
  return {
    canvas,
    adapter,
    restart: () => {
      pid++;
    },
    closes: () => closes,
    chromium: {
      async launch(options) {
        assert.deepEqual(options.args, ['--enable-automation']);
        assert.equal(options.userDataDir, undefined);
        assert.equal(options.ignoreDefaultArgs, false);
        return browser;
      },
    },
  };
}

const hold = () => new Promise(() => {});
test('one explicit WebGL release does not suppress the next unexpected loss', async () => {
  const env = environment();
  await assert.rejects(
    withGraphicsBrowser(
      async (browser, check) => {
        await browser.newContext();
        const canvas = new env.canvas();
        const gl = canvas.getContext('webgl2');
        gl.getExtension('WEBGL_lose_context').loseContext();
        canvas.dispatchEvent(new Event('webglcontextlost'));
        check();
        canvas.dispatchEvent(new Event('webglcontextlost'));
        browser.emit('disconnected');
        await hold();
      },
      { chromium: env.chromium, timeout: 2000 },
    ),
    /STOP: WebGL context lost/,
  );
  assert.equal(env.closes(), 1);
});

test('WebGPU destroy is normal, device loss aborts', async () => {
  const env = environment();
  await assert.rejects(
    withGraphicsBrowser(
      async (browser, check) => {
        await browser.newContext();
        const adapter = new env.adapter();
        (await adapter.requestDevice()).lose({ reason: 'destroyed' });
        await Promise.resolve();
        check();
        (await adapter.requestDevice()).lose({ reason: 'unknown' });
        await hold();
      },
      { chromium: env.chromium, timeout: 2000 },
    ),
    /STOP: WebGPU device lost/,
  );
  assert.equal(env.closes(), 1);
});

test('Chrome GPU process replacement alone stops a batch', async () => {
  const env = environment();
  await assert.rejects(
    withGraphicsBrowser(
      async () => {
        env.restart();
        await hold();
      },
      { chromium: env.chromium, timeout: 3000 },
    ),
    /STOP: Chrome GPU process lost/,
  );
  assert.equal(env.closes(), 1);
});

test('closing on completion and timeout is scoped to the launched browser', async () => {
  const env = environment();
  assert.equal(await withGraphicsBrowser(async () => 7, { chromium: env.chromium }), 7);
  assert.equal(env.closes(), 1);
  const late = environment();
  await assert.rejects(
    withGraphicsBrowser(hold, { chromium: late.chromium, timeout: 10 }),
    /timed out/,
  );
  assert.equal(late.closes(), 1);
});

test('short runs cannot hide a GPU restart between samples', async () => {
  const env = environment();
  await assert.rejects(
    withGraphicsBrowser(async () => env.restart(), { chromium: env.chromium }),
    /STOP: Chrome GPU process lost/,
  );
  assert.equal(env.closes(), 1);
});
