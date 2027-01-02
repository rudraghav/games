import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Scene,
} from 'three';
import { Kit } from '../arcade-kit/scenery-kit';

type Surface =
  | 'cracks'
  | 'brick'
  | 'board'
  | 'shutter'
  | 'glass'
  | 'dial'
  | 'soot'
  | 'halo'
  | 'shade'
  | `sign:${string}`;
const size = 384;

// Canvas artwork is painted once, in metres on the large walls. Keep these maps out
// of the distant scenery atlas so the mortar stays the same size at every doorway.
function paint(surface: Surface) {
  let s = 12;
  const rand = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const canvas = document.createElement('canvas');
  const sign = surface.startsWith('sign:');
  const w = (canvas.width = sign ? 512 : size);
  const h = (canvas.height = sign ? 112 : size);
  const c = canvas.getContext('2d')!;
  function rect(fill: string, x: number, y: number, a: number, b: number) {
    c.fillStyle = fill;
    c.fillRect(x, y, a, b);
  }
  if (surface === 'halo' || surface === 'shade') {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, surface === 'shade' ? '#100d17ee' : '#fffadeb0');
    g.addColorStop(0.4, surface === 'shade' ? '#100d17c0' : '#fffade37');
    g.addColorStop(1, '#0000');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  } else if (surface === 'dial') {
    c.translate(w / 2, h / 2);
    c.fillStyle = '#ffd492';
    c.beginPath();
    c.arc(0, 0, 189, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 60; i++) {
      const wide = i % 5 === 0;
      rect('#442317', wide ? -6 : -2, 132 + (wide ? 0 : 27), wide ? 12 : 4, wide ? 44 : 17);
      c.rotate(Math.PI / 30);
    }
    c.rotate(-0.83);
    rect('#2d1816', -11, -99, 22, 122);
    c.rotate(2.2);
    rect('#2d1816', -7, -148, 14, 182);
  } else {
    rect('#675a50', 0, 0, w, h);
    if (surface === 'brick') {
      for (let row = 0; row < 24; row++) {
        for (let i = -1; i < 8; i++) {
          const x = i * 48 + 24 * (row % 2),
            y = row * 16;
          rect(`hsl(24 9% ${43 + rand() * 39}%)`, x + 0.8, y + 0.7, 46.4, 14.5);
          rect('#f9f4d953', x + 1, y + 1, 46, 1);
          rect('#1f181890', x, y + 13.8, 48, 2.3);
        }
      }
    } else if (surface === 'board' || surface === 'shutter') {
      const slat = surface === 'shutter',
        step = slat ? 8 : 32;
      for (let y = 0; y < h; y += step) {
        rect(`hsl(31 9% ${55 + rand() * 32}%)`, 0, y, w, step - 1);
        rect('#120d0b9a', 0, y + step - 2, w, 2);
        rect('#ffefdb99', 0, y, w, 1);
        for (let j = 0; j < 130; j++)
          rect('#26171020', rand() * w, y + rand() * step, rand() * 130, rand() * 2);
      }
    } else if (surface === 'glass') {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#53362b');
      g.addColorStop(0.55, '#ffe0a0');
      g.addColorStop(1, '#a33b0d');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 50; i++) rect('#3b1b0c3a', rand() * w, rand() * h, rand() * 60, h);
      for (let i = 0; i < 4; i++) rect('#341c15', 0, (i * h) / 3 - 6, w, 12);
      for (let i = 0; i < 3; i++) rect('#341c15', (i * w) / 2 - 7, 0, 14, h);
    } else if (surface === 'cracks') {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#9b7263');
      g.addColorStop(0.55, '#3a3840');
      g.addColorStop(1, '#100d13');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 14; j++) {
        let x = w * 0.72,
          y = h * 0.41;
        const angle = (j * Math.PI) / 7;
        c.strokeStyle = '#e5d8ce8d';
        c.lineWidth = 0.9 + rand() * 1.9;
        c.beginPath();
        c.moveTo(x, y);
        const n = 2 + rand() * 8;
        for (let i = 0; i < n; i++) {
          x += Math.cos(angle) * 26 + (rand() - 0.5) * 19;
          y += Math.sin(angle) * 28 + (rand() - 0.5) * 23;
          c.lineTo(x, y);
        }
        c.stroke();
      }
    } else if (surface === 'soot') {
      rect('#b0aba3', 0, 0, w, h);
    } else if (sign) {
      const label = surface.slice(5);
      const neon = label === 'TAPROOM';
      rect(neon ? '#38131a' : '#1c2126', 0, 0, w, h);
      c.strokeStyle = neon ? '#ff4c28' : '#c49059';
      c.lineWidth = 3;
      c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = neon ? '#fff0cd' : '#ffdf9c';
      c.font = neon ? '900 90px sans-serif' : 'bold 78px Georgia, serif';
      c.textAlign = 'center';
      c.shadowBlur = neon ? 26 : 6;
      c.shadowColor = '#ff3414';
      if (neon) {
        c.lineWidth = 8;
        c.strokeText(label, w / 2, 89, w - 50);
      }
      c.fillText(label, w / 2, 85, w - 50);
    }
    // Water tracks, soot and paint loss. Fine grain survives on the nearest walls.
    const marks = sign ? 120 : 1000;
    for (let i = 0; i < marks; i++) {
      const x = rand() * w,
        y = rand() * h;
      rect('#20171513', x, y, rand() * 12, rand() * h * 0.35);
      rect('#dfd3c040', x, y, rand() * 6, rand() * 3);
    }
    if (!sign && surface !== 'glass') {
      for (let i = 0; i < 145; i++) {
        const x = rand() * w,
          y = rand() * h,
          r = rand() ** 2 * 48 + 3;
        const spot = c.createRadialGradient(x, y, 0, x, y, r);
        spot.addColorStop(0, '#100b1091');
        spot.addColorStop(1, '#140e1a00');
        c.fillStyle = spot;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    const pixels = c.getImageData(0, 0, w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = (rand() - 0.5) * (sign ? 23 : 62);
      for (let j = 0; j < 3; j++) pixels.data[i + j] += n;
    }
    c.putImageData(pixels, 0, 0);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

type Panels = { position: number[]; uv: number[]; color: number[]; index: number[] };

// All static 3D trim shares Last Local's two batches. Flat weathered artwork
// gets a single batch per texture, independent of window and building count.
export class Town extends Kit {
  private panels = new Map<Surface, Panels>();
  private basis = new Matrix4();
  private seed = 17;
  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  at(x = 0, z = 0, yaw = 0, y = 0) {
    this.place(x, z, 4, 2.4, 1, yaw, y);
    this.basis.makeRotationY(yaw).setPosition(x, y, z);
  }
  face(
    surface: Surface,
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw = 0,
    flat = false,
  ) {
    let batch = this.panels.get(surface);
    if (!batch) {
      batch = { position: [], uv: [], color: [], index: [] };
      this.panels.set(surface, batch);
    }
    const base = batch.position.length / 3;
    const mat = new Matrix4().makeRotationY(yaw).setPosition(x, y, z).premultiply(this.basis);
    const repeat = ['brick', 'board', 'shutter', 'soot'].includes(surface);
    const uvW = repeat ? w / 3.3 : 1,
      uvH = repeat ? h / 3.3 : 1;
    const col = new Color(tint);
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const p = new Vector3(
        (u - 0.5) * w,
        flat ? 0 : (v - 0.5) * h,
        flat ? (0.5 - v) * h : 0,
      ).applyMatrix4(mat);
      batch.position.push(p.x, p.y, p.z);
      batch.uv.push(u * uvW, v * uvH);
      const ao = repeat && !flat && p.y < 0.16 ? 0.4 : 1;
      batch.color.push(col.r * ao, col.g * ao, col.b * ao);
    }
    batch.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  shadow(x: number, z: number, w: number, d: number, y = 0.015) {
    this.face('shade', 0xffffff, x, y, z, w, d, 0, true);
  }
  finishTown(scene: Scene) {
    this.flush(scene);
    for (const [surface, b] of this.panels) {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(b.position, 3));
      geo.setAttribute('uv', new Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('color', new Float32BufferAttribute(b.color, 3));
      geo.setIndex(b.index);
      geo.computeVertexNormals();
      const opts = { map: paint(surface), vertexColors: true };
      const mat =
        surface === 'halo' || surface === 'shade'
          ? new MeshBasicMaterial({
              ...opts,
              transparent: true,
              depthWrite: false,
              ...(surface === 'halo' ? { blending: AdditiveBlending } : {}),
            })
          : surface.startsWith('sign:') || surface === 'glass' || surface === 'dial'
            ? new MeshBasicMaterial({
                ...opts,
                toneMapped: false,
                alphaTest: surface === 'dial' ? 0.45 : 0,
              })
            : new MeshLambertMaterial(opts);
      mat.addEventListener('dispose', () => opts.map.dispose());
      const mesh = new Mesh(geo, mat);
      mesh.name = 'Cinder Cross · ' + surface;
      scene.add(mesh);
    }
  }
}
