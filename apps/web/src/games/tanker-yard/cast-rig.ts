// Fits a skeleton to each sculpted body: one shared model per kind, one figure per zombie.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFlesh, figure, type FigureLook, type Side } from './sculpt';
import { saturate } from './sculpt-field';

export type Kind = { name: string } & Pick<FigureLook, 'seed' | 'collar' | 'hair' | 'palette'>;

// Every bone after its parent: the skin indices in the geometry count along this list.
const SKELETON = [
  { name: 'hips', parent: null },
  { name: 'spine', parent: 'hips' },
  { name: 'chest', parent: 'spine' },
  { name: 'head', parent: 'chest' },
  { name: 'upperArmL', parent: 'chest' },
  { name: 'forearmL', parent: 'upperArmL' },
  { name: 'handL', parent: 'forearmL' },
  { name: 'upperArmR', parent: 'chest' },
  { name: 'forearmR', parent: 'upperArmR' },
  { name: 'handR', parent: 'forearmR' },
  { name: 'thighL', parent: 'hips' },
  { name: 'shinL', parent: 'thighL' },
  { name: 'footL', parent: 'shinL' },
  { name: 'thighR', parent: 'hips' },
  { name: 'shinR', parent: 'thighR' },
  { name: 'footR', parent: 'shinR' },
] as const;

export type BoneName = (typeof SKELETON)[number]['name'];

export const BONE_NAMES: readonly BoneName[] = SKELETON.map(({ name }) => name);

/** The bones that reach for a target, with their rest direction and length as a vector. */
export type LimbBone = `${'upperArm' | 'forearm' | 'thigh' | 'shin'}${Side}`;

/** What every figure of one kind shares. */
export type Model = {
  geometry: T.BufferGeometry;
  flesh: T.Material;
  joints: Record<BoneName, T.Vector3>;
  limbs: Record<LimbBone, T.Vector3>;
  /** Frees the geometry and the flesh, even a flesh that was passed in. */
  dispose: () => void;
};

/** Where a bone's children hang from, in the space of the whole figure. */
export type Frame = { rotation: T.Quaternion; position: T.Vector3 };

/** Reused every frame, so that posing a crowd leaves little for the garbage collector. */
export type ReachWork = {
  root: T.Vector3;
  direction: T.Vector3;
  pole: T.Vector3;
  middle: T.Vector3;
  rest: T.Vector3;
  upperRotation: T.Quaternion;
  lowerRotation: T.Quaternion;
  inverse: T.Quaternion;
};

export type Figure = {
  mesh: T.SkinnedMesh;
  bones: Record<BoneName, T.Bone>;
  model: Model;
  /** Whether the fall has begun. Clear it when the figure is given to another zombie. */
  dead: boolean;
  /** How this figure is falling, fixed at the moment of death. */
  fall: { from: T.Quaternion[]; hips: T.Vector3; faceDown: boolean; seconds: number };
  hipsFrame: Frame;
  chestFrame: Frame;
  reachWork: ReachWork;
  /** Frees the bone texture. The geometry and material belong to the model. */
  dispose: () => void;
};

const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

function mapBones<Value>(make: (name: BoneName) => Value) {
  return Object.fromEntries(BONE_NAMES.map((name) => [name, make(name)])) as Record<
    BoneName,
    Value
  >;
}

const index = (bone: BoneName) => BONE_NAMES.indexOf(bone);

/** Bones that own whole meshes, so the nearest-bone search skips them. */
const isRigid = (bone: BoneName) => bone === 'head' || bone === 'handL' || bone === 'handR';

/** Gives plain meshes, such as eyes and teeth, the vertex paint the flesh material expects. */
function paintPlainMesh(geometry: T.BufferGeometry, material: T.Material | T.Material[]) {
  if (!(material instanceof T.MeshStandardMaterial)) {
    throw new Error('A sculpted figure may only hold standard materials');
  }
  const { count } = geometry.attributes.position;
  const { r, g, b } = material.color;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([r, g, b], i * 3);
  const wetness = new Float32Array(count).fill(material.roughness);
  geometry.setAttribute('color', new T.BufferAttribute(colours, 3));
  geometry.setAttribute('wetA', new T.BufferAttribute(wetness, 1));
}

type Influence = { bone: number; weight: number };

const rigidly = (bone: BoneName): Influence[] => [{ bone: index(bone), weight: 1 }];

/** Blends the base of the neck into the chest, so a turning head does not tear away. */
function headInfluences(vertex: T.Vector3): Influence[] {
  const weight = saturate((vertex.y - 1.53) / 0.08);
  return [
    { bone: index('head'), weight },
    { bone: index('chest'), weight: 1 - weight },
  ];
}

/** Weighs each body vertex towards its three nearest bones. */
function createBodyInfluences(joints: Model['joints']) {
  const boneEnds: Record<BoneName, T.Vector3> = {
    hips: vec(0, 1.1, 0),
    spine: vec(0, 1.28, 0),
    chest: vec(0, 1.5, 0),
    head: vec(0, 1.75, 0.05),
    upperArmL: joints.forearmL,
    forearmL: joints.handL,
    handL: joints.handL,
    upperArmR: joints.forearmR,
    forearmR: joints.handR,
    handR: joints.handR,
    thighL: joints.shinL,
    shinL: joints.footL,
    footL: joints.footL.clone().add(vec(0, -0.05, 0.14)),
    thighR: joints.shinR,
    shinR: joints.footR,
    footR: joints.footR.clone().add(vec(0, -0.05, 0.14)),
  };
  const segments = BONE_NAMES.flatMap((name, bone) => {
    if (isRigid(name)) return [];
    // The torso is thick, so its bones reach further out than a limb's.
    const thickness = name === 'hips' || name === 'spine' || name === 'chest' ? 0.07 : 0;
    return [{ bone, thickness, line: new T.Line3(joints[name], boneEnds[name]) }];
  });
  const closest = vec();

  return (vertex: T.Vector3): Influence[] => {
    const nearest = segments
      .map(({ bone, thickness, line }) => {
        line.closestPointToPoint(vertex, true, closest);
        return { bone, distance: Math.max(0.004, closest.distanceTo(vertex) - thickness) };
      })
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);
    const pulls = nearest.map(({ distance }) => 1 / distance ** 4);
    const total = pulls.reduce((sum, pull) => sum + pull);
    return nearest.map(({ bone }, i) => ({ bone, weight: pulls[i] / total }));
  };
}

function skinGeometry(
  geometry: T.BufferGeometry,
  influencesOf: (vertex: T.Vector3) => Influence[],
) {
  const { position } = geometry.attributes;
  const skinIndex = new Uint16Array(position.count * 4);
  const skinWeight = new Float32Array(position.count * 4);
  const vertex = vec();
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    influencesOf(vertex).forEach(({ bone, weight }, slot) => {
      skinIndex[i * 4 + slot] = bone;
      skinWeight[i * 4 + slot] = weight;
    });
  }
  // Only these attributes, so that every part can be merged into one geometry.
  const skinned = new T.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'wetA']) {
    skinned.setAttribute(name, geometry.attributes[name]);
  }
  skinned.setAttribute('skinIndex', new T.BufferAttribute(skinIndex, 4));
  skinned.setAttribute('skinWeight', new T.BufferAttribute(skinWeight, 4));
  skinned.setIndex(geometry.index);
  return skinned;
}

/**
 * Sculpts one kind and weights it to the skeleton. This is slow, so do it once per kind while
 * loading. Pass one `flesh` to share a material between models; otherwise the model makes its own.
 */
export function sculpt(
  kind: Kind,
  coarseness: number,
  headCoarseness: number,
  flesh: T.Material = createFlesh(),
): Model {
  const { seed, collar, hair, palette } = kind;
  const sculpted = figure(
    {
      seed,
      collar,
      hair,
      palette,
      dead: true,
      coarseness,
      headCoarseness,
      lean: 0,
      stride: 0,
      drop: 0,
      curl: { L: 0.3, R: 0.42 },
      headTurn: [0, 0, 0],
      hands: { L: [-0.5, 0.93, 0.06], R: [0.5, 0.93, 0.06] },
    },
    flesh,
  );
  sculpted.group.updateMatrixWorld(true);

  const { L, R } = sculpted.joints;
  const joints: Model['joints'] = {
    hips: vec(0, 0.95, 0),
    spine: vec(0, 1.12, 0),
    chest: vec(0, 1.3, 0),
    head: vec(0, 1.57, 0.02),
    upperArmL: L.shoulder,
    forearmL: L.elbow,
    handL: L.wrist,
    upperArmR: R.shoulder,
    forearmR: R.elbow,
    handR: R.wrist,
    thighL: L.hip,
    shinL: L.knee,
    footL: L.ankle,
    thighR: R.hip,
    shinR: R.knee,
    footR: R.ankle,
  };
  const bodyInfluences = createBodyInfluences(joints);

  const parts: T.BufferGeometry[] = [];
  sculpted.group.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    const geometry: T.BufferGeometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
    if (!geometry.attributes.wetA) paintPlainMesh(geometry, object.material);
    let influencesOf = bodyInfluences;
    if (object.parent === sculpted.head) influencesOf = headInfluences;
    else if (object === sculpted.hands.L) influencesOf = () => rigidly('handL');
    else if (object === sculpted.hands.R) influencesOf = () => rigidly('handR');
    parts.push(skinGeometry(geometry, influencesOf));
  });
  const geometry = mergeGeometries(parts);

  const between = (from: BoneName, to: BoneName) => joints[to].clone().sub(joints[from]);
  return {
    geometry,
    flesh,
    joints,
    limbs: {
      upperArmL: between('upperArmL', 'forearmL'),
      forearmL: between('forearmL', 'handL'),
      upperArmR: between('upperArmR', 'forearmR'),
      forearmR: between('forearmR', 'handR'),
      thighL: between('thighL', 'shinL'),
      shinL: between('shinL', 'footL'),
      thighR: between('thighR', 'shinR'),
      shinR: between('shinR', 'footR'),
    },
    dispose() {
      geometry.dispose();
      flesh.dispose();
    },
  };
}

const createFrame = (): Frame => ({ rotation: new T.Quaternion(), position: vec() });

/** One moving figure. Add its `mesh` to the scene and call `pose` every frame. */
export function body(model: Model): Figure {
  const bones = mapBones((name) => {
    const bone = new T.Bone();
    bone.name = name;
    return bone;
  });
  for (const { name, parent } of SKELETON) {
    bones[name].position.copy(model.joints[name]);
    if (!parent) continue;
    bones[name].position.sub(model.joints[parent]);
    bones[parent].add(bones[name]);
  }

  const mesh = new T.SkinnedMesh(model.geometry, model.flesh);
  mesh.add(bones.hips);
  mesh.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(BONE_NAMES.map((name) => bones[name]));
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // Roomy enough for every pose, so culling never needs the skinned vertices.
  mesh.boundingSphere = new T.Sphere(vec(0, 0.9, 0), 1.9);

  return {
    mesh,
    bones,
    model,
    dead: false,
    fall: {
      from: BONE_NAMES.map(() => new T.Quaternion()),
      hips: vec(),
      faceDown: false,
      seconds: 0,
    },
    hipsFrame: createFrame(),
    chestFrame: createFrame(),
    reachWork: {
      root: vec(),
      direction: vec(),
      pole: vec(),
      middle: vec(),
      rest: vec(),
      upperRotation: new T.Quaternion(),
      lowerRotation: new T.Quaternion(),
      inverse: new T.Quaternion(),
    },
    dispose: () => skeleton.dispose(),
  };
}
