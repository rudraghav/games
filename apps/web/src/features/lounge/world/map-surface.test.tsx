import { afterEach, expect, it, vi } from 'vitest';
import { canOfferMap, mapContext, ownMapSurface } from './map-surface';

afterEach(() => vi.unstubAllGlobals());

it('offers both maps without allocating a probe in a list, including repeated renders', () => {
  const createElement = vi.fn();
  vi.stubGlobal('document', { createElement });
  vi.stubGlobal('window', {
    location: { search: '?view=list' },
    WebGL2RenderingContext: class {},
  });
  for (let i = 0; i < 3; i++) {
    expect(canOfferMap()).toBe(true);
    expect(canOfferMap(new URLSearchParams('?view=list'))).toBe(true);
    expect(canOfferMap(new URLSearchParams('?webgl=0'))).toBe(false);
  }
  window.location.search = '?webgl=0';
  expect(canOfferMap()).toBe(false);
  expect(createElement).not.toHaveBeenCalled();
});

it('keeps a WebGL1-only browser and server rendering on the list', () => {
  vi.stubGlobal('window', undefined);
  expect(canOfferMap()).toBe(false);
  vi.stubGlobal('window', { WebGLRenderingContext: class {} });
  expect(canOfferMap()).toBe(false);
});

const live = { isContextLost: () => false };

it.each(['null', 'exception'])('retries rejected MSAA on the same surface after %s', (failure) => {
  const getContext = vi
    .fn()
    .mockImplementationOnce(() => {
      if (failure === 'exception') throw new Error('Samples unavailable');
      return null;
    })
    .mockReturnValueOnce(live);
  const canvas = { getContext } as unknown as HTMLCanvasElement;
  expect(mapContext(canvas, 1, 'high-performance')).toBe(live);
  expect(getContext.mock.calls).toEqual([
    ['webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }],
    ['webgl2', { alpha: false, antialias: false, powerPreference: 'default' }],
  ]);
  expect(getContext.mock.contexts).toEqual([canvas, canvas]);
});

it('uses one successful request and skips MSAA on dense displays', () => {
  const getContext = vi.fn().mockReturnValue(live);
  const canvas = { getContext } as unknown as HTMLCanvasElement;
  for (const dpr of [1.5, 2, 3]) expect(mapContext(canvas, dpr, 'default')).toBe(live);
  expect(getContext.mock.calls.map(([, opts]) => opts.antialias)).toEqual([true, false, false]);
});

it('accepts neither a lost surface nor a WebGL1 fallback', () => {
  const getContext = vi
    .fn()
    .mockReturnValueOnce({ isContextLost: () => true })
    .mockReturnValue(null);
  const canvas = { getContext } as unknown as HTMLCanvasElement;
  expect(() => mapContext(canvas, 1, 'default')).toThrow(/WebGL2/);
  expect(() => mapContext(canvas, 2, 'default')).toThrow(/WebGL2/);
  expect(getContext.mock.calls.map(([type]) => type)).toEqual(['webgl2', 'webgl2']);
});

function scene(lost: boolean) {
  const order: string[] = [];
  const canvas = Object.assign(new EventTarget(), {
    remove: () => order.push('detach'),
  }) as unknown as HTMLCanvasElement;
  const renderer = {
    domElement: canvas,
    getContext: () => ({ isContextLost: () => lost }) as WebGL2RenderingContext,
    dispose: () => order.push('dispose'),
    forceContextLoss: () => {
      order.push('release');
      canvas.dispatchEvent(new Event('webglcontextlost'));
    },
  };
  const fallback = vi.fn();
  const close = ownMapSurface(renderer, fallback);
  return { canvas, fallback, close, order };
}

it('releases a departing map without sending itself or a different map to list view', () => {
  const old = scene(false);
  const next = scene(false);
  old.close();
  expect(old.order).toEqual(['detach', 'dispose', 'release']);
  expect(old.fallback).not.toHaveBeenCalled();
  expect(next.fallback).not.toHaveBeenCalled();
  expect(next.order).toEqual([]);
  next.close();
});

it('isolates loss on a second canvas and sends only a genuinely lost map to the list', () => {
  const map = scene(true);
  const cabinet = new EventTarget();
  cabinet.dispatchEvent(new Event('webglcontextlost'));
  expect(map.fallback).not.toHaveBeenCalled();
  map.canvas.dispatchEvent(new Event('webglcontextlost'));
  map.canvas.dispatchEvent(new Event('webglcontextlost'));
  expect(map.fallback).toHaveBeenCalledOnce();
  map.close();
  expect(map.order).toEqual(['detach', 'dispose']);
});
