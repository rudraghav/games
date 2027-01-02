// Check the *first* visible material and the remaining surface at the
// original depth independently. A new skin can conceal an intact bumper.
export async function bumperReplay(server, T, source, record) {
  const { factory } = await server.ssrLoadModule('/src/model.ts');
  const { preparePanels } = await server.ssrLoadModule('/src/vehicle.ts');
  const { buildOptics } = await server.ssrLoadModule('/src/Optics.ts');
  const { buildAero } = await server.ssrLoadModule('/src/Aero.ts');
  const body = source.clone();
  const c = {
    ...factory(record.id),
    frontBumper: 'Circuit',
    rearBumper: 'GT',
    headlightStyle: 'Matrix LED',
    tailStyle: 'Edge line',
  };
  const { wingFaces } = preparePanels(body, c);
  buildOptics(body, c);
  const axles = ['fl', 'rl'].map((k) => body.getObjectByName('wheel_' + k).position.x);
  buildAero(body, c, axles, wingFaces);
  const meshes = (group) => {
    const out = [];
    group.updateMatrixWorld(true);
    group.traverseVisible((o) => {
      if (o.isMesh) out.push(o);
    });
    return out;
  };
  const before = meshes(source),
    after = meshes(body);
  return record.views.map(({ eye, frame, end, samples }) => {
    const origin = new T.Vector3(...eye);
    const part = end + 'Bumper';
    const hits = samples.map(({ point, band }) => {
      const direction = new T.Vector3(...point).sub(origin);
      const distance = direction.length();
      const ray = new T.Raycaster(origin, direction.normalize(), 0, distance + 0.4);
      const first = ray.intersectObjects(before, false)[0];
      if (!first || Math.abs(first.distance - distance) > 0.003)
        return { band, status: 'unresolved' };
      const stack = ray.intersectObjects(after, false);
      const isBumper = (hit) =>
        hit.object.userData.partRanges?.some(
          (r) => r.part === part && r.first <= hit.faceIndex && hit.faceIndex < r.end,
        );
      const front = stack[0];
      const reached = front && isBumper(front);
      // Same-name material within 2 mm is a possible retained stock skin.
      // A cut along a new boundary can preserve neighbouring trim too.
      const retained = stack.some(
        (hit) =>
          !isBumper(hit) &&
          hit.object.name === first.object.name &&
          Math.abs(hit.distance - first.distance) <= 0.002,
      );
      return {
        band,
        stock: first.object.name,
        visible: front?.object.name,
        deltaMm: front && Math.round(1000 * (front.distance - first.distance)),
        status: reached
          ? retained
            ? 'overlap'
            : 'replacement'
          : retained
            ? 'retained'
            : front
              ? 'other'
              : 'open',
      };
    });
    return { frame, end, hits };
  });
}
