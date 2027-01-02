// Offline geometry review. A discovery is only a candidate. The renderer
// accepts reviewed assemblies with exact topology signatures.
import * as T from 'three';
import type { Cut } from './FactorySpoiler';

type Island = { box: T.Box3; cut: Cut };
export function rearIslands(source: T.Group, x: number, y: number) {
  source.updateMatrixWorld(true);
  const rear: Island[] = [];
  source.traverseVisible((mesh) => {
    if (!(mesh instanceof T.Mesh) || mesh.parent !== source || /^(tire|rim|wheel)/i.test(mesh.name))
      return;
    const g: T.BufferGeometry = mesh.geometry,
      p = g.attributes.position,
      index = g.index?.array;
    if (!index) return;
    const point = new T.Vector3();
    let aft = false;
    for (let j = 0; j < p.count; j++) {
      point.fromBufferAttribute(p, j).applyMatrix4(mesh.matrixWorld);
      if (point.x > x && point.y > y) {
        aft = true;
        break;
      }
    }
    if (!aft) return;
    // UV and normal seams split vertices in otherwise continuous panels.
    // Only weld exactly coincident vertices in the same source buffer.
    const owner = new Int32Array(p.count),
      seen = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      const key = p.getX(i) + '/' + p.getY(i) + '/' + p.getZ(i);
      const old = seen.get(key);
      if (old === undefined) seen.set(key, i);
      owner[i] = old ?? i;
    }
    function root(i: number) {
      while (owner[i] !== i) {
        owner[i] = owner[owner[i]];
        i = owner[i];
      }
      return i;
    }
    let h = 0x811c9dc5;
    for (let i = 0; i < index.length; i += 3) {
      for (let j = 0; j < 3; j++) h = Math.imul(h ^ index[i + j], 16777619);
      owner[root(index[i + 1])] = owner[root(index[i + 2])] = root(index[i]);
    }
    const groups = new Map<number, Island>();
    for (let i = 0; i < index.length; i += 3) {
      const r = root(index[i]);
      let island = groups.get(r);
      if (!island) {
        island = { box: new T.Box3(), cut: [mesh.name, p.count, index.length / 3, h >>> 0, []] };
        groups.set(r, island);
      }
      const ranges = island.cut[4];
      if (ranges.at(-1) === i / 3) ranges.pop();
      else ranges.push(i / 3);
      ranges.push(i / 3 + 1);
      for (let j = 0; j < 3; j++)
        island.box.expandByPoint(
          point.fromBufferAttribute(p, index[i + j]).applyMatrix4(mesh.matrixWorld),
        );
    }
    for (const group of groups.values())
      if (group.box.max.x > x && group.box.max.y > y) rear.push(group);
  });
  return rear;
}

// An offline shortlist, not a deletion decision. A tail badge, lamp or
// wheel arch shouldn't qualify merely because it sits high on the body.
export function candidateBlades(
  source: T.Group,
  car: { length: number; width: number; deck: number },
) {
  const tail = car.length / 2;
  return rearIslands(source, tail - 0.76, car.deck * 0.75).filter(({ box, cut }) => {
    const { min, max } = box;
    return (
      /^(body|trim|metal|spoiler)/i.test(cut[0]) &&
      min.x > tail - 1.22 &&
      // An open-wheel assembly can contain the stays down to the gearbox.
      (min.y > car.deck * 0.42 || (min.y > 0.3 && max.y > car.deck)) &&
      max.z - min.z >= car.width * 0.42 &&
      Math.abs(min.z + max.z) < 0.12 &&
      max.y - min.y < 0.76 &&
      max.x - min.x < 0.98
    );
  });
}
