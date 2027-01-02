import * as T from 'three';
import { bindDiabloBrakes } from './DiabloWheel';
import { splitReviewedParts } from './FactorySpoiler';

// The source texture painted both blank plate rectangles and all three
// air screens black. Preserve the stamped frame and expose the recesses
// for the player's plates without leaving the two floating texture cards.
export function bindDiabloDetail(body: T.Group) {
  bindDiabloBrakes(body);
  if (
    !splitReviewedParts(body, [
      [
        'trim_sv_rear',
        2148,
        3256,
        2810282704,
        { trim_sv_vents: [3158, 3162], trim_sv_rearplate: [3162, 3254] },
      ],
      ['trim_sv_radiator', 322, 364, 151021846, { trim_sv_frontplate: [271, 363] }],
      ['trim_sv_mesh', 4512, 8000, 1245416911, { trim_sv_screen: [0, 2] }],
    ])
  )
    return;
  for (const name of ['trim_sv_frontplate', 'trim_sv_rearplate']) {
    const pad = body.getObjectByName(name);
    if (pad instanceof T.Mesh) {
      pad.removeFromParent();
      pad.geometry.dispose();
    }
  }
}

// Expanded metal on the original inclined planes. Filter both diagonals
// separately so the weave fades into a uniform grey at garage distance.
export function ventMesh() {
  const mat = new T.MeshStandardMaterial({
    color: 0x545963,
    roughness: 0.42,
    metalness: 0.52,
    side: T.DoubleSide,
  });
  mat.name = 'SV cooling screens';
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 svGrid;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    svGrid=vec2(position.z, position.y*(position.y<.66?1.247:1.034)) / vec2(.018,.012);
   `,
      );
    s.fragmentShader =
      'varying vec2 svGrid;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 pitch = vec2(svGrid.x+svGrid.y, svGrid.x-svGrid.y);
    vec2 delta = abs(fract(pitch)-.5);
    vec2 fw = max(fwidth(pitch),vec2(.001));
    vec2 wire = 1.-smoothstep(.082-fw*.5, .082+fw*.5,delta);
    wire=mix(wire,vec2(.164),smoothstep(.42,1.25,fw));
    float mesh = 1. - (1.-wire.x)*(1.-wire.y);
    float shade = smoothstep(.35,.62,svGrid.y*.012);
    outgoingLight=mix(vec3(.001,.0014,.002),outgoingLight*(.5+.5*shade),mesh);
    #include <opaque_fragment>
   `,
      );
  };
  return mat;
}

// The four rolled mouths have real inside walls. Attenuate specular
// reflections down each bore while retaining a bright annular lip.
export function diabloPipes(color: string) {
  const mat = new T.MeshStandardMaterial({
    color,
    metalness: 0.94,
    roughness: 0.19,
    side: T.DoubleSide,
  });
  mat.name = 'SV slash-cut exhaust';
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 svPipe;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    svPipe=position;
   `,
      );
    s.fragmentShader =
      'varying vec3 svPipe;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 local = svPipe.xy - vec2(2.138,.328);
    float depth = -dot(local,vec2(.882,.47));
    float side = abs(svPipe.z+.0024);
    float r=length(vec2(dot(local,vec2(-.47,.882)),side-(side>.367?.4235:.3105)));
    float bore = 1.-smoothstep(.042,.046,r);
    float cavity = max(bore, smoothstep(.008,.107,depth));
    outgoingLight=mix(outgoingLight,vec3(.002,.0023,.0027),cavity);
    #include <opaque_fragment>
   `,
      );
  };
  return mat;
}
