// Test-only entry point bundled by lounge-check.mjs. No React mount or network state.
import * as Salon from '../../apps/web/src/features/lounge/world/SalonScene';
import {
  createSimulation,
  stepSimulation,
} from '../../apps/web/src/features/lounge/world/model/walkers';
import { LoungeWorld } from '../../apps/web/src/features/lounge/world/lounge-world';
import {
  CLUSTER_POOL,
  createOverlayRegistry,
} from '../../apps/web/src/features/lounge/world/overlay';
import { layoutFor } from '../../apps/web/src/features/lounge/world/model/destinations';
import { partyFrame, partyScene } from '../../apps/web/src/features/lounge/world/model/party-stage';
import { isVenue, stops } from '../../apps/web/src/features/lounge/world/model/venues';
import { isDrink } from '../../apps/web/src/features/lounge/world/model/drinks';
import { clampZoom, farEdge } from '../../apps/web/src/features/lounge/world/model/camera';
import { destinations } from '../../apps/web/src/shared/lounge-path';
import { DefaultLoadingManager, type WebGLRenderer } from 'three';

interface Probe {
  frameId: number;
  crowdTargets: { x: number; y: number }[];
  bodies: Map<string, { head?: { x: number; y: number }; badge?: { x: number; y: number } }>;
  pick(x: number, y: number): Salon.ScenePick | null;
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

  const pose = params.get('pose');
  const held = params.get('held');
  if (isDrink(held)) world.hold(held);
  if (pose === 'seat') {
    const target = params.get('seat');
    const anchor = target && world.zone.anchors.find((a) => a.id === target);
    if (
      target
        ? !anchor || !world.walkTo(anchor, true)
        : !world.approach(world.zone.spots[0].id, true)
    )
      throw new Error('No seat');
  }
  if (pose === 'wave') world.said('/wave', 2000);
  const cast = params.has('cast');
  const group = params.has('group');
  if (pose === 'spin' || pose === 'bounce' || pose === 'sway') {
    const steps = new Map<string, 'spin' | 'bounce' | 'sway'>([['local', pose]]);
    if (cast)
      crowd.walkers.forEach(({ id }, i) =>
        steps.set(id, i % 3 === 0 ? 'spin' : i % 3 === 1 ? 'bounce' : 'sway'),
      );
    world.setDancers(steps, (ms) => ms / 500);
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
    spec: () =>
      partyScene(
        world,
        now,
        props.controls.zoom.current,
        reduced,
        undefined,
        undefined,
        undefined,
        farEdge(frame.floor),
      ),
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
  if (group)
    props.overlay.clusters = Array.from({ length: CLUSTER_POOL }, () =>
      document.createElement('span'),
    );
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
  const timed = params.has('timed');
  const frames = timed ? 161 : 13;
  const intervals: number[] = [];
  let last = 0;
  const samples: number[] = [];
  for (let frame = 0; frame < frames; frame++) {
    if (timed) {
      const t = await new Promise<number>(requestAnimationFrame);
      if (frame > 20) intervals.push(t - last);
      last = t;
    }
    now = 2000 + frame * (timed ? 1000 / 60 : 50);
    if (guests) {
      stepSimulation(crowd);
      for (const [i, { id, x, z }] of crowd.walkers.entries()) {
        const at = group
          ? {
              x: world.zone.bounds.minX + 5 + (i % 2) * 0.28,
              z: world.zone.bounds.minZ + 5 + Math.floor(i / 2) * 0.28,
            }
          : cast
            ? {
                x: world.position.x + (i % 2 ? 1 : -1) * (1.32 + (Math.floor(i / 2) % 2) * 1.26),
                z: world.position.z + (i < 2 ? 0.52 : 1.7),
              }
            : { x, z };
        world.receive(id, { ...at, held: null, seat: null }, now);
      }
    }
    const start = performance.now();
    scene.frame(now, timed ? 1 / 60 : 0.05);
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
  const occupants = partyScene(world, now, zoom, reduced).people;
  const people = occupants.length;
  if (pose === 'seat' && !occupants.some((p) => p.self && p.seated)) throw new Error('Not seated');
  let taps = 0;
  if (pose === 'seat') {
    const self = occupants.find((p) => p.self)!;
    const head = scene.bodies.get(self.id)?.head;
    const rect = scene.renderer.domElement.getBoundingClientRect();
    if (!head || scene.pick(rect.left + head.x, rect.top + head.y) !== null)
      throw new Error('Seated self tap reached another target');
    taps++;
  }
  if (cast) {
    const rect = scene.renderer.domElement.getBoundingClientRect();
    for (const person of occupants) {
      const body = scene.bodies.get(person.id);
      if (person.clustered && body) throw new Error('Hidden guest can be picked');
      if (!body || person.self) continue;
      for (const point of [body.head, body.badge]) {
        if (!point || point.x < 0 || point.y < 0 || point.x >= rect.width || point.y >= rect.height)
          continue;
        const pick = scene.pick(rect.left + point.x, rect.top + point.y);
        if (pick?.kind !== 'person' || pick.id !== person.id)
          throw new Error('Guest target mismatch');
        taps++;
      }
    }
    if (zoom >= 32 && guests && !taps) throw new Error('No visible guests to test');
  }
  if (group) {
    const at = scene.crowdTargets[0];
    if (
      !at ||
      !occupants.some((p) => p.clustered) ||
      occupants.some((p) => p.clustered && scene.bodies.has(p.id))
    )
      throw new Error('Invalid crowd targets');
    const rect = scene.renderer.domElement.getBoundingClientRect();
    const walking = params.has('walking');
    if (walking && !world.approach(world.zone.spots[0].id, false))
      throw new Error('Could not start a walk');
    if (scene.pick(rect.left + at.x, rect.top + at.y) || props.controls.zoom.current < farEdge(props.controls.floor.current))
      throw new Error('Group tap did not zoom');
    const origin = { ...world.position };
    for (let step = 1; step <= (reduced ? 1 : 22); step++) scene.frame(now + step * 50, 0.05);
    const centred = occupants.some((p) => {
      if (!p.clustered) return false;
      const head = scene.bodies.get(p.id)?.head;
      return head && Math.hypot(head.x - rect.width / 2, head.y - rect.height / 2) < 100;
    });
    const moved = world.position.x !== origin.x || world.position.z !== origin.z;
    if (!centred || moved !== walking)
      throw new Error('Group tap missed the guests or changed the walk');
    if (walking && innerWidth < innerHeight) world.joystick = { x: 1, z: 0 };
    else if (walking) world.press('right', true);
    else if (!world.approach(world.zone.spots[0].id, reduced))
      throw new Error('Could not start a new walk');
    for (let step = 1; step <= (reduced ? 1 : 22); step++) scene.frame(now + 1100 + step * 50, 0.05);
    const self = occupants.find((p) => p.self)!;
    const head = scene.bodies.get(self.id)?.head;
    if (!head || head.x < 0 || head.x > rect.width || head.y < 0 || head.y > rect.height)
      throw new Error('Camera did not return on movement');
    taps++;
  }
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
    pose,
    taps,
    meanMs: timed ? intervals.reduce((a, b) => a + b, 0) / intervals.length : undefined,
    p95: timed ? intervals.sort((a, b) => a - b)[132] : undefined,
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
