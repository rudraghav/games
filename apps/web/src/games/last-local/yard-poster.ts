import { yard } from './maps';
import { yardTerrain } from './yard-terrain';
import { drawDoors } from './yard-doors';
import { overheadActors } from './overhead-actors';
import { createState } from './simulation';
import { guns } from './weapons';
import { View } from './world';

// The cover is a crop of the actual opening. Paint once when Arcade is opened.
let cover = '';
export function yardPoster() {
  if (cover) return cover;
  const canvas = document.createElement('canvas');
  canvas.width = 880;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const scene = yardTerrain(yard, 'rain'),
    actors = overheadActors();
  const view = new View();
  const state = createState(yard, guns[20], 71, true);
  view.follow(state.player, canvas.width, canvas.height, true);
  view.scale = 39;
  view.x = 23;
  try {
    scene.draw(ctx, view, state, true);
    drawDoors(ctx, view, state, true);
    actors.draw(ctx, view, state, true);
    cover = canvas.toDataURL('image/webp', 0.88);
  } finally {
    scene.dispose();
    actors.dispose();
    canvas.width = canvas.height = 0;
  }
  return cover;
}
