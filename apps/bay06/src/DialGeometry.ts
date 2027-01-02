import * as T from 'three';
import type { Gauge } from './GaugeStyles';

type Style = Gauge['style'];
const digits = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
const strokes = [
  [-0.24, 0.5, 0.24, 0.5],
  [0.286, 0.45, 0.286, 0.05],
  [0.286, -0.05, 0.286, -0.45],
  [0.24, -0.5, -0.24, -0.5],
  [-0.286, -0.45, -0.286, -0.05],
  [-0.286, 0.05, -0.286, 0.45],
  [-0.24, 0, 0.24, 0],
];

// The bezel's inside radius is 0.889. All printing and indicators are
// confined to its opening. The fixed prefix is written once, then each speed
// change overwrites only the moving markings in the same GPU attributes.
export class DialGeometry {
  readonly geometry = new T.BufferGeometry();
  private readonly points: T.BufferAttribute;
  private readonly colors: T.BufferAttribute;
  private readonly faint: T.Color;
  private readonly unlit: T.Color;
  private readonly dim: T.Color;
  private readonly half: number;
  private start = 0;
  private count = 0;
  private shown = -1;
  readonly pivot: boolean;
  constructor(
    private readonly style: Style,
    private readonly marks: T.Color,
    private readonly needle: T.Color,
    private readonly face: T.Color,
  ) {
    const analog = ['Heritage', 'Rally', 'Dual scale', 'Orbit'].includes(style);
    this.pivot = analog && style !== 'Orbit';
    this.half = T.MathUtils.degToRad(style === 'Rally' ? 90 : style === 'Heritage' ? 112 : 128);
    // Three mixes linear RGB, while the SVG preview blends display colours.
    // Keep inactive LEDs near the face colour even after tone mapping.
    this.faint = face.clone().lerp(marks, 0.058);
    this.unlit = face.clone().lerp(marks, 0.004);
    this.dim = face.clone().lerp(needle, 0.039);
    // Upper bounds cover both scales with all digits drawn, and the moving
    // drum at maximum density. One draw call regardless of selected layout.
    const capacity = analog ? 4092 : 1536;
    this.points = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
      T.DynamicDrawUsage,
    );
    this.colors = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
      T.DynamicDrawUsage,
    );
    this.geometry.setAttribute('position', this.points);
    this.geometry.setAttribute('color', this.colors);
    this.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0.04), 0.89);
    if (analog) this.analogFrame();
    else this.digitalFrame();
    this.start = this.count;
  }

  private vertex(x: number, y: number, z: number, c: T.Color) {
    this.points.setXYZ(this.count, x, y, z);
    this.colors.setXYZ(this.count++, c.r, c.g, c.b);
  }

  // Flat raised ink, angled segments and tapered hands in local XY.
  private stroke(
    c: T.Color,
    x: number,
    y: number,
    u: number,
    v: number,
    width: number,
    z = 0.022,
    end = width,
  ) {
    const d = Math.hypot(u - x, v - y);
    if (!d) return;
    const dx = (y - v) / (2 * d),
      dy = (u - x) / (2 * d);
    this.vertex(x - dx * width, y - dy * width, z, c);
    this.vertex(u - dx * end, v - dy * end, z, c);
    this.vertex(u + dx * end, v + dy * end, z, c);
    this.vertex(x - dx * width, y - dy * width, z, c);
    this.vertex(u + dx * end, v + dy * end, z, c);
    this.vertex(x + dx * width, y + dy * width, z, c);
  }

  private arc(
    c: T.Color,
    r: number,
    width: number,
    start: number,
    end: number,
    z = 0.018,
    dashed = false,
  ) {
    const steps = Math.ceil((end - start) * r * 21);
    let x = Math.sin(start) * r,
      y = Math.cos(start) * r;
    for (let i = 1; i <= steps; i++) {
      const a = start + ((end - start) * i) / steps;
      const u = Math.sin(a) * r,
        v = Math.cos(a) * r;
      if (!dashed || i % 2) this.stroke(c, x, y, u, v, width, z);
      x = u;
      y = v;
    }
  }

  private text(
    value: number,
    x: number,
    y: number,
    h: number,
    c: T.Color,
    pad = false,
    skew = 0,
    z = 0.031,
  ) {
    const str = String(Math.round(value)).padStart(pad ? 3 : 1, '0');
    // Condense the small perimeter labels, leaving space between 3-digit values.
    const width = h < 0.13 ? h * 0.83 : h;
    const pitch = 0.79 * width;
    let pen = x - ((str.length - 1) * pitch) / 2;
    const led = this.style === 'Seven segment';
    for (const digit of str) {
      const mask = digits[Number(digit)];
      for (let i = 0; i < 7; i++) {
        const on = mask & (1 << i);
        if (!on && !led) continue;
        const [a, b, u, v] = strokes[i];
        this.stroke(
          on ? c : this.unlit,
          pen + width * (a + b * skew),
          y + h * b,
          pen + width * (u + v * skew),
          y + h * v,
          h * (led ? (on ? 0.114 : 0.062) : 0.126),
          z,
        );
      }
      pen += pitch;
    }
  }

  private unit(y: number, miles = false) {
    const paths = miles
      ? [
          [-15, -5, -15, 2],
          [-15, 2, -6, 2],
          [-10.5, -5, -10.5, 2],
          [-6, -5, -6, 2],
          [-3, -8, -3, 2],
          [-3, 2, 3, 2],
          [3, 2, 3, -3],
          [3, -3, -3, -3],
          [7, -5, 7, 5],
          [7, 2, 13, 2],
          [13, 2, 13, -5],
        ]
      : [
          [-18, -5, -18, 5],
          [-18, -2, -13, 2],
          [-16, 0, -12, -5],
          [-9, -5, -9, 2],
          [-9, 2, 0, 2],
          [-4.5, 2, -4.5, -5],
          [0, 2, 0, -5],
          [3, -6, 7, 6],
          [10, -5, 10, 5],
          [10, 2, 16, 2],
          [16, 2, 16, -5],
        ];
    for (const [a, b, u, v] of paths)
      this.stroke(
        miles ? this.needle : this.marks,
        a * 0.009,
        y + b * 0.009,
        u * 0.009,
        y + v * 0.009,
        0.013,
      );
  }

  private analogFrame() {
    const vintage = this.style === 'Heritage',
      rally = this.style === 'Rally',
      dual = this.style === 'Dual scale',
      orbit = this.style === 'Orbit';
    const h = this.half;
    this.arc(this.faint, 0.85, vintage ? 0.028 : 0.012, -h, h);
    this.arc(this.faint, 0.805, orbit ? 0.05 : 0.011, -h, h);
    if (!orbit) this.arc(this.needle, 0.805, 0.033, 0.6 * h, h, 0.02);
    for (let i = 0; i <= 60; i++) {
      const a = (i / 30 - 1) * h,
        x = Math.sin(a),
        y = Math.cos(a);
      const major = i % (rally ? 10 : 6) === 0;
      const r = major ? (rally ? 0.622 : 0.68) : i % 2 ? 0.744 : 0.716;
      this.stroke(
        i >= 48 ? this.needle : this.marks,
        r * x,
        r * y,
        0.771 * x,
        0.771 * y,
        major ? (rally ? 0.047 : vintage ? 0.014 : 0.026) : 0.011,
      );
      if (!major) continue;
      const label = rally ? 0.493 : 0.57;
      this.text(i * 5, label * x, label * y, rally ? 0.11 : vintage ? 0.084 : 0.097, this.marks);
      if (dual) this.text((i * 5) / 1.609344, 0.396 * x, 0.396 * y, 0.063, this.needle);
    }
    if (dual) this.unit(0.238, true);
    if (vintage) this.arc(this.faint, 0.452, 0.013, 0, 2 * Math.PI);
    if (orbit) {
      this.arc(this.faint, 0.43, 0.012, 0, 2 * Math.PI, 0.019, true);
      this.unit(-0.213);
    } else {
      this.stroke(vintage ? this.marks : this.faint, -0.239, -0.328, 0.239, -0.328, 0.211);
      this.unit(-0.557);
    }
  }

  private analogReading(speed: number) {
    const a = (speed / 150 - 1) * this.half;
    const x = Math.sin(a),
      y = Math.cos(a);
    if (this.style === 'Orbit') {
      this.arc(this.needle, 0.805, 0.051, -this.half, a, 0.027);
      this.stroke(this.needle, 0.391 * x, 0.391 * y, 0.49 * x, 0.49 * y, 0.107, 0.045, 0.002);
      this.text(speed, 0, 0.035, 0.296, this.marks);
      return;
    }
    const vintage = this.style === 'Heritage';
    this.text(speed, 0, -0.328, 0.157, vintage ? this.face : this.marks, vintage);
    const tip = vintage ? 0.521 : 0.741;
    this.stroke(
      this.face,
      -0.126 * x,
      -0.126 * y,
      tip * x,
      tip * y,
      vintage ? 0.052 : 0.083,
      0.049,
      0.032,
    );
    this.stroke(
      this.needle,
      -0.126 * x,
      -0.126 * y,
      tip * x,
      tip * y,
      vintage ? 0.033 : 0.066,
      0.055,
      0.014,
    );
    if (vintage)
      this.stroke(this.needle, 0.5 * x, 0.5 * y, 0.706 * x, 0.706 * y, 0.076, 0.058, 0.002);
  }

  private digitalFrame() {
    const seven = this.style === 'Seven segment';
    this.unit(seven ? -0.177 : -0.476);
    if (seven || this.style === 'Drum') return;
    const ribbon = this.style === 'Ribbon';
    for (let i = 0; i <= 6; i++) {
      const x = (i / 3 - 1) * 0.607;
      this.text(
        i * 50,
        x,
        ribbon ? this.ribbonY(x) + 0.108 : this.style === 'Bar graph' ? 0.489 : 0.446,
        0.081,
        this.marks,
      );
    }
    if (ribbon) this.ribbon(this.faint, 0.65, 0.019);
  }

  private ribbonY(x: number) {
    return Math.min(0.375, 0.095 + (x + 0.65) * 0.82353);
  }
  private ribbon(c: T.Color, end: number, z: number) {
    const corner = Math.min(-0.31, end);
    this.stroke(c, -0.65, 0.095, corner, this.ribbonY(corner), 0.046, z);
    if (end > corner) this.stroke(c, corner, 0.375, end, 0.375, 0.046, z);
  }

  private digitalReading(speed: number) {
    const seven = this.style === 'Seven segment',
      ribbon = this.style === 'Ribbon',
      drum = this.style === 'Drum';
    const bar = this.style === 'Bar graph';
    const x = drum ? 0 : (speed / 150 - 1) * 0.65;
    let top = 0.247;
    if (seven) {
      this.text(speed, 0, 0.173, 0.449, this.marks, true, 0.11);
      for (let i = 0; i < 30; i++) {
        const u = (i - 14.5) * 0.047;
        this.stroke(
          speed >= (i + 1) * 10 ? this.needle : this.dim,
          u,
          -0.277,
          u,
          i % 5 ? -0.347 : -0.38,
          0.032,
        );
      }
      top = -0.398;
    } else {
      this.text(speed, 0, -0.139, 0.373, this.marks, false, ribbon ? 0.16 : 0);
      if (ribbon) {
        top = this.ribbonY(x) - 0.041;
        this.ribbon(this.needle, x, 0.027);
      } else
        for (let i = 0; i <= 60; i++) {
          const u = drum ? (i * 5 - speed) * 0.011 : (i / 30 - 1) * 0.65;
          const active = i * 5 <= speed;
          if (drum) {
            if (Math.abs(u) > 0.687) continue;
            this.stroke(this.marks, u, 0.382, u, i % 5 ? 0.337 : 0.271, i % 5 ? 0.011 : 0.023);
            if (i % 5 === 0 && Math.abs(u) < 0.56) this.text(i * 5, u, 0.471, 0.096, this.marks);
          } else if (bar) {
            this.stroke(active ? this.needle : this.faint, u, 0.212, u, 0.26 + i * 0.0026, 0.015);
            top = 0.189;
          } else if (i % 2 === 0) {
            const c = active ? this.needle : this.faint;
            const z = 0.309;
            for (let j = 0; j < 8; j++) {
              const a = (j * Math.PI) / 4,
                b = ((j + 1) * Math.PI) / 4;
              this.vertex(u, z, 0.023, c);
              this.vertex(u + 0.018 * Math.cos(a), z + 0.018 * Math.sin(a), 0.023, c);
              this.vertex(u + 0.018 * Math.cos(b), z + 0.018 * Math.sin(b), 0.023, c);
            }
          }
        }
    }
    this.stroke(this.needle, x, top - 0.069, x, top, 0.082, 0.044, 0.003);
  }

  draw(speed: number) {
    if (speed === this.shown) return;
    const old = this.count;
    this.count = this.start;
    if (this.pivot || this.style === 'Orbit') this.analogReading(speed);
    else this.digitalReading(speed);
    if (this.count > this.points.count) throw new Error('Instrument geometry budget exceeded');
    this.shown = speed;
    this.geometry.setDrawRange(0, this.count);
    for (const attr of [this.points, this.colors]) {
      if (this.count < old) attr.array.fill(0, 3 * this.count, 3 * old);
      attr.clearUpdateRanges();
      attr.addUpdateRange(3 * this.start, 3 * (this.count - this.start));
      attr.needsUpdate = true;
    }
  }
}
