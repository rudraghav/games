import * as THREE from 'three';
import { reflectedLayer, type FloorReflection } from './FloorReflection';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { studioSky, showroomSky, type LightRig } from './Softbox';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export type RoomPreset = 'workshop' | 'studio' | 'night';
export type PropKind = 'toolbox' | 'tyres' | 'workbench' | 'lift' | 'sign' | 'lamp' | 'cabinet';
export type RoomProp = {
  id: string;
  kind: PropKind;
  x: number;
  z: number;
  rotation: number;
  color: string;
};
export type RoomSpec = {
  preset: RoomPreset;
  wall: string;
  floor: string;
  light: string;
  intensity: number;
  lightRig: LightRig;
  lightAngle: number;
  reflection: number;
  reflectionBlur: number;
  props: RoomProp[];
};

export function roomPreset(preset: RoomPreset): RoomSpec {
  if (preset === 'studio') {
    return {
      preset,
      wall: '#d2d5da',
      floor: '#b7bec7',
      light: '#fffaf0',
      intensity: 1,
      lightRig: 'Softbox',
      lightAngle: 0,
      reflection: 26,
      reflectionBlur: 58,
      props: [],
    };
  }
  const night = preset === 'night';
  const props: RoomProp[] = [
    {
      id: 'cart',
      kind: 'toolbox',
      x: 4.1,
      z: -2.65,
      rotation: -0.52,
      color: night ? '#3b53d0' : '#e3510f',
    },
    { id: 'racks', kind: 'tyres', x: 8.6, z: -7.75, rotation: -0.5, color: '#a6a7a5' },
    { id: 'bench', kind: 'workbench', x: -4.2, z: -8.15, rotation: 0.1, color: '#404246' },
    { id: 'locker', kind: 'cabinet', x: 9.4, z: 4.9, rotation: -Math.PI / 2, color: '#37404c' },
    {
      id: 'pit',
      kind: 'lift',
      x: -7.35,
      z: 5.9,
      rotation: 0,
      color: night ? '#2850ca' : '#cf3f0d',
    },
    {
      id: 'stand',
      kind: 'lamp',
      x: 7.7,
      z: -7.42,
      rotation: -0.3,
      color: night ? '#ff5276' : '#ffbd69',
    },
  ];
  return {
    preset,
    wall: night ? '#3e475c' : '#74787e',
    floor: night ? '#525976' : '#8e98a9',
    light: night ? '#65c8ff' : '#ffca91',
    intensity: 1,
    lightRig: night ? 'Strip lights' : 'Showroom',
    lightAngle: 0,
    reflection: night ? 47 : 33,
    reflectionBlur: night ? 38 : 54,
    props,
  };
}

export const defaultRoom = roomPreset('workshop');

type Paint = THREE.ColorRepresentation;
const half = Math.PI / 2;
const charcoal = '#1c1e22';
const graphite = '#353940';
const steel = '#90959c';
const silver = '#d9d9d7';
const rubber = '#151619';
const warm = '#e48d47';

// Keep a renderer's large maps warm during a burst of room edits. The renderer
// builds its PMREM once per HDR texture and releases it when that texture dies.
type Surface = {
  texture: THREE.Texture;
  listeners: Set<() => void>;
  eviction?: ReturnType<typeof setTimeout>;
};
const libraries = new WeakMap<THREE.WebGLRenderer, Map<string, Surface>>();

function acquire(
  renderer: THREE.WebGLRenderer,
  name: string,
  ready: () => void,
  release: Array<() => void>,
  setup: (texture: THREE.Texture) => void,
  paint?: () => THREE.Texture,
) {
  let library = libraries.get(renderer);
  if (!library) {
    library = new Map();
    libraries.set(renderer, library);
  }
  let surface = library.get(name);
  if (!surface) {
    const url = import.meta.env.BASE_URL + 'scene/' + name;
    const listeners = new Set<() => void>();
    const update = () => listeners.forEach((listener) => listener());
    const texture = paint
      ? paint()
      : name.endsWith('.hdr')
        ? new HDRLoader().load(url, update)
        : new THREE.TextureLoader().load(url, update);
    setup(texture);
    surface = { texture, listeners };
    library.set(name, surface);
  }
  const active = surface;
  clearTimeout(active.eviction);
  active.listeners.add(ready);
  release.push(() => {
    active.listeners.delete(ready);
    if (active.listeners.size === 0) {
      active.eviction = setTimeout(() => {
        library.delete(name);
        active.texture.dispose();
      }, 400);
    }
  });
  return surface.texture;
}

function paintTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function radialFade() {
  return paintTexture(128, 128, (ctx) => {
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.29, 'rgba(255,255,255,.57)');
    glow.addColorStop(0.59, 'rgba(255,255,255,.19)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
  });
}

// Original screen-printed triptych. A common horizon ties the three panels
// together, with a different route and sun in each.
function trackPrints() {
  return paintTexture(1536, 768, (ctx) => {
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(i * 512, 0);
      ctx.beginPath();
      ctx.rect(0, 0, 512, 768);
      ctx.clip();
      ctx.fillStyle = '#221f1a';
      ctx.fillRect(0, 0, 512, 768);
      ctx.fillStyle = '#dec39d';
      ctx.fillRect(24, 24, 464, 720);
      ctx.beginPath();
      ctx.rect(35, 36, 442, 690);
      ctx.clip();
      ctx.fillStyle = ['#c9ae86', '#d75f30', '#718791'][i];
      ctx.fillRect(0, 0, 512, 768);
      ctx.fillStyle = i === 0 ? '#ef6b32' : '#ffdc9c';
      ctx.beginPath();
      ctx.arc([325, 175, 285][i], 224, 120, 0, Math.PI * 2);
      ctx.fill();
      for (let j = 0; j < 5; j++) {
        ctx.fillStyle = ['#c38e66', '#9e6946', '#735041', '#41312c', '#211e20'][j];
        ctx.beginPath();
        ctx.moveTo(0, 820);
        for (let k = 0; k <= 12; k++) {
          ctx.lineTo(
            k * 44,
            290 + 51 * j + Math.sin(i * 8 + k + j) * 23 + Math.cos(i + j + k * 0.4) * 50,
          );
        }
        ctx.lineTo(512, 820);
        ctx.fill();
      }
      for (const [width, col] of [
        [156, '#dfbe85'],
        [142, '#2c2927'],
        [3, '#d0b799'],
      ] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo([40, 430, 160][i], 850);
        ctx.bezierCurveTo(220, 520, 620 - i * 230, 680, 250, 510);
        ctx.stroke();
      }
      ctx.fillStyle = '#282326';
      ctx.beginPath();
      ctx.moveTo(20, 438);
      ctx.lineTo(25, 240);
      ctx.lineTo(455, 340);
      ctx.lineTo(480, 486);
      ctx.fill();
      ctx.font = 'italic 900 64px sans-serif';
      ctx.fillStyle = '#f3dcb1';
      ctx.fillText(['ALPINE', 'COAST', 'TOKYO'][i], 54, 115);
      ctx.restore();
    }
  });
}

function bayMark(sign: boolean) {
  return paintTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#f1e7d7';
    ctx.font = '900 405px sans-serif';
    ctx.textAlign = 'center';
    ctx.scale(0.88, 1.2);
    ctx.fillText('06', 290, 344);
    if (sign) {
      ctx.fillStyle = '#ff6b18';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(50 + i * 52, 33);
        ctx.lineTo(82 + i * 52, 33);
        ctx.lineTo(63 + i * 52, 69);
        ctx.lineTo(31 + i * 52, 69);
        ctx.fill();
      }
    }
  });
}

export function buildRoom(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  spec: RoomSpec,
  mirror: FloorReflection,
  deckLength = 5.7,
): () => void {
  const studio = spec.preset === 'studio';
  const night = spec.preset === 'night';
  const intensity = THREE.MathUtils.clamp(spec.intensity, 0.2, 2);
  const group = new THREE.Group();
  group.name = 'Bay 06';
  scene.add(group);

  const release: Array<() => void> = [];
  const owned = new Set<{ dispose: () => void }>();
  function own<T extends { dispose: () => void }>(value: T) {
    owned.add(value);
    return value;
  }
  const before = {
    render: scene.onBeforeRender,
    environment: scene.environment,
    background: scene.background,
    intensity: scene.environmentIntensity,
    rotation: scene.environmentRotation.clone(),
  };
  function invalidate() {
    // HDRLoader starts out with a blank 1 x 1 texture. Do not let Three cache
    // that placeholder as the finished lighting environment.
    if (sky.version > 0) setSky();
    scene.userData.invalidate?.();
  }
  function map(name: string, setup: (texture: THREE.Texture) => void) {
    return acquire(renderer, name, invalidate, release, setup);
  }
  function art(name: string, paint: () => THREE.Texture) {
    return acquire(renderer, name, invalidate, release, () => undefined, paint);
  }
  const rig = spec.lightRig;
  const original = rig === 'Original';
  const showroom = rig === 'Showroom';
  const panorama = studio ? 'studio_small_09_1k.hdr' : 'industrial_workshop_foundry_1k.hdr';
  const sky =
    original || showroom
      ? map(panorama, (texture) => {
          texture.mapping = THREE.EquirectangularReflectionMapping;
        })
      : art('reflection/' + rig, () => studioSky(rig));
  let combined: THREE.Texture | undefined;
  function setSky() {
    scene.environment = showroom
      ? (combined ??= art('reflection/Showroom/' + panorama, () => showroomSky(sky)))
      : sky;
  }
  if (sky.version > 0) setSky();
  else scene.environment = null;
  scene.environmentIntensity = (studio ? 1.05 : night ? 0.52 : 0.88) * intensity;
  scene.environmentRotation.set(0, original || showroom ? (studio ? 1.1 : -0.62) : 0, 0);
  scene.background = new THREE.Color(studio ? spec.wall : night ? '#0b0f23' : '#28262a');

  const cool = night ? '#72b6ff' : studio ? '#ecf1ff' : '#bdcffa';
  const accent = night ? '#ff4178' : spec.light;
  const lamp = new THREE.Color(spec.light).multiplyScalar(2.6 * intensity);
  const strip = new THREE.Color(spec.light)
    .lerp(new THREE.Color('white'), studio ? 0.9 : 0.55)
    .multiplyScalar(4 * intensity);
  const rimColor = new THREE.Color(accent).multiplyScalar(3 * intensity);
  const light = (x: number, y: number, z: number, color: Paint, power: number) => {
    const l = own(new THREE.DirectionalLight(color, power * intensity * (original ? 1 : 0.76)));
    l.position.set(x, y, z);
    group.add(l);
    return l;
  };
  group.add(
    own(
      new THREE.HemisphereLight(
        cool,
        studio ? '#939698' : '#524443',
        intensity * (night ? 0.22 : 0.39) * (original ? 1 : 0.58),
      ),
    ),
  );
  const key = light(
    -4,
    6,
    4,
    studio ? '#ffffff' : night ? '#b6d6ff' : '#fff5e4',
    studio ? 1.25 : night ? 0.72 : 1.12,
  );
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -6.25,
    right: 6.25,
    top: 6.25,
    bottom: -6.25,
    near: 0.15,
    far: 20,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00028;
  key.shadow.normalBias = 0.009;
  key.shadow.radius = 3.3;
  // Strip lights keep a broad specular image across curved glass and clearcoat.
  if (!('LTC_FLOAT_1' in THREE.UniformsLib)) RectAreaLightUniformsLib.init();
  for (const side of [-1, 1]) {
    const softbox = own(
      new THREE.RectAreaLight(
        side < 0 ? cool : spec.light,
        (studio ? 6.5 : night ? 3.6 : 4.3) * intensity * (original ? 1 : 0.68),
        5.4,
        side < 0 ? 0.46 : 0.32,
      ),
    );
    softbox.position.set(-0.35, 3.25, side * 2.15);
    softbox.lookAt(0, 0.6, 0);
    group.add(softbox);
  }
  light(3, 2.6, -5, night ? accent : cool, night ? 1.4 : 0.92);
  light(-4, 1.6, -4, spec.light, night ? 0.8 : 0.55);

  const solid = own(new THREE.MeshStandardMaterial({ metalness: 0.18, roughness: 0.65 }));
  const deck = mirror.coat(own(solid.clone()));
  const metal = own(new THREE.MeshStandardMaterial({ metalness: 0.8, roughness: 0.3 }));
  const lit = own(new THREE.MeshBasicMaterial());
  const glowMap = art('glow', radialFade);
  const haze = own(
    new THREE.MeshBasicMaterial({
      map: glowMap,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.47,
    }),
  );
  const shade = own(
    new THREE.MeshBasicMaterial({
      map: glowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.87,
    }),
  );
  const shapes = {
    cube: own(new THREE.BoxGeometry()),
    plane: own(new THREE.PlaneGeometry()),
    rod: own(new THREE.CylinderGeometry(0.5, 0.5, 1, 24)),
    hoop: own(new THREE.TorusGeometry(0.405, 0.095, 8, 32)),
    bead: own(new THREE.TorusGeometry(0.48, 0.02, 6, 32)),
  };
  type Shape = keyof typeof shapes;
  const transform = new THREE.Object3D();
  // One instanced draw per finish and geometry in a selectable group. The
  // group owns its transform, so hit tests and drag previews move all parts.
  function kit(parent: THREE.Group) {
    const batches = new Map<
      string,
      { shape: Shape; finish: THREE.Material; poses: THREE.Matrix4[]; colors: THREE.Color[] }
    >();
    function part(
      shape: Shape,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: Paint,
      finish: THREE.Material = solid,
      rx = 0,
      ry = 0,
      rz = 0,
    ) {
      const key = shape + finish.id;
      let batch = batches.get(key);
      if (!batch) {
        batch = { shape, finish, poses: [], colors: [] };
        batches.set(key, batch);
      }
      transform.position.set(x, y, z);
      transform.rotation.set(rx, ry, rz, 'YXZ');
      transform.scale.set(w, h, d);
      transform.updateMatrix();
      batch.poses.push(transform.matrix.clone());
      batch.colors.push(new THREE.Color(color));
    }
    const box = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: Paint,
      finish: THREE.Material = solid,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => {
      part('cube', x, y, z, w, h, d, color, finish, rx, ry, rz);
    };
    const panel = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      color: Paint,
      finish: THREE.Material,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => {
      part('plane', x, y, z, w, h, 1, color, finish, rx, ry, rz);
    };
    function bake() {
      for (const { shape, finish, poses, colors } of batches.values()) {
        const mesh = own(new THREE.InstancedMesh(shapes[shape], finish, poses.length));
        poses.forEach((pose, i) => {
          mesh.setMatrixAt(i, pose);
          mesh.setColorAt(i, colors[i]);
        });
        if (parent.userData.propId && finish !== shade && finish !== haze) {
          mesh.userData.propId = parent.userData.propId;
          mesh.layers.enable(reflectedLayer);
        } else {
          // Keep a prop's glow and floor shadow out of selection bounds.
          // Frustum culling still uses the full bounding sphere.
          if (parent.userData.propId) mesh.boundingBox = new THREE.Box3();
          mesh.raycast = () => undefined;
        }
        mesh.receiveShadow =
          finish === floor || finish === deck || finish === solid || finish === metal;
        parent.add(mesh);
      }
    }
    return { part, box, panel, bake };
  }
  const { box, part, panel, bake } = kit(group);
  function tiling(name: string, x: number, y: number, srgb: boolean) {
    return map(name, (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(x, y);
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    });
  }
  const floor = own(
    new THREE.MeshStandardMaterial({
      map: studio ? null : tiling('garage_floor_diff_1k.jpg', 5, 5, true),
      roughnessMap: studio ? null : tiling('garage_floor_rough_1k.jpg', 5, 5, false),
      normalMap: studio ? null : tiling('garage_floor_nor_gl_1k.jpg', 5, 5, false),
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: studio ? 0.42 : 0.73,
      metalness: studio ? 0.1 : 0.28,
    }),
  );
  mirror.coat(floor);
  const wall = own(
    new THREE.MeshStandardMaterial({
      map: studio ? null : tiling('concrete_slab_wall_02_diff_1k.jpg', 5, 1.5, true),
      roughness: 0.87,
      metalness: 0.05,
    }),
  );
  // The empty studio is a continuous cyclorama. A furnished room keeps
  // its rectangular perimeter for props positioned against the walls.
  const sweep = studio && spec.props.length === 0;
  if (sweep) {
    const profile = [new THREE.Vector2(0, 0), new THREE.Vector2(5.4, 0)];
    for (let i = 1; i <= 32; i++) {
      const a = (i * half) / 32;
      profile.push(new THREE.Vector2(5.4 + 3.6 * Math.sin(a), 3.6 * (1 - Math.cos(a))));
    }
    profile.push(new THREE.Vector2(9, 14));
    const shell = own(new THREE.LatheGeometry(profile.reverse(), 112));
    const colors = [];
    const base = new THREE.Color(spec.floor);
    const top = new THREE.Color(spec.wall);
    const p = shell.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const h = p.getY(i);
      const tone = base.clone().lerp(top, THREE.MathUtils.smoothstep(h, 0, 3.6));
      tone.multiplyScalar(1 - 0.51 * THREE.MathUtils.smoothstep(h, 0, 6));
      colors.push(tone.r, tone.g, tone.b);
    }
    shell.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const finish = own(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.67, metalness: 0.06 }),
    );
    const cove = new THREE.Mesh(shell, mirror.coat(finish));
    cove.receiveShadow = true;
    cove.raycast = () => undefined;
    group.add(cove);
  } else {
    panel(0, studio ? 0 : -0.046, 0.5, 20.1, 19.1, spec.floor, floor, -half);
    panel(0, 2.9, -9, 20, 5.9, spec.wall, wall);
    panel(0, 2.9, 10, 20, 5.9, spec.wall, wall, 0, Math.PI);
    for (const side of [-1, 1]) {
      panel(side * 10, 2.9, 0.5, 19, 5.9, spec.wall, wall, 0, -side * half);
    }
    panel(0, 5.8, 0.5, 20, 19, studio ? spec.wall : '#161819', solid, half);
  }
  // The edge light sits just below the tyre plane. Y=0 is reserved for
  // the renderer's contact shadows and the vehicles.
  if (!studio) {
    for (let i = -3; i <= 3; i++) {
      box(i * 2.8, -0.045, 0.5, 0.012, 0.002, 19, charcoal);
      box(0, -0.045, i * 2.8, 20, 0.002, 0.012, charcoal);
    }
    const edge = deckLength / 2 - 0.11;
    box(0, -0.03, 0, deckLength, 0.056, 2.9, graphite, metal);
    box(0, -0.003, 0, deckLength - 0.14, 0.004, 2.76, '#34363a', deck);
    for (const side of [-1, 1]) {
      box(side * edge, -0.001, 0, 0.017, 0.001, 2.584, lamp, lit);
      box(0, -0.001, side * 1.29, deckLength - 0.21, 0.001, 0.017, lamp, lit);
      panel(0, -0.0004, side * 1.29, deckLength + 1.3, 0.16, spec.light, haze, -half);
      panel(side * edge, -0.0004, 0, 0.17, 3.45, spec.light, haze, -half);
      panel(0, -0.039, side * 1.44, deckLength + 2.3, 0.5, 'black', shade, -half);
    }
  } else if (!sweep) {
    // A quarter-round cove hides the wall / floor join from the turntable.
    for (const [x, z, ry] of [
      [0, -9, 0],
      [0, 10, Math.PI],
      [-10, 0.5, half],
      [10, 0.5, -half],
    ]) {
      const r = 1;
      for (let i = 0; i < 16; i++) {
        const a = ((i + 0.5) * half) / 16;
        const distance = r * (1 - Math.sin(a));
        const color = new THREE.Color(spec.floor).lerp(new THREE.Color(spec.wall), i / 15);
        panel(
          x + Math.sin(ry) * distance,
          r * (1 - Math.cos(a)),
          z + Math.cos(ry) * distance,
          ry === 0 || ry === Math.PI ? 20 : 19,
          0.101,
          color,
          solid,
          a - half,
          ry,
        );
      }
    }
    for (const side of [-1, 1]) {
      panel(side * 9.95, 2.6, 0.5, 6.5, 3.5, strip, lit, 0, -side * half);
    }
    panel(0, 5.6, 0, 8.6, 4.8, strip, lit, half);
  }

  function rim(x: number, y: number, z: number, spokes: number, color: Paint) {
    part('rod', x, y, z, 0.63, 0.19, 0.63, rubber, solid, half);
    part('hoop', x, y, z + 0.055, 0.635, 0.635, 0.8, charcoal);
    part('bead', x, y, z + 0.121, 0.51, 0.51, 0.9, color, metal);
    for (let k = 0; k < spokes; k++) {
      const a = (k * Math.PI * 2) / spokes;
      box(
        x + 0.14 * Math.cos(a),
        y + 0.14 * Math.sin(a),
        z + 0.115,
        0.218,
        spokes === 5 ? 0.04 : 0.018,
        0.032,
        color,
        metal,
        0,
        0,
        a + 0.13,
      );
    }
    part('rod', x, y, z + 0.129, 0.116, 0.035, 0.116, color, metal, half);
    part('rod', x, y, z + 0.15, 0.061, 0.016, 0.061, graphite, metal, half);
  }

  if (!studio) {
    const city = map('shanghai_bund_1k.hdr', (tex) => {
      // Frame the Pudong skyline through the steel casements.
      tex.offset.set(0.4, 0.47);
      tex.repeat.set(0.39, 0.17);
    });
    const dusk = own(new THREE.MeshBasicMaterial({ map: city }));
    const glazing = new THREE.Color(night ? '#759bfc' : '#88b7fa').multiplyScalar(
      night ? 0.65 : 1.42,
    );
    panel(-2.4, 2.59, -8.968, 14.2, 4.96, glazing, dusk);
    for (let i = 0; i <= 20; i++) {
      const x = -9.5 + i * 0.71;
      box(x, 2.58, -8.917, i % 5 === 0 ? 0.142 : 0.039, 5.04, 0.084, charcoal, metal);
    }
    for (let i = 0; i <= 7; i++) {
      box(-2.4, 0.12 + i * 0.705, -8.912, 14.28, 0.044, 0.085, charcoal, metal);
    }
    box(-2.4, 0.076, -8.867, 14.26, 0.24, 0.27, graphite);
    for (const x of [-9.5, -5.95, -2.4, 1.15, 4.7, 8.04]) {
      box(x, 2.83, -8.815, 0.22, 5.76, 0.31, graphite, metal);
      box(x, 2.83, -8.63, 0.28, 5.76, 0.048, '#484848', metal);
      box(x, 2.52, -8.53, 0.114, 0.42, 0.16, charcoal);
      for (const side of [-1, 1]) {
        box(x, 2.52 + side * 0.211, -8.53, 0.106, 0.015, 0.14, lamp, lit);
        panel(x, 2.52 + side * 0.34, -8.57, 0.33, 1.22, spec.light, haze);
      }
      panel(x, -0.038, -8.25, 0.77, 4.3, spec.light, haze, -half);
    }
    // Second glazed wall faces the roller door for reverse camera angles.
    panel(-9.966, 2.57, 1, 13.4, 4.95, glazing, dusk, 0, half);
    for (let i = 0; i <= 20; i++) {
      box(-9.913, 2.57, -5.7 + i * 0.67, 0.12, 5, i % 5 === 0 ? 0.15 : 0.042, charcoal, metal);
    }
    for (let i = 0; i <= 7; i++) box(-9.92, 0.1 + i * 0.705, 1, 0.13, 0.045, 13.5, charcoal, metal);
    box(-9.84, 0.095, 1, 0.32, 0.26, 13.5, graphite);
    for (const side of [-1, 1]) {
      box(side * 9.94, 0.15, 0.5, 0.11, 0.39, 19, graphite);
      box(side * 9.965, 3.2, 0.5, 0.058, 0.15, 19, night ? '#883759' : '#ad541e');
      for (let i = 0; i < 7; i++) {
        const z = -8.5 + i * 3;
        box(side * 9.83, 2.85, z, 0.3, 5.8, 0.2, graphite, metal);
        box(side * 9.66, 2.85, z, 0.045, 5.8, 0.25, '#484848', metal);
        box(side * 9.59, 2.46, z, 0.155, 0.32, 0.12, charcoal);
        panel(side * 9.53, 2.5, z, 0.52, 1.7, spec.light, haze, 0, -side * half);
        panel(side * 9.2, -0.04, z, 3.5, 1, spec.light, haze, -half);
      }
    }

    // Wall gallery with individual brass picture lights and a slatted-oak liner.
    const prints = own(
      new THREE.MeshStandardMaterial({ map: art('prints', trackPrints), roughness: 0.75 }),
    );
    box(1.14, 2.58, -8.55, 3.76, 5.24, 0.16, '#261d19');
    for (let i = 0; i < 47; i++) {
      box(-0.7 + i * 0.08, 2.58, -8.44, 0.049, 5.2, 0.068, i % 3 ? '#73472c' : '#684125');
    }
    panel(1.14, 2.45, -8.349, 3.27, 1.62, '#fff0de', prints);
    for (let i = 0; i < 3; i++) {
      const x = 0.05 + i * 1.09;
      box(x, 2.45, -8.38, 1.09, 1.62, 0.044, '#151412', solid);
      panel(x, 3.28, -8.26, 1.47, 1.97, spec.light, haze);
      box(x, 3.46, -8.23, 0.73, 0.046, 0.11, steel, metal);
      box(x, 3.435, -8.22, 0.69, 0.016, 0.08, lamp, lit);
      box(x, 3.46, -8.308, 0.045, 0.037, 0.217, graphite, metal);
    }
    function credenza(x: number, w: number, count: number) {
      box(x, 0.414, -8.22, w, 0.86, 0.72, charcoal);
      for (let i = 0; i < count; i++) {
        const u = x - w * 0.5 + ((i + 0.5) * w) / count;
        box(u, 0.447, -7.84, w / count - 0.016, 0.722, 0.054, graphite);
      }
      box(x, 0.891, -8.2, w + 0.06, 0.085, 0.8, '#665147', metal);
      box(x, 0.939, -8.41, w - 0.08, 0.018, 0.028, lamp, lit);
      panel(x, 0.938, -8.29, w * 1.5, 0.72, spec.light, haze, -half);
      panel(x, -0.037, -7.96, w * 1.9, 1.45, 'black', shade, -half);
      panel(x, 0.95, -8.307, w * 1.5, 0.57, spec.light, haze);
    }
    credenza(1.14, 3.75, 6);
    credenza(6.36, 3.23, 5);
    box(6.36, 2.34, -8.7, 3.19, 2.31, 0.12, '#111214');
    for (const side of [-1, 1]) {
      box(6.36 + side * 1.555, 2.34, -8.425, 0.098, 2.4, 0.59, graphite, metal);
    }
    for (const y of [1.28, 2.36, 3.45]) {
      box(6.36, y, -8.42, 3.11, 0.07, 0.585, '#46484d', metal);
      box(6.36, y - 0.045, -8.21, 2.99, 0.021, 0.03, lamp, lit);
    }
    for (let i = 0; i < 6; i++) {
      const x = 5.39 + (i % 3) * 0.97;
      const y = i < 3 ? 2.93 : 1.84;
      rim(
        x,
        y,
        -8.469,
        [10, 7, 5, 14, 6, 9][i],
        ['#c29256', silver, steel, silver, '#ac7f57', steel][i],
      );
      panel(x, y + 0.39, -8.32, 0.91, 0.77, spec.light, haze);
      panel(x, -0.039, -6.98, 0.72, 4.8, spec.light, haze, -half);
    }

    const mark = own(
      new THREE.MeshStandardMaterial({
        map: art('wall-mark', () => bayMark(false)),
        transparent: true,
        depthWrite: false,
        roughness: 0.83,
      }),
    );
    panel(9.03, 2.4, -8.945, 1.48, 1.45, 'white', mark);
    box(9.04, 3.26, -8.96, 1.9, 0.15, 0.055, night ? '#883759' : '#ad541e');
    panel(2.9, 2.3, 9.94, 2.6, 2.6, 'white', mark, 0, Math.PI);
    box(0, 0.18, 9.95, 20, 0.45, 0.1, graphite);
    box(0, 3.67, 9.95, 20, 0.147, 0.05, night ? '#883759' : '#ad541e');
    function shutter(x: number, z: number, angle: number) {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const rail = (
        dx: number,
        y: number,
        dz: number,
        w: number,
        h: number,
        d: number,
        col: Paint,
        finish: THREE.Material = metal,
      ) => box(x + c * dx + s * dz, y, z - s * dx + c * dz, w, h, d, col, finish, 0, angle);
      rail(0, 1.66, 0, 5.13, 3.41, 0.22, charcoal, solid);
      for (let i = 0; i < 31; i++) {
        rail(0, 0.022 + i * 0.102, 0.13, 4.8, 0.088, 0.056, '#3b3e43');
        rail(0, 0.069 + i * 0.102, 0.149, 4.8, 0.008, 0.026, '#595b5e');
      }
      for (const side of [-1, 1]) {
        rail(side * 2.52, 1.68, 0.14, 0.183, 3.5, 0.28, graphite);
        rail(side * 2.405, 1.68, 0.2, 0.034, 3.43, 0.15, steel);
        rail(side * 2.74, 1.21, 0.2, 0.165, 0.38, 0.16, rubber);
        rail(side * 2.74, 1.24, 0.29, 0.106, 0.23, 0.034, accent, lit);
      }
      rail(0, 3.39, 0.1, 5.31, 0.42, 0.51, graphite);
      rail(0, 3.21, 0.33, 4.93, 0.024, 0.065, lamp, lit);
      rail(0, 0.004, 0.179, 4.78, 0.04, 0.035, strip, lit);
      panel(x, 0, z, 5.28, 1.44, spec.light, haze, -half, angle);
    }
    shutter(9.64, -3.37, -half);
    shutter(-3.75, 9.68, Math.PI);

    // Keep the plan view unobstructed when the camera moves above the lights.
    const roof = new THREE.Group();
    group.add(roof);
    scene.onBeforeRender = function (...args) {
      before.render.apply(this, args);
      roof.visible = args[2].matrixWorld.elements[13] < 3.75;
    };
    const roofParts = kit(roof);
    // Steel roof lattice, a return duct, and paired suspended task lights.
    for (let i = 0; i < 8; i++) {
      const z = -8.45 + i * 2.56;
      for (const y of [4.72, 5.5]) {
        roofParts.box(0, y, z, 20, 0.102, 0.146, '#393c40', metal);
        roofParts.box(0, y - 0.062, z, 20, 0.025, 0.202, '#595b5e', metal);
      }
      for (let j = 0; j < 20; j++) {
        roofParts.box(
          -9.5 + j,
          5.11,
          z,
          0.075,
          1.22,
          0.069,
          graphite,
          metal,
          0,
          0,
          j % 2 ? 0.91 : -0.91,
        );
      }
      for (const x of [-6, -2.2, 2.2, 6]) {
        const y = 3.94;
        for (const side of [-1, 1]) {
          roofParts.box(x + side * 1.037, 4.34, z, 0.013, 0.78, 0.013, charcoal, metal);
        }
        roofParts.box(x, y, z, 2.31, 0.088, 0.194, graphite, metal);
        roofParts.box(x, y - 0.05, z, 2.22, 0.023, 0.155, strip, lit);
        roofParts.panel(x, y - 0.079, z, 4.2, 0.8, spec.light, haze, half);
        panel(x, -0.04, z, 0.9, 3.8, new THREE.Color(spec.light).multiplyScalar(0.32), haze, -half);
      }
    }
    for (const x of [-4.1, 4.1]) {
      roofParts.part('rod', x, 4.48, 0.5, 0.326, 18.87, 0.326, steel, metal, half);
      for (let i = 0; i < 20; i++)
        roofParts.part('rod', x, 4.48, -8.55 + i * 0.95, 0.346, 0.04, 0.346, graphite, metal, half);
    }
    roofParts.bake();
    for (const z of [-7.98, 9.52]) {
      panel(0, -0.033, z, 32, 3.17, 'black', shade, -half);
    }
  }
  bake();

  let signInk: THREE.MeshBasicMaterial | undefined;
  function place(prop: RoomProp) {
    const { color } = prop;
    const object = new THREE.Group();
    object.name = prop.kind;
    object.userData.propId = prop.id;
    object.position.set(prop.x, studio ? 0 : -0.046, prop.z);
    object.rotation.y = prop.rotation;
    const { box, part, panel, bake } = kit(object);
    const shadow = (x: number, z: number, w: number, d: number) => {
      panel(x, 0.009, z, w, d, 'black', shade, -half);
    };
    function drawers(x: number, y: number, z: number, w: number, count: number) {
      for (let i = 0; i < count; i++) {
        const h = i === 0 ? 0.187 : 0.1;
        const bottom = y + (i === 0 ? 0 : 0.197 + (i - 1) * 0.112);
        box(x, bottom + h / 2, z, w, h, 0.028, color);
        box(x, bottom + h - 0.03, z + 0.022, w - 0.04, 0.026, 0.029, steel, metal);
        box(x, bottom + h - 0.023, z + 0.04, w - 0.04, 0.008, 0.007, silver);
      }
    }
    switch (prop.kind) {
      case 'toolbox': {
        shadow(0, 0, 2.17, 1.14);
        box(0, 0.509, 0, 1.09, 0.723, 0.532, color);
        box(0, 0.895, 0, 1.12, 0.059, 0.57, steel, metal);
        box(0, 0.927, 0, 1.066, 0.009, 0.526, graphite, metal);
        box(0, 0.499, 0.27, 1.032, 0.674, 0.025, charcoal);
        drawers(-0.112, 0.18, 0.287, 0.785, 5);
        box(0.403, 0.502, 0.29, 0.209, 0.644, 0.031, color);
        box(0.402, 0.778, 0.324, 0.188, 0.027, 0.03, silver, metal);
        for (const x of [-0.317, 0.306])
          part('rod', x, 0.845, 0.274, 0.023, 0.017, 0.023, silver, metal, half);
        for (const side of [-1, 1]) {
          const x = side * 0.454;
          box(0.582, 0.79, side * 0.174, 0.083, 0.038, 0.038, steel, metal);
          for (const z of [-0.202, 0.202]) {
            part('rod', x, 0.068, z, 0.136, 0.058, 0.136, rubber, solid, half);
            part('rod', x, 0.068, z, 0.079, 0.066, 0.079, silver, metal, half);
            box(x, 0.125, z, 0.051, 0.107, 0.079, steel, metal);
            shadow(x, z, 0.27, 0.18);
          }
        }
        box(0.631, 0.79, 0, 0.048, 0.045, 0.387, charcoal);
        break;
      }
      case 'tyres': {
        shadow(0, 0, 1.44, 1.14);
        for (let i = 0; i < 4; i++) {
          const x = (i % 2) * 0.026;
          const y = 0.116 + i * 0.231;
          part('rod', x, y, 0, 0.689, 0.199, 0.689, rubber);
          part('hoop', x, y, 0, 0.684, 0.684, 0.91, '#25262a', solid, half);
          for (const dy of [-0.063, 0, 0.063])
            part('bead', x, y + dy, 0, 0.692, 0.692, 1, '#0c0d10', solid, half);
        }
        part('bead', 0.026, 0.921, 0, 0.471, 0.471, 1, color, metal, half);
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI * 2) / 5;
          box(
            0.026 + 0.124 * Math.sin(a),
            0.913,
            0.124 * Math.cos(a),
            0.051,
            0.018,
            0.217,
            color,
            metal,
            0,
            a,
          );
        }
        part('rod', 0.026, 0.919, 0, 0.106, 0.024, 0.106, color, metal);
        break;
      }
      case 'workbench': {
        shadow(0, 0, 3.59, 1.31);
        box(0, 0.916, 0, 2.08, 0.079, 0.768, '#9f6b45');
        box(0, 1.345, -0.329, 2.04, 0.785, 0.055, color);
        box(0.542, 0.496, 0, 0.858, 0.772, 0.682, charcoal);
        drawers(0.535, 0.16, 0.353, 0.818, 5);
        box(-0.443, 0.148, 0, 1.078, 0.043, 0.599, graphite, metal);
        for (const x of [-0.94, 0.94]) {
          for (const z of [-0.299, 0.299]) {
            box(x, 0.448, z, 0.082, 0.88, 0.082, color);
          }
          box(x, 1.354, -0.277, 0.061, 0.778, 0.056, steel, metal);
        }
        box(0, 1.753, -0.23, 2.04, 0.05, 0.261, graphite, metal);
        box(0, 1.72, -0.179, 1.945, 0.016, 0.078, strip, lit);
        panel(0, 1.567, -0.298, 3.147, 0.995, spec.light, haze);
        for (let i = 0; i < 8; i++) {
          const x = -0.76 + i * 0.111;
          const h = 0.146 + i * 0.019;
          box(x, 1.49 - h / 2, -0.263, 0.022, h, 0.023, silver, metal);
          part('bead', x, 1.497, -0.263, 0.052, 0.052, 1.7, steel, metal);
          box(x, 1.502 - h, -0.259, 0.055, 0.037, 0.023, steel, metal);
        }
        for (let i = 0; i < 5; i++) {
          const x = 0.285 + i * 0.106;
          const h = 0.172 + i * 0.028;
          part('rod', x, 0.95 + h / 2, 0.107, 0.084, h, 0.084, i % 2 ? warm : steel);
          part('rod', x, 0.969 + h, 0.107, 0.071, 0.043, 0.071, charcoal);
        }
        break;
      }
      case 'cabinet': {
        shadow(0, 0, 2.05, 1.34);
        box(0, 0.066, 0, 0.934, 0.131, 0.557, charcoal);
        box(0, 1.004, 0, 1.015, 1.854, 0.61, graphite);
        for (const side of [-1, 1]) {
          box(side * 0.248, 1.015, 0.317, 0.482, 1.79, 0.04, color);
          box(side * 0.064, 1.065, 0.363, 0.032, 0.248, 0.044, steel, metal);
          for (let i = 0; i < 5; i++) {
            box(side * 0.249, 1.586 + i * 0.044, 0.341, 0.294, 0.021, 0.012, charcoal);
          }
        }
        break;
      }
      case 'lift': {
        for (const side of [-1, 1]) {
          const z = 1.51 * side;
          shadow(0, z, 2.81, 1.3);
          box(0, 0.041, z, 1.067, 0.084, 0.682, graphite, metal);
          box(0, 1.687, z, 0.328, 3.29, 0.352, color);
          box(0, 1.719, z - side * 0.17, 0.167, 3.08, 0.069, steel, metal);
          box(0, 0.345, z - side * 0.206, 0.427, 0.386, 0.28, color);
          box(-0.218, 1.27, z, 0.15, 0.47, 0.25, graphite);
          for (const dx of [-1, 1]) {
            box(
              0.538 * dx,
              0.204,
              0.969 * side,
              1.508,
              0.103,
              0.142,
              color,
              solid,
              0,
              dx * side * 0.658,
            );
            part('rod', 1.073 * dx, 0.271, 0.574 * side, 0.176, 0.057, 0.176, rubber);
          }
        }
        box(0, 3.33, 0, 0.243, 0.174, 3.354, color);
        box(-0.125, 3.327, 0, 0.01, 0.036, 2.486, strip, lit);
        break;
      }
      case 'sign': {
        shadow(0, 0, 1.924, 0.832);
        box(0, 0.044, 0, 0.906, 0.086, 0.532, graphite, metal);
        box(0, 0.72, 0, 0.08, 1.34, 0.08, steel, metal);
        box(0, 1.392, 0, 0.924, 0.942, 0.115, color);
        signInk ??= own(
          new THREE.MeshBasicMaterial({
            map: art('sign-mark', () => bayMark(true)),
            transparent: true,
            depthWrite: false,
          }),
        );
        for (const side of [-1, 1]) {
          panel(0, 1.391, side * 0.06, 0.79, 0.79, 'white', signInk, 0, side < 0 ? Math.PI : 0);
        }
        break;
      }
      case 'lamp': {
        shadow(0, 0, 0.959, 0.959);
        part('rod', 0, 0.043, 0, 0.419, 0.086, 0.419, charcoal, metal);
        part('rod', 0, 1.119, 0, 0.069, 2.159, 0.069, steel, metal);
        part(
          'rod',
          0,
          1.192,
          0,
          0.087,
          1.897,
          0.087,
          new THREE.Color(color).multiplyScalar(5 * intensity),
          lit,
        );
        panel(0, 1.197, 0.049, 0.694, 3.217, color, haze);
        panel(0, 0.017, 0, 1.64, 2.98, color, haze, -half);
        break;
      }
    }
    bake();
    group.add(object);
  }
  for (const prop of spec.props) place(prop);
  for (const obj of group.children)
    if (obj instanceof THREE.Light) obj.layers.enable(reflectedLayer);

  return () => {
    scene.remove(group);
    scene.onBeforeRender = before.render;
    scene.environment = before.environment;
    scene.environmentRotation.copy(before.rotation);
    scene.environmentIntensity = before.intensity;
    scene.background = before.background;
    for (const item of owned) item.dispose();
    for (const drop of release) drop();
  };
}
