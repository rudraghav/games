// One paint unit is 1/25 of a world unit. The cache rasterises this artwork
// at 2.5x before the view applies rotation and its own pixel density.
export type Canvas = CanvasRenderingContext2D;
type Colour = string | CanvasGradient;
export const seam = '#10161e';
export const steel = '#77838b';
export const trim = '#c2c7bc';
const turns = 2 * Math.PI;
const contours = new Map<string, Path2D>();

// Only authored, constant contours enter this cache. Moving joints are
// translated and rotated on the canvas, never interpolated into path strings.
export function brushes(c: Canvas) {
  function fill(p: Path2D, colour: Colour, edge: string, width: number) {
    c.fillStyle = colour;
    c.fill(p);
    if (width) {
      c.lineWidth = width;
      c.strokeStyle = edge;
      c.stroke(p);
    }
  }
  function shape(d: string, colour: Colour, edge = seam, width = 0.8) {
    let p = contours.get(d);
    if (!p) {
      p = new Path2D(d);
      contours.set(d, p);
    }
    fill(p, colour, edge, width);
  }
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    colour: Colour,
    edge = seam,
    width = 0.75,
  ) {
    const p = new Path2D();
    p.ellipse(x, y, w, h, 0, 0, turns);
    fill(p, colour, edge, width);
  }
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    colour: Colour,
    edge = seam,
    width = 0.7,
  ) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    fill(p, colour, edge, width);
  }
  function line(x: number, y: number, x2: number, y2: number, colour: string, width = 0.65) {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.stroke();
  }
  function shade(y: number, h: number, high: string, mid: string, low: string) {
    if (high === mid && high === low) return high;
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, high);
    g.addColorStop(0.34, mid);
    g.addColorStop(1, low);
    return g;
  }
  function dome(x: number, y: number, r: number, high: string, mid: string, low: string) {
    if (high === mid && high === low) return high;
    const g = c.createRadialGradient(x - r * 0.26, y - r * 0.42, 0, x, y, r);
    g.addColorStop(0, high);
    g.addColorStop(0.54, mid);
    g.addColorStop(1, low);
    return g;
  }
  return { c, shape, oval, box, line, shade, dome };
}
export type Brush = ReturnType<typeof brushes>;
