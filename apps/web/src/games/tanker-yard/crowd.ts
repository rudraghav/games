// The zombies on screen. Their bodies are kept and used again.
import type * as T from 'three';
import { body, pose, type Figure, type Model } from './cast';
import type { Zombie } from './rules';

export function createCrowd(scene: T.Scene, models: readonly Model[]) {
  const spare: Figure[] = [];
  const worn = new Map<number, Figure>();

  function dress(zombie: Zombie) {
    const model = models[zombie.kind];
    const at = spare.findIndex((figure) => figure.model === model);
    const figure = at < 0 ? body(model) : spare.splice(at, 1)[0];
    if (at < 0) scene.add(figure.mesh);
    figure.dead = false;
    figure.mesh.visible = true;
    worn.set(zombie.id, figure);
    return figure;
  }
  return {
    draw(zombies: readonly Zombie[], time: number) {
      const here = new Set(zombies.map((zombie) => zombie.id));
      for (const [id, figure] of worn) {
        if (here.has(id)) continue;
        figure.mesh.visible = false;
        spare.push(figure);
        worn.delete(id);
      }
      for (const zombie of zombies) pose(worn.get(zombie.id) ?? dress(zombie), zombie, time);
    },
    dispose() {
      for (const figure of [...spare, ...worn.values()]) {
        scene.remove(figure.mesh);
        figure.dispose();
      }
      for (const model of models) model.dispose();
    },
  };
}
