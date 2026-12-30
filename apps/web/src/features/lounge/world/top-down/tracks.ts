import { DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Mesh, Object3D, PlaneGeometry, InstancedBufferGeometry, ShaderMaterial } from 'three';
import type { Point } from '../model/layout';
import { within, type Area } from '../model/top-down';

const helper = new Object3D();
const flat = -Math.PI / 2;
const PRINTS = 220;
/** How long a footprint takes to fill in again, in seconds. */
const LASTS = 16;
const STRIDE = 0.58;

/** Footprints: a pair of soft marks for each step on sand or snow, which fade. */
export function buildTracks(areas: readonly Area[], keep: <T extends { dispose(): void }>(item: T) => T) {
  const colour = areas[0].ground === 'snow' ? [0.42, 0.5, 0.72] : [0.55, 0.38, 0.22];
  const geometry = keep(new PlaneGeometry(1, 1));
  const age = new InstancedBufferAttribute(new Float32Array(PRINTS).fill(1), 1);
  geometry.setAttribute('age', age);
  const mesh = keep(
    new InstancedMesh(
      geometry,
      keep(
        new ShaderMaterial({
          vertexShader: `attribute float age; varying vec2 at; varying float left;
            void main() { at = uv * 2.0 - 1.0; left = 1.0 - age; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
          fragmentShader: `varying vec2 at; varying float left;
            void main() { float k = smoothstep(1.0, 0.45, length(at)) * left; if (k < 0.01) discard; gl_FragColor = vec4(${colour.map((c) => c.toFixed(2)).join(', ')}, k * 0.42); }`,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
        }),
      ),
      PRINTS,
    ),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 0.6;
  const made = new Float32Array(PRINTS).fill(-Infinity);
  const last = new Map<string, Point & { side: number }>();
  let next = 0;
  const soft = (x: number, z: number) => {
    let top: Area | null = null;
    for (const area of areas) if (within(area.points, x, z)) top = area;
    return top === areas[0];
  };
  return {
    room: mesh,
    update(people: readonly (Point & { id: string })[], seconds: number, reduced: boolean) {
      if (!reduced)
        for (const { id, x, z } of people) {
          const was = last.get(id);
          const gone = was ? Math.hypot(x - was.x, z - was.z) : Infinity;
          if (gone < STRIDE) continue;
          const side = -(was?.side ?? 1);
          last.set(id, { x, z, side });
          // A jump across the room is not a step.
          if (gone > STRIDE * 3 || !soft(x, z)) continue;
          const way = Math.atan2(z - was!.z, x - was!.x);
          helper.position.set(x - Math.sin(way) * side * 0.17, 0.01, z + Math.cos(way) * side * 0.17);
          helper.rotation.set(flat, 0, -way, 'YXZ');
          helper.scale.set(0.36, 0.2, 1);
          helper.updateMatrix();
          mesh.setMatrixAt(next, helper.matrix);
          made[next] = seconds;
          next = (next + 1) % PRINTS;
          mesh.instanceMatrix.needsUpdate = true;
        }
      for (let i = 0; i < PRINTS; i++) age.array[i] = Math.min(1, (seconds - made[i]) / LASTS);
      age.needsUpdate = true;
    },
  };
}

/** Slow snow. The graphics card moves every flake, so it costs one draw and no work here. */
export function buildSnow(keep: <T extends { dispose(): void }>(item: T) => T) {
  const flakes = 260;
  const plane = keep(new PlaneGeometry(1, 1));
  const geometry = keep(new InstancedBufferGeometry());
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  geometry.instanceCount = flakes;
  const seeds = new Float32Array(flakes * 3);
  for (let i = 0; i < flakes; i++) seeds.set([(i * 0.61803) % 1, (i * 0.75488) % 1, (i * 0.56984) % 1], i * 3);
  geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 3));
  const time = { value: 0 };
  const mesh = new Mesh(
    geometry,
    keep(
      new ShaderMaterial({
        uniforms: { time },
        vertexShader: `attribute vec3 seed; uniform float time; varying vec2 at; varying float shown;
          void main() {
            at = uv * 2.0 - 1.0;
            float speed = 0.6 + seed.z * 0.8;
            vec2 p = mod(seed.xy * vec2(76.0, 56.0) + vec2(0.35, 0.85) * time * speed + vec2(sin(time * 0.5 + seed.z * 40.0) * 0.5, 0.0), vec2(76.0, 56.0)) - vec2(38.0, 28.0);
            shown = 0.45 + seed.z * 0.45;
            float size = 0.12 + seed.z * 0.16;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x + position.x * size, 2.6, p.y - position.y * size, 1.0);
          }`,
        fragmentShader: `varying vec2 at; varying float shown;
          void main() { float k = smoothstep(1.0, 0.2, length(at)) * shown; if (k < 0.01) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, k); }`,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: DoubleSide,
      }),
    ),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  const room = new Group();
  room.add(mesh);
  return {
    room,
    update(seconds: number, reduced: boolean) {
      room.visible = !reduced;
      time.value = seconds;
    },
  };
}
