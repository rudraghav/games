import * as T from 'three';
import type { Car } from './model';
import { instrument, auxiliaryInstrument } from './Instrument';
import { Hardware } from './hardware';

// Inside half-widths measured across the tub, in mm. The folded panels
// sit inboard of the red shell and tuck behind the bolsters and the dash.
function lineCockpit(body: T.Group, c: Car, bright: T.Material, shadow: T.Material) {
  const metal = new T.MeshStandardMaterial({
    color: '#909396',
    metalness: 0.72,
    roughness: 0.43,
    side: T.DoubleSide,
  });
  const hide = new T.MeshStandardMaterial({
    color: c.leather,
    roughness: 0.54,
    side: T.DoubleSide,
  });
  const rail = new Hardware(body, 'Cabin');
  const stations = [
    [-450, 88, 126, 140, 151, 141, 130, 126],
    [-420, 92, 138, 151, 165, 155, 144, 138],
    [-380, 98, 153, 166, 184, 174, 160, 153],
    [-310, 115, 179, 196, 216, 207, 187, 180],
    [-240, 142, 206, 229, 249, 234, 214, 206],
    [-200, 156, 223, 247, 267, 249, 229, 221],
    [397, 156, 223, 247, 267, 249, 229, 221],
  ];
  // The diagonal under the instruments runs in opposite directions on
  // the two sides. Matching the narrow side would leave a 30 mm cavity.
  const opposite = [
    [89, 127, 140, 151, 141, 130, 125],
    [100, 140, 154, 165, 155, 144, 137],
    [115, 155, 173, 184, 174, 160, 153],
    [141, 182, 205, 217, 206, 187, 179],
    [151, 208, 232, 249, 234, 214, 206],
  ];
  const heights = [240, 290, 350, 400, 450, 500, 519];
  const positions: number[] = [],
    indices: number[] = [];
  for (const s of [-1, 1]) {
    const welt: T.Vector3[] = [];
    for (const [i, [x, ...measured]] of stations.entries()) {
      const widths = (s < 0 ? opposite[i] : null) ?? measured;
      for (const [j, w] of widths.entries()) {
        const k = positions.length / 3;
        positions.push(x * 0.001, heights[j] * 0.001, s * (w - 5) * 0.001);
        if (i && j) {
          const n = heights.length;
          indices.push(k - n - 1, k - 1, k, k, k - n, k - n - 1);
        }
      }
      welt.push(new T.Vector3(x * 0.001, 0.518, s * (widths[6] - 5) * 0.001));
    }
    const bead = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(welt), 72, 0.0065, 8), hide);
    bead.name = 'Cockpit piping';
    bead.userData.tab = 'Cabin';
    body.add(bead);
    for (let i = 0; i < 10; i++)
      rail.rod(bright, [-0.166 + i * 0.059, 0.496, 0.224 * s], 0.0038, 0.006, 'z');
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const liner = new T.Mesh(g, metal);
  liner.name = 'Cockpit liner';
  liner.userData.tab = 'Cabin';
  body.add(liner);
  rail.box(shadow, [-0.391, 0.319, 0], [0.047, 0.245, 0.337]);
  rail.box(shadow, [-0.326, 0.209, 0], [0.18, 0.022, 0.255]);
  for (const side of [-1, 0, 1]) {
    const z = side * 0.074;
    rail.rod(metal, [-0.357, 0.269, z], 0.006, 0.121);
    rail.box(metal, [-0.349, 0.275, z], [0.014, 0.062, 0.042], [0, 0, 0.25]);
    for (let i = -2; i <= 2; i++)
      rail.box(shadow, [-0.341 - i * 0.0026, 0.276 + i * 0.01, z], [0.003, 0.004, 0.035]);
  }
  rail.box(metal, [-0.109, 0.341, -0.228], [0.137, 0.071, 0.075]);
  rail.box(bright, [-0.109, 0.378, -0.216], [0.125, 0.006, 0.046]);
  for (let i = 0; i < 3; i++)
    rail.box(shadow, [-0.109, 0.381, -0.201 - i * 0.014], [0.086, 0.002, 0.005]);
  rail.box(shadow, [-0.109, 0.381, -0.215], [0.01, 0.002, 0.031]);
  rail.rod(bright, [-0.109, 0.424, -0.199], 0.0048, 0.096, [0.344, 0, 0]);
  const knob = new T.Mesh(
    new T.SphereGeometry(0.019, 24, 16),
    new T.MeshStandardMaterial({ color: '#613317', roughness: 0.24 }),
  );
  knob.position.set(-0.109, 0.47, -0.183);
  knob.name = 'Gear knob';
  knob.userData.tab = 'Cabin';
  body.add(knob);
  rail.flush();
}

// The decoded 312 already contains the roll hoop, windscreen, six trumpets
// on each bank and a steering column. Dress those exact interfaces only.
export function dressGrandPrix(body: T.Group, c: Car) {
  if (c.model !== 'ferr312f1') return;
  const screen = body.getObjectByName('glass_gp_screen');
  const dash = body.getObjectByName('dash_gp');
  const nose = body.getObjectByName('grill_gp_core');
  if (!(screen instanceof T.Mesh && dash instanceof T.Mesh)) return;
  const bright = new T.MeshStandardMaterial({ color: '#c7c9c9', metalness: 0.89, roughness: 0.18 });
  const shadow = new T.MeshStandardMaterial({
    color: '#101015',
    metalness: 0.18,
    roughness: 0.62,
    side: T.DoubleSide,
  });
  const add = (name: string, g: T.BufferGeometry, m: T.Material) => {
    const item = new T.Mesh(g, m);
    item.name = name;
    item.userData.tab = 'Cabin';
    body.add(item);
    return item;
  };
  lineCockpit(body, c, bright, shadow);
  // A single continuous wired edge follows the upper return of the screen.
  const rim = [
    [-0.222, 0.174],
    [-0.304, 0.161],
    [-0.38, 0.12],
    [-0.439, 0.067],
  ];
  const path = [
    new T.Vector3(0.41, 0.637, 0.175),
    ...rim.map(([x, z]) => new T.Vector3(x, 0.637, z)),
    new T.Vector3(-0.449, 0.637, 0),
    ...rim
      .slice()
      .reverse()
      .map(([x, z]) => new T.Vector3(x, 0.637, -z)),
    new T.Vector3(0.41, 0.637, -0.175),
  ];
  const curve = new T.CatmullRomCurve3(path);
  add('Aeroscreen edge', new T.TubeGeometry(curve, 100, 0.0034, 6, false), bright);
  const plate = new T.Shape();
  plate.moveTo(-0.149, -0.082);
  plate.lineTo(-0.141, 0.021);
  plate.bezierCurveTo(-0.129, 0.104, 0.129, 0.104, 0.141, 0.021);
  plate.lineTo(0.149, -0.082);
  plate.closePath();
  const board = add(
    'Instrument binnacle',
    new T.ExtrudeGeometry(plate, {
      depth: 0.024,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 3,
    }),
    new T.MeshStandardMaterial({ color: c.dash, roughness: 0.54 }),
  );
  board.rotation.y = Math.PI / 2;
  board.position.set(-0.408, 0.53, 0);
  for (const s of [-1, 1]) {
    auxiliaryInstrument(
      body,
      [-0.373, 0.546, 0.096 * s],
      0.029,
      14,
      s > 0 ? 0.6 : 0.34,
      c.gauge.needle,
      c.gauge,
    );
  }
  instrument(body, [-0.366, 0.568, 0], 0.05, 14, 0.117, c.gauge.needle, c.gauge);
  // The original mouth is a thin surface recessed about 30 mm from the
  // leading edge. A stock-only dark core sits behind its painted return.
  if (nose instanceof T.Mesh && c.frontBumper === 'Stock' && c.grilleStyle === 'Stock') {
    const core = new T.MeshStandardMaterial({
      color: '#17191e',
      roughness: 0.56,
      metalness: 0.45,
      side: T.DoubleSide,
    });
    core.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec2 coreUV;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ncoreUV=position.zy*145.0;',
        );
      s.fragmentShader =
        'varying vec2 coreUV;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
     vec2 diff=abs(fract(coreUV)-.5);
     float ribs=smoothstep(.31,.44,max(diff.x,diff.y));
     float fade=smoothstep(.44,1.35,length(fwidth(coreUV)));
     diffuseColor.rgb*=mix(.12+2.3*ribs,.73,fade);`,
        );
    };
    nose.material = core;
  }
  const stems = body.getObjectByName('trim_9');
  if (!(stems instanceof T.Mesh) || stems.geometry.attributes.position.count !== 1631) return;
  dressPowertrain(body, c, bright, shadow);
  const rolled = new T.InstancedMesh(new T.TorusGeometry(0.028, 0.0036, 9, 36), bright, 12);
  const throats = new T.InstancedMesh(new T.CircleGeometry(0.027, 36), shadow, 12);
  const pose = new T.Matrix4();
  let index = 0;
  for (const sign of [-1, 1]) {
    for (let station = 0; station < 6; station++) {
      const x = 0.6595 + 0.087 * station;
      pose.makeRotationX(sign > 0 ? -0.575 : Math.PI + 0.575);
      const z = sign > 0 ? 0.298 : -0.295;
      // Keep the throat outside the flat source cap and inside the rolled lip.
      pose.setPosition(x, 0.546, z + sign * 0.0031);
      rolled.setMatrixAt(index, pose);
      pose.setPosition(x, 0.5448, z + sign * 0.001);
      throats.setMatrixAt(index++, pose);
    }
  }
  rolled.name = 'Intake lips';
  throats.name = 'Intake throats';
  rolled.userData.tab = throats.userData.tab = 'Engine';
  body.add(rolled, throats);
}

// The exposed engine and twelve trumpet stems are already in the file.
// The material groups also contain links. Keep the suspension metal
// separate from the trumpets without changing the shared source buffers.
function dressPowertrain(body: T.Group, c: Car, bright: T.Material, shadow: T.Material) {
  const block = body.getObjectByName('trim_6'),
    stems = body.getObjectByName('trim_9'),
    plugs = body.getObjectByName('trim_5');
  if (!(
    block instanceof T.Mesh &&
    block.geometry.attributes.position.count === 613 &&
    plugs instanceof T.Mesh &&
    plugs.geometry.attributes.position.count === 608 &&
    stems instanceof T.Mesh
  ))
    return;
  block.material = new T.MeshStandardMaterial({
    color: c.engine,
    roughness: 0.4,
    metalness: 0.54,
    side: T.DoubleSide,
  });
  block.userData.tab = 'Engine';
  plugs.material = bright;
  const metal = new T.Color('#a6acb1'),
    alloy = new T.Color(c.pipes);
  const g = stems.geometry.clone();
  g.userData.shared = false;
  const p = g.attributes.position;
  const colors = new Float32Array(3 * p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    (x > 0.599 && x < 1.15 && p.getY(i) > 0.475 ? alloy : metal).toArray(colors, 3 * i);
  }
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  stems.geometry = g;
  stems.material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.78,
    side: T.DoubleSide,
  });
  stems.userData.tab = 'Engine';
  const fittings = new Hardware(body, 'Engine');
  const rubber = new T.MeshStandardMaterial({ color: c.hose, roughness: 0.6 });
  const runs: T.Vector3[][] = [];
  const cast = new T.MeshStandardMaterial({ color: '#575654', metalness: 0.69, roughness: 0.35 });
  const gasket = new T.MeshStandardMaterial({ color: '#151519', metalness: 0.19, roughness: 0.54 });
  for (const s of [-1, 1]) {
    // Measured bank from y620 z175 down to y440 z313.
    const bank = (t: number, h: number): [number, number] => [
      0.62 - 0.18 * t + 0.608 * h,
      s * (0.175 + 0.138 * t + 0.794 * h),
    ];
    const axis: [number, number, number] = [s * 0.917, 0, 0];
    for (const t of [0.041, 0.084, 0.658, 0.876, 0.923, 0.97]) {
      fittings.box(
        t === 0.658 ? gasket : cast,
        [0.855, ...bank(t, 0.002)],
        [0.707, 0.006, 0.007],
        axis,
      );
      if (t !== 0.658)
        fittings.box(bright, [0.855, ...bank(t, 0.005)], [0.699, 0.0018, 0.004], axis);
    }
    for (const x of [0.526, 0.759, 1, 1.185])
      for (const t of [0.144, 0.806]) {
        fittings.rod(gasket, [x, ...bank(t, 0.002)], 0.008, 0.005, axis);
        fittings.rod(bright, [x, ...bank(t, 0.006)], 0.005, 0.006, axis);
      }
    fittings.rod(cast, [1.352, 0.345, s * 0.291], 0.058, 0.016, 'z');
    fittings.rod(bright, [1.352, 0.345, s * 0.299], 0.046, 0.003, 'z');
    fittings.rod(gasket, [1.352, 0.345, s * 0.302], 0.039, 0.006, 'z');
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      fittings.rod(
        bright,
        [1.352 + 0.051 * Math.cos(a), 0.345 + 0.051 * Math.sin(a), s * 0.3],
        0.004,
        0.006,
        'z',
      );
    }
    fittings.rod(shadow, [0.849, 0.585, s * 0.152], 0.015, 0.596, 'x');
    for (let i = 0; i < 6; i++) {
      const x = 0.6305 + i * 0.087;
      const at = (x: number, y: number, z: number) => new T.Vector3(x, y, s * z);
      fittings.rod(shadow, [x, 0.568, s * 0.216], 0.018, 0.031, [s * 0.65, 0, 0]);
      fittings.rod(bright, [x, 0.576, s * 0.222], 0.0185, 0.005, [s * 0.65, 0, 0]);
      runs.push([
        at(x, 0.58, 0.224),
        at(x, 0.602, 0.235),
        at(x + 0.016, 0.621, 0.219),
        at(x + 0.011, 0.61, 0.174),
        at(x, 0.585, 0.15),
      ]);
    }
  }
  fittings.flush();
  // The short leads share a material.
  for (const points of runs) {
    const lead = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 16, 0.0042, 7, false),
      rubber,
    );
    lead.name = 'Ignition lead';
    lead.userData.tab = 'Engine';
    body.add(lead);
  }
}
