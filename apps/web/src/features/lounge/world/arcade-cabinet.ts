import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Raycaster,
} from 'three';
import { paintedColour } from './salon-colour';

// Local +Z faces the player. Both sign and tube tip towards the high room camera.
// One baked enamel mesh and one backlit atlas, with no per-frame texture uploads.
export function arcadeCabinet() {
  const group = new Group();
  group.position.set(17.6, 0, 6.1);
  group.rotation.y = -Math.PI / 2 + 0.125;
  const positions: number[] = [],
    colours: number[] = [],
    indices: number[] = [];
  function paint(shape: BufferGeometry, tint: string, x: number, y: number, z: number) {
    const { position, normal } = shape.attributes;
    const color = paintedColour(tint),
      base = positions.length / 3;
    const order = shape.getIndex()!;
    for (let i = 0; i < order.count; i++) indices.push(base + order.getX(i));
    for (let i = 0; i < position.count; i++) {
      const light = Math.max(
        0,
        0.83 * normal.getY(i) + 0.46 * normal.getZ(i) + 0.25 * normal.getX(i),
      );
      const shade = 0.65 + light * 0.43;
      positions.push(x + position.getX(i), y + position.getY(i), z + position.getZ(i));
      colours.push(color.r * shade, color.g * shade, color.b * shade);
    }
    shape.dispose();
  }
  function box(
    tint: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    pitch = 0,
  ) {
    paint(new BoxGeometry(w, h, d).rotateX(pitch), tint, x, y, z);
  }
  const wood = '#492839',
    ink = '#191928',
    teal = '#2c7879',
    gold = '#f9b653',
    mint = '#7cfbe2',
    red = '#f5523f';
  // Brass kick plate, coin door, twin slots and a projecting control deck.
  box(ink, 0, 0.07, 0.075, 1.32, 0.14, 0.72);
  box(wood, 0, 0.5, 0.075, 1.27, 0.78, 0.71);
  box(gold, 0, 0.16, 0.44, 1.25, 0.06, 0.025);
  box(ink, 0, 0.54, 0.45, 0.45, 0.46, 0.04);
  for (const side of [-1, 1]) {
    box(gold, side * 0.094, 0.63, 0.48, 0.126, 0.15, 0.032);
    box(ink, side * 0.094, 0.64, 0.502, 0.075, 0.033, 0.015);
  }
  box(ink, 0, 0.92, 0.24, 1.42, 0.19, 1.03);
  box(gold, 0, 0.96, 0.76, 1.4, 0.044, 0.018);
  box(teal, 0, 1.016, 0.45, 1.32, 0.028, 0.56);
  // Raised joystick and six lacquered buttons, with dark collars.
  paint(new CylinderGeometry(0.116, 0.122, 0.036, 12), ink, -0.4, 1.047, 0.55);
  paint(new CylinderGeometry(0.022, 0.035, 0.18, 8), gold, -0.4, 1.13, 0.55);
  paint(new SphereGeometry(0.092, 12, 8), red, -0.4, 1.23, 0.55);
  for (let i = 0; i < 6; i++) {
    const x = 0.088 + (i % 3) * 0.18,
      z = i < 3 ? 0.43 : 0.61;
    paint(new CylinderGeometry(0.082, 0.082, 0.023, 10), ink, x, 1.04, z);
    paint(new CylinderGeometry(0.056, 0.063, 0.052, 10), [red, gold, mint][i % 3], x, 1.069, z);
  }
  // Tapered tube, contrasting edge trim and inlaid racing stripes on the cheeks.
  box(ink, 0, 1.48, -0.15, 1.26, 1.07, 0.26);
  box(ink, 0, 1.48, 0.12, 1.3, 1.04, 0.19, -0.49);
  for (const side of [-1, 1]) {
    box(teal, 0.635 * side, 1.48, 0.11, 0.093, 1.07, 0.22, -0.49);
    box(gold, 0.64 * side, 1.48, 0.21, 0.05, 1.08, 0.044, -0.49);
    for (let i = 0; i < 3; i++)
      box([mint, gold, red][i], side * 0.641, 0.46, 0.16 - i * 0.127, 0.018, 0.57, 0.069, -0.44);
  }
  box(wood, 0, 1.957, -0.105, 1.39, 0.18, 0.36);
  box(ink, 0, 2.07, -0.1, 1.39, 0.36, 0.13, -0.95);
  box(gold, 0, 2.013, 0.083, 1.39, 0.04, 0.04);
  const shell = new BufferGeometry();
  shell.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shell.setAttribute('color', new Float32BufferAttribute(colours, 3));
  shell.setIndex(indices);
  const enamel = new MeshBasicMaterial({ vertexColors: true });
  group.add(new Mesh(shell, enamel));

  // The logo shares a texture with the attract screen. Concentric sights and
  // encircling opponents still read as an arcade shooter at room scale.
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = ink;
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = gold;
  c.fillRect(0, 0, 512, 126);
  c.fillStyle = ink;
  c.font = 'italic 1000 95px Arial, sans-serif';
  c.textAlign = 'center';
  c.fillText('LAST LOCAL', 254, 96, 478);
  const light = c.createRadialGradient(256, 320, 10, 256, 320, 285);
  light.addColorStop(0, '#277774');
  light.addColorStop(1, '#091c27');
  c.fillStyle = light;
  c.fillRect(0, 130, 512, 382);
  c.lineWidth = 8;
  c.strokeStyle = mint;
  c.beginPath();
  c.arc(256, 320, 80, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(256, 320);
    c.rotate((i * Math.PI) / 2);
    c.fillStyle = mint;
    c.fillRect(-6, 51, 12, 68);
    c.restore();
  }
  c.fillStyle = gold;
  c.fillRect(242, 306, 28, 28);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      d = 128 + (i % 4) * 14;
    c.fillStyle = i % 3 ? red : gold;
    c.beginPath();
    c.arc(256 + Math.cos(a) * d * 1.32, 320 + Math.sin(a) * d, 11, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = 'rgba(5,12,24,0.25)';
  for (let y = 130; y < 512; y += 9) c.fillRect(0, y, 512, 3);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 4;
  const glow = new MeshBasicMaterial({ map: texture });
  const front = new BufferGeometry();
  const vertices: number[] = [],
    uv: number[] = [];
  function panel(
    width: number,
    height: number,
    pitch: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
  ) {
    const plane = new PlaneGeometry(width, height)
      .translate(0, 0, 0.002)
      .rotateX(pitch)
      .translate(0, y, z);
    const { position } = plane.attributes;
    for (let i = 0; i < 4; i++) vertices.push(position.getX(i), position.getY(i), position.getZ(i));
    uv.push(0, top, 1, top, 0, bottom, 1, bottom);
    plane.dispose();
  }
  panel(1.25, 0.3, -0.95, 2.125, -0.06, 0.989, 0.764);
  panel(1.1, 0.81, -0.49, 1.534, 0.221, 0.738, 0.009);
  front.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  front.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  front.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]);
  group.add(new Mesh(front, glow));
  return {
    group,
    hit: (ray: Raycaster) => ray.intersectObject(group, true).length > 0,
    dispose() {
      group.removeFromParent();
      shell.dispose();
      front.dispose();
      enamel.dispose();
      glow.dispose();
      texture.dispose();
    },
  };
}
