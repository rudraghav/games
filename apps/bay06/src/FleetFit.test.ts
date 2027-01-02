import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import type { PhotoFit } from './PhotoFit';
import * as T from 'three';
import { buildAero } from './Aero';
import { canDeleteWing } from './FactorySpoiler';
import { cars, factory, carById } from './model';
import { buildOptics } from './Optics';
import { lensType } from './OpticsFit';
import { decodeRig } from './Rig.test-utils';
import { panelShade } from './PanelShade';
import { variants, sizeFor } from './specs';
import { bindRig, preparePanels } from './vehicle';
import { wingFoot } from './Wing';
import { fitWindows } from './WindowFit';
import { bindPaneFrames } from './PaneFrame';
import { panes } from './WindowFields';
import { surroundRegion } from './ReplacementGlass';
import { uprightSupport } from './WingFit';
import { stockPair } from './StockLights';
import { rearPair } from './StockRear';

const panels = { frontBumper: 'Circuit', rearBumper: 'GT', skirtStyle: 'Vented' } as const;
const full = process.env.BAY06_FLEET === '1';
const ids = full
  ? cars.map((c) => c.id)
  : ['r34', 'lexulfastandard', 'nissskyliner32gt-r', 'toyogrsupraa90', 'forp69', 'lamdiablosv'];

// A cut counts only if the actual buffer was replaced or the source
// disappeared. A cut request, paint change or a named socket isn't one.
function capture(body: T.Group) {
  const before: { mesh: T.Mesh; geometry: T.BufferGeometry }[] = [];
  body.traverseVisible((mesh) => {
    if (mesh instanceof T.Mesh) before.push({ mesh, geometry: mesh.geometry });
  });
  return before;
}
function inspect(id: string) {
  const source = decodeRig(id);
  bindRig(source, id);
  const stock = factory(id);
  const row: Record<string, boolean> = {};
  const windows = fitWindows(source, carById(id));
  const frames = bindPaneFrames(source, windows);
  row.frameEligible = !!frames.length;
  row.panesMeasured = !!windows.areas.length;
  row.allPanesFramed = row.frameEligible && windows.areas.every((p) => frames.includes(p));
  for (const area of panes) row['frame' + area.replace(' ', '')] = frames.includes(area);
  source.traverse((node) => {
    if (!(node instanceof T.Mesh) || !surroundRegion(node.name)) return;
    const g = node.geometry;
    if (!g.index || g.index.count % 3 || !g.index.count)
      throw new Error('Missing frame indices ' + id);
    const pos = g.attributes.position;
    for (const k of g.index.array) {
      if (k >= pos.count || !Number.isFinite(pos.getX(k) + pos.getY(k) + pos.getZ(k)))
        throw new Error('Invalid frame ' + id);
    }
  });
  const initial = capture(source);
  const wheelbase =
    source.getObjectByName('wheel_rl')!.position.x - source.getObjectByName('wheel_fl')!.position.x;
  for (const trim of variants.filter((v) => v.base === id)) {
    const scale = sizeFor(carById(id), trim, wheelbase);
    if (!Object.values(scale).every((v) => Number.isFinite(v) && v > 0))
      throw new Error('Invalid scale ' + trim.id);
  }
  // Exercise the actual paint geometry, independently of the kit checks.
  // Doing this after cuts in the editor prevents stale shadows from the
  // removed part. Here we also check the stock version for every asset.
  const painted = source.clone();
  preparePanels(painted, stock);
  row.paint = false;
  row.shaded = false;
  painted.traverseVisible((o) => {
    if (!(o instanceof T.Mesh) || !o.name.startsWith('body')) return;
    row.paint = true;
    const shade = panelShade(o.geometry);
    for (let i = 0; i < shade.count; i++) {
      const value = shade.getX(i);
      if (!(value >= 0 && value <= 1.00001)) throw new Error(id + ' invalid shade');
      if (value > 0.02) row.shaded = true;
    }
  });
  for (const part of Object.keys(panels) as (keyof typeof panels)[]) {
    const body = source.clone();
    const c = { ...stock, [part]: panels[part] };
    const { wingFaces } = preparePanels(body, c);
    const axles = ['fl', 'rl'].map((k) => body.getObjectByName('wheel_' + k)!.position.x);
    const originals = capture(body);
    const fit = buildAero(body, c, axles, wingFaces);
    row[part + 'Cut'] =
      (part === 'frontBumper' && wingFaces > 0) ||
      originals.some(
        ({ mesh, geometry }) => !mesh.visible || !mesh.parent || mesh.geometry !== geometry,
      );
    row[part + 'Built'] = false;
    body.traverseVisible((mesh) => {
      if (!(mesh instanceof T.Mesh)) return;
      for (const range of mesh.userData.partRanges ?? []) {
        if (range.part !== part || range.end <= range.first) continue;
        row[part + 'Built'] = true;
        const g = mesh.geometry as T.BufferGeometry;
        const index = g.index;
        if (!index || index.count < range.end * 3)
          throw new Error(id + ' ' + part + ' index range');
        const p = g.attributes.position;
        for (let i = range.first * 3; i < range.end * 3; i++) {
          const k = index.getX(i);
          if (k >= p.count || !Number.isFinite(p.getX(k) + p.getY(k) + p.getZ(k)))
            throw new Error(id + ' ' + part + ' invalid vertex');
        }
      }
    });
    row[part + 'Rim'] = !!fit?.cuts?.some((cut) => cut.part === part && !!cut.rim?.length);
  }
  const c = {
    ...stock,
    wing: 'GT' as const,
    headlightStyle: 'Matrix LED' as const,
    tailStyle: 'Edge line' as const,
    lamps: true,
  };
  const body = source.clone();
  const { spoilerFaces } = preparePanels(body, c);
  row.wingDelete = canDeleteWing(id);
  row.wingCut = spoilerFaces > 0;
  // Match the renderer's visibility rule before searching for a deck.
  // A hidden factory blade cannot support a replacement post.
  body.traverse((node) => {
    if (node instanceof T.Mesh && node.name.startsWith('spoiler')) node.visible = false;
  });
  const originals = capture(body);
  const identified = { front: stockPair(body, id)?.lens, rear: rearPair(body, c)?.node };
  buildOptics(body, c);
  for (const end of ['front', 'rear'] as const) {
    const lenses = originals.filter(
      ({ mesh }) => lensType(mesh.name) === end || mesh === identified[end],
    );
    row[end + 'Tagged'] = !!lenses.length;
    row[end + 'Cut'] = lenses.some(
      ({ mesh, geometry }) => !mesh.parent || !mesh.visible || geometry !== mesh.geometry,
    );
    row[end + 'Measured'] = false;
    body.traverseVisible((o) => {
      if (o.userData.lamp === end && o.userData.seat === 'measured') row[end + 'Measured'] = true;
    });
  }
  const spec = carById(id);
  const support = uprightSupport(body, spec, wingFoot(c, spec.width, c.wingWidth / 100));
  row.wingSupport = !!support;
  row.wingFootprint = !!(
    support?.direct &&
    'footprint' in support.direct &&
    support.direct.footprint
  );
  row.wingSpecial = !!(support?.mast || support?.adapter || support?.rail);
  for (const { mesh, geometry } of initial) {
    if (!mesh.visible || mesh.geometry !== geometry || !mesh.parent)
      throw new Error('Source modified ' + id);
    geometry.dispose();
  }
  return row;
}

const review = process.env.BAY06_FIT_REVIEW;
it.runIf(review)(
  'retains factory cuts, measured seats and wing mounts after a private photo fit',
  () => {
    const report = JSON.parse(readFileSync(review!, 'utf8'));
    expect(report.researchOnly).toBe(true);
    const approved: (PhotoFit & { id: string })[] = report.results.filter(
      (row: { accepted: boolean }) => row.accepted === true,
    );
    expect(approved.length).toBeGreaterThan(0);
    for (const { id, space, offsets } of approved) {
      const before = inspect(id);
      const readOffsets = vi.fn(() => offsets);
      try {
        vi.stubGlobal('__BAY06_PHOTO_FITS__', {
          [id]: {
            space,
            get offsets() {
              return readOffsets();
            },
          },
        });
        const after = inspect(id);
        expect(readOffsets, id).toHaveBeenCalled();
        for (const [name, present] of Object.entries(before)) {
          if (present) expect(after[name], id + ' lost ' + name).toBe(true);
        }
      } finally {
        vi.unstubAllGlobals();
      }
    }
  },
  120000,
);

it(
  'checks real panel cuts, tagged lamps, and wing support without mutating the original models',
  () => {
    const results: Record<string, Record<string, boolean>> = {};
    for (const id of ids) {
      try {
        results[id] = inspect(id);
      } catch (error) {
        throw new Error('Fit audit failed on ' + id, { cause: error });
      }
    }
    const rows = Object.values(results);
    const totals = Object.fromEntries(
      Object.keys(rows[0]).map((key) => [key, rows.filter((r) => r[key]).length]),
    );
    if (full) {
      mkdirSync(new URL('../../../.vercel/', import.meta.url), { recursive: true });
      writeFileSync(
        new URL('../../../.vercel/fleet-fit.json', import.meta.url),
        JSON.stringify({ panels, totals, results }, null, 2),
      );
      console.log(JSON.stringify(totals));
      expect(rows).toHaveLength(549);
      expect(variants).toHaveLength(709);
      for (const part of Object.keys(panels)) expect(totals[part + 'Built']).toBe(rows.length);
      expect(totals.shaded).toBe(rows.length);
      expect(totals.frontBumperCut).toBe(rows.length);
      // These two rigs have no stock diffuser at the mount. Replacing
      // the M23 linkage or the ZIL frame would be a destructive false hit.
      expect(ids.filter((id) => !results[id].rearBumperCut).sort()).toEqual(['mclm23', 'zil130']);
      expect(totals.skirtStyleCut).toBe(rows.length);
      expect(totals.frontBumperRim).toBeGreaterThanOrEqual(529);
      expect(totals.rearBumperRim).toBeGreaterThanOrEqual(542);
      expect(totals.skirtStyleRim).toBe(rows.length);
      expect(ids.filter((id) => !(results[id].wingFootprint || results[id].wingSpecial))).toEqual(
        [],
      );
      expect(totals.wingCut).toBeGreaterThanOrEqual(98);
      expect(totals.wingDelete).toBeGreaterThanOrEqual(99);
      expect(totals.frontCut).toBeGreaterThanOrEqual(386);
      expect(totals.rearCut).toBeGreaterThanOrEqual(313);
      expect(totals.frontMeasured).toBeGreaterThanOrEqual(350);
      expect(totals.rearMeasured).toBeGreaterThanOrEqual(265);
      expect(totals.frameEligible).toBeGreaterThanOrEqual(450);
      expect(totals.allPanesFramed).toBeGreaterThanOrEqual(326);
    }
    expect(results.forp69.wingCut).toBe(true);
    expect(results.lamdiablosv.wingCut).toBe(true);
    for (const id of ['lexulfastandard', 'nissskyliner32gt-r']) {
      expect(results[id].frontCut).toBe(true);
      expect(results[id].rearCut).toBe(true);
    }
    for (const key of Object.keys(panels)) {
      expect(results.r34[key + 'Built'], key).toBe(true);
      expect(totals[key + 'Cut'], key).toBeGreaterThan(0);
    }
  },
  full ? 600000 : 30000,
);
