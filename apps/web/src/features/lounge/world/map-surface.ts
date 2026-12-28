import type { WebGLRenderer } from 'three';

// This is only a capability hint. Reading it from React (including on a
// list-only visit) must never reserve one of the browser's WebGL contexts.
export function canOfferMap(params?: URLSearchParams) {
  return (
    typeof window !== 'undefined' &&
    typeof window.WebGL2RenderingContext === 'function' &&
    (params ?? new URLSearchParams(window.location.search)).get('webgl') !== '0'
  );
}

export function mapContext(
  canvas: HTMLCanvasElement,
  ratio: number,
  preference: WebGLPowerPreference,
) {
  function request(antialias: boolean) {
    try {
      return canvas.getContext('webgl2', {
        alpha: false,
        antialias,
        powerPreference: antialias ? preference : 'default',
      });
    } catch {
      return null;
    }
  }
  // Retina displays already have enough samples. Otherwise allow one
  // lower-cost attempt on the *same* canvas if the browser rejects MSAA.
  const msaa = ratio < 2;
  const context = request(msaa) ?? (msaa ? request(false) : null);
  if (!context || context.isContextLost()) throw new Error('WebGL2 surface unavailable');
  return context;
}

// Bind directly to the map. A cabinet game has its own canvas and can lose
// or retire its renderer independently while the map loop is paused.
export function ownMapSurface(
  renderer: Pick<WebGLRenderer, 'domElement' | 'dispose' | 'getContext' | 'forceContextLoss'>,
  unavailable: () => void,
) {
  const canvas = renderer.domElement;
  canvas.addEventListener('webglcontextlost', unavailable, { once: true });
  return () => {
    canvas.removeEventListener('webglcontextlost', unavailable);
    canvas.remove();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
  };
}
