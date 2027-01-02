// Work in normalized coordinates on the *curved* replacement skin.
// Inserting horizontal stations at every opening gives the lip and the
// surrounding panel common boundary vertices, even on a flared bumper.
type UV = [number, number];
type XYZ = [number, number, number];
type Batch = { points: number[]; indices: number[] };
type Aperture = { lo: number; hi: number; at: (v: number) => UV };
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const blend = (a: number, b: number, u: number) => a + (b - a) * u;

export class VentLayout {
  private ports: Aperture[] = [];
  private levels = new Set(Array.from({ length: 17 }, (_, i) => i / 16));

  open(bottom: UV, top: UV, low: number, high: number, side: number) {
    const width = Math.min(Math.abs(bottom[1] - bottom[0]), Math.abs(top[1] - top[0]));
    const round = Math.min(width * 0.134, 0.028);
    const at = (v: number): UV => {
      const t = clamp((v - low) / (high - low));
      const a = side * blend(bottom[0], top[0], t),
        b = side * blend(bottom[1], top[1], t);
      const corner = clamp(1 - 8 * Math.min(t, 1 - t));
      const lift = round * (1 - Math.sqrt(1 - corner * corner)) * Math.sign(b - a);
      return [a + lift, b - lift];
    };
    const port = { lo: low, hi: high, at };
    this.ports.push(port);
    for (const t of [0, 0.016, 0.056, 0.125, 0.875, 0.944, 0.984, 1])
      this.levels.add(blend(low, high, t));
    return (u: number, v: number): UV => {
      const y = blend(low, high, v);
      const [a, b] = at(y);
      return [side * blend(a, b, u), y];
    };
  }

  // A strip can start or end at the bottom/top edge of another opening.
  // Include both neighbours' exact endpoints before stitching its rows.
  fill(
    out: Batch,
    sample: (u: number, v: number) => XYZ,
    returnEdge?: (p: XYZ, u: number, v: number) => XYZ,
    onSkin?: (index: number, u: number, v: number) => void,
  ) {
    const levels = [...this.levels]
      .sort((a, b) => a - b)
      .filter((y, i, a) => !i || y - a[i - 1] > 1e-7);
    const rows = levels.map((v) => {
      const columns = Array.from({ length: 81 }, (_, i) => i / 40 - 1);
      for (const { lo, hi, at } of this.ports)
        if (v >= lo - 1e-7 && v <= hi + 1e-7) columns.push(...at(v));
      return columns
        .sort((a, b) => a - b)
        .filter((x, i, a) => !i || x - a[i - 1] > 1e-7)
        .map((u) => ({ u, v, id: -1 }));
    });
    type Point = (typeof rows)[number][number];
    const vertex = (p: Point) => {
      if (p.id < 0) {
        p.id = out.points.length / 3;
        out.points.push(...sample(p.u, p.v));
        onSkin?.(p.id, p.u, p.v);
      }
      return p.id;
    };
    function bridge(a: Point[], b: Point[]) {
      if (!a.length || !b.length) return;
      let i = 0,
        j = 0;
      while (i + 1 < a.length || j + 1 < b.length) {
        const left = vertex(a[i]),
          right = vertex(b[j]);
        if (j + 1 === b.length || (i + 1 < a.length && a[i + 1].u <= b[j + 1].u))
          out.indices.push(left, vertex(a[++i]), right);
        else out.indices.push(left, vertex(b[++j]), right);
      }
    }
    for (let k = 0; k + 1 < levels.length; k++) {
      const low = levels[k],
        high = levels[k + 1],
        mid = (low + high) / 2;
      const active = this.ports
        .filter((p) => p.lo < mid && p.hi > mid)
        .sort((a, b) => Math.min(...a.at(mid)) - Math.min(...b.at(mid)));
      let startA = -1,
        startB = -1;
      const section = (endA: number, endB: number) => {
        bridge(
          rows[k].filter((p) => p.u >= startA - 1e-7 && p.u <= endA + 1e-7),
          rows[k + 1].filter((p) => p.u >= startB - 1e-7 && p.u <= endB + 1e-7),
        );
      };
      for (const port of active) {
        const a = port.at(low),
          b = port.at(high);
        section(Math.min(...a), Math.min(...b));
        startA = Math.max(...a);
        startB = Math.max(...b);
      }
      section(1, 1);
    }
    if (!returnEdge) return;
    // Share every outside vertex and normal with the return, including the
    // extra rows introduced by the vents. A detached grid leaves T-junctions.
    for (const side of [-1, 1]) {
      let last: number[] = [];
      for (const row of rows) {
        const end = side === 1 ? row[row.length - 1] : row[0];
        const p = sample(side, end.v);
        const ring = [vertex(end)];
        for (let i = 1; i <= 8; i++) {
          const b = out.points.length / 3;
          ring.push(b);
          out.points.push(...returnEdge(p, i / 8, end.v));
          if (!last.length) continue;
          const a = last[i - 1],
            c = last[i],
            d = ring[i - 1];
          if (side === 1) out.indices.push(a, c, d, c, b, d);
          else out.indices.push(a, d, c, c, d, b);
        }
        last = ring;
      }
    }
  }
}
