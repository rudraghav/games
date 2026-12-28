// The selected edition can survive a change in renderer. Only the playfield
// knows which surface is actually drawing this run.
export const unavailable = 'Light graphics · 3D unavailable';
export type Graphics = 'Arcade 2D' | '3D · WebGL 2' | 'Light graphics' | typeof unavailable;

export function graphicsLabel(arcade: boolean, simple: boolean, light: boolean): Graphics {
  if (arcade) return 'Arcade 2D';
  if (!simple) return '3D · WebGL 2';
  return light ? 'Light graphics' : unavailable;
}

// A lost context can arrive after Map select or during a renderer switch.
// Never forward that event to the next run or try to restore a discarded canvas.
export function watchSurface(canvas: HTMLCanvasElement, lost: () => void) {
  const handle = () => lost();
  canvas.addEventListener('webglcontextlost', handle, { once: true });
  return () => canvas.removeEventListener('webglcontextlost', handle);
}
