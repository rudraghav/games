import * as T from 'three';
import { utilitySill } from './UtilitySill';
import { utilityBumper, utilityOutlet, liftedArch } from './UtilitySeats';
import { intakeCarrier } from './IntakeCarrier';
import { truckClearance } from './PickupFit';
import { pickup, ranger } from './TruckSpecs';
import { formulaWing, usesWing } from './FormulaWing';
import { formulaTail, tailSeats } from './FormulaTail';
import { formulaSeats } from './FormulaSeats';
import {
  shoulder,
  overriderCaps,
  turboLampEdge,
  backedReturn,
  flangeCurve,
  lampClearance,
  lampLimit,
  lampFloor,
  rearLanding,
  e36Seam,
  e66Nose,
} from './BumperFit';
import { circuitPorts, fairSection, fasciaNormal } from './FasciaCurve';
import type { PartRange } from './PartFocus';
import { sedanBumper, sedanSills, retireInserts } from './SedanFit';
import { priusGrille, priusInsert } from './PriusGrille';
import { sedanGrille, fortwoInsert, studyGrilleParts } from './SedanGrille';
import { VentLayout } from './Vent';
import { bumperEnds, type BumperEnds } from './BumperEnds';
import { smartTail } from './SmartTail';
import { diabloRear } from './DiabloBumper';
import { r34Bumper } from './R34Fit';
import { gtoValance, gtoGrille } from './GtoValance';
import { paintMat } from './Finish';
import {
  sillSheets,
  sillLift,
  sillSection,
  sillSpan,
  sillRim,
  sillSeats,
  stepRim,
  stepRise,
  recessedSill,
} from './SillFit';
import { intakeSeat, panelMap, bondedRoof, type Skin } from './IntakeFit';
import { flareSeat } from './ArchLiner';
import { archProbe, archSeat, archSeam } from './ArchFit';
import { Replacement, isStockSurface, stockCoordinates } from './Replace';
import { aeroOptions, stockIntakes, type AeroKey } from './AeroFields';
import { grilleCore, coreMetal } from './GrilleCore';
import { openSupra } from './SupraGrille';
import { openSecGrille } from './SecPanels';
export { aeroFields, aeroOptions, type AeroKey } from './AeroFields';
import { carById, hasAtlasPanels, type Car, type Vehicle } from './model';

type XYZ = [number, number, number];
type UV = [number, number];
type Surface = (u: number, v: number) => XYZ;
type Finish =
  | 'paint'
  | 'bumper'
  | 'sill'
  | 'trim'
  | 'aero'
  | 'shadow'
  | 'alloy'
  | 'polished'
  | 'grille'
  | 'exhaust'
  | 'red'
  | 'glass'
  | 'bonnet'
  | 'roof';
const clamp = T.MathUtils.clamp;
const mix = T.MathUtils.lerp;
const sides = [-1, 1];
const pi = Math.PI;

function interpolate(points: number[], u: number) {
  const index = clamp(u, 0, 1) * (points.length - 1);
  const i = Math.floor(index);
  return mix(points[i], points[Math.min(i + 1, points.length - 1)], index - i);
}
function fill(samples: number[], fallback: (t: number) => number) {
  const values = samples.map((value, i) => {
    if (value > 0) return value;
    let a = i,
      b = i;
    while (a >= 0 && !samples[a]) a--;
    while (b < samples.length && !samples[b]) b++;
    if (a >= 0 && b < samples.length) return mix(samples[a], samples[b], (i - a) / (b - a));
    return fallback(i / (samples.length - 1));
  });
  return values.map((x, i) => 0.25 * ((values[i - 1] ?? x) + 2 * x + (values[i + 1] ?? x)));
}

// Read the shared, closed body in car coordinates once per imported mesh.
// A longitudinal slice describes the upper deck, lower sill and wheel arch.
// Transverse slices follow each bumper around the front and rear corners.
type Positions = T.BufferAttribute | T.InterleavedBufferAttribute;
const measurements = new WeakMap<Positions, { panels: Skin[]; fit: ReturnType<typeof scan> }>();
// Intersect the painted skin with a plane just off the centre seam. Sparse
// bonnets often have no vertices along the scoop's footprint.
function section(position: Positions, index: T.BufferAttribute, line: number[], length: number) {
  const bins = line.length - 1;
  for (let i = 0; i + 2 < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    const az = position.getZ(a) - 0.029,
      bz = position.getZ(b) - 0.029,
      cz = position.getZ(c) - 0.029;
    if (Math.min(az, bz, cz) > 0 || Math.max(az, bz, cz) < 0) continue;
    const ax = position.getX(a),
      bx = position.getX(b),
      cx = position.getX(c);
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(det) < 1e-10) continue;
    const start = Math.max(0, Math.ceil((0.5 + Math.min(ax, bx, cx) / length) * bins));
    const end = Math.min(bins, Math.floor((0.5 + Math.max(ax, bx, cx) / length) * bins));
    for (let j = start; j <= end; j++) {
      const x = (j / bins - 0.5) * length;
      const u = ((bz - cz) * (x - cx) - (cx - bx) * cz) / det;
      const v = ((cz - az) * (x - cx) - (ax - cx) * cz) / det;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const y = u * position.getY(a) + v * position.getY(b) + (1 - u - v) * position.getY(c);
      if (y > line[j]) line[j] = y;
    }
  }
}
function scan(car: Vehicle, attributes: Skin[], axles: number[]) {
  const half = car.length * 0.5;
  const width = car.width * 0.5;
  const crowns = archProbe(axles, car.arch, width);
  const bins = 80;
  const deck = Array<number>(bins + 1).fill(0);
  const sill = deck.slice(),
    arch = deck.slice(),
    center = deck.slice();
  const nose = Array<number>(25).fill(0),
    tail = nose.slice(),
    noseTrim = nose.slice(),
    tailTrim = nose.slice();
  let bottom = Infinity;
  // Fit the sill between the arches. A wheel arch can hang much lower
  // than the actual sill on a van. Open-wheel cars have narrow sidepods.
  let sideWidth = 0;
  const floor = Array<number>(28).fill(Infinity);
  const lowerTrim = floor.slice();
  const ends = [Array<number>(35).fill(Infinity), Array<number>(35).fill(Infinity)];
  let trimWidth = 0;
  for (const { position: attribute, index, trim } of attributes) {
    if (index && !trim) section(attribute, index, center, car.length);
    for (let i = 0; i < attribute.count; i++) {
      const x = attribute.getX(i),
        y = attribute.getY(i),
        z = Math.abs(attribute.getZ(i));
      if (!Number.isFinite(x + y + z) || z > width * 1.2 || y < 0.055 || y > car.height * 1.12)
        continue;
      if (!trim) crowns.sample(attribute, i);
      const k = Math.round(clamp((x + half) / car.length, 0, 1) * bins);
      if (!trim && z < width * 0.53) deck[k] = Math.max(y, deck[k]);
      if (z > width * 1.075 || y > car.waist * 0.94) continue;
      if (
        x > axles[0] + car.arch + 0.06 &&
        x < axles[1] - car.arch - 0.06 &&
        y < Math.max(0.5, car.waist * 0.55)
      ) {
        const bin = Math.floor((24 * z) / width);
        const surface = trim ? lowerTrim : floor;
        surface[bin] = Math.min(surface[bin], y);
        if (trim) trimWidth = Math.max(trimWidth, z);
        else sideWidth = Math.max(sideWidth, z);
      }
      if (Math.abs(x) > half * 0.4 && z < width * (x < 0 ? 0.352 : 0.724)) {
        const strip = ends[x < 0 ? 0 : 1];
        const i = Math.floor((Math.abs(x) / half) * 32);
        if (i < strip.length) strip[i] = Math.min(strip[i], y);
      }
      if (trim) {
        if (Math.abs(x) > half * 0.4 && y < car.waist * 0.73) {
          const sample = x < 0 ? noseTrim : tailTrim;
          const j = Math.round(clamp(z / width, 0, 1) * 24);
          sample[j] = Math.max(sample[j], Math.abs(x));
        }
        continue;
      }
      if (y < car.waist * 0.5 && Math.abs(x) < half * 0.55) {
        sill[k] = Math.max(z, sill[k]);
        if (z > width * 0.62) bottom = Math.min(y, bottom);
      }
      arch[k] = Math.max(z, arch[k]);
      if (Math.abs(x) < half * 0.4 || y > car.waist * 0.73) continue;
      const j = Math.round(clamp(z / width, 0, 1) * 24);
      const end = x < 0 ? nose : tail;
      end[j] = Math.max(Math.abs(x), end[j]);
    }
  }
  const underside = clamp(
    Number.isFinite(bottom) ? bottom : car.arch * 0.54,
    0.095,
    car.arch * 1.28,
  );
  for (let i = 0; i <= bins; i++) {
    if (center[i] > 0.5 && center[i] > deck[i] - 0.142 && center[i] < car.height * 1.1)
      deck[i] = center[i];
  }
  const profile = fill(deck, (t) =>
    t < 0.32 ? car.waist * 0.87 : t > 0.7 ? car.deck : car.height,
  );
  if (sideWidth < 0.29 * width) sideWidth = trimWidth;
  const narrow = car.type === 'Race' && sideWidth > width * 0.29 && sideWidth < width * 0.865;
  const rockerWidth = narrow ? sideWidth : width;
  const sillBin = Math.floor((rockerWidth / width) * 18);
  let sillBase = Math.min(...floor.slice(sillBin));
  if (!Number.isFinite(sillBase)) sillBase = Math.min(...lowerTrim.slice(sillBin));
  // A short sill rail spans 81 mm from 35 mm below its mounting line.
  // On lifted trucks even its top can sit below both the paint and trim.
  // Move the entire rail up to the first real surface in that case.
  const lowRail = Math.min(sillBase, ...lowerTrim.slice(sillBin));
  const raised = Number.isFinite(lowRail) && lowRail > 0.45 - 0.035 + 0.081;
  const rockerBase = raised
    ? lowRail
    : Number.isFinite(sillBase)
      ? Math.min(0.45, sillBase)
      : underside;
  const rocker = fill(sill, () => rockerWidth * 0.95);
  const shoulders = fill(arch, () => width);
  const along = (data: number[], x: number) => interpolate(data, x / car.length + 0.5);
  const endProfile = (data: number[], axle: number) => {
    // Bound the tip by several occupied lateral strips. A single remote
    // tow hook or stray chrome vertex can distort the declared length.
    const samples = data.filter(Boolean).sort((a, b) => a - b);
    const peak = samples.at(-1) ?? half;
    const longest =
      samples.length >= 6
        ? Math.min(peak, samples[Math.floor(samples.length * 0.86)] + 0.08)
        : peak;
    const minLength = Math.min(half - 0.16, Math.abs(axle) + car.arch + 0.177);
    const tip = clamp(longest, minLength, half + 0.085);
    const line = fill(data, (t) => tip - 0.32 * t ** 5);
    // Smooth through the grille and the seam between mirrored halves.
    // Preserve the corner radius where the bumper meets the wheel arch.
    const centre = Array.from({ length: 4 }, (_, i) => Math.max(line[i], tip - 0.025));
    const datum = (centre[0] + centre[1] + centre[2]) / 3;
    for (let i = 0; i < 3; i++) line[i] = mix(datum, centre[i], (i * i) / 9);
    return (z: number) => {
      const t = Math.min(1, Math.abs(z) / width);
      // Ignore holes in the original grille, tow hooks and isolated vertices.
      return clamp(interpolate(line, t), tip - 0.025 - 0.38 * t ** 6, tip);
    };
  };
  // Single-seaters can have carbon nose and tail assemblies entirely
  // separate from the handful of painted panels.
  function backedByTrim(paint: number[], trim: number[]) {
    if (Math.max(...paint) > half - 0.19 || trim.filter((x) => x > half - 0.19).length < 4)
      return paint;
    return paint.map((x, i) => Math.max(x, trim[i]));
  }
  const front = endProfile(backedByTrim(nose, noseTrim), axles[0]),
    rear = endProfile(backedByTrim(tail, tailTrim), axles[1]);
  const floorAt = (end: number[], x: number) => {
    const y = Math.min(...end.slice(Math.floor((x / half) * 32)));
    return Number.isFinite(y) ? y : 0;
  };
  const frontBase = floorAt(ends[0], front(0) - 0.42);
  const noseBase = floorAt(ends[0], front(0) - 0.14);
  const rearBase = floorAt(ends[1], rear(0) - 0.268);
  const clearance = clamp(underside * 0.82, 0.125, 0.35);
  // Substitute the raised chassis datum only when the normal fascia
  // would end below the tail panel. Exhaust tips follow the same mount.
  // Raised off-road noses can start above the top of a standard bumper.
  // The forward band keeps the axle or skid plate out of this measurement.
  const frontClearance =
    car.id === 'scgto67' ? 0.204 : noseBase > clearance + 0.46 ? noseBase - 0.104 : clearance;
  const rearClearance =
    car.id === 'scgto67'
      ? 0.238
      : raised && rearBase > clearance + 0.49
        ? rockerBase - 0.035
        : clearance;
  const planes = new Map<number, ReturnType<typeof panelMap>>();
  function sheet(side: number) {
    if (!planes.has(side))
      planes.set(side, panelMap(attributes, car.length, width, car.height, side));
    return planes.get(side)!;
  }
  return {
    half,
    width,
    front,
    rear,
    frontBase,
    frontClearance,
    noseBase,
    rearBase,
    rearClearance,
    underside,
    rockerWidth,
    rockerBase,
    lift: crowns.lift,
    sheet,
    fallback: (x: number) => along(profile, x),
    sill: (x: number) => clamp(along(rocker, x), rockerWidth * 0.81, rockerWidth * 1.03),
    arch: (x: number) => clamp(along(shoulders, x), width * 0.85, width * 1.05),
  };
}
type Fit = ReturnType<typeof scan>;
function fitBody(body: T.Group, info: Vehicle, axles: number[]) {
  const attributes: Skin[] = [];
  const trim: T.Mesh[] = [];
  body.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || !obj.visible || !isStockSurface(obj.name)) return;
    // The 170 S and Miller-Meteor bonnet halves meet on a raised chrome rib.
    if (
      /^trim|^bumper|^grill/i.test(obj.name) ||
      (info.id === 'mer170s' && obj.name === 'chrome_0') ||
      (info.id === 'cmu000568' && obj.name === 'chrome_8')
    )
      trim.push(obj);
    if (!obj.name.startsWith('body')) return;
    const attr = obj.geometry.getAttribute('localCar');
    if (attr) attributes.push({ position: attr, index: obj.geometry.index });
  });
  const key = attributes[0]?.position;
  if (!key) return scan(info, [], axles);
  if (trim.length) {
    body.updateWorldMatrix(true, true);
    const worldToBody = body.matrixWorld.clone().invert();
    for (const mesh of trim)
      attributes.push({
        position: stockCoordinates(mesh, worldToBody),
        index: mesh.geometry.index,
        trim: true,
      });
  }
  // Alternate fitted panels can share the first body mesh with stock.
  // Compare all panel buffers, including unindexed trim.
  const hit = measurements.get(key);
  if (
    hit &&
    hit.panels.length === attributes.length &&
    attributes.every(
      ({ position, index }, i) =>
        position === hit.panels[i].position && index === hit.panels[i].index,
    )
  )
    return hit.fit;
  const fit = scan(info, attributes, axles);
  measurements.set(key, { panels: attributes, fit });
  return fit;
}

type Batch = { points: number[]; indices: number[]; skin?: number[] };
// Each patch has its own edge normals. Combine patches by finish so that a
// perforated grille or a bank of louvres still only needs one draw per metal.
class Panels {
  batches = new Map<Finish, Batch>();
  private ranges = new Map<Finish, PartRange[]>();
  private currentPart: AeroKey = 'frontBumper';
  set part(next: AeroKey) {
    for (const [key, batch] of this.batches) {
      const ranges = this.ranges.get(key) ?? [];
      const first = ranges.at(-1)?.end ?? 0,
        end = batch.indices.length / 3;
      if (end > first) ranges.push({ part: this.currentPart, first, end });
      this.ranges.set(key, ranges);
    }
    this.currentPart = next;
  }
  constructor(
    private parent: T.Object3D,
    private origin = new T.Vector3(),
    readonly replacement = new Replacement(),
  ) {}
  patch(finish: Finish, nx: number, ny: number, surface: Surface) {
    let batch = this.batches.get(finish);
    if (!batch) {
      batch = { points: [], indices: [] };
      this.batches.set(finish, batch);
    }
    const base = batch.points.length / 3;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const p = surface(i / nx, j / ny);
        batch.points.push(p[0] - this.origin.x, p[1] - this.origin.y, p[2] - this.origin.z);
        if (i === nx || j === ny) continue;
        const a = base + j * (nx + 1) + i,
          b = a + 1,
          c = a + nx + 1,
          d = c + 1;
        batch.indices.push(a, b, c, b, d, c);
      }
    }
  }
  // Connect successive rings. Used for both bent tailpipe rims and fasteners.
  ring(finish: Finish, axis: 'x' | 'z', at: XYZ, profile: UV[], steps = 24, tilt = 0, stretch = 1) {
    for (let j = 1; j < profile.length; j++) {
      this.patch(finish, steps, 1, (u, v) => {
        const r = mix(profile[j - 1][1], profile[j][1], v);
        const b = r * Math.sin(u * 2 * pi),
          c = r * Math.cos(u * 2 * pi) * stretch;
        const a = mix(profile[j - 1][0], profile[j][0], v) + b * tilt;
        return [at[0] + (axis === 'x' ? a : c), at[1] + b, at[2] + (axis === 'x' ? c : a)];
      });
    }
  }
  stitch(finish: 'bumper' | 'sill', fill: (batch: Batch) => void) {
    const batch = this.batches.get(finish) ?? { points: [], indices: [] };
    fill(batch);
    this.batches.set(finish, batch);
  }
  perforated(
    ports: VentLayout,
    face: Face,
    sign: number,
    inner: number,
    ends?: Pick<BumperEnds, 'roll'>,
  ) {
    const batch: Batch = this.batches.get('bumper') ?? { points: [], indices: [] };
    ports.fill(
      batch,
      (u, v) => face(u, v, 0),
      ends?.roll ??
        (([x, y, z], u) => {
          // Follow the wheel-side tangent, cross the cut by 5 mm and roll
          // under the remaining paint. Bound the return on short overhangs.
          const end = clamp(inner - 0.005, sign * x - 0.086, sign * x - 0.015);
          const a = Math.sin((u * pi) / 2);
          const turn = 1 - Math.cos((u * pi) / 2);
          return [
            sign * mix(sign * x, end, a),
            y,
            z - Math.sign(z) * (0.041 * turn * turn - 0.0015 * a),
          ];
        }),
      (index, u, v) => {
        const n = fasciaNormal(face, u, v);
        if (n) (batch.skin ??= []).push(index, ...n);
      },
    );
    this.batches.set('bumper', batch);
  }
  finish(material: (key: Finish) => T.Material) {
    this.part = this.currentPart;
    for (const [key, batch] of this.batches) {
      const g = new T.BufferGeometry();
      const pos = new T.Float32BufferAttribute(batch.points, 3);
      g.setAttribute('position', pos);
      const local = pos.clone();
      for (let i = 0; i < local.count; i++)
        local.setXYZ(
          i,
          pos.getX(i) + this.origin.x,
          pos.getY(i) + this.origin.y,
          pos.getZ(i) + this.origin.z,
        );
      g.setAttribute('localCar', local);
      g.setIndex(batch.indices);
      g.computeVertexNormals();
      if (batch.skin) {
        const normals = g.attributes.normal;
        const data = batch.skin;
        for (let i = 0; i < data.length; i += 4)
          normals.setXYZ(data[i], data[i + 1], data[i + 2], data[i + 3]);
      }
      const mesh = new T.Mesh(g, material(key));
      mesh.name = 'aero_' + key;
      mesh.castShadow = true;
      mesh.userData.tab = 'Parts';
      mesh.userData.partRanges = this.ranges.get(key);
      this.parent.add(mesh);
    }
  }
}

function materials(body: T.Group, car: Car) {
  const paints = new Map<string, T.Material>();
  let shoulderPaint: T.MeshPhysicalMaterial | undefined;
  body.traverse((m) => {
    if (
      m instanceof T.Mesh &&
      m.name.startsWith('body') &&
      m.material instanceof T.MeshPhysicalMaterial
    ) {
      paints.set(m.material.color.getHexString(), m.material);
      if (
        hasAtlasPanels(car.model) &&
        (m.name === 'body_bumper_front' || m.name === 'body_bumper_rear')
      )
        shoulderPaint = m.material;
      if (
        m.name === 'body_front_bumper' &&
        (car.model === 'toycamry12' || car.model === 'toyaris10' || car.model === 'nisrogue20')
      )
        shoulderPaint = m.material;
    }
  });
  const palette: Record<Finish, [string, number, number, number?]> = {
    sill: [car.skirtPaint || car.paint, 0.61, 0.24],
    paint: [car.paint, 0.61, 0.24],
    bumper: [car.Bumpers || car.paint, 0.61, 0.24],
    bonnet: [car.Bonnet || car.paint, 0.61, 0.24],
    roof: [car.Roof || car.paint, 0.61, 0.24],
    trim: [car.trim, 0.42, 0.32],
    aero: [car.aero, 0.53, 0.25],
    shadow: ['#060709', 0.07, 0.81],
    alloy: ['#697079', 0.8, 0.28],
    grille: coreMetal(car),
    polished: ['#e2e6ed', 0.92, 0.18],
    exhaust: [car.exhaust, 0.92, 0.18],
    red: ['#d51511', 0.36, 0.2, car.lamps ? 1.15 : 0.19],
    glass: [car.lamps ? car.light : '#bec8cf', 0.55, 0.18, car.lamps ? 2 : 0.08],
  };
  const cache = new Map<Finish, T.Material>();
  return (key: Finish) => {
    const [color, metalness, roughness, emissiveIntensity = 0] = palette[key];
    if (key === 'bonnet' || key === 'roof' || key === 'sill') {
      // A separate finish prevents a fused stock door mask from tinting
      // the skirt whenever both panels happen to share their base paint.
      const panel = key === 'roof' ? 'Roof' : key === 'sill' ? 'Sills' : 'Bonnet';
      if (!cache.has(key)) cache.set(key, paintMat(car, color, panel));
      return cache.get(key)!;
    }
    // Colour matching alone can accidentally reuse a door's carbon or vinyl
    // mask. Carry the exact shoulder finish across the new lower valance.
    if (key === 'bumper' && shoulderPaint) {
      if (!shoulderPaint.map) return shoulderPaint;
      // Factory artwork is UV mapped on the original skin. A replacement
      // has no such atlas coordinates, so use the selected clear coat.
      if (!cache.has(key)) cache.set(key, paintMat(car, color, 'Bumpers'));
      return cache.get(key)!;
    }
    if (['paint', 'bumper'].includes(key)) {
      const original = paints.get(color.slice(1).toLowerCase());
      if (original) return original;
    }
    if (!cache.has(key))
      cache.set(
        key,
        new T.MeshStandardMaterial({
          color,
          metalness,
          roughness,
          side: T.DoubleSide,
          emissive: color,
          emissiveIntensity,
        }),
      );
    return cache.get(key)!;
  };
}

type Face = (u: number, v: number, depth: number) => XYZ;
// A four-sided aperture with a rolled surround, a deep black return and
// an independently curved backplane. All dimensions follow the host fascia.
function duct(
  p: Panels,
  face: Face,
  bottom: UV,
  top: UV,
  y0: number,
  y1: number,
  finish: Finish = 'trim',
  depth = 0.033,
  layout?: VentLayout,
  side = 1,
) {
  if (layout) {
    const map = layout.open(bottom, top, y0, y1, side);
    const extent = Math.abs(bottom[1] - bottom[0]);
    const broad = extent > 0.52;
    const recess = broad ? Math.min(0.041, depth + 0.006) : 0.022;
    const surface: Face = (u, v, d) => {
      const [z, y] = map(u, v);
      return face(z, y, d - recess);
    };
    // The bed is inside the opening. A black return leads out to the
    // painted roll, which meets the fascia at the original face depth.
    p.patch('shadow', broad ? 48 : 20, 14, (u, v) => surface(u, v, -0.002));
    for (const edge of [0, 1])
      for (const vertical of [false, true]) {
        const profile = (u: number, k: number, d: number) => {
          const a = mix(-k, 1 + k, u),
            b = edge ? 1 + k : -k;
          return vertical ? surface(b, a, d) : surface(a, b, d);
        };
        const steps = vertical ? 27 : broad ? 42 : 18;
        const thin = broad ? 0.012 : 0.022;
        p.patch('trim', steps, 4, (u, v) =>
          profile(u, -thin * (1 - v), mix(-0.004, recess + 0.002, v)),
        );
        p.patch(finish, steps, 4, (u, v) =>
          profile(u, v * thin * 1.72, recess + 0.002 + 0.004 * Math.sin(pi * v)),
        );
        p.patch(finish, steps, 1, (u, v) =>
          profile(u, thin * (1.72 + v * 0.54), recess + 0.002 - 0.006 * v),
        );
      }
    return surface;
  }
  const surface: Face = (u, v, d) =>
    face(mix(mix(bottom[0], bottom[1], u), mix(top[0], top[1], u), v), mix(y0, y1, v), 0.009 + d);
  // Follow the chin's radius closely enough that its paint cannot cut
  // through the dark recess between widely separated vertices.
  const broad = Math.abs(bottom[0] - bottom[1]) > 0.72;
  p.patch('shadow', broad ? 44 : 16, broad ? 14 : 9, (u, v) => surface(u, v, 0));
  for (const edge of [0, 1]) {
    for (const vertical of [false, true]) {
      const lip = (u: number, v: number, d: number) => {
        const a = mix(-v, 1 + v, u),
          b = edge === 0 ? -v : 1 + v;
        return vertical ? surface(b, a, d) : surface(a, b, d);
      };
      const steps = vertical ? 9 : broad ? 36 : 16;
      p.patch('trim', steps, 1, (u, v) => lip(u, v * 0.015, v * depth));
      p.patch(finish, steps, 2, (u, v) =>
        lip(u, 0.015 + 0.025 * v, depth + 0.003 * Math.sin(v * pi)),
      );
      p.patch(finish, steps, 1, (u, v) => lip(u, 0.04 + 0.034 * v, depth - (depth + 0.009) * v));
    }
  }
  return surface;
}
function fins(
  p: Pick<Panels, 'patch'>,
  face: Face,
  count: number,
  vertical = false,
  finish: Finish = 'alloy',
  size = 0.018,
) {
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    const at = (u: number, v: number, d: number) => (vertical ? face(v, u, d) : face(u, v, d));
    p.patch(finish, 12, 1, (u, v) => at(u, t + v * size, 0.007 + v * 0.012));
    p.patch(finish, 12, 1, (u, v) => at(u, t + size + v * size, 0.019 - v * 0.002));
  }
}
// A90 has three returns. Use the measured skin at the outside of each
// roll, then a smaller screen and a dark cavity behind it.
function supraDucts(body: T.Group, p: Panels, c: Car) {
  const openings = openSupra(body);
  if (!openings) return false;
  p.part = 'grilleStyle';
  for (const [i, face] of openings.entries()) {
    const inset: Face = (u, v, d) => face(0.026 + 0.948 * u, 0.042 + 0.916 * v, d);
    const screen: Face = (u, v, d) => inset(u, v, d - 0.012);
    p.patch('shadow', 28, 10, (u, v) => inset(u, v, -0.044));
    for (const t of [0, 1]) {
      for (const across of [true, false]) {
        const at = (u: number, f: number, d: number) => {
          const x = across ? u : t,
            y = across ? t : u;
          return face(mix(x, 0.026 + 0.948 * x, f), mix(y, 0.042 + 0.916 * y, f), d);
        };
        const n = across ? 42 : 22;
        p.patch('trim', n, 2, (u, v) => at(u, v, 0.002 + 0.004 * Math.sin(Math.PI * v)));
        p.patch('trim', n, 1, (u, v) => at(u, 1, 0.002 - 0.046 * v));
      }
    }
    // The centre accepts the full design library. The side ducts share
    // pitch, gauge and finish on a mesh build, otherwise retain fine cells.
    if (
      c.grilleStyle === 'Honeycomb' ||
      c.grilleStyle === 'Mesh' ||
      (!i && c.grilleStyle !== 'Stock')
    ) {
      grille(p, screen, c.grilleStyle, c.shaping.grilleStyle, c.intakes.grille);
    } else {
      const core = { ...stockIntakes.grille, pitch: i ? 21 : 26, gauge: i ? 2.4 : 3.2 };
      grilleCore('Honeycomb', screen, core, (nx, ny, surface) => p.patch('trim', nx, ny, surface));
    }
  }
  return true;
}

export function dressSupraGrille(body: T.Group, c: Car) {
  if (c.model !== 'toyogrsupraa90' || c.frontBumper !== 'Stock' || c.grilleStyle !== 'Stock')
    return;
  const p = new Panels(body);
  if (supraDucts(body, p, c)) p.finish(materials(body, c));
}

function grille(
  target: Panels,
  base: Face,
  style: Car['grilleStyle'],
  relief = 100,
  core = stockIntakes.grille,
) {
  // Recolour only the insert metals. Keep adjoining trim, factory chrome
  // and the metal on other parts of the bumper in their existing batches.
  const p: Pick<Panels, 'patch'> =
    core.finish === 'Original'
      ? target
      : {
          patch(metal, nx, ny, surface) {
            target.patch(
              metal === 'alloy' || metal === 'polished' ? 'grille' : metal,
              nx,
              ny,
              surface,
            );
          },
        };
  const face: Face = (u, v, d) => base(u, v, (d * relief) / 100);
  if (style === 'Honeycomb' || style === 'Mesh') {
    grilleCore(style, face, core, (nx, ny, surface) => p.patch('alloy', nx, ny, surface));
    return;
  }
  if (style === 'Crossbar') {
    fins(p, face, 14, true, 'trim', 0.015);
    p.patch('polished', 26, 6, (u, v) =>
      face(u, 0.368 + 0.233 * v, 0.024 + 0.016 * Math.sin(v * pi)),
    );
    p.patch('aero', 20, 2, (u, v) => face(u, 0.456 + 0.057 * v, 0.042));
  }
  if (style === 'Intercooler') {
    p.patch('alloy', 22, 6, (u, v) => face(u, v, 0.005));
    fins(p, face, 12, false, 'polished', 0.016);
    for (const side of [0, 1]) {
      p.patch('trim', 5, 2, (u, v) =>
        face(side + (side ? -1 : 1) * u * 0.078, v, 0.037 + 0.009 * Math.sin(pi * u)),
      );
      p.patch('polished', 4, 3, (u, v) =>
        face(side + (side ? -1 : 1) * (0.095 + 0.025 * u), v, 0.029),
      );
    }
  }
  if (style === 'Split') {
    for (const side of sides) {
      const sideFace: Face = (u, v, d) => face(0.5 + side * (0.045 + u * 0.455), v, d);
      fins(p, sideFace, 8, true, 'polished', 0.022);
    }
    p.patch('bumper', 7, 4, (u, v) =>
      face(0.5 + (u - 0.5) * (0.081 + 0.047 * (1 - v) ** 3), v, 0.016 + 0.037 * Math.sin(pi * u)),
    );
  }
  if (style === 'Vane') {
    for (const side of sides)
      for (let i = 0; i < 6; i++) {
        p.patch('alloy', 8, 3, (u, v) =>
          face(0.5 + side * (u * 0.082 + i * 0.067), 0.055 + 0.89 * u, 0.008 + 0.032 * v),
        );
        p.patch('polished', 8, 1, (u, v) =>
          face(0.5 + side * (u * 0.082 + i * 0.067 + 0.013 * v), 0.055 + 0.89 * u, 0.039),
        );
      }
  }
  if (style === 'Vertical') fins(p, face, 21, true, 'polished', 0.009);
  if (style === 'Slats') fins(p, face, 4, false, 'polished', 0.037);
  // Bands are built in the opening's own coordinates. Give each an
  // inset wall and a rounded leading edge, including on curved grilles.
  const bar = (
    at: (u: number, offset: number) => UV,
    half: number,
    rise: number,
    metal: Finish = 'polished',
    steps = 24,
  ) => {
    p.patch(metal, steps, 4, (u, v) => {
      const [a, b] = at(u, (v * 2 - 1) * half);
      const lip = 1 - (v * 2 - 1) ** 4;
      return face(a, b, 0.004 + (rise - 0.004) * lip);
    });
  };
  const horizontal = (y: number, half: number, rise: number, finish: Finish = 'polished') =>
    bar((u, o) => [u, y + o], half, rise, finish);
  const vertical = (x: number, half: number, rise: number, finish: Finish = 'polished') =>
    bar((u, o) => [x + o, u], half, rise, finish, 8);
  const ellipse = (
    x: number,
    y: number,
    w: number,
    h: number,
    metal: Finish,
    depth: number,
    inner: number,
    steps = 32,
  ) => {
    p.patch(metal, steps, 4, (u, v) => {
      const theta = 2 * pi * u;
      const k = mix(1, inner, v);
      return face(
        x + Math.cos(theta) * k * w,
        y + Math.sin(theta) * k * h,
        0.003 + (depth - 0.003) * (1 - (2 * v - 1) ** 4),
      );
    });
  };
  switch (style) {
    case 'Billet':
      for (let i = 1; i < 12; i++) horizontal(i / 12, 0.019, 0.027);
      for (const x of [0.16, 0.38, 0.62, 0.84]) vertical(x, 0.006, 0.013, 'trim');
      break;
    case 'Eggcrate':
      for (let i = 1; i < 17; i++) vertical(i / 17, 0.004, 0.023, 'alloy');
      for (let i = 1; i < 5; i++) horizontal(i / 5, 0.022, 0.021);
      break;
    case 'Chevron':
      for (let i = 0; i < 4; i++)
        bar(
          (u, o) => [u, 0.061 + 0.207 * i + 0.245 * Math.abs(2 * u - 1) + o],
          0.04,
          0.033,
          i % 2 ? 'polished' : 'trim',
        );
      break;
    case 'Cascade':
      for (let i = -9; i <= 9; i++) {
        const k = i / 10;
        bar(
          (u, o) => [0.5 + 0.495 * k * (0.84 + 0.16 * u) + o, u],
          0.011,
          0.018 + 0.017 * (1 - k * k),
          i % 2 ? 'polished' : 'alloy',
          9,
        );
      }
      horizontal(0.928, 0.032, 0.04, 'trim');
      break;
    case 'Twin ports':
      for (const s of sides) {
        const center = 0.5 + s * 0.233;
        for (let i = 1; i < 6; i++) {
          const v = i / 6;
          const r = 0.192 * Math.sqrt(1 - (2 * v - 1) ** 2);
          bar(
            (u, o) => [center + (2 * u - 1) * r, 0.085 + 0.83 * v + o],
            0.021,
            0.018,
            'alloy',
            10,
          );
        }
        ellipse(center, 0.5, 0.211, 0.456, 'trim', 0.031, 0.852);
        ellipse(center, 0.5, 0.207, 0.446, 'polished', 0.036, 0.951);
      }
      break;
    case 'Portholes':
      horizontal(0.106, 0.029, 0.022, 'trim');
      horizontal(0.894, 0.029, 0.022, 'trim');
      for (let i = 0; i < 7; i++) {
        ellipse((i + 1) / 8, 0.5, 0.053, 0.284, 'polished', 0.031, 0.8, 20);
        ellipse((i + 1) / 8, 0.5, 0.043, 0.229, 'trim', 0.027, 0.741, 20);
      }
      break;
    case 'Fangs':
      fins(p, face, 6, false, 'alloy', 0.021);
      for (const s of sides)
        bar(
          (u, o) => [0.5 + s * (0.21 + 0.093 * u + o * (0.16 + 0.84 * u)), 0.047 + 0.953 * u],
          0.041,
          0.046,
          'bumper',
          12,
        );
      horizontal(0.91, 0.063, 0.04);
      break;
    case 'Scales':
      for (let row = 0; row < 4; row++)
        for (let i = 0; i < 12 - (row % 2); i++)
          bar(
            (u, o) => [
              (i + 0.5 * (row % 2) + u) / 12,
              0.185 + 0.228 * row - 0.116 * Math.sin(pi * u) + o,
            ],
            0.031,
            0.027,
            row % 2 ? 'alloy' : 'polished',
            6,
          );
      break;
    case 'Turbines':
      for (const x of [0.18, 0.5, 0.82]) {
        ellipse(x, 0.5, 0.133, 0.455, 'polished', 0.041, 0.898);
        ellipse(x, 0.5, 0.031, 0.106, 'trim', 0.037, 0.01, 16);
        for (let i = 0; i < 10; i++) {
          const theta = (i * pi) / 5;
          p.patch('alloy', 4, 2, (u, v) => {
            const a = theta + 0.781 * u + 0.311 * v;
            const r = 0.176 + 0.739 * u;
            return face(
              x + 0.133 * r * Math.cos(a),
              0.5 + 0.455 * r * Math.sin(a),
              0.01 + 0.02 * v,
            );
          });
        }
      }
      break;
  }
}

// Reuse the chosen light assembly, beam material and user offsets. The air
// intake supplies a new mounting surface whenever the stock bumper changes.
function mountFog(
  body: T.Group,
  car: Car,
  side: number,
  face: Face,
  u: number,
  v: number,
  width: number,
  height: number,
) {
  if (car.fogStyle === 'Off') return false;
  const socket = body.children.find(
    (o) => o.name === 'fog ' + car.fogStyle && Math.sign(o.position.z) === side,
  );
  const lamp = socket?.children[0];
  if (!socket || !lamp) return false;
  const [x, y, z] = face(u, v, 0.026);
  const [x0, , z0] = face(u - 0.06, v, 0);
  const [x1, , z1] = face(u + 0.06, v, 0);
  const yaw = clamp(Math.atan2(x1 - x0, Math.abs(z1 - z0)), 0, 0.62);
  const adjust = car.lampFit.fog;
  socket.position.set(
    x - adjust.depth * 0.001,
    y + adjust.lift * 0.001,
    z + side * adjust.side * 0.001,
  );
  // Scale to the aperture before applying the player's chosen dimensions.
  lamp.rotation.set(0, -yaw, 0, 'YXZ');
  lamp.scale.setScalar(1);
  const size = new T.Box3().setFromObject(socket).getSize(new T.Vector3());
  socket.scale.multiplyScalar(
    Math.min(1, width / Math.max(size.z, 0.001), height / Math.max(size.y, 0.001)),
  );
  lamp.rotation.set(
    0,
    -yaw - T.MathUtils.degToRad(adjust.angle),
    T.MathUtils.degToRad(adjust.tilt),
    'YXZ',
  );
  lamp.scale.set(1, adjust.height / 100, adjust.width / 100);
  return true;
}

// Centre of the usable mounting strip on unusual stock panels, measured
// on the closed meshes in metres ([longitudinal distance, height]). For
// these open noses and stepped tails the outermost point is not the seat.
// The ZL1 has a protruding stock splitter and recessed grille. Trace
// the painted strip below the lamps instead of following the splitter tip.
const zl1Shoulder: UV[] = [
  [0, 2.384],
  [0.29, 2.321],
  [0.549, 2.247],
  [0.766, 2.164],
  [0.823, 2.078],
  [0.953, 1.899],
];
function zl1Depth(z: number) {
  const d = Math.abs(z);
  for (let j = 1; j < zl1Shoulder.length; j++) {
    const [edge, x] = zl1Shoulder[j];
    if (d > edge) continue;
    const [lo, prev] = zl1Shoulder[j - 1];
    return mix(prev, x, (d - lo) / (edge - lo));
  }
  return zl1Shoulder[zl1Shoulder.length - 1][1];
}
const grilleSeats: Partial<Record<string, UV>> = {
  lammiura: [2.18, 0.428],
  subcrosstrekbaja: [2.127, 0.729],
  renars19f1: [2.621, 0.17],
};
const outletSeats: Partial<Record<string, UV>> = {
  formodelt: [1.522, 0.563],
  toyhilux: [2.64, 0.856],
  volvtp21classic: [2.133, 0.797],
  cmu000764: [1.999, 0.453], // G 550 bumper below the tailgate spare
  cmu001138: [2.13, 0.602], // Nemesis lower step above the mud flaps
};

// A low single-seater nose may only have room for a compact pair above
// the air intake. Lower the valance with its splitter to leave the return
// below the new lamp. The original apron location never moves.
function landingForLight(body: T.Group, floor: number, replacement: boolean) {
  if (!replacement) return floor;
  const light = body.children.find(
    (o) => o.userData.lamp === 'front' && o.userData.onPanel && Number.isFinite(o.userData.bottom),
  );
  if (!light) return floor;
  return Math.min(floor, Math.max(0.125, light.userData.bottom - 0.224));
}

// Use every rim station past the start of the variable-width arch
// returns. Across the constant-width middle, eight chords approximate
// the parabola to within 0.3 mm. Carry the ends level into the cut box.
function bumperRim(point: (u: number) => XYZ, lap: number, extent: number, dense = false) {
  const row = [];
  for (let i = -40; i <= 40; i += !dense && i >= -32 && i < 32 ? 8 : 1) {
    const [, y, z] = point(i / 40);
    row.push({ along: z, y: y - lap });
  }
  return [{ along: -extent, y: row[0].y }, ...row, { along: extent, y: row.at(-1)!.y }];
}

function fascia(
  body: T.Group,
  p: Panels,
  c: Car,
  info: Vehicle,
  fit: Fit,
  axles: number[],
  front: boolean,
  ceiling?: number,
) {
  const style = front ? c.frontBumper : c.rearBumper;
  if (style === 'Stock' && (!front || c.grilleStyle === 'Stock')) return;
  p.part = style === 'Stock' ? 'grilleStyle' : front ? 'frontBumper' : 'rearBumper';
  const fortwo = info.id === 'scsmart16';
  const rogue = info.id === 'nisrogue20';
  const truck = pickup(info.id);
  const prius = info.id === 'fuelprius';
  const seven = front && info.id === 'lotusseven';
  const sec =
    front && info.id === 'merc560secclassic' && c.grilleStyle !== 'Stock'
      ? openSecGrille(body, p)
      : undefined;
  const separateGrille = fortwo || rogue || truck || !!studyGrilleParts(info.id) || !!sec;
  if (sec) {
    grille(p, sec, c.grilleStyle, c.shaping.grilleStyle, c.intakes.grille);
    if (style === 'Stock') return;
    p.part = 'frontBumper';
  }
  if (front && info.id === 'nisssilvias13' && style !== 'Stock')
    retireInserts(body, ['indicator_apron', 'trim_grille', 'trim_chin']);
  if (front && info.id === 'merc560secclassic' && style !== 'Stock')
    retireInserts(body, [
      'chrome_sec_lower',
      'grill_sec_lower',
      'grill_sec_intake',
      'chrome_sec_fog',
      'trim_sec_fogs_plastic',
    ]);
  if (front && style === 'Stock' && info.id === 'toyogrsupraa90' && supraDucts(body, p, c)) return;
  // A new bumper includes a complete lower intake on this car.
  if (front && prius && style !== 'Stock') retireInserts(body, priusInsert);
  if (ranger(info.id) && style !== 'Stock')
    retireInserts(body, [front ? 'trim_front_guard' : 'trim_rear_guard']);
  if (front && info.id === 'patrol' && style !== 'Stock') {
    // The driving lamps and guard bolt to the original bumper, independently
    // of the grille behind them. Remove the attached hardware with that beam.
    retireInserts(body, [
      'trim_bull_bar',
      'chrome_bar_bolts',
      'trim_front_plate',
      'headlight_spots',
      'headlight_fog',
      'body_front_bumper',
    ]);
  }
  if (front && c.grilleStyle !== 'Stock') {
    const upper = prius && style === 'Stock' ? priusGrille : sedanGrille(info.id);
    const inserts = prius
      ? priusInsert
      : fortwo
        ? fortwoInsert
        : rogue
          ? ['grill_upper', 'trim_grille']
          : (studyGrilleParts(info.id) ?? ['grill_upper', 'chrome_upper']);
    if (upper && inserts.every((name) => body.getObjectByName(name))) {
      retireInserts(body, inserts);
      p.part = 'grilleStyle';
      const opening: Face = (u, v, d) => upper(2 * u - 1, v, d);
      p.patch('shadow', 44, 12, (u, v) => opening(u, v, -0.006));
      grille(p, opening, c.grilleStyle, c.shaping.grilleStyle, c.intakes.grille);
      if (style === 'Stock') return;
      p.part = 'frontBumper';
    }
  }
  if (front && c.grilleStyle !== 'Stock' && info.id === 'scgto67') {
    p.part = 'grilleStyle';
    const insert = gtoGrille(body);
    if (insert) {
      for (const side of sides) {
        const opening = insert(side);
        p.patch('shadow', 24, 6, (u, v) => opening(u, v, -0.006));
        grille(p, opening, c.grilleStyle, c.shaping.grilleStyle, c.intakes.grille);
      }
      if (style === 'Stock') return;
    }
    p.part = 'frontBumper';
  }
  const sign = front ? -1 : 1;
  const circuit = style === 'Circuit',
    rally = style === 'Rally';
  const touring = style === 'Touring',
    sprint = style === 'Sprint',
    gt = style === 'GT',
    drift = style === 'Drift',
    classic = style === 'Heritage';
  const sculptedNose = front && c.model === 'checamarozl1' && style !== 'Stock';
  const e36 = info.id === 'bmwm3e36' && style !== 'Stock' ? e36Seam(front) : undefined;
  const e66 = info.id === 'cmu000680' && front && style !== 'Stock';
  const smart = fortwo && !front && style !== 'Stock' ? smartTail : undefined;
  const sv =
    !front && info.id === 'lamdiablosv' && body.getObjectByName('body_bumper_rear')
      ? diabloRear
      : undefined;
  const skyline = info.id === 'r34' && style !== 'Stock' ? r34Bumper(body, front) : undefined;
  const gto = info.id === 'scgto67' && style !== 'Stock' ? gtoValance(body, front) : undefined;
  // On the 930 the guards project 166 mm beyond the tail lens. Use
  // the measured curved panel instead of imprinting the guards on the kit.
  const turboTail = !front && style !== 'Stock' && info.id === 'p930';
  const utility = style === 'Stock' ? undefined : utilityBumper(info.id, front);
  const width = fit.width,
    profile =
      utility?.profile ??
      (sculptedNose
        ? zl1Depth
        : front
          ? fit.front
          : turboTail
            ? (z: number) => {
                const t = Math.min(1, Math.abs(z) / 0.738);
                return 2.036 - 0.057 * t * t - 0.102 * t ** 6;
              }
            : fit.rear);
  const landing = front || style === 'Stock' ? undefined : rearLanding(info.id);
  const clearance =
    sv?.floor ??
    utility?.floor ??
    (seven ? 0.119 : truckClearance(info.id, front)) ??
    (front
      ? landingForLight(body, fit.frontClearance, style !== 'Stock')
      : landing === undefined
        ? fit.rearClearance
        : Math.min(fit.rearClearance, landing - 0.245));
  const y0 =
    style === 'Stock'
      ? Math.max(clearance, Math.min(info.waist * 0.52, fit.frontBase - 0.18))
      : clearance + (rally ? 0.035 : 0);
  // The Urus's upper grille reaches 826 mm. Follow its painted brow
  // below the 887 mm bonnet badge, not the low intake crossbar.
  const urus = style !== 'Stock' && info.id === 'lamburusstandard';
  const nominal =
    urus && front ? 0.88 : clamp(info.waist * (front ? 0.563 : 0.64), y0 + 0.267, y0 + 0.49);
  const ports = style === 'Stock' || gto ? undefined : new VentLayout();
  const axle = Math.abs(axles[front ? 0 : 1]);
  const sedan = style === 'Stock' ? undefined : sedanBumper(body, info.id, front);
  const y1 = Math.min(
    ceiling ?? Infinity,
    utility?.top ??
      (urus && !front ? 0.802 : undefined) ??
      (seven ? 0.315 : undefined) ??
      sedan?.top ??
      skyline?.top ??
      gto?.top ??
      (e66 ? e66Nose.height : e36 && front ? 0.468 : landing) ??
      (sculptedNose
        ? 0.623
        : ports
          ? lampClearance(body, front, nominal, y0, fit.half, width)
          : nominal),
  );
  const back = axle + info.arch + 0.037;
  const reach = gt
    ? 0.088
    : drift
      ? 0.073
      : classic
        ? 0.041
        : circuit
          ? 0.067
          : rally
            ? 0.077
            : 0.049;
  const edge =
    sv?.edge ??
    utility?.edge ??
    (seven ? 0.487 : undefined) ??
    smart?.edge ??
    skyline?.edge ??
    gto?.edge ??
    clamp((fit.arch(sign * back) + width) * 0.502, width * 0.94, width * 1.045);
  const inner =
    sv?.back ??
    utility?.inner ??
    smart?.back ??
    skyline?.back ??
    gto?.back ??
    Math.min(back + 0.039, profile(0) - 0.103);
  const roll = front
    ? e66 || info.id === 'cheblazerk5'
      ? 0
      : e36
        ? -0.006
        : -0.03
    : turboTail
      ? 0.002
      : 0.028;
  const cornerBase = e66 ? Math.max(y0, e66Nose.archBase) : y0;
  // The separate tailgate moulding starts at Y=804 mm. Turn down
  // under the paired reflector strips (inboard Z=600 mm, Y=636 mm).
  // Use the same heights in the triangle scan, cut and replacement.
  const stepped = urus
    ? (u: number) => {
        const z = Math.abs(u) * edge;
        if (!front) return mix(y1, Math.min(y1, 0.622), T.MathUtils.smoothstep(z, 0.402, 0.589));
        // The two shoulders rise to the bonnet shut at 940 mm between
        // the 74 mm badge and the inner ends of the lamp assemblies.
        const brow =
          T.MathUtils.smoothstep(z, 0.043, 0.132) * (1 - T.MathUtils.smoothstep(z, 0.363, 0.47));
        return y1 - 0.009 * u * u + 0.049 * brow;
      }
    : undefined;
  const ends =
    ports &&
    !sv &&
    !utility &&
    !sedan &&
    !seven &&
    !e36 &&
    !sculptedNose &&
    !turboTail &&
    landing === undefined &&
    info.id !== 'r34'
      ? bumperEnds(body, sign, inner, e66 ? e66Nose.z.at(-1)! : edge, cornerBase, y1, roll)
      : undefined;
  const joint =
    style === 'Stock' ||
    sv ||
    utility ||
    sedan ||
    smart ||
    skyline ||
    gto ||
    seven ||
    e36 ||
    e66 ||
    turboTail
      ? undefined
      : shoulder(body, sign, y1, edge, back, fit.half, roll, {
          stop: back + 0.055,
          height: stepped,
          width: (u) => ends?.width(u * edge, Math.abs(u), 1) ?? u * edge,
        });
  // All grille, duct and trim vertices share the same two fair curves.
  const section = joint ? fairSection((t) => profile(edge * t)) : undefined;
  const intake = front && circuit && section ? circuitPorts(section, edge, y1 - y0) : undefined;
  const seam = joint
    ? flangeCurve((u) => {
        const t = Math.abs(u);
        const fallback = mix(section!(t) + reach - 0.038, back + 0.055, t ** 18);
        return t === 1 ? fallback : joint(edge * u, fallback);
      })
    : undefined;
  const face: Face = (u, v, d) => {
    const t = Math.abs(u);
    const y =
      mix(e66 ? mix(y0, cornerBase, t ** 6) : y0, y1, v) +
      // The K5 bottom flange runs horizontally below both position lamps.
      (stepped ? stepped(u) - y1 : roll * t * t) * v +
      (circuit ? 0.04 : rally ? 0.016 : 0.024) * (1 - v) * Math.sin(pi * t);
    const z = edge * u * (1 - 0.019 * Math.pow(1 - v, 3));
    const curve = section ? section(z / edge) : profile(z);
    const sculpt = gt
      ? 0.047 * Math.pow(1 - t, 3) * (1 - v)
      : touring
        ? 0.023 * Math.sin(pi * v)
        : sprint
          ? 0.032 * t * (1 - v)
          : drift
            ? 0.03 * (1 - v)
            : 0;
    // Carry the painted pier into the splitter, fading the crease out
    // before it reaches the measured attachment row or the wheel opening.
    const ridge = intake
      ? intake.ridge *
        Math.exp(-(((t - mix(intake.low, intake.high, v) + 0.041) / 0.071) ** 2)) *
        (1 - v * v)
      : 0;
    const bow =
      reach +
      sculpt +
      ridge +
      0.023 * Math.exp(-((v - 0.16) ** 2) / 0.015) -
      0.038 * Math.pow(v, 6);
    // All ducts and trim use this same surface. Fade before the shoulder
    // so the extension never pulls the attachment row away from the shell.
    const lip =
      style === 'Stock'
        ? 0
        : c.shaping[front ? 'frontBumper' : 'rearBumper'] *
          0.001 *
          (1 - T.MathUtils.smoothstep(v, 0.16, 0.87));
    if (sedan)
      return sedan.surface(
        u,
        v,
        bow + lip,
        d,
        y0,
        (circuit ? 0.04 : rally ? 0.016 : 0.024) * Math.sin(pi * t),
      );
    // The front wheels are exposed. Keep the apron underneath the grille
    // and inside the inner tyre walls, ending on the two chassis rails.
    if (utility) return [sign * (curve + (bow + lip) * (1 - v ** 4) + d), y, z];
    if (seven) return [-1.658 + 0.072 * t ** 3 - (bow + lip) * (1 - v ** 4) - d, y, z];
    if (smart) return smart.surface(u, v, bow + lip, d, y0);
    if (sv) return sv.surface(u, v, bow + lip, d, y0, c.exhaustStyle === 'Stock');
    if (skyline) return skyline.surface(u, v, bow + lip, d, y0);
    if (gto) return gto.surface(u, v, bow + lip, d, y0);
    if (e66) {
      // Preserve the section at the top and taper the extension before the
      // wheel opening. Apply the same map to trim, duct lips and recesses.
      const depth = (bow + lip) * (1 - v ** 5) * (1 - T.MathUtils.smoothstep(t, 0.7, 1));
      const side = Math.sign(u) * interpolate(e66Nose.z, t);
      const follow = ends ? (ends.width(z, t, v) - z) * (1 - v ** 4) : 0;
      return [sign * (interpolate(e66Nose.x, t) + 0.003 + depth + d), y, side + follow];
    }
    const base = mix(curve + bow + lip, back + 0.055, Math.pow(t, 18));
    if (e36) {
      const w = T.MathUtils.smoothstep(v, 0.58, 1);
      return [
        sign * (mix(base, interpolate(e36.x, t) + 0.002, w) + d),
        y,
        mix(z, Math.sign(u) * interpolate(e36.z, t), w),
      ];
    }
    const inset = sculptedNose
      ? mix(base, curve - 0.003, T.MathUtils.smoothstep(v, 0.35, 1))
      : seam
        ? mix(base, seam(u), T.MathUtils.smoothstep(v, 0.44, 1))
        : base;
    return [sign * (inset + d), y, ends?.width(z, t, v) ?? z];
  };
  if (style !== 'Stock') {
    if (info.id === 'lamterzostudy') {
      // The lower stock pipes are part of the old chin. Put the new
      // driving lights and centre stop light on the actual replacement.
      if (front) {
        for (const side of sides) {
          const lamp: Face = (u, v, d) =>
            face(side * (0.42 + u * 0.399), 0.902 + v * 0.048 + 0.024 * u, d);
          p.patch('trim', 26, 3, (u, v) => lamp(u, v, 0.005));
          p.patch('glass', 26, 3, (u, v) => lamp(0.014 + 0.972 * u, 0.22 + 0.56 * v, 0.008));
        }
      } else {
        p.patch('trim', 18, 2, (u, v) => face((u - 0.5) * 0.25, 0.83 + v * 0.075, 0.006));
        p.patch('red', 18, 3, (u, v) => face((u - 0.5) * 0.23, 0.845 + v * 0.045, 0.009));
      }
    }
    // Keep a narrow mounting flange beneath the new fascia. The cut stops
    // short of the wheel wells and lamp line, including on single-shell cars.
    // On a shallow rear apron the usual 48 mm overlap may lie below
    // the entire remaining panel. Cap the lap at 10 mm on the short
    // shells or when the cut would miss the lower edge of the body.
    const thinReturn =
      !front && ceiling !== undefined && (y1 - y0 <= 0.205 || fit.rearBase > y1 - 0.048);
    // The narrow rolled 760Li belt projects ahead of the skin within 2 mm.
    // The Seven nose starts at 298 mm, with only a 19 mm rolled edge
    // below the insert. Keep the upper 13 mm and attach underneath it.
    const followRim = !!joint && !sculptedNose && landing === undefined;
    const lap = followRim
      ? 0.004
      : e66
        ? 0.001
        : seven
          ? 0.012
          : thinReturn
            ? 0.01
            : landing === undefined && !e36
              ? 0.048
              : 0.012;
    const top = (u: number) => face(u, 1, 0);
    const baseCut = smart?.cut ?? skyline?.cut ?? (turboTail ? 0.479 : y1 - lap);
    // A short upturned flange on the inset grilles follows the panel
    // above the old bumper edge. Measure there, not on the deleted lip.
    const upturn = smart || skyline || seven ? 0.004 : 0;
    const contact = (u: number): XYZ => {
      const [x, y, z] = top(u);
      return [x, y + upturn, z];
    };
    const useSupport = !!(
      upturn ||
      e36 ||
      sculptedNose ||
      (!front && info.id === 'bmwm6e63') ||
      (utility && !utility.brace)
    );
    const support = useSupport
      ? (joint ??
        shoulder(body, sign, contact(0)[1], edge, inner, fit.half, smart || skyline ? 0 : roll, {
          stop: inner,
          width: (u) => top(u)[2],
        }))
      : undefined;
    const fixed = support
      ? backedReturn(
          contact,
          support,
          inner,
          baseCut,
          upturn ? top(0)[1] - baseCut : utility || sculptedNose ? 0.024 : 0.008,
        )
      : undefined;
    if (sv) retireInserts(body, ['body_bumper_rear', 'trim_sv_backs', 'trim_sv_fogs']);
    else if (!gto && !sedan)
      p.replacement.cut(
        front ? 'frontBumper' : 'rearBumper',
        // The old valance and lower blade come off together. Its lower
        // limit is independent of the replacement's ride height. Keep the
        // wheel-side stop and the upper ledge for the folded returns.
        [sign * inner, -0.1, -edge * 1.045],
        [sign * (fit.half + 0.29), baseCut, edge * 1.045],
        followRim && roll ? bumperRim(top, lap, edge * 1.045, !!stepped) : fixed?.rim,
      );
    if (turboTail) {
      // At this height the quarter panel ends at X=1.975. Both rubber
      // blocks stand proud of the panel and stop below the primary lenses.
      const depth = 1.99;
      for (const rim of overriderCaps(body, depth, baseCut, turboLampEdge))
        p.replacement.cut(
          'rearBumper',
          [depth, baseCut - 0.0001, rim[0].along],
          [fit.half + 0.29, baseCut, rim.at(-1)!.along],
          rim,
        );
    }
    // Both rear aprons stand well away from the retained panel. Read
    // the shelf after detaching the Diablo apron or just above the 930
    // guards, otherwise the first ray hits the part we are replacing.
    const rise = turboTail ? turboLampEdge + 0.0001 - top(0)[1] : 0;
    const ledge =
      turboTail || sv
        ? shoulder(body, sign, top(0)[1] + rise, edge, inner, fit.half, top(1)[1] - top(0)[1], {
            stop: inner,
            width: (u) => top(u)[2],
          })
        : undefined;
    // Sculpt the lower kick, shoulder and tucked-under lip as one shell.
    if (!ports) p.patch('bumper', gto?.sections ?? 80, 16, (u, v) => face(u * 2 - 1, v, 0));
    if (sedan) p.stitch('bumper', (batch) => sedan.stitch(batch, face));
    for (const edge of sedan ? [0] : [0, 1]) {
      if (sv) {
        for (const side of sides) {
          const corner = face(side, edge, 0);
          p.patch('bumper', 8, 3, (u, v) => sv.flange(sv.roll(corner, u), edge, v));
        }
      }
      p.patch('bumper', gto?.sections ?? 80, 3, (u, v) => {
        const [x, y, z] = face(2 * u - 1, edge, 0);
        if (ledge && edge) {
          const seat = ledge.seat(u, x, z, sv ? 0.25 : 0.18);
          if (seat !== undefined) {
            // Turn in under the lamp before stepping up onto the shelf.
            // Keep the last fold behind it to hide the underside.
            if (v === 1) return [seat - 0.012, y + rise - 0.009, z];
            return [mix(x, seat, v * 1.5), y + (v > 0.5 ? rise : 0), z];
          }
        }
        if (sv) return sv.flange([x, y, z], edge, v);
        // The first inward ring meets the surviving stock panel at its
        // measured X, Y and Z. Keep the last two rings inside the body.
        // The previous return fell straight down past the 4 mm overlap.
        if (edge && v === 1 / 3) {
          const seat = followRim ? joint.seat(u, x, z) : fixed?.seats[Math.round(u * 80)];
          if (seat !== undefined) return [seat, y + upturn, z];
        }
        return [
          mix(x, sign * Math.min(inner, Math.abs(x) - 0.052), v),
          y + v * (edge ? -0.025 : 0.014),
          z * (1 - 0.073 * v),
        ];
      });
    }
    if (e36) {
      // Close the upright ends against the stock wheel-arch return, just
      // inside the cut plane. The rear quarter widens under the beltline.
      for (const side of sides)
        p.patch('bumper', 9, 16, (u, v) => {
          const [x, y, z] = face(side, v, 0);
          const track = front
            ? 0.792 - 0.007 * T.MathUtils.smoothstep(y, 0.435, 0.462)
            : interpolate(
                [0.76, 0.769, 0.779, 0.789, 0.795, 0.799, 0.8, 0.799, 0.771, 0.767],
                (y - 0.25) / 0.37,
              );
          return [
            mix(x, front ? -1.82 : 1.628, u),
            y,
            mix(z, side * track, T.MathUtils.smoothstep(u, 0, 1)),
          ];
        });
    }
    if (gto)
      for (const side of sides) {
        p.patch('bumper', 9, 16, (u, v) => {
          const [x, y, z] = face(side, v, 0);
          const turned = T.MathUtils.smoothstep(u, 0.12, 0.57);
          const rise = front ? 0.017 * u * u : 0.085 * u ** 2;
          return [
            mix(x, sign * inner, u),
            mix(y, mix(y0 + rise, front ? 0.337 : 0.358, v), turned),
            mix(z + side * 0.009 * Math.sin(pi * u), side * (0.894 - 0.011 * v), turned),
          ];
        });
      }
    p.patch(rally ? 'alloy' : 'aero', 80, 4, (u, v) =>
      face(2 * u - 1, v * (rally ? 0.14 : 0.09), 0.018 * Math.sin(pi * v) + 0.004),
    );
  }
  if (classic) {
    // Form a rolled, chrome bumper with paired rubber overriders.
    p.patch('polished', 72, 12, (u, v) =>
      face(u * 2 - 1, 0.611 + 0.231 * v, 0.008 + 0.063 * Math.sin(v * pi)),
    );
    for (const s of sides) {
      p.patch('trim', 12, 6, (u, v) =>
        face(s * (0.436 + 0.083 * u), 0.478 + 0.43 * v, 0.043 + 0.064 * Math.sin(pi * u)),
      );
      p.patch('polished', 6, 6, (u, v) => face(s * (0.467 + 0.021 * u), 0.482 + 0.412 * v, 0.111));
    }
  }
  if (touring) {
    p.patch('polished', 72, 3, (u, v) =>
      face(u * 2 - 1, 0.129 + 0.045 * v, 0.011 + 0.008 * Math.sin(v * pi)),
    );
  }
  if (drift) {
    for (const s of sides)
      for (let i = 0; i < 5; i++) {
        const bolt = face(s * 0.924, 0.23 + 0.121 * i, 0.01);
        p.ring(
          'alloy',
          'x',
          bolt,
          [
            [-sign * 0.008, 0.009],
            [sign * 0.005, 0.009],
            [sign * 0.006, 0.001],
          ],
          8,
        );
      }
  }
  if (front) {
    if (style !== 'Stock') {
      const lo = gt
          ? 0.412
          : drift
            ? 0.576
            : touring
              ? 0.776
              : sprint
                ? 0.33
                : classic
                  ? 0.357
                  : circuit
                    ? (intake?.bottom ?? 0.6)
                    : rally
                      ? 0.39
                      : 0.495,
        hi = gt
          ? 0.535
          : drift
            ? 0.553
            : touring
              ? 0.65
              : sprint
                ? 0.303
                : classic
                  ? 0.31
                  : circuit
                    ? (intake?.top ?? 0.49)
                    : rally
                      ? 0.406
                      : 0.405;
      p.part = separateGrille ? 'frontBumper' : 'grilleStyle';
      const centre = duct(
        p,
        face,
        [-lo, lo],
        [-hi, hi],
        rally ? 0.26 : touring ? 0.237 : 0.155,
        classic
          ? 0.503
          : touring
            ? 0.512
            : drift
              ? 0.82
              : gt
                ? 0.839
                : (intake?.grilleHeight ?? 0.738),
        circuit ? 'aero' : 'bumper',
        0.033,
        ports,
      );
      // Cars with a removable upper insert keep the lower opening tied
      // to their bumper. A single grille edit must not replace both.
      if (!gto && !separateGrille && c.grilleStyle !== 'Stock')
        grille(p, centre, c.grilleStyle, c.shaping.grilleStyle, c.intakes.grille);
      else if (drift) grille(p, centre, 'Intercooler');
      else if (gt) grille(p, centre, 'Split');
      else if (touring) grille(p, centre, 'Crossbar');
      else if (sprint) grille(p, centre, 'Honeycomb');
      else if (classic) grille(p, centre, 'Vertical');
      else {
        fins(
          p,
          centre,
          rally ? 3 : (intake?.ribs ?? 6),
          false,
          rally ? 'alloy' : 'trim',
          rally ? 0.054 : 0.019,
        );
        if (circuit) fins(p, centre, 3, true, 'aero', 0.009);
      }
      p.part = 'frontBumper';
      for (const s of sides) {
        const orient: Face = (u, v, d) => face(s * u, v, d);
        // The Diablo and Zonda aprons carry low driving lights. Seat
        // replacements in the new duct until a player installs a separate
        // fog assembly. The indicators stay on the car.
        function drivingLights(bay: Face, left: number) {
          if ((c.model !== 'lamdiablosv' && c.model !== 'paganizondac12') || c.fogStyle !== 'Off')
            return false;
          const lamp: Face = (u, v, d) => bay(left + (0.94 - left) * u, 0.36 + v * 0.48, d);
          p.patch('trim', 16, 4, (u, v) => lamp(u, v, 0.021));
          for (const x of c.model === 'paganizondac12' ? [0.285] : [0.042, 0.528]) {
            p.patch('polished', 8, 3, (u, v) => lamp(x + u * 0.43, 0.09 + v * 0.82, 0.023));
            p.patch('glass', 8, 3, (u, v) =>
              lamp(x + 0.03 + u * 0.37, 0.17 + v * 0.66, 0.025 + 0.003 * Math.sin(pi * u)),
            );
          }
          return true;
        }
        if (touring || classic) {
          const holder = duct(
            p,
            orient,
            [classic ? 0.583 : 0.523, 0.841],
            [classic ? 0.59 : 0.54, 0.872],
            classic ? 0.228 : 0.635,
            classic ? 0.482 : 0.823,
            'polished',
            0.017,
            ports,
            s,
          );
          if (!mountFog(body, c, s, holder, 0.5, 0.5, 0.19, (y1 - y0) * 0.196))
            p.patch('glass', 12, 2, (u, v) => holder(0.08 + u * 0.84, 0.381 + v * 0.234, 0.014));
        } else if (sprint || gt || drift) {
          const bay = duct(
            p,
            orient,
            [gt ? 0.514 : sprint ? 0.421 : 0.671, 0.902],
            [gt ? 0.642 : sprint ? 0.422 : 0.641, 0.865],
            0.184,
            drift ? 0.804 : 0.719,
            'aero',
            0.018,
            ports,
            s,
          );
          const hasFog =
            mountFog(body, c, s, bay, 0.54, 0.51, edge * 0.153, (y1 - y0) * 0.31) ||
            drivingLights(bay, sprint ? 0.51 : 0.06);
          if (sprint) {
            p.patch('bumper', 5, 5, (u, v) =>
              bay(0.381 + 0.091 * u, v, 0.019 + Math.sin(pi * u) * 0.029),
            );
            const half: Face = (u, v, d) => bay(u * 0.36, v, d);
            fins(p, half, 3, false, 'alloy', 0.038);
            if (!hasFog) fins(p, (u, v, d) => bay(0.515 + u * 0.465, v, d), 4, true, 'trim', 0.04);
          } else if (gt) {
            p.patch('aero', 16, 6, (u, v) =>
              orient(
                0.434 + 0.493 * u,
                0.107 + 0.124 * u + 0.091 * v,
                0.005 + 0.074 * Math.sin(v * pi),
              ),
            );
            if (!hasFog) fins(p, bay, 3, false, 'alloy', 0.062);
          } else if (!hasFog) {
            p.patch('alloy', 9, 4, (u, v) =>
              bay(0.25 + 0.476 * u, v, 0.014 + 0.045 * Math.sin(pi * u)),
            );
          }
        } else if (rally) {
          // On the trucks u measures distance around the return. Keep
          // both pods on the front plane before the face turns sideways.
          const r = truck ? 0.052 : Math.min((y1 - y0) * 0.258, 0.095, edge * 0.101);
          const inner = truck ? 0.467 : 0.55;
          const outer = truck ? 0.606 : 0.785;
          const orient: Face = (u, v, d) => face(s * u, v, d);
          const mounted = mountFog(body, c, s, orient, outer, 0.52, r * 1.98, r * 1.98);
          for (const t of mounted ? [inner] : [inner, outer]) {
            const q = face(s * t, 0.518, 0.042);
            p.ring('aero', 'x', q, [
              [truck ? 0.119 : 0.072, r * 1.09],
              [-0.025, r * 1.09],
              [-0.029, r],
            ]);
            p.ring('polished', 'x', q, [
              [-0.03, r],
              [-0.035, r * 0.85],
            ]);
            p.ring('glass', 'x', q, [
              [-0.033, r * 0.85],
              [-0.047, r * 0.48],
              [-0.049, 0.0001],
            ]);
          }
        } else {
          const cavity = duct(
            p,
            face,
            [
              s * (intake?.low ?? (circuit ? 0.682 : 0.593)),
              s * (intake ? intake.outer - 0.029 : 0.854),
            ],
            [s * (intake?.high ?? (circuit ? 0.581 : 0.528)), s * (intake?.outer ?? 0.888)],
            0.207,
            circuit ? (intake?.ductHeight ?? 0.865) : 0.705,
            circuit ? 'aero' : 'trim',
            0.033,
            ports,
          );
          const mounted =
            mountFog(
              body,
              c,
              s,
              cavity,
              0.5,
              0.61,
              edge * (circuit ? 0.2 : 0.23),
              (y1 - y0) * (circuit ? 0.39 : 0.34),
            ) || drivingLights(cavity, 0.06);
          const ribs: Face = (u, v, d) => cavity(u, mounted ? v * 0.32 : v, d);
          fins(p, ribs, mounted ? 1 : circuit ? 2 : 3, false, circuit ? 'aero' : 'alloy', 0.048);
          if (circuit) {
            for (const h of [0.225, 0.414]) {
              p.patch('aero', 16, 3, (u, v) =>
                face(
                  s * mix(intake ? intake.low + 0.039 : 0.72, 0.983, u),
                  h + 0.184 * u * u + 0.038 * v,
                  0.025 + 0.095 * v * Math.sin(u * pi),
                ),
              );
            }
          }
        }
      }
    }
    if (style === 'Stock' && c.grilleStyle !== 'Stock' && info.id === 'bmw1m') {
      // The E82 lower intake sits 86 mm behind the foremost point of the
      // painted bumper. Replace its grille in the throat, below the kidneys.
      const throat: Face = (u, v, d) => {
        const t = 2 * u - 1;
        return [
          -2.101 + 0.017 * t * t - d,
          mix(0.191 + 0.024 * t * t, 0.332, v),
          t * mix(0.302, 0.319, v),
        ];
      };
      p.replacement.cut('grilleStyle', [-2.113, 0.191, -0.319], [-2.058, 0.332, 0.319]);
      p.patch('shadow', 22, 4, (u, v) => throat(u, v, -0.013));
      for (const t of [0, 1]) {
        p.patch('trim', 20, 2, (u, v) => throat(u, t, -0.018 + v * 0.022));
        p.patch('trim', 5, 2, (u, v) => throat(t, u, -0.018 + v * 0.022));
      }
      grille(p, throat, c.grilleStyle, c.shaping.grilleStyle, c.intakes.grille);
    } else if (style === 'Stock' && c.grilleStyle !== 'Stock') {
      // On a factory fascia follow the measured nose with a shallow bezel.
      // Keep the upper return inside the body instead of building a shelf.
      const seat = grilleSeats[c.model];
      const dx = seat ? seat[0] - profile(0) : 0;
      const dy = seat ? seat[1] - mix(y0, y1, 0.556) : 0;
      const inset: Face = (u, v, d) => {
        const [, y, z] = face(u, v, 0);
        return [-profile(z) - dx - 0.012 - d, y + dy, z];
      };
      p.replacement.cut(
        'grilleStyle',
        [-fit.half - 0.16 - dx, mix(y0, y1, 0.405) + dy, -0.352 * edge],
        [-profile(0) + 0.42 - dx, mix(y0, y1, 0.707) + dy, 0.352 * edge],
      );
      for (const t of [0, 1]) {
        p.patch('trim', 24, 1, (u, v) =>
          inset((2 * u - 1) * (t ? 0.378 : 0.427), t ? 0.756 : 0.279, -0.101 * v),
        );
        p.patch('trim', 6, 1, (u, v) =>
          inset((2 * t - 1) * mix(0.427, 0.378, u), mix(0.279, 0.756, u), -0.101 * v),
        );
      }
      const opening = duct(p, inset, [-0.427, 0.427], [-0.378, 0.378], 0.279, 0.756, 'trim', 0.013);
      grille(p, opening, c.grilleStyle, c.shaping.grilleStyle, c.intakes.grille);
    }
  } else {
    const lo = classic
        ? 0.51
        : gt
          ? 0.702
          : touring
            ? 0.844
            : drift
              ? 0.885
              : sprint
                ? 0.417
                : circuit
                  ? 0.86
                  : rally
                    ? 0.71
                    : 0.804,
      hi = classic
        ? 0.39
        : gt
          ? 0.794
          : touring
            ? 0.785
            : drift
              ? 0.83
              : sprint
                ? 0.44
                : circuit
                  ? 0.698
                  : rally
                    ? 0.67
                    : 0.614;
    const valance = duct(
      p,
      face,
      [-lo, lo],
      [-hi, hi],
      0.112,
      gt
        ? 0.65
        : classic
          ? 0.41
          : drift
            ? 0.762
            : touring
              ? 0.39
              : sprint
                ? 0.59
                : circuit
                  ? 0.74
                  : rally
                    ? 0.47
                    : 0.51,
      rally ? 'alloy' : 'aero',
      0.033,
      ports,
    );
    if (gt || drift || sprint || touring || classic) {
      if (gt) {
        for (const s of sides)
          for (let i = 0; i < 3; i++) {
            p.patch('aero', 2, 6, (u, v) => {
              const [x, y, z] = valance(
                0.5 + s * (0.124 + i * 0.139 + 0.012 * u + 0.025 * v),
                v,
                0.021 + 0.121 * (1 - v),
              );
              return [x, y - (sv ? 0.013 : 0.077) * (1 - v), z];
            });
          }
        p.patch('red', 12, 2, (u, v) => face(u * 0.316 - 0.158, 0.724 + 0.078 * v, 0.013));
      } else if (drift) {
        grille(p, valance, 'Honeycomb');
        for (const s of sides)
          p.patch('aero', 12, 6, (u, v) =>
            valance(0.5 + s * (0.381 * u + 0.029), 0.183 + 0.548 * u + 0.051 * v, 0.043),
          );
      } else if (sprint) {
        for (const s of sides) {
          const end = duct(
            p,
            face,
            [s * 0.56, s * 0.875],
            [s * 0.571, s * 0.844],
            0.176,
            0.519,
            'trim',
          );
          fins(p, end, 4, true, 'alloy', 0.031);
        }
        fins(p, valance, 2, false, 'aero', 0.064);
      } else if (touring) grille(p, valance, 'Crossbar');
      else fins(p, valance, 11, true, 'polished', 0.009);
    } else if (circuit) {
      for (let i = -3; i <= 3; i++) {
        const t = 0.5 + i * 0.096;
        p.patch('aero', 2, 4, (u, v) => {
          const [x, y, z] = valance(t + u * 0.013, v, 0.126 * (1 - v) + 0.009);
          return [x, y - (1 - v) * (sv ? 0.013 : 0.089), z];
        });
      }
      const lamp = duct(p, face, [-0.087, 0.087], [-0.079, 0.079], 0.804, 0.919, 'trim', 0.018);
      p.patch('red', 5, 1, (u, v) => lamp(u, v, 0.012));
    } else if (rally) {
      p.patch('alloy', 24, 4, (u, v) => valance(0.265 + u * 0.47, v, 0.023));
      for (let i = 0; i < 6; i++)
        p.patch('shadow', 2, 1, (u, v) =>
          valance(0.304 + i * 0.071 + u * 0.035, 0.21 + 0.58 * v, 0.027),
        );
    } else {
      fins(p, valance, 3, false, 'trim', 0.035);
    }
    for (const s of sides) {
      const h = classic ? 0.331 : drift ? 0.839 : circuit ? 0.79 : 0.67;
      const light = duct(
        p,
        face,
        [s * 0.622, s * 0.861],
        [s * 0.645, s * 0.872],
        h,
        h + 0.087,
        'aero',
        0.021,
      );
      p.patch('red', 9, 2, (u, v) => light(u, v, 0.016));
      if (circuit) {
        const corner = duct(
          p,
          face,
          [s * 0.815, s * 0.915],
          [s * 0.782, s * 0.902],
          0.391,
          0.701,
          'trim',
        );
        fins(p, corner, 3);
      }
    }
  }
  if (ports) p.perforated(ports, face, sign, inner, sv ?? utility ?? smart ?? sedan ?? ends);
  const brace = utility?.brace;
  if (brace) {
    for (const side of sides) p.patch('trim', 6, 12, (u, v) => brace(side, u, v));
    if (info.id === 'zil130') {
      // A dropside has a lamp bar, not a low stock bumper. Clamp each
      // tube with a pair of 5 mm cheeks. The top bites into the last
      // crossmember (X 3015–3090, underside Y 761 mm). The bottom passes
      // through the upper return. Keep the lamp carrier at X 3137 clear.
      for (const side of sides)
        for (const cheek of sides) {
          const plate = (u: number, v: number, t: number): XYZ => [
            3.046 + 0.04 * u + 0.091 * v,
            0.772 - 0.12 * v,
            side * 0.32 + cheek * (0.015 + 0.005 * t),
          ];
          for (const end of [0, 1]) {
            p.patch('trim', 1, 1, (u, v) => plate(u, v, end));
            p.patch('trim', 1, 1, (u, v) => plate(end, u, v));
            p.patch('trim', 1, 1, (u, v) => plate(u, end, v));
          }
          for (const h of [0.26, 0.61])
            p.ring(
              'alloy',
              'z',
              plate(0.5, h, 1),
              [
                [-cheek * 0.002, 0.009],
                [cheek * 0.005, 0.009],
                [cheek * 0.005, 0],
              ],
              6,
            );
        }
    }
    return 'frame braces';
  }
}

function skirts(p: Panels, body: T.Group, c: Car, info: Vehicle, fit: Fit, axles: number[]) {
  if (c.skirtStyle === 'Stock') return;
  const start = axles[0] + info.arch + 0.032,
    end = axles[1] - info.arch - 0.032;
  if (start >= end) return;
  const style = c.skirtStyle;
  const ducted = style === 'Ducts',
    railStyle = style === 'Rail',
    fluted = style === 'Fluted',
    touring = style === 'Touring',
    canard = style === 'Canard';
  const step = c.skirtStyle === 'Step',
    vented = c.skirtStyle === 'Vented';
  const base = Math.max(0.118, fit.rockerBase - 0.035);
  // Both pickups have projecting factory steps with tall mounting blocks.
  // Use the underside of the cab as the datum, above the blocks. Following
  // the old outer edge here puts a dogleg in all three strips of rubber.
  const board = step
    ? info.id === 'jeegladiator'
      ? { height: 0.172, reach: 0.998 }
      : info.id === 'nisstitanstandard'
        ? { height: 0.186, reach: 0.988 }
        : undefined
    : undefined;
  const sedan = sedanSills(body, info.id);
  const utility = utilitySill(info.id);
  const sheets = sedan ? [] : sillSheets(body, info);
  // The F-250 door returns flare 10 mm above the inner cab flange.
  // Carry that rise through to the skirt attachment and the accessory feet.
  const lift = utility
    ? utility.floor - base
    : sedan
      ? 0
      : sillLift(start, end, base, sheets) + (info.id === 'f250' ? 0.01 : 0);
  const y0 = base + lift;
  // The 3500 has a separate tank platform, well outboard of the cab.
  // The door step ends before that platform and its mounting brackets.
  const cab = info.id === 'cmu000307' ? [-1.294, 0.048] : undefined;
  // The exposed suspension carries no sill. Terminate on the sidepod.
  const pod = info.id === 'lola05study' ? [-0.32, 0.474] : undefined;
  const [a, b] =
    utility?.span ?? sedan?.span ?? cab ?? pod ?? sillSpan(start, end, y0, sheets, fit.width);
  const heightAt = (u: number) => {
    switch (style) {
      case 'Step':
        return 0.102;
      case 'Ducts':
        return 0.202;
      case 'Rail':
        return 0.121;
      case 'Fluted':
        return 0.143;
      case 'Touring':
        return 0.122;
      case 'Canard':
        return 0.114 + 0.119 * u ** 5;
      case 'Vented':
        return 0.158 + 0.147 * u ** 4;
      case 'Gills':
        return 0.137 + 0.108 * (1 - u) ** 3;
      case 'Club':
        return 0.097 + 0.06 * u ** 6;
      case 'Riveted':
        return 0.145 + 0.039 * (2 * u - 1) ** 4;
      case 'Tunnel':
        return 0.139 + 0.105 * u ** 2;
      default:
        return 0.091 + 0.137 * (2 * u - 1) ** 4;
    }
  };
  for (const side of sides) {
    const sill = sedan?.side(side);
    const rail = sill
      ? (u: number, v: number, flare: number) => sill.surface(u, v, flare, step, y0, heightAt(u))
      : sillSection(a, b, y0, heightAt, sheets[side === 1 ? 1 : 0], fit.sill, step);
    const face: Face = (u, v, d) => {
      const flare =
        0.035 + 0.018 * Math.sin(pi * u) + c.skirts * 0.00032 + c.shaping.skirtStyle * 0.001;
      if (utility) return utility.surface(side, u, v, d, flare, heightAt(u), step);
      if (cab) {
        // The fire engine has a flat door flange at y=612 mm, inboard
        // of the tank. Keep the tread inside the 180 mm return.
        const depth = (step ? 1.151 : side < 0 ? 1.073 : 1.046) + flare * (1 - v);
        return [mix(a, b, u), 0.612 - (0.064 + heightAt(u)) * (1 - v), side * (depth + d)];
      }
      if (board) {
        // Small rolled edges at top and bottom and a mitre beyond the tread.
        const endInset = 0.024 * Math.max(0, 1 - 22 * Math.min(u, 1 - u));
        const roll = 0.012 * (1 - (2 * v - 1) ** 6);
        const depth = board.reach + roll + (flare - 0.035) * (1 - v) - endInset;
        return [mix(a, b, u), y0 + v * board.height, side * (depth + d)];
      }
      const { y, z } = rail(u, v, flare);
      return [
        mix(sill?.start ?? a, sill?.end ?? b, u),
        y,
        side * (z + d + (step && !sill ? 0.089 : 0)),
      ];
    };
    // A narrow sidepod has no stock sill at the tyre track. Limit the
    // cut to the outer 110 mm of that pod and leave its floor intact.
    const width = board?.reach ?? rail(0.5, 0.5, 0).z;
    const inner = Math.min(fit.rockerWidth * 0.735, Math.max(0.19 * fit.width, width - 0.11));
    let seats: ReturnType<typeof sillSeats> | undefined;
    const sheet = sheets[side === 1 ? 1 : 0];
    // The stock tread projects 25 mm past the cab into the tank gap.
    if (utility) {
      const cuts = utility.cuts(side);
      if (!step) {
        const depths = cuts.flatMap((pair) => pair.map((point) => side * point[2]));
        seats = sillSeats(
          face,
          sheet.fixed,
          side,
          Math.min(...depths),
          Math.max(...depths),
          cuts[0][1][1],
          stepRise,
        );
      }
      for (const [lo, hi] of cuts) {
        const rim = seats ? stepRim(face, seats, hi[1]) : undefined;
        p.replacement.cut('skirtStyle', lo, hi, rim, 0);
      }
    } else if (cab)
      p.replacement.cut('skirtStyle', [a, 0.46, side * 0.938], [0.076, 0.557, side * 1.257]);
    else if (!sill) {
      const threshold = y0 + (board ? board.height - 0.012 : vented ? 0.144 : 0.081);
      // Open chassis have an exposed floor or suspension where a road
      // car has a rocker. Require an uninterrupted measured wall before
      // extending the cut up to the replacement lip.
      if (!step && b - a > 0.034)
        seats = sillSeats(face, sheet.fixed, side, inner, fit.rockerWidth * 1.22, threshold);
      const rim = seats
        ? sillRim(face, sheet, threshold, info.type === 'Race' ? seats : undefined)
        : undefined;
      p.replacement.cut(
        'skirtStyle',
        [a + 0.017, y0 + 0.011, side * inner],
        [b - 0.017, threshold, side * fit.rockerWidth * 1.22],
        rim,
        0,
      );
      if (!rim && seats) {
        const recess = recessedSill(face, sheet.fixed, side, threshold);
        if (recess.strips.length) seats = recess.seats;
        for (const strip of recess.strips)
          p.replacement.cut(
            'skirtStyle',
            [strip.rim[0].along, threshold - 0.012, side * strip.low],
            [strip.rim.at(-1)!.along, threshold, side * strip.high],
            strip.rim,
            0,
          );
      }
    }
    p.patch('sill', 44, 8, (u, v) => face(u, v, 0));
    if (sill) {
      p.stitch('sill', (batch) => sill.stitch(batch, face, step));
      const underside = (u: number, v: number, t: number): XYZ => {
        const [x, y, z] = face(u, v, 0);
        return [x, y, mix(z, side * sill.inner, t)];
      };
      if (step) p.patch('alloy', 44, 1, (u, v) => face(u, 1, -0.089 * v));
      p.patch('sill', 44, 1, (u, v) => underside(u, 0, v));
      for (const t of [0, 1]) p.patch('sill', 1, 8, (u, v) => underside(t, v, u));
    } else
      for (const t of [0, 1]) {
        if (t && seats?.some(Boolean)) {
          // Seat the first fold on surviving sheet metal, then turn
          // down inside the overlap instead of through the cockpit.
          p.patch('sill', 44, 2, (u, v) => {
            const inset = seats![Math.round(u * 44)];
            if (!inset) return face(u, 1, -v * 0.18);
            const point = face(u, 1, v === 0 ? 0 : v === 0.5 ? -inset : -inset - 0.012);
            if (utility && v > 0) point[1] += stepRise * inset;
            if (v === 1) point[1] -= 0.005;
            return point;
          });
        } else p.patch(step ? 'alloy' : 'sill', 44, 1, (u, v) => face(u, t, -v * 0.18));
        p.patch('sill', 1, 8, (u, v) => face(t, v, -u * 0.18));
      }
    if (style === 'Gills') {
      for (let i = 0; i < 4; i++) {
        const s = 0.028 + i * 0.065;
        const vent = duct(
          p,
          face,
          [s, s + 0.042],
          [s + 0.064, s + 0.101],
          0.19,
          0.8,
          'sill',
          0.011,
        );
        p.patch('aero', 5, 10, (u, v) => vent(0.74 + 0.23 * u, v, 0.017 * u));
      }
      p.patch('aero', 44, 5, (u, v) => face(u, 0.13 * v, 0.003 + 0.021 * Math.sin(pi * v)));
    } else if (style === 'Club') {
      // Two swept ledges meet in a vertical fence ahead of the rear tyre.
      for (const level of [0, 0.28]) {
        p.patch('aero', 44, 8, (u, v) =>
          face(
            u,
            level + 0.11 * v + u ** 9 * 0.38,
            0.003 + (0.038 + 0.03 * u) * Math.sin(pi * v) ** 0.5,
          ),
        );
      }
      p.patch('polished', 44, 2, (u, v) =>
        face(u, 0.043 + 0.026 * v + u ** 9 * 0.38, 0.042 + 0.03 * u),
      );
      p.patch('aero', 10, 6, (u, v) =>
        face(
          0.871 + 0.126 * u,
          0.068 + (0.1 + 0.77 * u) * v,
          0.007 + 0.065 * Math.sin(pi * u) * (1 - v),
        ),
      );
    } else if (style === 'Riveted') {
      p.patch('aero', 44, 4, (u, v) => face(u, 0.14 * v, 0.003 + 0.029 * Math.sin(pi * v)));
      p.patch('trim', 44, 2, (u, v) => face(u, 0.92 + 0.015 * v, 0.002));
      for (let i = 0; i < 10; i++) {
        const u = 0.038 + i * (0.924 / 9);
        // Machined heads and dark washers follow the local normal.
        for (const head of [false, true])
          p.patch(head ? 'polished' : 'trim', 12, 3, (s, v) => {
            const r = (head ? 0.006 : 0.009) * v;
            return face(
              u + (r * Math.cos(2 * pi * s)) / (b - a),
              0.796 + (r * Math.sin(2 * pi * s)) / heightAt(u),
              head ? 0.007 - 0.003 * v : 0.004 - 0.003 * v,
            );
          });
      }
    } else if (style === 'Tunnel') {
      const throat = duct(p, face, [0.111, 0.827], [0.331, 0.916], 0.216, 0.767, 'sill', 0.021);
      p.patch('polished', 44, 4, (u, v) =>
        throat(u, 0.424 + 0.109 * v, 0.006 + 0.016 * Math.sin(pi * v)),
      );
      p.patch('aero', 44, 5, (u, v) => face(u, 0.122 * v, 0.004 + 0.029 * Math.sin(pi * v)));
    } else if (railStyle) {
      p.patch('polished', 40, 18, (u, v) =>
        face(u, 0.55 + 0.29 * Math.sin(v * 2 * pi), 0.036 + 0.039 * Math.cos(v * 2 * pi)),
      );
      for (const t of [0.13, 0.85])
        p.patch('aero', 3, 14, (u, v) =>
          face(
            t + u * 0.024,
            0.55 + 0.32 * Math.sin(v * 2 * pi),
            0.036 + 0.042 * Math.cos(v * 2 * pi),
          ),
        );
    } else if (fluted) {
      for (let i = 0; i < 3; i++)
        p.patch('aero', 40, 6, (u, v) =>
          face(
            0.046 + 0.912 * u,
            0.09 + 0.285 * i + 0.165 * v,
            0.028 * Math.sin(pi * v) * Math.sin(pi * u) + 0.003,
          ),
        );
    } else if (ducted) {
      for (const t of [0.046, 0.704]) {
        const vent = duct(
          p,
          face,
          [t, t + 0.201],
          [t + 0.072, t + 0.231],
          0.216,
          0.784,
          'aero',
          0.017,
        );
        fins(p, vent, 4, true, 'alloy', 0.036);
      }
      p.patch('aero', 36, 4, (u, v) => face(u, 0.104 * v, 0.019 * Math.sin(pi * v) + 0.004));
    } else if (touring) {
      p.patch('polished', 46, 6, (u, v) =>
        face(u, 0.154 + 0.241 * v, 0.007 + 0.009 * Math.sin(pi * v)),
      );
      p.patch('trim', 46, 4, (u, v) => face(u, 0.456 + 0.237 * v, 0.012));
    } else if (canard) {
      p.patch('aero', 48, 4, (u, v) => face(u, 0.18 * v, 0.11 * v * Math.sin(u * pi) + 0.006));
      for (let i = 0; i < 3; i++)
        p.patch('aero', 10, 4, (u, v) =>
          face(
            0.618 + 0.105 * i + 0.094 * u,
            0.098 + 0.861 * u,
            0.009 + 0.095 * Math.sin(u * pi) * v,
          ),
        );
    } else if (step) {
      // Match the deck's 44 bays exactly. Sampling between its stations
      // leaves air under the rubber where a lifted cab changes height.
      for (const inset of [0.008, 0.036, 0.064]) {
        const grip = (u: number, across: number, rise: number): XYZ => {
          const depth = inset + 0.003 * rise + (0.017 - 0.006 * rise) * across;
          const [x, y, z] = face((2 + 40 * u) / 44, 1, -depth);
          return [x, y + 0.008 * rise, z];
        };
        p.patch('trim', 40, 1, (u, v) => grip(u, v, 1));
        for (const edge of [0, 1]) {
          p.patch('trim', 40, 1, (u, v) => grip(u, edge, v));
          p.patch('trim', 1, 1, (u, v) => grip(edge, u, v));
        }
      }
      for (const start of [4, 37]) {
        const strap = (u: number, v: number, rise: number) =>
          face((start + 3 * u) / 44, v, 0.006 * rise);
        p.patch('alloy', 3, 8, (u, v) => strap(u, v, 1));
        for (const edge of [0, 1]) {
          p.patch('alloy', 1, 8, (u, v) => strap(edge, v, u));
          p.patch('alloy', 3, 1, (u, v) => strap(u, edge, v));
        }
      }
    } else {
      p.patch('aero', 44, 4, (u, v) =>
        face(u, 0.012 + v * 0.175, 0.015 + 0.029 * Math.sin(pi * v)),
      );
      if (vented) {
        const scoop = duct(p, face, [0.579, 0.941], [0.792, 0.976], 0.249, 0.81, 'sill', 0.022);
        fins(p, scoop, 3, true, 'aero', 0.034);
      } else {
        for (const end of [0, 1]) {
          p.patch('aero', 14, 3, (u, v) =>
            face(
              end + (end ? -1 : 1) * 0.177 * u,
              0.119 + 0.725 * (1 - u) * v,
              0.002 + 0.026 * (1 - u) * (1 - v),
            ),
          );
        }
      }
    }
  }
  return { lift, start: a, end: b };
}

// An open-wheel single seater has no outer quarter panel. Return the shell
// across the tyre to an inner lip and brace it to the inboard face of the hub.
// There is no stock arch to cut here. The measured hull remains untouched.
function freeFender(
  p: Panels,
  arc: (u: number, v: number) => XYZ,
  hub: T.Object3D,
  side: number,
  inside: number,
) {
  function lip(u: number, v: number, t: number): XYZ {
    const [x, y, z] = arc(u, v);
    return [x, y, mix(z, inside, t)];
  }
  p.patch('trim', 44, 1, (u, v) => lip(u, 0, v));
  p.patch('paint', 44, 1, (u, v) => lip(u, 1, v));
  p.patch('trim', 44, 10, (u, v) => lip(u, v, 1));
  for (const end of [0, 1]) p.patch('paint', 1, 10, (u, v) => lip(end, v, u));
  for (const u of [15 / 44, 29 / 44]) {
    const [x, y] = arc(u, 0.3);
    p.patch('alloy', 10, 1, (a, v) => {
      const angle = 2 * pi * a;
      return [
        mix(hub.position.x, x, v) + 0.014 * Math.sin(angle),
        mix(hub.position.y, y, v),
        inside + 0.014 * Math.cos(angle),
      ];
    });
  }
  p.ring(
    'aero',
    'z',
    [hub.position.x, hub.position.y, inside],
    [
      [-side * 0.015, 0.006],
      [-side * 0.015, 0.048],
      [0, 0.06],
      [hub.position.z - inside, 0.047],
    ],
    14,
  );
}

function arches(p: Panels, c: Car, info: Vehicle, fit: Fit, axles: number[], body: T.Group) {
  const extension = c.widebody === 'Stock';
  if (extension && !c.arches.flare) return;
  const rally = c.widebody === 'Rally',
    low = c.widebody === 'Tucked',
    twin = c.widebody === 'Twin lip',
    touring = c.widebody === 'Touring',
    vent = c.widebody === 'Louvred';
  const square = c.widebody === 'Box',
    bolts = c.widebody === 'Riveted';
  let attached = 0;
  const open =
    info.type === 'Race' &&
    (!!formulaSeats[info.id] ||
      /\bf1\b|formula/i.test(info.edition) ||
      info.id === 'mclamcl36gulf' ||
      info.id === 'lola05study');
  const overhang = extension
    ? c.arches.flare * 0.001
    : (low
        ? 0.032
        : touring
          ? 0.048
          : rally
            ? 0.093
            : vent
              ? 0.114
              : twin
                ? 0.086
                : square
                  ? 0.104
                  : bolts
                    ? 0.082
                    : 0.069) +
      c.arches.flare * 0.00053;
  const envelope = (x: number) => mix(fit.arch(x), fit.width, 0.39);
  for (const x of axles) {
    for (const side of sides) {
      const hub = open
        ? body.getObjectByName('wheel_' + (x < 0 ? 'f' : 'r') + (side > 0 ? 'l' : 'r'))
        : undefined;
      const tire = hub?.children.find((o) => o.name.startsWith('tire'));
      const bounds = tire instanceof T.Mesh ? (tire.geometry.boundingBox as T.Box3 | null) : null;
      const lifted = liftedArch(info.id, x);
      const yCenter = lifted?.centre ?? hub?.position.y ?? info.arch;
      const r =
        lifted?.radius ?? (bounds ? (bounds.max.y - bounds.min.y) * 0.5 : info.arch) + 0.022;
      const drop =
        lifted?.drop ??
        (hub
          ? 0.12
          : Math.asin(clamp((info.arch - Math.max(0.139, fit.underside - 0.018)) / r, 0.08, 0.69)));
      const sample = fit.sheet(side);
      // On the stock fender the extension bolts onto the lip, leaving
      // the painted crown intact. Follow each measured side independently,
      // including the flat top and corners of rectangular openings.
      const lip = extension && !open ? flareSeat(c.model, x, side) : undefined;
      if (lip) {
        const n = lip.length - 1;
        const span = 0.032 + 0.52 * overhang;
        const stations = lip.map(({ cx, cy, u, v, radius, z }, i) => {
          const t = clamp(Math.min(i, n - i) / 4, 0, 1);
          const edge = sample(cx + u * (radius + span), cy + v * (radius + span));
          const land = Math.abs(edge - z) < 0.086 ? edge : z;
          const smooth = ((lip[i - 1]?.z ?? z) + 2 * z + (lip[i + 1]?.z ?? z)) / 4;
          const shoulder = mix(z, smooth, 0.65) + overhang * (0.26 + 0.74 * t);
          // Distance up the panel, then distance from the centreline.
          const section = [
            [0.002, z - 0.022],
            [0.002, shoulder - 0.006],
            [0.005, shoulder],
            [0.011, shoulder],
            [span * 0.55, mix(shoulder, land, 0.29)],
            [span * 0.86, mix(shoulder, land, 0.79)],
            [span, land - 0.005],
            [span + 0.002, land - 0.029],
          ];
          return section.map(([dr, depth]): XYZ => [
            cx + u * (radius + dr),
            cy + v * (radius + dr),
            side * depth,
          ]);
        });
        const columns = stations[0].length - 1;
        const surface = (u: number, v: number) =>
          stations[Math.round(n * u)][Math.round(columns * v)];
        p.patch('paint', n, columns, surface);
        for (const end of [0, 1])
          p.patch('paint', 1, columns, (u, v) => {
            const [x, y, z] = surface(end, v);
            return [x, y, mix(z, side * (lip[end * n].z - 0.029), u)];
          });
        continue;
      }
      const rise =
        lifted?.rise ?? (hub ? 0 : archSeat(sample, x, info.arch, fit.width, fit.lift(x)));
      const contour = (u: number, v: number): [number, number] => {
        const angle = -drop + (pi + drop * 2) * u;
        let dx = Math.cos(angle),
          dy = Math.sin(angle);
        const boxPower = (lifted?.power ?? 1) * (square ? 1 - v * 0.49 : 1);
        dx = Math.sign(dx) * Math.pow(Math.abs(dx), boxPower);
        dy = Math.sign(dy) * Math.pow(Math.abs(dy), boxPower);
        const rad =
          r +
          ((low
            ? 0.072
            : touring
              ? 0.084
              : rally
                ? 0.121
                : vent
                  ? 0.129
                  : square
                    ? 0.115
                    : bolts
                      ? 0.091
                      : 0.103) *
            v *
            c.shaping.widebody) /
            100;
        const longitudinal = x + (lifted?.shift ?? 0) + dx * rad;
        const y = yCenter + dy * (dy < 0 ? r : rad + dy * rise);
        return [longitudinal, y];
      };
      const halfTyre =
        bounds && hub
          ? (bounds.max.z - bounds.min.z) * 0.5 * hub.scale.z
          : clamp(fit.width - Math.abs(hub?.position.z ?? 0), 0.09, 0.22);
      const outer = hub ? Math.abs(hub.position.z) + halfTyre + 0.01 : 0;
      const seam = hub ? () => outer : archSeam(sample, (u) => contour(u, 1), fit.width, envelope);
      const arc = (u: number, v: number, inset = 0): XYZ => {
        const [longitudinal, y] = contour(u, v);
        const tangent = Math.sin(pi * u);
        const bevel = square ? 1 - v ** 8 : bolts ? 1 - v ** 4 : Math.cos(pi * 0.5 * v);
        const breadth =
          mix(hub ? outer : envelope(longitudinal), seam(u), v ** 4) +
          overhang * bevel * (0.7 + 0.3 * tangent) +
          inset;
        return [longitudinal, y, breadth * side];
      };
      // Remove the original arch crown while keeping the wheel house
      // and the attachment lip behind the flare.
      if (!hub && !extension)
        p.replacement.cut(
          'widebody',
          [x - r * 0.33, yCenter + r + rise + 0.002, side * fit.width * 0.772],
          [x + r * 0.33, yCenter + r + rise + 0.052, side * fit.width * 1.18],
        );
      p.patch(rally ? 'trim' : 'paint', 44, 10, (u, v) => arc(u, v));
      if (twin || touring) {
        for (const t of twin ? [0.116, 0.431] : [0.085])
          p.patch(touring ? 'polished' : 'aero', 48, 5, (u, v) =>
            arc(u, t + 0.165 * v, 0.003 + 0.014 * Math.sin(pi * v)),
          );
      }
      if (rally) {
        p.patch('aero', 48, 6, (u, v) =>
          arc(u, 0.51 + 0.366 * v, 0.018 * Math.sin(pi * v) + 0.003),
        );
        p.patch('trim', 8, 3, (u, v) => {
          const [a, b, z] = arc(0.035, u);
          return [a + v * 0.032, b - v * 0.095, z - side * v * 0.057];
        });
      }
      if (vent) {
        for (let i = 0; i < 6; i++) {
          p.patch('shadow', 3, 4, (u, v) =>
            arc(0.274 + i * 0.034 + 0.024 * u, 0.11 + 0.536 * v, 0.005),
          );
          p.patch('aero', 4, 4, (u, v) =>
            arc(
              0.274 + i * 0.034 + 0.018 * u,
              0.11 + 0.536 * v,
              0.009 + 0.021 * u * Math.sin(pi * v),
            ),
          );
        }
      }
      if (hub) {
        freeFender(p, arc, hub, side, hub.position.z - side * (halfTyre + 0.026));
        attached++;
      } else {
        p.patch('trim', 44, 1, (u, v) => arc(u, 0, -0.165 * v));
        for (const end of [0, 1]) p.patch('paint', 1, 8, (u, v) => arc(end, v, -0.145 * u));
      }
      if (bolts) {
        p.patch('aero', 44, 1, (u, v) => arc(u, 0.011 + v * 0.087, 0.003));
        for (let i = 0; i < 10; i++) {
          const center = arc((i + 0.5) / 10, 0.44, 0.002);
          p.ring(
            'alloy',
            'z',
            center,
            [
              [-0.009 * side, 0.013],
              [side * 0.004, 0.013],
              [side * 0.006, 0.008],
            ],
            8,
          );
          p.ring(
            'polished',
            'z',
            center,
            [
              [side * 0.006, 0.008],
              [side * 0.009, 0.001],
            ],
            6,
          );
        }
      }
    }
  }
  return attached === 4 ? 'wheel stays' : undefined;
}

function exhaust(p: Panels, c: Car, fit: Fit) {
  if (c.exhaustStyle === 'Stock') return;
  const hex = c.exhaustStyle === 'Hex',
    oval = c.exhaustStyle === 'Oval',
    stack = c.exhaustStyle === 'Stacked';
  const baseRadius = stack
    ? 0.045
    : oval
      ? 0.051
      : hex
        ? 0.074
        : c.exhaustStyle === 'Single'
          ? 0.083
          : c.exhaustStyle === 'Dual'
            ? 0.068
            : 0.055;
  const radius = (baseRadius * c.shaping.exhaustStyle) / 100;
  const slices = hex ? 6 : 28,
    stretch = oval ? 1.85 : 1;
  const sv = c.model === 'lamdiablosv' && c.rearBumper !== 'Stock';
  const outer = sv ? 0.365 : fit.width * 0.576;
  const tips = {
    Single: [outer],
    Dual: [-outer, outer],
    Quad: [-outer - 0.069, -outer + 0.069, outer - 0.069, outer + 0.069],
    Centre: [-0.067, 0.067],
    Triple: [-0.133, 0, 0.133],
    Stacked: [-outer, -outer, outer, outer],
    Hex: [-outer * 0.88, outer * 0.88],
    Oval: [-outer, outer],
  }[c.exhaustStyle];
  const low =
    c.rearBumper === 'Stock' ? clamp(fit.underside * 0.82, 0.125, 0.35) : fit.rearClearance;
  const seat =
    c.rearBumper === 'Stock' ? (utilityOutlet(c.model) ?? outletSeats[c.model]) : undefined;
  // This model has its own detachable tailpipes. Keep the plate recess
  // and chrome bar intact when the pipes alone are changed.
  const gto = c.model === 'scgto67';
  const dx = seat ? seat[0] - fit.rear(0) : 0;
  const y =
    seat?.[1] ??
    Math.max(
      0.219,
      low + (c.rearBumper === 'Rally' ? 0.13 : 0.121),
      c.rearBumper === 'Stock' ? Math.min(fit.rearBase - 0.018, 0.78) : 0,
    );
  if (!gto && c.rearBumper === 'Stock') {
    // On fused rear sections replace the low outlet surround with a
    // closed, moulded valance. Its returns tuck into the surviving shell.
    p.replacement.cut(
      'exhaustStyle',
      [fit.rear(0) + dx - 0.268, y - 0.076, -fit.width * 0.724],
      [fit.half + dx + 0.19, y + 0.075, fit.width * 0.724],
    );
    const panel: Face = (u, v, d) => {
      const z = (u * 2 - 1) * fit.width * (0.839 - 0.044 * v);
      return [fit.rear(z) + dx + 0.024 + 0.017 * Math.sin(v * pi) + d, y + (v - 0.49) * 0.205, z];
    };
    p.patch('aero', 40, 8, (u, v) => panel(u, v, 0));
    for (const t of [0, 1]) {
      p.patch('trim', 40, 1, (u, v) => panel(u, t, -v * 0.188));
      p.patch('trim', 1, 8, (u, v) => panel(t, v, -u * 0.188));
    }
  }
  for (const [i, z] of tips.entries()) {
    const stock = c.rearBumper === 'Stock';
    const reach = c.shaping.rearBumper * 0.001;
    const lip = sv
      ? 2.288 + reach
      : gto
        ? stock
          ? 2.591
          : 2.652 + reach
        : fit.rear(z) + dx + (stock ? 0.087 : 0.199 + reach);
    const height = sv
      ? 0.363 - radius - (stack ? 0.056 : 0)
      : gto
        ? (stock ? 0.34 : 0.426) - radius - (stack ? 0.056 : 0)
        : y;
    const q: XYZ = [lip, height + (stack ? (i % 2 ? 0.056 : -0.056) : 0), z];
    p.ring(
      'shadow',
      'x',
      q,
      [
        [-0.058, 0.0001],
        [-0.051, radius * 0.869],
        [-0.001, radius * 0.869],
      ],
      slices,
      0.14,
      stretch,
    );
    p.ring(
      'exhaust',
      'x',
      q,
      [
        [-0.357, radius * 0.7],
        [-0.145, radius * 0.75],
        [-0.122, radius],
        [-0.007, radius],
      ],
      slices,
      0.14,
      stretch,
    );
    p.ring(
      'polished',
      'x',
      q,
      [
        [-0.007, radius],
        [0, radius * 0.96],
        [0.001, radius * 0.88],
        [-0.006, radius * 0.863],
      ],
      slices,
      0.14,
      stretch,
    );
    p.ring(
      'aero',
      'x',
      q,
      [
        [-0.086, radius * 1.03],
        [-0.066, radius * 1.03],
      ],
      slices,
      0.14,
      stretch,
    );
  }
}

// The open cars carry the induction duct on their rear deck. A moving
// bonnet or engine lid owns its own patches, so a scoop travels with it.
export function rearIntake(info: Vehicle) {
  return (
    // These open cars have no roof-style metadata in the source catalogue.
    [
      'dmir129',
      'ulster31',
      'bug32',
      'cobra289',
      'forthunderbird',
      'wilmbjeep',
      'cmu000892',
      'cmu000905',
      'cmu000899',
      'catsuper7',
      'lotusseven',
      'alftipo33tt12',
      'toy7',
      'audr8lmp',
    ].includes(info.id) ||
    /roadster|convertible|speedster|sp[iy]der|cabrio|barchetta|targa/i.test(
      [info.type, info.name, info.edition].join(' '),
    ) ||
    (info.type === 'Race' &&
      (!!formulaSeats[info.id] ||
        /\bf1\b|formula/i.test(info.edition) ||
        ['auttypec', 'mer300slr', 'merw196', 'mclamcl36gulf', 'lola05study'].includes(info.id)))
  );
}
// Keep measurement independent of mesh generation so a fleet check can
// inspect the same footprint that the final replacement will use.
export function intakeLayout(
  body: T.Group,
  c: Car,
  axles: number[],
  roof: boolean,
  info = carById(c.model),
  fit = fitBody(body, info, axles),
) {
  const style = roof ? c.roofScoop : c.hoodScoop;
  const adjustment = c.intakes[roof ? 'roofScoop' : 'hoodScoop'];
  const rear = roof && rearIntake(info);
  const mid = info.id === '458';
  const pivot = roof && !rear ? undefined : body.getObjectByName(rear === mid ? 'hood' : 'trunk');
  let start = roof ? (rear ? axles[1] - 0.077 : -fit.half * 0.112) : axles[0] - 0.205;
  let length = roof ? (rear ? 0.395 : 0.568) : Math.min(0.709, fit.half * 0.324);
  length *= adjustment.length / 100;
  if (rear && !pivot) {
    // Keep the duct on top of the rear deck even with a short race tail.
    start = Math.min(start, fit.half - length - 0.068);
  }
  if (pivot) {
    if (!roof) length = Math.max(0.297, Math.min(length, pivot.position.x - 0.037 - start));
    else start = Math.max(start, pivot.position.x + 0.024);
  }
  let offset = roof
    ? fit.width * (c.roofSide === 'Left' ? 0.235 : c.roofSide === 'Right' ? -0.235 : 0)
    : 0;
  let nominalWidth =
    (fit.width * (roof ? (offset ? 0.194 : 0.245) : 0.355) * adjustment.width) / 100;
  // The Speedster's front axle is level with the radiator. Register on
  // the narrow bonnet behind it, between the two rows of side louvres.
  if (!roof && info.id === 'duessj') {
    start = -1.56;
    // A hinged centre seam divides the two leaves. Mount on the left leaf.
    offset = 0.141;
    nominalWidth = (0.084 * adjustment.width) / 100;
    length = (0.55 * adjustment.length) / 100;
  }
  // The Renault's rear axle is under the exhaust. The centre scoop belongs
  // on the engine cover before it tapers into a fin. The side ducts belong
  // on the two broad sidepods beside the cockpit.
  const renault = roof && info.id === 'renars19f1';
  if (renault) {
    start = offset ? -0.225 : 0.476;
    length = ((offset ? 0.33 : 0.246) * adjustment.length) / 100;
    nominalWidth = ((offset ? 0.06 : 0.057) * adjustment.width) / 100;
    offset = Math.sign(offset) * 0.408;
  }
  // The E21 gearbox plate carries both rear-wing stays. Register the
  // centre inlet on the sloping engine cover and side inlets on the pods.
  let formulaBounds: [number, number] | undefined;
  // Short panels and centre seams. Keep the complete footprint on
  // the cowl or on a single leaf at both ends of the size controls.
  if (!roof && info.id === 'pv4saloon') {
    start = -1.45;
    length = (0.46 * adjustment.length) / 100;
    nominalWidth = (0.255 * adjustment.width) / 100;
    formulaBounds = [-1.54, -0.836];
  }
  if (!roof && info.id === 'rrwraith') {
    offset = 0.26;
    nominalWidth = (0.32 * adjustment.width) / 100;
    formulaBounds = [-2.21, -1.22];
  }
  if (!roof && info.id === 'carry19') {
    start = -2.012;
    length = (0.093 * adjustment.length) / 100;
    nominalWidth = (0.205 * adjustment.width) / 100;
    formulaBounds = [-2.036, -1.892];
  }
  if (!roof && info.id === 'dmipack') {
    // The leading edge of the narrow bonnet sits behind the radiator.
    start = -1.64;
    length = (0.54 * adjustment.length) / 100;
    nominalWidth = (0.128 * adjustment.width) / 100;
    formulaBounds = [-1.79, -0.795];
  }
  if (roof && info.id === 'sauberc34' && !offset) {
    // Centre on the spine ahead of the steep taper to the rear wing.
    start = 0.65;
    length = (0.315 * adjustment.length) / 100;
    nominalWidth = (0.041 * adjustment.width) / 100;
    formulaBounds = [0.43, 1.19];
  }
  if (roof && info.id === 'mclmp44') {
    // The MP4/4 has flat sidepods and a narrow spine behind the hoop.
    // Reserve the last 300 mm of the deck for the gearbox and wing.
    start = offset ? 0.182 : 0.465;
    length = ((offset ? 0.475 : 0.365) * adjustment.length) / 100;
    nominalWidth = ((offset ? 0.071 : 0.043) * adjustment.width) / 100;
    offset = Math.sign(offset) * 0.447;
    formulaBounds = offset ? [0.095, 0.84] : [0.336, 0.962];
  }
  if (roof && info.id === 'lote21') {
    start = offset ? 0.38 : 1.14;
    length = ((offset ? 0.36 : 0.304) * adjustment.length) / 100;
    nominalWidth = ((offset ? 0.071 : 0.034) * adjustment.width) / 100;
    offset = Math.sign(offset) * 0.406;
    formulaBounds = offset ? [0.325, 1] : [1.05, 1.62];
  }
  if (roof && info.id === 'renr28' && offset) {
    // The flat inlet lips end just before the R28's stepped pod tops.
    start = -0.208;
    length = (0.24 * adjustment.length) / 100;
    nominalWidth = (0.062 * adjustment.width) / 100;
    offset = Math.sign(offset) * 0.387;
    formulaBounds = [-0.226, 0.092];
  }
  if (roof && info.id === 'honra300f1') {
    offset = Math.sign(offset) * 0.108;
    nominalWidth = ((offset ? 0.089 : 0.16) * adjustment.width) / 100;
  }
  if (roof && info.id === 'ferr312f1') {
    offset = Math.sign(offset) * 0.114;
    nominalWidth = ((offset ? 0.061 : 0.148) * adjustment.width) / 100;
  }
  // The Stradale's glass doors extend into the roof. Only the centre
  // spine and the short transverse beam ahead of the backlight are metal.
  const stradale = roof && info.id === 'alfa33';
  if (stradale) {
    start = offset ? 0.553 : 0.135;
    offset = Math.sign(offset) * 0.268;
    length = ((offset ? 0.086 : 0.356) * adjustment.length) / 100;
    nominalWidth = ((offset ? 0.084 : 0.066) * adjustment.width) / 100;
  }
  // Keep short ducts off the rear edge of the Dually's raised cab panel.
  const dually = roof && info.id === 'cmu000970';
  const carrier = roof ? intakeCarrier(info.id, length) : undefined;
  if (carrier) ({ start, length } = carrier);
  const deck = {
    height: info.height,
    half: fit.half,
    sample: carrier?.sample ?? fit.sheet(0),
    cover: !carrier && !rear ? bondedRoof(body, info) : undefined,
    fallback: fit.fallback,
  };
  const seat = carrier
    ? {
        start,
        length,
        width: Math.min(
          nominalWidth,
          carrier.left - offset - 0.037,
          offset - carrier.right - 0.037,
        ),
        offset,
        level: () => carrier.height + 0.021,
        bridge: false,
        onCover: () => false,
      }
    : intakeSeat(deck, {
        start,
        length,
        offset,
        width: nominalWidth,
        roof,
        rear,
        rearThroat: style === 'NACA',
        bounds:
          !roof && info.id === 'duessj'
            ? [-1.84, -0.61]
            : dually
              ? [-0.684, 0.015]
              : stradale
                ? offset
                  ? [0.55, 0.669]
                  : [0.112, 0.621]
                : renault
                  ? offset
                    ? [-0.28, 0.21]
                    : [0.46, 0.836]
                  : formulaBounds,
        hinge: pivot?.position.x,
      });
  return { seat, deck, rear, pivot, offset: seat.offset, nominalWidth, carrier };
}

function scoop(
  body: T.Group,
  material: (key: Finish) => T.Material,
  c: Car,
  info: Vehicle,
  fit: Fit,
  axles: number[],
  roof: boolean,
  replacement: Replacement,
) {
  const style = roof ? c.roofScoop : c.hoodScoop;
  if (style === 'Stock') return;
  const { seat, rear, pivot, offset, nominalWidth, carrier } = intakeLayout(
    body,
    c,
    axles,
    roof,
    info,
    fit,
  );
  const p = new Panels(pivot ?? body, pivot?.position, replacement);
  p.part = roof ? 'roofScoop' : 'hoodScoop';
  const paint = roof ? 'roof' : 'bonnet';
  const { start, length, level, width: halfWidth } = seat;
  const detail = halfWidth / nominalWidth;
  const slot = roof ? 'roofScoop' : 'hoodScoop';
  const rise = c.shaping[slot] / 100;
  const stradaleRoof = roof && info.id === 'alfa33';
  const h = (stradaleRoof ? (offset ? 0.033 : 0.065) : roof ? 0.108 : 0.094) * detail * rise;
  const screen = c.intakes[slot].screen;
  let gasket = false;
  if (carrier) {
    const { front, back, right, left, height } = carrier;
    // A folded cover with a dark return and two clamps per rail. The
    // intake terminates on the carrier, never in the seat or a rack bar.
    const cradle = carrier.kind === 'airbox cradle';
    // Bolt between the inspection covers, outside the exhaust headers.
    const inclined = info.id === 'ferr312f1';
    const posts = inclined ? [0.578, 1.02] : [mix(front, back, 0.13), mix(front, back, 0.87)];
    // The saddle follows the corner radii of the scoop and has a rolled
    // alloy lip. Straight crossbars still reach the full width of the rails.
    const steps = cradle ? 17 : 1;
    const edge = (u: number): UV => {
      if (!cradle) return [mix(front, back, u), 0];
      const angle = (Math.min(1, (Math.min(u, 1 - u) * steps) / 8) * pi) / 2;
      const inset = 0.046 * (1 - Math.cos(angle));
      return [u < 0.5 ? front + inset : back - inset, 0.046 * (1 - Math.sin(angle))];
    };
    for (const y of [0.005, 0.021])
      p.patch(y > 0.01 ? paint : 'trim', steps, 1, (u, v) => {
        const [x, d] = edge(u);
        return [x, height + y, mix(right + d, left - d, v)];
      });
    for (const x of [front, back])
      p.patch('trim', 1, 1, (u, v) => [
        x,
        height + 0.005 + 0.016 * u,
        mix(right + edge(0)[1], left - edge(0)[1], v),
      ]);
    for (const z of [right, left]) {
      p.patch('trim', steps, 1, (u, v) => {
        const [x, d] = edge(u);
        return [x, height + 0.021 - (cradle ? 0.016 : 0.026) * (1 - v), z - Math.sign(z) * d];
      });
      if (cradle) {
        p.patch('polished', steps, 4, (u, v) => {
          const [x, d] = edge(u);
          return [
            x,
            height + 0.015 + 0.004 * Math.cos(v * pi),
            z + Math.sign(z) * (0.003 * Math.sin(pi * v) - d),
          ];
        });
        // Diagonal gussets from each upright to the underside of the lip.
        for (const side of sides) {
          const x0 = posts[side < 0 ? 0 : 1];
          p.patch('alloy', 12, 1, (u, v) => [
            x0 - side * 0.156 * v + 0.008 * Math.sin(2 * pi * u),
            mix(0.687, height + 0.015, v),
            z - Math.sign(z) * 0.01 + 0.008 * Math.cos(2 * pi * u),
          ]);
        }
      }
      for (const x of posts) {
        const dir = Math.sign(z);
        if (cradle) {
          // Round supports on the cam covers with a flared, bolted foot.
          // Both collector banks stay intact underneath the raised saddle.
          const base = inclined ? 0.555 : 0.565;
          const shoulder = inclined ? 0.594 : 0.58;
          const flange = inclined ? 0.019 : 0.024;
          for (const [bottom, top, radius, foot] of [
            [base, shoulder, flange, inclined ? 0.021 : 0.026],
            [shoulder, shoulder + 0.006, 0.021, flange],
            [shoulder + 0.006, shoulder + 0.027, 0.01, 0.021],
            [shoulder + 0.027, height - 0.018, 0.009, 0.01],
            [height - 0.018, height - 0.01, 0.014, 0.009],
            [height - 0.01, height + 0.015, 0.014, 0.014],
          ]) {
            p.patch('alloy', 16, 1, (u, v) => {
              const lateral = mix(foot, radius, v) * Math.sin(2 * pi * u);
              // The Ferrari cam covers fall 1.29 mm per mm outboard.
              // Cut only the underside to that plane. Keep the post plumb.
              const bevel = inclined && bottom === base ? 1.29 * lateral * dir * (1 - v) : 0;
              return [
                x + mix(foot, radius, v) * Math.cos(2 * pi * u),
                mix(bottom, top, v) - bevel,
                z - dir * 0.01 + lateral,
              ];
            });
          }
          for (const side of sides)
            p.patch('polished', 8, 1, (u, v) => [
              x + 0.016 * side + 0.006 * (1 - v) * Math.cos(2 * pi * u),
              height + 0.021 + 0.004 * v,
              z - dir * 0.01 + 0.006 * (1 - v) * Math.sin(2 * pi * u),
            ]);
          continue;
        }
        p.patch('alloy', 1, 1, (u, v) => [
          x + 0.047 * (u - 0.5),
          height + 0.022,
          z + dir * (0.051 * v - 0.045),
        ]);
        p.patch('alloy', 1, 1, (u, v) => [
          x + 0.047 * (u - 0.5),
          height + 0.022 - v * 0.04,
          z + dir * 0.006,
        ]);
      }
    }
  }
  if (seat.bridge) {
    // Some old vans have an open radiator with only side rails and a
    // transverse cowl. Bridge the opening instead of cutting empty space.
    p.patch(paint, 18, 16, (u, v) => {
      const a = start + u * length;
      const z = offset + (2 * v - 1) * nominalWidth * 1.18;
      return [a, level(a, z) + 0.004 - 0.024 * ((2 * v - 1) ** 8 + (2 * u - 1) ** 8), z];
    });
  }

  function intake(x: number, z: number, w: number, l: number, height: number, finish: Finish) {
    z += offset;
    const top = (u: number, v: number): XYZ => {
      const a = x + l * u;
      const lateral = z + w * (2 * v - 1) * (1 - 0.26 * u);
      const crown = 1 - (style === 'Shaker' ? 0.09 : 0.224) * (v * 2 - 1) ** 4;
      return [
        a,
        level(a, lateral) +
          height *
            (1 - u ** (style === 'Shaker' ? 5 : style === 'Competition' ? 2 : 1.16)) *
            crown +
          0.012 -
          u ** 12 * 0.03,
        lateral,
      ];
    };
    const lo = level(x + l * 0.15, z),
      hi = level(x + l * 0.72, z);
    const bonded =
      roof &&
      !rear &&
      [0.145, 0.29, 0.43, 0.58, 0.725].some((u) =>
        [-0.59, -0.295, 0, 0.295, 0.59].some((v) => seat.onCover(x + l * u, z + w * v)),
      );
    if (bonded) {
      gasket = true;
      // A thin dark gasket follows the pane and the taper of the fairing.
      p.patch('trim', 16, 8, (u, v) => {
        const a = x + l * u;
        const lateral = z + (w * (1 - 0.26 * u) + 0.036 * detail) * (v * 2 - 1);
        return [a, level(a, lateral) + 0.004, lateral];
      });
    } else if (!carrier && !seat.bridge)
      replacement.cut(
        roof ? 'roofScoop' : 'hoodScoop',
        [x + l * 0.15, Math.min(lo, hi) - 0.067, z - w * 0.58],
        [x + l * 0.72, Math.max(lo, hi) + 0.045, z + w * 0.58],
      );
    p.patch('shadow', 12, 2, (u, v) => [
      x + u * l,
      level(x + u * l, z + w * (v * 2 - 1) * 0.75) + (bonded ? 0.003 : -0.012),
      z + w * (v * 2 - 1) * 0.75,
    ]);
    p.patch(finish, 16, 12, top);
    for (const side of [0, 1]) {
      p.patch(finish, 16, 5, (u, v) => {
        const [x, y, z] = top(u, side);
        return [
          x,
          mix(y, level(x, z) - 0.024, v),
          z + (side ? 1 : -1) * 0.035 * detail * Math.sin(v * 1.85),
        ];
      });
    }
    const mouth: Face = (u, v, d) => {
      const [a, y, b] = top(0, u);
      return [a + d, mix(level(a, b) - 0.003, y, v), b];
    };
    p.patch('shadow', 12, 3, (u, v) => mouth(u, v, 0.014));
    p.patch(finish, 12, 3, (u, v) => mouth(u, 0.822 + 0.178 * v, -0.004 * Math.sin(v * pi)));
    p.patch('aero', 12, 1, (u, v) => mouth(u, 0.1 * v, 0.004));
    for (const side of [0, 1]) {
      p.patch(finish, 2, 2, (u, v) => mouth(side + (side ? -1 : 1) * 0.055 * u, v, -0.001));
    }
    if (screen === 'Blades') {
      for (const t of [0.28, 0.49, 0.7]) {
        p.patch('alloy', 14, 2, (u, v) =>
          mouth(0.046 + u * 0.908, t + 0.073 * v, 0.011 - 0.01 * v),
        );
        p.patch('trim', 14, 1, (u, v) => mouth(0.046 + u * 0.908, t + 0.073 - 0.044 * v, 0.001));
      }
    } else if (screen === 'Diamond mesh') {
      // Clip both diagonal families to the aperture. Short intakes get
      // fewer cells and heavier wire, keeping the pattern legible at scale.
      const cells = clamp(Math.round((4.6 * w) / (height + 0.012)), 3, 20);
      for (const s of sides) {
        for (let i = -1; i < cells; i++) {
          const bottom = Math.max(0, -i / 2),
            top = Math.min(1, (cells - i) / 2);
          p.patch('alloy', 5, 1, (u, v) => {
            const t = mix(bottom, top, u);
            const a = clamp((i + 2 * t + 0.136 * (v - 0.5)) / cells, 0, 1);
            return mouth(0.05 + 0.9 * a, 0.092 + (s > 0 ? t : 1 - t) * 0.74, 0.006 + s * 0.0008);
          });
        }
      }
    } else if (screen === 'Vertical') {
      for (let i = 1; i <= 6; i++)
        p.patch('trim', 1, 1, (u, v) => mouth(i / 7 + u * 0.012, v, 0.005));
    }
  }
  if (style === 'Spine') {
    intake(start, 0, halfWidth * 0.33, length, h * 1.42, paint);
    for (const s of sides) {
      for (let i = 0; i < 3; i++)
        intake(
          start + length * (0.18 + i * 0.174),
          s * halfWidth * 0.68,
          halfWidth * (0.245 - i * 0.04),
          length * 0.15,
          h * 0.39,
          'aero',
        );
    }
  } else if (style === 'Staggered') {
    for (const s of sides) {
      for (let i = 0; i < 3; i++)
        intake(
          start + length * 0.23 * i,
          s * halfWidth * (0.748 - i * 0.198),
          halfWidth * 0.137,
          length * 0.44,
          h * (0.59 + i * 0.13),
          paint,
        );
    }
  } else if (style === 'Trident') {
    intake(start, 0, halfWidth * 0.385, length, h * 1.02, paint);
    for (const s of sides)
      intake(
        start + length * 0.25,
        s * halfWidth * 0.725,
        halfWidth * 0.185,
        length * 0.75,
        h * 0.86,
        'aero',
      );
  } else if (style === 'Arrowhead') {
    for (const s of sides)
      for (let i = 0; i < 4; i++)
        intake(
          start + length * i * 0.177,
          s * halfWidth * (0.144 + i * 0.214),
          halfWidth * 0.11,
          length * 0.44,
          h * 0.56,
          paint,
        );
  } else if (style === 'Extractor') {
    for (const s of sides)
      for (let i = 0; i < 3; i++)
        intake(
          start + length * i * 0.285,
          s * halfWidth * 0.57,
          halfWidth * (0.201 + i * 0.098),
          length * 0.245,
          h * (0.36 + i * 0.163),
          'aero',
        );
  } else if (style === 'Biplane') {
    intake(start, 0, halfWidth * 0.94, length * 0.48, h * 0.59, 'aero');
    intake(start + length * 0.482, 0, halfWidth * 0.754, length * 0.515, h * 0.85, paint);
  } else if (style === 'Power dome' || style === 'Cowl' || style === 'Twin ridge') {
    // A single continuous crown returns below the sheet metal on all four
    // edges. Only cut inside its raised portion, leaving the perimeter intact.
    const twin = style === 'Twin ridge',
      cowl = style === 'Cowl';
    const width = halfWidth * (twin ? 0.432 : 1.08);
    for (const s of twin ? sides : [0]) {
      const center = s * halfWidth * 0.572;
      const crown = (u: number, v: number): XYZ => {
        const x = start + length * u;
        const rise = cowl
          ? (0.41 + 0.92 * u) * (1 - (2 * u - 1) ** 10)
          : Math.sin(pi * u) * (twin ? 0.82 : 1.015);
        const z = 2 * v - 1;
        return [
          x,
          level(x, center + z * width * (0.694 + 0.305 * u)) +
            h * rise * (1 - z ** (cowl ? 6 : 2)) -
            0.035 * (z ** 8 + (u * 2 - 1) ** 12),
          center + z * width * (0.694 + 0.305 * u),
        ];
      };
      p.patch(paint, 32, 22, crown);
      const lo = start + length * 0.31,
        hi = start + length * 0.68;
      if (!seat.bridge)
        replacement.cut(
          'hoodScoop',
          [lo, Math.min(level(lo, center), level(hi, center)) - 0.045, center - width * 0.3],
          [hi, Math.max(level(lo, center), level(hi, center)) + 0.027, center + width * 0.3],
        );
    }
  } else if (style === 'Triple') {
    for (const s of [-1, 0, 1])
      intake(start, s * halfWidth * 0.666, halfWidth * 0.249, length * 0.72, h * 0.74, paint);
  } else if (style === 'Shaker') {
    const shakerInset = Math.min(length * 0.19, 0.076 * detail);
    intake(start + shakerInset, 0, halfWidth * 0.804, length * 0.72, h * 1.27, 'aero');
    for (let i = 0; i < 3; i++) {
      p.patch('polished', 10, 1, (u, v) => {
        const x = start + shakerInset + length * (0.013 + 0.415 * u),
          z = offset + halfWidth * (i - 1) * 0.28 + 0.009 * v;
        return [
          x,
          level(x, z) + h * 1.27 * (1 - ((x - start - shakerInset) / (length * 0.72)) ** 5) + 0.014,
          z,
        ];
      });
    }
  } else if (style === 'NACA') {
    // Diverging ramp and rolled edge with a dark throat.
    const w = halfWidth * 0.738;
    const ramp: Face = (u, v, d) => {
      const x = start + lSpan * u;
      const z = offset + w * (v * 2 - 1) * (0.208 + 0.792 * u ** 1.3);
      return [x, level(x, z) + 0.014 + d, z];
    };
    const lSpan = length * 0.82;
    p.patch('shadow', 18, 5, (u, v) => ramp(u, v, 0));
    for (const t of [0, 1])
      p.patch(paint, 18, 4, (u, v) =>
        ramp(u, t + 0.054 * v * (t ? 1 : -1), 0.017 * u * Math.sin(v * pi)),
      );
    intake(start + lSpan * 0.87, 0, w * 0.95, length * 0.246, h * 0.574, paint);
  } else if (style === 'Slotted') {
    for (let i = 0; i < 3; i++)
      intake(
        start + i * length * 0.304,
        0,
        halfWidth * (0.858 - i * 0.129),
        length * 0.276,
        0.045 * detail * rise,
        'aero',
      );
  } else if (style === 'Competition') {
    intake(start, 0, halfWidth * 0.444, length, h * 1.38, paint);
    for (const s of sides)
      intake(
        start + Math.min(length * 0.25, 0.052 * detail),
        halfWidth * 0.781 * s,
        halfWidth * 0.191,
        length * 0.66,
        h * 0.604,
        'aero',
      );
  } else if (style === 'Louvres') {
    for (const s of sides)
      for (let i = 0; i < 5; i++)
        intake(
          start + (length * i) / 5,
          s * halfWidth * 0.606,
          halfWidth * 0.334,
          length * 0.174,
          0.036 * detail * rise,
          'aero',
        );
  } else if (style === 'Twin') {
    for (const s of sides)
      intake(start, s * halfWidth * 0.556, halfWidth * 0.372, length * 0.85, h * 0.81, paint);
  } else {
    intake(start, 0, halfWidth, length, h, paint);
  }
  p.finish(material);
  return carrier?.kind ?? (seat.bridge ? 'radiator bridge' : gasket ? 'bonded gasket' : undefined);
}

export function buildAero(body: T.Group, c: Car, axles: number[], wingFaces = 0) {
  const stock =
    !c.arches.flare && (Object.keys(aeroOptions) as AeroKey[]).every((key) => c[key] === 'Stock');
  if (stock && !c.splitter && !c.diffuser && !c.skirts) return;
  const info = carById(c.model);
  const base = fitBody(body, info, axles);
  const nose = c.frontBumper === 'Stock' ? undefined : lampLimit(body, c.model, true);
  const tail = c.rearBumper === 'Stock' ? undefined : lampLimit(body, c.model, false);
  // Preserve the shared scan while moving dependent hardware with the skin.
  const fit = {
    ...base,
    frontClearance: lampFloor(
      utilityBumper(c.model, true)?.floor ?? (c.model === 'f250' ? 0.389 : base.frontClearance),
      nose,
      c.frontBumper === 'Rally',
    ),
    rearClearance: lampFloor(
      c.model === 'lamdiablosv' && c.rearBumper !== 'Stock'
        ? diabloRear.floor
        : (utilityBumper(c.model, false)?.floor ??
            (c.model === 'f250' ? 0.467 : base.rearClearance)),
      tail,
      c.rearBumper === 'Rally',
    ),
  };
  // Accessories use the same clearance as the new fascia. With no kit,
  // anchor them just under the uncut stock apron and rocker.
  const mounts = {
    nose:
      c.frontBumper === 'Stock'
        ? fit.noseBase
        : landingForLight(body, fit.frontClearance, true) + (c.frontBumper === 'Rally' ? 0.035 : 0),
    tail:
      c.rearBumper === 'Stock'
        ? fit.rearBase
        : fit.rearClearance + (c.rearBumper === 'Rally' ? 0.035 : 0),
    sill: fit.rockerBase,
  };
  if (pickup(c.model)) {
    if (c.frontBumper !== 'Stock')
      mounts.nose = truckClearance(c.model, true)! + (c.frontBumper === 'Rally' ? 0.035 : 0);
    if (c.rearBumper !== 'Stock')
      mounts.tail = truckClearance(c.model, false)! + (c.rearBumper === 'Rally' ? 0.035 : 0);
  }
  const supports: Partial<Record<AeroKey, string | undefined>> = {};
  if (stock && !usesWing(c) && !(tailSeats[c.model] && c.diffuser)) return { mounts, supports };
  const p = new Panels(body),
    material = materials(body, c);
  if (c.exhaustStyle !== 'Stock') {
    body.traverse((obj) => {
      if (obj instanceof T.Mesh && /^exhaust/i.test(obj.name)) {
        obj.visible = false;
        obj.userData = {
          ...obj.userData,
          removedTriangles:
            (obj.geometry.index?.count ?? obj.geometry.attributes.position.count) / 3,
        };
      }
    });
  }
  const seat = formulaSeats[c.model];
  if (seat) {
    if (wingFaces) formulaWing(p, c, seat, body);
  } else fascia(body, p, c, info, fit, axles, true, nose);
  if (tailSeats[c.model]) formulaTail(p, c, body);
  else supports.rearBumper = fascia(body, p, c, info, fit, axles, false, tail);
  p.part = 'skirtStyle';
  const rail = skirts(p, body, c, info, fit, axles);
  if (rail) mounts.sill += rail.lift;
  p.part = 'widebody';
  supports.widebody = arches(p, c, info, fit, axles, body);
  p.part = 'exhaustStyle';
  exhaust(p, c, fit);
  p.finish(material);
  supports.hoodScoop = scoop(body, material, c, info, fit, axles, false, p.replacement);
  supports.roofScoop = scoop(body, material, c, info, fit, axles, true, p.replacement);
  // The RX-8 front and rear skins carry the upper lamp surrounds.
  // Fit against the complete shell, then unbolt the four separate lower
  // mouldings before cutting the flange in the shared upper faces.
  if (c.model === 'fiapanda' && c.skirtStyle !== 'Stock') retireInserts(body, ['trim_sill_pair']);
  if (c.model === 'dmiipace') {
    if (c.frontBumper !== 'Stock') retireInserts(body, ['body_lip', 'headlight_fog_strip']);
    if (c.rearBumper !== 'Stock') retireInserts(body, ['trim_valance']);
    if (c.skirtStyle !== 'Stock') retireInserts(body, ['body_skirts']);
  }
  if (c.model === 'dmib6') {
    if (c.frontBumper !== 'Stock') retireInserts(body, ['indicator_corner']);
    if (c.rearBumper !== 'Stock') retireInserts(body, ['trim_rear']);
    if (c.skirtStyle !== 'Stock') retireInserts(body, ['trim_skirts']);
  }
  // The R129's skirt continues up the doors, so trim it at the
  // lower flange. Only the end pieces are detachable as units.
  if (c.model === 'dmir129') {
    if (c.frontBumper !== 'Stock') retireInserts(body, ['body_lip']);
    if (c.rearBumper !== 'Stock') retireInserts(body, ['body_valance']);
  }
  if (c.model === 'maznb05') {
    if (c.frontBumper !== 'Stock') retireInserts(body, ['body_front_lip']);
    if (c.rearBumper !== 'Stock') retireInserts(body, ['body_rear_lip']);
    if (c.skirtStyle !== 'Stock') retireInserts(body, ['trim_sill_l', 'trim_sill_r']);
  }
  if (c.model === 'dmirx8') {
    if (c.frontBumper !== 'Stock') retireInserts(body, ['body_lip']);
    if (c.rearBumper !== 'Stock') retireInserts(body, ['body_valance', 'body_spats']);
    if (c.skirtStyle !== 'Stock') retireInserts(body, ['body_skirts']);
  }
  p.replacement.apply(body);
  return { mounts, supports, rail, cuts: p.replacement.cuts };
}
