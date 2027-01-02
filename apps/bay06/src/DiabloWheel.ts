import * as T from 'three';
import type { Car } from './model';
import { matchesCut, type Cut } from './FactorySpoiler';
import { addFasteners } from './ForgedSpokes';
import { buildBrakeKit } from './BrakeKit';
import { lipMaterial, spokeMaterial } from './WheelStyles';
import { shadeBrakes, wheelAperture } from './WheelShade';

const wheels: Record<string, [face: Cut, brake: Cut, cap: number]> = {
  wheel_fl: [['rim_18', 6495, 12594, 1826896911, []], ['rim_7', 2661, 4184, 1537740834, []], 21.3],
  wheel_fr: [['rim_24', 6510, 12594, 1803668331, []], ['rim_8', 2619, 4192, 3147253234, []], 26.85],
  wheel_rl: [['rim_20', 6522, 12595, 1485888609, []], ['rim_10', 2549, 3990, 3598869598, []], 33.2],
  wheel_rr: [['rim_22', 6516, 12595, 1940299889, []], ['rim_12', 2528, 3991, 3037862788, []], 20.4],
};
const rearTabs: Cut[] = [
  ['tire_9', 147, 194, 3906042482, []],
  ['tire_11', 148, 193, 250638149, []],
];
function match(root: T.Object3D, cut: Cut) {
  const part = root.getObjectByName(cut[0]);
  return part instanceof T.Mesh && matchesCut(part.geometry, cut) ? part : undefined;
}
export function bindDiabloBrakes(body: T.Group) {
  const tabs = rearTabs.map((c) => match(body, c));
  if (!tabs.every((node, i) => node?.parent?.name === (i === 0 ? 'wheel_rl' : 'wheel_rr')))
    return false;
  // Fragments belonging to the brake backing plates must not influence
  // contact measurement or remain visible after the player changes rims.
  for (const [i, node] of tabs.entries()) node!.name = 'brake_tab_sv_' + i;
  return true;
}

// Apply a second PBR finish along the curved transition into the deep
// polished lip. Use the casting's own normals and retain its five bores.
function coating(c: Car, radius: number, cap: number) {
  const paint = spokeMaterial(c),
    lip = lipMaterial(c);
  paint.side = T.DoubleSide;
  paint.name = 'SV alloy';
  paint.onBeforeCompile = (s) => {
    s.uniforms.svLip = { value: lip.color };
    s.uniforms.svFinish = { value: new T.Vector4(lip.metalness, lip.roughness, radius, cap) };
    s.vertexShader =
      'varying vec3 svPoint;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n svPoint=position;',
      );
    s.fragmentShader =
      'varying vec3 svPoint; uniform vec3 svLip; uniform vec4 svFinish;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
       #include <color_fragment>
       float radial=length(svPoint.xy)/svFinish.z;
       float axial=abs(svPoint.z)-svFinish.w;
       float polished=smoothstep(.935,.951,radial)*smoothstep(.002,.012,axial);
       float ambient=.54+.46*smoothstep(-.008,.004,axial);
       diffuseColor.rgb=mix(diffuseColor.rgb,svLip,polished);
     `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,svFinish.y,polished);',
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\n metalnessFactor=mix(metalnessFactor,svFinish.x,polished);',
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight*=ambient;\n#include <opaque_fragment>',
        );
  };
  return { paint, lip };
}
const openings = new WeakMap<T.BufferGeometry, Uint16Array>();
export function fitDiabloWheel(wheel: T.Object3D, c: Car, sign: number) {
  const entry = wheels[wheel.name];
  if (!entry || c.model !== 'lamdiablosv' || c.wheel !== 'Stock' || c.wheelDetail !== 'Refined')
    return false;
  const [rim, brake, height] = entry;
  const casting = match(wheel, rim),
    old = match(wheel, brake);
  if (!casting || !old) return false;
  const rear = wheel.name.startsWith('wheel_r');
  const radius = rear ? 0.2417 : 0.2217;
  const cap = height / 1000;
  const { paint, lip } = coating(c, radius, cap);
  casting.material = paint;
  old.visible = false;
  for (const n of wheel.children) if (n.name.startsWith('brake_tab_sv_')) n.visible = false;
  const mount = new T.Group();
  mount.name = 'SV hub';
  mount.rotation.y = sign === 1 ? 0 : Math.PI;
  wheel.add(mount);
  const studs = new T.Group();
  studs.position.z = cap - 0.021;
  studs.rotation.z = Math.PI / 10;
  mount.add(studs);
  const shadow = new T.MeshStandardMaterial({ color: '#141619', roughness: 0.57, metalness: 0.21 });
  const titanium = new T.MeshStandardMaterial({ color: c.lug, roughness: 0.24, metalness: 0.88 });
  addFasteners(studs, radius, 'Five studs', titanium, shadow, lip);
  const plug = new T.Mesh(
    new T.CylinderGeometry(0.021, 0.024, 0.005, 48).rotateX(Math.PI / 2),
    shadow,
  );
  plug.name = 'SV hub cap';
  plug.userData.tab = 'Wheels';
  plug.position.z = cap + 0.001;
  mount.add(plug);
  // Launch SV ventilated disc diameters, rear 310 mm and front 330 mm.
  const outer = rear ? 0.155 : 0.165;
  const scale = outer / (rear ? 0.698 : 0.764);
  const kit = buildBrakeKit(mount, scale, sign, rear, c.caliper, c.brakeRotor);
  // Keep the caliper behind the thin back of the dish and the rotor
  // inside the barrel, including the inward fastener tails.
  kit.position.z = cap - 0.044;
  let mask = openings.get(casting.geometry);
  if (!mask) {
    const shell = new T.Group();
    const face = casting.clone(false);
    face.scale.x = sign;
    shell.add(face);
    mask = wheelAperture(shell, scale, true);
    openings.set(casting.geometry, mask);
  }
  shadeBrakes(mount, scale, mask);
  return true;
}
