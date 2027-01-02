// Replay only private, reserved photo sightlines. These observations never
// enter the editor. Use the stock and modified rigs created by the game.
import assert from 'node:assert/strict';

function meshes(group) {
  const result = [];
  group.traverseVisible((o) => {
    if (o.isMesh) result.push(o);
  });
  return result;
}

export async function replay(server, T, source, record, combined = false) {
  const { factory } = await server.ssrLoadModule('/src/model.ts');
  const { buildOptics } = await server.ssrLoadModule('/src/Optics.ts');
  const { preparePanels } = await server.ssrLoadModule('/src/vehicle.ts');
  const { connected } = await server.ssrLoadModule('/src/LampIslands.ts');
  const stock = meshes(source);
  const out = [];
  const edits = new Map();
  for (const [index, pair] of record.pairs.entries()) {
    if (!pair.checked) continue;
    const { end, node, seeds } = pair;
    assert.ok(['front', 'rear'].includes(end));
    const activeEnd = combined ? 'both' : end;
    if (!edits.has(activeEnd)) {
      const changed = source.clone();
      const c = {
        ...factory(record.id),
        frontBumper: 'Circuit',
        rearBumper: 'GT',
        headlightStyle: combined || end === 'front' ? 'Matrix LED' : 'Stock',
        tailStyle: combined || end === 'rear' ? 'Edge line' : 'Stock',
      };
      const { wingFaces } = preparePanels(changed, c);
      buildOptics(changed, c);
      if (combined) {
        const { buildAero } = await server.ssrLoadModule('/src/Aero.ts');
        const axles = ['fl', 'rl'].map((k) => changed.getObjectByName('wheel_' + k).position.x);
        buildAero(changed, c, axles, wingFaces);
      }
      changed.updateMatrixWorld(true);
      edits.set(activeEnd, { after: meshes(changed), changed, c });
    }
    const { after, changed, c } = edits.get(activeEnd);
    const label = end + ' ' + (end === 'front' ? c.headlightStyle : c.tailStyle);
    const lights = changed.children.filter(
      (o) => o.name === label && o.userData.seat === 'measured',
    );
    const active = new Set(lights.flatMap(meshes));
    const sources = stock.filter((m) => m.name === node);
    assert.equal(sources.length, 1);
    const original = sources[0];
    const islands = connected(original.geometry);
    const regions = seeds.map((n) => new Set(islands.find((t) => t.faces[0] === n)?.faces));
    assert.equal(regions[0].size + regions[1].size, pair.triangles);
    const removed = !after.some((m) => m.geometry === original.geometry);
    const views = [];
    for (const view of pair.probes) {
      const origin = new T.Vector3(...view.eye);
      const region = regions[view.side];
      let seen = 0,
        seated = 0,
        maxMm = 0;
      for (const point of view.samples) {
        const target = new T.Vector3(...point);
        const direction = target.clone().sub(origin);
        const distance = direction.length();
        const ray = new T.Raycaster(origin, direction.normalize(), 0, distance + 0.1);
        const before = ray.intersectObjects(stock, false)[0];
        if (
          before?.object !== original ||
          !region.has(before.faceIndex) ||
          Math.abs(before.distance - distance) > 0.003
        )
          continue;
        seen++;
        const hit = ray.intersectObjects(after, false)[0];
        if (!hit || !active.has(hit.object)) continue;
        const gap = Math.abs(hit.distance - before.distance);
        maxMm = Math.max(maxMm, Math.round(1000 * gap));
        if (gap <= 0.03) seated++;
      }
      views.push({
        capture: view.capture,
        frame: view.frame,
        side: view.side,
        attempts: view.samples.length,
        seen,
        seated,
        maxMm,
      });
    }
    const totals = views.reduce(
      (r, v) => [r[0] + v.attempts, r[1] + v.seen, r[2] + v.seated],
      [0, 0, 0],
    );
    const complete =
      removed &&
      record.sources.every((s) =>
        [0, 1].every((side) => {
          const rows = views.filter((v) => v.capture === s.capture && v.side === side);
          return (
            rows.reduce((n, v) => n + v.seen, 0) >= 3 && rows.every((v) => v.seated === v.attempts)
          );
        }),
      );
    out.push({
      index,
      end,
      node,
      removed,
      complete,
      attempts: totals[0],
      seen: totals[1],
      seated: totals[2],
      views,
    });
  }
  return out;
}
