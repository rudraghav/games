import * as T from 'three';
import { DialGeometry } from './DialGeometry';
import { defaultGauge, type Gauge } from './GaugeStyles';

type DialArgs = [
  root: T.Group,
  center: [number, number, number],
  radius: number,
  tilt: number,
  fraction: number,
  tint: string,
  palette?: Gauge,
];

export function instrument(...args: DialArgs) {
  assemble(true, ...args);
}

// Fuel and engine gauges keep the factory sweep and follow the chosen colours.
export function auxiliaryInstrument(...args: DialArgs) {
  assemble(false, ...args);
}

// The local face is drawn in XY and the assembled instrument points along +X.
function assemble(
  speedometer: boolean,
  root: T.Group,
  center: [number, number, number],
  radius: number,
  tilt: number,
  fraction: number,
  tint: string,
  palette: Gauge = defaultGauge,
) {
  const g = new T.Group();
  g.position.set(...center);
  g.scale.setScalar(radius);
  g.rotation.order = 'ZYX';
  g.rotation.y = Math.PI / 2;
  g.rotation.z = T.MathUtils.degToRad(tilt);
  g.name = 'Instrument';
  root.add(g);
  const chrome = new T.MeshStandardMaterial({ color: '#b5b5aa', metalness: 0.86, roughness: 0.27 });
  const face = new T.MeshStandardMaterial({
    color: palette.face,
    metalness: 0.08,
    roughness: 0.46,
  });
  function put(name: string, geo: T.BufferGeometry, mat: T.Material, z: number) {
    const o = new T.Mesh(geo, mat);
    o.name = name;
    o.userData.tab = 'Cabin';
    o.position.z = z;
    g.add(o);
    return o;
  }
  put('Instrument case', new T.CylinderGeometry(1, 1, 0.31, 48).rotateX(Math.PI / 2), face, -0.15);
  put('Dial bezel', new T.TorusGeometry(0.946, 0.057, 8, 64), chrome, 0.038);
  const ink = new T.Color(palette.marks),
    red = new T.Color(tint);
  const rest = Number.isFinite(fraction) ? T.MathUtils.clamp(fraction, 0, 1) : 0;
  const scale =
    !speedometer || palette.style === 'Touring'
      ? touring(ink, red)
      : new DialGeometry(palette.style, ink, red, face.color);
  put('Scale and needle', scale.geometry, new T.MeshBasicMaterial({ vertexColors: true }), 0);
  if (scale.pivot)
    put(
      'Needle pivot',
      new T.CylinderGeometry(0.095, 0.09, 0.07, 18).rotateX(Math.PI / 2),
      chrome,
      0.074,
    );
  scale.draw(rest * 300);
  if (speedometer)
    g.userData.previewSpeed = (speed: number | null) => {
      const reading =
        speed === null || !Number.isFinite(speed) ? rest * 300 : T.MathUtils.clamp(speed, 0, 300);
      scale.draw(reading);
    };
}

// Preserve the original Touring artwork and update only its six needle vertices.
function touring(ink: T.Color, red: T.Color) {
  const marks: number[] = [],
    colors: number[] = [];
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ];
  function line(x: number, y: number, len: number, w: number, t: number, c: T.Color, z = 0.022) {
    const co = Math.cos(t),
      si = Math.sin(t);
    for (const [a, b] of corners) {
      marks.push(x + (co * a * w + si * b * len) / 2, y + (co * b * len - si * a * w) / 2, z);
      colors.push(c.r, c.g, c.b);
    }
  }
  const angle = (q: number) => (q - 0.5) * 4.66;
  for (let i = 0; i <= 50; i++) {
    const a = angle(i / 50),
      major = i % 5 === 0;
    const r = major ? 0.77 : 0.809;
    line(
      Math.sin(a) * r,
      Math.cos(a) * r,
      major ? 0.165 : 0.09,
      major ? 0.036 : 0.014,
      a,
      i >= 44 ? red : ink,
    );
  }
  // Raised numerals inside the main marks. One draw for the complete dial.
  const numbers = [
    'abcdef',
    'bc',
    'abged',
    'abgcd',
    'fgbc',
    'afgcd',
    'afgecd',
    'abc',
    'abcdefg',
    'abfgcd',
  ];
  const bars = [
    [0, 1, 1],
    [0.5, 0.5, 0],
    [0.5, -0.5, 0],
    [0, -1, 1],
    [-0.5, -0.5, 0],
    [-0.5, 0.5, 0],
    [0, 0, 1],
  ];
  for (let i = 0; i < 10; i++) {
    const a = angle(i / 10),
      x = 0.535 * Math.sin(a),
      y = 0.535 * Math.cos(a);
    for (const b of numbers[i]) {
      const [dx, dy, t] = bars[b.charCodeAt(0) - 97];
      line(x + dx * 0.082, y + dy * 0.082, 0.088, 0.023, (t * Math.PI) / 2, ink);
    }
  }
  const first = marks.length / 3;
  line(0, 0.246, 1, 0.044, 0, red, 0.056);
  const geo = new T.BufferGeometry();
  const points = new T.Float32BufferAttribute(marks, 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', points);
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  let shown = -1;
  function draw(speed: number) {
    if (shown === speed) return;
    const hand = angle(speed / 300),
      co = Math.cos(hand),
      si = Math.sin(hand);
    let index = first;
    for (const [a, b] of corners) {
      points.setXYZ(
        index++,
        0.246 * si + (co * a * 0.044 + si * b) / 2,
        0.246 * co + (co * b - si * a * 0.044) / 2,
        0.056,
      );
    }
    shown = speed;
    points.clearUpdateRanges();
    points.addUpdateRange(3 * first, 18);
    points.needsUpdate = true;
  }
  return { geometry: geo, draw, pivot: true };
}
