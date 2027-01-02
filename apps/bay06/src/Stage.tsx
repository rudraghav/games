import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as T from 'three';
import { alignmentScreen, beamView, screenZoom } from './BeamScreen';
import { partAt, partCamera, visiblePick } from './PartFocus';
import { rearIntake, type AeroKey } from './Aero';
import { inspectionNear, frameLongBody } from './InspectionNear';
import { wheelCamera } from './WheelFocus';
import { sevenViews } from './SevenCabin';
import { studyViews } from './StudyCabin';
import { truckViews } from './TruckCabin';
import { chevelleViews } from './ChevelleCabin';
import { truckBed, bedView } from './TruckSpecs';
import { plateCamera } from './Plates';
import { lensCamera } from './LensCamera';
import { inspectTyres, type TyreProbe } from './TyreClearance';
import { inspectWing } from './WingProbe';
import type { WingProbe } from './WingSearch';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LoaderCircle, TriangleAlert } from 'lucide-react';
import { buildRoom, type RoomSpec } from './room';
import { FloorReflection } from './FloorReflection';
import { photoRatio } from './PhotoResolution';
import { fitWindows, type WindowLayout } from './WindowFit';
import { prepare, releaseSources, source } from './vehicle';
import { locateStamp, type Stamp } from './PrintPlacement';
import type { PhotoSettings } from './Inspection';
import {
  factory,
  carById,
  hasEngineeringPanels,
  hasStudyCabin,
  type Panel,
  type Shot,
  type ShownCar,
  type Tab,
} from './model';

type Props = {
  cars: ShownCar[];
  testSpeed?: number | null;
  onGlazing?: (info: Pick<WindowLayout, 'areas' | 'frameAreas' | 'id'>) => void;
  tyreProbe?: React.RefObject<TyreProbe | null>;
  wingProbe?: React.RefObject<WingProbe | null>;
  stamping?: { index: number; put: (point?: Stamp) => void };
  split?: number | null;
  photo?: PhotoSettings;
  room: RoomSpec;
  shot: Shot;
  reset: number;
  selected: string;
  placing: boolean;
  part?: AeroKey;
  onPick: (t: Tab, p?: Panel, part?: AeroKey, rear?: boolean) => void;
  onSelect: (id: string) => void;
  onMove: (id: string, x: number, z: number) => void;
  camera: (take: () => void) => void;
};
type Vec = [number, number, number];
// Metres in the vehicle frame. Follow ride height for the two fixed
// cockpits and the exposed engine. Preserve the older fastback framing.
const inspectionViews: Record<string, Partial<Record<Shot, [Vec, Vec]>>> = {
  ...truckViews,
  ...studyViews,
  lotusseven: sevenViews,
  chechevelle: chevelleViews,
  caravan: {
    Driver: [
      [-0.405, 1.326, 0.393],
      [-1.018, 1.083, 0.36],
    ],
    Cabin: [
      [-0.89, 1.402, -0.018],
      [0.42, 1.017, 0.0],
    ],
  },
  neon: {
    Driver: [
      [0.05, 1.077, 0.354],
      [-0.54, 0.857, 0.354],
    ],
    Cabin: [
      [0.565, 1.185, -0.035],
      [-0.38, 0.68, 0.12],
    ],
  },
  mach1: {
    Cabin: [
      [1.05, 1.27, -2.1],
      [0.04, 0.816, -0.25],
    ],
  },
  ferr312f1: {
    Driver: [
      [0.202, 0.768, 0],
      [-0.505, 0.548, 0],
    ],
    Cabin: [
      [0.93, 1.516, 0.89],
      [-0.048, 0.463, 0],
    ],
    Engine: [
      [2.05, 1.676, 1.427],
      [1.157, 0.478, 0],
    ],
  },
  fuelprius: {
    Driver: [
      [-0.145, 1.235, 0.36],
      [-0.8, 0.96, 0.29],
    ],
    Cabin: [
      [-0.79, 1.22, 0.018],
      [0.08, 0.933, 0],
    ],
  },
  nisrogue20: {
    Driver: [
      [-0.03, 1.348, 0.355],
      [-0.72, 1.095, 0.284],
    ],
    Cabin: [
      [-0.55, 1.398, 0.204],
      [0.39, 1.064, -0.293],
    ],
  },
  toyaris10: {
    Driver: [
      [-0.123, 1.158, 0.319],
      [-0.748, 0.864, 0.25],
    ],
    Cabin: [
      [-0.5, 1.192, 0.2],
      [0.33, 0.833, -0.28],
    ],
  },
  toycamry12: {
    Driver: [
      [-0.064, 1.174, 0.355],
      [-0.72, 0.904, 0.294],
    ],
    Cabin: [
      [-0.51, 1.217, 0.21],
      [0.38, 0.853, -0.304],
    ],
  },
  bmwm6e63: {
    Cabin: [
      [-0.36, 1.13, 0],
      [0.28, 0.83, 0.3],
    ],
    Driver: [
      [0.33, 1.116, 0.35],
      [-0.45, 0.9, 0.347],
    ],
  },
  niss240sxclassic: {
    Cabin: [
      [-1.73, 1.41, 0.706],
      [0.03, 0.862, 0],
    ],
  },
};
const shots: Record<
  Exclude<
    Shot,
    | 'Headlamp'
    | 'Rear lamp'
    | 'Fog lamp'
    | 'Part detail'
    | 'Wheels'
    | 'Rear wheels'
    | 'Front plate'
    | 'Rear plate'
  >,
  [Vec, Vec]
> = {
  Beams: beamView(4.55, 1.4),
  Free: [
    [-4.95, 1.76, 6.34],
    [0, 0.68, 0],
  ],
  Front: [
    [-6.55, 1.16, 0],
    [0, 0.62, 0],
  ],
  Side: [
    [0, 1.32, 8.6],
    [0, 0.63, 0],
  ],
  Right: [
    [0, 1.32, -8.6],
    [0, 0.63, 0],
  ],
  Rear: [
    [6.45, 1.44, 0],
    [0, 0.63, 0],
  ],
  Top: [
    [0, 7.96, 0.01],
    [0, 0, 0],
  ],
  Driver: inspectionViews.bmwm6e63.Driver!,
  Cabin: [
    [0.59, 1.56, 2.02],
    [-0.19, 0.72, -0.13],
  ],
  Engine: [
    [-2.82, 2.46, 1.19],
    [-1.38, 0.65, 0],
  ],
  Boot: [
    [3.42, 1.96, 0.85],
    [1.92, 0.72, 0],
  ],
  Room: [
    [-7.4, 4.8, 8.48],
    [0.63, 0.36, -0.6],
  ],
};
function openStage(canvas: HTMLCanvasElement, current: () => Props, loading: (s: string) => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.93;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  // Orbiting changes the view, never the light-space silhouette.
  renderer.shadowMap.autoUpdate = false;
  const mirror = new FloorReflection();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.036, 65);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI * 0.511;
  controls.minDistance = 0.34;
  controls.maxDistance = 11.9;
  controls.enableDamping = false;
  controls.zoomSpeed = 0.78;
  const ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  let disposed = false,
    frame = 0,
    generation = 0,
    room: RoomSpec | undefined,
    clearRoom: (() => void) | undefined;
  let models: { key: string; item: ReturnType<typeof prepare> }[] = [];
  let reference: { id: string; item: ReturnType<typeof prepare> } | undefined;
  let board: ReturnType<typeof alignmentScreen> | undefined;
  let modelSource: T.Group | undefined;
  let environmentYaw = 0;
  function view() {
    const { split, photo, shot, placing, cars, testSpeed } = current();
    // Scrubbing touches the live cluster only. The comparison keeps its stock dials.
    models[0]?.item.previewSpeed(testSpeed ?? null);
    const head =
      shot === 'Driver' && cars.length === 1
        ? inspectionViews[cars[0].car.model]?.Driver?.[0]
        : undefined;
    const inside = !!(
      head &&
      models[0] &&
      models[0].item.body.localToWorld(new T.Vector3(...head)).distanceToSquared(camera.position) <
        0.24
    );
    models[0]?.item.driverGlass(inside);
    reference?.item.driverGlass(inside);
    camera.near =
      placing || shot === 'Room' || cars.length !== 1
        ? 0.036
        : inspectionNear(camera, cars[0].spot, carById(cars[0].car.model));
    const zoom = (photo?.zoom ?? 100) / 100;
    const driverLens =
      Math.tan(T.MathUtils.degToRad(camera.fov / 2)) /
      Math.tan(T.MathUtils.degToRad(camera.aspect < 1 ? 36 : 31));
    camera.zoom =
      shot === 'Beams'
        ? screenZoom(camera.fov, camera.aspect)
        : shot === 'Driver' ||
            (shot === 'Cabin' &&
              (cars[0]?.car.model === 'fuelprius' ||
                cars[0]?.car.model === 'bmwm6e63' ||
                cars[0]?.car.model === 'lotusseven' ||
                cars[0]?.car.model === 'chechevelle' ||
                cars[0]?.car.model === 'neon' ||
                cars[0]?.car.model === 'caravan' ||
                hasStudyCabin(cars[0]?.car.model) ||
                hasEngineeringPanels(cars[0]?.car.model)))
          ? zoom * driverLens
          : zoom;
    camera.updateProjectionMatrix();
    scene.environmentRotation.y =
      environmentYaw + T.MathUtils.degToRad((room?.lightAngle ?? 0) + (photo?.rotation ?? 0));
    renderer.toneMapping =
      photo?.tone === 'Neutral' ? T.NeutralToneMapping : T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.93 * 2 ** (photo?.exposure ?? 0);
    function draw() {
      if (room)
        mirror.capture(
          renderer,
          scene,
          camera,
          models[0]?.item.root.position.y ?? 0,
          inside || shot === 'Beams' ? 0 : room.reflection,
          room.reflectionBlur,
        );
      renderer.render(scene, camera);
    }
    if (reference && split != null && models[0]) {
      // One camera, one environment, one canvas. Each half gets its own
      // shadow pass and only the first vehicle changes in a furnished room.
      const car = models[0].item.root,
        original = reference.item.root;
      const size = renderer.getSize(new T.Vector2());
      const x = Math.round((size.x * split) / 100);
      try {
        original.visible = true;
        car.visible = false;
        renderer.shadowMap.needsUpdate = true;
        draw();
        original.visible = false;
        car.visible = true;
        renderer.setScissor(x, 0, size.x - x, size.y);
        renderer.setScissorTest(true);
        renderer.shadowMap.needsUpdate = true;
        draw();
      } finally {
        car.visible = true;
        original.visible = false;
        renderer.setScissorTest(false);
      }
    } else draw();
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const render = () => {
    frame = 0;
    if (!disposed) {
      let moved = false;
      const now = performance.now();
      for (const { item } of models)
        if (item.lampMotion) {
          if (item.lampMotion.tick(now, reduced.matches)) moved = true;
          item.beams?.sync(item.lampMotion);
        }
      if (moved) {
        renderer.shadowMap.needsUpdate = true;
        invalidate();
      }
      view();
      if (
        !reduced.matches &&
        current().cars.some(
          ({ car, spot }) =>
            car.lamps &&
            car.tailStyle === 'Sequential LED' &&
            (camera.position.x - spot.x) * Math.cos(spot.rotation) -
              (camera.position.z - spot.z) * Math.sin(spot.rotation) >
              0,
        )
      )
        invalidate();
    }
  };
  const invalidate = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(render);
  };
  scene.userData.invalidate = invalidate;
  const onControl = () => {
    if (camera.position.y < 0.07) camera.position.y = 0.07;
    invalidate();
  };
  controls.addEventListener('change', onControl);
  const resize = () => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = T.MathUtils.radToDeg(
      2 * Math.atan((Math.tan((15 * Math.PI) / 180) * 1.4) / Math.min(1.84, Math.max(0.72, w / h))),
    );
    camera.updateProjectionMatrix();
    invalidate();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const box = new T.Box3(),
    outline = new T.Box3Helper(box, 0xff792b);
  outline.visible = false;
  scene.add(outline);
  function select(id: string) {
    let selected: T.Object3D | undefined;
    if (id)
      scene.traverse((o) => {
        if (!selected && o.userData.propId === id) selected = o;
      });
    outline.visible = !!selected;
    if (selected) box.setFromObject(selected).expandByScalar(0.04);
    invalidate();
  }
  const locate = (ev: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((ev.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    );
  };
  let origin: Vec = [0, 0, 0],
    drag: { id: string; obj: T.Object3D; start: T.Vector3; offset: T.Vector3 } | null = null;
  function down(e: PointerEvent) {
    origin = [e.clientX, e.clientY, e.pointerId];
    if (!current().placing || !e.isPrimary || e.button !== 0) return;
    locate(e);
    const hit = ray.intersectObjects(scene.children, true).find((o) => o.object.userData.propId);
    if (!hit) return;
    let obj = hit.object;
    while (obj.parent?.userData.propId === obj.userData.propId) obj = obj.parent!;
    const point = ray.ray.intersectPlane(ground, new T.Vector3());
    if (!point) return;
    drag = {
      id: obj.userData.propId,
      obj,
      start: obj.position.clone(),
      offset: obj.position.clone().sub(point),
    };
    controls.enabled = false;
    canvas.setPointerCapture(e.pointerId);
    current().onSelect(drag.id);
  }
  function move(e: PointerEvent) {
    if (!drag || origin[2] !== e.pointerId) return;
    locate(e);
    const v = ray.ray.intersectPlane(ground, new T.Vector3());
    if (!v) return;
    v.add(drag.offset);
    drag.obj.position.x = T.MathUtils.clamp(v.x, -9.2, 9.2);
    drag.obj.position.z = T.MathUtils.clamp(v.z, -8.3, 9.2);
    box.setFromObject(drag.obj).expandByScalar(0.035);
    invalidate();
  }
  function up(e: PointerEvent) {
    if (drag) {
      controls.enabled = true;
      const { obj, id, start } = drag;
      drag = null;
      if (e.type === 'pointercancel') obj.position.copy(start);
      else if (obj.position.distanceTo(start) > 0.015)
        current().onMove(id, obj.position.x, obj.position.z);
      invalidate();
      return;
    }
    if (
      origin[2] !== e.pointerId ||
      e.type === 'pointercancel' ||
      Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) > 5
    )
      return;
    locate(e);
    if (current().placing) {
      current().onSelect('');
      return;
    }
    const { stamping, cars } = current();
    if (stamping) {
      const car = cars[0]?.car;
      const layer = car?.layers[stamping.index];
      if (!layer || !models[0] || !modelSource) return;
      const point = ray
        .intersectObject(models[0].item.root, true)
        .find(
          (h) =>
            visiblePick(h) && h.object instanceof T.Mesh && !!h.object.geometry.attributes.localCar,
        );
      stamping.put(point ? locateStamp(point, modelSource, carById(car.model), layer) : undefined);
      return;
    }
    const hit = ray
      .intersectObjects(
        models.map((m) => m.item.root),
        true,
      )
      .find((h) => visiblePick(h) && h.object.userData.tab);
    if (hit) {
      let rear = false;
      if (hit.object.userData.tab === 'Wheels')
        hit.object.traverseAncestors((parent) => {
          if (parent.name === 'wheel_rl' || parent.name === 'wheel_rr') rear = true;
        });
      current().onPick(hit.object.userData.tab, hit.object.userData.panel, partAt(hit), rear);
    }
  }
  canvas.addEventListener('pointerdown', down, true);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  let last = '',
    deckLength = 5.7;
  const update = async (p: Props) => {
    const gen = ++generation;
    const id = p.cars[0]?.car.model;
    const vehicle = p.cars[0]?.spot;
    const info = id ? carById(id) : undefined;
    const span =
      info && info.length > 5.7 && Math.abs(vehicle.x) < 2.85 && Math.abs(vehicle.z) < 1.45
        ? info.length + 0.36
        : 5.7;
    // Strength and blur live in uniforms. Don't rebuild the workshop and
    // dispose its materials on every step of either slider.
    if (
      !room ||
      room.preset !== p.room.preset ||
      room.props !== p.room.props ||
      room.light !== p.room.light ||
      room.lightRig !== p.room.lightRig ||
      room.intensity !== p.room.intensity ||
      room.floor !== p.room.floor ||
      room.wall !== p.room.wall ||
      deckLength !== span
    ) {
      deckLength = span;
      clearRoom?.();
      clearRoom = buildRoom(scene, renderer, p.room, mirror, deckLength);
      environmentYaw = scene.environmentRotation.y;
    }
    room = p.room;
    select(p.selected);
    const next = [id, p.shot, p.reset, p.placing ? '' : JSON.stringify(vehicle)].join(':');
    const lamp =
      p.shot === 'Headlamp'
        ? 'front'
        : p.shot === 'Rear lamp'
          ? 'rear'
          : p.shot === 'Fog lamp'
            ? 'fog'
            : null;
    const plate = next !== last && (p.shot === 'Front plate' || p.shot === 'Rear plate');
    const wheel = next !== last && (p.shot === 'Wheels' || p.shot === 'Rear wheels');
    const focus = next !== last ? lamp : null;
    const inspect = next !== last && p.shot === 'Part detail' ? p.part : null;
    if (
      next !== last &&
      p.shot !== 'Headlamp' &&
      p.shot !== 'Rear lamp' &&
      p.shot !== 'Fog lamp' &&
      p.shot !== 'Wheels' &&
      p.shot !== 'Rear wheels' &&
      p.shot !== 'Front plate' &&
      p.shot !== 'Rear plate' &&
      p.shot !== 'Part detail'
    ) {
      last = next;
      const rover: Partial<typeof shots> = {
        Cabin: [
          [-0.32, 1.79, 2.24],
          [-0.73, 1.18, 0],
        ],
        Engine: [
          [-3.2, 2.85, 1.13],
          [-1.63, 1.08, 0],
        ],
        Boot: [
          [4.08, 1.92, 0.36],
          [1.72, 1.14, 0],
        ],
        Beams: beamView(4.55, 1.4),
        Free: [
          [-5.5, 2.15, 6.96],
          [0, 1.05, 0],
        ],
        Front: [
          [-7.27, 1.48, 0],
          [0, 1.1, 0],
        ],
        Right: [
          [0, 1.55, -9],
          [0, 1.14, 0],
        ],
        Side: [
          [0, 1.55, 9],
          [0, 1.14, 0],
        ],
        Rear: [
          [7.37, 1.56, 0],
          [0, 1.05, 0],
        ],
      };
      const closeup = p.shot === 'Cabin' || p.shot === 'Driver' || p.shot === 'Engine';
      const bed = p.shot === 'Boot' ? truckBed(id) : undefined;
      const fixedPose =
        p.shot === 'Beams' && info
          ? beamView(info.length, info.height)
          : bed
            ? bedView(bed, camera.aspect)
            : closeup
              ? inspectionViews[id]?.[p.shot]
              : undefined;
      const cockpit = !!fixedPose && (id !== 'niss240sxclassic' || p.shot === 'Beams');
      const [eye, target] =
          fixedPose ?? (id === 'defender' ? rover[p.shot] : null) ?? shots[p.shot],
        place = (v: Vec) => {
          const vec = new T.Vector3(...v);
          const spec = carById(id);
          if (!spec.open && p.shot !== 'Room' && !cockpit) {
            const scale = T.MathUtils.clamp(spec.length / 4.55, 0.83, 1.29);
            vec.multiplyScalar(Math.max(scale, spec.height / 2.08));
            vec.y += (spec.height - 1.38 * scale) * 0.42;
          }
          if (cockpit) vec.y += (p.cars[0]?.car.ride ?? 0) / 1000;
          if (id === '458' && ['Engine', 'Boot'].includes(p.shot)) vec.x *= -1;
          return vec;
        };
      const from = place(eye),
        at = place(target);
      controls.maxDistance = 11.9;
      if (
        info &&
        info.length > 5.85 &&
        !p.placing &&
        p.cars.length === 1 &&
        ['Free', 'Side', 'Right', 'Top', 'Front', 'Rear'].includes(p.shot)
      ) {
        // Size in car space, so rotating or moving a saved bay keeps the framing.
        frameLongBody(from, at, info, camera.aspect, camera.fov);
        controls.maxDistance = Math.max(11.9, from.distanceTo(at) + 0.8);
      }
      if (p.shot !== 'Room' && vehicle) {
        const origin = new T.Vector3(vehicle.x, 0, vehicle.z),
          axis = new T.Vector3(0, 1, 0);
        for (const v of [from, at]) v.applyAxisAngle(axis, vehicle.rotation).add(origin);
      }
      camera.position.copy(from);
      controls.target.copy(at);
      controls.update();
    }
    try {
      const wanted = new Set(p.cars.map((x) => x.car.model));
      if (p.cars.some((a, i) => models[i]?.key.split(':')[0] !== a.car.model))
        loading('Preparing the car…');
      const loaded = await Promise.all(p.cars.map((x) => source(x.car.model)));
      if (disposed || gen !== generation) return;
      if (loaded[0] && loaded[0] !== modelSource && p.onGlazing) {
        const {
          id: model,
          areas,
          frameAreas,
        } = fitWindows(loaded[0], carById(p.cars[0].car.model));
        p.onGlazing({ id: model, areas, frameAreas });
      }
      modelSource = loaded[0];
      const old = models;
      models = p.cars.map(({ car, spot }, i) => {
        const key = car.model + ':' + JSON.stringify(car);
        const entry = old[i]?.key === key ? old[i] : { key, item: prepare(loaded[i], car) };
        const before = old[i]?.key.startsWith(car.model + ':') ? old[i].item.lampMotion : undefined;
        const motion = entry.item.lampMotion;
        if (entry !== old[i] && before && motion && !reduced.matches)
          motion.start(before.angle, performance.now());
        const obj = entry.item.root;
        const platform = Math.abs(spot.x) < 2.85 && Math.abs(spot.z) < 1.45;
        obj.position.set(spot.x, platform || p.room.preset === 'studio' ? 0 : -0.046, spot.z);
        obj.rotation.y = spot.rotation;
        if (obj.parent !== scene) scene.add(obj);
        return entry;
      });
      // Track the plinth when an offset or height slider moves it. Keep
      // the player's orbit and zoom relative to the fitting.
      if (
        next === last &&
        (p.shot === 'Front plate' || p.shot === 'Rear plate') &&
        old[0] &&
        models[0] &&
        old[0] !== models[0]
      ) {
        const before = old[0].item.body.getObjectByName(p.shot);
        const after = models[0].item.body.getObjectByName(p.shot);
        if (before && after) {
          const delta = after
            .getWorldPosition(new T.Vector3())
            .sub(before.getWorldPosition(new T.Vector3()));
          camera.position.add(delta);
          controls.target.add(delta);
          controls.update();
        }
      }
      // Bound texture units in multi-car garages. Other cars keep their lit lenses.
      const projector = models.find((x) => x.item.beams);
      for (const m of models) if (m.item.beams) m.item.beams.group.visible = m === projector;
      board?.dispose();
      board = undefined;
      if (p.shot === 'Beams' && info && models.length === 1) {
        const { body, root } = models[0].item;
        board = alignmentScreen(body, p.cars[0].car, info.length);
        board.panel.position.applyQuaternion(root.quaternion).add(root.position);
        board.panel.quaternion.premultiply(root.quaternion);
        scene.add(board.panel);
      }
      // Aim once after the fitted geometry loads. Keep the camera still
      // while the player moves the lens against the surrounding panels.
      if ((plate || inspect || focus || wheel) && models[0]) {
        const info = carById(p.cars[0].car.model);
        const view = plate
          ? plateCamera(models[0].item.body, p.shot, camera.aspect, camera.fov)
          : wheel
            ? wheelCamera(models[0].item.body, camera.aspect, camera.fov, p.shot === 'Rear wheels')
            : inspect
              ? partCamera(
                  models[0].item.body,
                  info,
                  inspect,
                  rearIntake(info),
                  camera.aspect,
                  camera.fov,
                  p.cars[0].car.skirtStyle,
                )
              : lensCamera(models[0].item.body, focus!, info.id);
        if (view) {
          controls.target.copy(view.target);
          camera.position.copy(view.eye);
          controls.update();
          last = next;
        }
      }
      old.forEach((m) => {
        if (!models.includes(m)) m.item.dispose();
      });
      renderer.shadowMap.needsUpdate = true;
      const first = p.cars[0]?.car;
      const id = p.split != null && first ? (first.spec ?? first.model) : undefined;
      if (reference?.id !== id) {
        reference?.item.dispose();
        reference = undefined;
        if (id) {
          const item = prepare(loaded[0], factory(id));
          item.root.visible = false;
          scene.add(item.root);
          reference = { id, item };
        }
      }
      if (reference) {
        const live = models[0].item.root;
        reference.item.root.position.copy(live.position);
        reference.item.root.quaternion.copy(live.quaternion);
      }
      releaseSources(wanted);
      loading('');
      invalidate();
    } catch (error) {
      if (!disposed && gen === generation) {
        console.error(error);
        loading('The model could not load. Try selecting another car.');
      }
    }
  };
  const tyres = current().tyreProbe;
  if (tyres)
    tyres.current = async (car, signal) => {
      const entry = models[0];
      if (disposed || !entry || entry.key !== car.model + ':' + JSON.stringify(car))
        throw new Error('Car is still loading');
      return inspectTyres(entry.item.body, signal);
    };
  const probe = current().wingProbe;
  if (probe) {
    probe.current = async (car, signal) => {
      const entry = models[0];
      if (disposed || !entry || entry.key !== car.model + ':' + JSON.stringify(car))
        throw new Error('Car is still loading');
      return inspectWing(entry.item.body, car, signal);
    };
  }
  current().camera(() => {
    if (disposed) return;
    const { x, y } = renderer.getSize(new T.Vector2());
    const editor = renderer.getPixelRatio();
    const gl = renderer.getContext();
    const limit = Math.min(
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
    );
    const ratio = photoRatio(x, y, editor, window.matchMedia('(pointer: coarse)').matches, limit);
    const name = current().cars[0]?.car.model ?? 'garage';
    try {
      if (ratio > editor) renderer.setDrawingBufferSize(x, y, ratio);
      view();
      // toBlob snapshots the pixels before returning. Restore the editor
      // immediately, without waiting for the asynchronous PNG encoder.
      canvas.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'Bay06-' + name + '-' + Date.now() + '.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }, 'image/png');
    } finally {
      if (ratio > editor) {
        renderer.setDrawingBufferSize(x, y, editor);
        view();
      }
    }
  });
  return {
    update,
    invalidate,
    dispose() {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', down, true);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      board?.dispose();
      controls.dispose();
      reference?.item.dispose();
      models.forEach((m) => m.item.dispose());
      releaseSources(new Set());
      outline.dispose();
      clearRoom?.();
      mirror.dispose();
      renderer.dispose();
      if (probe) probe.current = null;
      if (tyres) tyres.current = null;
      renderer.forceContextLoss();
    },
  };
}

export function Stage(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    latest = useRef(props),
    instance = useRef<ReturnType<typeof openStage> | null>(null);
  const [message, set] = useState('Preparing the car…');
  useLayoutEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    try {
      instance.current = openStage(ref.current!, () => latest.current, set);
    } catch (err) {
      console.error(err);
      set('WebGL 2 is unavailable. Enable graphics acceleration to view the garage.');
    }
    return () => {
      instance.current?.dispose();
      instance.current = null;
    };
  }, []);
  useEffect(() => {
    void instance.current?.update(latest.current);
  }, [props.cars, props.room, props.shot, props.reset, props.selected, props.split != null]);
  useEffect(() => {
    instance.current?.invalidate();
  }, [props.split, props.photo, props.testSpeed]);
  const waiting = message === 'Preparing the car…';
  return (
    <>
      <canvas
        ref={ref}
        className="stage"
        aria-label="3D garage. Drag to orbit, pinch or scroll to zoom. Select a part to edit it."
      />
      {message && (
        <div className="loading" role="status">
          {waiting ? <LoaderCircle className="spin" /> : <TriangleAlert />}
          {message}
        </div>
      )}
    </>
  );
}
