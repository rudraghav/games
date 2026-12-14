import { afterEach, describe, expect, it, vi } from 'vitest';

const integrity = 'sha384-' + 'A'.repeat(64);
const sdk = { Room: class {}, setLogLevel: vi.fn() };

async function fixture(hash = integrity) {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubEnv('NEXT_PUBLIC_PARTY_VOICE_INTEGRITY', hash);
  const script = {
    integrity: '',
    remove: vi.fn(),
    onload: null as (() => void) | null,
    onerror: null as (() => void) | null,
  };
  const appendChild = vi.fn();
  const browser = { LivekitClient: undefined as unknown, setTimeout, clearTimeout };
  vi.stubGlobal('window', browser);
  vi.stubGlobal('document', { createElement: () => script, head: { appendChild } });
  return { browser, script, appendChild, ...(await import('./livekit-loader')) };
}

describe('optional LiveKit SDK', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each(['', 'sha384-invalid', integrity + ' ' + integrity])(
    'does not load without a single pinned script hash (%s)',
    async (hash) => {
      const { loadLiveKit, voiceSdkConfigured, appendChild } = await fixture(hash);
      expect(voiceSdkConfigured).toBe(false);
      await expect(loadLiveKit()).rejects.toThrow();
      expect(appendChild).not.toHaveBeenCalled();
    },
  );

  it('fetches only after join, once, from the app with integrity and no referrer', async () => {
    const { loadLiveKit, voiceSdkConfigured, appendChild, browser, script } = await fixture();
    expect(voiceSdkConfigured).toBe(true);
    expect(appendChild).not.toHaveBeenCalled();
    const first = loadLiveKit();
    expect(loadLiveKit()).toBe(first);
    expect(appendChild).toHaveBeenCalledWith(
      expect.objectContaining({
        src: '/vendor/livekit-client-2.26.3/livekit-client.umd.js',
        crossOrigin: 'anonymous',
        referrerPolicy: 'no-referrer',
        integrity,
      }),
    );
    browser.LivekitClient = sdk;
    script.onload?.();
    await expect(first).resolves.toBe(sdk);
    await expect(loadLiveKit()).resolves.toBe(sdk);
    expect(appendChild).toHaveBeenCalledOnce();
    expect(script.remove).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects a failed fetch, stale global, incomplete SDK or timeout and allows retry', async () => {
    const { loadLiveKit, browser, script, appendChild } = await fixture();
    browser.LivekitClient = sdk;
    const network = loadLiveKit();
    script.onerror?.();
    await expect(network).rejects.toThrow();
    const stale = loadLiveKit();
    script.onload?.();
    await expect(stale).rejects.toThrow();
    const invalid = loadLiveKit();
    browser.LivekitClient = { Room: class {} };
    script.onload?.();
    await expect(invalid).rejects.toThrow();
    const hung = loadLiveKit();
    vi.advanceTimersByTime(12000);
    await expect(hung).rejects.toThrow();
    const fresh = loadLiveKit();
    browser.LivekitClient = sdk;
    script.onload?.();
    await expect(fresh).resolves.toBe(sdk);
    expect(appendChild).toHaveBeenCalledTimes(5);
    expect(script.remove).toHaveBeenCalledTimes(5);
    expect(vi.getTimerCount()).toBe(0);
  });
});
