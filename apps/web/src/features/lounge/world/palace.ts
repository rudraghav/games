import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Enamel } from './landmarks';
import type { TableSpot } from './model/layout';

const turn = Math.PI * 2;
const silk = ['#155862', '#652747', '#732236'];
/** 0 is a round rug, 1 a star, 2 a six-sided kilim. Neighbours never match. */
export const rugShape = (table: number) => [0, 1, 2, 0, 1, 2][table];

// Seven profiles, from the pad resting on the rug to the button tuft.
// Rounded corners and pulled seams pick up the same key light as the room.
function cushion() {
  const vertices: number[] = [];
  const faces: number[] = [];
  for (const [w, d, y, bevel, tuck] of [
    [0.451, 0.344, 0.028, 0.064, 0],
    [0.501, 0.399, 0.114, 0.084, 0.004],
    [0.513, 0.409, 0.176, 0.069, -0.012],
    [0.475, 0.378, 0.274, 0.095, 0.01],
    [0.352, 0.264, 0.337, 0.091, 0.033],
    [0.165, 0.128, 0.352, 0.051, 0.044],
    [0.05, 0.05, 0.269, 0.029, 0],
  ]) {
    const base = vertices.length / 3;
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ]) {
      const edge = [
        [w - bevel, d],
        [w, d - bevel],
      ];
      if (sx !== sz) edge.reverse();
      for (const [x, z] of edge) vertices.push(x * sx, y - tuck, z * sz);
      if (sx === sz) vertices.push(sx * (w - tuck), y, 0);
      else vertices.push(0, y, sz * (d - tuck));
    }
    if (!base) continue;
    for (let i = 0; i < 12; i++) {
      const a = base + i,
        b = base + ((i + 1) % 12);
      faces.push(a - 12, b - 12, a, a, b - 12, b);
    }
  }
  const model = new BufferGeometry();
  model.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  model.setIndex(faces);
  model.computeVertexNormals();
  return model;
}

const pad = cushion();
export function diwan(art: Enamel, x: number, z: number, yaw: number, table: number, seat: number) {
  const dye =
    seat % 2
      ? ['#db6538', '#ac3542', '#198881'][table % 3]
      : ['#eab050', '#16807f', '#d87139'][table % 3];
  art.add(pad.clone().rotateY(yaw), dye, [x, 0, z]);
  art.oval('#ffcc78', [x, 0.284, z], [0.073, 0.034, 0.073], 0, 0, 6);
}

type Brush = CanvasRenderingContext2D;
function diamond(c: Brush, x: number, z: number, a: number, b: number, colour: string) {
  c.fillStyle = colour;
  c.beginPath();
  c.moveTo(x - a, z);
  c.lineTo(x, z - b);
  c.lineTo(x + a, z);
  c.lineTo(x, z + b);
  c.closePath();
  c.fill();
}
function flower(c: Brush, x: number, z: number, size: number) {
  c.save();
  c.translate(x, z);
  c.scale(size, size);
  for (const r of [0.99, 0.84, 0.38]) {
    c.lineWidth = 0.034;
    c.strokeStyle = '#eeb675';
    c.beginPath();
    c.arc(0, 0, r, 0, turn);
    c.stroke();
  }
  for (let i = 0; i < 16; i++) {
    c.rotate(turn / 16);
    diamond(c, 0, 0.57, 0.126, i % 2 ? 0.24 : 0.38, i % 2 ? '#36a095' : '#efa55e');
    diamond(c, 0, 0.62, 0.046, 0.129, '#8c3439');
    if (!(i % 2)) diamond(c, 0, 0.19, 0.088, 0.19, '#f9d798');
  }
  c.restore();
}

// Weave the dance carpet and the six seating areas into the existing atlas.
// This leaves the avatars' foot rings visible and frees the old tile geometry.
export function palaceCarpet(c: Brush, tables: TableSpot[]) {
  c.save();
  c.translate(0, -5.41);
  c.fillStyle = '#351c30';
  c.fillRect(-3.78, -1.7, 7.56, 3.41);
  for (const [i, colour] of ['#d99452', '#482433', '#e4b373', '#792333'].entries()) {
    const inset = [0, 0.055, 0.215, 0.25][i];
    c.fillStyle = colour;
    c.fillRect(-3.71 + inset, -1.65 + inset, 7.42 - 2 * inset, 3.3 - 2 * inset);
  }
  for (const s of [-1, 1]) {
    for (let i = -17; i <= 17; i++)
      diamond(c, i * 0.202, s * 1.512, 0.087, 0.061, i % 2 ? '#ecb465' : '#43ada6');
    for (let i = -6; i <= 6; i++) diamond(c, s * 3.57, i * 0.21, 0.061, 0.087, '#f2b365');
    for (const end of [-1, 1]) flower(c, s * 2.99, end * 0.92, 0.36);
    diamond(c, s * 1.9, 0, 1.28, 1.31, '#c57642');
    diamond(c, s * 1.9, 0, 1.17, 1.2, '#173948');
    flower(c, s * 1.9, 0, 0.805);
  }
  diamond(c, 0, 0, 1.55, 1.41, '#f0aa62');
  diamond(c, 0, 0, 1.43, 1.34, '#42213b');
  flower(c, 0, 0, 1.015);
  for (let i = 0; i < 65; i++) {
    c.fillStyle = i % 2 ? '#ffcf8e0e' : '#170f2515';
    c.fillRect(-3.71, i * 0.05 - 1.63, 7.42, 0.024);
  }
  c.restore();
  for (const [i, table] of tables.entries()) {
    const { x, z } = table;
    const shade = c.createRadialGradient(x - 0.11, z - 0.08, 0.52, x, z, 2.45);
    shade.addColorStop(0, '#190f23');
    shade.addColorStop(0.56, silk[i % 3]);
    shade.addColorStop(1, '#29182a');
    c.save();
    c.translate(x, z);
    const outline = (r: number) => {
      const shape = rugShape(i);
      c.beginPath();
      if (!shape) c.arc(0, 0, r, 0, turn);
      else {
        // An eight-pointed star, or a six-sided kilim.
        const points = shape === 1 ? 16 : 6;
        for (let j = 0; j < points; j++) {
          const reach = shape === 1 && j % 2 ? r * 0.87 : r * (shape === 1 ? 1.07 : 1.1);
          const a = (j * turn) / points;
          c.lineTo(reach * Math.sin(a), reach * Math.cos(a));
        }
        c.closePath();
      }
    };
    c.fillStyle = '#1d101faa';
    outline(2.56);
    c.fill();
    c.translate(-x, -z);
    c.fillStyle = shade;
    c.translate(x, z);
    outline(2.45);
    c.translate(-x, -z);
    c.fill();
    c.translate(x, z);
    for (const [r, ink, width] of [
      [2.32, '#e8b76a', 0.05],
      [2.22, '#bc734f', 0.03],
      [1.42, '#e8b76a88', 0.03],
    ] as const) {
      c.strokeStyle = ink;
      c.lineWidth = width;
      outline(r);
      c.stroke();
    }
    const knots = rugShape(i) === 2 ? 36 : 48;
    for (let j = 0; j < knots; j++) {
      c.rotate(turn / knots);
      diamond(c, 0, 1.98, 0.1, 0.13, j % 2 ? '#bc734f' : '#e8b76a');
    }
    c.restore();
    for (const p of table.seats) {
      const contact = c.createRadialGradient(p.x, p.z, 0.23, p.x + 0.11, p.z + 0.11, 0.72);
      contact.addColorStop(0, '#0c0817fa');
      contact.addColorStop(1, '#10091e00');
      c.fillStyle = contact;
      c.fillRect(p.x - 0.65, p.z - 0.65, 1.55, 1.55);
    }
  }
}
