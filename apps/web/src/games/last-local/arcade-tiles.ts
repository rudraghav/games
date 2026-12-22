/** Single texel brush. Quantize every mark before it reaches the cache so
 * screen scaling never anti-aliases the little silhouettes and edges. */
export const ink = '#100f20',
  dark = '#242139',
  red = '#a03946',
  coral = '#ec755d',
  rose = '#dd5180',
  gold = '#d99a49',
  ivory = '#ffd992',
  bronze = '#895434',
  blue = '#255375',
  cyan = '#5cd5ce',
  jade = '#287462',
  leaf = '#77a156',
  stone = '#77798e',
  pale = '#cebda2',
  steel = '#465370',
  white = '#ffecca';
export const signs = [-1, 1];
const round = Math.round;

export class Pixels {
  canvas = document.createElement('canvas');
  c: CanvasRenderingContext2D;
  constructor(
    public w: number,
    public h: number,
    public density = 1,
  ) {
    this.canvas.width = w * density;
    this.canvas.height = h * density;
    this.c = this.canvas.getContext('2d')!;
    this.c.imageSmoothingEnabled = density > 1;
    if (density > 1) this.c.scale(density, density);
  }
  box(x: number, y: number, w: number, h: number, color: string) {
    this.c.fillStyle = color;
    this.c.fillRect(round(x), round(y), round(w), round(h));
  }
  dot(x: number, y: number, color: string) {
    this.box(x, y, 1, 1, color);
  }
  line(x: number, y: number, u: number, v: number, color: string, width = 1) {
    if (this.density > 1) {
      const r = width / 2;
      this.c.beginPath();
      this.c.moveTo(x + r, y + r);
      this.c.lineTo(u + r, v + r);
      this.c.lineCap = 'round';
      this.c.lineWidth = width;
      this.c.strokeStyle = color;
      this.c.stroke();
      return;
    }
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))));
    for (let i = 0; i <= n; i++)
      this.box(x + ((u - x) * i) / n, y + ((v - y) * i) / n, width, width, color);
  }
  oval(x: number, y: number, r: number, h: number, color: string) {
    if (this.density > 1) {
      this.c.beginPath();
      this.c.ellipse(x + 0.5, y + 0.5, Math.abs(r) + 0.5, Math.abs(h) + 0.5, 0, 0, Math.PI * 2);
      this.c.fillStyle = color;
      this.c.fill();
      return;
    }
    h = round(h);
    for (let j = -h; j <= h; j++) {
      const a = round(r * Math.sqrt(1 - (j / (h + 0.175)) ** 2));
      this.box(x - a, y + j, a * 2 + 1, 1, color);
    }
  }
  ring(x: number, y: number, w: number, h: number, color: string, weight = 1) {
    if (this.density > 1) {
      this.c.beginPath();
      this.c.ellipse(x + 0.5, y + 0.5, w, h, 0, 0, Math.PI * 2);
      this.c.lineWidth = weight;
      this.c.strokeStyle = color;
      this.c.stroke();
      return;
    }
    const n = Math.ceil(Math.max(w, h) * 7);
    for (let j = 0; j < n; j++)
      this.box(
        x + Math.sin((j * 6.283) / n) * w,
        y + Math.cos((j * 6.283) / n) * h,
        weight,
        weight,
        color,
      );
  }
  // Outlined panels with a single-pixel chamfer, top bevel and deep front lip.
  plate(x: number, y: number, w: number, h: number, fill: string, edge: string, lip = 3) {
    this.box(x + 1, y, w - 2, h, ink);
    this.box(x, y + 1, w, h - 2, ink);
    this.box(x + 1, y + 1, w - 2, h - 2, dark);
    this.box(x + 1, y + 1, w - 2, h - lip - 1, fill);
    this.box(x + 2, y + 1, w - 4, 1, edge);
    this.box(x + 1, y + 2, 1, h - lip - 2, edge);
    this.box(x + w - 2, y + 2, 1, h - 3, '#08081650');
    if (lip > 2) this.box(x + 2, y + h - lip, w - 4, 1, '#ffffff29');
  }
  // Indexed artwork. A space preserves the underlying pixel.
  sprite(x: number, y: number, rows: string[], palette: string[], scale = 1) {
    const left = x - Math.floor((rows[0].length * scale) / 2);
    rows.forEach((line, j) => {
      for (let i = 0; i < line.length; i++)
        if (line[i] !== ' ')
          this.box(left + i * scale, y + j * scale, scale, scale, palette[Number(line[i])]);
    });
  }
  glow(x: number, y: number, r: number, color: string, opacity = 0.4) {
    const g = this.c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    this.c.save();
    this.c.globalAlpha = opacity;
    this.c.fillStyle = g;
    this.c.fillRect(x - r, y - r, r * 2, r * 2);
    this.c.restore();
  }
  dispose() {
    this.canvas.width = this.canvas.height = 0;
  }
}
export function lotus(p: Pixels, x: number, y: number, c: string) {
  p.oval(x, y, 4, 3, ink);
  p.oval(x, y + 1, 4, 2, red);
  p.box(x - 1, y - 3, 3, 6, c);
  p.box(x - 3, y - 1, 7, 3, c);
  p.box(x - 1, y - 1, 2, 2, ivory);
}
export function palm(p: Pixels, x: number, y: number, r: number) {
  p.line(x + 2, y + r, x, y, ink, 4);
  p.line(x + 3, y + r, x + 1, y, bronze, 2);
  for (let j = 1; j < r; j += 4) p.line(x + 2, y + j, x + 5, y + j - 1, gold);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698;
    for (let j = 0; j < r; j++) {
      const t = j / r,
        u = x + Math.cos(a) * j,
        v = y + Math.sin(a) * j * 0.68 + 7 * t * t - 3;
      const w = 1 + round((Math.sin(t * 3.14) * r) / 5);
      p.box(u - w / 2, v - w / 2 + 1, w, w + 2, ink);
      p.box(u - w / 2, v - w / 2, w, w, i % 2 ? jade : '#426e45');
      if (j % 4 !== 0) p.box(u, v - w / 2, 1, 2, i % 2 ? '#6dac78' : leaf);
    }
  }
  p.box(x - 1, y - 2, 3, 3, gold);
  p.box(x + 2, y, 2, 3, bronze);
}
