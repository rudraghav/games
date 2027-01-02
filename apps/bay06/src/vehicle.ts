import { formulaSeats } from './FormulaSeats';
import { dressBlazer } from './Blazer';
import { tailGlass } from './TailGlass';
import { restorePartNames } from './SourceNames';
import { dressPanda } from './Panda';
import { freeArchParts, recessFrontWells } from './ArchParts';
import { installLiners } from './ArchLiner';
import { bindPlateRoles, retirePlates } from './FactoryPlate';
import { dressPlates } from './Plates';
import { dressGuard } from './TruckGuard';
import { dressBed, freeTailgate } from './TruckBed';
import { pickup, truckBed } from './TruckSpecs';
import { markerGlass, reflectorGlass, stockOptic } from './SealedLens';
import { dressReflectors } from './Reflector';
import { removeRearMarkers } from './RearMarkers';
import { bindLensRoles, removeBumperLamps } from './BumperLamps';
import { removeZenHardware } from './ZenHardware';
import { dressE36 } from './E36Optics';
import { faceE34Panels } from './E34Panels';
import { removeStockSpoiler } from './FactorySpoiler';
import { groundContact } from './GroundContact';
import { dressFastback } from './Fastback';
import { dressRoadster } from './RoadsterTrim';
import { dressCoupe } from './Coachwork';
import { shapeBody, fitWells } from './Surface';
import { bezelColour, guides } from './LightGuides';
import { closeMachDoor } from './MachDoor';
import { alignMach1 } from './MachAxles';
import { freeCanterAxles, freeTankerAxles, levelMonteCarlo } from './LevelAxles';
import { prepareFormulaAxles } from './FormulaAxles';
import { correctIx35 } from './Ix35';
import { rigAsset } from './RigAsset';
import { bindS10Lights, dressS10Lights } from './S10Lights';
import { fitS10Panels } from './S10Panels';
import { ventMesh, diabloPipes } from './DiabloDetail';
import { bindPanels } from './PaintRoles';
import { installPanels } from './ProfileMesh';
import { applyGlassPrint, pane, glazed } from './GlassPrint';
import { panes, windowSurround } from './WindowFields';
import { surroundRegion } from './ReplacementGlass';
import { fitWindows } from './WindowFit';
import { releaseWindowMask } from './WindowMask';
import { bindPaneFrames } from './PaneFrame';
import { drawDecal } from './DecalArt';
import { seatTreadCaps, splitSidewalls } from './TreadCaps';
import { bakeBrakeLight } from './WheelShade';
import { spokeMaterial } from './WheelStyles';
import { paintMat } from './Finish';
import { panelShade } from './PanelShade';
import { pickSedanPanels, isSedanInsert, dressStockSills } from './SedanFit';
import { detachFormulaWing } from './FormulaWing';
import { buildAero, dressSupraGrille } from './Aero';
import { projectBeams } from './BeamProjection';
import { buildOptics } from './Optics';
import { fitProjectors } from './Projector';
import * as T from 'three';
import { sizeFor, specOf } from './specs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { dressRacingSeat } from './RacingSeat';
import { dressPriusDash } from './PriusDash';
import { dressTruckCabin } from './TruckCabin';
import { dressSedanDash } from './SedanDash';
import { dressSedanSeats } from './SedanSeats';
import { dressYarisLights } from './YarisLights';
import { dressSeven } from './SevenCabin';
import { dressStudyCabin, jaguarSteering } from './StudyCabin';
import { dressCaravanCabin } from './CaravanCabin';
import { dressNeonCabin } from './NeonCabin';
import { dressRogueLights } from './RogueLights';
import { dressBMWSedanLights } from './BMWSedanLights';
import { dressGTOneFenders } from './GTOneFenders';
import { dressPrototypeHardware } from './GTOneHardware';
import { dressNeonLights } from './NeonLights';
import { dressLfaBody } from './LfaBody';
import { bindR32Windows, dressR32Body } from './R32Body';
import { bindRecoveredGlass } from './RecoveredGlass';
import { bindRecoveredLamps } from './RecoveredLamps';
import { applyPhotoFit, type PhotoFit } from './PhotoFit';
declare const __BAY06_PHOTO_FITS__: Record<string, PhotoFit> | undefined;
import { freeLadaHubs } from './SportCast';
import { dressCamryLights } from './CamryLights';
import { dressM6 } from './M6Cabin';
import { dressChevelle } from './ChevelleCabin';
import { dressGrandPrix } from './GrandPrixTrim';
import { fitWheel } from './TyreContact';
import { bodyKit, compartments } from './hardware';
import {
  type Car,
  type Layer,
  type Panel,
  type Tab,
  carById,
  wheelAt,
  hasAtlasPanels,
  hasEngineeringPanels,
  hasStudyCabin,
} from './model';

import { reflectedLayer } from './FloorReflection';

const rad = Math.PI / 180;
const draco = new DRACOLoader()
  .setDecoderPath(import.meta.env.BASE_URL + 'draco/')
  .setWorkerLimit(2);
const loader = new GLTFLoader().setDRACOLoader(draco);
const sources = new Map<string, Promise<T.Group>>();
const unused = new Map<string, number>();
// Keep CPU fit checks and the browser on the same corrected axles, panel
// roles and local coordinates before any user part changes the rig.
export function bindRig(scene: T.Group, id: string) {
  if (alignMach1(scene, id)) closeMachDoor(scene, id);
  levelMonteCarlo(scene, id);
  freeTankerAxles(scene, id);
  correctIx35(scene, id);
  prepareFormulaAxles(scene, id);
  freeTailgate(scene, id);
  freeArchParts(scene, id);
  freeLadaHubs(scene, id);
  bindPanels(scene, id);
  fitS10Panels(scene, id);
  bindS10Lights(scene, id);
  freeCanterAxles(scene, id);
  bindLensRoles(scene, id);
  bindPlateRoles(scene, id);
  bindR32Windows(scene, id);
  bindRecoveredGlass(scene, id);
  // Only the isolated offline review build supplies this constant.
  if (typeof __BAY06_PHOTO_FITS__ !== 'undefined' && __BAY06_PHOTO_FITS__?.[id])
    applyPhotoFit(scene, __BAY06_PHOTO_FITS__[id]);
  bindRecoveredLamps(scene, id);
  scene.updateMatrixWorld(true);
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.geometry.userData.shared = true;
    const mat = obj.material as T.MeshStandardMaterial;
    mat.userData.shared = true;
    if (mat.map) mat.map.userData.shared = true;
    if (
      obj.name.startsWith('body') ||
      obj.name.startsWith('mirror') ||
      glazed(obj.name) ||
      ((hasEngineeringPanels(id) || hasStudyCabin(id) || pickup(id)) && isSedanInsert(obj.name))
    ) {
      const coords = obj.geometry.attributes.position.clone();
      coords.applyMatrix4(obj.matrixWorld);
      obj.geometry.setAttribute('localCar', coords);
    }
  });
}

export function source(id: string): Promise<T.Group> {
  clearTimeout(unused.get(id));
  unused.delete(id);
  if (!sources.has(id))
    sources.set(
      id,
      loader
        .loadAsync(import.meta.env.BASE_URL + rigAsset(carById(id).id))
        .then(async ({ scene, animations }) => {
          if (!animations.length) restorePartNames(scene);
          bindRig(scene, id);
          bakeBrakeLight(scene);
          const windows = fitWindows(scene, carById(id));
          windows.frameAreas = bindPaneFrames(scene, windows);
          splitSidewalls(scene, id);
          if (id.startsWith('cmu')) seatTreadCaps(scene);
          return scene;
        })
        .catch((e) => {
          sources.delete(id);
          throw e;
        }),
    );
  return sources.get(id)!;
}
export function releaseSources(active: Set<string>) {
  for (const [id, p] of sources) {
    if (active.has(id)) {
      clearTimeout(unused.get(id));
      unused.delete(id);
      continue;
    }
    if (unused.has(id)) continue;
    unused.set(
      id,
      window.setTimeout(() => {
        sources.delete(id);
        unused.delete(id);
        void p
          .then((scene) => {
            releaseWindowMask(fitWindows(scene, carById(id)));
            scene.traverse((obj) => {
              if (obj instanceof T.Mesh) {
                obj.geometry.dispose();
                obj.material.dispose();
                for (const t of Object.values(obj.material))
                  if (t instanceof T.Texture) t.dispose();
              }
            });
          })
          .catch(() => {});
      }, 3000),
    );
  }
}
export function drawLayer(ctx: CanvasRenderingContext2D, d: Layer, top: boolean) {
  if (d.hidden) return;
  ctx.save();
  ctx.translate(1024 + d.x * 8, top ? 512 + d.y * 5 : 520 - d.y * 5);
  ctx.rotate(d.turn * rad);
  ctx.transform(((d.flip ? -1 : 1) * d.stretch) / 100, 0, Math.tan(d.skew * rad), 1, 0, 0);
  const size = d.size * 4.2;
  ctx.fillStyle = d.color;
  ctx.globalAlpha = d.alpha / 100;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const stripe = (y: number, h: number) => ctx.fillRect(-1600, y, 3200, h);
  switch (d.type) {
    case 'Roundel':
    case 'Circle':
      ctx.beginPath();
      ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
      ctx.fill();
      if (d.type === 'Circle') break;
      ctx.fillStyle =
        new T.Color(d.color).getHSL({ h: 0, s: 0, l: 0 }).l > 0.35 ? '#0d0f12' : '#fff';
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = size * 0.018;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = 'italic 900 ' + size * 0.57 + 'px Arial';
      ctx.fillText(d.text, 0, 5, size * 0.74);
      break;
    case 'Stripe':
      stripe(-size * 0.19, size * 0.38);
      break;
    case 'Twin stripe':
      stripe(-size * 0.25, size * 0.2);
      stripe(size * 0.05, size * 0.2);
      break;
    case 'Rectangle':
      ctx.fillRect(-size / 2, -size * 0.2, size, size * 0.4);
      break;
    case 'Text':
      ctx.font = 'italic 900 ' + size * 0.46 + 'px Arial';
      ctx.fillText(d.text, 0, 0, size * 3.4);
      break;
    case 'Flames':
      ctx.scale(size / 100, size / 100);
      ctx.fill(
        new Path2D(
          'M-134 25 C-100 5 -141 -8 -164 -5 C-136 -37 -72 3 -46 -12 Q-9 -26 -66 -32 C-28 -50 5 -28 55 -40 C21 -17 -44 -22 -21 -12 C9 4 48 -37 134 -11 C67 -17 64 -4 18 8 C-11 17 30 28 60 11 C50 36 9 27 -22 38 Q-9 29 -49 18 Q-85 5 -134 25 Z',
        ),
      );
      break;
    case 'Checkers':
      ctx.transform(1, 0, -0.34, 1, 0, 0);
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 14; x++)
          if ((x + y) % 2 === 0)
            ctx.fillRect(((x - 7) * size) / 5, ((y - 2) * size) / 5, size / 5, size / 5);
      break;
    case 'Slashes':
      ctx.transform(1, 0, -0.56, 1, 0, 0);
      for (let i = -2; i <= 2; i++)
        ctx.fillRect(i * size * 0.25, -size * 0.47, size * (0.12 - i * 0.027), size * 0.94);
      break;
    case 'Rays':
      for (let i = 0; i < 24; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(size * 1.6, -size * 0.08);
        ctx.lineTo(size * 1.6, size * 0.08);
        ctx.fill();
        ctx.rotate(Math.PI / 12);
      }
      break;
    case 'Speed lines':
      ctx.scale(size / 100, size / 100);
      ctx.fill(
        new Path2D(
          'M-162 10L42 -5L71 -36L192 -36L58 -19L35 9Z M-145 17L20 12L-2 26Z M43 10L64 -13L158 -26L75 -6L59 10Z',
        ),
      );
      break;
    case 'Lightning':
    case 'Chevrons':
      ctx.scale(size / 100, size / 100);
      ctx.fill(
        new Path2D(
          d.type === 'Lightning'
            ? 'M-98 38 L14 -45 L-3 -8 L95 -39 L-25 44 L-9 9Z'
            : 'M-69 35 L-30 -35 H-10 L-49 35ZM-35 35 L4 -35H24 L-15 35ZM0 35L39 -35H59L20 35Z',
        ),
      );
      break;
    default:
      drawDecal(ctx, d, size);
      break;
  }
  ctx.restore();
}
// A single wrap atlas projects onto the car in its stock pose, before any door opens.
// Both sides use independent readable text and all panels share the same coordinates.
const atlases = new WeakMap<Layer[], { map: T.CanvasTexture; uses: number }>();
function releaseWrap(c: Car) {
  const item = atlases.get(c.layers);
  if (item && --item.uses === 0) {
    item.map.dispose();
    atlases.delete(c.layers);
  }
}
function printGlass(c: Car) {
  if (!c.layers.some((d) => !d.hidden && pane(d.surface))) return;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512 * panes.length;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);
  for (const [i, name] of panes.entries()) {
    ctx.save();
    ctx.translate(0, i * 1024);
    ctx.beginPath();
    ctx.rect(0, 0, 2048, 1024);
    ctx.clip();
    for (const d of c.layers) if (d.surface === name) drawLayer(ctx, d, false);
    ctx.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function wrap(c: Car) {
  if (!c.layers.some((d) => !d.hidden && !pane(d.surface))) return;
  const current = atlases.get(c.layers);
  if (current) {
    current.uses++;
    return current.map;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 4096;
  const ctx = canvas.getContext('2d')!;
  for (const [i, s] of ['Left', 'Right', 'Top'].entries()) {
    ctx.save();
    ctx.translate(0, i * 1024);
    ctx.beginPath();
    ctx.rect(0, 0, 2048, 1024);
    ctx.clip();
    for (const d of c.layers)
      if (d.surface === s || (d.surface === 'Both' && i < 2)) drawLayer(ctx, d, i === 2);
    ctx.restore();
  }
  for (const [i, end] of ['Front', 'Rear'].entries()) {
    ctx.save();
    ctx.translate(i * 1024, 3072);
    ctx.beginPath();
    ctx.rect(0, 0, 1024, 1024);
    ctx.clip();
    ctx.translate(-512, 0);
    for (const d of c.layers) if (d.surface === end) drawLayer(ctx, { ...d, x: d.x * 0.52 }, false);
    ctx.restore();
  }
  const m = new T.CanvasTexture(canvas);
  m.colorSpace = T.SRGBColorSpace;
  m.anisotropy = 4;
  atlases.set(c.layers, { map: m, uses: 1 });
  return m;
}
export function panelFor(mesh: T.Mesh, id?: string): Panel {
  const n = mesh.name.toLowerCase(),
    group = mesh.parent?.name;
  if (id && formulaSeats[id]?.accents) {
    if (n === 'body_wing' || n === 'body_wingtip') return 'Boot';
    if (n === 'body_airbox') return 'Roof';
    if (['body_front', 'body_braces', 'body_endplates', 'body_vanes'].includes(n)) return 'Bumpers';
  }
  if ((id === 'eld73' || id === 'must65') && n === 'body_front') return 'Bonnet';
  if (n === 'body_hood' && (id === 'duessj' || id === 'fer550')) return 'Bonnet';
  if ((id === 'eld73' || id === 'must65') && n === 'body_trunk') return 'Boot';
  if (id === 'duessj' && n === 'body_tail') return 'Boot';
  if ((id === 'eld73' || id === 'must65') && (n === 'body_nose' || n === 'body_tail'))
    return 'Bumpers';
  if (id === 'alfa33' || id === 'xkss') {
    if (n === 'body_front') return 'Bonnet';
    if (n === 'body_tail' || n === 'body_rear') return 'Boot';
    if (n === 'body_doorpanel') return 'Doors';
  }
  if (n.includes('mirror')) return 'Mirrors';
  if (n === 'body_cage' || n === 'body_doors' || n === 'body_handles' || /^body_doors_\d+$/.test(n))
    return 'Doors';
  if (n === 'body_roof_m6' || n === 'body_roof' || /^body_roof_\d+$/.test(n)) return 'Roof';
  if (n.startsWith('body_rear_kit') || n.includes('bumper') || /^body_(rear|front)$/.test(n))
    return 'Bumpers';
  if (group === 'hood' || n.startsWith('body_bonnet')) return 'Bonnet';
  if (
    n.startsWith('body_boot') ||
    n === 'body_hatch_lip' ||
    group === 'trunk' ||
    group === 'tailgate'
  )
    return 'Boot';
  if (n.includes('leftdoor') || group?.startsWith('door_')) return 'Doors';
  if (n.includes('roof')) return 'Body';
  return 'Body';
}
function halo(
  parent: T.Object3D,
  x: number,
  z: number,
  len: number,
  width: number,
  color: string,
  alpha: number,
  y = 0.007,
) {
  const cn = document.createElement('canvas');
  cn.width = cn.height = 128;
  const ctx = cn.getContext('2d')!,
    grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.61, '#ffffffcd');
  grad.addColorStop(1, '#ffffff00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const mat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(cn),
    color,
    opacity: alpha,
    transparent: true,
    depthWrite: false,
    blending: color === '#000000' ? T.NormalBlending : T.AdditiveBlending,
  });
  const m = new T.Mesh(new T.PlaneGeometry(len, width), mat);
  m.rotation.x = -Math.PI / 2;
  m.userData.groundPatch = true;
  m.position.set(x, y, z);
  m.renderOrder = color === '#000000' ? 1 : 2;
  parent.add(m);
  return m;
}
type Picker = { tab: Tab; panel?: Panel };
export function preparePanels(body: T.Group, c: Car) {
  retirePlates(body, c);
  removeBumperLamps(body, c);
  removeRearMarkers(body, c);
  removeZenHardware(body, c);
  const spoilerFaces = removeStockSpoiler(body, c);
  const wingFaces = detachFormulaWing(body, c);
  shapeBody(body, c.model, c.bodySurface);
  recessFrontWells(body, c.model, c.wheelDetail);
  fitWells(body, c.model, c.bodySurface, c.widebody === 'Stock');
  installPanels(body, c);
  return { wingFaces, spoilerFaces };
}

export function prepare(source: T.Group, c: Car) {
  const root = new T.Group(),
    body = source.clone(),
    info = carById(c.model),
    vinyl = wrap(c),
    glassInk = printGlass(c);
  root.add(body);
  const { wingFaces } = preparePanels(body, c);
  const material = new Map<string, T.Material>();
  const glassViews: Array<(inside: boolean) => void> = [];
  const unique = (key: string, create: () => T.Material) => {
    if (!material.has(key)) material.set(key, create());
    return material.get(key)!;
  };
  function surface(color: string, metal = 0.3, rough = 0.37, emission = 0) {
    return unique(
      [color, metal, rough, emission].join(':'),
      () =>
        new T.MeshStandardMaterial({
          color,
          metalness: metal,
          roughness: rough,
          emissive: color,
          emissiveIntensity: emission,
          side: T.DoubleSide,
        }),
    );
  }
  function brakeFinish(mesh: T.Mesh, color: string, metal: number, rough: number) {
    if (!mesh.geometry.userData.brakeLight) return surface(color, metal, rough);
    return unique(
      ['brake', color, metal, rough].join(':'),
      () =>
        new T.MeshStandardMaterial({
          color,
          metalness: metal,
          roughness: rough,
          vertexColors: true,
          envMapIntensity: 0.57,
          side: T.DoubleSide,
        }),
    );
  }
  const get = (name: string) => body.getObjectByName(name);
  const mid = c.model === '458';
  const axles = [get('wheel_fl')!.position.x, get('wheel_rl')!.position.x];
  const spec = specOf(c);
  if (spec) {
    const { x, y, z } = sizeFor(info, spec, axles[1] - axles[0]);
    root.scale.set(x, y, z);
  }
  body.position.y = c.ride / 1000;
  const rearParts = new Set<T.Object3D>();
  const rear = wheelAt(c, true);
  if (c.rearWheels)
    for (const name of ['wheel_rl', 'wheel_rr']) get(name)!.traverse((node) => rearParts.add(node));
  body.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const key = o.name.toLowerCase();
    const seat = stockOptic(c.model, key);
    const surround = surroundRegion(key);
    const axle = rearParts.has(o) ? rear : c;
    const mark = (tab: Tab, panel?: Panel) => {
      o.userData = { ...o.userData, tab, panel } satisfies Picker;
    };
    const sedan =
      hasEngineeringPanels(c.model) ||
      pickup(c.model) ||
      c.model === 'neon' ||
      c.model === 'caravan' ||
      hasStudyCabin(c.model);
    if (surround) {
      const finish = windowSurround(c.glass, surround);
      o.visible = finish !== 'Delete';
      if (finish === 'Delete') return;
      o.material =
        finish === 'Polished'
          ? surface('#d1d7de', 0.94, 0.17)
          : finish === 'Satin alloy'
            ? surface('#a6aaad', 0.82, 0.39)
            : finish === 'Trim colour'
              ? surface(c.trim, 0.31, 0.44)
              : finish === 'Body colour'
                ? unique('paintFrame', () => paintMat(c, c.paint, 'Body'))
                : surface('#141619', 0.08, 0.59);
      mark('Paint');
    } else if (key === 'trim_lamp_cages' && c.model === 'km420') {
      o.material =
        c.lampCages === 'Satin black'
          ? surface('#18191c', 0.35, 0.57)
          : c.lampCages === 'Polished'
            ? surface('#c7cdd1', 0.91, 0.19)
            : unique('paintCages', () => paintMat(c, c.paint, 'Body'));
      mark('Lights');
    } else if (key === 'mirror_cabin' && hasStudyCabin(c.model)) {
      o.material = surface('#b9c8ce', 0.95, 0.11);
      mark('Cabin');
    } else if (key === 'steering_wheel' && c.model === 'xkss') {
      o.material = jaguarSteering(c.steering);
      mark('Cabin');
    } else if (sedan && key === 'mirror_rubber') {
      o.material = surface('#16181b', 0.06, 0.58);
      mark('Lights');
    } else if (
      truckBed(c.model)?.gate &&
      c.cargo.bedLiner !== 'Body paint' &&
      ['body_bed_floor', 'body_bed_inner', 'body_boot_inner'].includes(key)
    ) {
      const liner = c.cargo.bedLiner;
      o.material = unique('liner', () =>
        liner === 'Alloy'
          ? surface('#a8a9ab', 0.86, 0.34)
          : liner === 'Rubber'
            ? surface('#1d2023', 0.05, 0.79)
            : surface(c.cargo.linerPaint, 0.22, 0.57),
      );
      mark('Boot');
    } else if (key === 'trim_registration_blank') {
      o.material = surface('#dadbd7', 0.18, 0.38);
      mark('Body');
    } else if (hasStudyCabin(c.model) && /^trim_grille_fins/.test(key)) {
      o.material = unique('fin', () => surface('#555d64', 0.68, 0.29));
      mark('Parts');
    } else if (hasStudyCabin(c.model) && /^trim_grill(?:_lower)?$/.test(key)) {
      o.material = unique('inlet', () => surface('#0c0e11', 0.14, 0.79));
      mark('Parts');
    } else if ((sedan || c.model === 'nisssilvias13') && key.startsWith('body_sill_')) {
      o.material = unique('sill', () => paintMat(c, c.skirtPaint || c.paint, 'Sills', vinyl));
    } else if (key.startsWith('body') || (key.startsWith('mirror') && !key.includes('glass'))) {
      const panel = panelFor(o, c.model),
        color = panel === 'Body' ? c.paint : c[panel] || c.paint;
      const art =
        info.artwork &&
        c.graphics &&
        (panel === 'Body' || formulaSeats[c.model]?.tub || (hasAtlasPanels(c.model) && !c[panel]))
          ? o.material.map
          : undefined;
      o.material = unique('paint' + panel + (art?.uuid ?? ''), () =>
        paintMat(
          c,
          color,
          panel,
          vinyl,
          art,
          panel === 'Body' ? fitWindows(source, info).rails : undefined,
        ),
      );
      mark('Paint', panel);
    } else if (glazed(key)) {
      const side = fitWindows(source, info).inward.has(o.name) ? T.BackSide : T.FrontSide;
      o.material = unique('glass' + side, () => {
        const sheet = new T.MeshPhysicalMaterial({
          color: c.glass.colour,
          roughness: 0.084,
          metalness: 0.13,
          ior: 1.52,
          specularIntensity: 1,
          envMapIntensity: 1.18,
          clearcoat: 1,
          transparent: true,
          depthWrite: false,
          opacity: 0.15 + c.tint * 0.008,
          side,
        });
        glassViews.push(applyGlassPrint(sheet, glassInk, source, info, c));
        return sheet;
      });
      mark('Paint');
    } else if (c.model === 'merc560secclassic' && key.startsWith('trim_sec_')) {
      o.material =
        key === 'trim_sec_wells_plastic'
          ? surface('#1a191a', 0.04, 0.83)
          : surface(
              ((key === 'trim_sec_sill_plastic' || key === 'trim_sec_rocker_plastic') &&
                c.skirtPaint) ||
                c.trim,
              0.29,
              0.4,
            );
      mark('Body');
    } else if (
      (c.model === 'toyogrsupraa90' || c.model === 'nisssilvias13') &&
      key.startsWith('trim_') &&
      key !== 'trim_10'
    ) {
      if (
        key === 'trim_wells' ||
        key === 'trim_chin' ||
        key === 'trim_undertray' ||
        key === 'trim_wiper'
      )
        o.material = surface('#1a191a', 0.04, 0.83);
      else if (key === 'trim_seam' || key === 'trim_lamps')
        o.material = surface('#111114', 0.02, 0.76);
      else if (key === 'trim_reflector')
        o.material = surface('#941210', 0.28, 0.19, c.lamps ? 0.45 : 0.08);
      else if (
        key === 'trim_duct' ||
        key === 'trim_hoodvent' ||
        key === 'trim_sidevent' ||
        key === 'trim_grille'
      )
        o.material = surface('#161719', 0.16, 0.54);
      else if (key === 'trim_sill') o.material = surface(c.skirtPaint || c.trim, 0.38, 0.33);
      else o.material = surface(c.trim, 0.38, 0.33);
      mark(key === 'trim_reflector' ? 'Lights' : 'Body');
    } else if (c.model === 'lamdiablosv' && key.startsWith('trim_sv_')) {
      if (key === 'trim_sv_screen' || key === 'trim_sv_vents')
        o.material = unique('sv mesh', ventMesh);
      else if (key === 'trim_sv_mesh' || key === 'trim_sv_radiator')
        o.material = surface('#1b1e21', 0.47, 0.43);
      else if (key === 'trim_sv_cabin' || key === 'trim_sv_inside_mirror')
        o.material = surface('#2d2c2e', 0.06, 0.72);
      else if (key === 'trim_sv_rings') o.material = surface('#3b3c41', 0.72, 0.27);
      else o.material = surface(c.trim, 0.31, 0.38);
      mark('Body');
    } else if (c.model === 'cheblazerk5' && (key === 'trim_47' || key === 'trim_20')) {
      o.material = surface(c.Bumpers || '#d6dbe1', c.Bumpers ? 0.52 : 0.93, 0.19);
      mark('Body');
    } else if (
      c.model === 'fiapanda' &&
      ['trim_sill_pair', 'trim_93', 'trim_wingmirror_panda'].includes(key)
    ) {
      o.material = surface(c.trim, 0.17, 0.53);
      mark(key === 'trim_wingmirror_panda' ? 'Lights' : 'Body');
    } else if (key.startsWith('arch_return_')) {
      o.material = surface('#242527', 0.06, 0.8);
      mark('Body');
    } else if (key === 'exhaust_bore' || key === 'exhaust_dark') {
      o.material = surface('#111014', 0.15, 0.75);
      mark('Parts');
    } else if (key.includes('badge_')) {
      if (key.startsWith('rim')) o.visible = axle.wheel === 'Stock';
    } else if (key.startsWith('mirror_glass')) {
      o.material = surface('#c6d0dc', 0.96, 0.085);
      mark('Body');
    } else if (/^(rim|wheel$|barrel|centre|lugs)/.test(key)) {
      o.visible = axle.wheel === 'Stock';
      o.material =
        c.model === 'r34' && axle.wheelDetail === 'Refined' && key.startsWith('rim_wheel18_')
          ? unique('spokes:' + axle.rim + axle.spokeFinish, () => {
              const metal = spokeMaterial(axle);
              metal.side = T.DoubleSide;
              return metal;
            })
          : surface(/bolt|lugs/.test(key) ? axle.lug : axle.rim, 0.83, 0.24);
      mark('Wheels');
    } else if (key.startsWith('tire')) {
      if (
        mid ||
        c.model === 'honds2000standard' ||
        (key.startsWith('tire_white_') && axle.sidewall !== 'Plain')
      )
        o.material = surface('#1a191c', 0.02, 0.71);
      mark('Wheels');
    } else if (key.startsWith('caliper') || key.startsWith('brake_body')) {
      o.material = brakeFinish(o, axle.caliper, 0.46, 0.35);
      mark('Wheels');
    } else if (/^(rotor|brake)/.test(key)) {
      o.material = brakeFinish(o, '#696a6d', 0.81, 0.37);
      mark('Wheels');
    } else if (key.startsWith('spoiler')) {
      o.visible = c.wing === 'Stock';
      o.material =
        key === 'spoiler_sv' ? surface(c.trim, 0.43, 0.244) : surface(c.paint, 0.56, 0.24);
      mark('Body');
    } else if (key.startsWith('exhaust')) {
      o.material = key === 'exhaust_sv' ? diabloPipes(c.exhaust) : surface(c.exhaust, 0.94, 0.19);
      mark('Body');
    } else if (c.model === 'lammiura' && key === 'taillight_17') {
      o.material = surface('#ec7618', 0.34, 0.19, c.lamps ? 0.42 : 0.05);
      mark('Lights');
    } else if (
      ((pickup(c.model) ||
        c.model === 'nisssilvias13' ||
        c.model === 'cmu000136' ||
        c.model === 'cmu000959' ||
        c.model === 'must68cvt') &&
        key.startsWith('taillight_reverse')) ||
      (c.model.startsWith('dmi') && key.startsWith('taillight_reverse_')) ||
      (c.model === 'lammiura' && key === 'taillight_19')
    ) {
      o.material = surface('#e7e8db', 0.56, 0.24);
      mark('Lights');
    } else if (pickup(c.model) && (key === 'headlight_liner' || key === 'headlight_bar')) {
      mark('Lights');
    } else if (
      (c.model === 'nisssilvias13' && key.startsWith('indicator_')) ||
      key === 'indicator_560sec'
    ) {
      o.material = unique('marker:amber', () => markerGlass(c.lamps));
      mark('Lights');
    } else if (
      (c.model === 'fiapanda' && key.startsWith('indicator_')) ||
      key === 'indicator_mg' ||
      (pickup(c.model) && key.startsWith('headlight_marker'))
    ) {
      o.material =
        (key === 'indicator_rear' ? tailGlass(c.model, o, c.lamps) : undefined) ??
        surface('#e98c23', 0.25, 0.21, c.lamps ? 0.45 : 0.04);
      mark('Lights');
    } else if (key === 'taillight_surround_mach') {
      const finish = guides.some((g) => g === c.tailStyle) ? c.rearBezel : 'Brushed steel';
      o.material = surface(
        bezelColour(finish, c.paint),
        finish === 'Brushed steel' || finish === 'Bronze' ? 0.84 : 0.47,
        finish === 'Piano black' ? 0.095 : 0.24,
      );
      mark('Lights');
    } else if (/^(taillight|rear_lamp|accent_terzo_deck)/.test(key)) {
      o.material =
        (c.tailStyle === 'Stock' ||
        (c.model === 'r34' && key.startsWith('taillight_rear_light_glassset_001_40'))
          ? tailGlass(c.model, o, c.lamps)
          : undefined) ?? surface('#ab0c12', 0.25, 0.22, c.lamps ? 3 : 0.08);
      mark('Lights');
    } else if (c.model === 'alftipo33tt12' && key === 'headlight_16') {
      o.material = surface('#d9dfe5', 0.87, 0.15, c.lamps ? 0.84 : 0);
      mark('Lights');
    } else if (
      key === 'headlight_marker_601' ||
      key === 'headlight_marker_caravan' ||
      (hasStudyCabin(c.model) && key === 'headlight_marker_' + c.model)
    ) {
      o.material = surface('#ff9823', 0.33, 0.19, c.lamps ? 0.61 : 0.09);
      mark('Lights');
    } else if (key.startsWith('headlight_cover_') || key === 'glass_covers') {
      o.material = unique(
        'lens',
        () =>
          new T.MeshPhysicalMaterial({
            color: '#c5d2eb',
            transparent: true,
            opacity: 0.14,
            depthWrite: false,
            roughness: 0.035,
            clearcoat: 1,
            ior: 1.49,
          }),
      );
      mark('Lights');
    } else if (key.startsWith('headlight_liner_') || key.startsWith('headlight_reflector_')) {
      o.material = key.startsWith('headlight_liner_')
        ? surface('#16171a', 0.16, 0.36)
        : surface('#d1d6dc', 0.93, 0.14);
      mark('Lights');
    } else if (seat) {
      o.material = unique('optic:' + key, () => reflectorGlass(c, seat));
      mark('Lights');
    } else if (
      (key === 'headlight_corner' && c.model === 'eld73') ||
      (key === 'headlight_15' && c.model === 'fer599gto')
    ) {
      o.material = surface('#ef9d42', 0.28, 0.22, c.lamps ? 0.81 : 0.04);
      mark('Lights');
    } else if (c.model === 'lamdiablosv' && key === 'headlight_14' && o.material.map) {
      // The factory map contains clear driving lights, amber indicators
      // and two repeaters. Preserve each colour when the main beams rise.
      if (c.lamps)
        o.material = new T.MeshStandardMaterial({
          map: o.material.map,
          emissiveMap: o.material.map,
          emissive: 0xfff2d8,
          emissiveIntensity: 0.68,
          metalness: 0.47,
          roughness: 0.22,
          side: T.DoubleSide,
        });
      mark('Lights');
    } else if (/^(headlight|lamp|led)/.test(key)) {
      if (c.lamps || mid)
        o.material = surface(c.lamps ? c.light : '#b0b2b3', 0.6, 0.19, c.lamps ? 2.45 : 0);
      mark('Lights');
    } else if (key.startsWith('engine_')) {
      o.material = surface(
        key.includes('pipes') ? c.pipes : key.includes('hose') ? c.hose : c.engine,
        0.52,
        0.32,
      );
      mark('Engine');
    } else if (key.startsWith('boot_')) {
      o.material = surface(c.cargo.trunk, 0.14, 0.68);
      mark('Boot');
    } else if (key.startsWith('seat') || key.startsWith('leather')) {
      const clr = key.startsWith('seat') ? c.seats : c.leather;
      o.material = surface(
        clr,
        0.01,
        c.fabric === 'Leather' ? 0.39 : c.fabric === 'Suede' ? 0.88 : 0.66,
      );
      mark('Cabin');
    } else if (/^(dash|steering|carpet|interior|gauge)/.test(key)) {
      if (/(ticks|needle)/.test(key)) o.material = surface(c.ambient, 0.2, 0.38, 1);
      else if (key.startsWith('dash')) o.material = surface(c.dash, 0.06, 0.63);
      else if (key.startsWith('carpet')) o.material = surface(c.carpet, 0.01, 0.9);
      else if (
        key.startsWith('steering') ||
        ((c.model === 'taurus' || c.model === 'explorer' || c.model === 'patrol') &&
          /^interior_(steering|airbag)/.test(key))
      )
        o.material = surface(c.steering, 0.18, 0.43);
      else if (!key.startsWith('gauge'))
        o.material = surface(
          key.includes('floor') || key === 'interior_carpet' ? c.carpet : c.leather,
          0.14,
          0.66,
        );
      mark('Cabin');
    } else if (/^(chrome|metal|trim_hardware)/.test(key))
      o.material = surface('#c5c7cf', 0.93, 0.156);
    else if (
      mid ||
      /(lip|grill|trim_shell|rear_bumper|trim_.*handle|trim_.*windowtrim|trim_.*carbon|trim_.*plastic)/.test(
        key,
      ) ||
      // The Chevelle export uses a light grey placeholder on the connected
      // undertray, four inner arches and two recessed grille inserts.
      (info.id === 'chechevelle' && key === 'trim_4') ||
      (!info.open && key.startsWith('trim') && c.trim !== '#242830') ||
      (info.id === 'cobra' && key.startsWith('trim') && c.trim !== '#242830')
    ) {
      o.material = surface(c.trim, 0.37, 0.348);
      mark('Body');
    }
  });
  installLiners(body, c);
  for (const id of ['fl', 'fr', 'rl', 'rr']) {
    const seat = fitWheel(get('wheel_' + id)!, c, info.arch, root.scale.x / root.scale.y);
    const patch = halo(root, seat.x, seat.z, seat.length, seat.width, '#000000', 0.96);
    patch.rotation.order = 'YXZ';
    patch.rotation.y = seat.angle;
  }
  const lampMotion = buildOptics(body, c);
  const inserts = fitProjectors(body, c);
  dressS10Lights(body, c);
  dressSupraGrille(body, c);
  const fitted = buildAero(body, c, axles, wingFaces);
  dressStockSills(body, c.model, c.skirtStyle);
  if (
    hasEngineeringPanels(c.model) ||
    hasStudyCabin(c.model) ||
    pickup(c.model) ||
    c.model === 'scsmart16' ||
    c.model === 'fuelprius'
  )
    pickSedanPanels(body, c.model);
  for (const side of ['l', 'r']) {
    const door = get('door_' + side);
    if (door && c.doors) door.rotation.y = door.userData.openAngle ?? (side === 'l' ? -1 : 1);
  }
  const hood = get('hood'),
    boot = get('trunk');
  if (hood && c.hood) hood.rotation.z = mid ? 1 : -1;
  if (boot && c.boot) boot.rotation.z = mid ? -1.03 : 1.08;
  const tail = get('tailgate');
  if (tail && c.boot) tail.rotation.y = 1.15;
  bodyKit(body, c, axles, fitted?.mounts);
  dressGuard(body, c);
  dressPlates(body, c);
  dressBed(body, c, info.height);
  compartments(body, c);
  dressBlazer(body, c);
  dressPanda(body, c);
  dressCoupe(body, c);
  dressFastback(body, c);
  dressRoadster(body, c);
  dressE36(body, c);
  if (!inserts) dressReflectors(body, c);
  dressGrandPrix(body, c);
  dressRacingSeat(body, c);
  dressM6(body, c);
  dressChevelle(body, c);
  dressYarisLights(body, c);
  dressCamryLights(body, c);
  dressRogueLights(body, c);
  dressBMWSedanLights(body, c);
  dressNeonLights(body, c);
  dressLfaBody(body, c);
  dressR32Body(body, c);
  dressGTOneFenders(body, c);
  dressPrototypeHardware(body, c);
  dressNeonCabin(body, c);
  dressCaravanCabin(body, c);
  dressStudyCabin(body, c);
  dressSeven(body, c);
  dressSedanDash(body, c);
  dressTruckCabin(body, c);
  if (c.model === 'fuelprius') dressPriusDash(body, c);
  dressSedanSeats(body, c);
  if (c.model === 'bmwm5e34') faceE34Panels(source, body);
  const meters: Array<(value: number | null) => void> = [];
  let reading: number | null = null;
  body.traverseVisible((o) => {
    if (typeof o.userData.previewSpeed === 'function') meters.push(o.userData.previewSpeed);
    if (!(o instanceof T.Mesh) || o.material.transparent) return;
    if (o.material.userData.bayPaint) panelShade(o.geometry);
    o.castShadow = true;
    o.receiveShadow = true;
  });
  root.add(groundContact(body, info.length, info.width));
  if (c.lighting.under)
    for (const s of [-1, 1])
      halo(root, 0, s * (info.width / 2 - 0.12), 3.64, 1.18, c.lighting.neon, 0.93, 0.011);
  const beams = c.lamps ? projectBeams(body, c, info.length) : undefined;
  root.traverse((o) => {
    if (!o.userData.groundPatch) o.layers.enable(reflectedLayer);
  });
  return {
    root,
    body,
    lampMotion,
    beams,
    // Single sheets need the reverse face when the camera enters the cabin.
    // Keep the comparison in sync and avoid doubling the exterior opacity.
    driverGlass(inside: boolean) {
      for (const view of glassViews) view(inside);
    },
    previewSpeed(value: number | null) {
      if (reading === value) return;
      reading = value;
      for (const update of meters) update(value);
    },
    dispose() {
      beams?.dispose();
      root.removeFromParent();
      root.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        if (o instanceof T.InstancedMesh) o.dispose();
        if (!o.geometry.userData.shared) o.geometry.dispose();
        if (!o.material.userData.shared) {
          if (!o.material.map?.userData.shared) o.material.map?.dispose();
          o.material.dispose();
        }
      });
      releaseWrap(c);
      glassInk?.dispose();
    },
  };
}
