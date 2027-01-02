import * as T from 'three';
import { createActors, type ActorPose } from './actors';
import { createWeapon } from './weapon';
import { buildTown } from './town';
import { pavement } from './pavement';
import { embers } from './embers';
import { stations } from './map';
import type { World } from './model';
import { guns } from './loadout';

function kiosks(scene: T.Scene) {
  const slab = new T.BoxGeometry();
  const paint = new T.MeshPhongMaterial({ color: 0x394449 });
  const metal = new T.MeshPhongMaterial({ color: 0x161a21 });
  const trim = new T.MeshBasicMaterial({ color: 0xffb35f });
  const door = new T.Group();
  for (const station of stations) {
    const { id, x, z } = station;
    const group = id === 'gate' ? door : new T.Group();
    const width = id === 'gate' ? 2.75 : 1.28;
    const box = (material: T.Material, y: number, w: number, h: number, depth: number, d = 0) => {
      const part = new T.Mesh(slab, material);
      part.scale.set(w, h, depth);
      part.position.set(0, y, d);
      group.add(part);
    };
    group.position.set(x, 'y' in station ? station.y : 0, z);
    if (id !== 'perk' && id !== 'gate') group.scale.z = 0.54;
    group.rotation.y = id === 'perk' ? 0 : id === 'ammo' ? Math.PI / 2 : -Math.PI / 2;
    box(paint, 1, width, 2, 0.42);
    box(metal, 0.97, width - 0.09, 1.67, 0.06, 0.23);
    box(trim, 1.92, width, 0.047, 0.47);
    box(trim, 0.11, width, 0.047, 0.47);
    if (id === 'gate') {
      for (let i = 0; i < 7; i++) box(paint, 0.27 + i * 0.19, width, 0.105, 0.12, 0.28);
    } else {
      box(paint, 0.83, width, 0.18, 0.74);
      box(trim, 1.16, 0.77, 0.06, 0.11, 0.28);
      box(metal, 0.49, width - 0.28, 0.44, 0.19, 0.28);
    }
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 128;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#171c21';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = id === 'forge' ? '#8ffff0' : '#ffcc83';
    c.font = 'bold 84px sans-serif';
    c.textAlign = 'center';
    c.fillText(
      { forge: 'FORGE', ammo: 'AMMO', perk: 'ARMOUR', gate: 'ROOFTOP', shotgun: 'SHOTGUN' }[id],
      256,
      92,
      478,
    );
    const map = new T.CanvasTexture(cv);
    map.colorSpace = T.SRGBColorSpace;
    box(new T.MeshBasicMaterial({ map }), 1.61, width - 0.06, 0.34, 0.12, 0.31);
    scene.add(group);
  }
  return door;
}

export function createView(canvas: HTMLCanvasElement, still: boolean) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  const scene = new T.Scene(),
    hands = new T.Scene();
  const cam = new T.PerspectiveCamera(69, 1, 0.035, 145),
    armCam = new T.PerspectiveCamera(69, 1, 0.025, 3);
  scene.fog = new T.FogExp2(0x422f37, 0.032);
  scene.background = new T.Color(0x422c35);
  function lights(s: T.Scene) {
    const key = new T.DirectionalLight(0xffd3b1, 1.31);
    key.position.set(-4, 7, 2);
    s.add(new T.HemisphereLight(0xadc8ff, 0x825f65, 1.14), key);
  }
  lights(scene);
  lights(hands);
  hands.add(armCam);
  pavement(scene);
  buildTown(scene);
  const gate = kiosks(scene),
    vfx = embers(scene),
    actors = createActors(scene),
    weapon = createWeapon(armCam);
  let scale = 1,
    lastWalk = 0,
    lastShot = 0,
    kick = 0,
    zoom = 0,
    base = 0,
    speed = 0,
    average = 0,
    samples = 0;

  function resize() {
    const width = canvas.clientWidth || 1,
      height = canvas.clientHeight || 1;
    const ratio = Math.min(1.75, devicePixelRatio, Math.sqrt(1700000 / (width * height))) * scale;
    renderer.setSize(
      Math.max(1, Math.floor(width * ratio)),
      Math.max(1, Math.floor(height * ratio)),
      false,
    );
    cam.aspect = armCam.aspect = width / height;
    armCam.updateProjectionMatrix();
    cam.updateProjectionMatrix();
  }
  resize();
  function draw(
    w: World,
    seat: number,
    dt: number,
    yaw: number,
    pitch: number,
    aim = false,
    preview = false,
  ) {
    const p = w.players[seat];
    if (dt > 0 && dt < 0.11 && !preview) {
      average += dt;
      if (++samples === 90) {
        const next = Math.min(
          1,
          Math.max(0.62, scale + (average > 2.12 ? -0.12 : average < 1.66 ? 0.06 : 0)),
        );
        if (scale !== next) {
          scale = next;
          resize();
        }
        average = samples = 0;
      }
    }
    if (w.time === 0) {
      lastShot = p.shots;
      lastWalk = p.walk;
      base = p.y;
      zoom = kick = speed = 0;
    }
    kick = lastShot < p.shots ? 1 : Math.max(0, kick - dt * 10);
    lastShot = p.shots;
    zoom += (Number(aim) - zoom) * Math.min(1, dt * 16);
    base = Math.max(p.y, base - dt * 9);
    speed +=
      (Math.min(1, Math.abs(p.walk - lastWalk) / (dt * 4 || 1)) - speed) * Math.min(1, dt * 13);
    lastWalk = p.walk;
    cam.fov = 69 - zoom * 19;
    cam.updateProjectionMatrix();
    cam.position.set(
      p.x,
      base + (p.hp ? 1.58 : 0.55) + (still ? 0 : 0.024 * Math.sin(p.walk * 4.3) * speed),
      p.z,
    );
    cam.rotation.set(pitch + (still ? 0 : kick * 0.012), -yaw, 0, 'YXZ');
    gate.visible = !w.gate;
    vfx(w.time, still, kick, cam);
    const figures: ActorPose[] = w.zombies.map((b) => ({
      ...b,
      attack: Math.max(0, b.attack / 0.72),
      hit: b.hit * 5,
      ally: false,
    }));
    for (const q of w.players)
      if (q !== p)
        figures.push({ ...q, hit: q.hit * 2, attack: 0, fall: q.hp ? 0 : 0.85, ally: true });
    actors(figures, w.time);
    weapon({
      gun: p.gun,
      upgraded: p.upgraded,
      kick: still ? 0 : kick,
      reload: p.reload ? 1 - p.reload / guns[p.gun].reload : 0,
      aim: zoom,
      time: w.time,
      walk: p.walk,
      speed: still ? 0 : speed,
    });
    renderer.autoClear = true;
    renderer.render(scene, cam);
    if (!preview && p.hp) {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(hands, armCam);
    }
  }
  function dispose() {
    const materials = new Set<T.Material>(),
      buffers = new Set<T.BufferGeometry>();
    for (const s of [scene, hands])
      s.traverse((obj) => {
        if (obj instanceof T.InstancedMesh) obj.dispose();
        if (obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Sprite) {
          buffers.add(obj.geometry);
          for (const m of [obj.material].flat()) materials.add(m);
        }
      });
    for (const m of materials) {
      for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
      m.dispose();
    }
    for (const b of buffers) b.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { draw, resize, dispose };
}
