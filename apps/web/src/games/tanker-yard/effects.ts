// Sparks, blood, smoke, stains, flying boards and the rivet streak.
import * as T from 'three';
import type { Vec3 } from './rules';

const PARTICLE_LIMIT = 900;
const STAIN_LIMIT = 150;
const GRAVITY = 9.8;
const PLANK_SECONDS = 8;
const STREAK_SECONDS = 0.045;
const FLAT_ON_FLOOR = -Math.PI / 2;

interface Particle {
  on: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  size: number;
  /** Size gained each second. */
  growth: number;
  red: number;
  green: number;
  blue: number;
  alpha: number;
  /** Ends when it reaches the ground, and may leave a stain there. */
  hitsFloor: boolean;
}

type OptionalField = 'gravity' | 'drag' | 'growth' | 'alpha' | 'hitsFloor';
type NewParticle = Omit<Particle, 'on' | 'age' | OptionalField> &
  Partial<Pick<Particle, OptionalField>>;

const PARTICLE_DEFAULTS = {
  gravity: 0,
  drag: 0,
  growth: 0,
  age: 0,
  hitsFloor: false,
  alpha: 1,
  on: true,
} as const;

const between = (low: number, high: number) => low + (high - low) * Math.random();

function emptyParticle(): Particle {
  return {
    ...PARTICLE_DEFAULTS,
    on: false,
    life: 0,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 0,
    red: 0,
    green: 0,
    blue: 0,
  };
}

/** A fixed pool of soft round points; the oldest is reused when the pool is full. */
function createCloud(additive: boolean) {
  const positions = new T.BufferAttribute(new Float32Array(PARTICLE_LIMIT * 3), 3);
  const tints = new T.BufferAttribute(new Float32Array(PARTICLE_LIMIT * 4), 4);
  const sizes = new T.BufferAttribute(new Float32Array(PARTICLE_LIMIT), 1);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('tint', tints);
  geometry.setAttribute('big', sizes);

  const pointScale = { value: 800 };
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    uniforms: { h: pointScale },
    vertexShader: `
attribute vec4 tint;
attribute float big;
uniform float h;
varying vec4 c;
void main(){
  c=tint;
  vec4 q=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*q;
  gl_PointSize=min(big*h/max(.1,-q.z),h*.5);
}`,
    fragmentShader: `
varying vec4 c;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  float a=smoothstep(1.,.15,d)*c.a;
  if(a<.004) discard;
  gl_FragColor=vec4(c.rgb,a);
}`,
  });

  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  const pool = Array.from({ length: PARTICLE_LIMIT }, emptyParticle);
  let next = 0;

  return {
    points,
    add(particle: NewParticle) {
      Object.assign(pool[next], PARTICLE_DEFAULTS, particle);
      next = (next + 1) % PARTICLE_LIMIT;
    },
    step(dt: number, onLand?: (particle: Particle) => void) {
      for (let i = 0; i < PARTICLE_LIMIT; i++) {
        const particle = pool[i];
        if (!particle.on) {
          sizes.setX(i, 0);
          tints.setW(i, 0);
          continue;
        }
        particle.age += dt;
        if (particle.age > particle.life) {
          particle.on = false;
          continue;
        }
        const slowing = Math.exp(-particle.drag * dt);
        particle.vx *= slowing;
        particle.vz *= slowing;
        particle.vy = particle.vy * slowing - particle.gravity * dt;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.z += particle.vz * dt;
        if (particle.hitsFloor && particle.y < 0.01) {
          particle.on = false;
          onLand?.(particle);
        }
        const remaining = 1 - particle.age / particle.life;
        const alpha = particle.alpha * Math.min(1, remaining * 1.6);
        positions.setXYZ(i, particle.x, particle.y, particle.z);
        tints.setXYZW(i, particle.red, particle.green, particle.blue, alpha);
        sizes.setX(i, particle.size + particle.growth * particle.age);
      }
      positions.needsUpdate = true;
      tints.needsUpdate = true;
      sizes.needsUpdate = true;
    },
    size(pixelsPerMetre: number) {
      pointScale.value = pixelsPerMetre;
    },
    dispose() {
      points.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

/** One splatter, drawn in white, used as the alpha of every stain. */
function paintSplatter() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Tanker Yard needs a 2D canvas to paint its stains.');
  for (let i = 0; i < 46; i++) {
    const angle = between(0, 6.3);
    const distance = Math.pow(Math.random(), 1.8) * 54;
    const radius = between(2, 19) * (1 - distance / 66);
    context.fillStyle = `rgba(255,255,255,${between(0.5, 1)})`;
    context.beginPath();
    context.ellipse(
      64 + Math.cos(angle) * distance,
      64 + Math.sin(angle) * distance,
      radius,
      radius * between(0.5, 1),
      angle,
      0,
      7,
    );
    context.fill();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.NoColorSpace;
  return texture;
}

/** Flat marks on the ground and walls; the oldest is replaced when all are used. */
function createStains() {
  const splatter = paintSplatter();
  const geometry = new T.PlaneGeometry(1, 1);
  const material = new T.MeshStandardMaterial({
    color: 0x2b0705,
    alphaMap: splatter,
    map: null,
    transparent: true,
    depthWrite: false,
    roughness: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  // The splatter's shape is in its alpha channel; three.js reads alphaMap from green.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphamap_fragment>',
      'diffuseColor.a*=texture2D(alphaMap,vAlphaMapUv).a*.9;',
    );
  };
  const mesh = new T.InstancedMesh(geometry, material, STAIN_LIMIT);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  const hidden = new T.Matrix4().makeScale(0, 0, 0);
  const matrix = new T.Matrix4();
  const facing = new T.Quaternion();
  const turn = new T.Euler();
  let next = 0;

  const clear = () => {
    for (let i = 0; i < STAIN_LIMIT; i++) mesh.setMatrixAt(i, hidden);
    mesh.instanceMatrix.needsUpdate = true;
  };
  clear();

  return {
    mesh,
    clear,
    mark(x: number, y: number, z: number, turnX: number, turnY: number, size: number) {
      const spin = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), between(0, 6));
      facing.setFromEuler(turn.set(turnX, turnY, 0)).multiply(spin);
      const scale = new T.Vector3(size, size * between(0.6, 1), 1);
      mesh.setMatrixAt(next, matrix.compose(new T.Vector3(x, y, z), facing, scale));
      next = (next + 1) % STAIN_LIMIT;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
      geometry.dispose();
      material.dispose();
      splatter.dispose();
    },
  };
}

/** The bright line a rivet leaves between the muzzle and where it lands. */
function createStreak() {
  const geometry = new T.CylinderGeometry(0.006, 0.012, 1, 6, 1, true).rotateX(Math.PI / 2);
  const material = new T.MeshBasicMaterial({
    color: new T.Color(3, 1.8, 0.8),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  let secondsLeft = 0;

  return {
    mesh,
    show(from: Readonly<Vec3>, to: Readonly<Vec3>) {
      const start = new T.Vector3(...from);
      const end = new T.Vector3(...to);
      mesh.visible = true;
      secondsLeft = STREAK_SECONDS;
      mesh.position.copy(start).lerp(end, 0.5);
      mesh.scale.set(1, 1, Math.max(0.1, start.distanceTo(end)));
      mesh.lookAt(end);
    },
    step(dt: number) {
      if (!mesh.visible) return;
      secondsLeft -= dt;
      if (secondsLeft < 0) mesh.visible = false;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

interface FlyingPlank {
  board: T.Object3D;
  age: number;
  velocity: [number, number, number];
  spin: [number, number, number];
}

function stepPlank(plank: FlyingPlank, dt: number) {
  const { board, velocity, spin } = plank;
  plank.age += dt;
  velocity[1] -= GRAVITY * dt;
  board.position.x += velocity[0] * dt;
  board.position.y += velocity[1] * dt;
  board.position.z += velocity[2] * dt;
  if (board.position.y >= 0.03) {
    board.rotation.x += spin[0] * dt;
    board.rotation.y += spin[1] * dt;
    board.rotation.z += spin[2] * dt;
    return;
  }
  board.position.y = 0.03;
  const bounce = Math.abs(velocity[1]) > 1 ? -velocity[1] * 0.25 : 0;
  plank.velocity = [velocity[0] * 0.6, bounce, velocity[2] * 0.6];
  plank.spin = [spin[0] * 0.5, spin[1] * 0.5, spin[2] * 0.5];
  if (plank.age > 0.5) {
    board.rotation.x = FLAT_ON_FLOOR;
    plank.spin = [0, 0, 0];
  }
}

/** Boards knocked off a window. Each copy shares its geometry and material with the original. */
function createPlanks(scene: T.Scene) {
  const planks: FlyingPlank[] = [];
  return {
    /** `push` is the ground direction, x then z, in which the board is thrown. */
    launch(source: T.Object3D, push: readonly [number, number]) {
      const board = source.clone();
      source.getWorldPosition(board.position);
      source.getWorldQuaternion(board.quaternion);
      board.visible = true;
      scene.add(board);
      planks.push({
        board,
        age: 0,
        velocity: [
          push[0] * between(1, 2) + between(-0.5, 0.5),
          between(0.8, 1.8),
          push[1] * between(1, 2) + between(-0.5, 0.5),
        ],
        spin: [between(-4, 4), between(-2, 2), between(-4, 4)],
      });
      return board.position;
    },
    step(dt: number) {
      for (let i = planks.length - 1; i >= 0; i--) {
        const plank = planks[i];
        stepPlank(plank, dt);
        if (plank.age > PLANK_SECONDS) {
          scene.remove(plank.board);
          planks.splice(i, 1);
        }
      }
    },
    clear() {
      for (const { board } of planks) scene.remove(board);
      planks.length = 0;
    },
  };
}

export function createEffects(scene: T.Scene) {
  /** Glowing points: sparks, embers and the muzzle burst. */
  const hot = createCloud(true);
  /** Solid points: blood, smoke, dust and splinters. */
  const wet = createCloud(false);
  const stains = createStains();
  const streak = createStreak();
  const planks = createPlanks(scene);
  scene.add(hot.points, wet.points, stains.mesh, streak.mesh);

  /** Just above the ground, at slightly different heights so overlapping stains do not flicker. */
  const stainHeight = () => 0.006 + Math.random() * 0.004;

  const leaveStain = (drop: Particle) => {
    if (Math.random() >= 0.2) return;
    stains.mark(drop.x, stainHeight(), drop.z, FLAT_ON_FLOOR, 0, drop.size * between(3, 7));
  };

  const wallHit = (from: Readonly<Vec3>, [x, y, z]: Readonly<Vec3>) => {
    for (let i = 0; i < 9; i++) {
      hot.add({
        x,
        y,
        z,
        vx: between(-2, 2) - Math.sign(x - from[0]),
        vy: between(-0.5, 2.5),
        vz: between(-2, 2),
        gravity: 9,
        life: between(0.15, 0.5),
        size: between(0.008, 0.022),
        red: 2.2,
        green: 1.1,
        blue: 0.35,
      });
    }
    wet.add({
      x,
      y,
      z,
      vx: 0,
      vy: 0.2,
      vz: 0,
      drag: 2,
      life: 1,
      size: 0.07,
      growth: 0.45,
      red: 0.42,
      green: 0.38,
      blue: 0.32,
      alpha: 0.4,
    });
  };

  return {
    blood([x, y, z]: Readonly<Vec3>, direction: Readonly<Vec3>, drops: number, largeDrops = false) {
      for (let i = 0; i < drops; i++) {
        wet.add({
          x,
          y,
          z,
          vx: direction[0] * between(0.2, 3) + between(-1.1, 1.1),
          vy: between(-0.2, 2.3),
          vz: direction[2] * between(0.2, 3) + between(-1.1, 1.1),
          gravity: GRAVITY,
          drag: 0.6,
          life: 1.1,
          size: between(0.012, largeDrops ? 0.07 : 0.035),
          red: 0.17,
          green: 0.018,
          blue: 0.012,
          hitsFloor: true,
        });
      }
      wet.add({
        x,
        y,
        z,
        vx: direction[0] * 0.8,
        vy: 0.15,
        vz: direction[2] * 0.8,
        drag: 3,
        life: 0.4,
        size: 0.12,
        growth: 0.8,
        red: 0.2,
        green: 0.025,
        blue: 0.02,
        alpha: 0.5,
      });
    },

    shot(from: Readonly<Vec3>, to: Readonly<Vec3>, hitWall: boolean) {
      const [x, y, z] = from;
      streak.show(from, to);
      for (let i = 0; i < 3; i++) {
        hot.add({
          x,
          y,
          z,
          vx: between(-0.3, 0.3),
          vy: between(-0.1, 0.3),
          vz: between(-0.3, 0.3),
          life: 0.05,
          size: between(0.1, 0.24),
          red: 1.8,
          green: 0.95,
          blue: 0.35,
        });
      }
      wet.add({
        x,
        y,
        z,
        vx: between(-0.1, 0.1),
        vy: 0.35,
        vz: between(-0.1, 0.1),
        drag: 1,
        life: 0.8,
        size: 0.05,
        growth: 0.35,
        red: 0.35,
        green: 0.31,
        blue: 0.27,
        alpha: 0.22,
      });
      if (hitWall) wallHit(from, to);
    },

    mark: stains.mark,

    splash(x: number, z: number, size: number) {
      stains.mark(
        x + between(-0.2, 0.2),
        stainHeight(),
        z + between(-0.2, 0.2),
        FLAT_ON_FLOOR,
        0,
        size,
      );
    },

    /** Throws a copy of a board into the room; `push` is the ground direction, x then z. */
    plank(board: T.Object3D, push: readonly [number, number]) {
      const { x, y, z } = planks.launch(board, push);
      for (let i = 0; i < 12; i++) {
        wet.add({
          x: x + between(-0.4, 0.4),
          y,
          z,
          vx: push[0] * between(0, 2) + between(-0.6, 0.6),
          vy: between(0, 2),
          vz: push[1] * between(0, 2) + between(-0.6, 0.6),
          gravity: 8,
          life: 0.8,
          size: between(0.01, 0.03),
          red: 0.3,
          green: 0.2,
          blue: 0.11,
          hitsFloor: true,
        });
      }
    },

    /** Embers drifting past the player, and fire and smoke from the tanker outside. */
    air(dt: number, player: { readonly x: number; readonly z: number }) {
      if (Math.random() < dt * 26) {
        hot.add({
          x: player.x + between(-4, 4),
          y: between(0.1, 2.6),
          z: player.z + between(-6, 3),
          vx: between(-0.1, 0.2),
          vy: between(0.03, 0.25),
          vz: between(0, 0.35),
          life: between(2, 4),
          size: between(0.005, 0.014),
          red: 1.7,
          green: 0.65,
          blue: 0.18,
        });
      }
      if (Math.random() < dt * 30) {
        hot.add({
          x: between(-5, 4),
          y: between(0.5, 3),
          z: between(-14, -9),
          vx: between(-0.3, 0.3),
          vy: between(0.8, 2),
          vz: between(0, 0.8),
          life: between(2, 4),
          size: between(0.02, 0.05),
          red: 1.8,
          green: 0.6,
          blue: 0.15,
        });
      }
      if (Math.random() < dt * 5) {
        wet.add({
          x: between(-4, 4),
          y: 4,
          z: -14,
          vx: between(-0.2, 0.6),
          vy: 1.4,
          vz: 0.2,
          life: 6,
          size: 2.5,
          growth: 1,
          red: 0.03,
          green: 0.022,
          blue: 0.018,
          alpha: 0.5,
        });
      }
    },

    step(dt: number) {
      hot.step(dt);
      wet.step(dt, leaveStain);
      streak.step(dt);
      planks.step(dt);
    },

    /** Scales the points to the screen; measured one metre from the camera. */
    size(pixelsPerMetre: number) {
      hot.size(pixelsPerMetre);
      wet.size(pixelsPerMetre);
    },

    /** Removes stains and loose boards for a new game; live particles fade by themselves. */
    clear() {
      stains.clear();
      planks.clear();
    },

    dispose() {
      planks.clear();
      hot.dispose();
      wet.dispose();
      stains.dispose();
      streak.dispose();
    },
  };
}

export type Effects = ReturnType<typeof createEffects>;
