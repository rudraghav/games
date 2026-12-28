// Test-only entry point bundled by lounge-check.mjs. No React mount or network state.
import * as Salon from '../../apps/web/src/features/lounge/world/SalonScene';
import {
  createSimulation,
  stepSimulation,
} from '../../apps/web/src/features/lounge/world/model/walkers';
import { LoungeWorld } from '../../apps/web/src/features/lounge/world/lounge-world';
import { createOverlayRegistry } from '../../apps/web/src/features/lounge/world/overlay';
import { layoutFor } from '../../apps/web/src/features/lounge/world/model/destinations';
import { partyFrame, partyScene } from '../../apps/web/src/features/lounge/world/model/party-stage';
import { isVenue, stops } from '../../apps/web/src/features/lounge/world/model/venues';
import { clampZoom } from '../../apps/web/src/features/lounge/world/model/camera';
import { destinations } from '../../apps/web/src/shared/lounge-path';
import { DefaultLoadingManager, type WebGLRenderer } from 'three';

interface Probe {
  frameId: number;
  room: unknown;
  atlasReady: boolean;
  renderer: WebGLRenderer;
  dispose(): void;
  frameCamera(): void;
  frame(now: number, dt: number): void;
}
const { SalonRenderer } = Salon as unknown as {
  SalonRenderer: new (host: HTMLElement, props: () => Salon.SalonSceneProps) => Probe;
};

async function check() {
  const params = new URLSearchParams(location.search);
  const zone = destinations.find((id) => id === (params.get('zone') ?? 'frat'));
  if (!zone) throw new Error('Unknown destination');
  const view = params.get('view') ?? 'spawn';
  const guests = Number(params.get('guests') ?? 0);
  if (!Number.isInteger(guests) || guests < 0 || guests > 49)
    throw new Error('Invalid guest count');
  const world = new LoungeWorld(layoutFor(zone));
  // Private party specs intentionally omit public demo walkers. Feed only
  // synthetic profiles and tracks through the normal offline presence API.
  const crowd = createSimulation(world.zone, 1129, guests, world.grid);
  world.setPeople(
    crowd.walkers.map(({ id, name, avatar }) => ({ id, name, avatar, frame: null })),
    false,
  );
  world.setProfile({ id: 'local', name: 'Mira', avatar: 1, frame: null });
  if (view !== 'spawn' && view !== 'fit') {
    const station = isVenue(zone) && stops[zone].find((s) => s.id === view);
    const spot = world.zone.spots.find((s) => s.id === view);
    if (station) world.position = { ...station.approach };
    else if (spot) world.position = { x: spot.x, z: spot.z + 2.6 };
    else throw new Error('Unknown station or table');
  }

  const insets = { left: 16, right: 16, top: 16, bottom: 16 };
  const frame = partyFrame(world, { width: innerWidth, height: innerHeight }, insets);
  const zoom = view === 'fit' ? frame.floor : clampZoom(Number(params.get('zoom') ?? frame.ppu));
  const hour = Number(params.get('hour') ?? 21);
  if (!Number.isFinite(zoom) || !(hour >= 0 && hour < 24))
    throw new Error('Invalid camera or hour');
  let now = 2000;
  // The cat is the only animation driven by wall time instead of the frame clock.
  Date.now = () => 1735732800000 + now;
  let fault = '';
  let texturesReady = false;
  DefaultLoadingManager.onLoad = () => {
    texturesReady = true;
  };
  DefaultLoadingManager.onError = () => {
    fault = 'Texture unavailable';
  };
  const reduced = params.has('reduced');
  const props: Salon.SalonSceneProps = {
    world,
    controls: {
      zoom: { current: zoom },
      floor: { current: frame.floor },
      pan: { current: frame.pan },
      yaw: { current: frame.yaw },
      insets: { current: insets },
    },
    overlay: createOverlayRegistry(),
    spec: () => partyScene(world, now, zoom, reduced),
    maxDpr: 2,
    adaptive: false,
    reducedMotion: reduced,
    hour,
    onZoom() {},
    onPick() {},
    onSlow() {
      fault = 'Scene unavailable';
    },
  };
  const scene = new SalonRenderer(document.querySelector('main')!, () => props);
  cancelAnimationFrame(scene.frameId);
  const gl = scene.renderer.getContext();
  scene.renderer.debug.onShaderError = () => {
    fault = 'Shader compilation failed';
  };
  const deadline = performance.now() + 15000;
  while (!scene.room || !scene.atlasReady || !texturesReady) {
    if (fault || performance.now() > deadline)
      throw new Error(fault || 'Texture loading timed out');
    await new Promise((resolve) => setTimeout(resolve, 16));
  }
  scene.frameCamera();
  const w = gl.drawingBufferWidth,
    h = gl.drawingBufferHeight;
  if (w < 32 || h < 32) throw new Error('Empty canvas');
  const pixels = new Uint8Array(w * h * 4);
  const seen = new Set<number>();
  const previous: number[] = [];
  let changed = 0,
    calls = Infinity;
  const frames = 13;
  const samples: number[] = [];
  for (let frame = 0; frame < frames; frame++) {
    now = 2000 + frame * 50;
    if (guests) {
      stepSimulation(crowd);
      for (const { id, x, z } of crowd.walkers)
        world.receive(id, { x, z, held: null, seat: null }, now);
    }
    const start = performance.now();
    scene.frame(now, 0.05);
    samples.push(performance.now() - start);
    calls = Math.min(calls, scene.renderer.info.render.calls);
    if (frame === 0 || frame === frames - 1) {
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      if (fault || gl.getError() || gl.isContextLost()) throw new Error(fault || 'WebGL error');
      let sample = 0;
      for (let i = 0; i < pixels.length; i += 124) {
        const rgb = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
        seen.add(rgb);
        if (frame) changed += Number(previous[sample] !== rgb);
        else previous.push(rgb);
        sample++;
      }
    }
  }
  const people = partyScene(world, now, zoom, reduced).people.length;
  if (people !== guests + 1) throw new Error('Missing party occupants');
  if (calls < 1 || seen.size < 24) throw new Error('Blank room');
  if (!reduced && (view === 'dj' || view === 'palace') && changed < 8)
    throw new Error('Frozen stage');
  // The production WebGL context discards its back buffer after presentation.
  // Freeze the actual final readback for later screenshots. WebGL starts at bottom left.
  const still = document.createElement('canvas');
  still.width = w;
  still.height = h;
  still.style.width = '100%';
  still.style.height = '100%';
  const ctx = still.getContext('2d')!;
  const result = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const start = (h - y - 1) * w * 4;
    result.data.set(pixels.subarray(start, start + w * 4), y * w * 4);
  }
  ctx.putImageData(result, 0, 0);
  scene.renderer.domElement.replaceWith(still);
  document.querySelector('output')!.textContent = JSON.stringify({
    zone,
    guests,
    people,
    view,
    zoom,
    hour,
    renderer: gl.getParameter(gl.VERSION),
    size: [w, h],
    frames,
    minCalls: calls,
    triangles: scene.renderer.info.render.triangles,
    colours: seen.size,
    changed,
    samples: previous.length,
    submitMedianMs: +samples.sort((a, b) => a - b)[Math.floor(frames / 2)].toFixed(2),
  });
  scene.dispose();
  document.title = 'Scene verified';
}
void check();
