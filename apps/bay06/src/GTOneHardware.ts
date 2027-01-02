import * as T from 'three';
import { Hardware } from './hardware';
import type { Car } from './model';
import { sedanLens, turnedReflector } from './YarisLights';

// TS020's wheel, intake and lamp symmetry plane is offset from the GLB origin.
const centre = -0.09018;
const metal = (color: string, metalness: number, roughness: number) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });

// The diffuser cups are painted into the same mesh as the fenders. Only
// separate faces enclosed by the clear covers. Use the final indices so
// changing a bumper never brings a removed face back.
function lampWells(body: T.Group, black: T.Material) {
  const paint = body.getObjectByName('body_0');
  if (!(paint instanceof T.Mesh) || !paint.visible) return;
  const g: T.BufferGeometry = paint.geometry,
    idx = g.index?.array,
    p = g.attributes.localCar;
  if (!p || !idx) return;
  const inside = (i: number) => {
    const x = p.getX(i),
      y = p.getY(i),
      r = Math.abs(p.getZ(i) - centre);
    if (x < -2.001 || x > -1.673 || y < 0.804 || y > 1.035 || r < 0.696 || r > 1.038) return false;
    const roof =
      x < -1.944
        ? 0.826 + (x + 2) * 0.91
        : x < -1.861
          ? 0.877 + (x + 1.944) * 0.9
          : 0.952 + (x + 1.861) * 0.5;
    return y <= roof + 0.001;
  };
  const wells: number[] = [],
    retained: number[] = [];
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k],
      b = idx[k + 1],
      c = idx[k + 2];
    (inside(a) && inside(b) && inside(c) ? wells : retained).push(a, b, c);
  }
  if (wells.length < 720 || wells.length > 12500 || !retained.length) return;
  function indexed(indices: number[]) {
    const piece = g.clone();
    piece.userData = { ...g.userData, shared: false };
    piece.clearGroups();
    piece.setIndex(indices);
    return piece;
  }
  const backing = new T.Mesh(indexed(wells), black);
  backing.name = 'Projector recesses';
  backing.userData.tab = 'Lights';
  body.add(backing);
  if (g.userData.shared) paint.geometry = indexed(retained);
  else g.setIndex(retained);
}

// Narrow perimeter blade over the actual 270 mm leading edge of the floor.
// Leave the entire channel free for aftermarket splitters or a new bumper.
function floorLip(body: T.Group, c: Car) {
  if (
    c.bodySurface === 'Original' ||
    c.splitter ||
    c.frontBumper !== 'Stock' ||
    c.widebody !== 'Stock' ||
    body.getObjectByName('Nose blade')
  )
    return;
  const points = [
    [-2.064, 1.041],
    [-2.178, 1.043],
    [-2.31, 1.035],
    [-2.391, 1.005],
    [-2.422, 0.979],
    [-2.435, 0.914],
    [-2.442, 0.316],
    [-2.451, 0.095],
  ];
  const outline = new T.Shape(
    [...points, ...[...points].reverse().map(([x, z]) => [x, -z])].map(
      ([x, z]) => new T.Vector2(x, z),
    ),
  );
  const geometry = new T.ExtrudeGeometry(outline, {
    depth: 0.016,
    bevelSegments: 3,
    bevelThickness: 0.004,
    bevelSize: 0.004,
  });
  geometry.rotateX(Math.PI / 2).translate(0, 0.271, centre);
  const lip = new T.Mesh(geometry, metal('#171a21', 0.44, 0.29));
  lip.name = 'Nose blade';
  lip.userData.tab = 'Parts';
  body.add(lip);
}

function reflectors(body: T.Group, c: Car) {
  const cover = body.getObjectByName('headlight_cover_ts020');
  if (
    !(cover instanceof T.Mesh) ||
    !cover.visible ||
    c.headlightStyle !== 'Stock' ||
    body.getObjectByName('Endurance lamps')
  )
    return;
  const { glass, tint } = sedanLens(cover, c);
  cover.material = glass;
  cover.userData.tab = 'Lights';
  const root = new T.Group();
  root.name = 'Endurance lamps';
  root.position.z = centre;
  body.add(root);
  const black = metal('#121418', 0.25, 0.39),
    bowl = metal('#cfdeef', 0.87, 0.18);
  bowl.vertexColors = true;
  if (c.bodySurface !== 'Original') lampWells(body, black);
  const bulb = new T.MeshPhysicalMaterial({
    side: T.DoubleSide,
    color: tint,
    emissive: tint,
    emissiveIntensity: c.lamps ? 4.3 : 0.09,
    clearcoat: 1,
    roughness: 0.085,
    metalness: 0.28,
  });
  // Existing trim_2 and trim_6 sockets are staggered in two rows. Measure
  // each forward rim from the socket, staying below the sloping lens.
  for (const side of [-1, 1])
    for (const [x, y, z, r] of [
      [-1876, 867, 811, 29],
      [-1868, 867, 961, 37],
      [-1694, 956, 811, 37],
      [-1694, 956, 961, 37],
    ]) {
      const place = (
        name: string,
        mat: T.Material,
        rows: Parameters<typeof turnedReflector>[2],
      ) => {
        const mesh = new T.Mesh(turnedReflector([x, y, z, 0, 0], side, rows), mat);
        mesh.name = name;
        mesh.userData.tab = 'Lights';
        root.add(mesh);
      };
      place('Projector cup', black, [
        [r, 3, 1],
        [r, -10, 1],
        [r - 1, -12, 1],
        [r - 3, -12, 1],
        [r - 4, -4, 1],
      ]);
      place('Reflector ring', bowl, [
        [r - 2, -10, 0.38],
        [r - 3, -13, 1],
        [r - 5, -13, 1],
        [r - 6, -10, 0.5],
        [r - 8, -8, 1],
        [r - 14, -4, 1],
        [8, -2, 0.5],
        [0, -2, 0.52],
      ]);
      place('Projector lens', bulb, [
        [11, -3, 1],
        [10, -8, 1],
        [8, -11, 1],
        [4, -13, 1],
        [0, -14, 1],
      ]);
    }
}

function ducts(body: T.Group, c: Car) {
  const wall = body.getObjectByName('trim_side_intakes');
  if (
    c.bodySurface === 'Original' ||
    !(wall instanceof T.Mesh) ||
    !wall.visible ||
    body.getObjectByName('Cooling tunnels')
  )
    return;
  const root = new T.Group();
  root.name = 'Cooling tunnels';
  body.add(root);
  const shell = metal('#181b20', 0.36, 0.36),
    rim = metal('#353c43', 0.62, 0.37),
    fin = metal('#495055', 0.74, 0.38);
  wall.material = shell;
  wall.userData.tab = 'Body';
  const metalCore = metal('#090b0d', 0.18, 0.64);
  const batch = new Hardware(root, 'Body');
  // The side ducts terminate at x=.768 where the inner wall is 684 mm
  // from the centreline. The imported side skin has no end face here.
  for (const side of [-1, 1]) {
    const z = (radius: number) => centre + side * radius;
    const bottom = c.skirtStyle === 'Stock' && c.widebody === 'Stock' ? 0.282 : 0.548;
    const top = 0.764,
      h = top - bottom,
      mid = (bottom + top) / 2;
    const core = new T.Mesh(new T.BoxGeometry(0.012, h, 0.367), metalCore);
    core.name = 'Cooler core';
    core.userData.tab = 'Body';
    core.position.set(0.761, mid, z(0.868));
    root.add(core);
    for (let y = bottom + 0.013; y < top - 0.008; y += 0.014)
      batch.box(fin, [0.754, y, z(0.868)], [0.006, 0.0022, 0.348]);
    for (const r of [0.696, 0.864, 1.04]) batch.box(rim, [0.751, mid, z(r)], [0.012, h, 0.012]);
    for (const y of [bottom + 0.008, top - 0.008])
      batch.box(rim, [0.746, y, z(0.868)], [0.028, 0.014, 0.352]);
    if (c.skirtStyle !== 'Stock' || c.widebody !== 'Stock') continue;
    // A rolled surround links the painted aperture to its curved return.
    const lip = new T.CatmullRomCurve3(
      [
        [-0.772, 0.292],
        [-0.749, 0.665],
        [-0.767, 0.742],
        [-0.711, 0.754],
        [0.415, 0.754],
        [0.482, 0.735],
        [0.474, 0.684],
        [0.435, 0.33],
        [0.417, 0.296],
        [0.371, 0.291],
        [-0.716, 0.291],
      ].map(([x, y]) => new T.Vector3(x, y, z(1.043))),
      true,
      'centripetal',
    );
    const gasket = new T.Mesh(new T.TubeGeometry(lip, 116, 0.009, 8, true), rim);
    gasket.name = 'Intake edge';
    gasket.userData.tab = 'Body';
    root.add(gasket);
  }
  batch.flush();
}

export function dressPrototypeHardware(body: T.Group, c: Car) {
  if (c.model !== 'toyogt-onets020') return;
  reflectors(body, c);
  ducts(body, c);
  floorLip(body, c);
}
