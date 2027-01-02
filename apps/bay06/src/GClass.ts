import * as T from 'three';
import { buildBrakeKit } from './BrakeKit';
import { addFasteners } from './ForgedSpokes';
import type { Car } from './model';
import { spokeMaterial, lipMaterial } from './WheelStyles';

const radians = T.MathUtils.degToRad;
// Sections through the two complementary rim meshes on cmu000690.
// Radius (mm), angular limits of each half about the spoke centre (deg),
// axial height (mm). The fork opens at 177 mm and seats in the upper lip.
const stations = [
  [85, 0, 9, 119],
  [93, 0, 14, 138],
  [107, 0, 18, 143],
  [123, 0, 21, 148],
  [141, 0, 24, 150],
  [157, 0, 25, 152],
  [171, 0, 26, 155],
  [177, 0, 27, 155],
  [179, 4, 27.2, 155],
  [184, 7.8, 27.5, 155],
  [196, 11, 28.2, 155],
  [213, 14.4, 29.3, 155],
  [236, 17.6, 30.2, 155],
  [259, 19.8, 31.2, 155],
  [282, 21.9, 31.8, 155],
  [307, 23.9, 32.5, 155],
  [323, 24.8, 32.9, 155],
  [334, 25, 33.5, 152],
];

// Round both arrises and machine a shallow flute into the polished surface.
// Each station contains a complete section down to the back of the spoke.
const profile = [
  [0, -4, 0.65],
  [0.017, -1.5, 0.86],
  [0.048, -0.3, 1],
  [0.09, 0, 1],
  [0.28, 0, 1],
  [0.31, -0.65, 0.85],
  [0.35, -5, 0.45],
  [0.39, -6.7, 0.5],
  [0.61, -6.7, 0.5],
  [0.65, -5, 0.45],
  [0.69, -0.65, 0.85],
  [0.72, 0, 1],
  [0.92, 0, 1],
  [0.962, -0.45, 1],
  [0.992, -2, 0.84],
  [1, -5, 0.65],
  [1, -28, 0.45],
  [0.955, -31, 0.4],
  [0.065, -31, 0.4],
  [0, -28, 0.45],
];

function splitSpoke() {
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const stride = profile.length;
  for (const side of [-1, 1]) {
    for (const [row, [r, a, b, height]] of stations.entries()) {
      const first = positions.length / 3;
      const cut = T.MathUtils.smoothstep(r, 108, 157);
      for (const [j, [t, drop, tint]] of profile.entries()) {
        // The cast spreads towards the back of the fork. Keep the central
        // relief's edge near vertical where it turns into the common stem.
        const flare = j === stride - 1 ? Math.min(a * 0.25, 1.65) : 0;
        const angle = radians(side * (T.MathUtils.lerp(a, b, t) - flare));
        const flute = j >= 5 && j <= 10;
        const amount = flute ? cut : j < 3 ? T.MathUtils.smoothstep(r, 167, 180) : 1;
        const depth = drop * amount;
        const shade = 1 + (tint - 1) * amount;
        positions.push(
          0.001 * r * Math.cos(angle),
          0.001 * r * Math.sin(angle),
          0.001 * (height + depth),
        );
        colors.push(shade, shade, shade);
        // The joined stem has one continuous face. Omit the two coincident
        // interior walls until the branches open out into the fork.
        if (row === 0 || (a === 0 && j === stride - 1)) continue;
        const i = first + j,
          k = first + ((j + 1) % stride);
        if (side > 0) indices.push(i - stride, i, k, k, k - stride, i - stride);
        else indices.push(i - stride, k, i, k, i - stride, k - stride);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function turn(section: number[][]) {
  return new T.LatheGeometry(
    section.map(([r, z]) => new T.Vector2(0.001 * r, 0.001 * z)),
    112,
  ).rotateX(Math.PI / 2);
}

export function fitGClass(
  wheel: T.Object3D,
  c: Car,
  sign: number,
  radius: number,
  face: number,
): void {
  if (
    c.model !== 'cmu000690' ||
    c.wheel !== 'Stock' ||
    c.wheelDetail !== 'Refined' ||
    wheel.getObjectByName('G-Class casting')
  )
    return;
  // Only tire_36..39 are tyres. The other two "tire" pieces per corner
  // are disconnected outer flange fragments confined to the 326–344 mm ring.
  for (const node of wheel.children) {
    if (/^(rim_(4[0-3579]|5[13579])|tire_(44|46|48|50|52|54|56|58))$/.test(node.name))
      node.visible = false;
  }
  const mount = new T.Group();
  mount.name = 'G-Class casting';
  const scale = radius / 0.43223;
  mount.position.z = sign * (face - 0.158 * scale);
  mount.scale.setScalar(scale);
  if (sign < 0) mount.rotation.y = Math.PI;
  wheel.add(mount);
  const rim = spokeMaterial(c),
    lip = lipMaterial(c);
  const nuts = new T.MeshStandardMaterial({ color: c.lug, metalness: 0.82, roughness: 0.22 });
  const dark = new T.MeshStandardMaterial({ color: '#28292d', metalness: 0.68, roughness: 0.34 });
  const add = (name: string, geometry: T.BufferGeometry, material: T.Material) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.userData.tab = 'Wheels';
    mount.add(mesh);
    return mesh;
  };
  // Both beads seat at 317 mm. The outer rolled edge reaches 344 mm.
  add(
    'G-Class barrel',
    turn([
      [313, -146],
      [321, -146],
      [323, -143],
      [323, 119],
      [320, 133],
      [315, 136],
      [298, 111],
      [292, 103],
      [291, 91],
      [291, -131],
      [295, -143],
      [304, -146],
      [313, -146],
    ]),
    rim,
  );
  add(
    'G-Class flange',
    turn([
      [315, 115],
      [341, 129],
      [344, 135],
      [344, 151],
      [343, 154],
      [340, 155.4],
      [333, 155.4],
      [331, 154],
      [330, 151],
      [325, 149],
      [322, 146],
      [315, 136],
      [315, 115],
    ]),
    lip,
  );
  const phase = sign > 0 ? 35.5 : 144.5;
  const polished = rim.clone();
  polished.vertexColors = true;
  const spokes = new T.InstancedMesh(splitSpoke(), polished, 5);
  for (let i = 0; i < 5; i++)
    spokes.setMatrixAt(i, new T.Matrix4().makeRotationZ(radians(phase + i * 72)));
  spokes.name = 'G-Class split spokes';
  spokes.userData.tab = 'Wheels';
  mount.add(spokes);
  add(
    'G-Class hub',
    turn([
      [43, 86],
      [106, 86],
      [115, 95],
      [119, 120],
      [118, 131],
      [115, 134],
      [108, 134],
      [90, 128],
      [83, 121],
      [80, 117],
      [76, 115],
      [49, 115],
      [46, 117],
      [42, 117],
      [41, 112],
      [43, 86],
    ]),
    rim,
  );
  add(
    'Cap surround',
    turn([
      [44, 110],
      [45, 116],
      [44, 119],
      [40, 120],
      [38, 117],
      [38, 112],
    ]),
    lip,
  );
  const cap = add('Centre cap', new T.SphereGeometry(0.041, 48, 12), dark);
  cap.scale.z = 0.2;
  cap.position.z = 0.116;
  const insert = add('Machined centre', new T.SphereGeometry(0.035, 48, 12), rim);
  insert.scale.z = 0.15;
  insert.position.z = 0.121;
  const studs = new T.Group();
  studs.rotation.z = radians(phase - 90);
  studs.position.z = 0.09;
  mount.add(studs);
  addFasteners(studs, 0.332, 'Five studs', nuts, dark, lip);
  // The shared kit locates the friction track at 0.764 / 0.698 of its
  // reference radius. Both source axles have a 203.2 mm rotor at z=69 mm.
  const rear = wheel.name.startsWith('wheel_r');
  const kit = buildBrakeKit(
    mount,
    0.2032 / (rear ? 0.698 : 0.764),
    sign,
    rear,
    c.caliper,
    c.brakeRotor,
  );
  kit.position.z = 0.1102;
}
