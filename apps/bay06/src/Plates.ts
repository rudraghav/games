import * as T from 'three';
import { plateSeats, type PlateSeat } from './PlateFit';
import type { Car } from './model';

function rounded(w: number, h: number, r: number) {
  const s = new T.Shape();
  const x = w / 2,
    y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

function enamel(c: Car, aspect: number) {
  const r = c.registration;
  const [field, ink] = {
    Black: ['#101316', '#f2f0e6'],
    Porcelain: ['#eeeada', '#172431'],
    Yellow: ['#ffb51c', '#16161c'],
    Vintage: ['#10264a', '#ffb73e'],
    Euro: ['#eeeeea', '#131922'],
    Custom: [r.field, r.ink],
  }[r.style];
  const sheet = document.createElement('canvas');
  sheet.width = 1024;
  sheet.height = Math.round(1024 / aspect);
  const ctx = sheet.getContext('2d')!,
    w = sheet.width,
    h = sheet.height;
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(12, 12, w - 24, h - 24, 13);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const band = r.style === 'Euro' ? w * 0.093 : 0;
  if (band) {
    ctx.fillStyle = '#1b4895';
    ctx.fillRect(0, 0, band, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px Arial';
    ctx.fillText('06', band / 2, h * 0.72);
    ctx.fillStyle = '#f9c257';
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      ctx.beginPath();
      ctx.arc(band / 2 + 24 * Math.cos(a), h * 0.32 + 24 * Math.sin(a), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const vintage = r.style === 'Vintage';
  const centre = (w + band) / 2;
  if (vintage) {
    ctx.fillStyle = ink;
    ctx.font = 'bold ' + Math.round(h * 0.12) + 'px Arial';
    ctx.fillText('B A Y    /    M O T O R    C L U B', centre, h * 0.15, w * 0.43);
  }
  const font = {
    Block: 'bold 180px Arial',
    Condensed: 'bold 180px Arial',
    Slab: 'bold 180px Courier New, monospace',
    Sport: 'italic 900 180px Arial',
  }[r.font];
  ctx.font = font;
  const text = c.plate.trim();
  const glyphs = Array.from(text);
  const advances = glyphs.map((ch) => ctx.measureText(ch).width);
  const spacing = r.font === 'Condensed' ? 14 : 7;
  const run = advances.reduce((a, b) => a + b, 0) + spacing * (glyphs.length - 1);
  const line = ctx.measureText(text);
  const sy = (h * (vintage ? 0.54 : 0.64)) / 135;
  const sx = Math.min((w * 0.85 - band) / run, sy * (r.font === 'Condensed' ? 0.46 : 0.78));
  ctx.translate(
    centre,
    h * (vintage ? 0.573 : 0.5) +
      ((line.actualBoundingBoxAscent - line.actualBoundingBoxDescent) * sy) / 2,
  );
  ctx.scale(sx, sy);
  let x = -run / 2;
  for (const [i, ch] of glyphs.entries()) {
    x += advances[i] / 2;
    ctx.fillStyle = 'rgba(0,0,0,.64)';
    ctx.fillText(ch, x + 2, 3);
    ctx.fillStyle = 'rgba(255,255,255,.50)';
    ctx.fillText(ch, x - 1, -1.5);
    ctx.fillStyle = ink;
    ctx.fillText(ch, x, 0);
    x += advances[i] / 2 + spacing;
  }
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, metalness: 0.24, roughness: 0.31 });
}

function install(body: T.Group, c: Car, s: PlateSeat) {
  const { sign, width: w, height: h, depth, y, z } = s;
  const assembly = new T.Group();
  assembly.name = sign < 0 ? 'Front plate' : 'Rear plate';
  assembly.position.set(sign * depth, y, z);
  assembly.rotation.set(s.angle, (sign * Math.PI) / 2, 0, 'YXZ');
  const frame = c.registration.frame;
  const bare = frame === 'Frameless';
  const steel = new T.MeshStandardMaterial({ color: '#bfc4c5', metalness: 0.89, roughness: 0.25 });
  const dark = new T.MeshStandardMaterial({ color: '#171a1c', metalness: 0.32, roughness: 0.45 });
  const rim = bare
    ? steel
    : new T.MeshStandardMaterial({
        color: { Chrome: '#dce0e3', Graphite: '#26292c', Brass: '#cda858', 'Body colour': c.paint }[
          frame
        ],
        metalness: frame === 'Body colour' ? 0.38 : 0.88,
        roughness: frame === 'Chrome' ? 0.13 : 0.27,
      });
  const thick = bare ? 0.003 : 0.008;
  const lip = bare ? 0 : 0.004;
  const frameShape = new T.ExtrudeGeometry(rounded(w + 2 * lip, h + 2 * lip, 0.012), {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: 0.001,
    bevelSize: 0.001,
    bevelSegments: 2,
    curveSegments: 4,
  });
  const shell = new T.Mesh(frameShape, rim);
  shell.name = 'Rolled edge';
  assembly.add(shell);
  const face = new T.ShapeGeometry(rounded(w, h, 0.009), 5);
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  const panel = new T.Mesh(face, enamel(c, w / h));
  panel.position.z = thick + 0.0013;
  panel.name = 'Enamel';
  assembly.add(panel);
  for (const side of [-1, 1]) {
    const postX = side * w * 0.303;
    for (const pos of [-1, 1]) {
      const head = new T.Mesh(new T.CylinderGeometry(0.0036, 0.005, 0.002, 12), steel);
      head.position.set(postX, pos * (h / 2 - 0.011), thick + 0.0024);
      head.rotation.x = Math.PI / 2;
      const socket = new T.Mesh(new T.CircleGeometry(0.0019, 6), dark);
      socket.position.copy(head.position);
      socket.position.z += 0.00112;
      assembly.add(head, socket);
    }
  }
  for (const p of s.pads) {
    const base = new T.Vector3(sign * p.depth, p.y, p.z)
      .sub(assembly.position)
      .applyQuaternion(assembly.quaternion.clone().invert());
    const leg = new T.Mesh(new T.BoxGeometry(0.023, 0.021, -base.z + 0.006), dark);
    leg.name = 'Stand-off';
    leg.position.set(base.x, base.y, base.z / 2 - 0.001);
    assembly.add(leg);
  }
  assembly.traverse((o) => {
    o.userData.tab = 'Body';
    if (o instanceof T.Mesh) o.castShadow = true;
  });
  body.add(assembly);
}

export function dressPlates(body: T.Group, c: Car) {
  for (const seat of plateSeats(body, c)) install(body, c, seat);
}

export function plateCamera(body: T.Group, name: string, aspect: number, fov: number) {
  const frame = body.getObjectByName(name);
  if (!frame) return;
  const target = frame.getWorldPosition(new T.Vector3());
  const axis = new T.Vector3(0.23, 0.16, 1).transformDirection(frame.matrixWorld);
  const range = Math.max(0.85, 0.48 / (Math.tan((fov * Math.PI) / 360) * aspect));
  return { target, eye: target.clone().addScaledVector(axis, range) };
}
