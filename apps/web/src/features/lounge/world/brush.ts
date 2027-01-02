/** What the painted floors and horizons share, drawn on a plain canvas. */
export type Brush = CanvasRenderingContext2D;

/** Light fading to nothing at `r`. `middle` is how much of it stays at full strength. */
export function halo(c: Brush, x: number, y: number, r: number, ink: string, middle = 0) {
  const light = c.createRadialGradient(x, y, r * middle, x, y, r);
  light.addColorStop(0, ink);
  light.addColorStop(1, ink.slice(0, 7) + '00');
  c.fillStyle = light;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** A filled circle, or an ellipse when `ratio` is not 1. */
export function disc(c: Brush, x: number, y: number, r: number, ink: string, ratio = 1, turn = 0) {
  c.fillStyle = ink;
  c.beginPath();
  c.ellipse(x, y, r, r * ratio, turn, 0, 2 * Math.PI);
  c.fill();
}
